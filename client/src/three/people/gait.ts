// SOFT START AND STOP (pure): the own avatar's share of its walk speed this frame. It answers at once at START_SHARE, is at full speed after
// ACCEL_S, and slows over the last BRAKE_PX of its path. Letting go of the stick glides on a few px along the path already checked.
// Never faster than the room's walk: the GameAPI walks the same path by time, so the figure may only trail it by a few px.
import type { Point } from '@pixel-hotel/shared';

const START_SHARE = 0.5;
const ACCEL_S = 0.12;
const BRAKE_PX = 16;
const BRAKE_MIN = 0.35;
/** How far (world px) a walker at full speed glides on after the stick lets go. */
export const GLIDE_PX = 9;

/** The next speed share: `v` = the last one (0 = standing), `leftPx` = the path still to walk. */
export function stepGait(v: number, leftPx: number, dtS: number): number {
  if (leftPx <= 0) return 0;
  const up = Math.min(1, Math.max(v, START_SHARE) + ((1 - START_SHARE) * dtS) / ACCEL_S);
  return Math.min(up, Math.max(BRAKE_MIN, Math.sqrt(leftPx / BRAKE_PX)));
}

/** Drop the leading points the walker already stands on: nothing is left to walk, so the speed share is 0 and the walk loop would never reach them. */
export function dropReached(from: Point, route: Point[]): void {
  while (route.length && Math.hypot(route[0]!.x - from.x, route[0]!.y - from.y) <= 0.01) route.shift();
}

/** The length (px) of the route from `from`, counted no further than `max`. */
export function routeLeft(from: Point, route: readonly Point[], max = BRAKE_PX): number {
  let sum = 0;
  let at = from;
  for (const p of route) {
    sum += Math.hypot(p.x - at.x, p.y - at.y);
    if (sum >= max) return max;
    at = p;
  }
  return sum;
}

/** The first `dist` px of the route from `from` (without `from` itself). */
export function trimRoute(from: Point, route: readonly Point[], dist: number): Point[] {
  const out: Point[] = [];
  let left = dist;
  let at = from;
  for (const p of route) {
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d >= left) {
      if (left > 0) out.push({ x: at.x + ((p.x - at.x) * left) / d, y: at.y + ((p.y - at.y) * left) / d });
      break;
    }
    out.push({ ...p });
    left -= d;
    at = p;
  }
  return out;
}
