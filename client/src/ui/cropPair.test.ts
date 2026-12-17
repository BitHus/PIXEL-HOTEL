import { expect, it } from 'vitest';
import { addSeen, noteRequestServed, regularKey, type Player } from '@pixel-hotel/shared';
import { cropPair } from './cropPair.ts';
import { recipeRequestHints } from './cookingPanel.ts';
import { stoveRecipes } from './fishSupper.ts';

const nell = 'nell_brackwater';
const met = addSeen({}, regularKey(nell), 4, 1);
const perch = noteRequestServed(noteRequestServed(met, nell, 2), nell, 3);

function compare(bag: Player['materials'], stock: Player['materials'] = {}, seen = perch) {
  const { ready, missing } = stoveRecipes(bag, 'turnip');
  const visible = [...ready, ...missing];
  return cropPair('turnip', visible, ready, recipeRequestHints(seen, visible), bag, id => stock[id] ?? 0);
}

it('leads with the regular’s dish and moves a stocked alternative ahead of a cookable one', () => {
  const bag = { turnip: 1, grilled_perch: 1 };
  expect([...compare(bag, { potato_stew: 2 })]).toEqual([
    ['grilled_perch', { bag: 1, hatch: 0 }],
    ['potato_stew', { bag: 0, hatch: 2 }],
  ]);
  expect([...compare(bag).keys()]).toEqual(['grilled_perch', 'roasted_turnip']);
  expect([...compare({ turnip: 1, potato_stew: 1 }).keys()]).toEqual(['grilled_perch', 'potato_stew']);
});

it('does not promote a stranger, completed request, unrelated dish or uncollected harvest', () => {
  const bag = { turnip: 1, pebble_perch: 1 };
  expect(compare(bag, {}, {}).size).toBe(0);
  expect(compare(bag, {}, noteRequestServed(perch, nell, 4)).size).toBe(0);
  expect(compare(bag, {}, met).size).toBe(0);
  expect(compare({ turnip: 0, grilled_perch: 1 }).size).toBe(0);
});

it('leaves All recipes alone and never exposes a hidden variant', () => {
  const bag = { turnip: 1 };
  const { ready, missing } = stoveRecipes(bag);
  const visible = [...ready, ...missing];
  expect(cropPair(undefined, visible, ready, recipeRequestHints(perch, visible), bag, () => 1).size).toBe(0);
  expect(cropPair('turnip', visible, ready, new Map([['root_pot_turnip', 'Request']]), bag, () => 1).size).toBe(0);
});
