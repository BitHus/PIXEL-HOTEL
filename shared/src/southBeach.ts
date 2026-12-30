// SOUTH BEACH AS A REAL PLACE (owner 24 Dec: "beach ... everything must be big, more of an adventure"; vault 'Alles groot en avontuur' P1).
// A DATA ROOM like the woodland (negative id, never saved): harbour and long pier, market, cove, dunes, tide pools, wreck, a lighthouse
// whose stairs you climb, and a sea cave you reach over a sand bar at low water once the lamp burns.
// This file: the lie of the land (what you can stand on, how high), the tide, and what you can find (one small thing a day per spot, three
// secrets, the cave, the event of the day). Tide finds, Nella's swaps and the storm bottle stay in beach.ts. Nothing here pays gems.
// Memory: markers 'beach:...' in Player.seen, like the tide's own (no new save shape). Pure: the time is passed in, every item goes
// through applyChange. The look is client three/beach/.
import { dayUsed } from './clockBack.ts';
import data from '../data/southBeach.json';
import { BUILD_CELL } from './config.ts';
import { BEACH_TIDE_MS, SEA_EBB, SEA_FLOOD, SEA_LOW, SOUTH_BEACH_CAST_PX, SOUTH_BEACH_ROOM_ID, SOUTH_BEACH_TOWER_H } from './config/southBeach.ts';
import { roomBlockers } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { buildNavGrid, type NavGrid } from './nav.ts';
import { rngPick, seededRng } from './rng.ts';
import { ROOM_SHAPES, type Room, type RoomKind, type RoomShape } from './room.ts';
import { toolProblem, type NeededTool } from './toolNeed.ts';
import { cellBlockers, woodsLookup } from './woods.ts';
import type { FurnitureItem, MaterialId, Point, Rect, SeenMap } from './types.ts';

type XY = readonly [number, number];
export interface BeachRect { c: number; r: number; w: number; h: number }
interface Pos { x: number; y: number }
type Loot = Partial<Record<MaterialId, number>>;
export type BeachSpotKind = 'mound' | 'pool' | 'crate';
export interface BeachSpot { id: string; kind: BeachSpotKind; x: number; y: number }
export type BeachSecretId = 'rowboat' | 'strongbox' | 'bell';
interface Secret extends Pos { tool?: NeededTool; cost?: Loot; furniture: string }
export type BeachEventId = 'turtle' | 'barrel' | 'seal' | 'crab';
export interface BeachEvent extends Pos { id: BeachEventId; taps: number; loot: Loot; hint: string; done: string }
export type BeachSolid = { id: string } & ({ x: number; y: number; r: number } | { c: number; row: number; w: number; h: number });
interface BeachData {
  w: number;
  h: number;
  exit: BeachRect;
  arrival: Pos;
  coast: XY[];
  north: XY[];
  paths: XY[][];
  dunes: (readonly [number, number, number, number])[];
  pier: BeachRect;
  decks: BeachRect[];
  quay: BeachRect;
  tower: Pos;
  bar: XY[];
  cave: Pos & { rx: number; ry: number };
  island: Pos & { rx: number; ry: number };
  solids: BeachSolid[];
  counter: Pos;
  nella: Pos;
  keeper: Pos;
  harbour: Pos;
  bottle: Pos;
  spots: BeachSpot[];
  loot: Record<BeachSpotKind | 'cave', [MaterialId, number, number][]>;
  secrets: Record<BeachSecretId, Secret>;
  chest: Pos & { first: { furniture: string } };
  events: BeachEvent[];
}
export const SOUTH_BEACH = data as unknown as BeachData;
export const isSouthBeachRoomId = (id: number): boolean => id === SOUTH_BEACH_ROOM_ID;

// ---------- the lie of the land (cells; also asked by the 3D ground, which reaches past the room) ----------

