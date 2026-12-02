import { describe, expect, it } from 'vitest';
import { WHOLE_ROUND_MIN, WHOLE_ROUND_RENOWN, WHOLE_ROUND_TIP_RATE } from './config.ts';
import type { GameState } from './gameState.ts';
import { deliverOrder } from './guests.ts';
import { renownFor } from './renown.ts';
import { seededRng } from './rng.ts';
import { pourOrder, requestServe, type Guest } from './tavern.ts';
import { withAle } from './tavernTest.ts';
import { isWholeRound, noteDelivery, tripOnLoad, wholeRoundTip } from './wholeRound.ts';

function guest(s: GameState, id: number, groupId: number, extra: Partial<Guest> = {}): Guest {
  return {
    id, kind: 'browser', look: s.look, x: 0, y: 0, facing: 'down', path: [], speed: 72, phase: 'order', groupId, seat: { uid: 3, index: -id },
    seated: true, tolerance: 1, waitMs: 0, order: { item: 'root_ale' as never, price: 9, coins: 9 }, patienceMs: 60_000, warned: false, talkInMs: 5000, sipInMs: 0, reaction: null,
    ...extra,
  };
}

/** A table group of n (ids -1..-n, group -1) with root ale orders and n mugs on the tray. */
function group(n: number, extra: Partial<Guest> = {}): GameState {
  const s = withAle();
  const gs = Array.from({ length: n }, (_, i) => guest(s, -(i + 1), -1, extra));
  return { ...s, tavern: { ...s.tavern, guests: gs, tray: gs.map(() => ({ item: 'root_ale' as never })) } };
}

const deliver = (s: GameState, id: number) => deliverOrder(s, seededRng(1), id)!;

describe('the whole round (GP2)', () => {
  it('a trip: a load after a delivery starts the next trip', () => {
    expect(tripOnLoad({})).toEqual({});
    expect(tripOnLoad({ trip: 2, tripServed: false })).toEqual({});
    expect(tripOnLoad({ trip: 2, tripServed: true })).toEqual({ trip: 3, tripServed: false });
    expect(tripOnLoad({ tripServed: true })).toEqual({ trip: 1, tripServed: false });
  });

  it('a group of 3 served on one trip raises a toast: tip in each order, renown, once', () => {
    expect(WHOLE_ROUND_MIN).toBe(3);
    let s = group(3);
    const renown0 = s.tavern.renown;
    const a = deliver(s, -1);
    expect(a.round).toBeNull();
    const b = deliver(a.state, -2);
    expect(b.round).toBeNull();
    const c = deliver(b.state, -3);
    expect(c.round).not.toBeNull();
    const tip = wholeRoundTip(9);
    expect(tip).toBe(WHOLE_ROUND_TIP_RATE > 0 ? Math.max(1, Math.round(9 * WHOLE_ROUND_TIP_RATE)) : 0); // 0 for now: renown only (config)
    expect([...c.round!.guestIds].sort((x, y) => x - y)).toEqual([-3, -2, -1]);
    expect(c.round!.tip).toBe(3 * tip);
    s = c.state;
    for (const g of s.tavern.guests) expect(g.order).toMatchObject({ coins: 9 + tip, round: tip });
    // Renown: 3 normal deliveries + the round.
    expect(s.tavern.renown - renown0).toBe(3 * renownFor({ renown: 0 }, false) + 3 * WHOLE_ROUND_RENOWN);
    expect(isWholeRound(s.tavern.guests, -1)).toBe(false); // once
  });

  it('no round: a group of 2, a reload between deliveries, a bar group, or switched off', () => {
    expect(deliver(deliver(group(2), -1).state, -2).round).toBeNull();
    // Two delivered, then the tray is loaded again (the next trip), then the third.
    const two = deliver(deliver(group(3), -1).state, -2).state;
    const reloaded: GameState = { ...two, tavern: { ...two.tavern, ...tripOnLoad(two.tavern) } };
    expect(deliver(reloaded, -3).round).toBeNull();
    const bar = group(3, { kind2: 'bar' });
    expect(noteDelivery(bar, -1).round).toBeNull();
    const eating = group(3, { phase: 'eat', servedTrip: 0 });
    expect(noteDelivery(eating, -1).round).not.toBeNull();
    expect(noteDelivery(eating, -1, false).round).toBeNull();
  });

  it('a pour or a dish pick-up after a delivery is a new trip', () => {
    let s = withAle();
    s = { ...s, tavern: { ...s.tavern, guests: [guest(s, -1, -1)], tripServed: true, trip: 4 } };
    const q = requestServe(s, -1)!;
    const p = pourOrder(q)!;
    expect(p.empty).toBe(false);
    expect(p.state.tavern.trip).toBe(5);
    expect(p.state.tavern.tripServed).toBe(false);
    const d = deliver(p.state, -1);
    expect(d.state.tavern.guests[0]!.servedTrip).toBe(5);
    expect(d.state.tavern.tripServed).toBe(true);
  });
});
