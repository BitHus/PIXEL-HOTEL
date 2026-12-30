// FP1 FREE PLACEMENT (owner 4 Dec, memory free-place-small-decor). Small decor and wall pieces are placed FREE; furniture, seats, stations and
// blocks stay on the 32 px grid. This file: the snap modes, and wall pieces on the SIDE and FRONT walls. The floor and top rules are in
// furniture.ts (canStandFree, snapToTop, topRect), the wall geometry in wallFaces.ts, the type rule in placeFreeRule.ts. Pure.
import { BUILD_CELL, SNAP, WALL_BAND } from './config.ts';
import { fitsRoomKind, getFurnitureType, type FurnitureLookup } from './furniture.ts';
import { innDoorSpots } from './innDoors.ts';
import { stairHides, type Room } from './room.ts';
import type { FurnitureItem, FurnitureType, Point } from './types.ts';
import { overWindow, runOf, sidePoint, sideSpan, spansOverlap, wallHeightOf, wallRuns, wallSpanOf, type WallRun, type WallSide } from './wallFaces.ts';

/** How a free piece snaps: true = the fine 4 px snap, false = whole px (Shift), 'grid' = the build bar's Snap to grid (cell middles, quarter turns). */
export type SnapMode = boolean | 'grid';

/** The snap step in px for wall pieces and fine moves. */
export function snapStep(mode: SnapMode): number {
  return mode === 'grid' ? BUILD_CELL / 2 : mode ? SNAP : 1;
}

export function snapTo(v: number, mode: SnapMode): number {
  const s = snapStep(mode);
  return Math.round(v / s) * s + 0; // + 0: never -0
}

/** The middle of a free floor or top piece after snapping: 4 px (or 1 px), or the middle of the cell under it with Snap to grid. */
export function snapFreeCentre(c: Point, mode: SnapMode): Point {
  if (mode !== 'grid') return { x: snapTo(c.x, mode), y: snapTo(c.y, mode) };
  const mid = (v: number): number => Math.floor(v / BUILD_CELL) * BUILD_CELL + BUILD_CELL / 2;
  return { x: mid(c.x), y: mid(c.y) };
}

export type SideWall = Exclude<WallSide, 'back'>;

/** The run of this side nearest to a floor point (the wall the pointer is at), or null. */
export function nearestRun(runs: readonly WallRun[], side: WallSide, p: Point): WallRun | null {
  const upright = side === 'back' || side === 'front';
  let best: WallRun | null = null;
  let bestD = Infinity;
  for (const r of runs) {
    if (r.side !== side) continue;
    const a = upright ? p.x : p.y;
    const l = upright ? p.y : p.x;
    const da = a < r.from ? r.from - a : a > r.to ? a - r.to : 0;
    const d = da * da + (l - r.line) ** 2;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

/**
 * True if a wall piece may hang on a side or front wall with its middle at `along` on the wall at `line` and its bottom at height z: the whole piece on
 * one run of that side (so never over the front door's gap), inside the free height range, not over a window (curtains may), not over another wall piece.
 */
export function canHangOnSide(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  side: SideWall,
  line: number,
  along: number,
  z: number,
  types: FurnitureLookup = getFurnitureType,
  runs: readonly WallRun[] = wallRuns(room),
): boolean {
  if (!type.wall || !fitsRoomKind(type, room)) return false;
  if (z < 0 || z + wallHeightOf(type) > WALL_BAND) return false;
  const span = sideSpan(side, line, along, z, type);
  const run = runOf(runs, span);
  if (!run) return false;
  if (!type.overWindow && overWindow(run, span)) return false;
  if (stairHides(room, side, span.from, z)) return false;
  // KITCHEN APART: never over a west-wall door (the suite door and the cellar door of an apart tavern).
  if (side === 'left' && innDoorSpots(room).some((d) => d.side === 'west' && d.spot.x === line && span.from < d.spot.y + d.spot.h && span.to > d.spot.y)) return false;
  return !items.some((o) => {
    if (o.roomId !== room.id || !types(o.typeId).wall) return false;
    const os = wallSpanOf(room, o, types(o.typeId), runs);
    return os !== null && spansOverlap(span, os);
  });
}

export interface SidePlan {
  x: number;
  y: number;
  wallSide: SideWall;
  z: number;
  ok: boolean;
}

/**
 * Where a wall piece goes on a side or front wall when the pointer is at `at` (a point on or near the wall's floor edge) with the piece's middle `mid` px
 * above the floor: the nearest run of that side, slid along it so the piece fits when it can, the height kept inside the free range.
 */
export function planSideWall(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  side: SideWall,
  at: Point,
  mid: number,
  mode: SnapMode = true,
  types: FurnitureLookup = getFurnitureType,
): SidePlan {
  const run = nearestRun(wallRuns(room), side, at);
  const h = wallHeightOf(type);
  const z = Math.min(WALL_BAND - h, Math.max(0, snapTo(mid - h / 2, mode)));
  if (!run) return { x: at.x, y: at.y, wallSide: side, z, ok: false };
  const want = snapTo(side === 'front' ? at.x : at.y, mode);
  const fits = run.to - run.from >= type.w;
  const along = fits ? Math.min(run.to - type.w / 2, Math.max(run.from + type.w / 2, want)) : want;
  const p = sidePoint(side, run.line, along);
  return { x: p.x, y: p.y, wallSide: side, z, ok: fits && canHangOnSide(room, items, type, side, run.line, along, z, types) };
}
