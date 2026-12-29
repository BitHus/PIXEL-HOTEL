import { VISIT_ROOM_ID, type Point } from '@pixel-hotel/shared';

/** A redraw (for example opening the fair gate) keeps the original entrance. */
export function dataEntranceFor(previous: Point | null, currentId: number, nextId: number, at: Point): Point {
  // Every host uses the same visit id, even when their doors are in different places.
  return !previous || nextId !== currentId || nextId === VISIT_ROOM_ID ? { ...at } : previous;
}
