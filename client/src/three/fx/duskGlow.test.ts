import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DUSK_GLOW_DAY, duskGlow } from './duskGlow.ts';

describe('D27 glowing blocks switch on at dusk (I2)', () => {
  it('low by day, full at night, eased at dusk and dawn, full without a clock', () => {
    expect(duskGlow(12)).toBeCloseTo(DUSK_GLOW_DAY);
    expect(duskGlow(23)).toBe(1);
    expect(duskGlow(3)).toBe(1);
    expect(duskGlow(18.5)).toBeGreaterThan(DUSK_GLOW_DAY);
    expect(duskGlow(18.5)).toBeLessThan(1);
    expect(duskGlow(6.5)).toBeLessThan(1);
    expect(duskGlow(null)).toBe(1);
    fc.assert(fc.property(fc.double({ min: -48, max: 48, noNaN: true }), (h) => duskGlow(h) >= DUSK_GLOW_DAY - 1e-9 && duskGlow(h) <= 1));
    // No jump anywhere round the clock (steps of a minute).
    for (let m = 0; m < 24 * 60; m++) expect(Math.abs(duskGlow((m + 1) / 60) - duskGlow(m / 60))).toBeLessThan(0.05);
  });
});
