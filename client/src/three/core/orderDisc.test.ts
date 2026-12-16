import { describe, expect, it } from 'vitest';
import { orderDiscGuest } from './inputRouter3d.ts';
import { MARK, markThing } from './worldMarks.ts';
import { pourPasses } from '../tavern/pourPass.ts';

describe('tavern order disc taps', () => {
  const first = { thing: markThing('guest', -1), x: 120, y: 180, tappable: true };
  const next = { ...first, thing: markThing('guest', -2), x: 139 };
  it('uses the nearer drawn disc even when the guest touch boxes overlap', () => {
    const at = { x: 131, y: 180 };
    expect(orderDiscGuest(at, [first, next])).toBe(-2);
    expect(orderDiscGuest(at, [next, first])).toBe(-2);
    expect(orderDiscGuest(first, [next, first])).toBe(-1);
  });
  it('leaves nearby floor, hidden marks, furniture and the corners of the square touch box alone', () => {
    const r = MARK.orderRim / 2;
    expect(orderDiscGuest({ x: first.x + r, y: first.y }, [first])).toBe(-1);
    expect(orderDiscGuest({ x: first.x + r, y: first.y + r }, [first])).toBeNull();
    expect(orderDiscGuest(first, [])).toBeNull();
    expect(orderDiscGuest(first, [{ ...first, tappable: false }, { ...first, thing: markThing('item', 1) }])).toBeNull();
  });
  it('keeps the waited guest with the pour and passes a different disc through', () => {
    const target = (at: typeof first) => ({ kind: 'guest' as const, id: orderDiscGuest(at, [first, next])! });
    expect(pourPasses(target(first), -1, 0)).toBe(false);
    expect(pourPasses(target(next), -1, 0)).toBe(true);
  });
});
