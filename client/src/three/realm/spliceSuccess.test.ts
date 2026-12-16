import { pairKey } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { spliceSuccess } from './spliceSuccess.ts';

const plant = { seed: 'pumpkin_seed', with: 'lantern_block_seed' } as const;
const discovered = [pairKey(plant.seed, plant.with)];
const hidden = 'Seeds mixed. Punch when ripe to discover the result.';

it('names the known seed in either planting order', () => {
  const text = 'Growing Gilded chair seed. Punch when ripe.';
  expect(spliceSuccess(plant, discovered)).toBe(text);
  expect(spliceSuccess({ seed: plant.with, with: plant.seed }, discovered)).toBe(text);
});

it('hides the result even when a different pair that makes it was discovered', () => {
  expect(spliceSuccess(plant, [])).toBe(hidden);
  expect(spliceSuccess(plant, [pairKey('baggy_seed', 'glass_seed')])).toBe(hidden);
});

it('falls back safely when the refreshed cell is absent or has only one seed', () => {
  expect(spliceSuccess(undefined, discovered)).toBe(hidden);
  expect(spliceSuccess({ seed: plant.seed }, discovered)).toBe(hidden);
});
