import { expect, it } from 'vitest';
import { cookYield, createNewPlayer, DEFAULT_NEW_PLAYER, getFoodType, startBrew, startCook } from '@pixel-hotel/shared';
import { splitHarvest } from './splitHarvest.ts';

const soup = getFoodType('carrot_soup');
const bag = { carrot: 7, potato: 3 };

it('splits a harvest into soup and one cider without counting prep portions as crop costs', () => {
  const split = splitHarvest(soup, bag, 'carrot', 4, false)!;
  expect(split).toEqual({ qty: 2, drink: 'carrot_cider' });
  expect(cookYield({ qty: split.qty, bonus: 1 })).toBe(3);
  // A new player knows neither page yet: this test is about the crops, so the player has learned both.
  const start = createNewPlayer({ ...DEFAULT_NEW_PLAYER, materials: bag });
  const fresh = { ...start, player: { ...start.player, recipes: [...(start.player.recipes ?? []), 'carrot_soup', 'carrot_cider'] } };
  const stove = fresh.items.find(i => i.typeId === 'stove')!;
  const barrel = fresh.items.find(i => i.typeId === 'brewing_barrel')!;
  const cooking = startCook(fresh, stove.uid, soup.id, split.qty, 1000)!;
  expect(cooking.player.materials.carrot).toBe(3);
  const brewing = startBrew(cooking, barrel.uid, 'carrot_cider', 2000)!;
  expect(brewing.tavern.brews).toHaveLength(1);
  expect(brewing.tavern.cooks[0]?.qty).toBe(2);
  expect(bag).toEqual({ carrot: 7, potato: 3 });
});

it('checks every shared crop and declines splits that leave nothing to cook', () => {
  const stew = getFoodType('potato_stew');
  expect(splitHarvest(stew, { turnip: 6, potato: 4 }, 'turnip', 4, false)).toEqual({ qty: 1, drink: 'root_ale' });
  expect(splitHarvest(stew, { turnip: 6, potato: 2 }, 'turnip', 4, false)).toBeNull();
  expect(splitHarvest(soup, bag, 'turnip', 4, false)).toBeNull();
  expect(splitHarvest(soup, bag, 'carrot', 1, false)?.qty).toBe(1);
});

it('favours a seasonal barrel only when open and affordable', () => {
  const stock = { ...bag, pine_bough: 1 };
  expect(splitHarvest(soup, stock, 'carrot', 4, false)?.drink).toBe('carrot_cider');
  expect(splitHarvest(soup, stock, 'carrot', 4, true)?.drink).toBe('pinewarm_cider');
  expect(splitHarvest(soup, bag, 'carrot', 4, true)?.drink).toBe('carrot_cider');
});
