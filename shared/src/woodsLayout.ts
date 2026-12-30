// THE TOWN PARK AND ITS WOOD ARE ONE PLACE (owner 24 Dec 2026: "better just make ONE of them together"): the lie of the land. The pond garden
// (the saved lakeside room, 18 x 12 cells, always at cell 0, 0) with a lawn beside it and the old woodland under it: campfire, gazebo, river with
// a stone bridge, deep forest. The SAVED room stays 18 x 12 (no save change, the server's live space 'park' is that same room); parkRoom() shows it
// wide. Pure; the things you use are woods.ts, the pond is lakeLayout.ts, the look is client three/woods/. Numbers: shared/data/woods.json.
import data from '../data/woods.json';
import { BUILD_CELL } from './config.ts';
import { WOODS_FORAGE_REGROW_MS, WOODS_ROCK_REGROW_MS, WOODS_TREE_REGROW_MS, type WoodsTreeKind } from './config/woods.ts';
import { isPierCell, isWaterCell, lakeBlockers } from './lakeLayout.ts';
import { benchSeats, type ParkSeat } from './parkSeats.ts';
import type { ForageKind } from './realm/forage.ts';
import { rectsOverlap, ROOM_SHAPES, type Room, type RoomShape } from './room.ts';
import type { NeededTool } from './toolNeed.ts';
import type { Point, Rect } from './types.ts';

type XY = readonly [number, number];
interface CellRect { c: number; r: number; w: number; h: number }
export type WoodsWay = 'mine' | 'crypt';
export const WOODS_WAYS: readonly WoodsWay[] = ['mine', 'crypt'];
interface WoodsData {
  w: number;
  h: number;
  /** The rows everything moved down when the pond joined it (24 Dec 2026): the ids (save keys) keep the old row. */
  idShift: number;
  /** The saved lakeside room's own cells, at (0, 0); its south gate into the wood = gateC .. + gateW. */
  pond: { w: number; h: number; gateC: number; gateW: number };
  arrival: { x: number; y: number };
  arrivalLand: { x: number; y: number };
  exits: { town: CellRect; land: CellRect };
  river: { mid: number; a1: number; f1: number; p1: number; a2: number; f2: number; p2: number; half: number; pool: { c: number; w: number; add: number } };
  bridge: { c: number; w: number };
  jetty: { c: number; w: number; len: number };
  gazebo: { x: number; y: number };
  fire: { x: number; y: number };
  crooked: { x: number; y: number };
  glade: { x: number; y: number };
  ball: { x: number; y: number };
  /** The fish stall's middle; it faces south, its cells are in `solid`. */
  fishmonger: { x: number; y: number };
  /** The doors of the mine and the crypt (owner 30 Dec: off the player's land): the foot of the model and the cells to go in from. */
  ways: Record<WoodsWay, { x: number; y: number } & CellRect>;
  lamps: XY[];
  clearings: { x: number; y: number; r: number }[];
  pathOpen: number;
  bankOpen: number;
  trailOpen: number;
  paths: XY[][];
  trails: XY[][];
  solid: CellRect[];
  rests: { kind: 'log' | 'bench'; x: number; z: number; yaw: number }[];
  trees: { at: XY; kind: WoodsTreeKind; hollow?: boolean }[];
  rocks: XY[];
  patches: { at: XY; kind: ForageKind }[];
}
export const WOODS = data as unknown as WoodsData;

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

/** Segments that share one bounding box (one box test skips them all). */
const DIST_CHUNK = 8;
/**
 * The distance to the nearest of these lines, as a quick question: the park's ground, grass and forest ask it tens of thousands of times on the
 * way in (25 Dec 2026: it held the picture still for seconds). Flat numbers, the last nearest piece first, whole pieces skipped by their box.
 * The answer is exactly the plain walk over every segment (woodsLayout.test.ts).
 */
