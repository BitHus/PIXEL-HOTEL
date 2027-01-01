// BUILD MODE AND ROOMS (1 Jan): it stayed on through a door or the Rooms list, so taps did not walk in the next room.
import { describe, expect, it } from 'vitest';
import type { FurnitureItem, Room } from '@pixel-hotel/shared';
import { endsWithRoom, sayHowToChange } from './build3d.ts';

const room = (id: number, kind: Room['kind']) => ({ id, kind }) as Room;
const chair = { uid: 1, roomId: 1 } as FurnitureItem;

describe('build mode belongs to one room', () => {
  it('ends in another room and stays when the same room is drawn again', () => {
    expect(endsWithRoom(1, 2)).toBe(true);
    expect(endsWithRoom(1, 1)).toBe(false);
  });
  it('says how to change a piece only in your own room with pieces, never while a piece is in hand', () => {
    expect(sayHowToChange(room(1, 'hotel'), [chair], false)).toBe(true);
    expect(sayHowToChange(room(1, 'hotel'), [], false)).toBe(false);
    expect(sayHowToChange(room(1, 'hotel'), [chair], true)).toBe(false);
    expect(sayHowToChange(room(1, 'shop'), [chair], false)).toBe(false);
    expect(sayHowToChange(room(-3, 'hotel'), [{ ...chair, roomId: -3 }], false)).toBe(false);
  });
});
