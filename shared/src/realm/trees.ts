// REALM TREES (WG1, docs/PLAN-WORLD-GAMEPLAY.md 3.1): a tree is an ENTITY on a host block (key "x,y,z" like a plant), never voxels: the
// terrain hash and the chunk codec are untouched. WILD trees are COMPUTED from the land's seed (wildTreesOf: groves, not scatter; gen 1 lands
// too); the save holds only what changed (RealmState.trees, optional): a touched wild tree { kind, hits, felledAt }, a planted one
// { kind, plantedAt, readyAt, hits }, { gone: true } for a wild one removed for good (later slices). A wild tree stands only while its host
// column is untouched (grass host, air above): no tree on a plot or a changed column.
// CHOP = the lakeside's woodcut (TREE_HITS, the axe's hitsPerSwing, chopCooldownOf, woodcut.ts fellRoll: 2-3 wood + the ranked extra), ledger
// 'chop', xp 'tree', NO gems (REALM_TREE_GEMS 0). A felled wild tree is a stump for REALM_TREE_REGROW_MS (Wanderer scales it like the
// lakeside's) and drops its sapling by REALM_SAPLING_WILD_CHANCE; a felled PLANTED tree is gone and gives REALM_SAPLING_BACK + a
// REALM_SAPLING_EXTRA_CHANCE sapling (lineage <= 1.5, balanceWorld.ts). Saplings (seed items, treeData.ts) plant on a soil host with two
// free cells above, REALM_TREE_SPACING from other trunks, at most REALM_TREE_CAP planted. Pure: time and rng are passed in.
import { BLOCK_REACH } from '../config/blocks.ts';
import { TREE_HITS, TREE_REGROW_MS } from '../config/lakeside.ts';
import { REALM_MAX } from '../config/realm.ts';
import {
  REALM_HOME_GROVE,
  REALM_LONE_TREES,
  REALM_OUTER_GROVES,
  REALM_SAPLING_BACK,
  REALM_SAPLING_EXTRA_CHANCE,
  REALM_SAPLING_WILD_CHANCE,
  REALM_TREE_CAP,
  REALM_TREE_DOOR_CLEAR,
  REALM_TREE_GEMS,
  REALM_TREE_HEIGHT,
  REALM_TREE_POOL_GAP,
  REALM_TREE_REGROW_MS,
  REALM_TREE_SPACING,
  REALM_TREE_SPROUT_SHARE,
  REALM_WILD_TREE_MAX,
} from '../config/realmTrees.ts';
import type { GameState } from '../gameState.ts';
import { ownedAxe } from '../gear.ts';
import { toolProblem } from '../toolNeed.ts';
import { treeHitsNeeded } from '../sweep.ts';
import { applyChange } from '../ledger.ts';
import { blockReachOf, bonusesOf, chopCooldownOf, growMsScaled, treeRegrowMsOf } from '../skillRules.ts';
import { getTreeKind, isTreeKindId, saplingOf, TREE_DATA, treeKindOfSapling, type TreeKind } from '../treeData.ts';
import type { MaterialId, Rank, Rng, TreeKindId } from '../types.ts';
import { fellRoll } from '../woodcut.ts';
import { grantXp } from '../xp.ts';
import { recordTreeFelled } from '../hats.ts';
import { popRealmBreakDrops } from './drops.ts';
import { getCell, inside, islandGen, isSolid, kindOf, R_AIR, R_BEDROCK, R_GRASS, type RealmCell, type RealmGrid } from './grid.ts';
import { realmNoTop, realmSoilHost } from './kinds.ts';
import type { RealmProblem } from './place.ts';
import { protectedPlot, seededPlot, tavernPlot } from './plots.ts';
import { inRealmReach } from './reach.ts';
import { parseRealmKey, realmKey, type PlantedTreeRecord, type RealmState, type RealmTreeRecord, type WildTreeRecord } from './state.ts';
import { feetCell } from './target.ts';
import { baseCell, groundAt, hash2, surfacePoolOf } from './terrain.ts';
import { GEN4_TREE_GEMS } from './gen4/config.ts';
import { worldOf } from './gen4/world.ts';
import type { RealmBody } from './walk.ts';

/** A wild tree as the seed places it: its host block (the grass top) and its kind. */
export interface WildTree extends RealmCell {
  kind: TreeKindId;
}

export type TreeStage = 'sprout' | 'young' | 'grown' | 'stump';

