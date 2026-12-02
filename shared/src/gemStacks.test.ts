import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { GEM_STACK_MAX_PIECES } from './config.ts';
import { GEM_DENOMS, gemDenomOf, gemStacks } from './gemStacks.ts';

const sum = (xs: readonly { value: number }[]) => xs.reduce((a, p) => a + p.value, 0);

describe('gem stacks (owner 2 Dec: bigger gems for bigger amounts)', () => {
  it('a boss dropping 120 gems = one 100 and four 5s, never 120 loose', () => {
    expect(gemStacks(120)).toEqual([
      { value: 100, denom: 100 },
      { value: 5, denom: 5 },
      { value: 5, denom: 5 },
      { value: 5, denom: 5 },
      { value: 5, denom: 5 },
    ]);
  });

  it('small amounts: 1 = one blue, 7 = a 5 and two 1s, 0 or less = nothing', () => {
    expect(gemStacks(1)).toEqual([{ value: 1, denom: 1 }]);
    expect(gemStacks(7).map((p) => p.denom)).toEqual([5, 1, 1]);
    expect(gemStacks(0)).toEqual([]);
    expect(gemStacks(-4)).toEqual([]);
    expect(gemStacks(Number.NaN)).toEqual([]);
  });

  it('every denomination shows: 631 = 500 + 100 + 25 + 5 + 1', () => {
    expect(gemStacks(631).map((p) => p.denom)).toEqual([500, 100, 25, 5, 1]);
  });

  it('the denominations are 1, 5, 25, 100, 500 and gemDenomOf picks the largest not above', () => {
    expect([...GEM_DENOMS].sort((a, b) => a - b)).toEqual([1, 5, 25, 100, 500]);
    expect(gemDenomOf(4)).toBe(1);
    expect(gemDenomOf(5)).toBe(5);
    expect(gemDenomOf(99)).toBe(25);
    expect(gemDenomOf(140)).toBe(100);
    expect(gemDenomOf(9000)).toBe(500);
  });

  it('a split over the cap keeps the larger ones and the last piece carries the rest', () => {
    const big = gemStacks(9000);
    expect(big).toHaveLength(GEM_STACK_MAX_PIECES);
    expect(sum(big)).toBe(9000);
    expect(big.at(-1)!.value).toBe(9000 - 500 * (GEM_STACK_MAX_PIECES - 1));
    expect(big.slice(0, -1).every((p) => p.value === 500)).toBe(true);
    const small = gemStacks(9, 2);
    expect(small).toEqual([{ value: 5, denom: 5 }, { value: 4, denom: 1 }]);
  });

  it('property: the total is kept exactly, pieces never exceed the cap, largest first, no zero pieces', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 200_000 }), fc.integer({ min: 1, max: 30 }), (total, cap) => {
        const ps = gemStacks(total, cap);
        expect(sum(ps)).toBe(total);
        expect(ps.length).toBeLessThanOrEqual(cap);
        for (let i = 1; i < ps.length; i++) expect(ps[i]!.denom).toBeLessThanOrEqual(ps[i - 1]!.denom);
        for (const p of ps) {
          expect(p.value).toBeGreaterThanOrEqual(p.denom);
          expect(p.denom).toBe(gemDenomOf(p.value));
        }
      }),
    );
  });

  it('property: under the cap the split is the plain greedy one (every piece is exactly its denomination)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 999 }), (total) => {
        const ps = gemStacks(total, 99);
        expect(ps.every((p) => p.value === p.denom)).toBe(true);
        // Greedy is the fewest pieces for this coin system: never five or more of one size below 500 (4 x 1, 4 x 5, 3 x 25, 4 x 100).
        expect(ps.filter((p) => p.denom === 1).length).toBeLessThan(5);
        expect(ps.filter((p) => p.denom === 5).length).toBeLessThan(5);
        expect(ps.filter((p) => p.denom === 25).length).toBeLessThan(4);
        expect(ps.filter((p) => p.denom === 100).length).toBeLessThan(5);
      }),
    );
  });
});
