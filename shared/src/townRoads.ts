// W1a OPEN GATES (vault 02 Spelwereld 'Grote wereld' 10, W0 + W1a; dev word ?world=big only): the roads out of the castle square's gates
// as WALKED ground. The polylines are data (stalls.json square.town.roads, cells, a point = a cell corner; the outer ring draws the same
// lines, client square/ringPlan.ts). A road's cells = the cells whose middle lies within half its width of the line, outside the town
// (0..SQUARE_W x 0..SQUARE_H). The HAND-OVER to the next place (South Beach, the fair grounds) sits at the END of the road, not at the gate.
// Only roads that stay in the walk grid's plus quarter (x >= 0, z >= 0) can be walked today: the nav grid starts at cell 0,0 (shared/nav.ts),
// so the west road (to the park, x < 0) stays a picture until the grid gets an origin (OPEN, W1a report). Pure: no time, no rng.
import stallData from '../data/stalls.json';
import { BUILD_CELL, SQUARE_H, SQUARE_W } from './config.ts';
import type { Point, Rect } from './types.ts';

export interface TownRoad {
  id: string;
  /** The town exit (stalls.json town.exits id) the road leaves by. */
  exit: string;
  /** Width in cells. */
  w: number;
  /** The line, gate first, in cells (x east, z south). */
  pts: readonly (readonly [number, number])[];
}

const raw = ((stallData as unknown as { square: { town: { roads?: TownRoad[] } } }).square.town.roads ?? []) as TownRoad[];
/** Every road of the data (the walked and the pictured ones). */
export const TOWN_ROADS: readonly TownRoad[] = raw;

export const townRoad = (id: string): TownRoad | null => TOWN_ROADS.find((r) => r.id === id) ?? null;

/** Distance from (x, z) to the polyline (cells). */
export function distToLine(x: number, z: number, pts: TownRoad['pts']): number {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i]!;
    const [bx, bz] = pts[i + 1]!;
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
}

const inTown = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < SQUARE_W && r < SQUARE_H;

/** The road's cells outside the town ([col, row]), in row-major order; empty for an unknown road. */
export function roadCells(id: string): [number, number][] {
  const road = townRoad(id);
  if (!road) return [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of road.pts) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  const half = road.w / 2;
  const out: [number, number][] = [];
  for (let r = Math.floor(z0 - half); r <= Math.ceil(z1 + half); r++)
    for (let c = Math.floor(x0 - half); c <= Math.ceil(x1 + half); c++)
      if (!inTown(c, r) && distToLine(c + 0.5, r + 0.5, road.pts) <= half) out.push([c, r]);
  return out;
}

/** True when every cell of the road lies in the walk grid's quarter (col >= 0, row >= 0): it can be walked today. */
export const roadWalkable = (id: string): boolean => {
  const cells = roadCells(id);
  return cells.length > 0 && cells.every(([c, r]) => c >= 0 && r >= 0);
};

/** The roads walked in the big world (?world=big): the ones the grid can hold. */
export const bigRoadIds = (): string[] => TOWN_ROADS.filter((r) => roadWalkable(r.id)).map((r) => r.id);

/** The big world's grid size in cells: the town plus every walked road. */
export function bigSquareSize(): { cols: number; rows: number } {
  let cols = SQUARE_W, rows = SQUARE_H;
  for (const id of bigRoadIds())
    for (const [c, r] of roadCells(id)) {
      cols = Math.max(cols, c + 1);
      rows = Math.max(rows, r + 1);
    }
  return { cols, rows };
}

/** How near (cells) a road cell's middle lies to the road's last point to count as its END (the hand-over). */
export const ROAD_END_REACH = 1.6;

/** The hand-over at the END of the road (px): the box round the road cells by its last point. Null = unknown road. */
export function roadEndRect(id: string): Rect | null {
  const road = townRoad(id);
  const end = road?.pts[road.pts.length - 1];
  if (!road || !end) return null;
  const near = roadCells(id).filter(([c, r]) => Math.hypot(c + 0.5 - end[0], r + 0.5 - end[1]) <= ROAD_END_REACH);
  if (near.length === 0) return null;
  const c0 = Math.min(...near.map(([c]) => c)), c1 = Math.max(...near.map(([c]) => c));
  const r0 = Math.min(...near.map(([, r]) => r)), r1 = Math.max(...near.map(([, r]) => r));
  return { x: c0 * BUILD_CELL, y: r0 * BUILD_CELL, w: (c1 - c0 + 1) * BUILD_CELL, h: (r1 - r0 + 1) * BUILD_CELL };
}

export function onRoadEnd(id: string, p: Point): boolean {
  const r = roadEndRect(id);
  return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** The middle of the road's end (px): where a map tap on the exit walks to. */
export function roadEndMid(id: string): Point | null {
  const r = roadEndRect(id);
  return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null;
}

/** Where you stand when you come back from the place at the road's end: `back` cells along the road from its end, toward the town (px). */
export function roadArrival(id: string, back = 3): Point | null {
  const road = townRoad(id);
  if (!road || road.pts.length < 2) return null;
  let left = back;
  for (let i = road.pts.length - 1; i > 0; i--) {
    const [bx, bz] = road.pts[i]!;
    const [ax, az] = road.pts[i - 1]!;
    const len = Math.hypot(bx - ax, bz - az);
    if (len >= left) {
      const t = left / len;
      return { x: (bx + (ax - bx) * t) * BUILD_CELL, y: (bz + (az - bz) * t) * BUILD_CELL };
    }
    left -= len;
  }
  const [x, z] = road.pts[0]!;
  return { x: x * BUILD_CELL, y: z * BUILD_CELL };
}

/** Length of the road along its line (cells). */
export function roadLength(id: string): number {
  const road = townRoad(id);
  if (!road) return 0;
  let n = 0;
  for (let i = 0; i + 1 < road.pts.length; i++) n += Math.hypot(road.pts[i + 1]![0] - road.pts[i]![0], road.pts[i + 1]![1] - road.pts[i]![1]);
  return n;
}
