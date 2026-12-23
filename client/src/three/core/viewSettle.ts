// VIEW SETTLE (T18-1 + fix/first-view 18 Dec, tester 412x915: after a turn or a serve the lower third was empty sky, the room pushed up
// and left). When a player turn settles, the compass resets the view, or the avatar comes to rest in a SMALL place, the picture may slide
// so the room's floor covers more of the screen, with the own avatar kept in the middle part of the free area (the camera still follows
// it). Only a clear gain moves the view, so a stop in a well-framed room never drifts. Pure screen-space math (CSS px) on top of
// arrivalFrame.ts; cameraRig.ts projects the points and eases to the result.
import { arrivalShift, balancedCover, interestShare, type Pt, type Rect, type ScreenBox } from './arrivalFrame.ts';

/** The avatar stays inside the middle of the free area: this share of its width (each side) and height (each side) is kept clear. */
export const SETTLE_SIDE_SHARE = 0.18;
export const SETTLE_TOP_SHARE = 0.15;
/** TAVERN VIEW 22 DEC: the side share while the place has something to keep in view (the bar line): the avatar may stand at the side, as in the first view. */
/** SMOOTH 23 DEC (playtest: the player stood against the edge): never flush with the edge either. */
export const SETTLE_SIDE_SHARE_INTEREST = 0.12;
/** The view slides only when the floor covers at least this much more of the screen (share of the fill area). */
export const SETTLE_MIN_GAIN = 0.06;
/** A place counts as small (the settle applies) while its longer side is at most this many view heights (square, land, runs: never). */
export const SETTLE_MAX_VIEWS = 3;

/** The height (units) of a room's back walls (the 64 px back wall band): the room's outline on screen is the floor box this tall. */
export const ROOM_WALL_UNITS = 2;

/** The convex hull (counter-clockwise on screen) of screen points: the outline of the room box (floor + its walls) to measure. */
export function convexHull(pts: readonly Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: Pt, a: Pt, b: Pt): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2] as Pt, lower[lower.length - 1] as Pt, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Pt[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i] as Pt;
    while (upper.length >= 2 && cross(upper[upper.length - 2] as Pt, upper[upper.length - 1] as Pt, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export function settleApplies(bounds: { w: number; d: number }, viewH: number): boolean {
  return Math.max(bounds.w, bounds.d) <= SETTLE_MAX_VIEWS * viewH;
}

/**
 * The slide (px; the picture moves by it) that shows the most room (floor and walls, the lowest third worth LOW_THIRD_WEIGHT more) in
 * `fill` with the avatar's screen box inside the middle of `free`. null when the avatar already stands in that middle and the slide would
 * not gain SETTLE_MIN_GAIN (or the outline is unknown); an avatar outside the middle (a turn pivots round it, so it can sit at an edge)
 * always comes back in. `interest` (TAVERN VIEW 22 DEC: the tavern's bar line) = points the slide also brings on screen.
 */
export function settleShift(free: Rect, fill: Rect, floor: readonly Pt[], avatar: ScreenBox, interest: readonly Pt[] = []): { dx: number; dy: number } | null {
  if (floor.length < 3) return null;
  const px = free.w * (interest.length > 0 ? SETTLE_SIDE_SHARE_INTEREST : SETTLE_SIDE_SHARE);
  const py = free.h * SETTLE_TOP_SHARE;
  const kept = { x0: avatar.x0 - px, x1: avatar.x1 + px, y0: avatar.y0 - py, y1: avatar.y1 + py };
  // PHONE VIEW 20 DEC: the score is the floor's coverage plus an even split of the empty space above and below (balancedCover); the
  // lowest-third weight (fix/first-view 18 Dec) pushed a room shorter than the screen down under a band of empty sky.
  const cover = (dx: number, dy: number): number => balancedCover(floor, fill, dx, dy);
  const s = arrivalShift(free, floor, interest, kept, fill, 0, cover);
  if (Math.abs(s.dx) < 1 && Math.abs(s.dy) < 1) return null;
  const outside = kept.x0 < free.x - 0.5 || kept.x1 > free.x + free.w + 0.5 || kept.y0 < free.y - 0.5 || kept.y1 > free.y + free.h + 0.5;
  if (outside) return s;
  const gain = cover(s.dx, s.dy) + interestShare(interest, free, s.dx, s.dy) - cover(0, 0) - interestShare(interest, free, 0, 0);
  return gain >= SETTLE_MIN_GAIN ? s : null;
}
