// T13B-1 (tester 13 Dec B): a first wall piece bought in the catalog drops straight into placing; its ghost started at the view centre
// clamped into the nearest back wall band, which at 412 px was a door wall and OFF the screen: red, Place greyed, and taps on the walls
// that showed did nothing. The ghost now starts at a spot where it FITS: the valid back-wall spot nearest the wanted point, among the spots
// the caller can see (a predicate, so the rule stays pure: the client knows the camera), else the nearest valid one anywhere.
import { SNAP } from './config.ts';
import { getFurnitureType, type FurnitureLookup } from './furniture.ts';
import { planGhost, startNewPlacing } from './placing.ts';
import { wallBands, type Room } from './room.ts';
import type { FurnitureItem, Point } from './types.ts';

/** Every this many px along a back wall band a start spot is tried (SNAP multiples, so the spot is a real snapped place). */
export const WALL_START_STEP = SNAP * 2;

/**
 * Where a new wall piece's ghost starts: the centre of a back-wall spot where it fits (planGhost ok), nearest `near`, preferring spots
 * `seen` says are on screen. Null when the piece fits on no back wall (the caller keeps its old start).
 */
export function wallStartSpot(
  room: Room,
  items: readonly FurnitureItem[],
  typeId: string,
  near: Point,
  seen: (p: Point) => boolean = () => true,
  types: FurnitureLookup = getFurnitureType,
): Point | null {
  const type = types(typeId);
  if (!type.wall) return null;
  let best: { p: Point; d: number; seen: boolean } | null = null;
  for (const b of wallBands(room)) {
    const lo = b.x + type.w / 2;
    const hi = b.x + b.w - type.w / 2;
    if (hi < lo) continue;
    const y = b.y + b.h / 2;
    for (let x = Math.ceil(lo / WALL_START_STEP) * WALL_START_STEP; x <= hi; x += WALL_START_STEP) {
      const p = { x, y };
      if (!planGhost(room, items, startNewPlacing(typeId, p, null, types), true, types).ok) continue;
      const s = seen(p);
      const d = (x - near.x) ** 2 + (y - near.y) ** 2;
      if (!best || (s && !best.seen) || (s === best.seen && d < best.d)) best = { p, d, seen: s };
    }
  }
  return best?.p ?? null;
}
