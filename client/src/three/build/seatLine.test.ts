import { describe, expect, it } from 'vitest';
import { comfortLine, createNewPlayer, kitchenZone, seatComfort, tavernSeats } from '@pixel-hotel/shared';
import { seatLineFor } from './seatLine.ts';

describe('seatLineFor', () => {
  const s = createNewPlayer(undefined, 0);
  const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
  const seat = tavernSeats(s.items, room.id, kitchenZone(room))[0]!;

  it('is null outside the tavern and for non-seats', () => {
    const hotel = s.rooms.find((r) => r.kind === 'hotel')!;
    expect(seatLineFor(hotel, s.items, seat.uid)).toBeNull();
    expect(seatLineFor(room, s.items, -99)).toBeNull();
  });
  it('a seat and its table give the comfort line of the seat', () => {
    const line = comfortLine(seatComfort(s.items, room.id, seat));
    expect(seatLineFor(room, s.items, seat.uid)).toBe(line);
    expect(line).toMatch(/^Plain: 0\./);
    expect(seatLineFor(room, s.items, seat.tableUid)).not.toBeNull();
  });
});
