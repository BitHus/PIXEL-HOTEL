import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { weekIndexOf } from './cravings.ts';
import { blockedWords } from './net/chatFilter.ts';
import { addSeen } from './seen.ts';
import type { SeenMap } from './types.ts';
import { WEIGH_IN_POOL, weighCmKey, weighInTarget, weighInView, weighPaidKey } from './weighIn.ts';
import { WEIGH_IN_TALK_MAX, weighInTalkLine, weighInTalkLines } from './weighInTalk.ts';

const DAY = 86_400_000;
// A Monday 12:00 UTC, then one view per week of a whole pool cycle.
const T0 = Date.UTC(2026, 11, 14, 12);
const weeks = WEIGH_IN_POOL.length;
const at = (w: number): number => T0 + w * 7 * DAY;

function seenWith(t: number, cm: number, paid: number): SeenMap {
  const w = weekIndexOf(t);
  let s: SeenMap = {};
  if (cm > 0) s = addSeen(s, weighCmKey(w), cm, t);
  if (paid > 0) s = addSeen(s, weighPaidKey(w), paid, t);
  return s;
}

describe('weigh-in talk', () => {
  it('off = nothing to say', () => {
    expect(weighInTalkLines(null)).toEqual([]);
    expect(weighInTalkLine(null, 7)).toBeNull();
  });

  it('every week of a cycle: names this week and next week, short, no money or pressure words', () => {
    for (let w = 0; w < weeks; w++) {
      const v = weighInView({}, at(w))!;
      const lines = weighInTalkLines(v);
      expect(lines.length).toBeGreaterThanOrEqual(3);
      const text = lines.join(' ').toLowerCase();
      expect(text).toContain(weighInTarget(weekIndexOf(at(w))).name.toLowerCase());
      expect(text).toContain(weighInTarget(weekIndexOf(at(w)) + 1).name.toLowerCase());
      for (const l of lines) {
        expect(l.length, l).toBeLessThanOrEqual(WEIGH_IN_TALK_MAX);
        expect(blockedWords(l), l).toEqual([]);
      }
      for (const bad of ['hurry', 'last chance', 'buy', 'gem', 'gold', 'coin', 'price', 'streak']) expect(text.includes(bad), bad).toBe(false);
    }
  });

  it('a best this week adds a line on it; all marks reached says well fished and no next mark', () => {
    const t = at(0);
    const v = weighInView({}, t)!;
    const withBest = weighInTalkLines(weighInView(seenWith(t, v.marks[0]!.cm, 1), t));
    expect(withBest.some((l) => l.startsWith('Your '))).toBe(true);
    const done = weighInTalkLines(weighInView(seenWith(t, v.marks[2]!.cm, 3), t));
    expect(done.some((l) => l.includes('Well fished'))).toBe(true);
    expect(done.some((l) => l.includes('takes the next'))).toBe(false);
  });

  it('the same seed gives the same line, and every line comes from the list', () => {
    const v = weighInView({}, at(1))!;
    const lines = weighInTalkLines(v);
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const l = weighInTalkLine(v, seed);
        expect(l).toBe(weighInTalkLine(v, seed));
        expect(lines).toContain(l);
      }),
    );
  });
});
