import { describe, expect, it } from 'vitest';
import { firstGuestWaiting } from './firstGuestWait.ts';

const view = (guests: { phase: string; order: unknown }[], renown = 0, tray: unknown[] = []) => ({ guests, tray, renown: { renown } });

describe('firstGuestWaiting (LS3)', () => {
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
