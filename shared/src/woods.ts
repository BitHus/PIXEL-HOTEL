// R22-PLACE THE WOODLAND (owner 22 Dec: "town, forest, paths, style"): winding paths, a river with a stone bridge, dense forest. A DATA ROOM
// like the castle square (negative id, never saved). You chop its trees, break its rocks, pick its berries, mushrooms and herbs, and fish
// in the river, with the tools and items the game already has: wood and tree finds as at the lake, coal and ore, the wild patches of the land.
// Nothing here pays gems. What was used rests in GameState.woods (optional, SAVE 70) and grows back in real time.
// Pure: the time and the rng are passed in; every item goes through applyChange (ledger 'chop' / 'pickup'). The look is client three/woods/.
import data from '../data/woods.json';
import { AXE_COOLDOWN_MS, BUILD_CELL, TREE_HITS } from './config.ts';
import {
  WOODS_FORAGE_REGROW_MS, WOODS_REACH_PX, WOODS_ROCK_COAL, WOODS_ROCK_COOLDOWN_MS, WOODS_ROCK_COPPER_CHANCE, WOODS_ROCK_HITS, WOODS_ROCK_IRON_CHANCE,
  WOODS_ROCK_REGROW_MS, WOODS_ROOM_ID, WOODS_TREE_REGROW_MS,
} from './config/woods.ts';
import { getFurnitureType, poseAtCell, roomBlockers, type FurnitureLookup } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { ownedAxe, ownedPickaxe } from './gear.ts';
import { recordTreeFelled } from './hats.ts';
import { applyChange } from './ledger.ts';
import { buildNavGrid, type NavGrid } from './nav.ts';
import { FORAGE_KINDS, type ForageKind } from './realm/forage.ts';
import { rngInt } from './rng.ts';
import { ROOM_SHAPES, type Room, type RoomKind, type RoomShape } from './room.ts';
import { treeHitsNeeded } from './sweep.ts';
import { toolProblem, type NeededTool } from './toolNeed.ts';
import { fellRoll } from './woodcut.ts';
import { grantXp } from './xp.ts';
import type { Facing, FurnitureItem, FurnitureType, MaterialId, Point, Rect, Rng } from './types.ts';

type XY = readonly [number, number];
interface CellRect { c: number; r: number; w: number; h: number }
interface WoodsData {
  w: number;
  h: number;
  arrival: { x: number; y: number };
  arrivalLand: { x: number; y: number };
  exits: { town: CellRect; land: CellRect };
  river: { mid: number; a1: number; f1: number; p1: number; a2: number; f2: number; p2: number; half: number; pool: { c: number; w: number; add: number } };
  bridge: { c: number; w: number };
  jetty: { c: number; w: number; len: number };
  clearings: { x: number; y: number; r: number }[];
  pathOpen: number;
  bankOpen: number;
  paths: XY[][];
  trees: XY[];
  rocks: XY[];
  patches: { at: XY; kind: ForageKind }[];
}
export const WOODS = data as unknown as WoodsData;
export const isWoodsRoomId = (id: number): boolean => id === WOODS_ROOM_ID;

// ---------- the land: river, paths, clearings (cells; also asked by the 3D ground, which reaches past the room) ----------

/** The river's middle line (y in cells) at column x. */
export function riverMid(x: number): number {
  const r = WOODS.river;
  return r.mid + r.a1 * Math.sin(x * r.f1 + r.p1) + r.a2 * Math.sin(x * r.f2 + r.p2);
}
/** Half the river's width at column x (the pool in the west is wider). */
export function riverHalf(x: number): number {
  const { half, pool } = WOODS.river;
  const k = (x - pool.c) / pool.w;
  return half + pool.add * Math.exp(-k * k);
}
/** Cells to the river's edge: negative = in the water. */
export const riverEdge = (x: number, y: number): number => Math.abs(y - riverMid(x)) - riverHalf(x);

/** The paths as smooth lines (Catmull-Rom through the data's points, in cells). */
export const WOODS_PATHS: readonly (readonly XY[])[] = WOODS.paths.map((pts) => {
  const out: XY[] = [];
  const at = (i: number): XY => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const f = (n: 0 | 1): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(at(pts.length - 1));
  return out;
});

/** Cells to the middle of the nearest path. */
export function pathDist(x: number, y: number): number {
  let best = Infinity;
  for (const line of WOODS_PATHS) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]!;
      const [bx, by] = line[i]!;
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
  }
  return best;
}

/** Cells of open ground left before the dense forest: positive = open, negative = forest (the edge is ragged, no rng). */
export function woodsOpenness(x: number, y: number): number {
  const ragged = 0.55 * Math.sin(x * 1.3 + y * 0.7) + 0.45 * Math.sin(y * 1.7 - x * 0.6 + 2);
  let open = WOODS.pathOpen - pathDist(x, y) + ragged * 0.4;
  open = Math.max(open, WOODS.bankOpen - riverEdge(x, y) + ragged * 0.5);
  for (const c of WOODS.clearings) open = Math.max(open, c.r - Math.hypot(x - c.x, y - c.y) + ragged);
  return open;
}