/** A tree as it is at a time: what the 3D view draws and the chop rule reads. */
export interface RealmTreeView extends RealmCell {
  /** The host key "x,y,z" (the tree stands on top of this block). */
  key: string;
  kind: TreeKindId;
  wild: boolean;
  stage: TreeStage;
  /** Chop hits so far (0..TREE_HITS-1). */
  hits: number;
  /** ms until the next stage (stump -> grown, sprout/young -> grown); 0 when grown. */
  readyInMs: number;
  /** Cells above the host the trunk blocks (sprout and stump 1, young and grown REALM_TREE_HEIGHT). */
  blocksUp: number;
}

export type TreeLand = { gen: number; seed: number; size: number };

// ---------- wild trees (computed) ----------

const SALT = 0x7e55;
const wildCache = new Map<string, WildTree[]>();
const wildByKeyCache = new Map<string, Map<string, WildTree>>();

/** The wild kinds a gen 1 land can grow (no natural water: nearWater kinds never grow wild there), by weight. */
function wildKinds(): TreeKind[] {
  return TREE_DATA.filter((t) => t.wild && t.nearWater !== true);
}

function pickKind(u: number): TreeKindId {
  const kinds = wildKinds();
  const total = kinds.reduce((a, k) => a + k.weight, 0);
  let x = u * total;
  for (const k of kinds) {
    x -= k.weight;
    if (x < 0) return k.id;
  }
  return kinds[kinds.length - 1]!.id;
}

const between = (u: number, r: { min: number; max: number }): number => r.min + Math.floor(u * (r.max - r.min + 1));

/**
 * The wild trees of a land (pure, memoised): a HOME grove inside the start land, REALM_OUTER_GROVES further out and a few lone trees, every
 * candidate from its own hash (a refused one never shifts the others), at most REALM_WILD_TREE_MAX. Never on or next to a plot, near the
 * doorstep, near the lava pool, outside the land's window, or side by side. Gen 1 only; another generator gets [] until it brings its own.
 */
export function wildTreesOf(land: TreeLand): WildTree[] {
  const ck = `${land.gen}:${land.seed}:${land.size}`;
  const hit = wildCache.get(ck);
  if (hit) return hit;
  const out: WildTree[] = [];
  if (land.gen === 1) {
    const seed = land.seed >>> 0;
    const h = (a: number, b: number, salt: number): number => hash2(a, b, (seed ^ SALT ^ Math.imul(salt, 0x9e3779b1)) >>> 0);
    const plots = tavernPlot(land);
    const pool = surfacePoolOf(seed);
    const door = plots.door;
    const lo = Math.floor((REALM_MAX - land.size) / 2);
    const ok = (x: number, z: number): boolean => {
      if (x < lo || z < lo || x >= lo + land.size || z >= lo + land.size) return false;
      if (Math.max(Math.abs(x - door.x), Math.abs(z - door.z)) <= REALM_TREE_DOOR_CLEAR) return false;
      if (Math.hypot(x + 0.5 - pool.x, z + 0.5 - pool.z) < pool.r + REALM_TREE_POOL_GAP) return false;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (seededPlot(land, x + dx, z + dz)) return false;
      return !out.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) < REALM_TREE_SPACING);
    };
    const add = (x: number, z: number, kind: TreeKindId): void => {
      if (out.length < REALM_WILD_TREE_MAX && ok(x, z)) out.push({ x, y: groundAt(land.gen, seed, x, z), z, kind });
    };
    // One grove: a centre `dist` from the doorstep, up to `want` trees within `r`. Up to `tries` centres are tried (each from its own hash);
    // the first that fits `trees.min` wins, else the one that fitted most (a centre that falls on a plot never empties the home grove).
    const grove = (g: number, dist: { min: number; max: number }, trees: { min: number; max: number }, r: number, tries: number): void => {
      const want = between(h(g, 0, 4), trees);
      const start = out.length;
      let best: WildTree[] = [];
      for (let t = 0; t < tries; t++) {
        const s = g * 16 + t;
        const a = h(s, 0, 1) * Math.PI * 2;
        const d = dist.min + h(s, 0, 2) * (dist.max - dist.min);
        const cx = door.x + Math.cos(a) * d;
        const cz = door.z + Math.sin(a) * d;
        const kind = pickKind(h(s, 0, 3));
        for (let i = 0; i < want * 6 && out.length - start < want; i++) {
          const ra = h(s, i + 1, 5) * Math.PI * 2;
          const rr = Math.sqrt(h(s, i + 1, 6)) * r;
          // One in four trees of a grove is a neighbour kind: a grove reads as one wood, not a plantation.
          const k = h(s, i + 1, 7) < 0.25 ? pickKind(h(s, i + 1, 8)) : kind;
          add(Math.floor(cx + Math.cos(ra) * rr), Math.floor(cz + Math.sin(ra) * rr), k);
        }
        const got = out.splice(start);
        if (got.length > best.length) best = got;
        if (best.length >= trees.min) break;
      }
      out.push(...best);
    };
    grove(0, REALM_HOME_GROVE.dist, REALM_HOME_GROVE.trees, REALM_HOME_GROVE.r, 8);
    for (let g = 1; g <= REALM_OUTER_GROVES.count; g++) grove(g, REALM_OUTER_GROVES.dist, REALM_OUTER_GROVES.trees, REALM_OUTER_GROVES.r, 3);
    const lone0 = out.length;
    for (let i = 0; i < REALM_LONE_TREES * 4 && out.length - lone0 < REALM_LONE_TREES; i++)
      add(Math.floor(h(99, i, 9) * REALM_MAX), Math.floor(h(99, i, 10) * REALM_MAX), pickKind(h(99, i, 11)));
  } else if (islandGen(land.gen)) {
    // GEN 2 and 4 bring their own list: the island's tree SPOTS (groves by region, homestead framing trees, lone trees; gen2/world.ts).
    for (const t of worldOf(land.gen, land.seed).trees) out.push({ x: t.x, y: t.y, z: t.z, kind: t.kind });
  }
  if (wildCache.size > 64) {
    wildCache.clear();
    wildByKeyCache.clear();
  }
  wildCache.set(ck, out);
  return out;
}

