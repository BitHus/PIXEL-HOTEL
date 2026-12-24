import { recipeViewer } from '../api/recipeViewer.ts';
import { brewCards, getDrinkType, maxBatchWith, type DrinkId, type FoodType, type MaterialId, type Player } from '@pixel-hotel/shared';

/** Try one barrel against the same harvest. Only a smaller cook spends less.
 * Keep the largest batch, favouring the seasonal recipe on a tie. */
export function splitHarvest(food: FoodType, materials: Player['materials'], crop: MaterialId, limit: number, eventOpen: boolean) {
  if (!Object.hasOwn(food.inputs, crop)) return null;
  let best: { qty: number; drink: DrinkId } | null = null;
  for (const card of brewCards(materials, eventOpen, recipeViewer())) {
    if (!card.can || !card.inputs.some(i => i.id === crop)) continue;
    const rest = { ...materials };
    for (const i of card.inputs) rest[i.id] = i.have - i.need;
    const qty = maxBatchWith(rest, food, limit);
    if (!qty || (best && qty < best.qty)) continue;
    const drink = getDrinkType(card.id);
    if (best && qty === best.qty && !drink.event) continue;
    best = { qty, drink: card.id };
  }
  return best;
}