/** A smooth curve through points sorted by x (cosine eased between neighbours: no overshoot). */
function along(pts: readonly XY[], x: number): number {
  if (x <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i]!;
    if (x > x1) continue;
    const [x0, y0] = pts[i - 1]!;
    const t = (x - x0) / (x1 - x0);
    return y0 + (y1 - y0) * t * t * (3 - 2 * t);
  }
  return pts[pts.length - 1]![1];
}
/** The high-water line (y) at column x: north of it is sand you walk on. */
export const beachCoast = (x: number): number => along(SOUTH_BEACH.coast, x);
/** The foot of the green dunes (y) at column x: north of it nobody walks. */
export const beachNorth = (x: number): number => along(SOUTH_BEACH.north, x) + 0.35 * Math.sin(x * 0.9) + 0.2 * Math.sin(x * 2.1 + 1);

const segDist = (x: number, y: number, [ax, ay]: XY, [bx, by]: XY): number => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};
const lineDist = (pts: readonly XY[], x: number, y: number): number => {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, segDist(x, y, pts[i - 1]!, pts[i]!));
  return best;
};
/** Cells to the middle of the nearest trail. */
export const beachPathDist = (x: number, y: number): number => Math.min(...SOUTH_BEACH.paths.map((p) => lineDist(p, x, y)));
/** Cells to the middle of the sand bar to the sea cave. */
export const beachBarDist = (x: number, y: number): number => lineDist(SOUTH_BEACH.bar, x, y);
const oval = (o: Pos & { rx: number; ry: number }, x: number, y: number): number => Math.hypot((x - o.x) / o.rx, (y - o.y) / o.ry);
/** Under 1 = inside the sea cave's room / on the cave's rock. */
export const inBeachCave = (x: number, y: number): boolean => oval(SOUTH_BEACH.cave, x, y) < 1;
export const beachIsland = (x: number, y: number): number => oval(SOUTH_BEACH.island, x, y);

/** The lighthouse stairs, measured in degrees from the foot of the stairs round the tower (clockwise on the map seen from the south). */
export const TOWER = { r0: 0.75, terrace: 2.5, wall: 3.5, stairs: 5.5, rocks: 6.8, footDeg: 150, climb0: 12, climb1: 285, land1: 325, door0: 290, door1: 319, foot0: 338 } as const;
export type TowerPart = 'foot' | 'stairs' | 'landing' | 'door' | 'terrace' | 'solid';
const towerAngle = (x: number, y: number): number =>
  (((TOWER.footDeg - (Math.atan2(y - SOUTH_BEACH.tower.y, x - SOUTH_BEACH.tower.x) * 180) / Math.PI) % 360) + 360) % 360;
/** The height of the stair ring at an angle: the ground at its foot, the terrace's height past its top. */
const climbHeight = (u: number): number =>
  u < TOWER.climb0 || u >= TOWER.foot0 ? 0 : SOUTH_BEACH_TOWER_H * Math.min(1, (u - TOWER.climb0) / (TOWER.climb1 - TOWER.climb0));
/** What part of the lighthouse a point is on, and how high it is (cells); null = not on it. */
export function towerAt(x: number, y: number): { part: TowerPart; h: number } | null {
  const dx = x - SOUTH_BEACH.tower.x;
  const dy = y - SOUTH_BEACH.tower.y;
  const r = Math.hypot(dx, dy);
  if (r >= TOWER.rocks) return null;
  const top = SOUTH_BEACH_TOWER_H;
  const u = towerAngle(x, y);
  if (r < TOWER.r0) return { part: 'solid', h: top };
  if (r < TOWER.terrace) return { part: 'terrace', h: top };
  if (r < TOWER.wall) return u > TOWER.door0 && u < TOWER.door1 ? { part: 'door', h: top } : { part: 'solid', h: top };
  const foot = u >= TOWER.foot0 || u < TOWER.climb0;
  if (r >= TOWER.stairs) return foot ? { part: 'foot', h: 0 } : { part: 'solid', h: 0 };
  if (foot) return { part: 'foot', h: 0 };
  if (u < TOWER.climb1) return { part: 'stairs', h: climbHeight(u) };
  return u < TOWER.land1 ? { part: 'landing', h: top } : { part: 'solid', h: 0 };
}

