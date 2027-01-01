import { describe, expect, it } from 'vitest';
import { FISH_STREAK_N } from '@pixel-hotel/shared';
import { castWord, endWord, FISH_WORDS, SPOT_RING_MAX, SPOT_RING_MIN, SPOT_RINGS, spotBubble, spotRing } from './fishSpotLook.ts';

describe('F1 + F2 look', () => {
  it('rings grow from small to the spot edge and fade as they grow, spread over the cycle', () => {
    for (let ms = 0; ms < 10_000; ms += 37) {
      for (let i = 0; i < SPOT_RINGS; i++) {
        const r = spotRing(i, ms, false);
        expect(r.scale).toBeGreaterThanOrEqual(SPOT_RING_MIN);
        expect(r.scale).toBeLessThanOrEqual(SPOT_RING_MAX);
        expect(r.alpha).toBeGreaterThanOrEqual(0);
        expect(r.alpha).toBeLessThanOrEqual(1);
      }
    }
    const a = spotRing(0, 0, false).scale;
    const b = spotRing(1, 0, false).scale;
    expect(a).not.toBeCloseTo(b, 2);
  });

  it('reduced motion: one still ring', () => {
    expect(spotRing(0, 0, true).scale).toBe(1);
    expect(spotRing(0, 0, true)).toEqual(spotRing(0, 5000, true));
    expect(spotRing(1, 0, true).alpha).toBe(0);
  });

  it('bubbles cycle 0..1', () => {
    for (let ms = 0; ms < 5000; ms += 91) for (let i = 0; i < 4; i++) {
      const k = spotBubble(i, ms);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThan(1);
    }
  });

  it('short words: quick beats hot, the streak word only when the streak fills', () => {
    expect(castWord({})).toBeNull();
    expect(castWord({ hot: true })).toBe('hot');
    expect(castWord({ hot: true, quick: true })).toBe('quick');
    expect(endWord(undefined, FISH_STREAK_N)).toBeNull();
    expect(endWord(FISH_STREAK_N - 1, FISH_STREAK_N)).toBeNull();
    expect(endWord(FISH_STREAK_N, FISH_STREAK_N)).toBe('streak');
    for (const w of Object.values(FISH_WORDS)) expect(w.text.length).toBeLessThanOrEqual(10);
  });
});
