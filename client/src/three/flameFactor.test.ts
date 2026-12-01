import { describe, expect, it } from 'vitest';
import { flameFactor } from './kit.ts';

describe('flameFactor (VS 15 candle rhythm)', () => {
  it('stays in a calm range and is steady when reduced motion is on', () => {
    for (let t = 0; t < 300; t += 0.37) for (const p of [0, 1.7, 3.4, 8.5]) {
      const k = flameFactor(p, t);
      expect(k).toBeGreaterThan(0.65);
      expect(k).toBeLessThan(1.0);
      expect(flameFactor(p, t, true)).toBe(0.9);
    }
  });
  it('differs between flames at the same time', () => {
    expect(flameFactor(0, 5)).not.toBeCloseTo(flameFactor(1.7, 5), 3);
  });
});