/** The bridge deck: its columns, and the rows that cross the water (whole cells, one on each bank). */
export const woodsBridge = (): CellRect => {
  const mid = riverMid(WOODS.bridge.c + WOODS.bridge.w / 2);
  const half = riverHalf(WOODS.bridge.c + WOODS.bridge.w / 2);
  const r = Math.floor(mid - half) - 1;
  return { c: WOODS.bridge.c, r, w: WOODS.bridge.w, h: Math.ceil(mid + half) + 1 - r };
};
/** The plank jetty: from the south bank out over the pool. */
export const woodsJetty = (): CellRect => {
  const { c, w, len } = WOODS.jetty;
  const edge = riverMid(c + w / 2) + riverHalf(c + w / 2);
  const r = Math.ceil(edge) - len;
  return { c, r, w, h: len + 1 };
};
const inCells = (a: CellRect, c: number, r: number): boolean => c >= a.c && c < a.c + a.w && r >= a.r && r < a.r + a.h;

export type WoodsCell = 'open' | 'water' | 'forest' | 'bridge' | 'jetty';
/** What a cell of the woodland is (the walk rule and the look agree on it). */
export function woodsCell(c: number, r: number): WoodsCell {
  if (inCells(woodsBridge(), c, r)) return 'bridge';
  if (inCells(woodsJetty(), c, r)) return 'jetty';
  if (riverEdge(c + 0.5, r + 0.5) < 0.35) return 'water';
  const b = woodsBridge();
  // The bridge's stone sides stand on the cells beside the deck: you walk over it, not off it.
  if (inCells({ c: b.c - 1, r: b.r + 1, w: b.w + 2, h: b.h - 2 }, c, r)) return 'water';
  for (const e of [WOODS.exits.town, WOODS.exits.land]) if (inCells(e, c, r)) return 'open';
  if (c === 0 || r === 0 || c === WOODS.w - 1 || r === WOODS.h - 1) return 'forest';
  return woodsOpenness(c + 0.5, r + 0.5) > 0 ? 'open' : 'forest';
}

// ---------- the things to use ----------

export type WoodsNodeKind = 'tree' | 'rock' | 'patch';
export interface WoodsNode {
  id: string;
  kind: WoodsNodeKind;
  /** Middle, in px. */
  x: number;
  y: number;
  /** A patch's plant. */
  forage?: ForageKind;
}
const node = (kind: WoodsNodeKind, at: XY, forage?: ForageKind): WoodsNode => ({
  id: `${kind[0]}${Math.floor(at[0])}_${Math.floor(at[1])}`, kind, x: at[0] * BUILD_CELL, y: at[1] * BUILD_CELL, ...(forage ? { forage } : {}),
});
export const WOODS_NODES: readonly WoodsNode[] = [
  ...WOODS.trees.map((t) => node('tree', t)), ...WOODS.rocks.map((t) => node('rock', t)), ...WOODS.patches.map((p) => node('patch', p.at, p.kind)),
];
export const woodsNode = (id: string): WoodsNode | null => WOODS_NODES.find((n) => n.id === id) ?? null;
/** The tool a thing needs (patches: bare hands). */
export const woodsTool = (n: Pick<WoodsNode, 'kind'>): NeededTool | null => (n.kind === 'tree' ? 'axe' : n.kind === 'rock' ? 'pickaxe' : null);
export const woodsRegrowMs = (kind: WoodsNodeKind): number => (kind === 'tree' ? WOODS_TREE_REGROW_MS : kind === 'rock' ? WOODS_ROCK_REGROW_MS : WOODS_FORAGE_REGROW_MS);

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

/** ms until a used thing is back (0 = whole). A clock that ran back never locks a thing for longer than its own time. */
export function woodsLeftMs(w: WoodsState, n: Pick<WoodsNode, 'id' | 'kind'>, now: number): number {
  const at = w.nodes[n.id]?.at;
  if (at === undefined) return 0;
  const full = woodsRegrowMs(n.kind);
  return Math.max(0, Math.min(full, at + full - now));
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
  const need = n.kind === 'tree' ? treeHitsNeeded(gear, TREE_HITS) : WOODS_ROCK_HITS;
  if (hits < need) return { state: withNode(state, { hits }), result: { kind: 'hit', hits, need } };
  const loot = n.kind === 'tree' ? fellRoll(rng).loot : rockLoot(rng);
  const paid = applyChange(state, { reason: n.kind === 'tree' ? 'chop' : 'pickup', materials: loot, note: `woods ${n.kind}` }, now);
  if (!paid) return no({ kind: 'refused', problem: 'bag' });
  const ore = (loot.copper_ore ?? 0) + (loot.iron_ore ?? 0) + (loot.coal ?? 0);
  const done = n.kind === 'tree' ? recordTreeFelled(grantXp(paid, { t: 'tree' }, now), now) : grantXp(paid, { t: 'ore', qty: ore }, now);
  return { state: withNode(done, { at: now }), result: { kind: 'done', loot } };
}

