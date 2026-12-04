// LF3 + RJ1-RJ3: the gem beat's pure numbers.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  BEAT_CLINKS_MAX, BEAT_SPRITES_MAX, beatPieces, bendOf, BIG_BEAT_GAP_MS, classifyBeat, countUpMs, countUpValue, FULL_BEAT_GAP_MS, joinBeat,
  LADDER_MAX, ladderStep, landingClink, newBeatMemo, pillKick, scatterOf,
} from './gemBeat.ts';

const vals = (k: 'big' | 'full' | 'small', a: number, air = 0): number[] => beatPieces(k, a, air).map((p) => p.value);

describe('GS1 gem sizes: the payment split into sized gems', () => {
  it('splits greedily, largest first (owner: 6 = one 5 + one 1)', () => {
    expect(vals('full', 0)).toEqual([]);
    expect(vals('full', 1)).toEqual([1]);
    expect(vals('full', 3)).toEqual([1, 1, 1]);
    expect(vals('full', 6)).toEqual([5, 1]);
    expect(vals('full', 12)).toEqual([5, 5, 1, 1]);
    expect(vals('full', 30)).toEqual([25, 5]);
    expect(vals('big', 120)).toEqual([100, 5, 5, 5, 5]);
    expect(beatPieces('full', 6, 0).map((p) => p.denom)).toEqual([5, 1]);
  });
  it('a long split is capped at 8 pieces, the last one carries the rest', () => {
    const p = beatPieces('full', 24, 0);
    expect(p.map((x) => x.value)).toEqual([5, 5, 5, 5, 1, 1, 1, 1]);
    const q = beatPieces('full', 49, 0);
    expect(q).toHaveLength(8);
    expect(q.slice(0, 7).map((x) => x.value)).toEqual([25, 5, 5, 5, 5, 1, 1]);
    expect(q[7]).toEqual({ value: 2, denom: 1 });
  });
  it('a small beat sends one piece in the look of its largest denomination', () => {
    expect(beatPieces('small', 50, 0)).toEqual([{ value: 50, denom: 25 }]);
  });
  it('pieces always add up to the amount; the air never holds more than 16 sprites', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.constantFrom('big', 'full', 'small') as fc.Arbitrary<'big' | 'full' | 'small'>, fc.integer({ min: 1, max: 5000 })), { maxLength: 30 }), (pays) => {
        let air = 0;
        for (const [k, a] of pays) {
          const p = beatPieces(k, a, air);
          if (p.length > 0) expect(p.reduce((s, x) => s + x.value, 0)).toBe(a);
          expect(p.length).toBeLessThanOrEqual(BEAT_SPRITES_MAX);
          air += p.length;
          expect(air).toBeLessThanOrEqual(BEAT_SPRITES_MAX * 2);
        }
      }),
    );
  });
  it('scatter stays 16-28 px; bends stay within 20 %', () => {
    for (let n = 1; n <= 8; n++) {
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(scatterOf(i, n).x, scatterOf(i, n).y);
        expect(d).toBeGreaterThanOrEqual(15);
        expect(d).toBeLessThanOrEqual(29);
        expect(Math.abs(bendOf(i))).toBeLessThanOrEqual(0.2);
      }
    }
  });
});

describe('RJ1 count-up', () => {
  it('300 / 500 / 700 / 900 ms by size', () => {
    expect(countUpMs(5)).toBe(300);
    expect(countUpMs(42)).toBe(500);
    expect(countUpMs(420)).toBe(700);
    expect(countUpMs(4200)).toBe(900);
    expect(countUpMs(99999)).toBe(900);
  });
  it('ends exactly on the true total, whole numbers, never back, never past (fast-check)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100000 }), fc.integer({ min: 0, max: 5000 }), (from, diff) => {
        const to = from + diff;
        expect(countUpValue(from, to, 0)).toBe(from);
        expect(countUpValue(from, to, 1)).toBe(to);
        let last = from;
        for (let k = 0; k <= 1.0001; k += 0.05) {
          const v = countUpValue(from, to, k);
          expect(Number.isInteger(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(last);
          expect(v).toBeLessThanOrEqual(to);
          last = v;
        }
      }),
    );
  });
  it('pill kick: first landing 1.18 / big 1.25, later ones 1.06', () => {
    expect(pillKick('full', true).scale).toBe(1.18);
    expect(pillKick('big', true).scale).toBe(1.25);
    expect(pillKick('big', false).scale).toBe(1.06);
    expect(pillKick('small', true).scale).toBe(1.06);
  });
});

describe('RJ2 anti-fatigue', () => {
  it('the first payment of a session is big; the next quick one is small (one full beat per 400 ms)', () => {
    const m = newBeatMemo();
    expect(classifyBeat(m, 8, 1000)).toBe('big');
    expect(classifyBeat(m, 8, 1000 + FULL_BEAT_GAP_MS - 1)).toBe('small');
    expect(classifyBeat(m, 8, 1000 + 2 * FULL_BEAT_GAP_MS)).toBe('full');
  });
  it('a big sum (3x the median) is big, but never two big beats within 3 s', () => {
    const m = newBeatMemo();
    classifyBeat(m, 8, 0);
    classifyBeat(m, 8, 5000);
    classifyBeat(m, 8, 10000);
    expect(classifyBeat(m, 30, 15000)).toBe('big');
    expect(classifyBeat(m, 90, 15000 + BIG_BEAT_GAP_MS - 500)).toBe('full');
    expect(classifyBeat(m, 300, 15000 + BIG_BEAT_GAP_MS + 500)).toBe('big');
  });
  it('a routine streak (5th payment inside 30 s) drops to small; a streak end is big', () => {
    const m = newBeatMemo();
    const kinds = [0, 1, 2, 3, 4, 5].map((i) => classifyBeat(m, 8, 3500 + i * 1000));
    expect(kinds.slice(4)).toEqual(['small', 'small']);
    expect(classifyBeat(m, 8, 12000, true)).toBe('big');
  });
  it('money joins the newest beat within 600 ms or when 4 are in the air', () => {
    expect(joinBeat([], 0)).toBe(-1);
    expect(joinBeat([100], 650)).toBe(0);
    expect(joinBeat([100], 800)).toBe(-1);
    expect(joinBeat([0, 1, 2, 3], 5000)).toBe(3);
  });
  it('pitch ladder: +1 semitone per payment within 1.2 s, cap +7, back to 0 after a quiet 1.2 s', () => {
    const l = { step: 0, lastAt: null as number | null };
    expect(ladderStep(l, 0)).toBe(0);
    let s = 0;
    for (let i = 1; i <= 10; i++) s = ladderStep(l, i * 500);
    expect(s).toBe(LADDER_MAX);
    expect(ladderStep(l, 5000 + 1300)).toBe(0);
  });
  it('clinks: at most 6 per beat, alternate +-1 semitone, -2 dB per ladder step', () => {
    expect(landingClink(0, 0)).toEqual({ semis: 0, gain: 1 });
    expect(landingClink(3, 1)!.semis).toBe(4);
    expect(landingClink(3, 2)!.semis).toBe(2);
    expect(landingClink(5, 0)!.gain).toBeCloseTo(10 ** (-10 / 20));
    expect(landingClink(0, BEAT_CLINKS_MAX)).toBeNull();
  });
});
