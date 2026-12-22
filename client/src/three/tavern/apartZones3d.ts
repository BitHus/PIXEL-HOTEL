// KITCHEN APART step 2 + D19 INDOOR ZONE BEDS: the sound zones of an apart tavern (audio/indoorZones3d.ts): the brewhouse and the kitchen
// back rooms (with their gates / the pass in the wall row), the rest is the hall. An open-annex tavern or any other room = null (the hall
// bed, exactly as before). Pure; wired once in main.ts: audio3d.setIndoorSource(() => apartZoneAt(view.room, x, z)).
import { BUILD_CELL, roomApart, type Room } from '@pixel-hotel/shared';
import { indoorZoneAt, type IndoorRect, type IndoorZone } from '../audio/indoorZones3d.ts';

const cache = new Map<string, IndoorRect[]>();

/** The zone rectangles (cells) of a room: brewhouse + kitchen of an apart tavern, else none. */
export function apartIndoorRects(room: Room): IndoorRect[] {
  const back = roomApart(room);
  if (!back) return [];
  const key = `${room.shape}:${room.level}:${room.planV ?? 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const wallRow = back.shift / BUILD_CELL - 1;
  const of = (zone: IndoorZone, r: { x: number; y: number; w: number; h: number }): IndoorRect => ({
    zone,
    x0: r.x / BUILD_CELL,
    y0: r.y / BUILD_CELL,
    x1: (r.x + r.w) / BUILD_CELL,
    y1: Math.max(wallRow + 1, (r.y + r.h) / BUILD_CELL), // (planV 3: the cask corner lies in the hall) the gate / the pass under the room counts as the room
  });
  const out = [of('brewhouse', back.brewhouse), of('kitchen', back.kitchen)];
  cache.set(key, out);
  return out;
}

/** The sound zone at the avatar's position (world units = cells), or null (the hall / not an apart tavern). */
export function apartZoneAt(room: Room, x: number, z: number): IndoorZone | null {
  const rects = apartIndoorRects(room);
  return rects.length ? indoorZoneAt(rects, x, z) : null;
}