function wildByKey(land: TreeLand): Map<string, WildTree> {
  const ck = `${land.gen}:${land.seed}:${land.size}`;
  let m = wildByKeyCache.get(ck);
  if (!m) {
    m = new Map(wildTreesOf(land).map((t) => [realmKey(t), t]));
    wildByKeyCache.set(ck, m);
  }
  return m;
}

/** The wild trees inside one chunk's columns (the 3D view loads per chunk). */
export function wildTreesInChunk(land: TreeLand, cx: number, cz: number, chunk: number): WildTree[] {
  return wildTreesOf(land).filter((t) => Math.floor(t.x / chunk) === cx && Math.floor(t.z / chunk) === cz);
}

// ---------- the trees as they are now ----------

const isPlanted = (r: RealmTreeRecord | undefined): r is PlantedTreeRecord => !!r && 'plantedAt' in r;
const isGone = (r: RealmTreeRecord | undefined): boolean => !!r && 'gone' in r;

/**
 * GEN 2 GATE (balanceWorld): a land with more wild trees than REALM_WILD_TREE_MAX regrows its stumps that much slower, so the land's
 * regrow ceiling (trees per stump time) stays the gen 1 maximum. Gen 1 lands hold at most REALM_WILD_TREE_MAX: always 1 there.
 */
export function wildRegrowFactor(land: TreeLand | null | undefined): number {
  if (!land) return 1;
  return Math.max(1, wildTreesOf(land).length / REALM_WILD_TREE_MAX);
}

/** The wild stump time with the player's skills (Wanderer scales it like the lakeside's TREE_REGROW_MS) and the land's tree count (gen 2). */
export function realmRegrowMs(state: (Pick<GameState, 'player'> & { realm?: TreeLand }) | null): number {
  if (!state) return REALM_TREE_REGROW_MS;
  return Math.round((REALM_TREE_REGROW_MS * wildRegrowFactor(state.realm) * treeRegrowMsOf(bonusesOf(state.player))) / TREE_REGROW_MS);
}

/** True while the wild tree's host column is as the seed made it: the seeded host (gen 1 grass) with air in the trunk's cells. */
function wildColumnIntact(g: RealmGrid, t: RealmCell): boolean {
  if (!inside(g, t.x, t.y, t.z)) return false;
  const host = getCell(g, t.x, t.y, t.z);
  if (islandGen(g.gen) ? host === R_AIR || host !== baseCell(g.gen, g.seed, t.x, t.y, t.z) : host !== R_GRASS) return false;
  for (let k = 1; k <= REALM_TREE_HEIGHT; k++) if (getCell(g, t.x, t.y + k, t.z) !== R_AIR) return false;
  return true;
}

