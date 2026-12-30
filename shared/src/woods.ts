// THE WOOD OF THE TOWN PARK (was R22-PLACE THE WOODLAND; one place with the park since 24 Dec 2026, the land itself: woodsLayout.ts). You chop its
// trees, break its rocks, pick its berries, mushrooms and herbs, and fish in the river, with the tools and items the game already has: wood and
// tree finds as at the lake, coal and ore, the wild patches of the land.
// Nothing here pays gems. What was used rests in GameState.woods (optional, SAVE 70) and grows back in real time.
// Pure: the time and the rng are passed in; every item goes through applyChange (ledger 'chop' / 'pickup'). The look is client three/woods/.
import { AXE_COOLDOWN_MS, BUILD_CELL } from './config.ts';
import {
  WOODS_HOLLOW_LOOT, WOODS_REACH_PX, WOODS_ROCK_COAL, WOODS_ROCK_COOLDOWN_MS, WOODS_ROCK_COPPER_CHANCE, WOODS_ROCK_HITS, WOODS_ROCK_IRON_CHANCE, WOODS_TREES, type WoodsTreeKind,
} from './config/woods.ts';
import { getFurnitureType, poseAtCell, type FurnitureLookup } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { ownedAxe, ownedPickaxe } from './gear.ts';
import { recordTreeFelled } from './hats.ts';
import { applyChange } from './ledger.ts';
import { FORAGE_KINDS } from './realm/forage.ts';
import { rngInt } from './rng.ts';
import { treeHitsNeeded } from './sweep.ts';
import { toolProblem } from './toolNeed.ts';
import { inPondCell, riverEdge, WOODS, WOODS_NODES, woodsBlocked, woodsCell, woodsNode, woodsRegrowMs, woodsTool, type WoodsNode } from './woodsLayout.ts';
import { grantXp } from './xp.ts';
import type { Facing, FurnitureItem, FurnitureType, MaterialId, Point, Rng } from './types.ts';

/** One used thing: the hits so far, or when it fell / broke / was picked. */
export interface WoodsUsed { hits?: number; at?: number }
export interface WoodsState {
  /** Only things that were touched and have not grown back. */
  nodes: Record<string, WoodsUsed>;
  /** The tool can swing again from this time. */
  readyAt?: number;
}

/** The saved state, read with care: an odd or missing value is a whole wood. */
export function woodsState(state: Pick<GameState, 'woods'>): WoodsState {
  const raw = state.woods as unknown;
  const o = raw && typeof raw === 'object' ? (raw as Partial<WoodsState>) : {};
  const nodes: Record<string, WoodsUsed> = {};
  if (o.nodes && typeof o.nodes === 'object') {
    for (const [id, u] of Object.entries(o.nodes)) {
      if (!u || typeof u !== 'object') continue;
      const hits = Number.isFinite(u.hits) ? Math.max(0, u.hits!) : undefined;
      const at = Number.isFinite(u.at) ? u.at! : undefined;
      if (hits || at !== undefined) nodes[id] = { ...(hits ? { hits } : {}), ...(at !== undefined ? { at } : {}) };
    }
  }
  return { nodes, ...(Number.isFinite(o.readyAt) ? { readyAt: o.readyAt! } : {}) };
}

/** ms until a used thing is back (0 = whole). Used further ahead than its own time = a clock that ran back: whole again (it used to stay locked until that day). */
export function woodsLeftMs(w: WoodsState, n: Pick<WoodsNode, 'id' | 'kind'>, now: number): number {
  const at = w.nodes[n.id]?.at;
  if (at === undefined) return 0;
  const full = woodsRegrowMs(n.kind);
  return at - now > full ? 0 : Math.max(0, Math.min(full, at + full - now));
}

export interface WoodsNodeView extends WoodsNode {
  hits: number;
  /** 0 = whole. */
  leftMs: number;
}
export function woodsView(state: Pick<GameState, 'woods'>, now: number): WoodsNodeView[] {
  const w = woodsState(state);
  return WOODS_NODES.map((n) => ({ ...n, hits: w.nodes[n.id]?.hits ?? 0, leftMs: woodsLeftMs(w, n, now) }));
}

export type WoodsHitProblem = 'unknown' | 'reach' | 'tool' | 'bag';
export type WoodsHitResult =
  | { kind: 'hit'; hits: number; need: number }
  | { kind: 'done'; loot: Partial<Record<MaterialId, number>>; name?: string }
  | { kind: 'cooldown' }
  | { kind: 'resting'; leftMs: number }
  | { kind: 'refused'; problem: WoodsHitProblem };

const pay = (loot: Partial<Record<MaterialId, number>>, id: MaterialId, n: number): void => void (loot[id] = (loot[id] ?? 0) + n);

