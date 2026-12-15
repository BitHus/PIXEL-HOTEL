import { DRINK_TYPES, isSeedId, pairKey, recipeFor, seedGrows, type SeedId, type SpliceRecipe } from '@pixel-hotel/shared';

// Reconstruct only pairs in the player's journal. Owning a result does not reveal a pair.
export function knownMixes(keys: readonly string[]): SpliceRecipe[] {
  const recipes: SpliceRecipe[] = [];
  for (const key of new Set(keys)) {
    const [a, b] = key.split('+');
    if (!a || !b || !isSeedId(a) || !isSeedId(b) || pairKey(a, b) !== key) continue;
    const recipe = recipeFor(a, b);
    if (recipe) recipes.push(recipe);
  }
  return recipes;
}

export function relatedMixes(seed: SeedId, recipes: readonly SpliceRecipe[]) {
  const harvest = seedGrows(seed);
  return {
    parents: recipes.filter(r => r.result === seed),
    next: recipes.filter(r => r.a === seed || r.b === seed),
    drinks: harvest.kind === 'material'
      ? DRINK_TYPES.filter(d => !d.event && (d.inputs[harvest.id] ?? 0) > 0)
      : [],
  };
}
