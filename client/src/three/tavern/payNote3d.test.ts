import { describe, expect, it } from 'vitest';
import type { Guest } from '@pixel-hotel/shared';
import { PayNoteMemo, payNoteText } from './payNote3d.ts';

const guest = (extra?: { menu: number; seat: number }): Guest =>
  ({ id: -1, x: 100, y: 100, seat: { uid: 5, index: 0 }, order: { item: 'ale', price: 5, coins: 8, extra } }) as unknown as Guest;

describe('pay note', () => {
  it('words the split', () => {
    expect(payNoteText({ menu: 2, seat: 0 })).toBe('(+2 menu)');
    expect(payNoteText({ menu: 1, seat: 1 })).toBe('(+1 menu, +1 seat)');
    expect(payNoteText(undefined)).toBe('');
  });
  it('remembers the split of a seated order and gives it once at the table spot', () => {
    const m = new PayNoteMemo();
    m.observe([guest({ menu: 2, seat: 0 })]);
    expect(m.take({ x: 400, y: 400 })).toBe('');
    expect(m.take({ x: 110, y: 120 })).toBe('(+2 menu)');
    expect(m.take({ x: 110, y: 120 })).toBe('');
  });
  it('forgets a seat whose new order has no bonus', () => {
    const m = new PayNoteMemo();
    m.observe([guest({ menu: 1, seat: 0 })]);
    m.observe([guest()]);
    expect(m.take({ x: 100, y: 100 })).toBe('');
  });
});