function wildView(t: WildTree, rec: WildTreeRecord | undefined, at: number, regrowMs: number): RealmTreeView {
  const key = realmKey(t);
  if (rec && rec.felledAt !== null && at - rec.felledAt < regrowMs)
    return { key, x: t.x, y: t.y, z: t.z, kind: t.kind, wild: true, stage: 'stump', hits: 0, readyInMs: rec.felledAt + regrowMs - at, blocksUp: 1 };
  const hits = rec && rec.felledAt === null ? rec.hits : 0;
  return { key, x: t.x, y: t.y, z: t.z, kind: t.kind, wild: true, stage: 'grown', hits, readyInMs: 0, blocksUp: REALM_TREE_HEIGHT };
}

function plantedView(c: RealmCell, key: string, rec: PlantedTreeRecord, at: number): RealmTreeView | null {
  if (!isTreeKindId(rec.kind)) return null;
  const kind = rec.kind;
  if (at >= rec.readyAt) return { key, ...c, kind, wild: false, stage: 'grown', hits: rec.hits, readyInMs: 0, blocksUp: REALM_TREE_HEIGHT };
  const sprout = at < rec.plantedAt + (rec.readyAt - rec.plantedAt) * REALM_TREE_SPROUT_SHARE;
  return { key, ...c, kind, wild: false, stage: sprout ? 'sprout' : 'young', hits: 0, readyInMs: rec.readyAt - at, blocksUp: sprout ? 1 : REALM_TREE_HEIGHT };
}

/** The tree standing on `host` at `at` (wild or planted, any stage), or null. `g` = the decoded grid (the column check). */
export function realmTreeAt(realm: RealmState, g: RealmGrid, host: RealmCell, at: number, regrowMs: number = REALM_TREE_REGROW_MS): RealmTreeView | null {
  const key = realmKey(host);
  const rec = realm.trees?.[key];
  if (isPlanted(rec)) return plantedView(host, key, rec, at);
  if (isGone(rec)) return null;
  const wild = wildByKey(realm).get(key);
  if (!wild || realm.plants[key] || !wildColumnIntact(g, wild)) return null;
  return wildView(wild, rec as WildTreeRecord | undefined, at, regrowMs);
}

/** Every tree on the land at `at` (wild ones whose column is intact, then the planted ones), for the 3D view. */
export function realmTrees(realm: RealmState, g: RealmGrid, at: number, regrowMs: number = REALM_TREE_REGROW_MS): RealmTreeView[] {
  const out: RealmTreeView[] = [];
  for (const t of wildTreesOf(realm)) {
    const rec = realm.trees?.[realmKey(t)];
    if (isGone(rec) || isPlanted(rec) || realm.plants[realmKey(t)] || !wildColumnIntact(g, t)) continue;
    out.push(wildView(t, rec as WildTreeRecord | undefined, at, regrowMs));
  }
  for (const [key, rec] of Object.entries(realm.trees ?? {})) {
    if (!isPlanted(rec)) continue;
    const c = parseRealmKey(key);
    const v = c ? plantedView(c, key, rec, at) : null;
    if (v) out.push(v);
  }
  return out;
}

/** Reserve the eventual trunk for building without making a sprout taller for walking. */
export function plantedTrunkAt(realm: Pick<RealmState, 'trees'>, cell: RealmCell): boolean {
  if (!realm.trees) return false;
  for (let k = 1; k <= REALM_TREE_HEIGHT; k++) {
    if (isPlanted(realm.trees[realmKey({ ...cell, y: cell.y - k })])) return true;
  }
  return false;
}

/** Planted trees on the land (for REALM_TREE_CAP). */
export const plantedTreeCount = (realm: Pick<RealmState, 'trees'>): number => Object.values(realm.trees ?? {}).filter(isPlanted).length;

/**
 * The tree whose trunk fills `cell` (a cell 1..blocksUp above a tree's host), or null. Place, plant and the walk (HOOK, WG2) read it:
 * a trunk is solid for blocks; a canopy never blocks. Give realmRegrowMs(state) as `regrowMs`: a stump fills one cell, a grown trunk more.
 */
export function realmTreeTrunkAt(realm: RealmState, g: RealmGrid, cell: RealmCell, at: number, regrowMs: number = REALM_TREE_REGROW_MS): RealmTreeView | null {
  for (let k = 1; k <= REALM_TREE_HEIGHT; k++) {
    const t = realmTreeAt(realm, g, { x: cell.x, y: cell.y - k, z: cell.z }, at, regrowMs);
    if (t && k <= t.blocksUp) return t;
  }
  return null;
}

