import { describe, expect, it } from 'vitest';
import { HAPTIC_GAP_MS, HAPTIC_MS, hapticMs, parseVibration } from './haptics.ts';

describe('HF1 haptics table', () => {
  it('never buzzes longer than 30 ms; the perfect pour is the longest, a plain pay the shortest', () => {
    for (const v of Object.values(HAPTIC_MS)) expect(v).toBeLessThanOrEqual(30);
    expect(HAPTIC_MS.perfect).toBe(Math.max(...Object.values(HAPTIC_MS)));
    expect(HAPTIC_MS.pay).toBe(Math.min(...Object.values(HAPTIC_MS)));
    expect(HAPTIC_MS.payRich).toBeGreaterThan(HAPTIC_MS.pay);
  });

  it('the Settings switch off = no buzz', () => {
    expect(hapticMs('perfect', false, null, 1000)).toBe(0);
    expect(hapticMs('perfect', true, null, 1000)).toBe(30);
  });

  it('one buzz per HAPTIC_GAP_MS: many guests paying at once give one tick', () => {
    expect(hapticMs('pay', true, 1000, 1000 + HAPTIC_GAP_MS - 1)).toBe(0);
    expect(hapticMs('pay', true, 1000, 1000 + HAPTIC_GAP_MS)).toBe(HAPTIC_MS.pay);
  });

  it('the stored switch is on unless it says off', () => {
    expect(parseVibration(null)).toBe(true);
    expect(parseVibration('on')).toBe(true);
    expect(parseVibration('junk')).toBe(true);
    expect(parseVibration('off')).toBe(false);
  });
});
