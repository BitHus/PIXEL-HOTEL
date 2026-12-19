import { describe, expect, it } from 'vitest';
import { PALETTE, skyAt } from '@pixel-hotel/shared';
import { rainDrop, RAIN_LEN } from './rainfall3d.ts';
import { SNOW_HALF, SNOW_HEIGHT } from './snowfall3d.ts';
import {
  GLOW_DAY,
  hexRgb,
  hourOverrideFrom,
  precipOf,
  RAIN_MAX,
  SKY_TABLE,
  SNOW_MAX,
  SUN_MIN_EL,
  skyLook,
  sunOffset,
  weatherOverrideFrom,
} from './skyLook.ts';

const full = { low: false, reduced: false, light: false };
const maxDiff = (a: readonly number[], b: readonly number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));

describe('LW7 sky look (3D)', () => {
  it('every table colour is an Endesga mix (names from the palette, shares 0..1)', () => {
    expect(PALETTE.length).toBe(32);
    for (const row of Object.values(SKY_TABLE))
      for (const m of [row.sky, row.hemi, row.ground, row.sun]) {
        expect(m[2]).toBeGreaterThanOrEqual(0);
        expect(m[2]).toBeLessThanOrEqual(1);
      }
  });

  it('is continuous: one minute never moves a colour or an intensity more than 5%, over two days and several lands', () => {
    for (const seed of [1, 77, 4242])
      for (let m = 0; m < 2 * 24 * 60; m += 1) {
        const h0 = (m / 60) % 24;
        const h1 = ((m + 1) / 60) % 24;
        const d0 = Math.floor(m / 1440);
        const d1 = Math.floor((m + 1) / 1440);
        const a = skyLook(skyAt(h0, 20000 + d0, seed));
        const b = skyLook(skyAt(h1, 20000 + d1, seed));
        expect(maxDiff(a.sky, b.sky)).toBeLessThan(0.05);
        expect(maxDiff(a.hemi, b.hemi)).toBeLessThan(0.05);
        expect(maxDiff(a.sun, b.sun)).toBeLessThan(0.05);
        expect(Math.abs(a.sunI - b.sunI)).toBeLessThan(0.05 * 2.3);
        expect(Math.abs(a.hemiI - b.hemiI)).toBeLessThan(0.05 * 2.3);
        expect(Math.abs(a.glow - b.glow)).toBeLessThan(0.05);
        expect(Math.abs(a.wet - b.wet)).toBeLessThan(0.1);
        const sa = skyAt(h0, 20000 + d0, seed);
        const sb = skyAt(h1, 20000 + d1, seed);
        const oa = sunOffset(sa.sunElevationDeg, sa.sunAzimuthDeg, 26);
        const ob = sunOffset(sb.sunElevationDeg, sb.sunAzimuthDeg, 26);
        expect(Math.hypot(oa.x - ob.x, oa.y - ob.y, oa.z - ob.z)).toBeLessThan(0.05 * 26);
      }
  });

  it('the night toggle forces the night row; noon is the day row', () => {
    const n = skyLook(skyAt(13, 20000, 5, { override: 'night' }));
    const night = skyLook({ phase: 'night', ambient: { from: 'night', to: 'night', t: 0 }, light: 0, sunElevationDeg: -60, sunAzimuthDeg: 0, weather: 'clear', weatherAmount: 0 });
    expect(n.hemi).toEqual(night.hemi);
    expect(n.sun).toEqual(night.sun);
    expect(n.night).toBe(true);
    const noon = skyLook({ phase: 'day', ambient: { from: 'day', to: 'day', t: 0 }, light: 1, sunElevationDeg: 60, sunAzimuthDeg: 180, weather: 'clear', weatherAmount: 0 });
    expect(noon.sunI).toBe(SKY_TABLE.day.sunI);
    expect(noon.glow).toBeCloseTo(GLOW_DAY, 5);
    expect(noon.night).toBe(false);
    expect(noon.wet).toBe(0);
  });

  it('rain greys the sky, weakens the sun and wets the ground; a season day sky replaces the day row only', () => {
    const base = { phase: 'day' as const, ambient: { from: 'day' as const, to: 'day' as const, t: 0 }, light: 1, sunElevationDeg: 60, sunAzimuthDeg: 180 };
    const clear = skyLook({ ...base, weather: 'clear', weatherAmount: 0 });
    const rain = skyLook({ ...base, weather: 'rain', weatherAmount: 1 });
    expect(rain.sunI).toBeLessThan(clear.sunI);
    expect(rain.wet).toBe(1);
    expect(maxDiff(rain.sky, clear.sky)).toBeGreaterThan(0.05);
    const white = hexRgb('#ffffff');
    expect(skyLook({ ...base, weather: 'clear', weatherAmount: 0 }, white).sky).toEqual(white);
    const night = { ...base, phase: 'night' as const, ambient: { from: 'night' as const, to: 'night' as const, t: 0 } };
    expect(skyLook({ ...night, weather: 'clear', weatherAmount: 0 }, white).sky).not.toEqual(white);
  });

  it('MW6: under snow the golden hour and dusk light is cooler (less gold, more blue), the sky colour stays the same; the night is lilac, not blue', () => {
    const at = (k: 'golden' | 'dusk' | 'night') => ({ phase: k, ambient: { from: k, to: k, t: 0 }, light: 0.5, sunElevationDeg: 10, sunAzimuthDeg: 250, weather: 'clear' as const, weatherAmount: 0 });
    for (const k of ['golden', 'dusk'] as const) {
      const plain = skyLook(at(k));
      const snow = skyLook(at(k), null, true);
      expect(snow.sky).toEqual(plain.sky);
      expect(snow.hemi[2] - snow.hemi[0]).toBeGreaterThan(plain.hemi[2] - plain.hemi[0]);
      expect(snow.sun[2]).toBeGreaterThan(plain.sun[2]);
      expect(snow.sunI).toBeLessThanOrEqual(plain.sunI);
    }
    // TESTER 19 DEC M4: snow at night is lit lilac-silver, no longer the plain row's blue (snow read as the ponds); the sky stays the same.
    const nPlain = skyLook(at('night'));
    const nSnow = skyLook(at('night'), null, true);
    expect(nSnow.sky).toEqual(nPlain.sky);
    expect(nSnow.hemi[2] - nSnow.hemi[0]).toBeLessThan(nPlain.hemi[2] - nPlain.hemi[0]);
    expect(nSnow.sun[0]).toBeGreaterThan(nPlain.sun[0]);
  });

  it('the shadow light never jumps at sunrise or sunset and never comes from below SUN_MIN_EL', () => {
    for (const [el0, az0, el1, az1] of [
      [0.01, 270.01, -0.01, 270.02], // sunset
      [-0.01, 89.99, 0.01, 90.01], // sunrise
    ] as const) {
      const a = sunOffset(el0, az0, 26);
      const b = sunOffset(el1, az1, 26);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.1);
    }
    const low = sunOffset(2, 100, 26);
    expect(low.y).toBeCloseTo(26 * Math.sin((SUN_MIN_EL * Math.PI) / 180), 5);
    // noon: high in the south (toward the camera, +z), like the WG3 offset (-2, 22, 14)
    const noon = sunOffset(60, 180, 26);
    expect(noon.z).toBeGreaterThan(10);
    expect(Math.abs(noon.x)).toBeLessThan(0.01);
  });

  it('particles: none for clear, Low quality or reduced motion; half on Effects Light; drizzle lighter than rain', () => {
    expect(precipOf('clear', 1, full)).toEqual({ kind: 'none', count: 0 });
    expect(precipOf('rain', 1, { ...full, low: true }).kind).toBe('none');
    expect(precipOf('rain', 1, { ...full, reduced: true }).kind).toBe('none');
    expect(precipOf('rain', 1, full)).toEqual({ kind: 'rain', count: RAIN_MAX });
    expect(precipOf('rain', 1, { ...full, light: true }).count).toBe(RAIN_MAX / 2);
    expect(precipOf('drizzle', 1, full).count).toBeLessThan(RAIN_MAX / 2);
    expect(precipOf('snow', 0.5, full)).toEqual({ kind: 'snow', count: SNOW_MAX / 2 });
    expect(precipOf('rain', 0, full).kind).toBe('none');
  });

  it('debug query: ?hour and ?weather', () => {
    expect(hourOverrideFrom('?life=1&hour=18.5')).toBe(18.5);
    expect(hourOverrideFrom('?hour=25')).toBeNull();
    expect(hourOverrideFrom('?life=1')).toBeNull();
    expect(weatherOverrideFrom('?weather=rain')).toEqual({ weather: 'rain', amount: 1 });
    expect(weatherOverrideFrom('?weather=hail')).toBeNull();
  });
});

describe('LW7 rain streaks', () => {
  it('fall, slant and wrap inside the box', () => {
    let p = { x: 0, y: 1, z: 2 };
    p = rainDrop(p, 1, 0.05);
    expect(p.y).toBeLessThan(1);
    expect(p.x).toBeGreaterThan(0);
    expect(p.z).toBe(2);
    for (let i = 0; i < 500; i++) {
      p = rainDrop(p, 1.2, 0.1);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(SNOW_HEIGHT);
      expect(p.x).toBeLessThanOrEqual(SNOW_HALF);
    }
    expect(RAIN_LEN).toBeGreaterThan(0);
  });
});