/** The state of a player who walked in: `woods` exists from now on (the staged step counts as used). */
export const enteredWoods = (state: GameState): GameState => (state.woods ? state : { ...state, woods: { nodes: {} } });

// ---------- the room ----------

const TYPE = 'woods_block';
const WIDE = [16, 8, 4, 2, 1] as const;
const blockType = (w: number): FurnitureType =>
  ({
    id: `${TYPE}_${w}`, name: 'Woods', icon: { shape: 'table', colors: ['forest', 'green'] }, category: 'square', theme: 'tavern', placeIn: 'hotel', appeal: 0,
    w: w * BUILD_CELL, d: BUILD_CELL, height: 80, blocks: true, sittable: false, surface: false, onSurface: false, wall: false,
    facings: ['down'], standPoint: { dx: 0, dy: 24 }, seats: [], baseValue: 1, rank: 'common', inCatalog: false,
  }) as unknown as FurnitureType;
const TYPES = new Map<string, FurnitureType>(WIDE.map((w) => [`${TYPE}_${w}`, blockType(w)]));
/** The woodland's own blocker types first, then the furniture registry. */
export const woodsLookup: FurnitureLookup = (typeId) => TYPES.get(typeId) ?? getFurnitureType(typeId);

function ensureShape(): void {
  if (ROOM_SHAPES.some((s) => s.id === 'woodland')) return;
  const level = { rects: [{ x: 0, y: 0, w: WOODS.w, h: WOODS.h }], door: { x: WOODS.exits.town.c + WOODS.exits.town.w / 2 } };
  const shape: RoomShape = { id: 'woodland', name: 'The Woodland', kind: 'public' as unknown as RoomKind, levels: [level, level, level] };
  ROOM_SHAPES.push(shape);
}

export function woodsRoom(): Room {
  ensureShape();
  return {
    id: WOODS_ROOM_ID, kind: 'hotel', level: 1, shape: 'woodland', w: WOODS.w * BUILD_CELL, h: WOODS.h * BUILD_CELL,
    floorStyle: 'oak_planks', wallStyle: 'plaster', blocks: {}, plants: {}, drops: [], ownerId: 0, private: false,
  };
}

/** True when the avatar cannot stand on this cell: water, dense forest, or a tree or rock on it (a stump too: it grows back under you). */
export function woodsBlocked(c: number, r: number): boolean {
  const k = woodsCell(c, r);
  if (k === 'water' || k === 'forest') return true;
  return WOODS_NODES.some((n) => n.kind !== 'patch' && Math.floor(n.x / BUILD_CELL) === c && Math.floor(n.y / BUILD_CELL) === r);
}

/** Blocked cells as runs of invisible pieces (woodsLookup types), for the nav grid of a data place (the woodland, South Beach). */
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

export interface WoodsScene { place: 'woods'; room: Room; items: FurnitureItem[] }
let sceneMemo: FurnitureItem[] | null = null;
/** The room and its blockers (runs of blocked cells per row as invisible pieces, like the carnival's fence). */
export function woodsScene(): WoodsScene {
  const room = woodsRoom();
  sceneMemo ??= cellBlockers(room.id, WOODS.w, WOODS.h, -6000, woodsBlocked);
  return { place: 'woods', room, items: sceneMemo.map((i) => ({ ...i })) };
}
export const woodsGrid = (s: WoodsScene = woodsScene()): NavGrid => buildNavGrid(s.room, roomBlockers(s.room, s.items, woodsLookup));

const px = (p: { x: number; y: number }): Point => ({ x: p.x * BUILD_CELL, y: p.y * BUILD_CELL });
export type WoodsGate = 'town' | 'land';
/** Where you arrive: a few steps in from the road you came by. */
export const woodsArrival = (from: WoodsGate = 'town'): Point => px(from === 'land' ? WOODS.arrivalLand : WOODS.arrival);
export function woodsExitRect(g: WoodsGate): Rect {
  const e = WOODS.exits[g];
  return { x: e.c * BUILD_CELL, y: e.r * BUILD_CELL, w: e.w * BUILD_CELL, h: e.h * BUILD_CELL };
}
/** The road's end the point is on (a little wider than its cells), or null. */
export function woodsGateAt(p: Point, pad = 0): WoodsGate | null {
  for (const g of ['town', 'land'] as const) {
    const r = woodsExitRect(g);
    if (p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad) return g;
  }
  return null;
}

/** True when a point (px) is river water you can cast into. */
export function woodsWaterAt(p: Point): boolean {
  if (p.x < 0 || p.y < 0 || p.x >= WOODS.w * BUILD_CELL || p.y >= WOODS.h * BUILD_CELL) return false;
  const c = Math.floor(p.x / BUILD_CELL);
  const r = Math.floor(p.y / BUILD_CELL);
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
