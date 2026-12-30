import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { fishDrawLength } from '@pixel-hotel/shared';
import { AQUARIUMS } from '../models/aquariums.ts';
import { DART_PUSH_S, dartPush } from './fishShowTank3d.ts';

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

  it('the smallest fish in the smallest scale still reads (that it stays behind the glass: models/aquariums.test.ts)', () => {
    for (const { long } of Object.values(AQUARIUMS)) expect(fishDrawLength('reed_minnow', 5, long)).toBeGreaterThan(0.13);
  });
});