/** How high the sand lies (cells): the dunes are round hills you walk over; everything else is level. */
export function beachSandHeight(x: number, y: number): number {
  let h = 0;
  for (const [dx, dy, r, top] of SOUTH_BEACH.dunes) {
    const t = 1 - Math.hypot(x - dx, y - dy) / r;
    if (t > 0) h = Math.max(h, top * t * t * (3 - 2 * t));
  }
  return h;
}
/** How high your feet are at a point (cells): the lighthouse, else the sand. The walk rule goes by a cell's middle, so on a cell of the
 *  stair ring the whole square is stair ring: its corners outside the round tower never drop to the ground (or jump to the terrace). */
export function beachHeight(x: number, y: number): number {
  const part = towerAt(Math.floor(x) + 0.5, Math.floor(y) + 0.5)?.part;
  if (part === 'foot') return 0; // the ground, right up to where the stairs begin
  if (part === 'stairs' || part === 'landing') return climbHeight(towerAngle(x, y));
  return towerAt(x, y)?.h ?? beachSandHeight(x, y);
}

const inCells = (a: BeachRect, c: number, r: number): boolean => c >= a.c && c < a.c + a.w && r >= a.r && r < a.r + a.h;
const onSolid = (c: number, r: number): boolean =>
  SOUTH_BEACH.solids.some((s) => ('row' in s ? inCells({ c: s.c, r: s.row, w: s.w, h: s.h }, c, r) : Math.floor(s.x) === c && Math.floor(s.y) === r));

export type BeachCell = 'sand' | 'quay' | 'pier' | 'tower' | 'bar' | 'cave' | 'sea' | 'solid' | 'dune';
/** What a cell of the beach is (the walk rule and the look agree on it). */
export function beachCell(c: number, r: number): BeachCell {
  const x = c + 0.5;
  const y = r + 0.5;
  const b = SOUTH_BEACH;
  if (inCells(b.pier, c, r) || b.decks.some((d) => inCells(d, c, r))) return 'pier';
  if (onSolid(c, r)) return 'solid';
  if (inCells(b.exit, c, r)) return 'sand';
  const t = towerAt(x, y);
  if (t) return t.part === 'solid' ? 'solid' : 'tower';
  if (y < beachNorth(x) + 0.5 || c < 1 || c >= b.w - 1) return 'dune';
  if (inCells(b.quay, c, r)) return 'quay';
  if (y < beachCoast(x)) return 'sand';
  if (inBeachCave(x, y)) return 'cave';
  if (beachBarDist(x, y) < 1.15) return 'bar';
  return beachIsland(x, y) < 1 ? 'solid' : 'sea';
}
/** True when the avatar cannot stand on this cell. The bar and the cave are only there while the way is open. */
export function beachBlocked(c: number, r: number, caveOpen: boolean): boolean {
  if (c < 0 || r < 0 || c >= SOUTH_BEACH.w || r >= SOUTH_BEACH.h) return true;
  const k = beachCell(c, r);
  if (k === 'bar' || k === 'cave') return !caveOpen;
  return k === 'sea' || k === 'solid' || k === 'dune' || SOUTH_BEACH.spots.some((s) => s.kind !== 'mound' && Math.floor(s.x) === c && Math.floor(s.y) === r);
}
/** On the bar or in the cave (px): the way back stays open under you until you are ashore, whatever the tide does. */
export function beyondTide(p: Point): boolean {
  const k = beachCell(Math.floor(p.x / BUILD_CELL), Math.floor(p.y / BUILD_CELL));
  return k === 'bar' || k === 'cave';
}

// ---------- the tide ----------

