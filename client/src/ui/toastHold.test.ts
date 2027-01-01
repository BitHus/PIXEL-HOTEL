import { describe, expect, it, vi } from 'vitest';
import { HOLD_MAX, holdPush, holdToasts, onToastHold, toastsHeld, type HeldToast } from './toastHold.ts';

const t = (key: string, hasAction = false): HeldToast<string> => ({ key, hasAction, item: key });

describe('toast hold', () => {
  it('keeps every distinct action when a blocked panel fills the queue', () => {
    const offers = Array.from({ length: HOLD_MAX + 1 }, (_, i) => t(String(i), true));
    const queue = offers.reduce<HeldToast<string>[]>((q, offer) => holdPush(q, offer), []);
    expect(queue).toEqual(offers);
    expect(holdPush(queue, t('Saved'))).toEqual(offers);
    expect(holdPush(queue, t('0', true))).toEqual([...offers.slice(1), offers[0]]);
  });
  it('keeps the order, once per line, and drops the oldest plain line past the limit', () => {
    let q: HeldToast<string>[] = [];
    for (const k of ['a', 'b', 'a']) q = holdPush(q, t(k));
    expect(q.map((x) => x.key)).toEqual(['b', 'a']);
    q = [t('act', true)];
    for (let i = 0; i < HOLD_MAX + 1; i++) q = holdPush(q, t(`n${i}`));
    expect(q).toHaveLength(HOLD_MAX);
    expect(q[0]!.key).toBe('act');
    expect(q.at(-1)!.key).toBe(`n${HOLD_MAX}`);
  });
  it('holds until the last holder lets go', () => {
    const l = vi.fn();
    onToastHold(l);
    const a = {};
    const b = {};
    holdToasts(a, true);
    holdToasts(b, true);
    holdToasts(a, false);
    expect(toastsHeld()).toBe(true);
    holdToasts(b, false);
    holdToasts(b, false);
    expect(toastsHeld()).toBe(false);
    expect(l.mock.calls).toEqual([[true], [false]]);
  });
});
