// RUN 3D-3 #8: a pressed mine block the rule cannot reach (a diagonal block with solid sides, or one with no open side on a path):
// the client digs TOWARD it instead, one block next to the avatar on the way there (the larger axis first). Pure, tested.
import { DUNGEON_BLOCK, type DungeonRun } from '@pixel-hotel/shared';
import { diggableCell } from './mineLayout.ts';

/** The diggable block beside the avatar (px position) on the way to `target`, or null (none: say it cannot be reached). */
export function stepToward(run: DungeonRun, seen: ReadonlySet<number>, from: { x: number; y: number }, target: number): number | null {
  const cols = run.map.cols;
  const ac = Math.floor(from.x / DUNGEON_BLOCK);
  const ar = Math.floor(from.y / DUNGEON_BLOCK);
  const tc = target % cols;
  const tr = Math.floor(target / cols);
  const dc = Math.sign(tc - ac);
  const dr = Math.sign(tr - ar);
  const across: [number, number] = [ac + dc, ar];
  const down: [number, number] = [ac, ar + dr];
  const order = Math.abs(tc - ac) >= Math.abs(tr - ar) ? [across, down] : [down, across];
  for (const [c, r] of order) {
    if ((c === ac && r === ar) || c < 0 || r < 0 || c >= cols || r >= run.map.rows) continue;
    const cell = diggableCell(run, r * cols + c, seen);
    if (cell !== null && cell !== target) return cell;
  }
  return null;
}
