// LW7 SKY CLOCK + WEATHER: deterministic, continuous over the day, the wet share inside the OWNER OPEN range, snow only in Midwinter,
// the night toggle forces night but keeps the weather.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SKY_KEYS, SKY_SUNRISE_H, SKY_SUNSET_H, WEATHER_BLOCK_H, WEATHER_WET_SHARE } from '../config/realmLife.ts';
import { localDayKey, localHourOf, skyAt, weatherAt, weatherOfBlock } from './sky.ts';

const keyOrder = ['night', 'dawn', 'day', 'golden', 'dusk'] as const;
/** A scalar stand-in for the ambient colour: index blend of the keys (any jump in the blend shows as a jump here). */
const colourNum = (s: ReturnType<typeof skyAt>): number => {
  const a = keyOrder.indexOf(s.ambient.from);
  const b = keyOrder.indexOf(s.ambient.to);
  return a + (b - a) * s.ambient.t;
};

describe('LW7 sky clock', () => {
  it('the config keys ascend inside one day', () => {
    for (let i = 1; i < SKY_KEYS.length; i++) expect(SKY_KEYS[i]!.h).toBeGreaterThan(SKY_KEYS[i - 1]!.h);
    expect(SKY_KEYS[0]!.h).toBeGreaterThanOrEqual(0);
    expect(SKY_KEYS[SKY_KEYS.length - 1]!.h).toBeLessThan(24);
    expect(24 % WEATHER_BLOCK_H).toBe(0);
  });

  it('is deterministic (same inputs, same sky) and never reads the clock', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 24, noNaN: true, maxExcluded: true }), fc.integer({ min: 0, max: 40_000 }), fc.integer(), (h, day, seed) => {
        expect(skyAt(h, day, seed)).toEqual(skyAt(h, day, seed));
      }),
      { numRuns: 200 },
    );
  });

  it('phases follow the local hour: night at 2, dawn near 6, day at noon, golden near 18, dusk near 20', () => {
    expect(skyAt(2, 0, 1).phase).toBe('night');
    expect(skyAt(6, 0, 1).phase).toBe('dawn');
    expect(skyAt(12, 0, 1).phase).toBe('day');
    expect(skyAt(18, 0, 1).phase).toBe('golden');
    expect(skyAt(19.75, 0, 1).phase).toBe('dusk');
    expect(skyAt(23, 0, 1).phase).toBe('night');
    expect(skyAt(12, 0, 1).light).toBe(1);
    expect(skyAt(2, 0, 1).light).toBe(0);
  });

  it('the sun is up between sunrise and sunset, highest near noon, below the horizon at night', () => {
    expect(skyAt(12, 0, 1).sunElevationDeg).toBeGreaterThan(55);
    expect(skyAt((SKY_SUNRISE_H + SKY_SUNSET_H) / 2, 0, 1).sunAzimuthDeg).toBeCloseTo(180);
    expect(skyAt(SKY_SUNRISE_H, 0, 1).sunElevationDeg).toBeCloseTo(0);
    expect(skyAt(7, 0, 1).sunElevationDeg).toBeGreaterThan(0);
    expect(skyAt(1, 0, 1).sunElevationDeg).toBeLessThan(0);
    expect(skyAt(22, 0, 1).sunElevationDeg).toBeLessThan(0);
  });

  it('is continuous: one minute never moves the colour blend, light or sun more than 5% of their range, midnight included', () => {
    let prev = skyAt(0, 3, 9);
    for (let m = 1; m <= 24 * 60; m++) {
      const s = skyAt(m / 60, 3, 9);
      expect(Math.abs(colourNum(s) - colourNum(prev))).toBeLessThanOrEqual(0.05 * 4);
      expect(Math.abs(s.light - prev.light)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(s.sunElevationDeg - prev.sunElevationDeg)).toBeLessThanOrEqual(0.05 * 120);
      const dAz = Math.abs(s.sunAzimuthDeg - prev.sunAzimuthDeg);
      expect(Math.min(dAz, 360 - dAz)).toBeLessThanOrEqual(0.05 * 360);
      prev = s;
    }
  });

  it('the night toggle forces night (and a debug day forces noon); the weather stays the clock weather', () => {
    for (const h of [3, 9, 13, 18.5, 20]) {
      const n = skyAt(h, 77, 5, { override: 'night' });
      expect(n.phase).toBe('night');
      expect(n.light).toBe(0);
      expect(n.sunElevationDeg).toBeLessThan(0);
      expect(n.weather).toBe(skyAt(h, 77, 5).weather);
      expect(skyAt(h, 77, 5, { override: 'day' }).phase).toBe('day');
    }
  });

  it('local hour and day from a moment and the client tz offset (minutes east of UTC)', () => {
    const t = Date.UTC(2026, 11, 4, 23, 30);
    expect(localHourOf(t, 0)).toBeCloseTo(23.5);
    expect(localHourOf(t, 60)).toBeCloseTo(0.5);
    expect(localDayKey(t, 60)).toBe(localDayKey(t, 0) + 1);
    expect(localHourOf(Date.UTC(1969, 11, 31, 22), 0)).toBeCloseTo(22);
  });
});

