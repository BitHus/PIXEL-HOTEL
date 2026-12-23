// C6 / GT9 / FH3 / NC-1: the hooks of named visitors and odd guests into the live tavern step (guests.ts stepTavern). Kept here so guests.ts only
// calls them (one line per moment: arrival, stepping in, ordering, leaving). Pure, no rng.

import { ODD_GUESTS_ENABLED, REGULAR_EVERY, VISITORS_ENABLED } from './config.ts';
import type { GameState } from './gameState.ts';
import { oddKindFor, oddKindOf, oddLine } from './guestKinds.ts';
import { guestLook } from './guestLook.ts';
import type { TavernWorld } from './guests.ts';
import { refreshNotable } from './notables.ts';
import { menuOffers, type Guest, type TavernSeat } from './tavern.ts';
import { arriveVisitor, hasStockedPond, pickVisitor, visitorArriveLine, type CriticReview, type FishTip, type VisitorKind } from './visitors.ts';

/** The client's event when a visitor leaves (toast: signed the book, a notebook page, a review). */
export interface VisitorEvent {
  t: 'visitor';
  guestId: number;
  kind: VisitorKind;
  id: string;
  name: string;
  met: boolean;
  gift: string | null;
  hint: { a: string; b: string; result: string; text: string } | null;
  review: CriticReview | null;
  renown: number;
  /** WG8b: the Angler's fishing tip (absent for everyone else). */
  tip?: FishTip;
}

/**
 * New guests at the door: a LONE table guest while the player is here may be a named visitor (visitors.ts pickVisitor; this week's notable is
 * refreshed first); other guests with the right id are odd characters (NC-1; never a regular's id). `group` is changed in place.
 */
export function arriveSpecials(s: GameState, w: TavernWorld, group: Guest[], picks: readonly TavernSeat[] | null, comfortOf: (seat: TavernSeat) => number, at: number): GameState {
  if ((w.visitors ?? VISITORS_ENABLED) && group.length === 1 && picks?.[0] && group[0] && w.playerHere) {
    const t = refreshNotable(s.tavern, s.player.seen, at, s.player);
    if (t !== s.tavern) s = { ...s, tavern: t };
    const pick = pickVisitor(s.tavern, s.player.seen, at, menuOffers(s, s.tavern.guests).map((o) => o.id), { stockedPond: hasStockedPond(s.realm), who: s.player });
    if (pick) {
      const r = arriveVisitor(s.tavern, group[0], pick, comfortOf(picks[0]), at);
      s = { ...s, tavern: r.tavern };
      group[0] = r.guest;
    }
  }
  if (w.oddGuests ?? ODD_GUESTS_ENABLED) {
    for (let k = 0; k < group.length; k++) {
      const g = group[k]!;
      if (g.visitor || (group.length === 1 && REGULAR_EVERY > 0 && Math.abs(g.id) % REGULAR_EVERY === 0)) continue;
      const odd = oddKindFor(g.id);
      if (odd) group[k] = { ...g, odd: odd.id, look: guestLook(odd.lookSeed) };
    }
  }
  return s;
}

/** The line a visitor or an odd character says stepping in (null = the usual talk). */
export function specialArriveLine(c: Guest): string | null {
  if (c.visitor) return visitorArriveLine(c.visitor, c.id) || null;
  const odd = oddKindOf(c.odd);
  return odd ? oddLine(odd, 'arrive', c.id) || null : null;
}

/** The line an odd character says leaving happy (null = the usual talk). */
export function oddLeaveLine(c: Guest): string | null {
  const odd = oddKindOf(c.odd);
  return odd ? oddLine(odd, 'leave', c.id) || null : null;
}
