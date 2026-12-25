import { describe, expect, it } from 'vitest';
import { paletteColor } from './palette.ts';
import {
  TOWN_GRADE_KEYS, TOWN_POOL_CAP, TOWN_POOL_SOFT, TOWN_SEASON_TINTS, TOWN_SEASONS, townGradeAt, townGradeRow, townLeaf, townPoolTone, townSeasonAt, type TownGrade,
} from './townGrade.ts';

const lum = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
const warmth = (c: readonly number[]): number => c[0]! - c[2]!;
const rgbOf = (hex: string): number[] => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
const flat = (g: TownGrade): number[] => [...g.sky, ...g.hemi, ...g.ground, ...g.sun, g.hemiI, g.sunI, g.pools];

describe('SQ6 town hour grade', () => {
  it('names the four looks at their key hours', () => {
    expect(townGradeAt(6.5).key).toBe('dawn');
    expect(townGradeAt(12).key).toBe('day');
    expect(townGradeAt(19.5).key).toBe('dusk');
    expect(townGradeAt(23).key).toBe('night');
    expect(townGradeAt(2).key).toBe('night');
  });
  it('is continuous over the whole day, the key joins and midnight included', () => {
    let prev = flat(townGradeAt(0));
    for (let m = 1; m <= 24 * 60; m++) {
      const now = flat(townGradeAt(m / 60));
      for (let i = 0; i < now.length; i++) expect(Math.abs(now[i]! - prev[i]!)).toBeLessThan(0.02);
      prev = now;
    }
    expect(flat(townGradeAt(24))).toEqual(flat(townGradeAt(0)));
    for (const k of TOWN_GRADE_KEYS) {
      const a = flat(townGradeAt(k.h - 1e-6));
      const b = flat(townGradeAt(k.h + 1e-6));
      a.forEach((v, i) => expect(Math.abs(v - b[i]!)).toBeLessThan(1e-3));
    }
  });
  it('the overrides: night = the night look whatever the hour, day = the honey day', () => {
    expect(townGradeAt(12, 'night')).toEqual(townGradeAt(0));
    expect(townGradeAt(23, 'day')).toEqual(townGradeAt(12.5));
    expect(townGradeAt(Number.NaN).key).toBe('day');
  });
  it('TRUE COLOURS 25 DEC (owner: never yellow): the day sun is only just warm and its sky light neutral, night is slate, dawn and dusk a touch warmer than day', () => {
    const day = townGradeRow('day');
    const night = townGradeRow('night');
    expect(warmth(day.sun)).toBeGreaterThan(0.05);
    expect(warmth(day.sun)).toBeLessThan(0.15);
    expect(Math.abs(warmth(day.hemi))).toBeLessThan(0.06);
    expect(warmth(night.hemi)).toBeLessThan(0);
    expect(lum(night.sky)).toBeLessThan(0.15);
    expect(lum(day.sky)).toBeGreaterThan(0.5);
    expect(warmth(townGradeRow('dawn').sun)).toBeGreaterThan(0.1);
    expect(warmth(townGradeRow('dusk').sun)).toBeGreaterThan(warmth(day.sun));
    // No pools by day, full pools at night.
    expect(day.pools).toBe(0);
    expect(night.pools).toBe(1);
  });
  it('shadows never darker than navy: the night bounce light is not darker than the night ink panel colour', () => {
    const night = townGradeRow('night');
    expect(lum(night.ground) * night.hemiI).toBeGreaterThanOrEqual(lum(rgbOf(paletteColor('night'))));
    expect(lum(night.hemi) * night.hemiI).toBeGreaterThan(lum(rgbOf(paletteColor('navy'))));
  });
});

describe('SQ6 glow pools', () => {
  it('are 30% softer and never white (every channel capped)', () => {
    expect(TOWN_POOL_SOFT).toBeCloseTo(0.7);
    const t = townPoolTone([0.3, 0.2, 0.1], 1);
    expect(t[0]).toBeCloseTo(0.21);
    for (const rgb of [[1, 1, 1], [1, 0.74, 0.38], [0.5, 0.82, 1]] as const)
      for (const k of [0.3, 0.9, 1, 3]) for (const c of townPoolTone(rgb, k)) expect(c).toBeLessThanOrEqual(TOWN_POOL_CAP + 1e-9);
    expect(townPoolTone([1, 1, 1], -1)).toEqual([0, 0, 0]);
  });
  it('a warm lamp pool stays warm under the cap', () => {
    const t = townPoolTone([1, 0.74, 0.38], 0.85);
    expect(t[0]).toBeGreaterThan(t[1]);
    expect(t[1]).toBeGreaterThan(t[2]);
  });
});

