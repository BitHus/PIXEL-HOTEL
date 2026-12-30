// A room that changed size: wall pieces whose wall is gone go to the wall that took its place (24 Dec: upgradeRoom left them behind, hanging in
// the middle of the bigger room). Pure.
import { canHangOnSide } from './freePlace.ts';
import { canPlace, getFurnitureType, pickUpItem, snapToWallSpot } from './furniture.ts';
import { stairHides, wallBands, type Room } from './room.ts';
import type { FurnitureItem } from './types.ts';
import { runOf, sidePoint, wallRuns, wallSpanOf } from './wallFaces.ts';

/** `items` after `room` (its new size): a wall piece with no wall behind it moves to the nearest free spot of the same side, else the bag. */
export function rehangWalls(items: readonly FurnitureItem[], room: Room): FurnitureItem[] {
  const runs = wallRuns(room);
  let out = [...items];
  const lost = items.filter((i) => {
    if (i.roomId !== room.id || i.onItemUid !== null) return false;
    const t = getFurnitureType(i.typeId);
    if (!t.wall) return false;
    const span = wallSpanOf(room, i, t, runs);
    return !span || !runOf(runs, span) || stairHides(room, i.wallSide ?? 'back', span.from, i.z ?? 0);
  });
  for (const it of lost.sort((a, b) => a.uid - b.uid)) {
    const t = getFurnitureType(it.typeId);
    const rest = out.filter((o) => o.uid !== it.uid);
    const side = it.wallSide;
    let spot: { x: number; y: number } | null = null;
    if (!side) {
      // Its own place along the wall first, then 8 px steps to both sides.
      const xs = wallBands(room).flatMap((b) => Array.from({ length: Math.floor(b.w / 8) + 1 }, (_, k) => b.x + k * 8)).sort((a, b) => Math.abs(a - it.x) - Math.abs(b - it.x));
      for (const x of [it.x, ...xs]) {
        const p = snapToWallSpot(room, t, x, it.y);
        if (!canPlace(room, rest, t, p.x, p.y, it.facing)) continue;
        spot = p;
        break;
      }
    } else {
      const z = it.z ?? 0;
      const [line, along] = side === 'front' ? [it.y, it.x] : [it.x, it.y];
      let best = Infinity;
      for (const run of runs) {
        if (run.side !== side) continue;
        // Its own height along the wall first, then 8 px steps to both sides.
        for (let a = run.from + t.w / 2; a <= run.to - t.w / 2; a += 8) {
          for (const at of [a, along]) {
            const d = Math.abs(run.line - line) + 4 * Math.abs(at - along);
            if (d < best && canHangOnSide(room, rest, t, side, run.line, at, z)) {
              best = d;
              spot = sidePoint(side, run.line, at);
            }
          }
        }
      }
    }
    out = spot ? out.map((o) => (o.uid === it.uid ? { ...o, ...spot } : o)) : pickUpItem(out, it.uid);
  }
  return out;
}
