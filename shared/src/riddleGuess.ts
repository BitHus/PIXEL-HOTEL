// 2.13 RIDDLE ORDERS: the player's guess (riddle.ts has the tags and clues). Pure: the time is passed in (the week's cravings).
//
// A guest with an unguessed riddle is tapped: the client lists riddleChoices (what guests can order now, the guest's own wish included)
// and the player picks one. guessRiddle turns the order into a normal order for THAT item at its normal menu price (house bonus with the
// same seat, craving pay as usual), so pouring, the tray and delivery work as for any order. A guess that fits every clue is a HIT:
// +RIDDLE_TIP_RATE of the price in the coins and RIDDLE_RENOWN on top of the order's renown. A miss costs nothing.

import { RIDDLE_RENOWN } from './config.ts';
import { activeCravings } from './cravings.ts';
import type { GameState } from './gameState.ts';
import { makeOrder } from './guests.ts';
import { answerRiddle, riddleOpen } from './riddle.ts';
import { noteUsualRight, usualHit } from './regularsStory.ts';
import { menuOffers, type GuestOrder } from './tavern.ts';
import type { MaterialId } from './types.ts';

/** The guest with an unguessed riddle (seated, order open), or undefined. */
function riddleGuest(state: GameState, guestId: number) {
  return state.tavern.guests.find((g) => g.id === guestId && g.phase === 'order' && riddleOpen(g.order));
}

/** What the player can guess for this guest: everything guests can order now (the guest's own reserved wish counts as free). Empty = no riddle. */
export function riddleChoices(state: GameState, guestId: number): MaterialId[] {
  if (!riddleGuest(state, guestId)) return [];
  return menuOffers(state, state.tavern.guests.filter((g) => g.id !== guestId)).map((o) => o.id);
}

/** The player guessed `item` for the riddle of guest `guestId`. Null when there is no such riddle or the item cannot be ordered now. */
export function guessRiddle(state: GameState, guestId: number, item: string, at: number): { state: GameState; hit: boolean; tip: number } | null {
  const g = riddleGuest(state, guestId);
  const riddle = g?.order?.riddle;
  if (!g || !riddle) return null;
  const others = state.tavern.guests.filter((x) => x.id !== guestId);
  const offer = menuOffers(state, others).find((o) => o.id === item);
  if (!offer) return null;
  // F5-1 THE USUAL: right (any tier of their usual) = the order as it was, a friendship point; wrong = a laugh, the ticket shows (the order
  // stays THEIR usual, nothing lost). Never a riddle tip or renown: friendship pays no money.
  if (riddle.usual !== undefined) {
    const hit = usualHit(riddle.answer, offer.id);
    const order: GuestOrder = { ...g.order!, riddle: { ...riddle, guess: offer.id, hit } };
    const guests = state.tavern.guests.map((x) => (x.id === guestId ? { ...x, order } : x));
    const seen = hit ? noteUsualRight(state.player.seen, riddle.usual, at) : state.player.seen;
    return { state: { ...state, player: { ...state.player, seen }, tavern: { ...state.tavern, guests } }, hit, tip: 0 };
  }
  const base = makeOrder(offer, menuOffers(state, others), riddle.seat, activeCravings(state.tavern.renown, at, state.player));
  const { hit, tipExtra } = answerRiddle(riddle, offer.id, offer.price);
  const renown = (base.renown ?? 0) + (hit ? RIDDLE_RENOWN : 0);
  const order: GuestOrder = {
    ...base,
    coins: base.coins + tipExtra,
    ...(renown > 0 ? { renown } : {}),
    riddle: { ...riddle, guess: offer.id, hit, ...(tipExtra > 0 ? { tip: tipExtra } : {}) },
  };
  const guests = state.tavern.guests.map((x) => (x.id === guestId ? { ...x, order } : x));
  return { state: { ...state, tavern: { ...state.tavern, guests } }, hit, tip: tipExtra };
}
