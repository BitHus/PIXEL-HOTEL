// GP2 THE WHOLE ROUND (docs/RESEARCH-GAMEPLAY.md idea 2, ROADMAP 2.13). Pure, no rng, no time.
//
// Bring a table group of WHOLE_ROUND_MIN or more ALL their orders in ONE tray trip and they raise a toast together: WHOLE_ROUND_RENOWN each
// and a group tip of WHOLE_ROUND_TIP_RATE of each price (inside their coins, outside the house-bonus cap; 0 for now = renown only, see config).
// A TRIP: the tray is loaded (pour or dish pick-up), then delivered; the first load after a delivery starts the next trip
// (TavernState.trip / tripServed, optional, no SAVE bump). Each delivered table guest remembers the trip (Guest.servedTrip).
// Bar guests never count (they are served one by one over the bar), and a group gets its round once.

import { WHOLE_ROUND_ENABLED, WHOLE_ROUND_MIN, WHOLE_ROUND_RENOWN, WHOLE_ROUND_TIP_RATE } from './config.ts';
import type { GameState } from './gameState.ts';
import { addRenown } from './renown.ts';
import type { Guest, TavernState } from './tavern.ts';

/** The fields a tray LOAD changes: after a delivery the load starts the next trip. */
export function tripOnLoad(t: Pick<TavernState, 'trip' | 'tripServed'>): Pick<TavernState, 'trip' | 'tripServed'> | Record<string, never> {
  return t.tripServed ? { trip: (t.trip ?? 0) + 1, tripServed: false } : {};
}

/** The tip one member of a whole round adds (rounded, at least 1; 0 while WHOLE_ROUND_TIP_RATE is 0). */
export function wholeRoundTip(price: number): number {
  return price > 0 && WHOLE_ROUND_TIP_RATE > 0 ? Math.max(1, Math.round(price * WHOLE_ROUND_TIP_RATE)) : 0;
}

/** The group of `guestId` (table guests of the same groupId still in the tavern). */
function tableGroup(guests: readonly Guest[], guestId: number): Guest[] {
  const g = guests.find((x) => x.id === guestId);
  if (!g || g.kind2 === 'bar') return [];
  return guests.filter((x) => x.groupId === g.groupId && x.kind2 !== 'bar' && x.phase !== 'leave');
}

/** True when this group got all its orders on ONE trip: at least WHOLE_ROUND_MIN, all eating, all served on the same trip, no round yet. */
export function isWholeRound(guests: readonly Guest[], guestId: number): boolean {
  const group = tableGroup(guests, guestId);
  if (group.length < WHOLE_ROUND_MIN) return false;
  const trip = group[0]!.servedTrip;
  return trip !== undefined && group.every((x) => x.phase === 'eat' && x.order !== null && x.order.round === undefined && x.servedTrip === trip);
}

/**
 * Called right after a table delivery (guests.ts deliverOrder): marks the guest's trip and, when that completes a whole round, adds the
 * group tip to every member's order and the renown. `round` = the members and the tip in total (null = no round).
 */
export function noteDelivery(state: GameState, guestId: number, enabled = WHOLE_ROUND_ENABLED): { state: GameState; round: { guestIds: number[]; tip: number } | null } {
  const t = state.tavern;
  const trip = t.trip ?? 0;
  const guests = t.guests.map((g) => (g.id === guestId ? { ...g, servedTrip: trip } : g));
  let tavern: TavernState = { ...t, guests, tripServed: true };
  if (!enabled || !isWholeRound(guests, guestId)) return { state: { ...state, tavern }, round: null };
  const ids = new Set(tableGroup(guests, guestId).map((g) => g.id));
  let tip = 0;
  tavern = {
    ...tavern,
    guests: guests.map((g) => {
      if (!ids.has(g.id) || !g.order) return g;
      const add = wholeRoundTip(g.order.price);
      tip += add;
      return { ...g, order: { ...g.order, coins: g.order.coins + add, round: add } };
    }),
  };
  tavern = addRenown(tavern, WHOLE_ROUND_RENOWN * ids.size);
  return { state: { ...state, tavern }, round: { guestIds: [...ids], tip } };
}
