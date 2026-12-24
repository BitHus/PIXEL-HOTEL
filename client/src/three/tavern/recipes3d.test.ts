import { expect, it } from 'vitest';
import { RECIPE_CALM_MS, RECIPE_GAP_MS, RECIPE_ORDER_MS, recipeMoment, type MomentFacts } from './recipes3d.ts';

const calm: MomentFacts = { now: 1_000_000, lastAt: null, inputAt: 0, busy: false, carrying: false, orderSince: null };

it('a recipe card waits for a calm moment and leaves room between two', () => {
  expect(recipeMoment(calm)).toBe(true);
  expect(recipeMoment({ ...calm, busy: true })).toBe(false);
  expect(recipeMoment({ ...calm, carrying: true })).toBe(false);
  expect(recipeMoment({ ...calm, inputAt: calm.now - RECIPE_CALM_MS + 1 })).toBe(false);
  expect(recipeMoment({ ...calm, lastAt: calm.now - RECIPE_GAP_MS + 1 })).toBe(false);
  expect(recipeMoment({ ...calm, lastAt: calm.now - RECIPE_GAP_MS })).toBe(true);
});

it('a fresh order goes first, a guest who keeps waiting does not hold the card back for good', () => {
  expect(recipeMoment({ ...calm, orderSince: calm.now - 1000 })).toBe(false);
  expect(recipeMoment({ ...calm, orderSince: calm.now - RECIPE_ORDER_MS })).toBe(true);
});
