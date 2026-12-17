import { expect, it } from 'vitest';
import { createRoom, type Cook, type FurnitureItem } from '@pixel-hotel/shared';
import { prepWork } from './prepWork.ts';

const room = createRoom(1, 'shop', 1, 1);
const stove: FurnitureItem = { uid: 1, typeId: 'stove', ownerId: 1, roomId: 1, x: 416, y: 96, facing: 'down', onItemUid: null };
const front = { ...stove, typeId: 'prep_table', uid: 2, y: 128 };
const side = { ...front, uid: 3, x: 480, y: 96 };
const second = { ...stove, uid: 4, y: 160 };
const cook: Cook = { stoveUid: 1, food: 'roasted_turnip', qty: 1, bonus: 1, readyAt: 100 };

it('shows only earned extras during cooking even when a second table moves in', () => {
  const work = (batch: Cook, now = 50) => prepWork(room, [stove, side, front], {}, [batch], now);
  expect(work(cook).get(2)?.mark).toMatchObject({ thing: 'item:2', count: '+1', icon: cook.food });
  expect(work(cook).get(3)?.mark).toBeUndefined();
  expect(work({ ...cook, bonus: 2 }).get(3)?.mark?.count).toBe('+1');
  expect(work({ ...cook, bonus: 0 }).get(2)?.mark).toBeUndefined();
  expect(work(cook, 100).get(2)?.mark).toBeUndefined();
});

it('a shared table chooses ready then idle then cooking, with stable stove priority', () => {
  const first = (batches: Cook[], now: number) => prepWork(room, [second, front, stove], {}, batches, now).get(2)?.stove.uid;
  const later = { ...cook, stoveUid: second.uid, readyAt: 200 };
  expect(first([], 0)).toBe(1);
  expect(first([cook], 50)).toBe(4);
  expect(first([cook], 100)).toBe(1);
  expect(first([cook, later], 100)).toBe(1);
  expect(first([later], 200)).toBe(4);
});

it('a diagonal, a missing stove or an untrained kitchen outside its zone cannot link', () => {
  expect(prepWork(room, [stove, { ...front, x: 480 }], {}, [], 0).size).toBe(0);
  expect(prepWork(room, [front], {}, [cook], 0).size).toBe(0);
  const hall = [{ ...stove, y: 352 }, { ...side, y: 352 }];
  expect(prepWork(room, hall, {}, [], 0).size).toBe(0);
  expect(prepWork(room, hall, { prepAnywhere: 1 }, [], 0).get(3)?.stove.uid).toBe(1);
});
