// GP3-9 BAIT FROM THE KITCHEN: a cooked dish in the bag is used up to AIM a species family (river, pond, deep) at the cast.
// Only the family and a rank floor (BAIT_RANK_FLOOR) are set; the size and the reel stay skill. Pure: no state change here
// (the API takes the dish through the ledger). Gate: a dish only works as bait if its value is under the cheapest catch it can
// bring (baitOk), so bait never costs more than the fish it buys.
// BAIT 4 DEC (owner: "a random slideshow with no bait and roast turnip"): ONE dish = ONE bait kind with ONE fixed family
// (BAIT_FAMILY), so the player never picks "River: turnip" vs "Pond: turnip"; the tray shows the dish and the fish it brings.
// OWNER OPEN: which dish lures which family (the map below); no ranked number changed.

import { knowsRecipe } from './recipeKnown.ts';
import { BASE_CATCH_TYPES, FISH_TYPES, type CatchType, type FishFamily } from './fish.ts';
import { FOOD_TYPES } from './cooking.ts';
import { RANK_WEIGHTS } from './config/economy.ts';
import { RANKS } from './ranks.ts';
import baitData from '../data/fishBaits.json';
import type { Rank } from './types.ts';

/** A bait cast rolls only fish of the family at this rank or better (no junk, no commons). */
export const BAIT_RANK_FLOOR: Rank = 'rare';

/** What a bait aims at: a dish lures ONE family, the fishmonger's bait any fish of the water (fishMarket.ts SHOP_BAITS: odds and size instead). */
export type BaitAim = FishFamily | 'any';

/** How a shop bait changes the roll of a cast (fishing.ts); undefined for a dish. */
export interface BaitPull {
  rankMultiplier: Partial<Record<Rank, number>>;
  sizeLean: number;
}
export const baitPull = (id: string | undefined): BaitPull | undefined => baitData.find((b) => b.id === id);

/**
 * The rank multipliers of a cast with a shop bait: the rod's (and skills') times the bait's. However good the rod is, a rare fish never
 * bites more often than a common one (balance report 1 Jan): past that the bait brings ultra rare, legendary and longer fish.
 */
export function baitMult(mult: Partial<Record<Rank, number>>, pull: BaitPull | undefined): Partial<Record<Rank, number>> {
  if (!pull) return mult;
  const out = Object.fromEntries(RANKS.map((r) => [r, (mult[r] ?? 1) * (pull.rankMultiplier[r] ?? 1)])) as Record<Rank, number>;
  out.common = Math.max(out.common, (RANK_WEIGHTS.rare * out.rare) / RANK_WEIGHTS.common);
  return out;
}

/** The catches a bait cast can roll: fish of the family at or above the floor; 'any' = every fish of the base table, no junk. */
export function baitPool(family: BaitAim): CatchType[] {
  if (family === 'any') return BASE_CATCH_TYPES.filter((c) => c.kind === 'fish');
  const floor = RANKS.indexOf(BAIT_RANK_FLOOR);
  return FISH_TYPES.filter((f) => !f.only && f.family?.includes(family) && RANKS.indexOf(f.rank) >= floor);
}

/** The cheapest catch a bait cast of this family can bring. */
export function baitMinValue(family: BaitAim): number {
  const pool = baitPool(family);
  return pool.length === 0 ? 0 : Math.min(...pool.map((f) => f.baseValue));
}

/** BAIT 4 DEC: the one family each bait dish lures (the cheap early dishes; OWNER OPEN). */
export const BAIT_FAMILY: Readonly<Record<string, FishFamily>> = {
  roasted_turnip: 'pond',
  pickled_beets: 'river',
  leek_broth: 'river',
  grilled_perch: 'deep',
};

/** The family a dish lures, or null (not bait). */
export function baitFamilyOf(dishId: string): BaitAim | null {
  if (baitPull(dishId)) return 'any';
  return BAIT_FAMILY[dishId] ?? null;
}

/** A dish (food id) works as bait only for ITS family and only while its value is under that family's cheapest catch. */
export function baitOk(dishId: string, family: BaitAim): boolean {
  if (family === 'any') return baitPull(dishId) !== undefined;
  const food = FOOD_TYPES.find((f) => f.id === dishId);
  return !!food && BAIT_FAMILY[dishId] === family && food.baseValue < baitMinValue(family);
}

/** True when a water whose tier lets these ranks bite holds bait fish of the family (a small pond has only commons: bait finds nothing). */
export function baitFitsRanks(family: BaitAim, ranks: readonly Rank[]): boolean {
  return baitPool(family).some((f) => ranks.includes(f.rank));
}

/** The dishes that can be bait for a family. */
export function baitDishes(family: FishFamily): string[] {
  return FOOD_TYPES.filter((f) => knowsRecipe(undefined, f.id) && baitOk(f.id, family)).map((f) => f.id);
}
