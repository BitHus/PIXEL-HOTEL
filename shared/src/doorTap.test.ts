import { describe, expect, it } from 'vitest';
import { DOOR_TAP_BEYOND_PX, DOOR_TAP_START_PX, DOOR_ZONE_W } from './config.ts';
import { arrivalDoorMat, doorwayTapRect, tapsDoorway } from './doorTap.ts';
import { lobbyScene, publicArrival } from './grandHotel.ts';
import { createNewPlayer, DEFAULT_NEW_PLAYER } from './newPlayer.ts';
import { doorX, doorY, doorZoneRect } from './room.ts';

describe('door tap zone (DB-2: doorway taps need intent)', () => {
  const rooms = [...createNewPlayer().rooms, lobbyScene().room];
  it('the zone is as wide as the mat and starts a few px past the door line', () => {
    for (const room of rooms) {
      const r = doorwayTapRect(room);
      const mat = doorZoneRect(room);
      expect(r.w).toBe(DOOR_ZONE_W);
      expect(r.x).toBe(mat.x);
      expect(r.y).toBe(doorY(room) + DOOR_TAP_START_PX);
      expect(r.y + r.h).toBe(doorY(room) + DOOR_TAP_BEYOND_PX);
      expect(DOOR_TAP_START_PX).toBeGreaterThan(0);
      expect(r.h).toBeGreaterThanOrEqual(44); // still a finger-size target
    }
  });
  it('a tap in the doorway goes; the mat, the lip and the floor beside the mat do not', () => {
    for (const room of rooms) {
      const x = doorX(room);
      const y = doorY(room);
      expect(tapsDoorway(room, { x, y: y + 20 })).toBe(true);
      expect(tapsDoorway(room, { x: x - 30, y: y + 40 })).toBe(true);
      const mat = doorZoneRect(room);
      expect(tapsDoorway(room, { x: mat.x + mat.w / 2, y: mat.y + mat.h / 2 })).toBe(false);
      expect(tapsDoorway(room, { x, y })).toBe(false); // on the line itself
      expect(tapsDoorway(room, { x, y: y + DOOR_TAP_BEYOND_PX })).toBe(false);
      // DB-2: the tester's tap in the tavern, 40 px beside the door's middle on the line, left the room.
      expect(tapsDoorway(room, { x: x + 40, y })).toBe(false);
      expect(tapsDoorway(room, { x: x + 40, y: y + 20 })).toBe(false);
    }
  });
  it('DB-2 regression: the tavern tap at ground (328, 512) only walks', () => {
    const tavern = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: 'square_shop' }).rooms.find((r) => r.kind === 'shop')!;
    expect(doorX(tavern)).toBe(288);
    expect(doorY(tavern)).toBe(512);
    expect(tapsDoorway(tavern, { x: 328, y: 512 })).toBe(false);
  });
  it('DB-5: the lobby arrival by the front door keeps its mat; the lift arrival does not', () => {
    const lobby = lobbyScene().room;
    expect(arrivalDoorMat(lobby, publicArrival('lobby', 'door'))).toEqual(doorZoneRect(lobby));
    expect(arrivalDoorMat(lobby, publicArrival('lobby', 'lift'))).toBeNull();
    const m = doorZoneRect(lobby);
    expect(arrivalDoorMat(lobby, { x: m.x + m.w / 2, y: m.y + 10 })).toEqual(m);
    expect(arrivalDoorMat(lobby, { x: m.x + m.w / 2, y: m.y - 200 })).toBeNull();
  });
});
