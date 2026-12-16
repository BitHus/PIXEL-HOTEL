import { describe, expect, it } from 'vitest';
import { firstGuestHint, firstGuestWaiting } from './firstGuestWait.ts';

const view = (guests: { phase: string; order: unknown }[], renown = 0, tray: unknown[] = []) => ({ open: true, guests, tray, renown: { renown } });

describe('firstGuestWaiting (LS3)', () => {
  it('points to CLOSED until reopening, without hiding an order or delivery', () => {
    const closed = { ...view([]), open: false };
    expect(firstGuestHint('pour', true, closed)).toEqual({ line: 'Tap CLOSED to let your first guest in', short: 'Tap CLOSED to open' });
    expect(firstGuestHint('pour', true, view([]))?.short).toBe('Wait for a guest');
    expect(firstGuestHint('pour', true, { ...closed, guests: [{ phase: 'order', order: { item: 'root_ale' } }] })).toBeNull();
    expect(firstGuestHint('pour', true, { ...closed, tray: [{}] })).toBeNull();
    expect(firstGuestHint('pour', false, closed)).toBeNull();
  });
  it('the pour step waits while no guest has ordered in a new tavern', () => {
    expect(firstGuestWaiting('pour', true, view([]))).toBe(true);
    expect(firstGuestWaiting('pour', true, view([{ phase: 'to_seat', order: null }, { phase: 'settle', order: null }]))).toBe(true);
  });
  it('an order ends the wait', () => {
    expect(firstGuestWaiting('pour', true, view([{ phase: 'order', order: { item: 'root_ale' } }]))).toBe(false);
  });
  it('never after a serve, with a mug on the tray, outside the tavern, on another step or with no view yet', () => {
    expect(firstGuestWaiting('pour', true, view([], 10))).toBe(false);
    expect(firstGuestWaiting('pour', true, view([], 0, [{}]))).toBe(false);
    expect(firstGuestWaiting('pour', false, view([]))).toBe(false);
    expect(firstGuestWaiting('brew', true, view([]))).toBe(false);
    expect(firstGuestWaiting('pour', true, null)).toBe(false);
  });
});
