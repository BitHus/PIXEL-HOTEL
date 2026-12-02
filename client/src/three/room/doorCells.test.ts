import { describe, expect, it } from 'vitest';
import { innDoorSpots, type Room } from '@pixel-hotel/shared';
import { innDoorCells } from './doorCells.ts';

const room = (kind: Room['kind'], shape: string, level: number): Pick<Room, 'kind' | 'shape' | 'level'> & { annexAbove: boolean } =>
  ({ kind, shape, level, annexAbove: true }) as never;

describe('innDoorCells (door glitch: plain wall behind every Inn door)', () => {
  const rooms = [room('shop', 'square_shop', 1), room('shop', 'square_shop', 3), room('hotel', 'square', 1), room('hotel', 'long', 2), room('farm', 'square', 1)];
  it('covers every cell of every door in the data, on its spot row', () => {
    for (const r of rooms) {
      const cells = innDoorCells(r);
      for (const d of innDoorSpots(r)) for (let i = 0; i < d.w; i++) expect(cells.has(`${d.col + i},${d.row}`)).toBe(true);
      expect(cells.size).toBe(innDoorSpots(r).reduce((n, d) => n + d.w, 0));
    }
  });
  it('the tavern has its three doors (6 cells)', () => {
    expect(innDoorCells(room('shop', 'square_shop', 1)).size).toBe(6);
  });
});
