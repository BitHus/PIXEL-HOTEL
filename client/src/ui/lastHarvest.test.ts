import { expect, it } from 'vitest';
import { brewCards, getFoodType, pairKey, type FurnitureItem, type TavernView } from '@pixel-hotel/shared';
import { brewWalk } from '../three/tavern/brewWalk.ts';
import { brewGarden } from './brewGarden.ts';
import { stoveRecipes } from './fishSupper.ts';
import { lastHarvest } from './lastHarvest.ts';
import { splitHarvest } from './splitHarvest.ts';

const bag = Object.freeze({ butter_squash: 1, barley: 2, cabbage: 1 });
const crop = 'butter_squash';
const bake = getFoodType('squash_bake');
const barrel: FurnitureItem = { uid: 3, typeId: 'brewing_barrel', roomId: 1, ownerId: 1, x: 100, y: 120, facing: 'down', onItemUid: null };
const view: Pick<TavernView, 'roomId' | 'brews' | 'tray' | 'serveQueue' | 'toTap'> = {
  roomId: 1, brews: [], tray: [], serveQueue: [],
};

it('offers the porter before the last squash becomes a bake', () => {
  expect(stoveRecipes(bag, crop).ready.map(f => f.id)).toContain(bake.id);
  expect(splitHarvest(bake, bag, crop, 1, false)).toBeNull();
  const drink = lastHarvest(crop, bag);
  expect(drink).toBe('harvest_porter');
  const recipe = brewCards(bag).find(c => c.id === drink)!;
  expect(recipe).toMatchObject({ can: true, mugs: 7 });
  const garden = brewGarden(recipe, bag, [pairKey('pumpkin_seed', 'cabbage_seed')]);
  expect(garden.crops[0]?.parents?.map(p => p.id).sort()).toEqual(['cabbage_seed', 'pumpkin_seed']);
  expect(brewGarden(recipe, bag, []).crops[0]?.parents).toEqual([]);
  expect(lastHarvest(crop, { butter_squash: 1, barley: 2 })).toBe(drink);
});

it('offers Frost cider before the pudding uses both berries, only when the carrot is there', () => {
  const berries = { berry: 2, carrot: 1 };
  expect(stoveRecipes(berries, 'berry').ready.map(f => f.id)).toContain('berry_pudding');
  expect(lastHarvest('berry', berries)).toBe('frost_cider');
  expect(lastHarvest('berry', { berry: 2 })).toBeUndefined();
  expect(lastHarvest('berry', { berry: 4, carrot: 1 })).toBeUndefined();
});

it('offers the same choice for plain crops when the barrel needs the entire stock', () => {
  expect(lastHarvest('carrot', { carrot: 3 })).toBe('carrot_cider');
  expect(lastHarvest('carrot', { carrot: 4 })).toBeUndefined();
  expect(lastHarvest('pumpkin', { pumpkin: 1, potato: 2 })).toBe('pumpkin_stout');
});

it('leaves starter ale and a possible split alone and requires every ingredient', () => {
  const extra = { ...bag, butter_squash: 2 };
  expect(splitHarvest(bake, extra, crop, 1, false)?.drink).toBe('harvest_porter');
  expect(lastHarvest(crop, extra)).toBeUndefined();
  expect(lastHarvest(crop, { ...bag, barley: 1 })).toBeUndefined();
  expect(lastHarvest(crop, { barley: 2 })).toBeUndefined();
  expect(lastHarvest('turnip', { turnip: 2, potato: 1 })).toBeUndefined();
});

it('rechecks the selected barrel, stock and service at arrival', () => {
  const drink = lastHarvest(crop, bag)!;
  const walk = (change: Partial<typeof view> = {}, barley = 2) =>
    brewWalk([barrel], { ...view, ...change }, { ...bag, barley }, drink, false, barrel, barrel.uid);
  expect(walk()).toBe(barrel);
  expect(walk({}, 1)).toBeUndefined();
  expect(walk({ roomId: 2 })).toBeUndefined();
  expect(walk({ serveQueue: [-1] })).toBeUndefined();
  expect(walk({ brews: [{ barrelUid: barrel.uid, drink, readyAt: 0 }] })).toBeUndefined();
});