export function lineDistTo(lines: readonly (readonly XY[])[]): (x: number, y: number) => number {
  const segs = lines.flatMap((line) => line.slice(1).map((b, i) => [...line[i]!, ...b] as const));
  const n = segs.length;
  const [ax, ay, dx, dy, len] = [0, 1, 2, 3, 4].map(() => new Float64Array(n)) as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array];
  segs.forEach(([x0, y0, x1, y1], i) => {
    ax[i] = x0;
    ay[i] = y0;
    dx[i] = x1 - x0;
    dy[i] = y1 - y0;
    len[i] = dx[i]! * dx[i]! + dy[i]! * dy[i]! || 1;
  });
  const chunks = Math.ceil(n / DIST_CHUNK);
  const box = new Float64Array(chunks * 4);
  for (let k = 0; k < chunks; k++) {
    const part = segs.slice(k * DIST_CHUNK, (k + 1) * DIST_CHUNK);
    const xs = part.flatMap((s) => [s[0], s[2]]);
    const ys = part.flatMap((s) => [s[1], s[3]]);
    box.set([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], k * 4);
  }
  /** Only where the search starts (neighbouring questions have neighbouring answers); it never changes the answer. */
  let near = 0;
  return (x, y) => {
    let best = Infinity;
    let limit = Infinity; // best squared, a hair wider: rounding never skips the true nearest
    const first = near;
    for (let j = 0; j < chunks; j++) {
      const k = j === 0 ? first : j <= first ? j - 1 : j;
      const b = k * 4;
      const bx = Math.max(box[b]! - x, x - box[b + 2]!, 0);
      const by = Math.max(box[b + 1]! - y, y - box[b + 3]!, 0);
      if (bx * bx + by * by > limit) continue;
      for (let i = k * DIST_CHUNK, end = Math.min(n, i + DIST_CHUNK); i < end; i++) {
        const t = Math.max(0, Math.min(1, ((x - ax[i]!) * dx[i]! + (y - ay[i]!) * dy[i]!) / len[i]!));
        const ex = x - ax[i]! - dx[i]! * t;
        const ey = y - ay[i]! - dy[i]! * t;
        const d2 = ex * ex + ey * ey;
        if (d2 > limit) continue;
        const d = Math.hypot(ex, ey);
        if (d >= best) continue;
        best = d;
        limit = d2 * (1 + 1e-9) + 1e-18;
        near = k;
      }
    }
    return best;
  };
}
const trailDist = lineDistTo(WOODS.trails);
/** Cells to the middle of the nearest path. */
export const pathDist = lineDistTo(WOODS_PATHS);

/** Cells to the edge of the pond's own ground (positive = inside the 18 x 12 cells of the saved room). */
export const pondInside = (x: number, y: number): number => Math.min(x, y, WOODS.pond.w - x, WOODS.pond.h - y);
/** True for a cell of the saved lakeside room (the pond garden). */
export const inPondCell = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < WOODS.pond.w && r < WOODS.pond.h;

