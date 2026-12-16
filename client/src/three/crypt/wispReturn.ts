import { blockAt, DUNGEON_BLOCK as U, type Point, type WispCourse } from '@pixel-hotel/shared';

/** Retrace only the explored stretch near the player. The first light is drawn separately. */
export function wispReturn(course: WispCourse, player: Point, cols: number, seen: ReadonlySet<number>): number[] {
  const { path, stops } = course;
  const first = stops[0]!;
  let nearest = -1;
  let distance = 2.5 * U;
  // On ties prefer the point closer to the start.
  for (let i = path.length - 1; i >= 0; i--) {
    const p = path[i]!;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d <= distance) {
      nearest = i;
      distance = d;
    }
  }
  const trail: number[] = [];
  for (let i = nearest; i > first; i--) {
    const { c, r } = blockAt(path[i]!);
    if (!seen.has(r * cols + c)) break;
    trail.push(i);
  }
  return trail;
}
