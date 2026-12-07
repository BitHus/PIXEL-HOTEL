// TESTER 7 DEC MED-3: the Midwinter cover keeps the land readable (grass, bare path, water stay apart; never clips to one white sheet).
import { describe, expect, it } from 'vitest';
import { SNOW_GAIN, snowCover } from './realmChunks.ts';

const WHITE = [1, 1, 1] as const;
const GRASS = [0.39, 0.59, 0.1] as const;
const PATH = [0.51, 0.2, 0.09] as const;
const STONE = [0.35, 0.36, 0.38] as const;
const WATER = [0.07, 0.2, 0.55] as const;
const lum = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe('Midwinter snow cover', () => {
  it('no snow = the plain colour exactly; side faces never get snow', () => {
    expect(snowCover(GRASS, WHITE, 0)).toEqual([...GRASS]);
    expect(snowCover(PATH, WHITE, 0.72, 0)).toEqual([...PATH]);
  });
  it('the snow stays under pure white, so the sun can still shade it and the cell lines show', () => {
    for (const c of [GRASS, PATH, STONE, WATER]) for (const v of snowCover(c, WHITE, 1)) expect(v).toBeLessThanOrEqual(SNOW_GAIN + 1e-9);
  });
  it('grass gets the most snow, a bare path and stone a dusting, water stays a pool', () => {
    const g = snowCover(GRASS, WHITE, 0.72);
    const p = snowCover(PATH, WHITE, 0.72);
    const w = snowCover(WATER, WHITE, 0.72);
    expect(lum(g)).toBeGreaterThan(lum(p) + 0.15);
    expect(dist(w, WATER)).toBeLessThan(0.1);
    expect(w[2]).toBeGreaterThan(Math.max(w[0], w[1]) + 0.2);
    // The three under-colours stay far apart after the cover (they were one sheet before).
    expect(dist(g, p)).toBeGreaterThan(0.2);
    expect(dist(g, w)).toBeGreaterThan(0.3);
    expect(dist(p, w)).toBeGreaterThan(0.3);
    expect(dist(snowCover(STONE, WHITE, 0.72), g)).toBeGreaterThan(0.1);
  });
});