export interface BeachSea {
  /** 1 = high water, 0 = low water. */
  level: number;
  low: boolean;
  /** When low water starts next (or, while it is low, when it ends). */
  turnsAt: number;
}
/** The sea now: every beach tide starts at high water (the finds wash up), ebbs to a low water of some minutes and comes back in. */
export function beachSea(now: number, tideMs: number): BeachSea {
  const id = Math.floor(now / tideMs);
  const p = now / tideMs - id;
  const ease = (a: number, b: number): number => {
    const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const low = p >= SEA_LOW && p < SEA_FLOOD;
  return { level: 1 - ease(SEA_EBB, SEA_LOW) + ease(SEA_FLOOD, 1), low, turnsAt: (id + (low ? SEA_FLOOD : p < SEA_LOW ? SEA_LOW : 1 + SEA_LOW)) * tideMs };
}

// ---------- what you find ----------

const DAY_MS = 86_400_000;
export const beachDay = (now: number): number => Math.floor(now / DAY_MS);
/** One marker per thing, holding only when it was last used. */
const mark = (id: string): string => `beach:find:${id}`;
const secretMark = (id: BeachSecretId): string => `beach:secret:${id}`;
const CAVE_FIRST = 'beach:cave';
/** A marker from the near future (a clock that ran back) counts as today: nothing pays twice. One far ahead was a wrong clock (clockBack.ts). */
const usedToday = (seen: SeenMap, id: string, now: number): boolean => {
  const at = seen[mark(id)]?.firstSeenAt;
  return at !== undefined && dayUsed(beachDay(at), beachDay(now));
};
export const beachSpotReady = (seen: SeenMap, id: string, now: number): boolean => !usedToday(seen, id, now);
export const beachSecretFound = (seen: SeenMap, id: BeachSecretId): boolean => seen[secretMark(id)] !== undefined;
/** The tool a spot needs (mounds and pools: bare hands). */
export const beachSpotTool = (kind: BeachSpotKind): NeededTool | null => (kind === 'crate' ? 'axe' : null);

const mix = (id: string, day: number): number => [...id].reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) | 0, day * 7919 + 17);
/** What a spot holds this day: stable per day and tide phase. */
export function beachFind(kind: BeachSpotKind | 'cave', id: string, now: number): Loot {
  const pool = SOUTH_BEACH.loot[kind];
  const table = kind === 'pool' && !beachSea(now, BEACH_TIDE_MS).low ? pool.filter(([item]) => item !== 'sea_kelp') : pool;
  let r = seededRng(mix(id, beachDay(now)))() * table.reduce((n, l) => n + l[2], 0);
  const hit = table.find((l) => (r -= l[2]) < 0) ?? table[0]!;
  return { [hit[0]]: hit[1] } as Loot;
}
/** The one event of the day (never the same two days running: the list turns by one, with a shuffled start per week). */
export function beachEvent(now: number): BeachEvent {
  const list = SOUTH_BEACH.events;
  const day = beachDay(now);
  return list[(day + Math.floor(day / (list.length * 2))) % list.length]!;
}
export const beachEventReady = (seen: SeenMap, now: number): boolean => !usedToday(seen, 'event', now);

const pays = (state: GameState, change: { materials?: Loot; furniture?: string }, note: string, now: number): GameState | null =>
  applyChange(state, { reason: 'pickup', ...(change.materials ? { materials: change.materials } : {}), ...(change.furniture ? { addFurniture: [change.furniture] } : {}), note }, now);
const withMark = (state: GameState | null, key: string, now: number): GameState | null =>
  state && { ...state, player: { ...state.player, seen: { ...state.player.seen, [key]: { count: 1, firstSeenAt: now } } } };

/**
 * One find: 'beach:dig:<spot>', 'beach:secret:<id>', 'beach:event:<id>' or 'beach:cave'. The scene checks where the avatar stands (and, for the
 * cave, that it got in); this decides everything else. Null = refused, nothing changed. `lampLit`: the lighthouse lamp burns (beach.ts).
 */
