import { describe, expect, it } from 'vitest';
import type { MidwinterStallRow } from '@pixel-hotel/shared';
import { firstWinterDecor, midwinterGoal } from './midwinterGoal.ts';

const row = (id: string, price: number, left = 2): MidwinterStallRow =>
  ({ id, kind: 'furniture', name: id, price, left, stock: 2, bought: 2 - left, rank: 'common', canBuy: false });
const stall = { open: true, tickets: 10, rows: [row('post', 100), row('stand', 20), row('pot', 40)] };

describe('Show affordable tavern decor', () => {
  const stand = { ...row('stand', 20), canBuy: true };
  const sprigs = { ...row('sprigs', 30), canBuy: true };
  const ready = { open: true, tickets: 30, rows: [sprigs, stand, row('post', 100)] };
  it('shows the lowest price at 20 and leaves the chosen goal and stall order alone', () => {
    expect(firstWinterDecor({ ...ready, tickets: 19 })).toBeUndefined();
    expect(firstWinterDecor({ ...ready, tickets: 20 })).toBe(stand);
    expect(firstWinterDecor(ready)).toBe(stand);
    expect(midwinterGoal(ready, 'post')?.id).toBe('post');
    expect(ready.rows[0]).toBe(sprigs);
  });
  it('skips sold out or unavailable pieces and never offers clothing or a closed stall', () => {
    expect(firstWinterDecor({ ...ready, rows: [{ ...stand, left: 0 }, sprigs] })).toBe(sprigs);
    expect(firstWinterDecor({ ...ready, rows: [row('stand', 20), { ...sprigs, kind: 'clothing' }] })).toBeUndefined();
    expect(firstWinterDecor({ ...ready, open: false })).toBeUndefined();
  });
});

describe('Midwinter ticket goal', () => {
  it('starts on the lowest available price without reordering the stall', () => {
    expect(midwinterGoal(stall)).toMatchObject({ id: 'stand', progress: 0.5 });
    expect(stall.rows.map(r => r.id)).toEqual(['post', 'stand', 'pot']);
  });

  it('tracks a chosen item as tickets change, including the final ticket', () => {
    expect(midwinterGoal(stall, 'post')?.text).toContain('90 more tickets');
    expect(midwinterGoal({ ...stall, tickets: 99 }, 'post')?.text).toContain('1 more ticket.');
  });

  it('previews the balance after one trade without counting every copy', () => {
    const ready = { ...stall, rows: [{ ...row('stand', 20), canBuy: true }] };
    expect(midwinterGoal({ ...ready, tickets: 20 })?.text).toContain('0 tickets left');
    const spare = midwinterGoal({ ...ready, tickets: 21 });
    expect(spare?.progress).toBe(1);
    expect(spare?.text).toContain('1 ticket left');
  });

  it('moves on after the last copy, and stops when sold out or closed', () => {
    const rows = [row('stand', 20, 0), row('pot', 40, 1)];
    expect(midwinterGoal({ ...stall, rows }, 'stand')?.id).toBe('pot');
    expect(midwinterGoal({ ...stall, rows: [row('stand', 20, 0)] })).toBeNull();
    expect(midwinterGoal({ ...stall, open: false })).toBeNull();
  });
});
