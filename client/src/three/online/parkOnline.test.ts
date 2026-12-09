// L2e S2 TOWN PARK ONLINE, the pure client part (onlineSpace.ts): when the park is a live space, its fixed bench seats, the health gate.
import { LIVE_FIXED_SEAT_UID, liveSpaceDef } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { heldFixedSeats, liveSpaceForRoom, onFixedSeat, onlineErrorText, parkOnByHealth, seatUidAt } from './onlineSpace.ts';

const park = liveSpaceDef('park')!;
const square = liveSpaceDef('square')!;

describe('the live park on the client', () => {
  it("the lakeside is 'park' only while the park is shown AND the server said PB_PARK; never away", () => {
    const base = { visitKey: null, ownKey: 'anna', ownSuite: false };
    expect(liveSpaceForRoom(42, false, { ...base, park: true })).toBe('park');
    expect(liveSpaceForRoom(42, false, { ...base, park: false })).toBeNull();
    expect(liveSpaceForRoom(42, false, base)).toBeNull();
    expect(liveSpaceForRoom(42, true, { ...base, park: true })).toBeNull();
  });

  it('the health gate needs PB_WS, PB_PRESENCE and PB_PARK (an older server without it is never asked to join)', () => {
    expect(parkOnByHealth({ flags: ['PB_WS', 'PB_PRESENCE', 'PB_PARK'] })).toBe(true);
    expect(parkOnByHealth({ flags: ['PB_WS', 'PB_PRESENCE', 'PB_WATCH'] })).toBe(false);
    expect(parkOnByHealth({ ok: true })).toBe(false);
    expect(parkOnByHealth(null)).toBe(false);
  });

  it('a bench seat spot maps to the fixed seat uid; a walk onto it is not sent; the square has none', () => {
    const s = park.seats![4]!;
    expect(seatUidAt(park, { x: s.x, y: s.y, index: 4 })).toBe(LIVE_FIXED_SEAT_UID);
    expect(seatUidAt(park, { x: s.x + 5, y: s.y, index: 4 })).toBeNull();
    expect(seatUidAt(park, { x: s.x, y: s.y })).toBeNull();
    expect(onFixedSeat(park, s)).toBe(true);
    expect(onFixedSeat(park, s.stand)).toBe(false);
    expect(onFixedSeat(square, s)).toBe(false);
    expect(onFixedSeat(null, s)).toBe(false);
  });

  it('seats held by OTHER seated players (fixed uid only)', () => {
    const held = heldFixedSeats([
      { self: false, seated: true, seat: { uid: LIVE_FIXED_SEAT_UID, index: 2 } },
      { self: true, seated: true, seat: { uid: LIVE_FIXED_SEAT_UID, index: 5 } },
      { self: false, seated: false, seat: null },
      { self: false, seated: true, seat: { uid: 99, index: 1 } },
    ]);
    expect([...held]).toEqual([2]);
    expect(onlineErrorText('seat_taken')).toBe('Someone sits there already');
  });
});