export function southBeachAction(state: GameState, action: string, now: number, lampLit: boolean): GameState | null {
  const seen = state.player.seen;
  const [, kind, id = ''] = action.split(':');
  if (kind === 'dig') {
    const spot = SOUTH_BEACH.spots.find((s) => s.id === id);
    if (!spot || usedToday(seen, id, now)) return null;
    const tool = beachSpotTool(spot.kind);
    if (tool && toolProblem(state.player, tool)) return null;
    return withMark(pays(state, { materials: beachFind(spot.kind, id, now) }, action, now), mark(id), now);
  }
  if (kind === 'secret') {
    const s = Object.hasOwn(SOUTH_BEACH.secrets, id) ? SOUTH_BEACH.secrets[id as BeachSecretId] : undefined;
    if (!s || beachSecretFound(seen, id as BeachSecretId)) return null;
    if (s.tool && toolProblem(state.player, s.tool)) return null;
    const cost = Object.fromEntries(Object.entries(s.cost ?? {}).map(([k, n]) => [k, -n])) as Loot;
    return withMark(pays(state, { ...(s.cost ? { materials: cost } : {}), furniture: s.furniture }, action, now), secretMark(id as BeachSecretId), now);
  }
  if (kind === 'event') {
    const e = beachEvent(now);
    if (e.id !== id || !beachEventReady(seen, now)) return null;
    return withMark(pays(state, { materials: e.loot }, action, now), mark('event'), now);
  }
  if (action === 'beach:cave') {
    if (!lampLit || usedToday(seen, 'cave', now)) return null;
    const first = !seen[CAVE_FIRST];
    const next = withMark(pays(state, { materials: beachFind('cave', 'cave', now), ...(first ? { furniture: SOUTH_BEACH.chest.first.furniture } : {}) }, action, now), mark('cave'), now);
    return first ? withMark(next, CAVE_FIRST, now) : next;
  }
  return null;
}

// ---------- the room ----------

function ensureShape(): void {
  if (ROOM_SHAPES.some((s) => s.id === 'south_beach')) return;
  const b = SOUTH_BEACH;
  const level = { rects: [{ x: 0, y: 0, w: b.w, h: b.h }], door: { x: b.exit.c + b.exit.w / 2 } };
  const shape: RoomShape = { id: 'south_beach', name: 'South Beach', kind: 'public' as unknown as RoomKind, levels: [level, level, level] };
  ROOM_SHAPES.push(shape);
}
export function southBeachRoom(): Room {
  ensureShape();
  return {
    id: SOUTH_BEACH_ROOM_ID, kind: 'hotel', level: 1, shape: 'south_beach', w: SOUTH_BEACH.w * BUILD_CELL, h: SOUTH_BEACH.h * BUILD_CELL,
    floorStyle: 'oak_planks', wallStyle: 'plaster', blocks: {}, plants: {}, drops: [], ownerId: 0, private: false,
  };
}
export interface SouthBeachScene { place: 'beach'; room: Room; items: FurnitureItem[] }
/** The room and its invisible blockers (resolve them with woodsLookup), with the way to the sea cave open or under water. */
export function southBeachScene(caveOpen: boolean): SouthBeachScene {
  const room = southBeachRoom();
  return { place: 'beach', room, items: cellBlockers(room.id, SOUTH_BEACH.w, SOUTH_BEACH.h, -7000, (c, r) => beachBlocked(c, r, caveOpen)) };
}
/** S27c-4: how far out from the tower's middle (cells) the doll's feet go on the stairs and landing. The rope posts stand at 5.34. */
export const TOWER_RAIL_R = 5.05;
/** The rope across the end of the landing stands this far (cells) before `land1`, and the doll keeps the same room from it. */
const END_ROPE = 0.39;
/** A walk cell (px) that would let the doll stand in the outer rope or past it: the walk squares are square, the tower is round. */
function inRail(x: number, y: number, size: number): boolean {
  const mx = (x + size / 2) / BUILD_CELL;
  const my = (y + size / 2) / BUILD_CELL;
  const t = SOUTH_BEACH.tower;
  const r = Math.hypot(mx - t.x, my - t.y);
  const u = towerAngle(mx, my);
  if (r <= TOWER.wall || r >= TOWER.rocks || u < TOWER.climb0 || u >= TOWER.foot0) return false;
  return [[x, y], [x + size, y], [x, y + size], [x + size, y + size]].some(([px_, py_]) => {
    const cx = px_! / BUILD_CELL;
    const cy = py_! / BUILD_CELL;
    const cr = Math.hypot(cx - t.x, cy - t.y);
    return cr > TOWER_RAIL_R || towerAngle(cx, cy) > TOWER.land1 - ((END_ROPE / cr) * 180) / Math.PI;
  });
}
/** The beach's walk grid: the room's cells cut in four, so the lighthouse rail can follow the round tower. */
export function southBeachGrid(s: SouthBeachScene): NavGrid {
  const whole = buildNavGrid(s.room, roomBlockers(s.room, s.items, woodsLookup));
  const cell = whole.cell / 2;
  const cols = whole.cols * 2;
  const rows = whole.rows * 2;
  const blocked = Array.from({ length: cols * rows }, (_, i) => {
    const c = i % cols;
    const r = (i - c) / cols;
    return whole.blocked[(r >> 1) * whole.cols + (c >> 1)]! || inRail(c * cell, r * cell, cell);
  });
  return { cols, rows, cell, blocked };
}

