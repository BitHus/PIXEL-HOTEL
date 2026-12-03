// GP3-9 client helper: which (family, dish) bait choices to OFFER before a cast, from the bag. Pure.
import { FISH_FAMILIES, type FishFamily } from './fish.ts';
import { baitDishes } from './fishBait.ts';
import { getFoodType } from './materials.ts';
import type { MaterialId } from './types.ts';

export interface BaitOffer {
  family: FishFamily;
  /** Food id used as bait. */
  dish: string;
  name: string;
  /** How many of this dish the bag holds ("You have N"). */
  count: number;
}

export const FAMILY_LABEL: Record<FishFamily, string> = { river: 'River', pond: 'Pond', deep: 'Deep' };

/** One offer per family and dish the bag holds (count >= 1) that baitOk accepts; family order river, pond, deep, then by name. */
export function baitOffers(materials: Partial<Record<MaterialId, number>>): BaitOffer[] {
  const out: BaitOffer[] = [];
  for (const family of FISH_FAMILIES) {
    const rows: BaitOffer[] = [];
    for (const dish of baitDishes(family)) {
      const count = materials[dish as MaterialId] ?? 0;
      if (count < 1) continue;
      rows.push({ family, dish, name: getFoodType(dish as never)?.name ?? dish, count });
    }
    rows.sort((a, b) => a.name.localeCompare(b.name));
    out.push(...rows);
  }
  return out;
}

/** Keep a chosen offer only while the bag still holds the dish (else null = no bait). */
export function stillOffered(offers: readonly BaitOffer[], pick: { family: FishFamily; dish: string } | null): BaitOffer | null {
  return pick ? offers.find((o) => o.family === pick.family && o.dish === pick.dish) ?? null : null;
}
