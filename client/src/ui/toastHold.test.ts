import { describe, expect, it, vi } from 'vitest';
import { HOLD_MAX, holdPush, holdToasts, onToastHold, toastsHeld, type HeldToast } from './toastHold.ts';

const t = (key: string, hasAction = false): HeldToast<string> => ({ key, hasAction, item: key });

describe('toast hold', () => {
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
