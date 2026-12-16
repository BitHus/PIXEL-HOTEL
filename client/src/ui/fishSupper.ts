import { BASE_CATCH_TYPES, FOOD_TYPES, canCookWith, slotOfDish, slotShadowed, type FoodType, type MaterialId } from '@pixel-hotel/shared';

const baseFish = new Set<string>(BASE_CATCH_TYPES.filter(c => c.kind === 'fish').map(c => c.id));
export const isBaseFish = (id: string): boolean => baseFish.has(id);

/** Preserve data order in each group. Only fixed recipes stay visible when ingredients are missing. */
export function stoveRecipes(materials: Partial<Record<MaterialId, number>>) {
  const ready: FoodType[] = [];
  const missing: FoodType[] = [];
  for (const food of FOOD_TYPES) {
    if (slotShadowed(food.id)) continue;
    if (canCookWith(materials, food)) ready.push(food);
    else if (!slotOfDish(food.id)) missing.push(food);
  }
  return { ready, missing };
}

/** Use the bag after the catch was banked. The suggestion must use that particular fish. */
export function fishSupper(id: string, materials: Partial<Record<MaterialId, number>>): string | null {
  if (!isBaseFish(id)) return null;
  return stoveRecipes(materials).ready.find(food => Object.hasOwn(food.inputs, id))?.name ?? null;
}
