// RUN 3D-3 #8: a pressed mine block the rule cannot reach (a diagonal block with solid sides, or one with no open side on a path):
// the client digs TOWARD it instead, one block next to the avatar on the way there (the larger axis first). Pure, tested.
import { ATTACK_AUTO_REACH, DUNGEON_BLOCK, type DungeonRun } from '@pixel-hotel/shared';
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

/** MINE M2: a living enemy the action button would hit (then it shows the sword; else the pickaxe). */
export function enemyInReach(run: Pick<DungeonRun, 'player' | 'enemies'>): boolean {
  return run.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - run.player.x, e.y - run.player.y) <= ATTACK_AUTO_REACH);
}

/** CONTROLS BY PLACE: the action button's dig target = the first diggable block ahead of the avatar (px position) along `dir` (world px, any length; none = down), within about 1.7 blocks, else null. */
export function aheadDig(run: DungeonRun, seen: ReadonlySet<number>, from: { x: number; y: number }, dir: { x: number; y: number }): number | null {
  const l = Math.hypot(dir.x, dir.y);
  const d = l > 0 ? { x: dir.x / l, y: dir.y / l } : { x: 0, y: 1 };
  for (const k of [0.7, 1.7]) {
    const c = Math.floor((from.x + d.x * k * DUNGEON_BLOCK) / DUNGEON_BLOCK);
    const r = Math.floor((from.y + d.y * k * DUNGEON_BLOCK) / DUNGEON_BLOCK);
    if (c < 0 || r < 0 || c >= run.map.cols || r >= run.map.rows) continue;
    const cell = diggableCell(run, r * run.map.cols + c, seen);
    if (cell !== null) return cell;
  }
  // Nothing straight ahead: the neighbour block (4 sides) that points most the way of the stick.
  const ac = Math.floor(from.x / DUNGEON_BLOCK);
  const ar = Math.floor(from.y / DUNGEON_BLOCK);
  const sides: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  sides.sort((a, b) => b[0] * d.x + b[1] * d.y - (a[0] * d.x + a[1] * d.y));
  for (const [dc, dr] of sides) {
    const c = ac + dc;
    const r = ar + dr;
    if (c < 0 || r < 0 || c >= run.map.cols || r >= run.map.rows) continue;
    const cell = diggableCell(run, r * run.map.cols + c, seen);
    if (cell !== null) return cell;
  }
  return null;
}
