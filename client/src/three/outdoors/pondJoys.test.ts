import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { isWaterCell } from '@pixel-hotel/shared';
import { FROG_PAD, FROG_PLOP, pondWet, rollSkips, SKIP_AIM, SKIP_MAX, SKIP_PILE, SKIP_STAND, skipLine, skipTouches } from './pondJoys.ts';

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

describe('D25 the frog', () => {
  it('sits on a pad in the water and plops into open water', () => {
    expect(pondWet(FROG_PAD)).toBe(true);
    expect(pondWet(FROG_PLOP)).toBe(true);
  });
});
