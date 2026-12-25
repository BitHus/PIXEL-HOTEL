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
import type { Rng } from './types.ts';
import { declineWishGroup, wishGroupLook, wishGroupNow, wishGroupSeats, wishGroupView, wishHereKey } from './wishGroup.ts';

/** none: no note. here: they are inside already. needs: something is missing. busy: no table with room for all of them now. away: not in the tavern. */
export type WishGroupRefusal = 'none' | 'here' | 'needs' | 'busy' | 'away';

/** 'Let them come': three guests walk up to the door together, their seats at one table kept for them. */
export function inviteWishGroup(state: GameState, w: TavernWorld, rng: Rng, at: number, enabled = WISH_GROUP_ENABLED): { state: GameState } | { refused: WishGroupRefusal } {
  const g = wishGroupNow(state, enabled);
  const v = wishGroupView(state, enabled);
  if (!g || !v) return { refused: 'none' };
  if (v.here) return { refused: 'here' };
  if (!w.playerHere) return { refused: 'away' };
  if (!v.ready) return { refused: 'needs' };
  const free = freeTavernSeats(state.tavern, tavernSeats(w.items, w.room.id, kitchenZone(w.room)), w.seatsTaken);
  const seats = wishGroupSeats(reachable(npcGrid(w.grid, guestZones(w.items, w.room)), doorPoint(w.room), free));
  if (!seats) return { refused: 'busy' };
  const here = state.tavern.guests;
  // Behind whoever still walks up outside (as in stepTavern).
  const out = waitOutside(w.room, 0);
  const last = Math.max(out.y + GUEST_APPROACH_PX, ...here.filter((o) => o.phase === 'enter' && isOutside(w.room, o)).map((o) => o.y + GUEST_GROUP_GAP_PX));
  const first = state.tavern.nextGuestId;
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
      player: { ...state.player, seen: { ...state.player.seen, [wishHereKey(g.id)]: { count: 0, firstSeenAt: at } } },
      tavern: { ...state.tavern, guests: [...here, ...group], nextGuestId: first - group.length },
    },
  };
}

/** 'Another time': the note goes; members who are inside and not eating walk out, no unhappy mark. Null = no note. */
export function sendWishGroupOff(state: GameState, w: TavernWorld, at: number): GameState | null {
  const r = declineWishGroup(state, at);
  return r && (r.goHome.length > 0 ? sendHome(r.state, w, r.goHome) : r.state);
}
