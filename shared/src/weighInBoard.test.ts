import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { weekIndexOf } from './cravings.ts';
import { formatWeight } from './fishWeight.ts';
import { addSeen } from './seen.ts';
import { WEIGH_IN_MARKS } from './config.ts';
import { WEIGH_IN_POOL, weighCmKey, weighInTarget, weighInView, weighPaidKey } from './weighIn.ts';
import { PIER_BOARD_MAX, pierBoardText } from './weighInBoard.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 14, 12); // a Monday
const MONEY = /\b(gems?|gold|coins?|tickets?|tokens?|price|pay|buy|sell|hurry|last chance|only)\b/i;

describe('pier board words', () => {
  it('off = a bare board, calm', () => {
    expect(pierBoardText(null)).toBe('Pier board: nothing pinned up this week.');
  });

  it('every week of a cycle: this week, the next mark and next week, short, no money or pressure words', () => {
    for (let w = 0; w < WEIGH_IN_POOL.length; w++) {
      const t = T0 + w * 7 * DAY;
      const v = weighInView({}, t)!;
      const line = pierBoardText(v);
      expect(line.length, line).toBeLessThanOrEqual(PIER_BOARD_MAX);
      expect(line).not.toMatch(MONEY);
      expect(line).toContain(weighInTarget(weekIndexOf(t)).name.toLowerCase());
      expect(line).toContain(formatWeight(v.next!.g));
      expect(line).toContain(weighInTarget(weekIndexOf(t) + 1).name.toLowerCase());
    }
  });

  it('every mark reached: says so and names next week, no weight to chase', () => {
    const wk = weekIndexOf(T0);
    const seen = addSeen(addSeen({}, weighCmKey(wk), 999, T0), weighPaidKey(wk), WEIGH_IN_MARKS.length, T0);
    const v = weighInView(seen, T0)!;
    const line = pierBoardText(v);
    expect(line).toContain('every mark');
    expect(line).toContain(v.nextWeekName.toLowerCase());
    expect(line).not.toContain('Next mark');
  });

  it('any time and any progress: within the cap and free of money words', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 }), fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 200 }), (wks, paid, cm) => {
        const t = T0 + wks * 7 * DAY;
        const wk = weekIndexOf(t);
        let seen = {};
        if (cm > 0) seen = addSeen(seen, weighCmKey(wk), cm, t);
        if (paid > 0) seen = addSeen(seen, weighPaidKey(wk), paid, t);
        const line = pierBoardText(weighInView(seen, t));
        return line.length <= PIER_BOARD_MAX && !MONEY.test(line) && line.startsWith('Pier board');
      }),
    );
  });
});
