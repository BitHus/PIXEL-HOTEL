// O18 NEVER STUCK ON A SEAT (owner 3 Dec, Grand Hotel lounge sofa): a seated or lying avatar stands on a BLOCKED cell (the seat is part of the
// furniture), so findPath leaves it by the nearest free cell. When that cell is a shut pocket (a sofa, the table between two sofas and the wall
// around one free cell) every walk from it fails and the avatar can never get up. These pure helpers leave such a spot (a blocked cell, or a
// free cell that the room's ANCHOR, the door, cannot reach) by the nearest free cell the anchor DOES reach, so any move input stands the avatar
// up; an avatar on a normal free cell walks exactly as before (findPath).

import { cellAt, cellCenter, findPath, isCellFree, nearestFreeCell, reachableCells, type NavGrid } from './nav.ts';
import type { Point } from './types.ts';

const indexOf = (grid: NavGrid, p: Point): number => {
  const { c, r } = cellAt(grid, p);
  return isCellFree(grid, c, r) ? r * grid.cols + c : -1;
};
const centreOf = (grid: NavGrid, i: number): Point => {
  const c = i % grid.cols;
  return cellCenter(grid, c, (i - c) / grid.cols);
};

/** The cells the anchor (the door) reaches; a blocked anchor uses its nearest free cell. Null = nothing free in the grid. */
export function anchorReach(grid: NavGrid, anchor: Point): boolean[] | null {
  let a = indexOf(grid, anchor);
  if (a < 0) a = nearestFreeCell(grid, anchor) ?? -1;
  return a < 0 ? null : reachableCells(grid, a);
}

/** True when the avatar at p can walk normally: its cell is free and the anchor reaches it. */
export function isHomeSpot(grid: NavGrid, p: Point, anchor: Point): boolean {
  const i = indexOf(grid, p);
  const reach = anchorReach(grid, anchor);
  return i >= 0 && (reach === null || reach[i] === true);
}

/**
 * Where an avatar at p stands up to walk: p itself when that is a home spot, else the centre of the nearest free cell the anchor reaches
 * (never a shut pocket). If the anchor reaches nothing, the nearest free cell at all; if nothing is free, p.
 */
export function safeStandSpot(grid: NavGrid, p: Point, anchor: Point): Point {
  const reach = anchorReach(grid, anchor);
  const i = indexOf(grid, p);
  if (i >= 0 && (reach === null || reach[i])) return { x: p.x, y: p.y };
  const j = nearestFreeCell(grid, p, (k) => reach === null || reach[k] === true) ?? nearestFreeCell(grid, p);
  return j === null ? { x: p.x, y: p.y } : centreOf(grid, j);
}

/**
 * The walk from p to `to` that never leaves the avatar stuck. From a free cell it is findPath unchanged when that finds a way. From a seat,
 * a bed (a blocked cell) or a shut pocket it slides to safeStandSpot first, then walks to `to` (or, when `to` lies in a pocket or on something, to the nearest cell the anchor
 * reaches). The path starts at p. Null only when the grid has no way at all.
 */
export function walkPathSafe(grid: NavGrid, p: Point, to: Point, anchor: Point): Point[] | null {
  // On a free cell the walk is findPath as before (stacks, stairs, a tap on a pocket you cannot reach = null); only when that fails from a
  // spot the anchor does not reach (a shut pocket) is the way out taken.
  if (indexOf(grid, p) >= 0) {
    const direct = findPath(grid, p, to);
    if (direct || isHomeSpot(grid, p, anchor)) return direct;
  }
  const reach = anchorReach(grid, anchor);
  const start = safeStandSpot(grid, p, anchor);
  const ti = indexOf(grid, to);
  let goal = to;
  if (reach && !(ti >= 0 && reach[ti])) {
    const g = nearestFreeCell(grid, to, (k) => reach[k] === true);
    if (g !== null) goal = centreOf(grid, g);
  }
  const rest = findPath(grid, start, goal);
  if (!rest) return findPath(grid, p, to);
  const same = rest[0]!.x === p.x && rest[0]!.y === p.y;
  return same ? rest : [{ x: p.x, y: p.y }, ...rest];
}
