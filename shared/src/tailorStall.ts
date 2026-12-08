// EI-R2 THE TAILOR (docs/PLAN-EVERYTHING-ITEM.md 2.2 + 2.4): Sela's stall The Loose Thread on the castle square sells, besides the
// catalog hats, CLOTHES as counted items for gems: the starter pieces (every free top and bottoms + the tunic; a new player is given
// only the two pieces picked in the maker) and the plain tailor pieces (clothing.json `tailor: true`: tankard, spectacles, clogs ...).
// Every buy is ONE more copy in Player.wardrobe through ledger.ts applyChange (reason 'catalog', like a hat). A gem SINK only: no
// clothing ever pays gems or gold back (NO SELLING). Pure: the clock is passed in.

import { applyChange } from './ledger.ts';
import { CLOTHING, STARTER_WARDROBE, getClothing } from './clothing.ts';
import { TAILOR_PRICE_MULT, TAILOR_STARTER_GEMS } from './config/clothes.ts';
import type { GameState } from './gameState.ts';

/** What the tailor sells, in data order: the starter pieces, then the tailor pieces. */
export const TAILOR_GOODS: readonly string[] = CLOTHING.filter((c) => STARTER_WARDROBE.includes(c.id) || c.tailor === true).map((c) => c.id);

/** The gem price of one copy at the tailor, or null when the tailor does not sell it. */
export function tailorPrice(id: string): number | null {
  const c = getClothing(id);
  if (!c || !TAILOR_GOODS.includes(id)) return null;
  return STARTER_WARDROBE.includes(id) ? TAILOR_STARTER_GEMS : c.baseValue * TAILOR_PRICE_MULT;
}

/** Buys ONE copy of a tailor piece (one more if owned). Null = not sold at the tailor or too few gems. */
export function buyClothes(state: GameState, id: string, at: number): GameState | null {
  const price = tailorPrice(id);
  if (price === null) return null;
  return applyChange(state, { reason: 'catalog', gems: -price, addClothing: [id], note: `tailor ${id}` }, at);
}

/**
 * EI-R2 THE MAKER GIVES WHAT YOU PICK: the pieces a brand new player is given for the look chosen in the character maker: its top and
 * bottoms when they are starter pieces (an empty field = the bound underclothes, nothing to give). The other starter pieces wait at the
 * tailor. Saves from before EI-R2 keep every starter piece they hold (nothing is taken).
 */
export function starterGrant(look: { top: string; bottoms: string }): string[] {
  return [look.top, look.bottoms].filter((id, i, all) => STARTER_WARDROBE.includes(id) && all.indexOf(id) === i);
}
