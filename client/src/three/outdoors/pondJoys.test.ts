import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { isWaterCell, terrainAt } from '@pixel-hotel/shared';
import { groundY, WATER_Y } from './lakeScene.ts';
import { FROG_PAD, FROG_PLOP, PILE_GLINT_EVERY_S, pileGlint, pondWet, rollSkips, SKIP_AIM, SKIP_MAX, SKIP_PILE, SKIP_REACH, SKIP_STAND, skipLine, skipTouches } from './pondJoys.ts';

describe('D27 skip a stone (G2)', () => {
  it('rolls 1..SKIP_MAX, mostly a few, sometimes many', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (r) => {
      const n = rollSkips(() => r);
      return n >= 1 && n <= SKIP_MAX && Number.isInteger(n);
    }));
    expect(rollSkips(() => 0)).toBe(1);
    expect(rollSkips(() => 0.999)).toBe(SKIP_MAX);
    let s = 7;
    const rng = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
    const counts = Array.from({ length: SKIP_MAX + 1 }, () => 0);
    for (let i = 0; i < 4000; i++) counts[rollSkips(rng)]!++;
    expect(counts[3]!).toBeGreaterThan(counts[9]!);
    expect(counts[9]!).toBeGreaterThan(0);
  });

  it('the pile and the stand are on the bank, the aim on open water, and every skip of a full throw lands in the pond', () => {
    for (const p of [SKIP_PILE, SKIP_STAND]) expect(isWaterCell(Math.floor(p.x), Math.floor(p.z))).toBe(false);
    expect(pondWet(SKIP_AIM)).toBe(true);
    const t = skipTouches(SKIP_STAND, SKIP_AIM, SKIP_MAX);
    expect(t).toHaveLength(SKIP_MAX);
    expect(t.every(pondWet)).toBe(true);
  });

  it('T15C-3: the pile lies on dry sand above the water line, within reach of the stand spot', () => {
    expect(groundY(terrainAt({ x: SKIP_PILE.x * 32, y: SKIP_PILE.z * 32 }))).toBeGreaterThan(WATER_Y + 0.03);
    expect(Math.hypot(SKIP_PILE.x - SKIP_STAND.x, SKIP_PILE.z - SKIP_STAND.z)).toBeLessThan(SKIP_REACH);
  });

  it('hops shrink, and a throw stops at the far bank', () => {
    const t = skipTouches({ x: 0, z: 0 }, { x: 10, z: 0 }, 5, () => true);
    const hops = t.map((p, i) => p.x - (i ? t[i - 1]!.x : 0));
    for (let i = 1; i < hops.length; i++) expect(hops[i]!).toBeLessThan(hops[i - 1]!);
    expect(skipTouches({ x: 0, z: 0 }, { x: 10, z: 0 }, 5, (p) => p.x < 1.5)).toHaveLength(1);
  });

  it('says the count and the best', () => {
    expect(skipLine(5, 3)).toBe('5 skips! A new best.');
    expect(skipLine(3, 5)).toBe('3 skips. Your best is 5.');
    expect(skipLine(4, 0)).toBe('4 skips!');
    expect(skipLine(1, 0)).toContain('Plop');
  });
});

describe('T15C-3 the pile glint', () => {
  it('twinkles 0..1 briefly every PILE_GLINT_EVERY_S, dark most of the time', () => {
    fc.assert(fc.property(fc.double({ min: -100, max: 1000, noNaN: true }), (t) => {
      const g = pileGlint(t);
      return g >= 0 && g <= 1;
    }));
    expect(pileGlint(0.35)).toBeCloseTo(1, 5);
    expect(pileGlint(PILE_GLINT_EVERY_S + 0.35)).toBeCloseTo(1, 5);
    expect(pileGlint(2)).toBe(0);
    let lit = 0;
    for (let i = 0; i < 3200; i++) if (pileGlint(i / 100) > 0) lit++;
    expect(lit / 3200).toBeLessThan(0.3);
  });
});

describe('D25 the frog', () => {
  it('sits on a pad in the water and plops into open water', () => {
    expect(pondWet(FROG_PAD)).toBe(true);
    expect(pondWet(FROG_PLOP)).toBe(true);
  });
});
