import { describe, expect, it } from 'vitest';
import { GUEST_GROW_IN_S, growInScale } from './guests3d.ts';

describe('GUEST RAMP C: a guest walking up grows in', () => {
  it('starts almost at nothing, eases up and is full size after GUEST_GROW_IN_S', () => {
    expect(growInScale(0)).toBeGreaterThan(0);
    expect(growInScale(0)).toBeLessThan(0.01);
    expect(growInScale(GUEST_GROW_IN_S / 2)).toBeCloseTo(0.5);
    expect(growInScale(GUEST_GROW_IN_S)).toBe(1);
    expect(growInScale(10)).toBe(1);
    let last = 0;
    for (let t = 0; t <= GUEST_GROW_IN_S; t += 0.05) {
      expect(growInScale(t)).toBeGreaterThanOrEqual(last);
      last = growInScale(t);
    }
  });
});
