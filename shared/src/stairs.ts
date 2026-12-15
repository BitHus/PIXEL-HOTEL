// STYLE slice 7: STAIRS block shape (pure). A stairs block (blocks.json shape 'stairs') is one cell with two steps that RISE toward
// its facing (BlockCell.facing: 0 north = row - 1, 1 east, 2 south, 3 west). It sits on top of a stack like any block; nothing goes on
// top of it. Heights (ST3, in block levels): a cell whose top block is a stair stands at n - 0.5 (n = stack size, stair included), a
// half step. Each EDGE of a stair meets its neighbour at its own height: the high side (facing) at n, the low side (back) at n - 1, the
// two sides at n - 0.5. A step between two neighbour cells is allowed when their touching edges differ by at most NAV_STEP_MAX; a
// stair is never entered or left diagonally. So a stair leads from n - 1 up to n in its facing direction, and the old full-block rule
// is unchanged (edges of a full stack = its level). Guests and placement refusals still treat every block (stairs too) as a wall.
import { BUILD_CELL, NAV_STEP_MAX } from './config.ts';
import { getBlockType, isBlockId, type BlockCell } from './blockTypes.ts';
import { blockStack, type Room } from './room.ts';
import { toyWalkLevel } from './toyBlocks.ts';
import { shapeWalkLevel } from './blockShapes.ts';
import type { Point } from './types.ts';

export type StairFacing = 0 | 1 | 2 | 3;

/** The unit step (dc, dr) toward each facing: 0 north, 1 east, 2 south, 3 west. */
export const FACING_VEC: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** True if this block id has the stairs shape. */
export function isStairsId(id: string): boolean {
  return isBlockId(id) && getBlockType(id).shape === 'stairs';
}

/** A facing value made safe (anything else = 0). */
export function stairFacing(f: unknown): StairFacing {
  return f === 1 || f === 2 || f === 3 ? f : 0;
}

/** The next facing clockwise (north, east, south, west, north ...). */
export function rotateFacing(f: unknown): StairFacing {
  return ((stairFacing(f) + 1) % 4) as StairFacing;
}

/** The facing of the stair on top of this cell, or null when the top is not a stair (or the cell is empty). */
export function topStair(room: Room, c: number, r: number): StairFacing | null {
  const top: BlockCell | undefined = blockStack(room, c, r).at(-1);
  return top && isStairsId(top.id) ? stairFacing(top.facing) : null;
}

/** The walk level of a cell: the stack size, half a level lower when its top is a stair. D7: a tap toy on top decides (toyWalkLevel). */
export function cellWalkLevel(room: Room, c: number, r: number): number {
  const toy = toyWalkLevel(room, c, r);
  if (toy !== null) return toy;
  const shaped = shapeWalkLevel(room, c, r); // D16: a slab = n - 0.5, a fence or a pane = a wall
  if (shaped !== null) return shaped;
  const n = blockStack(room, c, r).length;
  return topStair(room, c, r) === null ? n : n - 0.5;
}

/**
 * The height of a cell's EDGE toward a neighbour (dc, dr; only the signs count). `stair` = the cell's stair facing, or -1 / null for a
 * full cell (its edges are its level). A stair's level is already n - 0.5: its high side is + 0.5, its low side - 0.5, its sides level.
 */
export function edgeLevel(level: number, stair: number | null, dc: number, dr: number): number {
  if (stair === null || stair < 0) return level;
  const [fx, fy] = FACING_VEC[stair] ?? FACING_VEC[0]!;
  const sx = Math.sign(dc);
  const sy = Math.sign(dr);
  if (sx === fx && sy === fy) return level + 0.5;
  if (sx === -fx && sy === -fy) return level - 0.5;
  return level;
}

/** The step rule on two cells' levels and stair facings: the touching edges differ by at most NAV_STEP_MAX (nav.ts canStep uses it; the
 * diagonal refusal lives in nav.ts neighbours and stairsClimbable, so the stick's body corners may still touch a diagonal cell). */
export function stepOk(fromLevel: number, fromStair: number | null, toLevel: number, toStair: number | null, dc: number, dr: number): boolean {
  return Math.abs(edgeLevel(fromLevel, fromStair, dc, dr) - edgeLevel(toLevel, toStair, -dc, -dr)) <= NAV_STEP_MAX;
}

/** True if an avatar can step from cell `from` to its neighbour `to` in this room (heights and stairs only; furniture is not looked at). */
export function stairsClimbable(room: Room, from: { c: number; r: number }, to: { c: number; r: number }): boolean {
  const dc = to.c - from.c;
  const dr = to.r - from.r;
  if (Math.abs(dc) > 1 || Math.abs(dr) > 1 || (dc === 0 && dr === 0)) return false;
  const fs = topStair(room, from.c, from.r);
  const ts = topStair(room, to.c, to.r);
  if ((fs !== null || ts !== null) && dc !== 0 && dr !== 0) return false;
  return stepOk(cellWalkLevel(room, from.c, from.r), fs, cellWalkLevel(room, to.c, to.r), ts, dc, dr);
}

/**
 * The ground level under a world point, for drawing the avatar (in block levels). A full cell = its stack size; on a stair the height
 * ramps from n - 1 at its low edge to n at its high edge, so walking up the middle is smooth.
 */
export function groundLevelAt(room: Room, p: Point): number {
  const c = Math.floor(p.x / BUILD_CELL);
  const r = Math.floor(p.y / BUILD_CELL);
  const n = blockStack(room, c, r).length;
  // D7: an open toy door is walked through at the level under it (a shut one is a wall: never stood on, drawn at its stack).
  const toy = toyWalkLevel(room, c, r);
  if (toy !== null && toy < n) return toy;
  const shaped = shapeWalkLevel(room, c, r); // D16: a slab is stood on at n - 0.5 (a fence or a pane is never stood on: drawn at n)
  if (shaped !== null && shaped < n) return shaped;
  const f = topStair(room, c, r);
  if (f === null) return n;
  const [fx, fy] = FACING_VEC[f]!;
  const u = (p.x - c * BUILD_CELL) / BUILD_CELL - 0.5;
  const v = (p.y - r * BUILD_CELL) / BUILD_CELL - 0.5;
  const t = Math.min(1, Math.max(0, 0.5 + u * fx + v * fy));
  return n - 1 + t;
}

/** The facing for a stair placed at (c, r) by an avatar standing at `from`: it rises AWAY from the avatar (dominant axis; ties go north/south). */
export function stairFacingFrom(from: Point | null, c: number, r: number): StairFacing {
  if (!from) return 0;
  const dx = (c + 0.5) * BUILD_CELL - from.x;
  const dy = (r + 0.5) * BUILD_CELL - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
}
