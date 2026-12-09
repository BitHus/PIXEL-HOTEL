import { DOORS_OFF_WAIT_MS, DOORS_POLL_MS, LIVE_DOORS_GAP_MS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { applyDoors, doorsAskDue, newDoorsState, todayExtrasOf } from './openDoorsModel.ts';

describe('open doors model', () => {
  it('asks only as a member in the square or the Grand Hotel entrance, at the poll pace (faster while a list is open)', () => {
    const s = newDoorsState();
    expect(doorsAskDue(s, { member: false, joined: 'square', now: 0, wanted: true })).toBe(false);
    expect(doorsAskDue(s, { member: true, joined: null, now: 0, wanted: true })).toBe(false);
    expect(doorsAskDue(s, { member: true, joined: 'room:ann', now: 0, wanted: true })).toBe(false);
    expect(doorsAskDue(s, { member: true, joined: 'hotel', now: 0, wanted: false })).toBe(true);
    const asked = { ...s, askedAt: 1000 };
    expect(doorsAskDue(asked, { member: true, joined: 'square', now: 1000 + LIVE_DOORS_GAP_MS, wanted: false })).toBe(false);
    expect(doorsAskDue(asked, { member: true, joined: 'square', now: 1000 + LIVE_DOORS_GAP_MS, wanted: true })).toBe(true);
    expect(doorsAskDue(asked, { member: true, joined: 'square', now: 1000 + DOORS_POLL_MS, wanted: false })).toBe(true);
  });

  it('an answer off waits; rows are checked again; Today extras only while on', () => {
    const off = applyDoors(newDoorsState(), { on: false, rows: [{ name: 'Ann', inside: 1 }] }, 500);
    expect(off.rows).toEqual([]);
    expect(doorsAskDue(off, { member: true, joined: 'square', now: 500 + DOORS_OFF_WAIT_MS - 1, wanted: true })).toBe(false);
    expect(todayExtrasOf(off, 0)).toEqual({});
    const on = applyDoors(newDoorsState(), { on: true, rows: [{ name: 'Ann', inside: 1, username: 'ann' }, { name: '<x>', inside: 1 }] }, 0);
    expect(on.rows).toEqual([{ name: 'Ann', inside: 1 }]);
    expect(todayExtrasOf(on, 3)).toEqual({ doorsOpen: 1, playersAround: 3 });
    expect(todayExtrasOf(newDoorsState(), 2)).toEqual({ playersAround: 2 });
  });
});
