// Pure layout helpers of the 3D dig mine (no three.js, tested): which seen cells hold which kind, which walls in front of the avatar
// are cut low so it never hides behind them, and the cell under a world point. 1 block = 1 world unit (DUNGEON_BLOCK px).
import { DUNGEON_BLOCK, type DungeonRun, type MineBlockId } from '@pixel-hotel/shared';

/** Height of a mine wall block (world units) and of a wall cut low in front of the avatar. */
export const WALL_H = 0.9;
export const CUT_H = 0.18;

/** The seen solid cells grouped by kind, and the seen open cells (the floor tiles). */
export function seenCells(run: DungeonRun, seen: ReadonlySet<number>): { solid: Map<MineBlockId, number[]>; open: number[] } {
  const solid = new Map<MineBlockId, number[]>();
  const open: number[] = [];
  const kinds = run.dig?.kinds ?? [];
  for (const cell of seen) {
    const k = kinds[cell];
    if (k) {
      let list = solid.get(k);
      if (!list) solid.set(k, (list = []));
      list.push(cell);
    } else if (run.map.blocks[cell] === 'floor') open.push(cell);
  }
  return { solid, open };
}

/** How many cells of each kind the floor starts with (the instanced meshes' sizes: kinds only ever turn into open floor). */
export function kindCounts(run: DungeonRun): Map<MineBlockId, number> {
  const out = new Map<MineBlockId, number>();
  for (const k of run.dig?.kinds ?? []) if (k) out.set(k, (out.get(k) ?? 0) + 1);
  return out;
}

/**
 * True when the wall at cell (c, r) stands between the avatar (world units) and the camera, close enough to hide it: such walls are
 * drawn low. g = the camera direction on the ground (from the view's target toward the camera, unit length).
 */
export function cutsView(c: number, r: number, ax: number, az: number, g: { x: number; z: number }): boolean {
  const dx = c + 0.5 - ax;
  const dz = r + 0.5 - az;
  const ahead = dx * g.x + dz * g.z;
  const side = Math.abs(dx * g.z - dz * g.x);
  return ahead > 0.3 && ahead < 3.2 && side < 1.7 - ahead * 0.15;
}

/** The cell index under a world point in px (or null off the map). */
export function cellAtPx(run: DungeonRun, x: number, y: number): number | null {
  const c = Math.floor(x / DUNGEON_BLOCK);
  const r = Math.floor(y / DUNGEON_BLOCK);
  if (c < 0 || r < 0 || c >= run.map.cols || r >= run.map.rows) return null;
  return r * run.map.cols + c;
}

/** A diggable block for a tap: a solid, seen cell that is not bedrock (null = not one). */
export function diggableCell(run: DungeonRun, cell: number | null, seen: ReadonlySet<number>): number | null {
  if (cell === null || !seen.has(cell)) return null;
  const k = run.dig?.kinds[cell];
  return k && k !== 'bedrock' ? cell : null;
}
