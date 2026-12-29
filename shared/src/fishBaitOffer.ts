// GP3-9 client helper: which (family, dish) bait choices to OFFER before a cast, from the bag. Pure.
import { FISH_FAMILIES, type FishFamily } from './fish.ts';
import { baitDishes, baitPool, type BaitAim } from './fishBait.ts';
import { SHOP_BAITS } from './fishMarket.ts';
import { getFoodType } from './materials.ts';
import type { MaterialId } from './types.ts';

export interface BaitOffer {
  family: BaitAim;
  /** Food id (or a shop bait's id) used as bait. */
  dish: string;
  name: string;
  /** How many of this dish the bag holds ("You have N"). */
  count: number;
}

export const FAMILY_LABEL: Record<BaitAim, string> = { any: 'Any', river: 'River', pond: 'Pond', deep: 'Deep' };

/** BAIT 4 DEC: plain words for what a bait brings ('pond fish'), for the bait tray's info line. */
export const FAMILY_FISH_WORDS: Record<BaitAim, string> = { any: 'fish of any water', river: 'river fish', pond: 'pond fish', deep: 'deep-water fish' };

/** The fish a bait of this family can bring (ids, cheapest first): the info line's little icons. */
export function baitFishIds(family: BaitAim): string[] {
  return baitPool(family)
    .sort((a, b) => a.baseValue - b.baseValue)
    .map((f) => f.id);
}

/** The effect of a bait in plain words (the real rule: the cast rolls only that family, rare or better; the dish is used up). */
export function baitEffectText(family: BaitAim, id = ''): string {
  if (family === 'any') return `${SHOP_BAITS.find((b) => b.id === id)?.gives ?? ''} Uses 1.`.trim();
  return `Next cast: a rare or better ${FAMILY_FISH_WORDS[family]}. Uses 1.`;
}

/** The bait to start with: the dish remembered on this device while the bag still holds it, else none (bait uses up a menu dish). */
export function defaultBait(offers: readonly BaitOffer[], rememberedDish: string | null): BaitOffer | null {
  return rememberedDish ? (offers.find((o) => o.dish === rememberedDish) ?? null) : null;
}

/** One offer per dish the bag holds (count >= 1) that baitOk accepts for its ONE family (BAIT 4 DEC); family order river, pond, deep, then by name; the shop bait last, best first. */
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
  for (const b of [...SHOP_BAITS].reverse()) if ((materials[b.id] ?? 0) >= 1) out.push({ family: 'any', dish: b.id, name: b.name, count: materials[b.id]! });
  return out;
}

/** Keep a chosen offer only while the bag still holds the dish (else null = no bait). */
export function stillOffered(offers: readonly BaitOffer[], pick: { family: BaitAim; dish: string } | null): BaitOffer | null {
  return pick ? offers.find((o) => o.family === pick.family && o.dish === pick.dish) ?? null : null;
}
