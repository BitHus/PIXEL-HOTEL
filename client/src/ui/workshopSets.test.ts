import { ITEM_SETS, recipesAt } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { ingredientLabel, workshopSets } from './workshopSets.ts';

it('leads with all 60 pieces in nine sets, each preview matching its order', () => {
  const first = workshopSets.slice(0, 9);
  expect(first.map(({ set }) => set.id)).toEqual(['smithy', 'sea', 'lord', 'lamps', 'wizard', 'ruin', 'alchemy', 'armoury', 'lodge']);
  first.forEach(({ set, recipes }, i) => {
    expect(set.pieces).toHaveLength(i < 6 ? 6 : 8);
    expect(recipes.map(r => r.makes)).toEqual(set.pieces);
    expect(recipes.at(-1)?.needsSet).toBe(set.pieces.length - 1);
  });
});

it('keeps every previous set and order exactly once, including bakery extras', () => {
  expect(workshopSets.map(x => x.set.id).sort()).toEqual(ITEM_SETS.map(s => s.id).sort());
  expect(workshopSets.flatMap(x => x.recipes.map(r => r.id)).sort()).toEqual(recipesAt('order').map(r => r.id).sort());
});

it('shows only the shortfall for a missing ingredient', () => {
  expect(ingredientLabel('Coal', 3, 8)).toBe('Need 5 more Coal');
  expect(ingredientLabel('Coal', 8, 8)).toBe('Coal 8/8');
  expect(ingredientLabel('Coal', 9, 8)).toBe('Coal 9/8');
});
