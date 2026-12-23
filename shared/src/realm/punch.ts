// REALM PUNCH (B1 S2, docs/PLAN-REALM-B1.md 2): one punch at a realm block. A break takes the block's hardness in hits
// (blockHitCooldownOf apart; QUICK BREAK = ceil(hardness / 2), a setting, never paid); the hits live in RealmState.cracks and heal after
// BLOCK_HEAL_MS like a room BlockCell. The last hit rolls blockDrops by the block it breaks as (terrain dirt and grass = dirt) and writes a
// 'block_break' entry (note "<kind>@realm@x,y,z"; quests count it as today); no gems for terrain (REALM_TERRAIN_GEMS 0) nor placed blocks
// (K2). With `ground` the materials pop out as realm drops. bedrock, lava and the bottom layer never break; a plant's host waits for the harvest.
import { ground2, world2 } from './gen2/world.ts';
import { worldFindOf } from './gen4/world.ts';
import { BLOCK_HEAL_MS, REALM_AGENT_FINDS, REALM_CINDER_REACH, REALM_BLOCK_DROPS, REALM_TERRAIN_SEEDS } from '../config/blocks.ts';
import { REALM_TERRAIN_GEMS } from '../config/realm.ts';
import { blockDrops, hitsNow, type BlockDrops } from '../blocks.ts';
import { getBlockType } from '../blockTypes.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { dropLying } from '../roomDrops.ts';
import { addSeen, seenCount } from '../seen.ts';
import { blockHitCooldownOf, bonusesOf } from '../skillRules.ts';
import type { Rng } from '../types.ts';
import { breakable, isLava, kindOf, type RealmCell, type RealmGrid } from './grid.ts';
import { isRoofKind, isTerrainKind, realmBlockId, realmHardness } from './kinds.ts';
import { popRealmBreakDrops } from './drops.ts';
import { protectedPlot } from './plots.ts';
import { realmReachBonus, writeRealmCell, type RealmProblem } from './place.ts';
import { inRealmReach } from './reach.ts';
import { realmKey, type RealmCrack, type RealmState } from './state.ts';
import { feetCell } from './target.ts';
import { realmTreeAt } from './trees.ts';
import { holdsWater } from './water.ts';
import { hitsForKind, type ToolTiers } from '../toolClass.ts';
import type { RealmBody } from './walk.ts';

export interface RealmHitOpts {
  /** QUICK BREAK (a setting): half the hits. */
  quick?: boolean;
  /** REALM DROPS: the materials pop out on the ground (default true); false = straight into the bag. */
  ground?: boolean;
  /** GP3-5 + WG10: one tier for every block, or the owned ToolKit (toolClass.ts: the best tool for the kind's family; fewer hits: toolHardness); the line of a sweep is realm/sweepHit.ts. */
  tier?: ToolTiers;
}

export type RealmHitResult =
  | { ok: false; problem: RealmProblem }
  | { ok: true; kind: 'cracked'; state: GameState; cell: RealmCell; hits: number; hardness: number }
  | { ok: true; kind: 'broken'; state: GameState; cell: RealmCell; block: string; drops: BlockDrops };

/** The cracks still worth keeping at `at` (a crack left alone for BLOCK_HEAL_MS has healed). */
export function pruneCracks(cracks: Record<string, RealmCrack>, at: number): Record<string, RealmCrack> {
  const out: Record<string, RealmCrack> = {};
  for (const [k, c] of Object.entries(cracks)) if (at - c.hitAt <= BLOCK_HEAL_MS) out[k] = c;
  return out;
}

/** Hits a realm block has now (0 when healed or never hit). */
export function realmHitsNow(realm: Pick<RealmState, 'cracks'>, cell: RealmCell, at: number): number {
  const c = realm.cracks[realmKey(cell)];
  return c ? hitsNow(c, at) : 0;
}

// BV1b. Only wild island blocks count. A planted, spent or still falling seed already counts as a find.
// Keep the two counters outside the Book catalogue. Discovery and XP still happen on pickup.
const FIRST_WILD_SEED_AT = 5;
function firstWildSeed(state: GameState, kind: string, materials: BlockDrops['materials'], at: number): GameState {
  if (state.realm.gen !== 2) return state;
  const seed = kind === 'grass' || kind === 't:dirt' ? 'dirt_seed' : kind === 't:stone' ? 'stone_seed' : null;
  if (!seed) return state;
  const p = state.player;
  const key = 'land:first-seed:' + seed;
  const n = seenCount(p.seen, key);
  if (n >= FIRST_WILD_SEED_AT || p.seen[seed] || (p.materials[seed] ?? 0) > 0 || materials[seed] || dropLying(state, seed)) return state;
  if (n + 1 === FIRST_WILD_SEED_AT) materials[seed] = 1;
  return { ...state, player: { ...p, seen: addSeen(p.seen, key, 1, at) } };
}

/** SPLICE TREE S5: where a broken wild rock lay: open to the sky, beside lava, its height (for the scarce agents, REALM_AGENT_FINDS). */
export interface TerrainSpot {
  sky: boolean;
  lava: boolean;
  y: number;
}

/**
 * The S5 spot of a cell: air right above it; BESIDE LAVA = a lava cell in a column within REALM_CINDER_REACH (sideways, square) at the
 * cell's height or higher, or one below it (CINDER 19 Dec: the rock round and under a lava pool. The gen 2 vent is one lava cell on top of
 * dirt, ringed by the surface kind, so the old 'touching' rule found no wild rock there). Reads the live grid: old lands find it too.
 */
