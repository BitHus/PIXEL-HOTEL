// GP3-10 PAIRINGS (docs/RESEARCH-GAMEPLAY-3DEC.md): a named drink + dish served at ONE table (the same group) within the visit toasts and
// adds a small renown. The second plate or mug can earn a gem within the house cap. A fixed list; order does not matter.
import { menuFamily } from './houseBonus.ts';
import type { GameState } from './gameState.ts';
import type { GuestOrder } from './tavern.ts';
import { addSeen } from './seen.ts';
import type { SeenMap } from './types.ts';

export const PAIRING_RENOWN = 3;

/** drink + dish; every id is checked against the data in pairings.test.ts. */
export const PAIRINGS: readonly { drink: string; dish: string }[] = [
  { drink: 'root_ale', dish: 'roasted_turnip' },
  { drink: 'root_ale', dish: 'potato_stew' },
  { drink: 'carrot_cider', dish: 'carrot_soup' },
  { drink: 'carrot_cider', dish: 'pumpkin_pie' },
  { drink: 'pumpkin_stout', dish: 'pumpkin_pie' },
  { drink: 'sweetmead', dish: 'pickled_beets' },
  { drink: 'sweetmead', dish: 'beet_stew' },
  { drink: 'nettle_wine', dish: 'leek_broth' },
  { drink: 'briar_beer', dish: 'onion_tart' },
  { drink: 'frost_cider', dish: 'berry_pudding' },
  { drink: 'ember_stout', dish: 'pepper_roast' },
  { drink: 'glowcap_tonic', dish: 'cap_skewers' },
  { drink: 'moonmilk_porter', dish: 'sunmelon_tart' },
  { drink: 'root_ale', dish: 'grilled_perch' },
  { drink: 'frost_cider', dish: 'smoked_trout' },
  { drink: 'frost_cider', dish: 'smoked_dace' },
  { drink: 'plum_wine', dish: 'berry_pudding' },
];

/** The pairing of two items (any order), or null. */
export function pairingOf(a: string, b: string): { drink: string; dish: string } | null {
  a = menuFamily(a);
  b = menuFamily(b);
  return PAIRINGS.find((p) => (p.drink === a && p.dish === b) || (p.drink === b && p.dish === a)) ?? null;
}

// Object spreads retain the mark, JSON does not. On load, catch-up clears eating guests.
const paired = Symbol('paired');
export function markPaired(order: GuestOrder): GuestOrder {
  const marked = { ...order, [paired]: true };
  return marked;
}

/** Find one unused order in this group and keep its owner for delivery. */
export function pairingMatchAtTable(state: Pick<GameState, 'tavern'>, guestId: number, item: string) {
  const me = state.tavern.guests.find((g) => g.id === guestId);
  if (!me || (me.order && paired in me.order)) return null;
  for (const g of state.tavern.guests) {
    if (g.id === guestId || g.groupId !== me.groupId || g.phase !== 'eat' || !g.order) continue;
    if (paired in g.order) continue;
    const pairing = pairingOf(g.order.item, item);
    if (pairing) return { pairing, partnerId: g.id };
  }
  return null;
}

export function pairingAtTable(state: Pick<GameState, 'tavern'>, guestId: number, item: string) {
  return pairingMatchAtTable(state, guestId, item)?.pairing ?? null;
}

/** The Player.seen key of a pairing (no SAVE bump: the same keys as errands). The count = times served. */
export function pairingKey(p: { drink: string; dish: string }): string {
  return `pairing:${p.drink}+${p.dish}`;
}

/** Records one served pairing in Player.seen (firstSeenAt = the first time). */
export function recordPairing(seen: SeenMap, p: { drink: string; dish: string }, at: number): SeenMap {
  return addSeen(seen, pairingKey(p), 1, at);
}

/** The pairings the player has found so far, in PAIRINGS order. Never lists an unfound one. */
export function foundPairings(seen: SeenMap): { drink: string; dish: string }[] {
  return PAIRINGS.filter((p) => (seen[pairingKey(p)]?.count ?? 0) > 0).map((p) => ({ drink: p.drink, dish: p.dish }));
}
