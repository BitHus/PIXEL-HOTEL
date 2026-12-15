import { expect, it } from 'vitest';
import { pairKey } from '@pixel-hotel/shared';
import { furnitureMix } from './furnitureMix.ts';

const first = pairKey('pumpkin_seed', 'lantern_block_seed');
const other = pairKey('baggy_seed', 'glass_seed');

it('never gives away parent seeds for an unrecorded mix or a different result', () => {
  expect(furnitureMix('gilded_chair', ['invalid'], { pumpkin_seed: 1, lantern_block_seed: 1 })).toBeNull();
  expect(furnitureMix('table', [first], { pumpkin_seed: 1 })).toBeNull();
  expect(furnitureMix('gilded_chair', [first], { baggy_seed: 1, glass_seed: 1 })).not.toMatch(/glass|baggy/i);
});

it('uses the best known pair and prefers an existing result seed', () => {
  expect(furnitureMix('gilded_chair', [other, first], { pumpkin_seed: 1 })).toMatch(/Need Lantern seed/i);
  expect(furnitureMix('gilded_chair', [other, first], { glass_seed: 1, pumpkin_seed: 1, lantern_block_seed: 1 })).toMatch(/^Ready to mix/);
  expect(furnitureMix('gilded_chair', [first], { gilded_chair_seed: 1 })).toBe('Plant: Gilded chair seed');
});
