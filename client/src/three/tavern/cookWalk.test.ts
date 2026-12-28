import { expect, it } from 'vitest';
import type { FurnitureItem } from '@pixel-hotel/shared';
import { cookWalk } from './cookWalk.ts';

const stove = (uid: number, x: number, roomId = 1) => ({ uid, typeId: 'stove', roomId, ownerId: 1, x, y: 0, facing: 'down', onItemUid: null }) as FurnitureItem;
const items = [stove(1, 200), stove(2, 40), stove(3, 0, 2)];
const view = { roomId: 1, cooks: [], tray: [], serveQueue: [], toTap: false };
const last = { food: 'potato_stew' as const, qty: 3 };
const bag = { potato: 40, turnip: 40, carrot: 40 };

it('goes to the nearest free stove with the last count, never more', () => {
  expect(cookWalk(items, view, bag, last, 5, items[1]!)).toEqual({ stove: items[1], qty: 3 });
  expect(cookWalk(items, view, bag, last, 2, items[1]!)?.qty).toBe(2);
  const cooks = [{ stoveUid: 2, food: 'potato_stew' as const, qty: 1, readyAt: 9 }];
  expect(cookWalk(items, { ...view, cooks }, bag, last, 5, items[1]!)?.stove).toBe(items[0]);
  expect(cookWalk(items, { ...view, cooks }, bag, last, 5, items[1]!, 2)).toBeUndefined();
});

it('is no offer without crops, a free stove or free hands', () => {
  expect(cookWalk(items, view, {}, last, 5, items[1]!)).toBeUndefined();
  expect(cookWalk([items[2]!], view, bag, last, 5, items[1]!)).toBeUndefined();
  expect(cookWalk(items, { ...view, serveQueue: [4] }, bag, last, 5, items[1]!)).toBeUndefined();
  expect(cookWalk(items, { ...view, tray: [{ item: 'root_ale' }] }, bag, last, 5, items[1]!)).toBeUndefined();
});
