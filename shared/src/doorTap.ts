// DOOR TAP ZONE (DOOR INTENT, owner 14 Dec; tester 14 Dec B DB-2): a tap on a room's bottom doorway itself (past the door line) is a
// tap on the door: the client walks onto the mat and goes through. The zone is as wide as the mat (the door zone, DOOR_ZONE_W) and starts
// DOOR_TAP_START_PX past the door line, so a tap just off the front lip next to the mat (DB-2: 40 px beside the middle, on the line)
// only walks. Pure: room px in, true / false out.
import { ARRIVAL_MAT_NEAR_PX, BUILD_CELL, DOOR_TAP_BEYOND_PX, DOOR_TAP_START_PX, DOOR_ZONE_W } from './config.ts';
import { doorX, doorY, doorZoneRect, type Room } from './room.ts';
import type { Point, Rect } from './types.ts';
import { isParkRoom, woodsExitRect } from './woodsLayout.ts';

/** The doorway tap zone of a room's bottom door (room px): as wide as the mat, from DOOR_TAP_START_PX to DOOR_TAP_BEYOND_PX past the line. */
export function doorwayTapRect(room: Room): Rect {
  if (isParkRoom(room)) {
    const g = woodsExitRect('town'); // the park's gate looks east: the road goes on past it
    return { x: g.x + g.w, y: g.y, w: 3 * BUILD_CELL, h: g.h };
  }
  const y = doorY(room);
  return { x: doorX(room) - DOOR_ZONE_W / 2, y: y + DOOR_TAP_START_PX, w: DOOR_ZONE_W, h: DOOR_TAP_BEYOND_PX - DOOR_TAP_START_PX };
}

/** True when a tap at `p` is on the room's bottom doorway itself (past the door line, within the opening), not on the mat inside. */
export function tapsDoorway(room: Room, p: Point): boolean {
  const r = doorwayTapRect(room);
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
}

/** DB-5: the mat (door zone, room px) of a room's bottom door when `p` stands on it or within ARRIVAL_MAT_NEAR_PX above it (an arrival by
 *  that door: the arrival frame keeps the mat on screen with the avatar); null when the avatar came in elsewhere (the lift). */
export function arrivalDoorMat(room: Room, p: Point): Rect | null {
  if (isParkRoom(room)) return null;
  const m = doorZoneRect(room);
  const inX = p.x >= m.x && p.x <= m.x + m.w;
  return inX && p.y <= m.y + m.h && p.y >= m.y - ARRIVAL_MAT_NEAR_PX ? m : null;
}
