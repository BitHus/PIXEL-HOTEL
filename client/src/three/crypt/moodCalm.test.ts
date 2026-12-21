import { describe, expect, it } from 'vitest';
import { calmTint, MOOD_FLOOR_KEEP, MOOD_WALL_KEEP } from './moodCalm.ts';

describe('calmTint', () => {
  it('keeps a plain tint plain and pulls a strong one toward neutral', () => {
    expect(calmTint([1, 1, 1], 0.4)).toEqual([1, 1, 1]);
    const f = calmTint([0.96, 1.06, 1.24], MOOD_WALL_KEEP);
    expect(f[2]).toBeCloseTo(1.096, 3);
    expect(f[2]).toBeLessThan(1.24);
    expect(MOOD_WALL_KEEP).toBeLessThan(MOOD_FLOOR_KEEP);
  });
});
