import { expect, it } from 'vitest';
import { addSeen, getFoodType, noteRequestServed, recordPairing, regularKey } from '@pixel-hotel/shared';
import { batchShortage, dishDescription, hasFishIngredient, recipePairingHints, recipeRequestHints, shortages, stoveIngredients } from './cookingPanel.ts';
import { stoveRecipes } from './fishSupper.ts';

it('lets the cook narrow ready pies by catch and compare their tastes before spending a potato', () => {
  const bag = { silver_dace: 1, pond_loach: 1, potato: 1 };
  expect(stoveIngredients(bag)).toEqual(['potato', 'silver_dace', 'pond_loach']);
  expect(stoveIngredients({ ...bag, potato: 0 })).toEqual([]);
  const pies = stoveRecipes(bag, 'pond_loach').ready.filter(f => f.id.startsWith('fish_pie_'));
  expect(pies.map(f => f.id)).toEqual(['fish_pie_pond_loach']);
  expect(dishDescription(pies[0]!)).toBe('Salty and fresh. Heals 14 hp.');
  expect(dishDescription(getFoodType('fish_pie_silver_dace'))).toBe('Salty and smoky. Heals 14 hp.');
});

it('shows only the current open dish for a met regular and skips drinks and completed requests', () => {
  const id = 'nell_brackwater';
  const visible = [getFoodType('minnow_skewers'), getFoodType('grilled_perch')];
  expect(recipeRequestHints({}, visible).size).toBe(0);
  const met = addSeen({}, regularKey(id), 1, 1);
  expect([...recipeRequestHints(met, visible)]).toEqual([['minnow_skewers', 'Request from Nell Brackwater']]);
  const drink = noteRequestServed(met, id, 2);
  expect(recipeRequestHints(drink, visible).size).toBe(0);
  const perch = noteRequestServed(drink, id, 3);
  expect([...recipeRequestHints(perch, visible)]).toEqual([['grilled_perch', 'Request from Nell Brackwater']]);
  expect(recipeRequestHints(noteRequestServed(perch, id, 4), visible).size).toBe(0);
});

it('keeps requests on visible cards only, including a fixed recipe with a missing turnip', () => {
  const id = 'nell_brackwater';
  const met = addSeen({}, regularKey(id), 4, 1);
  const seen = noteRequestServed(noteRequestServed(met, id, 2), id, 3);
  const { missing } = stoveRecipes({ pebble_perch: 1 });
  expect(recipeRequestHints(seen, missing).has('grilled_perch')).toBe(true);
  const bag = { pebble_perch: 1, turnip: 1, potato: 1 };
  expect(recipeRequestHints(seen, stoveRecipes(bag, 'turnip').ready).has('grilled_perch')).toBe(true);
  const potato = stoveRecipes(bag, 'potato');
  expect(recipeRequestHints(seen, [...potato.ready, ...potato.missing]).size).toBe(0);
});

it('combines multiple regulars on a single short recipe line', () => {
  const seen = addSeen(addSeen({}, regularKey('maudie_fenn'), 1, 1), regularKey('linnet_ash'), 1, 2);
  expect([...recipeRequestHints(seen, [getFoodType('carrot_soup')])]).toEqual([['carrot_soup', 'Request from Maudie Fenn +1']]);
});

it('finds a held lake fish anywhere in the recipe, even when the batch needs more', () => {
  expect(hasFishIngredient([{ id: 'potato', have: 1, need: 1 }, { id: 'mudfin', have: 1, need: 1 }])).toBe(true);
  expect(hasFishIngredient([{ id: 'reed_minnow', have: 1, need: 2 }])).toBe(true);
  expect(hasFishIngredient([{ id: 'pebble_perch', have: 1, need: 1 }, { id: 'turnip', have: 0, need: 1 }])).toBe(true);
});

it('ignores crops, missing fish, flotsam and fish outside the base catch pool', () => {
  expect(hasFishIngredient([])).toBe(false);
  expect(hasFishIngredient([{ id: 'turnip', have: 2, need: 1 }])).toBe(false);
  expect(hasFishIngredient([{ id: 'pebble_perch', have: 0, need: 1 }, { id: 'turnip', have: 1, need: 1 }])).toBe(false);
  expect(hasFishIngredient([{ id: 'cork_float', have: 1, need: 1 }])).toBe(false);
  expect(hasFishIngredient([{ id: 'dune_goby', have: 2, need: 2 }])).toBe(false);
});

it('shows Grilled perch only after its pairing is discovered, once even after repeat servings', () => {
  const pair = { drink: 'root_ale', dish: 'grilled_perch' };
  const caught = { pebble_perch: { count: 1, firstSeenAt: 1 }, grilled_perch: { count: 1, firstSeenAt: 2 } };
  expect(recipePairingHints(caught).size).toBe(0);
  const seen = recordPairing(recordPairing(caught, pair, 3), pair, 4);
  expect([...recipePairingHints(seen)]).toEqual([['grilled_perch', 'Pairs with Root ale']]);
});

it('keeps undiscovered alternatives hidden and combines known drinks on one line', () => {
  const dish = 'pumpkin_pie';
  const first = recordPairing({}, { dish, drink: 'pumpkin_stout' }, 1);
  expect(recipePairingHints(first).get(dish)).toBe('Pairs with Pumpkin stout');
  const both = recordPairing(first, { dish, drink: 'carrot_cider' }, 2);
  expect(recipePairingHints(both).get(dish)).toBe('Pairs with Carrot cider or Pumpkin stout');
});

it('shows the gap for the requested stove batch even if a smaller batch is ready', () => {
  const dish = getFoodType('roasted_turnip');
  expect(batchShortage(dish, { turnip: 2 }, 4)).toBe('For 4 portions, add 2 x Turnip');
  expect(batchShortage(dish, { turnip: 4 }, 4)).toBe('');
  expect(batchShortage(getFoodType('potato_stew'), { turnip: 1, potato: 1 }, 1)).toBe('Need 1 more potato');
});

it('names every missing ingredient with its source and shares one line per place', () => {
  const where = (id: string) => (id === 'pebble_perch' ? 'Fish in the park pond.' : 'Buy seeds.');
  const inputs = [{ id: 'turnip', have: 1, need: 2 }, { id: 'pebble_perch', have: 0, need: 1 }, { id: 'potato', have: 0, need: 2 }, { id: 'carrot', have: 3, need: 1 }] as const;
  expect(shortages(inputs, where)).toEqual([
    { need: 'Need 1 \u00d7 turnip, 2 \u00d7 potato', from: 'Buy seeds.' },
    { need: 'Need 1 \u00d7 pebble perch', from: 'Fish in the park pond.' },
  ]);
  expect(shortages([{ id: 'turnip', have: 2, need: 2 }], where)).toEqual([]);
});
