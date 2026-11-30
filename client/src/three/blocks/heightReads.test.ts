import { describe, expect, it } from 'vitest';
import { belowHaze, HAZE, levelTone, LEVEL_TONE, roomTone, TONE_JITTER, toneJitter } from './heightReads.ts';

describe('block height reads', () => {
  it('levels go lighter upward, clamped', () => {
    expect(levelTone(LEVEL_TONE.ref)).toBe(1);
    expect(levelTone(LEVEL_TONE.ref + 3)).toBeGreaterThan(levelTone(LEVEL_TONE.ref));
    expect(levelTone(0)).toBe(LEVEL_TONE.min);
    expect(levelTone(99)).toBe(LEVEL_TONE.max);
  });
  it('jitter is stable and small', () => {
    expect(toneJitter(3, 4, 5)).toBe(toneJitter(3, 4, 5));
    for (let i = 0; i < 200; i++) expect(Math.abs(toneJitter(i, i * 3, i * 7) - 1)).toBeLessThanOrEqual(TONE_JITTER + 1e-9);
  });
  it('room stack levels rise', () => {
    expect(roomTone(2, 0, 0) / toneJitter(0, 2, 0)).toBeGreaterThan(roomTone(0, 0, 0) / toneJitter(0, 0, 0));
    expect(roomTone(7, 1, 1)).toBeGreaterThan(0.9);
  });
  it('haze below the feet starts late, grows, and is capped', () => {
    expect(belowHaze(0)).toBe(0);
    expect(belowHaze(HAZE.belowStart)).toBe(0);
    expect(belowHaze(HAZE.belowStart + HAZE.belowRange / 2)).toBeGreaterThan(0);
    expect(belowHaze(99)).toBeCloseTo(HAZE.belowMax);
    expect(belowHaze(8)).toBeLessThan(belowHaze(12));
  });
});
