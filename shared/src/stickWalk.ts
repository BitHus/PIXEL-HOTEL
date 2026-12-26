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
/** CORNERS (tester 27 Dec S27-1): the direction counts as straight at a wall while its sideways part is under this share of the other. */
const ROUND_SIDE_SHARE = 0.5;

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
 * ROUND THE CORNER: pushed (nearly) straight at a wall whose corner only catches part of the body (its middle has a free way ahead), the
 * body steps aside, at most `body` px, until it can pass. Returns the spot after this step, or null: a real wall, or a push along it.
 */
function roundCorner(grid: NavGrid, cur: Point, sx: number, sy: number, body: number): Point | null {
  const alongX = Math.abs(sx) >= Math.abs(sy);
  const main = alongX ? sx : sy;
  if (Math.abs(alongX ? sy : sx) >= Math.abs(main) * ROUND_SIDE_SHARE) return null;
  const at = (ahead: number, side: number): Point => (alongX ? { x: cur.x + ahead, y: cur.y + side } : { x: cur.x + side, y: cur.y + ahead });
  for (let k = 1; k <= body; k++) {
    for (const side of [k, -k]) {
      const beside = at(0, side);
      if (!bodyFits(grid, beside, cur, body) || !bodyFits(grid, at(main, side), beside, body)) continue;
      return at(0, Math.sign(side) * Math.min(k, Math.abs(main)));
    }
  }
  return null;
}

/**
 * The point the body reaches going `dist` world px from `from` in direction `dir` (any length; it is normalised), with wall slide
 * and corners rounded (roundCorner). A body that does not fit where it stands (something was put on it) moves freely until it fits again.
 * Returns `from` itself when nothing can move (a wall straight ahead, or no direction).
 */
export function stickGoal(grid: NavGrid, from: Point, dir: Point, dist = STICK_LOOK_PX, body = STICK_BODY_PX): Point {
  const len = Math.hypot(dir.x, dir.y);
  if (!(len > 0) || !(dist > 0) || !Number.isFinite(from.x) || !Number.isFinite(from.y)) return { x: from.x, y: from.y };
  const n = Math.max(1, Math.ceil(dist / SUB_STEP_PX));
  const sx = (dir.x / len) * (dist / n);
  const sy = (dir.y / len) * (dist / n);
  const alongX = Math.abs(sx) >= Math.abs(sy);
  const [stepX, stepY] = [(p: Point): Point => ({ x: p.x + sx, y: p.y }), (p: Point): Point => ({ x: p.x, y: p.y + sy })];
  const [ahead, aside] = alongX ? [stepX, stepY] : [stepY, stepX];
  let cur: Point = { x: from.x, y: from.y };
  for (let i = 0; i < n; i++) {
    if (!bodyFits(grid, cur, cur, body)) {
      cur = { x: cur.x + sx, y: cur.y + sy };
      continue;
    }
    const before = cur;
    // The larger part first: just round a corner, the smaller one would push the body back behind it.
    if (bodyFits(grid, ahead(cur), cur, body)) cur = ahead(cur);
    else {
      const round = roundCorner(grid, cur, sx, sy, body);
      if (round) {
        cur = round;
        continue;
      }
    }
    if (bodyFits(grid, aside(cur), cur, body)) cur = aside(cur);
    // Both axes are blocked: the rest of the goal cannot get further.
    if (cur.x === before.x && cur.y === before.y) break;
  }
  return cur;
}