/** The trunk cells of every tree (keys "x,y,z"), for a walk or place check that wants them all at once. */
export function realmTreeTrunkCells(realm: RealmState, g: RealmGrid, at: number, regrowMs: number = REALM_TREE_REGROW_MS): Set<string> {
  const out = new Set<string>();
  for (const t of realmTrees(realm, g, at, regrowMs)) for (let k = 1; k <= t.blocksUp; k++) out.add(realmKey({ x: t.x, y: t.y + k, z: t.z }));
  return out;
}

const reachBonus = (state: GameState): number => Math.max(0, blockReachOf(bonusesOf(state.player)) - BLOCK_REACH);
const trunkOf = (host: RealmCell): RealmCell => ({ x: host.x, y: host.y + 1, z: host.z });

// ---------- chop ----------

export type RealmChopResult =
  | { ok: false; problem: RealmProblem; leftMs?: number }
  | { ok: true; kind: 'hit'; state: GameState; tree: RealmTreeView; hits: number }
  | { ok: true; kind: 'felled'; state: GameState; tree: RealmTreeView; loot: Partial<Record<MaterialId, number>>; rank: Rank };

function withTrees(state: GameState, trees: Record<string, RealmTreeRecord>): GameState {
  return { ...state, realm: { ...state.realm, trees } };
}

/** Wild records that say nothing any more (a stump whose time is up, no hits) are dropped, so the save stays small. */
function pruneTrees(trees: Record<string, RealmTreeRecord>, at: number, regrowMs: number): Record<string, RealmTreeRecord> {
  const out: Record<string, RealmTreeRecord> = {};
  for (const [k, r] of Object.entries(trees)) {
    if ('felledAt' in r && r.felledAt !== null && at - r.felledAt >= regrowMs) continue;
    if ('felledAt' in r && r.felledAt === null && r.hits === 0) continue;
    out[k] = r;
  }
  return out;
}

/**
 * One swing at the tree on `host`. `lastChopAt` = the last swing (the client's / API's axe clock; chopCooldownOf apart). With `ground`
 * (default) the loot pops out as realm drops at the trunk; else it goes straight into the bag. Problems: no_tree, regrowing (a stump,
 * leftMs), growing (a planted tree not grown, leftMs), reach, cooldown.
 */
export function chopRealmTree(state: GameState, g: RealmGrid, host: RealmCell, at: number, lastChopAt: number, rng: Rng, body: RealmBody | null, ground = true): RealmChopResult {
  const regrow = realmRegrowMs(state);
  const tree = realmTreeAt(state.realm, g, host, at, regrow);
  if (!tree) return { ok: false, problem: 'no_tree' };
  if (body && !inRealmReach(feetCell(body), trunkOf(host), reachBonus(state))) return { ok: false, problem: 'reach' };
  if (tree.stage === 'stump') return { ok: false, problem: 'regrowing', leftMs: tree.readyInMs };
  if (tree.stage !== 'grown') return { ok: false, problem: 'growing', leftMs: tree.readyInMs };
  if (toolProblem(state.player, 'axe')) return { ok: false, problem: 'no_axe' }; // TOOLS 21 DEC (toolNeed.ts)
  const skills = bonusesOf(state.player);
  if (at - lastChopAt < chopCooldownOf(skills)) return { ok: false, problem: 'cooldown' };
  const key = tree.key;
  const trees = pruneTrees(state.realm.trees ?? {}, at, regrow);
  const prev = state.realm.trees?.[key];
  const hits = tree.hits + (ownedAxe(state.player.gear)?.hitsPerSwing ?? 1);
  if (hits < treeHitsNeeded(state.player.gear, TREE_HITS)) {
    const rec: RealmTreeRecord = isPlanted(prev) ? { ...prev, hits } : { kind: tree.kind, hits, felledAt: null };
    return { ok: true, kind: 'hit', state: withTrees(state, { ...trees, [key]: rec }), tree: { ...tree, hits }, hits };
  }
  const { loot, rank } = fellRoll(rng);
  const sapling = saplingOf(tree.kind);
  const saplings = tree.wild ? (rng() < REALM_SAPLING_WILD_CHANCE ? 1 : 0) : REALM_SAPLING_BACK + (rng() < REALM_SAPLING_EXTRA_CHANCE ? 1 : 0);
  if (saplings > 0) loot[sapling] = saplings;
  const gems = g.gen === 4 ? GEN4_TREE_GEMS : REALM_TREE_GEMS;
  const paid = applyChange(state, { reason: 'chop', ...(ground ? {} : { materials: loot }), ...(gems > 0 ? { gems } : {}), note: `${tree.kind}@realm@${key}` }, at);
  if (!paid) return { ok: false, problem: 'no_tree' };
  const next = { ...trees };
  if (tree.wild) next[key] = { kind: tree.kind, hits: 0, felledAt: at };
  else delete next[key];
  let s = recordTreeFelled(grantXp(withTrees(paid, next), { t: 'tree' }, at), at);
  if (ground) s = popRealmBreakDrops(s, trunkOf(host), loot, 'chop', at);
  return { ok: true, kind: 'felled', state: s, tree: { ...tree, hits: 0, stage: tree.wild ? 'stump' : tree.stage }, loot, rank };
}

