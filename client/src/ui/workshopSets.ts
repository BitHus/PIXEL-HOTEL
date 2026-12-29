import { ITEM_SETS, orderSet, recipesAt, type ItemSet } from '@pixel-hotel/shared';

// Keep the Book's order intact. Lead with the newest collections in the Workshop.
const featured: ItemSet['id'][] = ['smithy', 'sea', 'lord', 'lamps', 'wizard', 'ruin', 'alchemy', 'armoury', 'lodge'];
const orders = recipesAt('order');
export const workshopSets = [
  ...featured.map(id => ITEM_SETS.find(set => set.id === id)!),
  ...ITEM_SETS.filter(set => !featured.includes(set.id)),
].map(set => ({ set, recipes: orders.filter(recipe => orderSet(recipe) === set) }));

export function ingredientLabel(name: string, have: number, required: number): string {
  return have < required ? `Need ${required - have} more ${name}` : `${name} ${have}/${required}`;
}