/** What a broken rock gives: coal, and by chance one copper or iron ore. */
export function rockLoot(rng: Rng): Partial<Record<MaterialId, number>> {
  const loot: Partial<Record<MaterialId, number>> = {};
  pay(loot, 'coal', rngInt(rng, WOODS_ROCK_COAL.min, WOODS_ROCK_COAL.max));
  const r = rng();
  if (r < WOODS_ROCK_IRON_CHANCE) pay(loot, 'iron_ore', 1);
  else if (r < WOODS_ROCK_IRON_CHANCE + WOODS_ROCK_COPPER_CHANCE) pay(loot, 'copper_ore', 1);
  return loot;
}

/** What a felled tree of this kind gives: its wood, and by one roll at most one extra. */
export function woodsTreeLoot(kind: WoodsTreeKind, rng: Rng): Partial<Record<MaterialId, number>> {
  const { wood, extras } = WOODS_TREES[kind];
  const loot: Partial<Record<MaterialId, number>> = { wood: rngInt(rng, wood.min, wood.max) };
  let r = rng();
  for (const [id, chance] of Object.entries(extras) as [MaterialId, number][]) {
    if (r < chance) {
      pay(loot, id, 1);
      break;
    }
    r -= chance;
  }
  return loot;
}

/** One swing at a tree or a rock, or one pick at a patch; `from` = where the avatar stands (px). Refusals change nothing. */
export function hitWoods(state: GameState, id: string, from: Point, now: number, rng: Rng): { state: GameState; result: WoodsHitResult } {
  const no = (result: WoodsHitResult): { state: GameState; result: WoodsHitResult } => ({ state, result });
  const n = woodsNode(id);
  if (!n) return no({ kind: 'refused', problem: 'unknown' });
  if (!(Math.hypot(from.x - n.x, from.y - n.y) <= WOODS_REACH_PX)) return no({ kind: 'refused', problem: 'reach' });
  const tool = woodsTool(n);
  if (tool && toolProblem(state.player, tool)) return no({ kind: 'refused', problem: 'tool' });
  const w = woodsState(state);
  const left = woodsLeftMs(w, n, now);
  if (left > 0) return no({ kind: 'resting', leftMs: left });
  const cool = n.kind === 'tree' ? AXE_COOLDOWN_MS : n.kind === 'rock' ? WOODS_ROCK_COOLDOWN_MS : 0;
  // (a readyAt far ahead is a clock that ran back: never a lock)
  if (cool > 0 && w.readyAt !== undefined && now < w.readyAt && w.readyAt - now <= cool) return no({ kind: 'cooldown' });
  // Grown-back things leave the record, so it stays small.
  const nodes: Record<string, WoodsUsed> = {};
  for (const [k, u] of Object.entries(w.nodes)) {
    const other = woodsNode(k);
    if (k !== id && other && (u.at === undefined || woodsLeftMs(w, other, now) > 0)) nodes[k] = u;
  }
  const withNode = (s: GameState, u: WoodsUsed): GameState => ({ ...s, woods: { nodes: { ...nodes, [id]: u }, ...(cool > 0 ? { readyAt: now + cool } : {}) } });

  if (n.kind === 'patch') {
    const k = FORAGE_KINDS.find((f) => f.id === n.forage)!;
    const loot = { [k.item]: k.qty } as Partial<Record<MaterialId, number>>;
    const paid = applyChange(state, { reason: 'pickup', materials: loot, note: `woods ${k.id}` }, now);
    return paid ? { state: withNode(paid, { at: now }), result: { kind: 'done', loot, name: k.name } } : no({ kind: 'refused', problem: 'bag' });
  }
  const gear = state.player.gear;
  const before = w.nodes[id]?.at === undefined ? (w.nodes[id]?.hits ?? 0) : 0;
  const hits = before + ((n.kind === 'tree' ? ownedAxe(gear) : ownedPickaxe(gear))?.hitsPerSwing ?? 1);
  const need = n.kind === 'tree' ? treeHitsNeeded(gear, WOODS_TREES[n.tree!].hits) : WOODS_ROCK_HITS;
  if (hits < need) return { state: withNode(state, { hits }), result: { kind: 'hit', hits, need } };
  const loot = n.kind === 'tree' ? woodsTreeLoot(n.tree!, rng) : rockLoot(rng);
  if (n.hollow) Object.assign(loot, WOODS_HOLLOW_LOOT);
  const paid = applyChange(state, { reason: n.kind === 'tree' ? 'chop' : 'pickup', materials: loot, note: `woods ${n.tree ?? n.kind}` }, now);
  if (!paid) return no({ kind: 'refused', problem: 'bag' });
  const ore = (loot.copper_ore ?? 0) + (loot.iron_ore ?? 0) + (loot.coal ?? 0);
  const done = n.kind === 'tree' ? recordTreeFelled(grantXp(paid, { t: 'tree' }, now), now) : grantXp(paid, { t: 'ore', qty: ore }, now);
  return { state: withNode(done, { at: now }), result: { kind: 'done', loot } };
}