// ---------- plant a sapling ----------

/** Why `sapling` cannot be planted on `host` now (null = it can). `body` null = no reach check. */
export function realmTreePlantProblem(state: GameState, g: RealmGrid, host: RealmCell, sapling: string, at: number, body: RealmBody | null): RealmProblem | null {
  return realmSaplingProblem(state.realm, g, host, sapling, at, body, body ? reachBonus(state) : 0);
}

/** Same placement check for the pointer, which only has the visible realm and reach bonus. */
export function realmSaplingProblem(realm: RealmState, g: RealmGrid, host: RealmCell, sapling: string, at: number, body: RealmBody | null, bonus: number): RealmProblem | null {
  if (!treeKindOfSapling(sapling)) return 'unknown';
  if (!inside(g, host.x, host.y, host.z)) return 'outside';
  if (host.y + REALM_TREE_HEIGHT >= g.h) return 'too_high';
  if (protectedPlot(g, host.x, host.z)) return 'protected';
  if (!isSolid(g, host.x, host.y, host.z) || getCell(g, host.x, host.y, host.z) === R_BEDROCK) return 'no_block';
  const kind = kindOf(g, host.x, host.y, host.z);
  if (realmNoTop(kind)) return 'stairs'; // a roof slope, a half slab or a post (S4) has no flat top either (like place.ts)
  if (!realmSoilHost(kind)) return 'needs_soil';
  for (let k = 1; k <= REALM_TREE_HEIGHT; k++) if (getCell(g, host.x, host.y + k, host.z) !== R_AIR) return 'taken';
  if (realm.plants[realmKey(host)]) return 'taken';
  for (let dz = -(REALM_TREE_SPACING - 1); dz < REALM_TREE_SPACING; dz++)
    for (let dx = -(REALM_TREE_SPACING - 1); dx < REALM_TREE_SPACING; dx++)
      for (let dy = -REALM_TREE_HEIGHT; dy <= REALM_TREE_HEIGHT; dy++)
        if (realmTreeAt(realm, g, { x: host.x + dx, y: host.y + dy, z: host.z + dz }, at)) return dx === 0 && dz === 0 && dy === 0 ? 'taken' : 'tree_space';
  if (plantedTreeCount(realm) >= REALM_TREE_CAP) return 'too_many_trees';
  if (body && !inRealmReach(feetCell(body), host, bonus)) return 'reach';
  return null;
}

export type RealmTreePlantResult = { ok: true; state: GameState; tree: RealmTreeView } | { ok: false; problem: RealmProblem };

/** Plants one bag sapling on a host block (ledger 'plant', note "<sapling>@realm@x,y,z"); it grows in its kind's growMs (Green thumb scales it). */
export function plantRealmTree(state: GameState, g: RealmGrid, host: RealmCell, sapling: string, at: number, body: RealmBody | null): RealmTreePlantResult {
  const kind = treeKindOfSapling(sapling);
  if (!kind) return { ok: false, problem: 'unknown' };
  if ((state.player.materials[sapling as MaterialId] ?? 0) < 1) return { ok: false, problem: 'empty' };
  const problem = realmTreePlantProblem(state, g, host, sapling, at, body);
  if (problem) return { ok: false, problem };
  const key = realmKey(host);
  const paid = applyChange(state, { reason: 'plant', materials: { [sapling]: -1 }, note: `${sapling}@realm@${key}` }, at);
  if (!paid) return { ok: false, problem: 'empty' };
  const rec: PlantedTreeRecord = { kind: kind.id, plantedAt: at, readyAt: at + growMsScaled(getTreeKind(kind.id).growMs, bonusesOf(state.player)), hits: 0 };
  const s = withTrees(paid, { ...(state.realm.trees ?? {}), [key]: rec });
  return { ok: true, state: s, tree: plantedView(host, key, rec, at)! };
}
