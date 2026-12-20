import { describe, expect, it } from 'vitest';
import { createPennantQueue, PENNANT_FOLD_MS, PENNANT_HOLD_MS, PENNANT_UNFURL_MS, type PennantEvent } from './eventPennant.ts';

const ev = (key: string, kind: PennantEvent['kind'] = 'night'): PennantEvent => ({ kind, key, text: `t${key}` });

describe('event pennant queue', () => {
  it('unfurls, holds, folds, then becomes a chip', () => {
    const q = createPennantQueue();
    expect(q.view(0, false)).toBeNull();
    q.push(ev('a'));
    expect(q.view(0, false)?.phase).toBe('unfurl');
    expect(q.view(PENNANT_UNFURL_MS + 10, false)?.phase).toBe('hold');
    expect(q.view(PENNANT_UNFURL_MS + PENNANT_HOLD_MS + 10, false)?.phase).toBe('fold');
    expect(q.view(PENNANT_UNFURL_MS + PENNANT_HOLD_MS + PENNANT_FOLD_MS + 1, false)).toBeNull();
    expect(q.chips().map((c) => c.key)).toEqual(['a']);
  });
  it('FIRST MINUTES 20 DEC: a hold (the guide teaching) keeps a new event waiting, then it shows in full', () => {
    const q = createPennantQueue();
    q.push(ev('mw', 'season'));
    expect(q.view(0, false, true)).toBeNull();
    expect(q.waiting()).toBe(1);
    expect(q.view(60_000, false, true)).toBeNull();
    expect(q.view(70_000, false)?.phase).toBe('unfurl');
    expect(q.waiting()).toBe(0);
    // one already out finishes even when a hold starts
    expect(q.view(70_000 + PENNANT_UNFURL_MS + 10, false, true)?.phase).toBe('hold');
  });
  it('reduced motion has no unfurl or fold', () => {
    const q = createPennantQueue();
    q.push(ev('a'));
    expect(q.view(0, true)?.phase).toBe('hold');
    expect(q.view(PENNANT_HOLD_MS - 1, true)?.phase).toBe('hold');
    expect(q.view(PENNANT_HOLD_MS + 1, true)).toBeNull();
    expect(q.chips()).toHaveLength(1);
  });
  it('dedupes the same event and shows the next one after the first', () => {
    const q = createPennantQueue();
    expect(q.push(ev('a'))).toBe(true);
    expect(q.push(ev('a'))).toBe(false);
    q.push(ev('b', 'cravings'));
    q.view(0, false);
    const total = PENNANT_UNFURL_MS + PENNANT_HOLD_MS + PENNANT_FOLD_MS;
    const v = q.view(total + 5, false);
    expect(v?.event.key).toBe('b');
    expect(v?.phase).toBe('unfurl');
  });
  it('caps the queue and the chips, and clears chips', () => {
    const q = createPennantQueue();
    const ok = [1, 2, 3, 4, 5, 6].map((n) => q.push(ev(String(n))));
    expect(ok.filter(Boolean)).toHaveLength(4);
    let t = 0;
    for (let i = 0; i < 5; i++) {
      q.view(t, true);
      t += PENNANT_HOLD_MS + 1;
    }
    expect(q.chips().length).toBeLessThanOrEqual(3);
    q.clearChips();
    expect(q.chips()).toHaveLength(0);
  });
});
