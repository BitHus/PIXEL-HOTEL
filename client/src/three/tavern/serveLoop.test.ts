// Serving loop extras (owner YES 4 Dec): one-tap carry flag + target, the carry arc and the look-only perfect streak.
import { describe, expect, it } from 'vitest';
import type { Guest, MaterialId, TavernState } from '@pixel-hotel/shared';
import { arcPoints, autoCarryOn, autoCarryTarget, CARRY_ARC_LIFT, nextStreak, rescueGuest, secondStopHint, spareTrayItem, streakLabel } from './serveLoop.ts';

const guest = (id: number, item: string | null, phase: Guest['phase'] = 'order'): Guest =>
  ({ id, phase, order: item ? { item: item as MaterialId } : null }) as unknown as Guest;
const view = (guests: Guest[], tray: string[], serveQueue: number[] = []): Pick<TavernState, 'guests' | 'tray' | 'serveQueue'> =>
  ({ guests, tray: tray.map((item) => ({ item: item as MaterialId })), serveQueue }) as Pick<TavernState, 'guests' | 'tray' | 'serveQueue'>;

describe('spareTrayItem', () => {
  it('only names a matching item for the departing guest’s visible order', () => {
    const departing = guest(1, 'root_ale');
    const state = view([guest(2, 'carrot_cider'), departing, guest(3, null)], ['root_ale']);
    expect(spareTrayItem(1, state)).toBe('root_ale');
    expect(spareTrayItem(2, state)).toBeNull();
    expect(spareTrayItem(3, state)).toBeNull();
    expect(spareTrayItem(4, state)).toBeNull();
    departing.order!.riddle = { clues: [], text: 'Mystery', answer: 'root_ale', seat: 0 };
    expect(spareTrayItem(1, state)).toBeNull();
    departing.order!.riddle.guess = 'root_ale';
    expect(spareTrayItem(1, state)).toBe('root_ale');
  });
});

describe('rescueGuest', () => {
  const waits = (id: number, item: string, patienceMs: number) => ({ ...guest(id, item), patienceMs });
  it('picks the least patient other guest who wants the same thing', () => {
    const state = view([waits(1, 'root_ale', 1), waits(2, 'root_ale', 900), waits(3, 'root_ale', 400), waits(4, 'carrot_cider', 2)], ['root_ale']);
    expect(rescueGuest('root_ale', state, 1)).toBe(3);
    expect(rescueGuest('root_ale', { ...state, guests: state.guests.filter((g) => g.id !== 3) }, 1)).toBe(2);
    expect(rescueGuest('root_ale', { ...state, tray: [] }, 1)).toBeNull();
    expect(rescueGuest('carrot_soup', state, 1)).toBeNull();
  });
  it('never gives a riddle away', () => {
    const riddler = waits(2, 'root_ale', 5);
    riddler.order!.riddle = { clues: [], text: 'Mystery', answer: 'root_ale', seat: 0 };
    expect(rescueGuest('root_ale', view([riddler], ['root_ale']), 1)).toBeNull();
  });
});

describe('secondStopHint', () => {
  it('names the most urgent eligible order and explains when to tap it', () => {
    const guests = [
      { ...guest(1, 'carrot_cider'), patienceMs: 2000 },
      { ...guest(2, 'root_ale'), patienceMs: 1000 },
      { ...guest(3, 'carrot_soup'), patienceMs: 500 },
    ];
    expect(secondStopHint([
      { guestId: 1, tableUid: 5, item: 'carrot_cider' },
      { guestId: 2, tableUid: 6, item: 'root_ale' },
    ], guests)).toBe('While walking, tap Root ale at another table.');
    expect(secondStopHint([], guests)).toBeNull();
    expect(secondStopHint([{ guestId: 4, tableUid: 7, item: 'root_ale' }], guests)).toBeNull();
  });
});

describe('autoCarryOn', () => {
  it('is off by default, on by the pref or ?autocarry=1, and the URL wins', () => {
    expect(autoCarryOn('', false)).toBe(false);
    expect(autoCarryOn('', true)).toBe(true);
    expect(autoCarryOn('?autocarry=1', false)).toBe(true);
    expect(autoCarryOn('?e2e&autocarry=on', false)).toBe(true);
    expect(autoCarryOn('?autocarry=0', true)).toBe(false);
    expect(autoCarryOn('?autocarry=maybe', false)).toBe(false);
  });
});

describe('autoCarryTarget', () => {
  it('carries the mug to the guest it was poured for', () => {
    expect(autoCarryTarget(1, view([guest(1, 'root_ale')], ['root_ale']))).toBe(1);
  });
  it('does nothing without a pour, a matching mug or an open order', () => {
    expect(autoCarryTarget(null, view([guest(1, 'root_ale')], ['root_ale']))).toBeNull();
    expect(autoCarryTarget(1, view([guest(1, 'root_ale')], ['briar_beer']))).toBeNull();
    expect(autoCarryTarget(1, view([guest(1, 'root_ale', 'eat')], ['root_ale']))).toBeNull();
    expect(autoCarryTarget(2, view([guest(1, 'root_ale')], ['root_ale']))).toBeNull();
  });
  it('waits while another pour is queued (a Grab all round), not for a queue entry that is no longer open', () => {
    expect(autoCarryTarget(1, view([guest(1, 'root_ale'), guest(2, 'root_ale')], ['root_ale'], [2]))).toBeNull();
    expect(autoCarryTarget(1, view([guest(1, 'root_ale'), guest(2, null, 'eat')], ['root_ale'], [2]))).toBe(1);
    expect(autoCarryTarget(1, view([guest(1, 'root_ale')], ['root_ale'], [1]))).toBe(1);
  });
});

describe('arcPoints', () => {
  it('starts and ends on the two points and rises over the midpoint', () => {
    const a = { x: 20, y: 700 };
    const b = { x: 200, y: 300 };
    const pts = arcPoints(a, b, 10);
    expect(pts).toHaveLength(11);
    expect(pts[0]).toEqual(a);
    expect(pts[10]!.x).toBeCloseTo(b.x);
    expect(pts[10]!.y).toBeCloseTo(b.y);
    const mid = pts[5]!;
    const lift = Math.max(CARRY_ARC_LIFT, Math.hypot(b.x - a.x, b.y - a.y) / 4);
    expect(mid.y).toBeCloseTo((a.y + b.y) / 2 - lift);
  });
  it('a short hop still lifts at least CARRY_ARC_LIFT', () => {
    const pts = arcPoints({ x: 0, y: 0 }, { x: 10, y: 0 }, 2);
    expect(pts[1]!.y).toBeCloseTo(-CARRY_ARC_LIFT);
  });
});

describe('perfect streak (look only)', () => {
  it('counts perfect pours in a row and resets on any other grade', () => {
    let s = 0;
    for (const g of ['perfect', 'perfect', 'perfect'] as const) s = nextStreak(s, g);
    expect(s).toBe(3);
    expect(nextStreak(s, 'under')).toBe(0);
    expect(nextStreak(s, 'over')).toBe(0);
  });
  it('shows from two in a row', () => {
    expect(streakLabel(0)).toBe('');
    expect(streakLabel(1)).toBe('');
    expect(streakLabel(2)).toBe('x2');
    expect(streakLabel(250)).toBe('x99');
  });
});
