import { expect, it } from 'vitest';
import { cookMs, getFoodType, type FurnitureItem } from '@pixel-hotel/shared';
import { busyBarrel, busyStove, NEARLY_DONE_MS } from './busyVisit.ts';

const at = (uid: number, typeId: string, x: number, roomId = 1): FurnitureItem =>
  ({ uid, typeId, roomId, ownerId: 1, x, y: 0, facing: 'down', onItemUid: null }) as FurnitureItem;
const vats = [at(1, 'brewing_barrel', 0), at(2, 'brewing_barrel', 300), at(3, 'brewing_barrel', 100), at(4, 'brewing_barrel', 10, 2)];
const brew = (barrelUid: number, readyAt: number) => ({ barrelUid, drink: 'root_ale' as const, readyAt });
const me = { x: 0, y: 0 };

it('says what is in a working barrel and points at the nearest free one in this room', () => {
  const view = { roomId: 1, brews: [brew(1, 60_000)] };
  expect(busyBarrel(1, vats, view, 0, me)).toEqual({ item: 'root_ale', leftMs: 60_000, free: vats[2] });
  expect(busyBarrel(1, vats, { ...view, brews: [brew(1, 60_000), brew(3, 1)] }, 0, me)?.free).toBe(vats[1]);
  expect(busyBarrel(1, vats, { ...view, brews: [brew(1, 60_000), brew(2, 1), brew(3, 1)] }, 0, me)?.free).toBeNull();
});

it('walks to a barrel that is empty, ready, or ready by the time you are there', () => {
  const view = { roomId: 1, brews: [brew(1, 60_000)] };
  expect(busyBarrel(2, vats, view, 0, me)).toBeNull();
  expect(busyBarrel(1, vats, view, 60_000, me)).toBeNull();
  expect(busyBarrel(1, vats, view, 60_000 - NEARLY_DONE_MS, me)).toBeNull();
  expect(busyBarrel(1, vats, view, 60_000 - NEARLY_DONE_MS - 1, me)).not.toBeNull();
});

it('still walks to a pan that can be stirred, and answers at once after that', () => {
  const range = [at(5, 'stove', 0), at(6, 'stove', 50)];
  const ms = cookMs(getFoodType('potato_stew'));
  const cook = { stoveUid: 5, food: 'potato_stew' as const, qty: 2, readyAt: ms };
  expect(busyStove(5, range, { roomId: 1, cooks: [cook] }, 0, me)).toBeNull();
  expect(busyStove(5, range, { roomId: 1, cooks: [{ ...cook, stirred: true }] }, 0, me)).toEqual({ item: 'potato_stew', leftMs: ms, free: range[1] });
  expect(busyStove(5, range, { roomId: 1, cooks: [cook] }, ms * 0.85, me)?.item).toBe('potato_stew');
  expect(busyStove(6, range, { roomId: 1, cooks: [cook] }, 0, me)).toBeNull();
});
