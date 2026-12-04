// NOTHING TO SERVE, NOBODY COMES (owner 4 Dec): guests only ARRIVE while the tavern can serve something now or soon. Pure.
//
// Now  = something guests can order this moment (tavern.ts menuOffers: on the menu, a mug on a tap or a plate in the stash
//        that no open order has spoken for yet).
// Soon = a batch in a brewing barrel or on a stove whose drink / dish is on the menu (running or done, not yet collected).
// Otherwise the guest clock waits at 0 (guests.ts stepTavern): no group comes, and when the player restocks exactly ONE
// group comes (no backlog burst). Guests already inside stay. Offline catch-up (catchUpTavern) only seats guests while
// something can be ordered now.

import type { GameState } from './gameState.ts';
import { menuEntry, menuOffers, type Guest } from './tavern.ts';

/** True when a guest who walks in now could be served now or soon (see the file head). */
export function canServeSoon(state: GameState, guests: readonly Guest[] = state.tavern.guests): boolean {
  if (menuOffers(state, guests).length > 0) return true;
  const t = state.tavern;
  return t.brews.some((b) => menuEntry(t, b.drink).on) || t.cooks.some((c) => menuEntry(t, c.food).on);
}