const px = (p: Pos): Point => ({ x: p.x * BUILD_CELL, y: p.y * BUILD_CELL });
export const southBeachArrival = (): Point => px(SOUTH_BEACH.arrival);
export const southBeachExit = (): Rect => {
  const e = SOUTH_BEACH.exit;
  return { x: e.c * BUILD_CELL, y: e.r * BUILD_CELL, w: e.w * BUILD_CELL, h: e.h * BUILD_CELL };
};
export function onSouthBeachExit(p: Point, pad = 0): boolean {
  const r = southBeachExit();
  return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
}

/** True when a point (px) is sea you can cast into. */
export function beachWaterAt(p: Point): boolean {
  const c = Math.floor(p.x / BUILD_CELL);
  const r = Math.floor(p.y / BUILD_CELL);
  return c >= 0 && r >= 0 && c < SOUTH_BEACH.w && r < SOUTH_BEACH.h && beachCell(c, r) === 'sea' && p.y / BUILD_CELL > beachCoast(p.x / BUILD_CELL) + 0.6;
}
/** The free cell to cast from into `target` (px): near the target, rather than far from you. Null = no footing in reach. */
export function beachCast(from: Point, target: Point, caveOpen: boolean, reach: number = SOUTH_BEACH_CAST_PX): Point | null {
  if (!beachWaterAt(target)) return null;
  let best: { p: Point; score: number } | null = null;
  const c0 = Math.floor(target.x / BUILD_CELL);
  const r0 = Math.floor(target.y / BUILD_CELL);
  const n = Math.ceil(reach / BUILD_CELL);
  for (let r = r0 - n; r <= r0 + n; r++) for (let c = c0 - n; c <= c0 + n; c++) {
    if (beachBlocked(c, r, caveOpen)) continue;
    const p = px({ x: c + 0.5, y: r + 0.5 });
    const d = Math.hypot(p.x - target.x, p.y - target.y);
    if (d > reach) continue;
    const score = d * 0.8 + Math.hypot(p.x - from.x, p.y - from.y);
    if (!best || score < best.score) best = { p, score };
  }
  return best?.p ?? null;
}
/** The free cells round a thing (cells), nearest to `from` (px) first: where you stand to use it. */
export function beachStands(at: Pos, from: Point, caveOpen: boolean): Point[] {
  const out: Point[] = [];
  for (let r = Math.floor(at.y) - 2; r <= Math.floor(at.y) + 2; r++) for (let c = Math.floor(at.x) - 2; c <= Math.floor(at.x) + 2; c++) {
    const d = Math.hypot(c + 0.5 - at.x, r + 0.5 - at.y);
    if (d > 0.6 && d <= 1.9 && !beachBlocked(c, r, caveOpen)) out.push(px({ x: c + 0.5, y: r + 0.5 }));
  }
  return out.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
}

/** Where the four finds of a tide wash up (cells): one on every stretch of the shore, so a walk along the water pays. */
const STRETCHES = [[24, 32], [35, 42], [44.5, 51], [53, 60]] as const;
export function beachTideSpots(tideId: number): readonly XY[] {
  const rand = seededRng(tideId ^ 0x74696465);
  const order = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order.map((k) => {
    const [a, b] = STRETCHES[k]!;
    const x = a + rand() * (b - a);
    return [x, beachCoast(x) - 0.5 - rand() * 0.8] as const;
  });
}
/** The daily list for a tide post or a guide: what is new today, in one line. */
export const beachHint = (now: number, seen: SeenMap): string => (beachEventReady(seen, now) ? `Today ${beachEvent(now).hint}.` : rngPick(seededRng(beachDay(now)), ['Calm water today.', 'The wind is from the south.', 'Good weather for a walk to the lighthouse.']));
