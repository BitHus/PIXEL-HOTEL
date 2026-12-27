import { bagMaterials, clothingCount, getFurnitureType, getMaterialType, getRecipe, isSeen, type MaterialId, type Player, type RunBag } from '@pixel-hotel/shared';

const cryptDeeds = ['knight_helm', 'skull_cap', 'ember_torch', 'buckler', 'dusk_wings'];
type Wardrobe = Pick<Player, 'wardrobe' | 'seen'>;

/** Kill rewards are granted outside the run bag, even when the player fell later. */
export function newCryptWearables(before: Wardrobe | null, after: Wardrobe): string[] {
  if (!before) return [];
  return cryptDeeds.filter(id => !isSeen(before.seen, id) && !clothingCount(before, id) && clothingCount(after, id) > 0);
}

/** Only suggest a trophy when an ingredient actually made it home. Stock already includes this run. */
export function skullTrophyHint(banked: RunBag, stock: Player['materials']): string | null {
  const recipe = getRecipe('skull_trophy');
  const brought = bagMaterials(banked);
  const ids = Object.keys(recipe.inputs) as MaterialId[];
  if (!ids.some(id => (brought[id] ?? 0) > 0)) return null;
  const name = getFurnitureType(recipe.makes).name;
  const missing = ids.flatMap(id => {
    const n = recipe.inputs[id]! - (stock[id] ?? 0);
    return n > 0 ? [n + ' ' + getMaterialType(id).name.toLowerCase()] : [];
  });
  return missing.length
    ? `Workshop · ${name} still needs ${missing.join(' and ')}.`
    : `Make a ${name} for your tavern in Workshop → Crafting.`;
}
