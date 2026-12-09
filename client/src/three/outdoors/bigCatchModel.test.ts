import { BIG_CATCH_PULLS_PER_S, type BigCatchView } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import {
  BIG_CATCH_FLUSH_MS, bigCatchCard, bigCatchClaimDue, bigCatchExtras, bigCatchPollMs, bigCatchReportDue, bigCatchSource, newPullBatch,
  pullFlush, pullPress, pullRelease,
} from './bigCatchModel.ts';

const view = (o: Partial<BigCatchView> = {}): BigCatchView => ({
  day: 1, have: 12, goal: 40, phase: 'filling', endsAt: null, bar: 0, full: 100, myPulls: 0, minPulls: 5, reelers: 0, ...o,
});

describe('big catch client model', () => {
  it('online only when signed in and the server said on', () => {
    expect(bigCatchSource(true, true)).toBe('online');
    expect(bigCatchSource(true, false)).toBe('solo');
    expect(bigCatchSource(true, null)).toBe('solo');
    expect(bigCatchSource(false, true)).toBe('solo');
  });
  it('polls faster while the Old One is up', () => {
    expect(bigCatchPollMs('rising', 'online')).toBeLessThan(bigCatchPollMs('filling', 'online'));
  });
  it('card words per phase', () => {
    expect(bigCatchCard(view(), 0, false).text).toContain('12 of 40');
    const r = bigCatchCard(view({ phase: 'rising', endsAt: 65_000, bar: 50, myPulls: 5 }), 0, false);
    expect(r.reel).toBe(true);
    expect(r.text).toContain('1:05 left');
    expect(r.text).toContain('helping');
    expect(r.fill).toBe(0.5);
    expect(bigCatchCard(view({ phase: 'landed', myPulls: 9 }), 0, true).text).toContain('in your bag');
    expect(bigCatchCard(view({ phase: 'landed', myPulls: 0 }), 0, false).text).toContain('tomorrow');
    expect(bigCatchCard(view({ phase: 'gone' }), 0, false).reel).toBe(false);
    expect(bigCatchExtras(view())).toEqual({ have: 12, goal: 40 });
    expect(bigCatchExtras(null)).toBeNull();
  });
  it('report only a grown total; claim only once landed and helped', () => {
    expect(bigCatchReportDue(0, null, 1)).toBe(false);
    expect(bigCatchReportDue(2, null, 1)).toBe(true);
    expect(bigCatchReportDue(2, { day: 1, total: 2 }, 1)).toBe(false);
    expect(bigCatchReportDue(2, { day: 0, total: 9 }, 1)).toBe(true);
    expect(bigCatchClaimDue(view({ phase: 'landed', myPulls: 5 }), false)).toBe(true);
    expect(bigCatchClaimDue(view({ phase: 'landed', myPulls: 5 }), true)).toBe(false);
    expect(bigCatchClaimDue(view({ phase: 'landed', myPulls: 4 }), false)).toBe(false);
    expect(bigCatchClaimDue(view({ phase: 'rising', myPulls: 50 }), false)).toBe(false);
  });
  it('a held Reel earns PULLS_PER_S a second, sent once a second; a tap sends one', () => {
    let b = pullPress(newPullBatch(0), 0);
    let f = pullFlush(b, 500);
    expect(f.batch).toBe(0);
    f = pullFlush(f.state, BIG_CATCH_FLUSH_MS);
    expect(f.batch).toBe(1 + BIG_CATCH_PULLS_PER_S);
    b = pullRelease(f.state, 1100);
    f = pullFlush(b, 2500);
    expect(f.batch).toBe(0);
    b = pullRelease(pullPress(f.state, 3000), 3050);
    expect(pullFlush(b, 4000).batch).toBe(1);
  });
});
