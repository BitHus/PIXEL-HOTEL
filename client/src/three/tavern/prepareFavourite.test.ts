import { createNewPlayer, type FurnitureItem } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { favouriteStop } from './prepareFavourite.ts';

const { tavern, items } = createNewPlayer();
const roomId = tavern.roomId;
const room = items.filter(item => item.roomId === roomId);
const barrel = room.find(i => i.typeId === 'brewing_barrel')!;
const stove = room.find(i => i.typeId === 'stove')!;
const view = { roomId, brews: [], cooks: [] };
const station = (id: FurnitureItem['typeId']) => room.filter(i => i.typeId === id);

it('uses bag stock before proposing another batch and avoids sending the player to a missing stand', () => {
  const bag = { root_ale: 7 };
  expect(favouriteStop('root_ale', room, view, bag, 10, barrel)?.kind).toBe('taps');
  expect(favouriteStop('root_ale', [barrel], view, bag, 10, barrel)).toBeNull();
  expect(bag.root_ale).toBe(7);
});

it('offers the right recipe or existing batch and never takes another regular’s dish', () => {
  const cooks = [{ stoveUid: stove.uid, food: 'grilled_perch' as const, qty: 1, readyAt: 20 }];
  const working = { ...view, cooks };
  expect(favouriteStop('grilled_perch', room, working, {}, 10, stove)?.label).toBe('Check stove');
  expect(favouriteStop('grilled_perch', room, working, {}, 30, stove)?.label).toBe('Collect');
  expect(favouriteStop('roasted_turnip', [stove], working, {}, 30, stove)).toBeNull();
  expect(favouriteStop('root_ale', station('brewing_barrel'), view, {}, 10, barrel)?.label).toBe('Recipe');
  expect(cooks).toHaveLength(1);
});
