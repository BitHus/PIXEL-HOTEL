// LF3 + RJ1-RJ3: the gem beat's pure numbers.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  BEAT_CLINKS_MAX, BEAT_SPRITES_MAX, beatPieces, bendOf, BIG_BEAT_GAP_MS, classifyBeat, countUpMs, countUpValue, FULL_BEAT_GAP_MS, joinBeat,
  LADDER_MAX, ladderStep, landingClink, newBeatMemo, pillKick, scatterOf, BEAT_CLEAN_MS, BEAT_FLY_MAX_MS, beatEndMs, beatPopAt, FLY_GEM_PX, planBeat,
  POP_FADE_MS, POP_IN_MS, POP_LIFT_PX, POP_MS, POP_RISE_PX, beatSource, SOURCE_INSET_PX, SOURCE_NEAR_PX,
} from './gemBeat.ts';
import { flyMs } from './moneyChips.ts';

const vals = (k: 'big' | 'full' | 'small', a: number, air = 0): number[] => beatPieces(k, a, air).map((p) => p.value);

describe('GS1 gem sizes: the payment split into sized gems', () => {
  it('splits greedily, largest first (owner: 6 = one 5 + one 1)', () => {
    expect(vals('full', 0)).toEqual([]);
    expect(vals('full', 1)).toEqual([1]);
    expect(vals('full', 3)).toEqual([1, 1, 1]);
    expect(vals('full', 6)).toEqual([5, 1]);
    expect(vals('full', 12)).toEqual([10, 1, 1]);
    expect(vals('full', 30)).toEqual([10, 10, 10]);
    expect(vals('big', 120)).toEqual([100, 10, 10]);
    expect(beatPieces('full', 6, 0).map((p) => p.denom)).toEqual([5, 1]);
  });
  it('a long split is capped at 8 pieces, the last one carries the rest', () => {
    const p = beatPieces('full', 24, 0);
    expect(p.map((x) => x.value)).toEqual([10, 10, 1, 1, 1, 1]);
    const q = beatPieces('full', 49, 0);
    expect(q).toHaveLength(8);
    expect(q.slice(0, 7).map((x) => x.value)).toEqual([10, 10, 10, 10, 5, 1, 1]);
    expect(q[7]).toEqual({ value: 2, denom: 1 });
  });
  it('a small beat sends one piece in the look of its largest denomination', () => {
    expect(beatPieces('small', 50, 0)).toEqual([{ value: 50, denom: 50 }]);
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
  it('G4: 250 / 370 / 490 / 600 ms by size, never longer', () => {
    expect(countUpMs(5)).toBe(250);
    expect(countUpMs(42)).toBe(370);
    expect(countUpMs(420)).toBe(490);
    expect(countUpMs(4200)).toBe(600);
    expect(countUpMs(99999)).toBe(600);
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

describe('GB1 the gem beat reads (tester 4 Dec day #3)', () => {
  const from = { x: 120, y: 400 };
  it('every flying gem is 22-28 px and wears its own size (bigger gem, bigger sprite)', () => {
    const plan = planBeat('big', 166, 0, from)!;
    expect(plan.sprites.map((s) => s.denom)).toEqual([100, 50, 10, 5, 1]);
    for (const s of plan.sprites) {
      expect(s.px).toBe(FLY_GEM_PX[s.denom]);
      expect(s.px).toBeGreaterThanOrEqual(22);
      expect(s.px).toBeLessThanOrEqual(28);
    }
    const px = [1, 5, 10, 50, 100].map((d) => FLY_GEM_PX[d as 1]);
    expect([...px].sort((a, b) => a - b)).toEqual(px);
  });

  it('ONE "+N" pop per beat, above the payer, saying the whole amount', () => {
    fc.assert(
      fc.property(fc.constantFrom('big', 'full', 'small'), fc.integer({ min: 1, max: 5000 }), (k, a) => {
        const plan = planBeat(k as 'full', a, 0, from)!;
        expect(plan.pop).toEqual({ x: 120, y: 400 - POP_LIFT_PX, text: `+${a}` });
        expect(plan.sprites.reduce((n, s) => n + s.value, 0)).toBe(a);
      }),
    );
    expect(planBeat('full', 0, 0, from)).toBeNull();
  });

  it('the burst scatters round the payer and launches in stagger; a small beat has no burst', () => {
    const plan = planBeat('full', 17, 0, from)!;
    expect(plan.sprites.map((s) => s.launchMs)).toEqual([120, 160, 200, 240]);
    for (const s of plan.sprites) expect(Math.hypot(s.sx, s.sy)).toBeGreaterThanOrEqual(15);
    const small = planBeat('small', 12, 0, from)!;
    expect(small.sprites).toHaveLength(1);
    expect(small.sprites[0]).toMatchObject({ sx: 0, sy: 0, launchMs: 0, value: 12 });
  });

  it('everything is gone within BEAT_CLEAN_MS (1.2 s), even 8 sprites at the longest flight', () => {
    expect(BEAT_FLY_MAX_MS).toBeGreaterThanOrEqual(760);
    expect(POP_MS).toBeLessThanOrEqual(BEAT_CLEAN_MS);
    fc.assert(
      fc.property(fc.constantFrom('big', 'full', 'small'), fc.integer({ min: 1, max: 100_000 }), fc.integer({ min: 0, max: 5000 }), (k, a, dist) => {
        const plan = planBeat(k as 'full', a, 0, from)!;
        expect(beatEndMs(plan, () => flyMs(dist))).toBeLessThanOrEqual(BEAT_CLEAN_MS);
      }),
    );
  });

  it('the pop fades in over 120 ms, holds, fades out over its last 600 ms and is gone at the end', () => {
    expect(beatPopAt(0).opacity).toBe(0);
    expect(beatPopAt(POP_IN_MS).opacity).toBe(1);
    expect(beatPopAt(POP_IN_MS).scale).toBeCloseTo(1.1);
    expect(beatPopAt(POP_MS - POP_FADE_MS).opacity).toBe(1);
    expect(beatPopAt(POP_MS - POP_FADE_MS / 2).opacity).toBeCloseTo(0.5);
    expect(beatPopAt(POP_MS).opacity).toBe(0);
    expect(beatPopAt(POP_MS).dy).toBeCloseTo(-POP_RISE_PX);
  });
});

describe('GB1 a payer at the screen edge still gets its beat', () => {
  it('on screen = itself, just outside = pulled in, far = no flight', () => {
    expect(beatSource({ x: 200, y: 400 }, 412, 915)).toEqual({ x: 200, y: 400 });
    expect(beatSource({ x: -19, y: 391 }, 412, 915)).toEqual({ x: SOURCE_INSET_PX, y: 391 });
    expect(beatSource({ x: 500, y: 2 }, 412, 915)).toEqual({ x: 412 - SOURCE_INSET_PX, y: SOURCE_INSET_PX + POP_LIFT_PX });
    expect(beatSource({ x: -SOURCE_NEAR_PX - 1, y: 300 }, 412, 915)).toBeNull();
    expect(beatSource({ x: Number.NaN, y: 300 }, 412, 915)).toBeNull();
  });
});
