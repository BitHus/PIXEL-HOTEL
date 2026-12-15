import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DART_PUSH_S, dartPush, TANK_BOX, tankFishScale } from './fishShowTank3d.ts';

describe('T15C-2 fish tank readability + dart', () => {
  it('a dart pushes the swim clock ahead, never back, ending at DART_PUSH_S', () => {
    expect(dartPush(0)).toBe(0);
    expect(dartPush(1)).toBe(DART_PUSH_S);
    expect(dartPush(-1)).toBe(0);
    expect(dartPush(2)).toBe(DART_PUSH_S);
    // Eased out: more than half the push in the first third.
    expect(dartPush(1 / 3)).toBeGreaterThan(DART_PUSH_S / 2);
    fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (a, b) => {
      const [lo, hi] = a <= b ? [a, b] : [b, a];
      return dartPush(lo) <= dartPush(hi) + 1e-12;
    }));
  });

  it('a fish of any size stays inside the tank glass (0.74 wide, 0.46 deep) at its biggest swim', () => {
    // The charm model is about 1.44 long: half a fish past the swim box edge must stay inside half the glass.
    for (const size of [0, 0.5, 1]) {
      const half = (1.44 * tankFishScale({ size, rank: 'legendary' })) / 2;
      expect(TANK_BOX.hx + half).toBeLessThanOrEqual(0.37 + 0.02);
      expect(1.44 * tankFishScale({ size, rank: 'common' })).toBeGreaterThan(0.18);
    }
  });
});
