import { recipeViewer } from '../../api/recipeViewer.ts';
import {
  DRINK_TYPES, FIXED_FOOD_TYPES, SEED_YIELD, STATION_RECIPES, STOVE_BATCH_MAX, batchInputs, workInputs, getMaterialType,
  type CropType, type MaterialId, knowsRecipe } from '@pixel-hotel/shared';

type Stock = Partial<Record<MaterialId, number>>;

/** Budget for a full stove batch or a brew (two for the starter ale). Count only bag stock and the minimum ripe yield. */
export function seedPlans(crop: CropType, bag: Stock) {
  const price = crop.seedPrice;
  if (price === null) return [];
  const plan = (name: string, output: string, inputs: Stock) => {
    const need = inputs[crop.id]!;
    const plant = Math.max(0, Math.ceil((need - (bag[crop.id] ?? 0)) / SEED_YIELD[crop.rank].min));
    const buy = Math.max(0, plant - (bag[crop.seed] ?? 0));
    const missing: string[] = [];
    for (const [id, count] of Object.entries(inputs) as [MaterialId, number][]) {
      if (id === crop.id) continue;
      const short = count - (bag[id] ?? 0);
      if (short > 0) missing.push(getMaterialType(id).name + ' x' + short);
    }
    return { name, output, need, plant, buy, cost: buy * price, missing };
  };
  // Prefer a recipe whose other ingredients are already on hand. Preserve cookbook order for ties.
  const meals = FIXED_FOOD_TYPES.filter(f => knowsRecipe(recipeViewer(), f.id) && f.inputs[crop.id])
    .map(f => plan(f.name, STOVE_BATCH_MAX + ' dishes', batchInputs(f, STOVE_BATCH_MAX)));
  const brews = DRINK_TYPES.filter(d => !d.event && knowsRecipe(recipeViewer(), d.id) && d.inputs[crop.id])
    .map(d => {
      if (d.id !== 'root_ale') return plan(d.name, d.mugs + ' mugs', d.inputs);
      const inputs = Object.fromEntries(Object.entries(d.inputs).map(([id, n]) => [id, n * 2]));
      return plan(d.name + ' x2', d.mugs * 2 + ' mugs', inputs);
    });
  // THE KITCHEN CHAIN: a crop that goes straight into no dish (wheat) shows what the mill makes of it.
  if (!meals.length && !brews.length) for (const r of STATION_RECIPES.filter(r => r.inputs[crop.id])) {
    const { name } = getMaterialType(r.makes);
    meals.push(plan(name, `${STOVE_BATCH_MAX} ${name.toLowerCase()}`, workInputs(r, STOVE_BATCH_MAX)));
  }
  return [meals, brews].flatMap(list => list.sort((a, b) => a.missing.length - b.missing.length).slice(0, 1));
}