/** The state of a player who walked in: `woods` exists from now on (the staged step counts as used). */
export const enteredWoods = (state: GameState): GameState => (state.woods ? state : { ...state, woods: { nodes: {} } });

// ---------- blockers of a data place (South Beach) ----------

const TYPE = 'woods_block';
const WIDE = [16, 8, 4, 2, 1] as const;
const blockType = (w: number): FurnitureType =>
  ({
    id: `${TYPE}_${w}`, name: 'Woods', icon: { shape: 'table', colors: ['forest', 'green'] }, category: 'square', theme: 'tavern', placeIn: 'hotel', appeal: 0,
    w: w * BUILD_CELL, d: BUILD_CELL, height: 80, blocks: true, sittable: false, surface: false, onSurface: false, wall: false,
    facings: ['down'], standPoint: { dx: 0, dy: 24 }, seats: [], baseValue: 1, rank: 'common', inCatalog: false,
  }) as unknown as FurnitureType;
const TYPES = new Map<string, FurnitureType>(WIDE.map((w) => [`${TYPE}_${w}`, blockType(w)]));
/** Those blocker types first, then the furniture registry. */
export const woodsLookup: FurnitureLookup = (typeId) => TYPES.get(typeId) ?? getFurnitureType(typeId);

/** Blocked cells as runs of invisible pieces (woodsLookup types), for the nav grid of a data place (South Beach). */
export function cellBlockers(roomId: number, w: number, h: number, uid0: number, blocked: (c: number, r: number) => boolean): FurnitureItem[] {
  const out: FurnitureItem[] = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; ) {
      let run = 0;
      while (c + run < w && blocked(c + run, r)) run++;
      for (let left = run, at = c; left > 0; ) {
        const wide = WIDE.find((x) => x <= left)!;
        const p = poseAtCell(woodsLookup(`${TYPE}_${wide}`), 'down' as Facing, at, r);
        out.push({ uid: uid0 - out.length, typeId: `${TYPE}_${wide}`, ownerId: 0, roomId, x: p.x, y: p.y, facing: 'down', onItemUid: null });
        at += wide;
        left -= wide;
      }
      c += Math.max(1, run);
    }
  }
  return out;
}

const px = (p: { x: number; y: number }): Point => ({ x: p.x * BUILD_CELL, y: p.y * BUILD_CELL });
/** True when a point (px) is river water you can cast into. */
export function woodsWaterAt(p: Point): boolean {
  if (p.x < 0 || p.y < 0 || p.x >= WOODS.w * BUILD_CELL || p.y >= WOODS.h * BUILD_CELL) return false;
  const c = Math.floor(p.x / BUILD_CELL);
  const r = Math.floor(p.y / BUILD_CELL);
  if (inPondCell(c, r)) return false; // the pond is the lake's own water (lakesideApi castAt)
  const k = woodsCell(c, r);
  return k !== 'bridge' && k !== 'jetty' && riverEdge(p.x / BUILD_CELL, p.y / BUILD_CELL) < 0;
}

/** The free cells beside a thing (px middles), nearest to `from` first: where you stand to use it. */
export function woodsStands(n: Pick<WoodsNode, 'x' | 'y'>, from: Point): Point[] {
  const c = Math.floor(n.x / BUILD_CELL);
  const r = Math.floor(n.y / BUILD_CELL);
  const out: Point[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((dc || dr) && !woodsBlocked(c + dc, r + dr)) out.push(px({ x: c + dc + 0.5, y: r + dr + 0.5 }));
  }
  return out.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
}

/** The bank cell to cast from into `target` (px), and where the bobber lands: near the bank, never under the bridge. Null = no bank in reach. */
export function woodsCast(from: Point, target: Point, reach: number): { spot: Point; bobber: Point } | null {
  if (!woodsWaterAt(target)) return null;
  let best: { spot: Point; score: number } | null = null;
  const c0 = Math.floor(target.x / BUILD_CELL);
  const r0 = Math.floor(target.y / BUILD_CELL);
  const n = Math.ceil(reach / BUILD_CELL);
  for (let r = r0 - n; r <= r0 + n; r++) for (let c = c0 - n; c <= c0 + n; c++) {
    if (c < 0 || r < 0 || c >= WOODS.w || r >= WOODS.h || woodsBlocked(c, r)) continue;
    const p = px({ x: c + 0.5, y: r + 0.5 });
    const d = Math.hypot(p.x - target.x, p.y - target.y);
    if (d > reach) continue;
    const score = d * 0.8 + Math.hypot(p.x - from.x, p.y - from.y);
    if (!best || score < best.score) best = { spot: p, score };
  }
  return best ? { spot: best.spot, bobber: { ...target } } : null;
}
