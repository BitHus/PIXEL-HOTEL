import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { carnivalBestLine, carnivalWinScore } from './carnivalGames.ts';
import { CARNIVAL_GAME_IDS } from './carnivalGrounds.ts';
import { weekIndexOf, weekStartMs } from './cravings.ts';
import { MINIGAME_BEST_MAX, cleanScore, dartsBestLine, dartsEndLine, recordBests, weekBestAt } from './minigameBests.ts';

// Friday 18 Dec 2026 12:00 UTC; the next Monday 00:00 UTC starts a new week.
const FRI = Date.UTC(2026, 11, 18, 12);
const NEXT_MON = Date.UTC(2026, 11, 21, 0);

describe('minigame bests (FUN 19 Dec)', () => {
  it('a week starts Monday 00:00 UTC', () => {
    expect(weekIndexOf(NEXT_MON)).toBe(weekIndexOf(FRI) + 1);
    expect(weekIndexOf(NEXT_MON - 1)).toBe(weekIndexOf(FRI));
    expect(weekStartMs(weekIndexOf(FRI))).toBe(Date.UTC(2026, 11, 14, 0));
  });

  it('the first score sets both bests; a lower one sets none', () => {
    const a = recordBests(0, null, 72, FRI);
    expect(a).toEqual({ allTime: 72, week: { week: weekIndexOf(FRI), best: 72 }, newAllTime: true, newWeek: true });
    const b = recordBests(a.allTime, a.week, 40, FRI);
    expect(b).toEqual({ allTime: 72, week: a.week, newAllTime: false, newWeek: false });
  });

  it('a new week starts empty: a lower score is the best of the week, not of all time', () => {
    const a = recordBests(0, null, 90, FRI);
    expect(weekBestAt(a.week, NEXT_MON)).toBe(0);
    const b = recordBests(a.allTime, a.week, 50, NEXT_MON);
    expect(b.newWeek).toBe(true);
    expect(b.newAllTime).toBe(false);
    expect(b.week).toEqual({ week: weekIndexOf(NEXT_MON), best: 50 });
    expect(b.allTime).toBe(90);
  });

  it('a score of 0 or not a number never sets a best', () => {
    expect(recordBests(0, null, 0, FRI).newAllTime).toBe(false);
    expect(recordBests(0, null, Number.NaN, FRI).newWeek).toBe(false);
    expect(cleanScore(Number.POSITIVE_INFINITY)).toBe(0);
    expect(cleanScore(-5)).toBe(0);
    expect(cleanScore(12.9)).toBe(12);
  });

  it('property: bests never go down and stay in range; the week best never beats the all-time best', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: -10, max: 2000 }), fc.integer({ min: 0, max: 60 * 86_400_000 })), { maxLength: 30 }), (rounds) => {
        let all = 0;
        let week = null as ReturnType<typeof recordBests>['week'] | null;
        let t = FRI;
        for (const [score, dt] of rounds) {
          t += dt;
          const r = recordBests(all, week, score, t);
          expect(r.allTime).toBeGreaterThanOrEqual(all);
          expect(r.allTime).toBeLessThanOrEqual(MINIGAME_BEST_MAX);
          expect(r.week.best).toBeLessThanOrEqual(r.allTime);
          expect(r.week.best).toBeGreaterThanOrEqual(weekBestAt(week, t));
          all = r.allTime;
          week = r.week;
        }
      }),
    );
  });

  it('the darts lines', () => {
    expect(dartsBestLine(0, 0)).toContain('No round');
    expect(dartsBestLine(90, 0)).toBe('This week: no round yet. Best ever: 90 points.');
    expect(dartsBestLine(90, 60)).toBe('This week: 60 points. Best ever: 90 points.');
    expect(dartsEndLine(95, recordBests(90, null, 95, FRI))).toContain('new best ever');
    expect(dartsEndLine(50, recordBests(90, null, 50, FRI))).toContain('Best of the week');
    expect(dartsEndLine(20, recordBests(90, { week: weekIndexOf(FRI), best: 50 }, 20, FRI))).toBe("Round over: 20 points. This week's best is 50.");
  });

  it('the booth best line: none for the claw, a calm line before the first round, a token hint once the best would win', () => {
    expect(carnivalBestLine('claw', 5)).toBeNull();
    for (const g of CARNIVAL_GAME_IDS) {
      if (g === 'claw') continue;
      // An all-miss round and an unplayed game both have a best of zero.
      expect(carnivalBestLine(g, 0)).toBe('No personal best yet.');
      expect(carnivalBestLine(g, carnivalWinScore(g) - 1)).not.toContain('token');
      expect(carnivalBestLine(g, carnivalWinScore(g))).toContain('would win a token');
    }
    expect(carnivalBestLine('mug_tower', 7)).toBe('Your best: a tower of 7 mugs.');
  });
});
