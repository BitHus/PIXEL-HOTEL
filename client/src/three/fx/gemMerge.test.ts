import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { arcLift, clusterGems, GEM_FIELD, landSquash, mergedPieces, mergePop, ringAt } from './gemMerge.ts';
import { PILL_POP, PILL_SPIN, pillNumberColor, spinAllowed } from '../../ui/gemSpin.ts';

describe('G3 gem field numbers (vault gem spec)', () => {
  it('landing: arc 0 at both ends, bounce flat 0.85 -> tall 1.10 -> 1', () => {
    expect(arcLift(0)).toBe(0);
    expect(arcLift(1)).toBeCloseTo(0);
    expect(arcLift(0.5)).toBeCloseTo(GEM_FIELD.arcH);
    expect(landSquash(0)).toBeCloseTo(0.85);
    expect(landSquash(0.35)).toBeCloseTo(1.1);
    expect(landSquash(1)).toBe(1);
  });
  it('merge pop 0.6 -> 1.15 -> 1, ring grows 0.2 -> 0.5 and fades', () => {
    expect(mergePop(0)).toBeCloseTo(0.6);
    expect(mergePop(0.6)).toBeCloseTo(1.15);
    expect(mergePop(1)).toBe(1);
    expect(ringAt(0)).toEqual({ r: GEM_FIELD.ringFrom, a: 1 });
    expect(ringAt(1).r).toBeCloseTo(GEM_FIELD.ringTo);
    expect(ringAt(1).a).toBe(0);
  });
  it('a merged group shows the greedy split of its sum, at most 3 stones, sum exact (fast-check)', () => {
    expect(mergedPieces(5)).toEqual([5]);
    expect(mergedPieces(10)).toEqual([10]);
    expect(mergedPieces(28)).toEqual([10, 10, 8]);
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5000 }), (n) => {
        const p = mergedPieces(n);
        expect(p.length).toBeLessThanOrEqual(GEM_FIELD.piecesMax);
        expect(p.reduce((a, b) => a + b, 0)).toBe(n);
      }),
    );
  });
  it('clusters within the radius, every gem in exactly one group, and merges far groups past the cap (fast-check)', () => {
    expect(clusterGems([{ x: 0, z: 0, value: 1 }, { x: 0.5, z: 0, value: 1 }, { x: 5, z: 0, value: 1 }], 1, 12)).toEqual([[0, 1], [2]]);
    fc.assert(
      fc.property(
        fc.array(fc.record({ x: fc.integer({ min: 0, max: 40 }), z: fc.integer({ min: 0, max: 40 }), value: fc.constantFrom(1, 5, 10, 50, 100) }), { minLength: 1, maxLength: 40 }),
        fc.integer({ min: 1, max: 12 }),
        (pts, cap) => {
          const groups = clusterGems(pts, GEM_FIELD.radius, cap);
          const all = groups.flat().sort((a, b) => a - b);
          expect(all).toEqual(pts.map((_, i) => i));
          const drawn = groups.reduce((s, g) => s + (g.length === 1 ? 1 : mergedPieces(g.reduce((t, i) => t + pts[i]!.value, 0)).length), 0);
          if (groups.length > 1) expect(drawn).toBeLessThanOrEqual(cap);
        },
      ),
    );
  });
});

describe('G4 the pill catches the stone', () => {
  it('bigger stone = bigger, longer pop; the number flashes butter for 50 and 100, lime below', () => {
    const order = [1, 5, 10, 50, 100] as const;
    for (let i = 1; i < order.length; i++) {
      expect(PILL_POP[order[i]!].scale).toBeGreaterThan(PILL_POP[order[i - 1]!].scale);
      expect(PILL_POP[order[i]!].ms).toBeGreaterThan(PILL_POP[order[i - 1]!].ms);
    }
    expect(PILL_POP[100]).toEqual({ scale: 1.26, ms: 480 });
    expect(pillNumberColor(50)).toBe(pillNumberColor(120));
    expect(pillNumberColor(1)).not.toBe(pillNumberColor(50));
  });
  it('a turn starts at most once per 240 ms (a running turn is never cut)', () => {
    expect(spinAllowed(1000, -Infinity)).toBe(true);
    expect(spinAllowed(1000 + PILL_SPIN.gapMs - 1, 1000)).toBe(false);
    expect(spinAllowed(1000 + PILL_SPIN.gapMs, 1000)).toBe(true);
    expect(PILL_SPIN.frames * PILL_SPIN.framePx).toBe(768); // the baked strips are 768 x 64
  });
});
