// A GROUP WITH A WISH, the arrival and 'another time' (wishGroup.ts has the rules and the state). Pure: time and rng passed in.
// The player invites them, so they come on top of the guest clock and the group size of the ramp; while they are inside they count as
// guests like any other, so the breather of the ramp (guestRamp.ts) holds new arrivals back by itself.
import { CUSTOMER_ENTER_PAUSE_MS, CUSTOMER_WALK_SPEED, GUEST_APPROACH_PX, GUEST_GROUP_GAP_PX, MENU_FACE_TOLERANCE, WISH_GROUP_ENABLED } from './config.ts';
import { doorPoint } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { newGuest, reachable, sendHome, type TavernWorld } from './guests.ts';
import { enterSpot, isOutside, waitOutside } from './guestSpacing.ts';
import { kitchenZone } from './kitchen.ts';
import { guestZones, npcGrid } from './npcNav.ts';
import { freeTavernSeats, tavernSeats, type Guest } from './tavern.ts';
import { isSeen } from './seen.ts';
import type { Rng } from './types.ts';
import { declineWishGroup, wishGroupLook, wishGroupNow, wishGroupSeats, wishGroupView, wishHereKey, wishWaitKey } from './wishGroup.ts';

/** none: no note. here: they are inside already. needs: something is missing. blocked: no way to three seats at one table. away: not in the tavern. */
export type WishGroupRefusal = 'none' | 'here' | 'needs' | 'blocked' | 'away';

/** 'Let them come': they walk up to the door, or (every table taken now) they come as soon as one is free (`waiting`). */
export function inviteWishGroup(state: GameState, w: TavernWorld, rng: Rng, at: number, enabled = WISH_GROUP_ENABLED): { state: GameState; waiting: boolean } | { refused: WishGroupRefusal } {
  const r = arrive(state, w, rng, at, enabled);
  if ('state' in r) return { state: r.state, waiting: false };
  if (r.refused !== 'busy') return { refused: r.refused };
  const key = wishWaitKey(wishGroupNow(state, enabled)!.id);
  return { state: { ...state, player: { ...state.player, seen: { ...state.player.seen, [key]: { count: 1, firstSeenAt: at } } } }, waiting: true };
}

/**
 * A tavern step while an invited group waits for a table: they walk in when one is free. `hold` = keep new guests out until then (only when
 * taken seats are all that is missing; with a piece or their order missing the evening just goes on). Null = nobody waits.
 */
export function stepWishArrival(state: GameState, w: TavernWorld, rng: Rng, at: number): { state: GameState; hold: boolean; came: boolean } | null {
  if (!w.playerHere) return null;
  const g = wishGroupNow(state);
  if (!g || !isSeen(state.player.seen, wishWaitKey(g.id))) return null;
  const r = arrive(state, w, rng, at, true);
  return 'state' in r ? { state: r.state, hold: false, came: true } : { state, hold: r.refused === 'busy', came: false };
}

/** Three guests walk up to the door together, their seats at one table kept for them. */
function arrive(state: GameState, w: TavernWorld, rng: Rng, at: number, enabled = WISH_GROUP_ENABLED): { state: GameState } | { refused: WishGroupRefusal | 'busy' } {
  const g = wishGroupNow(state, enabled);
  const v = wishGroupView(state, enabled);
  if (!g || !v) return { refused: 'none' };
  if (v.here) return { refused: 'here' };
  if (!w.playerHere) return { refused: 'away' };
  if (!v.ready) return { refused: 'needs' };
  const all = reachable(npcGrid(w.grid, guestZones(w.items, w.room)), doorPoint(w.room), tavernSeats(w.items, w.room.id, kitchenZone(w.room)));
  if (!wishGroupSeats(all)) return { refused: 'blocked' };
  const seats = wishGroupSeats(freeTavernSeats(state.tavern, all, w.seatsTaken));
  if (!seats) return { refused: 'busy' };
  const here = state.tavern.guests;
  // Behind whoever still walks up outside (as in stepTavern).
  const out = waitOutside(w.room, 0);
  const last = Math.max(out.y + GUEST_APPROACH_PX, ...here.filter((o) => o.phase === 'enter' && isOutside(w.room, o)).map((o) => o.y + GUEST_GROUP_GAP_PX));
  const first = state.tavern.nextGuestId;
  const { [wishWaitKey(g.id)]: _waited, ...rest } = state.player.seen;
  const seen = { ...rest, [wishHereKey(g.id)]: { count: 0, firstSeenAt: at } };
  const group: Guest[] = seats.map((seat, k) => ({
    ...newGuest(first - k, first, rng, { x: out.x, y: last + k * GUEST_GROUP_GAP_PX * 2 }, seat),
    kind: 'chatty',
    speed: CUSTOMER_WALK_SPEED,
    tolerance: MENU_FACE_TOLERANCE,
    look: wishGroupLook(g, k),
    wishGroup: g.id,
    path: [enterSpot(w.room)],
    waitMs: CUSTOMER_ENTER_PAUSE_MS,
  }));
  return {
    state: {
      ...state,
      player: { ...state.player, seen },
      tavern: { ...state.tavern, guests: [...here, ...group], nextGuestId: first - group.length },
    },
  };
}

/** 'Another time': the note goes; members who are inside and not eating walk out, no unhappy mark. Null = no note. */
export function sendWishGroupOff(state: GameState, w: TavernWorld, at: number): GameState | null {
  const r = declineWishGroup(state, at);
  return r && (r.goHome.length > 0 ? sendHome(r.state, w, r.goHome) : r.state);
}
