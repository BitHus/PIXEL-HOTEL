// GP3-2 MAKE-MAX EVERYWHERE: pure "how many can I make" and "repeat the last batch" helpers for the stove, the barrel, the forge
// and the workshop. Same inputs, same outputs as one-at-a-time making: no new faucet, only less tapping.

import { maxBatchWith } from './cooking.ts';
import { getFoodType, isFoodId } from './materials.ts';
import { brewCards } from './brewing.ts';
import type { RecipeKnower } from './recipeKnown.ts';
import { FORGE, smeltRecipe } from './forge.ts';
import type { Recipe } from './crafting.ts';
import type { BarId, DrinkId, MaterialId } from './types.ts';

type Bag = Partial<Record<MaterialId, number>>;

/** The most dishes of one recipe the stove can start now: the bag allows it, capped by the stepper cap (batchMax, skills included; the prep bonus comes on top, free). */
export function maxCookQty(materials: Bag, foodId: string, batchMax: number): number {
  if (!isFoodId(foodId)) return 0;
  return maxBatchWith(materials, getFoodType(foodId), Math.max(0, Math.floor(batchMax)));
}

/** Again on the stove: the same dish and the same quantity as the batch just collected, cut down to what the bag allows (0 = cannot). Never more than before. */
export function againCookQty(materials: Bag, last: { food: string; qty: number } | undefined, batchMax: number): number {
  if (!last) return 0;
  return Math.min(last.qty, maxCookQty(materials, last.food, batchMax));
}

/** Again at a barrel: true when the bag holds the crops of the same drink once more. A barrel brews one batch of fixed size, so there is no Max. */
export function canBrewAgain(materials: Bag, drink: DrinkId | undefined, eventOpen = false, who?: RecipeKnower): boolean {
  if (!drink) return false;
  return brewCards(materials, eventOpen, who).some((c) => c.id === drink && c.can);
}

/** The most bars the forge can smelt now: ore for orePerBar each AND the fee in gems for each. */
export function maxSmelts(materials: Bag, gems: number, bar: BarId): number {
  const r = smeltRecipe(bar);
  const byOre = Math.floor((materials[r.ore] ?? 0) / FORGE.orePerBar);
  const byFee = r.fee > 0 ? Math.floor(Math.max(0, gems) / r.fee) : byOre;
  return Math.max(0, Math.min(byOre, byFee));
}

/** The most copies of a workshop recipe the bag allows. A style is made once (0 or 1; 0 when owned). */
export function maxCrafts(recipe: Recipe, materials: Bag, ownsStyle = false): number {
  const style = recipe.makesKind === 'floor' || recipe.makesKind === 'wall';
  if (style && ownsStyle) return 0;
  const parts = Object.entries(recipe.inputs).filter(([, n]) => (n ?? 0) > 0);
  if (parts.length === 0) return 0;
  const n = Math.min(...parts.map(([id, k]) => Math.floor((materials[id as MaterialId] ?? 0) / (k ?? 1))));
  return style ? Math.min(1, n) : n; // SH1: furniture and items (dyes, stained glass) any number of times
}
