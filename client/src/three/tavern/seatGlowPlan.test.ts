import { describe, expect, it } from 'vitest';
import { createNewPlayer, tavernSeats, kitchenZone, type FurnitureItem, type GameState } from '@pixel-hotel/shared';
import { addsComfort, glowSeats } from './seatGlowPlan.ts';

function start(): GameState {
  return createNewPlayer(undefined, 0);
}
const ghostAt = (s: GameState, typeId: string, x: number, y: number): FurnitureItem => ({ uid: -1, typeId, ownerId: 1, roomId: s.tavern.roomId, x, y, facing: 'down', onItemUid: null });

describe('seat glow plan', () => {
  it('working pieces and nothing placing make no glow', () => {
    const s = start();
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    expect(addsComfort('bar')).toBe(false);
    expect(addsComfort('ember_lamp')).toBe(true);
    expect(glowSeats(room, s.items, null, null)).toEqual([]);
    expect(glowSeats(room, s.items, ghostAt(s, 'stove', 100, 100), null)).toEqual([]);
  });
  it('a lamp next to a seat lights that seat, a lamp far away lights none', () => {
    const s = start();
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    const seat = tavernSeats(s.items, room.id, kitchenZone(room))[0]!;
    const near = glowSeats(room, s.items, ghostAt(s, 'ember_lamp', seat.x + 32, seat.y), null);
    expect(near.some((g) => g.uid === seat.uid && g.index === seat.index)).toBe(true);
    expect(near.every((g) => g.after > g.before)).toBe(true);
    expect(glowSeats(room, s.items, ghostAt(s, 'ember_lamp', -4000, -4000), null)).toEqual([]);
  });
});
