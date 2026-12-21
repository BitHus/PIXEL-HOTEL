// CR3 (cold reader 8 Dec): after carrying a mug to a table the avatar stood in the POCKET between two chairs and the table, and the
// stick toward the bar could not get out. The carry now ends on the most OPEN free cell next to the guest's seat (most free neighbour
// cells; the nearer one on a tie), so the avatar stands beside the table, never wedged inside the chair ring. Pure, on the nav grid.
import { GUEST_SERVE_REACH_PX } from './config.ts';
import { cellAt, cellCenter, isCellFree, nearestFreeCell, type NavGrid, reachableCells } from './nav.ts';
import type { Point } from './types.ts';

/** The free 8-neighbours of cell (c, r) (0..8): a pocket between chairs and a table has few, open floor has many. */
export function openness(grid: NavGrid, c: number, r: number): number {
  let n = 0;
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) if ((dc !== 0 || dr !== 0) && isCellFree(grid, c + dc, r + dr)) n++;
  return n;
}

/** Tester 21 Dec (your head sat inside the guest's after serving): the diagonal cell straight behind or before the seat in the first view
 *  hides one doll behind the other; the cells beside the seat on screen (dx and dy of opposite sign) count this many free neighbours extra. */
const BESIDE_BONUS = 2;

/**
 * Where the avatar stands to hand `seat` its mug: a free cell the avatar can reach (from `from`) whose centre is within
 * GUEST_SERVE_REACH_PX of the seat, the most open first (beside the guest on screen before behind them), then the nearest to the avatar. null = no such cell (the caller keeps the seat).
 */
export function serveStandPoint(grid: NavGrid, seat: Point, from: Point, reach = GUEST_SERVE_REACH_PX): Point | null {
  const sc = cellAt(grid, from);
  const start = isCellFree(grid, sc.c, sc.r) ? sc.r * grid.cols + sc.c : nearestFreeCell(grid, from);
  if (start === null) return null;
  const reachable = reachableCells(grid, start, start);
  let best: { p: Point; open: number; d: number } | null = null;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (!isCellFree(grid, c, r) || !reachable[r * grid.cols + c]) continue;
      const p = cellCenter(grid, c, r);
      if (Math.hypot(p.x - seat.x, p.y - seat.y) > reach) continue;
      const open = openness(grid, c, r) + ((p.x - seat.x) * (p.y - seat.y) < 0 ? BESIDE_BONUS : 0);
      const d = Math.hypot(p.x - from.x, p.y - from.y);
      if (!best || open > best.open || (open === best.open && d < best.d)) best = { p, open, d };
    }
  }
  return best?.p ?? null;
}
