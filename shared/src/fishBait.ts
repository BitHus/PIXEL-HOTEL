// GP3-9 BAIT FROM THE KITCHEN: a cooked dish in the bag is used up to AIM a species family (river, pond, deep) at the cast.
// Only the family and a rank floor (BAIT_RANK_FLOOR) are set; the size and the reel stay skill. Pure: no state change here
// (the API takes the dish through the ledger). Gate: a dish only works as bait if its value is under the cheapest catch it can
// bring (baitOk), so bait never costs more than the fish it buys.

import { FISH_TYPES, type CatchType, type FishFamily } from './fish.ts';
import { FOOD_TYPES } from './cooking.ts';
import { RANKS } from './ranks.ts';
import type { Rank } from './types.ts';

/** A bait cast rolls only fish of the family at this rank or better (no junk, no commons). */
export const BAIT_RANK_FLOOR: Rank = 'rare';

/** The catches a bait cast can roll: fish of the family at or above the floor. */
export function baitPool(family: FishFamily): CatchType[] {
  const floor = RANKS.indexOf(BAIT_RANK_FLOOR);
  return FISH_TYPES.filter((f) => !f.only && f.family?.includes(family) && RANKS.indexOf(f.rank) >= floor);
}

/** The cheapest catch a bait cast of this family can bring. */
export function baitMinValue(family: FishFamily): number {
  const pool = baitPool(family);
  return pool.length === 0 ? 0 : Math.min(...pool.map((f) => f.baseValue));
}

/** A dish (food id) works as bait for a family only while its value is under that cheapest catch. */
export function baitOk(dishId: string, family: FishFamily): boolean {
  const food = FOOD_TYPES.find((f) => f.id === dishId);
  return !!food && food.baseValue < baitMinValue(family);
}

/** The dishes that can be bait for a family. */
export function baitDishes(family: FishFamily): string[] {
  return FOOD_TYPES.filter((f) => baitOk(f.id, family)).map((f) => f.id);
}
