// FH-S: the hotel shape is picked later, only while the suite is empty at level 1.
import { describe, expect, it } from 'vitest';
import { canReshapeHotel, reshapeHotel } from './hotelShape.ts';
import { createNewPlayer } from './newPlayer.ts';
import { shapesFor } from './room.ts';
import type { GameState } from './gameState.ts';

const game = (): GameState => createNewPlayer(undefined, 0);
const hotel = (s: GameState) => s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
const other = (s: GameState) => shapesFor('hotel').find((x) => x.id !== hotel(s).shape)!.id;

describe('reshapeHotel (FH-S, shape question out of the start flow)', () => {
  it('a new game can pick every other hotel shape; size follows, the rest of the room stays', () => {
    const s = game();
    expect(canReshapeHotel(s, hotel(s).id)).toBe(true);
    for (const shape of shapesFor('hotel')) {
      const next = reshapeHotel(s, hotel(s).id, shape.id);
      if (shape.id === hotel(s).shape) {
        expect(next).toBeNull();
        continue;
      }
      const r = hotel(next!);
      expect(r.shape).toBe(shape.id);
      expect(r.level).toBe(1);
      expect(r.floorStyle).toBe(hotel(s).floorStyle);
      expect(r.id).toBe(hotel(s).id);
      for (const o of next!.rooms.filter((x) => x.id !== r.id)) expect(o).toBe(s.rooms.find((x) => x.id === o.id));
      expect(next!.player).toBe(s.player);
      expect(next!.items).toBe(s.items);
    }
  });
  it('refuses an unknown shape, a non-hotel room, and a room that is not empty or not level 1', () => {
    const s = game();
    const id = hotel(s).id;
    expect(reshapeHotel(s, id, 'nope')).toBeNull();
    expect(reshapeHotel(s, s.player.shopRoomId, other(s))).toBeNull();
    const withBlock: GameState = { ...s, rooms: s.rooms.map((r) => (r.id === id ? { ...r, blocks: { '3,3': ['dirt'] } } : r)) } as GameState;
    expect(reshapeHotel(withBlock, id, other(s))).toBeNull();
    const withItem: GameState = { ...s, items: [...s.items, { ...s.items[0]!, uid: 9999, roomId: id }] };
    expect(canReshapeHotel(withItem, id)).toBe(false);
    const level2: GameState = { ...s, rooms: s.rooms.map((r) => (r.id === id ? { ...r, level: 2 as const } : r)) };
    expect(canReshapeHotel(level2, id)).toBe(false);
  });
  it('only clears the painted floor after confirmation for that exact pattern', () => {
    const s = game();
    const id = hotel(s).id;
    const floorCells = { '1,1': 'red_carpet', '1,2': 'stone_tiles' };
    const painted = { ...s, rooms: s.rooms.map((r) => (r.id === id ? { ...r, floorCells } : r)) };
    expect(reshapeHotel(painted, id, other(s))).toBeNull();
    expect(reshapeHotel(painted, id, other(s), { '1,1': 'red_carpet' })).toBeNull();
    expect(reshapeHotel(painted, id, other(s), { ...floorCells, '1,2': 'red_carpet' })).toBeNull();
    const r = hotel(reshapeHotel(painted, id, other(s), { ...floorCells })!);
    expect('floorCells' in r).toBe(false);
    expect(hotel(painted).floorCells).toEqual({ '1,1': 'red_carpet', '1,2': 'stone_tiles' });
  });
});
