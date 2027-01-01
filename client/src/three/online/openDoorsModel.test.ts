import { DOORS_OFF_WAIT_MS, DOORS_POLL_MS, LIVE_DOORS_GAP_MS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { applyDoors, doorsAskDue, listedHere, newDoorsState, recentVisit, roomDoors, todayExtrasOf, visitAgain } from './openDoorsModel.ts';

describe('open doors model', () => {
  it('visitors and landings may use the last listing for two minutes from the answer, never from a later request', () => {
    const rows = [{ name: 'Ann', inside: 3 }];
    const doors = { ...applyDoors(newDoorsState(), { on: true, rows }, 500), askedAt: 2500 };
    const context = { member: 'Lou', connected: true, joined: 'room:ann' as const, visiting: true, until: 0, now: 120499, recent: recentVisit('Lou', 'Ann') };
    expect(roomDoors(doors, context)).toMatchObject({ rows, stale: true, again: null });
    expect(roomDoors(doors, { ...context, now: 120500 })).toMatchObject({ rows: [], stale: false });
    expect(roomDoors(doors, { ...context, visiting: false }).rows).toEqual([]);
    const upstairs = { ...context, visiting: false, landing: true, joined: null };
    expect(roomDoors(doors, upstairs)).toMatchObject({ rows, stale: true, again: null });
    expect(roomDoors(doors, { ...upstairs, now: 120500 }).rows).toEqual([]);
    expect(roomDoors(doors, { ...upstairs, connected: false }).rows).toEqual([]);
    expect(roomDoors(doors, { ...upstairs, member: null }).rows).toEqual([]);
    expect(roomDoors(doors, { ...context, member: null }).rows).toEqual([]);
    expect(roomDoors(doors, { ...context, connected: false })).toMatchObject({ rows: [], available: false });
    expect(roomDoors(applyDoors(doors, { on: false, rows }, 501), context)).toMatchObject({ rows: [], available: false });
    const lobby = { ...context, joined: 'hotel' as const, now: 600, visiting: false };
    expect(roomDoors(doors, lobby).rows).toEqual([]);
    expect(roomDoors(doors, { ...lobby, until: 601 })).toMatchObject({ rows, again: 'Ann', stale: false });
  });
  it('offers the current door for the last host only to the same member', () => {
    const recent = recentVisit('Lou', ' Ann   Bee ');
    const on = applyDoors(newDoorsState(), { on: true, rows: [{ name: 'Bo', inside: 3 }, { name: 'Ann Bee', inside: 2 }] }, 0);
    expect(visitAgain(recent, 'LOU', on, 'hotel', DOORS_POLL_MS, 0)).toBe(on.rows[1]);
    expect(visitAgain(recentVisit('Lou', 'Bo'), 'Lou', on, 'square', DOORS_POLL_MS, 1)).toBe(on.rows[0]);
    for (const member of [null, 'Someone Else']) expect(visitAgain(recent, member, on, 'hotel', DOORS_POLL_MS, 0)).toBeNull();
    expect(visitAgain(null, 'Lou', on, 'hotel', DOORS_POLL_MS, 0)).toBeNull();
    expect(recentVisit(null, 'Ann')).toBeNull();
    expect(recentVisit('Lou', ' lou ')).toBeNull();
    expect(recentVisit('Lou', ' ')).toBeNull();
  });

  it('hides Visit again on expiry, leaving, closure or ambiguous listings', () => {
    const recent = recentVisit('Lou', 'Ann');
    const on = applyDoors(newDoorsState(), { on: true, rows: [{ name: 'Ann', inside: 0 }] }, 0);
    const check = (doors = on) => visitAgain(recent, 'Lou', doors, 'hotel', DOORS_POLL_MS, 1);
    expect(check()).toBe(on.rows[0]);
    expect(visitAgain(recent, 'Lou', on, 'hotel', DOORS_POLL_MS, DOORS_POLL_MS)).toBeNull();
    expect(visitAgain(recent, 'Lou', on, 'room:ann', DOORS_POLL_MS, 1)).toBeNull();
    expect(visitAgain(recent, 'Lou', on, null, DOORS_POLL_MS, 1)).toBeNull();
    expect(check({ ...on, on: false })).toBeNull();
    expect(check(applyDoors(on, { on: true, rows: [] }, 1))).toBeNull();
    expect(check(applyDoors(on, { on: true, rows: [{ name: 'Bo', inside: 1 }] }, 1))).toBeNull();
    const refreshed = applyDoors(on, { on: true, rows: [{ name: 'Ann', inside: 3 }] }, DOORS_POLL_MS);
    expect(visitAgain(recent, 'Lou', refreshed, 'hotel', 2 * DOORS_POLL_MS, DOORS_POLL_MS)).toBe(refreshed.rows[0]);
    expect(check({ ...on, rows: [...on.rows, { name: 'ANN', inside: 0 }] })).toBeNull();
  });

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

  it('allows a short return trip to refresh at the socket gap without reviving an old listing', () => {
    const recent = recentVisit('Lou', 'Ann');
    const old = applyDoors({ ...newDoorsState(), askedAt: 0 }, { on: true, rows: [{ name: 'Ann', inside: 1 }] }, 0);
    const due = (now: number) => doorsAskDue(old, { member: true, joined: 'hotel', now, wanted: true });
    expect(due(LIVE_DOORS_GAP_MS - 1)).toBe(false);
    expect(due(LIVE_DOORS_GAP_MS)).toBe(true);
    expect(visitAgain(recent, 'Lou', old, 'hotel', 0, LIVE_DOORS_GAP_MS)).toBeNull();
    const closed = applyDoors(old, { on: true, rows: [] }, LIVE_DOORS_GAP_MS);
    expect(visitAgain(recent, 'Lou', closed, 'hotel', DOORS_POLL_MS, LIVE_DOORS_GAP_MS)).toBeNull();
  });

  it('offers Visit only for a unique current member and an unexpired listed door in a meeting space', () => {
    const ann = { name: 'Ann', sid: 5, self: false };
    const door = { name: 'Ann', inside: 0 };
    const on = applyDoors(newDoorsState(), { on: true, rows: [door] }, 0);
    const check = (people = [ann], state = on) => listedHere(ann, people, state, 'square', true, DOORS_POLL_MS, 0);
    expect(check()).toBe(true);
    expect(listedHere(ann, [ann], on, 'hotel', true, DOORS_POLL_MS, 10)).toBe(true);
    expect(listedHere(ann, [ann], on, 'room:bob', true, DOORS_POLL_MS, 10)).toBe(false);
    expect(listedHere(ann, [ann], on, 'square', false, DOORS_POLL_MS, 10)).toBe(false);
    expect(listedHere(ann, [ann], on, 'square', true, DOORS_POLL_MS, DOORS_POLL_MS)).toBe(false);
    expect(check([])).toBe(false);
    expect(check([{ ...ann, self: true }])).toBe(false);
    expect(check([{ ...ann, sid: 6 }])).toBe(false);
    expect(check([ann, { ...ann, sid: 6, name: 'ANN' }])).toBe(false);
    expect(check([ann], { ...on, on: false })).toBe(false);
    expect(check([ann], { ...on, rows: [] })).toBe(false);
    expect(check([ann], { ...on, rows: [door, { ...door, name: 'ann' }] })).toBe(false);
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
