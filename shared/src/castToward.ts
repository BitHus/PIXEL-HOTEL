// WHERE YOU TAP (owner 25 Dec: 'waar je klikt'): the bobber lands on the tapped water. Water too far from every bank = as far as the line goes
// that way: the point nearest the tap, on the line back to the angler, that a bank reaches. Pure; the river, the beach and the land use it (the
// pond has its own reach: lakeLayout.ts bobberPoint).
import type { Point } from './types.ts';

/** `castable` gives a cast for a landing point, or null (dry, or no bank in reach). `step` = how finely the line is searched. */
export function castToward<T>(from: Point, target: Point, castable: (p: Point) => T | null, step = 8): { at: Point; cast: T } | null {
  const d = Math.hypot(target.x - from.x, target.y - from.y);
  for (let k = 0; k <= d; k += step) {
    const at = d === 0 ? { ...target } : { x: target.x + ((from.x - target.x) * k) / d, y: target.y + ((from.y - target.y) * k) / d };
    const cast = castable(at);
    if (cast !== null) return { at, cast };
  }
  return null;
}
