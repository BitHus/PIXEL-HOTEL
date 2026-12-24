// THE PANTRY CARD's words and lists (pure, tested): what the bag can cook and brew now, and what is in store. Drawn by pantryCard.ts.
import { recipeViewer } from '../api/recipeViewer.ts';
import { DRINK_TYPES, FOOD_TYPES, STOVE_BATCH_MAX, brewCards, getMaterialType, maxBatchWith, type DrinkId, type FoodId, type MaterialId, knowsRecipe } from '@pixel-hotel/shared';
import { stoveRecipes } from './fishSupper.ts';

export interface PantryList {
  cook: { id: FoodId; name: string; dishes: number }[];
  brew: { id: DrinkId; name: string; mugs: number }[];
  /** Ingredients in the bag, most first. */
  store: { id: MaterialId; count: number }[];
  /** Nothing to cook and nothing to brew: the dish that is closest and what it lacks. */
  short: { dish: string; id: MaterialId; need: number } | null;
}

const ingredients = (): MaterialId[] => [...new Set([...FOOD_TYPES, ...DRINK_TYPES].filter((t) => knowsRecipe(recipeViewer(), t.id)).flatMap((t) => Object.keys(t.inputs) as MaterialId[]))];

export function pantryList(bag: Partial<Record<MaterialId, number>>, batchMax = STOVE_BATCH_MAX): PantryList {
  const recipes = stoveRecipes(bag);
  const cook = recipes.ready.map((f) => ({ id: f.id, name: f.name, dishes: maxBatchWith(bag, f, batchMax) }));
  const brew = brewCards(bag, false, recipeViewer()).filter((c) => c.can).map((c) => ({ id: c.id, name: getMaterialType(c.id).name, mugs: c.mugs }));
  const store = ingredients().filter((id) => (bag[id] ?? 0) > 0).map((id) => ({ id, count: bag[id]! })).sort((a, b) => b.count - a.count);
  let short: PantryList['short'] = null;
  if (!cook.length && !brew.length) {
    let least = Infinity;
    for (const f of recipes.missing) {
      const lacks = (Object.entries(f.inputs) as [MaterialId, number][]).map(([id, n]) => ({ id, need: n - (bag[id] ?? 0) })).filter((x) => x.need > 0);
      const total = lacks.reduce((n, x) => n + x.need, 0);
      if (lacks[0] && total < least) {
        least = total;
        short = { dish: f.name, ...lacks[0] };
      }
    }
  }
  return { cook, brew, store, short };
}

/** One line: "Roasted turnip needs 1 more turnip." */
export function shortLine(s: NonNullable<PantryList['short']>): string {
  return `${s.dish} needs ${s.need} more ${getMaterialType(s.id).name.toLowerCase()}.`;
}
