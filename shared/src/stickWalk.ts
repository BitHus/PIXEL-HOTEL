// 3D STICK IN ROOMS (pure; owner 30 Nov, docs/PLAN-CONTROLS-MOBS.md A2, decided in docs/OWNER-DECISIONS.md 8): the joystick and the
// WASD / arrow keys walk FREELY in a direction, not to a tapped cell. This picks the short goal ahead of the avatar on the room's
// walk grid (nav.ts NavGrid, cells of BUILD_CELL): the body (a small square, STICK_BODY_PX each way) moves per axis, so a wall only
// stops the part of the move that goes into it (WALL SLIDE); a step between cells keeps to NAV_STEP_MAX levels (stacked blocks are
// stairs, as for A*). The client sends the goal to GameAPI.walk, which stays the rule that checks and walks it (A* on the same grid).

import { canStep, cellAt, isCellFree, type NavGrid } from './nav.ts';
import type { Point } from './types.ts';

/** Half the walking body's width in world px (the nav grid has no avatar radius; this keeps the figure from clipping into walls). */
export const STICK_BODY_PX = 6;
/** How far ahead (world px) the stick's goal lies: longer than one resend of the walk, so the avatar never slows between goals. */
export const STICK_LOOK_PX = 40;
/** The longest piece one goal is cut into (no tunnelling through a 32 px cell, small enough to end close to a wall). */
const SUB_STEP_PX = 4;

const cellIndex = (grid: NavGrid, p: Point): number => {
  const { c, r } = cellAt(grid, p);
  return r * grid.cols + c;
};

/** The body fits at p: every cell its corners touch is free and at most NAV_STEP_MAX levels from the cell it comes from. */
export function bodyFits(grid: NavGrid, p: Point, from: Point, body = STICK_BODY_PX): boolean {
  const fromCell = cellIndex(grid, from);
  for (const [ox, oy] of [[-body, -body], [body, -body], [-body, body], [body, body]] as const) {
    const q = { x: p.x + ox, y: p.y + oy };
    const { c, r } = cellAt(grid, q);
    if (!isCellFree(grid, c, r)) return false;
    if (grid.level && !canStep(grid, fromCell, r * grid.cols + c)) return false;
  }
  return true;
}

/**
 * The point the body reaches going `dist` world px from `from` in direction `dir` (any length; it is normalised), with wall slide.
 * A body that does not fit where it stands (something was put on it) moves freely until it fits again. Returns `from` itself when
 * nothing can move (a wall straight ahead, or no direction).
 */
export function stickGoal(grid: NavGrid, from: Point, dir: Point, dist = STICK_LOOK_PX, body = STICK_BODY_PX): Point {
  const len = Math.hypot(dir.x, dir.y);
  if (!(len > 0) || !(dist > 0) || !Number.isFinite(from.x) || !Number.isFinite(from.y)) return { x: from.x, y: from.y };
  const n = Math.max(1, Math.ceil(dist / SUB_STEP_PX));
  const sx = (dir.x / len) * (dist / n);
  const sy = (dir.y / len) * (dist / n);
  let cur: Point = { x: from.x, y: from.y };
  for (let i = 0; i < n; i++) {
    if (!bodyFits(grid, cur, cur, body)) {
      cur = { x: cur.x + sx, y: cur.y + sy };
      continue;
    }
    const before = cur;
    if (sx !== 0) {
      const nx = { x: cur.x + sx, y: cur.y };
      if (bodyFits(grid, nx, cur, body)) cur = nx;
    }
    if (sy !== 0) {
      const ny = { x: cur.x, y: cur.y + sy };
      if (bodyFits(grid, ny, cur, body)) cur = ny;
    }
    // Both axes are blocked: the rest of the goal cannot get further.
    if (cur === before) break;
  }
  return cur;
}
