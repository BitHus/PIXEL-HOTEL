import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { HAPTIC_BIG, HAPTIC_GAP_MS, HAPTIC_LIGHT, HAPTIC_MAX_PULSE_MS, HAPTIC_PATTERN, type HapticKind, hapticMs, hapticPattern, parseVibration } from './haptics.ts';

const KINDS = Object.keys(HAPTIC_PATTERN) as HapticKind[];
const pulses = (p: number | readonly number[]): number[] => (typeof p === 'number' ? [p] : p.filter((_, i) => i % 2 === 0));
const total = (p: number | readonly number[]): number => (typeof p === 'number' ? p : p.reduce((a, b) => a + b, 0));

describe('HF1 haptics table', () => {
  it('every pulse is at most 30 ms; a pay is short, a rich pay longer, a perfect pour the longest single buzz', () => {
    for (const k of KINDS) for (const ms of pulses(HAPTIC_PATTERN[k])) expect(ms).toBeLessThanOrEqual(HAPTIC_MAX_PULSE_MS);
    const singles = KINDS.filter((k) => typeof HAPTIC_PATTERN[k] === 'number').map((k) => HAPTIC_PATTERN[k] as number);
    expect(HAPTIC_PATTERN.perfect).toBe(Math.max(...singles));
    expect(HAPTIC_PATTERN.payRich).toBeGreaterThan(HAPTIC_PATTERN.pay as number);
    // A hit is the faintest (it repeats); a whole pattern stays under a quarter second.
    expect(HAPTIC_PATTERN.hit).toBe(Math.min(...singles));
    for (const k of KINDS) expect(total(HAPTIC_PATTERN[k])).toBeLessThanOrEqual(250);
  });

  it('only the big moments are patterns', () => {
    for (const k of KINDS) expect(typeof HAPTIC_PATTERN[k] !== 'number').toBe(HAPTIC_BIG.has(k));
  });

  it('the Settings switch off = no buzz, for every kind', () => {
    for (const k of KINDS) expect(hapticPattern(k, false, false, null, 1000)).toBe(0);
    expect(hapticMs('perfect', true, null, 1000)).toBe(30);
  });

  it('one buzz per HAPTIC_GAP_MS: many guests paying at once give one tick; a catch or level up still buzzes', () => {
    expect(hapticMs('pay', true, 1000, 1000 + HAPTIC_GAP_MS - 1)).toBe(0);
    expect(hapticMs('pay', true, 1000, 1000 + HAPTIC_GAP_MS)).toBe(HAPTIC_PATTERN.pay);
    expect(hapticPattern('levelUp', true, false, 1000, 1001)).toEqual(HAPTIC_PATTERN.levelUp);
    expect(hapticPattern('catch', true, false, 1000, 1001)).toEqual(HAPTIC_PATTERN.catch);
  });

  it('reduced motion skips the small frequent buzzes, keeps the moments (RJ3: the money buzz stays)', () => {
    for (const k of KINDS) {
      const p = hapticPattern(k, true, true, null, 1000);
      if (HAPTIC_LIGHT.has(k)) expect(p).toBe(0);
      else expect(p).not.toBe(0);
    }
    expect(HAPTIC_LIGHT.has('pay')).toBe(false);
  });

  it('property: the answer is 0 or a buzz no longer than the table says', () => {
    fc.assert(
      fc.property(fc.constantFrom(...KINDS), fc.boolean(), fc.boolean(), fc.option(fc.integer({ min: 0, max: 10_000 })), fc.integer({ min: 0, max: 20_000 }), (k, on, red, last, now) => {
        const p = hapticPattern(k, on, red, last, now);
        if (p === 0) return;
        expect(total(p)).toBeLessThanOrEqual(total(HAPTIC_PATTERN[k]));
        expect(on).toBe(true);
      }),
    );
  });

  it('the stored switch is on unless it says off', () => {
    expect(parseVibration(null)).toBe(true);
    expect(parseVibration('on')).toBe(true);
    expect(parseVibration('junk')).toBe(true);
    expect(parseVibration('off')).toBe(false);
  });
});
