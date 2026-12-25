// R21-GT-3 ONE CARD ORDER for everything you buy. Every buying surface shows the same facts in the same places:
//   picture, name (rank colour), rank + what kind of thing, what it does, where it goes, price, what you have, button.
// A tile (stall row, catalog card, feast row) keeps the short form: picture, name, price, what you have, button; the card behind it
// (ui/confirmBuy.ts, `facts`) has all of them. This file only makes the words: no rules, no DOM. 'What you have' counts what stands in
// your rooms too (GameAPI.getPlacedCounts), so 'do I have it?' and 'does it stand somewhere?' have one answer.
import { RANK_NAMES, TRADE_ENABLED, getFurnitureType, getMaterialType, isMaterialId, rankOf, type Rank } from '@pixel-hotel/shared';

export interface BuyFacts {
  /** The item id for the rank colour of the name (absent = a plain name: floors, walls). */
  id?: string;
  /** "Common · Furniture · Tradeable later". */
  kind: string;
  /** Where it goes once bought. */
  where: string;
  /** What you have now. */
  have: string;
}

export const NONE_YET = 'You have none yet';

/** 'You have 4 (1 placed)': the total first, with how many of those stand in your rooms. */
export function haveText(inBag: number, placed = 0): string {
  const all = inBag + placed;
  if (all <= 0) return NONE_YET;
  return `You have ${all}${placed > 0 ? ` (${placed === all ? 'all placed' : `${placed} placed`})` : ''}`;
}

/** The same on a tile: 'Have 4 (1 placed)', or nothing at zero (its place stays free). */
export function haveShort(inBag: number, placed = 0): string {
  return inBag + placed <= 0 ? '' : haveText(inBag, placed).replace('You have', 'Have');
}

/** Bound things say so; the rest can be traded once trading is open. */
export function bondText(id: string): string {
  let bound = false;
  if (isMaterialId(id)) bound = getMaterialType(id).noDrop === true;
  else {
    try {
      bound = getFurnitureType(id).noDrop === true;
    } catch {
      bound = false; // clothes: every copy is a counted item
    }
  }
  return bound ? 'Bound to you' : TRADE_ENABLED ? 'Tradeable' : ''; // 25 Dec: no promise of a trade that is not there
}

/** 'Rare · Block', and 'Bound to you' or 'Tradeable' when that says something. */
export function kindLine(id: string, what: string, rank: Rank = rankOf(id)): string {
  return [RANK_NAMES[rank], what, bondText(id)].filter(Boolean).join(' · ');
}