describe('SQ6 season tints', () => {
  it('picks the season from the UTC month', () => {
    expect(townSeasonAt(Date.UTC(2026, 3, 10))).toBe('spring');
    expect(townSeasonAt(Date.UTC(2026, 6, 15))).toBe('summer');
    expect(townSeasonAt(Date.UTC(2026, 9, 1))).toBe('autumn');
    expect(townSeasonAt(Date.UTC(2026, 11, 7))).toBe('winter');
    expect(townSeasonAt(Date.UTC(2027, 1, 28))).toBe('winter');
    expect(townSeasonAt(Date.UTC(2026, 6, 15), 'autumn')).toBe('autumn');
    expect(townSeasonAt(Date.UTC(2026, 6, 15), 'bogus')).toBe('summer');
  });
  it('summer is the town as drawn; autumn turns leaves warm; pines stay evergreen', () => {
    for (const n of ['green', 'lime', 'forest', 'pine'] as const) expect(townLeaf('summer', n)).toBe(n);
    expect(townLeaf('autumn', 'green')).toBe('orange');
    for (const s of TOWN_SEASONS) expect(townLeaf(s, 'pine')).toBe('pine');
  });
  it('every season has blooms and banner cloths; only autumn drops leaves', () => {
    for (const s of TOWN_SEASONS) {
      expect(TOWN_SEASON_TINTS[s].blooms.length).toBeGreaterThan(1);
      expect(TOWN_SEASON_TINTS[s].banner.length).toBeGreaterThan(1);
      expect(TOWN_SEASON_TINTS[s].fallen.length > 0).toBe(s === 'autumn');
    }
  });
});

describe('SQ6 snowy town (Midwinter)', () => {
  it('a softer sun by day and a lower moonlight at night, so the snow is not one white sheet', () => {
    const day = townGradeAt(12.5);
    const snowDay = townGradeAt(12.5, null, true);
    expect(snowDay.sunI).toBeLessThan(day.sunI * 0.8);
    // CALM TOWN 23 DEC: the sky light FILLS (the snow is drawn less white), the sun no longer clips it: together no brighter than 1.2 of the plain day.
    expect(snowDay.hemiI + snowDay.sunI).toBeLessThan((day.hemiI + day.sunI) * 1.2);
    const [night, snowNight] = [townGradeAt(0), townGradeAt(0, null, true)];
    expect(snowNight.hemiI).toBeLessThan(night.hemiI * 0.8);
    expect(snowNight.sky).toEqual(night.sky);
    expect(snowNight.pools).toBe(1);
    expect(townGradeAt(12, 'night', true)).toEqual(snowNight);
  });
  it('CALM TOWN 23 DEC: 21:00 is full night, bluer than it is red in every light, plain and under snow', () => {
    for (const snow of [false, true]) {
      const g = townGradeAt(21, null, snow);
      expect(g).toMatchObject({ key: 'night', pools: 1 });
      for (const c of [g.sky, g.hemi, g.ground, g.sun]) expect(c[2]).toBeGreaterThan(c[0]);
    }
  });
  it('MW1: snowy dusk light is cooler (snow never reads as orange sand), the sky and the pools stay the same', () => {
    const dusk = townGradeAt(19.5);
    const snowDusk = townGradeAt(19.5, null, true);
    expect(snowDusk.hemi[2] - snowDusk.hemi[0]).toBeGreaterThan(dusk.hemi[2] - dusk.hemi[0]);
    expect(snowDusk.sky).toEqual(dusk.sky);
    expect(snowDusk.pools).toBe(dusk.pools);
  });
});

describe('SQ6 sky reads as day or night by its red channel', () => {
  it('every sky but the night one keeps linear red over 0.1 (the town night test of the stage sky)', () => {
    const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    for (const k of ['dawn', 'day', 'dusk'] as const) expect(lin(townGradeRow(k).sky[0])).toBeGreaterThan(0.12);
    expect(lin(townGradeRow('night').sky[0])).toBeLessThan(0.05);
  });
});
