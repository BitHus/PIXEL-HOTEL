import { stageOpen } from '../three/game/stageStore.ts';
import { recipeViewer } from '../api/recipeViewer.ts';
import { BASE_CATCH_TYPES, CROP_TYPES, FOOD_TYPES, canCookWith, getMaterialType, slotOfDish, slotShadowed, type FoodType, type MaterialId, knowsRecipe } from '@pixel-hotel/shared';

const baseFish = new Set<string>(BASE_CATCH_TYPES.filter(c => c.kind === 'fish').map(c => c.id));
export const isBaseFish = (id: string): boolean => baseFish.has(id);

type StoveRecipes = { ready: FoodType[]; missing: FoodType[] };

/** Reuse the current stove list when changing the crop selection. */
export function filterStoveRecipes(recipes: StoveRecipes, ingredient?: MaterialId): StoveRecipes {
  if (ingredient === undefined) return recipes;
  const uses = (food: FoodType) => Object.hasOwn(food.inputs, ingredient);
  return { ready: recipes.ready.filter(uses), missing: recipes.missing.filter(uses) };
}

/** Preserve data order in each group. Only fixed recipes stay visible when ingredients are missing. */
export function stoveRecipes(materials: Partial<Record<MaterialId, number>>, ingredient?: MaterialId): StoveRecipes {
  const ready: FoodType[] = [];
  const missing: FoodType[] = [];
  for (const food of FOOD_TYPES) {
    if (food.at || slotShadowed(food.id) || !knowsRecipe(recipeViewer(), food.id)) continue;
    if (canCookWith(materials, food)) ready.push(food);
    else if (!slotOfDish(food.id) && (food.id !== 'kroket' || stageOpen('mill'))) missing.push(food);
  }
  return filterStoveRecipes({ ready, missing }, ingredient);
}

/** Crop filters follow crop catalog order, even when inventory order or recipe readiness changes. */
export function heldStoveCrops(materials: Partial<Record<MaterialId, number>>, recipes = stoveRecipes(materials)): MaterialId[] {
  const { ready, missing } = recipes;
  const visible = new Set([...ready, ...missing].flatMap(food => Object.keys(food.inputs)));
  return CROP_TYPES.filter(crop => (materials[crop.id] ?? 0) > 0 && visible.has(crop.id)).map(crop => crop.id);
}

/** Match the stove's first ready dish or show what one serving of its first visible fixed recipe lacks. */
export function cropSupper(id: string, stock: (id: MaterialId) => number): string | null {
  const crop = CROP_TYPES.find(c => c.id === id);
  if (!crop) return null;
  const held = stock(crop.id);
  if (!(held > 0)) return null;
  const bag: Partial<Record<MaterialId, number>> = { [crop.id]: held };
  for (const food of FOOD_TYPES) {
    if (!Object.hasOwn(food.inputs, crop.id)) continue;
    for (const key of Object.keys(food.inputs) as MaterialId[]) bag[key] ??= stock(key);
  }
  const { ready, missing } = stoveRecipes(bag, crop.id);
  if (ready[0]) return `At the stove: ${ready[0].name}.`;
  const dish = missing[0];
  if (!dish) return null;
  const short: string[] = [];
  for (const [key, need] of Object.entries(dish.inputs) as [MaterialId, number][]) {
    const count = need - (bag[key] ?? 0);
    if (count > 0) short.push(`${count} more ${getMaterialType(key).name.toLowerCase()}`);
  }
  return `${dish.name} needs ${short.join(' and ')}.`;
}

/** Use the bag after the catch was banked. The suggestion must use that particular fish. */
export function fishSupper(id: string, materials: Partial<Record<MaterialId, number>>): string | null {
  if (!isBaseFish(id)) return null;
  return stoveRecipes(materials).ready.find(food => Object.hasOwn(food.inputs, id))?.name ?? null;
}

/** No ready dish for this catch: name the fixed recipe that is closest, e.g. "Grilled perch needs 1 more turnip". Null if a dish is ready or none uses the fish. */
export function fishNeed(id: string, materials: Partial<Record<MaterialId, number>>): string | null {
  if (!isBaseFish(id) || (materials[id as MaterialId] ?? 0) < 1) return null;
  const { ready, missing } = stoveRecipes(materials);
  if (ready.some(food => Object.hasOwn(food.inputs, id))) return null;
  let best: { name: string; short: string[]; total: number } | null = null;
  for (const dish of missing) {
    if (!Object.hasOwn(dish.inputs, id)) continue;
    const short: string[] = [];
    let total = 0;
    for (const [key, need] of Object.entries(dish.inputs) as [MaterialId, number][]) {
      const count = need - (materials[key] ?? 0);
      if (count > 0) { short.push(`${count} more ${getMaterialType(key).name.toLowerCase()}`); total += count; }
    }
    if (total > 0 && (!best || total < best.total)) best = { name: dish.name, short, total };
  }
  return best ? `${best.name} needs ${best.short.join(' and ')}` : null;
}
