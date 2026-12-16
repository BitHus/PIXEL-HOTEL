import { expect, it } from 'vitest';
import { getFoodType, recordPairing } from '@pixel-hotel/shared';
import { batchShortage, hasFishIngredient, recipePairingHints } from './cookingPanel.ts';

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
