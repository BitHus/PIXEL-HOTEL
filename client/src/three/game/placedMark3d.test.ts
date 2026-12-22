import { expect, it } from 'vitest';
import type { FurnitureItem, Room } from '@pixel-hotel/shared';
import { BLOCK_H, cellTop } from '../blocks/blockLayout.ts';
import { blockBoxes, markedItems } from './placedMark3d.ts';

const item = (uid: number, typeId: string, ids?: (string | null)[]): FurnitureItem =>
  ({ uid, typeId, ownerId: 1, roomId: 1, x: 0, y: 0, facing: 'down', onItemUid: null, ...(ids ? { shown: { ids } } : {}) });

it('marks the pieces themselves and the shelf that holds the thing, never the bag', () => {
  const items = [item(1, 'bar_stool'), { ...item(2, 'bar_stool'), roomId: null }, item(3, 'curio_shelf', ['pearl', null, null]), item(4, 'best_catch_plaque', ['carp'])];
  expect(markedItems('bar_stool', items).map((i) => i.uid)).toEqual([1]);
  expect(markedItems('pearl', items).map((i) => i.uid)).toEqual([3]);
  expect(markedItems('carp', items)).toEqual([]);
});

it('puts the box on the right block of a stack', () => {
  const cell = (id: string) => ({ id, hits: 0, lastHitAt: 0 });
  const room = { id: 1, kind: 'hotel', w: 320, h: 320, blocks: { '2,3': [cell('stone'), cell('dirt')] }, plants: {} } as unknown as Room;
  const top = cellTop(room, 2, 3);
  expect(blockBoxes('dirt', room)[0]!.max.y).toBeCloseTo(top);
  const low = blockBoxes('stone', room);
  expect(low).toHaveLength(1);
  expect(low[0]!.max.y).toBeCloseTo(top - BLOCK_H);
  expect([low[0]!.min.x, low[0]!.max.z]).toEqual([expect.closeTo(2.02), expect.closeTo(3.98)]);
});
