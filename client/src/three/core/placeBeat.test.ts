// POLISH 7 DEC P1-P3: the place beat's pure parts (names, fade times, the readiness timeout).
import { describe, expect, it, vi } from 'vitest';
import { beatTimes, PLACE_FADE_MAX_MS, PLACE_FADE_OUT_MS, PLACE_READY_MAX_MS, PLACE_RIBBON_MS, placeTitle, withTimeout } from './placeBeat.ts';

describe('placeTitle', () => {
  it('uses the Travel map names', () => {
    expect(placeTitle('shop')).toBe('Your tavern');
    expect(placeTitle('square')).toBe('Castle Square');
    expect(placeTitle('realm')).toBe('Your land');
    expect(placeTitle('lakeside')).toBe('Lake and woods');
    expect(placeTitle('crypt')).toBe('The crypt');
  });
  it('a visit names the owner when known', () => {
    expect(placeTitle('visit', 'Tess')).toBe("Tess's room");
    expect(placeTitle('visit', null)).toBe('Visiting');
  });
});

describe('beatTimes', () => {
  it('fades about 250 ms each way, ribbon 1.5 s', () => {
    const t = beatTimes(false);
    expect(t.out).toBeGreaterThan(0);
    expect(t.out).toBeLessThanOrEqual(300);
    expect(t.in).toBeLessThanOrEqual(300);
    expect(t.ribbon).toBe(PLACE_RIBBON_MS);
  });
  it('reduced motion: no fade, the ribbon still shows', () => {
    expect(beatTimes(true)).toEqual({ out: 0, in: 0, ribbon: PLACE_RIBBON_MS });
  });
  it('the watchdog outlasts the fade plus the readiness wait', () => {
    expect(PLACE_FADE_MAX_MS).toBeGreaterThan(PLACE_FADE_OUT_MS + PLACE_READY_MAX_MS);
  });
});

describe('withTimeout', () => {
  it('passes a value that comes in time', async () => {
    await expect(withTimeout(Promise.resolve(7), 100, 0)).resolves.toBe(7);
  });
  it('a load that never ends resolves with the fallback after the timeout (never hangs)', async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise<number>(() => {}), PLACE_READY_MAX_MS, -1);
    vi.advanceTimersByTime(PLACE_READY_MAX_MS);
    await expect(p).resolves.toBe(-1);
    vi.useRealTimers();
  });
  it('a failed load resolves with the fallback', async () => {
    await expect(withTimeout(Promise.reject(new Error('x')), 100, 'late')).resolves.toBe('late');
  });
});