/** Cells of open ground left before the dense forest: positive = open, negative = forest (the edge is ragged, no rng). */
export function woodsOpenness(x: number, y: number): number {
  const old = y - WOODS.idShift; // the edges stay as ragged as they were
  const ragged = 0.55 * Math.sin(x * 1.3 + old * 0.7) + 0.45 * Math.sin(old * 1.7 - x * 0.6 + 2);
  let open = WOODS.pathOpen - pathDist(x, y) + ragged * 0.4;
  open = Math.max(open, WOODS.bankOpen - riverEdge(x, y) + ragged * 0.5);
  open = Math.max(open, pondInside(x, y) + 0.7, WOODS.trailOpen - trailDist(x, y) + ragged * 0.15);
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
const POND_SOLID = lakeBlockers();
/** What a cell of the park is (the walk rule and the look agree on it). */
export function woodsCell(c: number, r: number): WoodsCell {
  if (inPondCell(c, r)) return isWaterCell(c, r) && !isPierCell(c, r) ? 'water' : 'open';
  if (WOODS.solid.some((s) => inCells(s, c, r)) || WOODS.lamps.some(([x, y]) => Math.floor(x) === c && Math.floor(y) === r)) return 'forest';
  if (inCells(woodsBridge(), c, r)) return 'bridge';
  if (inCells(woodsJetty(), c, r)) return 'jetty';
  if (riverEdge(c + 0.5, r + 0.5) < 0.35) return 'water';
  const b = woodsBridge();
  // The bridge's stone sides stand on the cells beside the deck: you walk over it, not off it.
  if (inCells({ c: b.c - 1, r: b.r + 1, w: b.w + 2, h: b.h - 2 }, c, r)) return 'water';
  for (const e of [WOODS.exits.town, WOODS.exits.land]) if (inCells(e, c, r)) return 'open';
  // The road to town goes on past the gate, between the trees: you leave by the gate.
  if (c > WOODS.exits.town.c && r < WOODS.pond.h) return 'forest';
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
  /** What kind of tree (WOODS_TREES). */
  tree?: WoodsTreeKind;
  hollow?: boolean;
}
const node = (kind: WoodsNodeKind, at: XY, more: Pick<WoodsNode, 'forage' | 'tree' | 'hollow'> = {}): WoodsNode => ({
  id: `${kind[0]}${Math.floor(at[0])}_${Math.floor(at[1]) - WOODS.idShift}`, kind, x: at[0] * BUILD_CELL, y: at[1] * BUILD_CELL, ...more,
});
export const WOODS_NODES: readonly WoodsNode[] = [
  ...WOODS.trees.map((t) => node('tree', t.at, { tree: t.kind, hollow: !!t.hollow })), ...WOODS.rocks.map((t) => node('rock', t)), ...WOODS.patches.map((p) => node('patch', p.at, { forage: p.kind })),
];
export const woodsNode = (id: string): WoodsNode | null => WOODS_NODES.find((n) => n.id === id) ?? null;
/** The tool a thing needs (patches: bare hands). */
export const woodsTool = (n: Pick<WoodsNode, 'kind'>): NeededTool | null => (n.kind === 'tree' ? 'axe' : n.kind === 'rock' ? 'pickaxe' : null);
export const woodsRegrowMs = (kind: WoodsNodeKind): number => (kind === 'tree' ? WOODS_TREE_REGROW_MS : kind === 'rock' ? WOODS_ROCK_REGROW_MS : WOODS_FORAGE_REGROW_MS);

/** Places to sit in the wood and on the lawn (logs by the fire, benches): two seats each, a stand cell in front. Look only (no server seats). */
export const PARK_RESTS: readonly { kind: 'log' | 'bench'; x: number; z: number; yaw: number; seats: ParkSeat[] }[] = WOODS.rests.map((r, i) => ({ ...r, seats: benchSeats(r, i) }));
const restOn = (c: number, r: number): boolean => WOODS.rests.some((b) => [-0.55, 0, 0.55].some((d) => Math.floor(b.x + d * Math.cos(b.yaw)) === c && Math.floor(b.z - d * Math.sin(b.yaw)) === r));

const cellRectPx = (c: number, r: number, w = 1): Rect => ({ x: c * BUILD_CELL, y: r * BUILD_CELL, w: w * BUILD_CELL, h: BUILD_CELL });
/** True when the avatar cannot stand on this cell: water, dense forest, or a tree, rock or seat on it (a stump too: it grows back under you). */
export function woodsBlocked(c: number, r: number): boolean {
  if (inPondCell(c, r)) return POND_SOLID.some((b) => rectsOverlap(cellRectPx(c, r), b));
  const k = woodsCell(c, r);
  if (k === 'water' || k === 'forest') return true;
  return restOn(c, r) || WOODS_NODES.some((n) => n.kind !== 'patch' && Math.floor(n.x / BUILD_CELL) === c && Math.floor(n.y / BUILD_CELL) === r);
}

// ---------- the saved room, shown wide ----------

export const PARK_SHAPE = 'park';
function ensureShape(): void {
  if (ROOM_SHAPES.some((s) => s.id === PARK_SHAPE)) return;
  const level = { rects: [{ x: 0, y: 0, w: WOODS.w, h: WOODS.h }], door: { x: WOODS.w / 2 } };
  ROOM_SHAPES.push({ id: PARK_SHAPE, name: 'Park', kind: 'public', levels: [level, level, level] } as unknown as RoomShape);
}
/** The saved lakeside room as the player walks it: the whole park. Every other room comes back as it is. Never write the answer into a save. */
export function parkRoom(room: Room): Room {
  if (room.kind !== 'lakeside' || room.shape === PARK_SHAPE) return room;
  ensureShape();
  return { ...room, shape: PARK_SHAPE, w: WOODS.w * BUILD_CELL, h: WOODS.h * BUILD_CELL };
}
export const isParkRoom = (room: Pick<Room, 'shape'>): boolean => room.shape === PARK_SHAPE;
/** The pond garden alone: the lakeside room as it is saved (the pond's townsfolk and dressing, the server's space). */
export const pondRoom = (room: Room): Room => ({ ...room, shape: 'lakeside', w: WOODS.pond.w * BUILD_CELL, h: WOODS.pond.h * BUILD_CELL });

let blockMemo: Rect[] | null = null;
/** What blocks walking in the whole park: the pond's own blockers and, outside it, runs of blocked cells per row. */
export function parkBlockers(): Rect[] {
  if (blockMemo) return blockMemo;
  const out: Rect[] = [...POND_SOLID];
  for (let r = 0; r < WOODS.h; r++) {
    for (let c = 0; c < WOODS.w; ) {
      let run = 0;
      while (c + run < WOODS.w && !inPondCell(c + run, r) && woodsBlocked(c + run, r)) run++;
      if (run) out.push(cellRectPx(c, r, run));
      c += Math.max(1, run);
    }
  }
  return (blockMemo = out);
}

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

/** The doorstep of the mine or the crypt (px): stand on it to go in. */
export function woodsWayRect(w: WoodsWay): Rect {
  const e = WOODS.ways[w];
  return { x: e.c * BUILD_CELL, y: e.r * BUILD_CELL, w: e.w * BUILD_CELL, h: e.h * BUILD_CELL };
}
/** The doorstep the point is on, or null. */
export function woodsWayAt(p: Point): WoodsWay | null {
  return WOODS_WAYS.find((w) => {
    const r = woodsWayRect(w);
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }) ?? null;
}

/** Online: the server's park is the pond garden. Where the others see you: your own spot there, else the nearest edge cell of it. */
export function pondWirePoint(p: Point): Point {
  if (p.x >= 0 && p.y >= 0 && p.x < WOODS.pond.w * BUILD_CELL && p.y < WOODS.pond.h * BUILD_CELL) return p;
  const c0 = Math.max(0, Math.min(WOODS.pond.w - 1, Math.floor(p.x / BUILD_CELL)));
  const r0 = Math.max(0, Math.min(WOODS.pond.h - 1, Math.floor(p.y / BUILD_CELL)));
  let best = { c: c0, r: r0, d: Infinity };
  for (let r = 0; r < WOODS.pond.h; r++) for (let c = 0; c < WOODS.pond.w; c++) {
    const d = Math.hypot(c - c0, r - r0);
    if (d < best.d && !woodsBlocked(c, r)) best = { c, r, d };
  }
  return px({ x: best.c + 0.5, y: best.r + 0.5 });
}
