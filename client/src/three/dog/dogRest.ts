// Where your dog rests in the tavern: a free floor cell near the fire, off the rugs (the cat naps there), away from the door and from
// every seat. Pure (no THREE, no clock).
import { cellCenter, findPath, type NavGrid, type Point } from '@pixel-hotel/shared';

/** It keeps this far (px) from the things in `keep` (rugs, seats, the door). */
export const REST_KEEP_PX = 44;
/** Cells tried, nearest the fire first. */
const TRIES = 40;

/** The path to its resting place from `from` (at least its end point), or null when nothing suits. */
export function dogRestPath(grid: NavGrid, from: Point, fire: Point, keep: readonly Point[]): Point[] | null {
  const spots: { p: Point; d: number }[] = [];
  for (let r = 0; r < grid.rows; r++)
    for (let c = 0; c < grid.cols; c++) {
      if (grid.blocked[r * grid.cols + c]) continue;
      const p = cellCenter(grid, c, r);
      if (keep.some((k) => Math.hypot(k.x - p.x, k.y - p.y) < REST_KEEP_PX)) continue;
      spots.push({ p, d: Math.hypot(fire.x - p.x, fire.y - p.y) });
    }
  spots.sort((a, b) => a.d - b.d);
  for (const { p } of spots.slice(0, TRIES)) {
    if (Math.hypot(p.x - from.x, p.y - from.y) < 4) return [p];
    const path = findPath(grid, from, p);
    if (path && path.length > 0) return path;
  }
  return null;
}