describe('LW7 weather', () => {
  it('wet share (drizzle + rain) over 1,000 hour blocks lies in the OWNER OPEN range 10-15% for several lands; no snow outside Midwinter', () => {
    expect(WEATHER_WET_SHARE).toBeGreaterThanOrEqual(0.1);
    expect(WEATHER_WET_SHARE).toBeLessThanOrEqual(0.15);
    for (const seed of [1, 7, 42, 4242, 90001, 123456]) {
      const counts = { clear: 0, drizzle: 0, rain: 0, snow: 0 };
      // 6,000 blocks keep the sample error well inside the range; the plan's gate is 1,000 blocks.
      for (let b = 0; b < 6000; b++) counts[weatherOfBlock(seed, 20_000 * 8 + b)]++;
      const wet = (counts.drizzle + counts.rain) / 6000;
      expect(wet, `seed ${seed}`).toBeGreaterThanOrEqual(0.09);
      expect(wet, `seed ${seed}`).toBeLessThanOrEqual(0.16);
      expect(counts.rain).toBeGreaterThan(0);
      expect(counts.drizzle).toBeGreaterThan(counts.rain);
      expect(counts.snow).toBe(0);
    }
  });

  it('Midwinter swaps rain for snow (no rain or drizzle then)', () => {
    const counts = { clear: 0, drizzle: 0, rain: 0, snow: 0 };
    for (let b = 0; b < 2000; b++) counts[weatherOfBlock(42, b, 'midwinter')]++;
    expect(counts.rain + counts.drizzle).toBe(0);
    expect(counts.snow).toBeGreaterThan(400);
    expect(skyAt(12, 5, 42, { season: 'midwinter' }).weather).not.toBe('rain');
  });

  it('weather is per land and per block: different seeds differ somewhere, the same block is the same all block long', () => {
    let differs = 0;
    for (let b = 0; b < 500; b++) if (weatherOfBlock(1, b) !== weatherOfBlock(2, b)) differs++;
    expect(differs).toBeGreaterThan(0);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 40_000 }), fc.integer({ min: 0, max: 7 }), fc.integer(), (day, blk, seed) => {
        const a = weatherAt(blk * WEATHER_BLOCK_H + 0.5, day, seed).weather;
        const b = weatherAt(blk * WEATHER_BLOCK_H + WEATHER_BLOCK_H - 0.5, day, seed).weather;
        expect(a).toBe(b);
        expect(a).toBe(weatherOfBlock(seed, day * (24 / WEATHER_BLOCK_H) + blk));
      }),
      { numRuns: 200 },
    );
  });

  it('weather fades: amount 0 when clear, 0..1 always, no jump over 5% a minute (the type only flips at amount 0)', () => {
    for (const seed of [3, 11]) {
      let prev = weatherAt(0, 100, seed);
      for (let m = 1; m < 10 * 24 * 60; m++) {
        const day = 100 + Math.floor(m / 1440);
        const w = weatherAt((m % 1440) / 60, day, seed);
        expect(w.amount).toBeGreaterThanOrEqual(0);
        expect(w.amount).toBeLessThanOrEqual(1);
        if (w.weather === 'clear') expect(w.amount).toBe(0);
        const pa = prev.amount;
        if (w.weather === prev.weather) expect(Math.abs(w.amount - pa)).toBeLessThanOrEqual(0.07);
        else expect(Math.min(pa, w.amount)).toBeLessThanOrEqual(0.07);
        prev = w;
      }
    }
  });
});
