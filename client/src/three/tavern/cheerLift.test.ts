import { CHEER_FLOOR, CHEER_MAX, CHEER_RING, CHEER_ROARING, CHEER_WARM, cheerOf } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { cheerLift } from './cheerLift.ts';

it('keeps the normal fire for a hidden, calm or just warm house', () => {
  for (const value of [undefined, null, NaN, CHEER_FLOOR, CHEER_WARM, cheerOf([])]) expect(cheerLift(value)).toBe(0);
});

it('eases through warm service and caps the lift when the house roars', () => {
  const span = CHEER_ROARING - CHEER_WARM;
  expect(cheerLift(CHEER_WARM + span / 4)).toBeLessThan(0.25);
  expect(cheerLift(CHEER_WARM + span / 2)).toBeCloseTo(0.5);
  expect(cheerLift(CHEER_ROARING - span / 4)).toBeGreaterThan(0.75);
  for (const value of [CHEER_ROARING, CHEER_MAX, cheerOf(Array(CHEER_RING).fill(2))]) expect(cheerLift(value)).toBe(1);
});