export function terrainSpot(g: RealmGrid, cell: RealmCell): TerrainSpot {
  const { x, y, z } = cell;
  return { sky: kindOf(g, x, y + 1, z) === 'air', lava: lavaNear(g, x, y, z), y };
}

function lavaNear(g: RealmGrid, x: number, y: number, z: number): boolean {
  const r = REALM_CINDER_REACH;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) for (let yy = Math.max(0, y - 1); yy < g.h; yy++) if (isLava(g, x + dx, yy, z + dz)) return true;
  return false;
}

/** The scarce agents this spot may hand out (S5), in config order. */
export function agentFinds(kind: string, spot: TerrainSpot | undefined): { seed: string; chance: number }[] {
  if (!spot) return [];
  return REALM_AGENT_FINDS.filter((f) => f.kinds.includes(kind) && (f.where === 'sky' ? spot.sky : f.where === 'lava' ? spot.lava : spot.y <= (f.maxY ?? 0)));
}

/**
 * SPLICE TREE S1: a wild stone or sand break may pop one base seed of the tree (config REALM_TERRAIN_SEEDS; one rng draw, only for those
 * kinds). S5: with a `spot` the same draw may land past the table on a scarce agent (rime / cinder / gilt), so no other roll moves.
 */
export function terrainSeed(kind: string, materials: BlockDrops['materials'], rng: Rng, spot?: TerrainSpot): void {
  const finds = [...(REALM_TERRAIN_SEEDS[kind] ?? []), ...agentFinds(kind, spot)];
  if (finds.length === 0) return;
  let x = rng();
  for (const f of finds) {
    if (x < f.chance) {
      const id = f.seed as keyof typeof materials;
      materials[id] = (materials[id] ?? 0) + 1;
      return;
    }
    x -= f.chance;
  }
}

/** One punch at the block in `cell`. `body` null = no reach check. `lastHitAt` = the last punch (rooms and realm share it). */
export function hitRealmBlock(state: GameState, g: RealmGrid, cell: RealmCell, at: number, lastHitAt: number, rng: Rng, body: RealmBody | null, opts: RealmHitOpts = {}): RealmHitResult {
  if (protectedPlot(g, cell.x, cell.z)) return { ok: false, problem: 'protected' };
  if (!breakable(g, cell.x, cell.y, cell.z)) return { ok: false, problem: 'no_block' };
  const kind = kindOf(g, cell.x, cell.y, cell.z);
  const blockId = realmBlockId(kind);
  const base = realmHardness(kind, opts.quick === true);
  if (!blockId || base === null) return { ok: false, problem: 'no_block' };
  const hardness = hitsForKind(base, kind, opts.tier);
  const key = realmKey(cell);
  if (state.realm.plants[key]) return { ok: false, problem: 'planted' };
  if (realmTreeAt(state.realm, g, cell, at)) return { ok: false, problem: 'tree' }; // WG1: a tree's host waits (chop it: chopRealmTree)
  if (holdsWater(g, cell)) return { ok: false, problem: 'holds_water' }; // WG4: the basin rule (water.ts): scoop the water first
  if (body && !inRealmReach(feetCell(body), cell, realmReachBonus(state.player))) return { ok: false, problem: 'reach' };
  if (at - lastHitAt < blockHitCooldownOf(bonusesOf(state.player))) return { ok: false, problem: 'cooldown' };
  const hits = realmHitsNow(state.realm, cell, at) + 1;
  const cracks = pruneCracks(state.realm.cracks, at);
  if (hits < hardness) {
    return { ok: true, kind: 'cracked', state: { ...state, realm: { ...state.realm, cracks: { ...cracks, [key]: { hits, hitAt: at } } } }, cell, hits, hardness };
  }
  // Island lanterns and sloped roofs return intact even when other breaks scatter loot.
  const reclaim = kind === 'lantern_block' || isRoofKind(kind);
  const materials: BlockDrops['materials'] = reclaim
    ? { [blockId]: 1 }
    : blockDrops(getBlockType(blockId), rng, { table: REALM_BLOCK_DROPS }).materials;
  // Each wild surface boulder starts a crop. Replacing the block stores 'granite' and never repeats this bonus.
  if (kind === 't:granite' && g.gen === 2 && cell.y >= ground2(world2(g.seed), cell.x, cell.z)) {
    materials.granite = 1;
    materials.granite_seed = 1;
  }
  // GEN 4: the world's hidden find gives its seed. Once: whatever is placed there later has another kind.
  const find = worldFindOf(g);
  if (find && kind === find.kind && cell.x === find.x && cell.y === find.y && cell.z === find.z) materials[find.seed] = (materials[find.seed] ?? 0) + 1;
  terrainSeed(kind, materials, rng, isTerrainKind(kind) ? terrainSpot(g, cell) : undefined);
  const gems = isTerrainKind(kind) ? REALM_TERRAIN_GEMS : 0; // K2: placed blocks never pay; terrain pays nothing in B1 (decision e)
  const counted = firstWildSeed(state, kind, materials, at);
  const drops: BlockDrops = { materials, gems };
  const ground = !reclaim && opts.ground !== false;
  const inBag = !ground && Object.keys(drops.materials).length > 0;
  const paid = applyChange(counted, { reason: 'block_break', ...(inBag ? { materials: drops.materials } : {}), ...(gems > 0 ? { gems } : {}), note: `${kind}@realm@${key}` }, at);
  if (!paid) return { ok: false, problem: 'no_block' };
  const realm = writeRealmCell({ ...state.realm, cracks }, g, cell, 'air');
  const broken: GameState = { ...paid, realm };
  return { ok: true, kind: 'broken', state: ground ? popRealmBreakDrops(broken, cell, drops.materials, 'block_break', at) : broken, cell, block: blockId, drops };
}
