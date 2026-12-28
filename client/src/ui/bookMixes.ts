import { recipeViewer } from '../api/recipeViewer.ts';
import { bookEntries, DRINK_TYPES, isSeedId, nextMix, pairKey, recipeFor, seedGrows, type NextMix, type Player, type SeedId, type SpliceRecipe, knowsRecipe } from '@pixel-hotel/shared';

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

/** The pair to try after finding `seed`; `came` = the seed popped out and still lies on the ground (it counts as in the bag). */
export function nextMixOf(seed: SeedId, p: Pick<Player, 'splicesFound' | 'materials' | 'seen'>, came = false): NextMix | null {
  const hand = Object.entries(p.materials).filter(([id, n]) => isSeedId(id) && (n ?? 0) > 0).map(([id]) => id as SeedId);
  return nextMix(seed, { found: p.splicesFound, seen: p.seen, hand: came ? [...hand, seed] : hand });
}

/** The pair a discovery card already named, while it is not found yet; a seed picked up since is no longer missing. */
export function keptMix(idea: NextMix | null, p: Pick<Player, 'splicesFound' | 'materials'>): NextMix | null {
  if (!idea || p.splicesFound.includes(pairKey(idea.a, idea.b))) return null;
  return { ...idea, missing: idea.missing.filter((s) => (p.materials[s] ?? 0) < 1) };
}

/** A special mix has its own sheet. A general mix can lead only to a seed already seen. */
export function discoverySheet(key: string, player: { splicesFound: readonly string[]; seen: Readonly<Record<string, unknown>> }): string | null {
  if (!player.splicesFound.includes(key)) return null;
  const recipe = knownMixes([key])[0];
  if (!recipe) return null;
  const entries = bookEntries('splice');
  if (entries.some(e => e.key === key)) return key;
  if (player.seen[recipe.result] === undefined) return null;
  return entries.find(e => e.kind === 'spliceSeed' && e.id === recipe.result)?.key ?? null;
}

/** Bag checklist for starting each selected mix once, from scratch. */
export function mixChecklist(recipes: readonly SpliceRecipe[], bag: Partial<Record<SeedId, number>>) {
  const counts = new Map<SeedId, number>();
  for (const { a, b } of recipes) {
    for (const seed of [a, b]) counts.set(seed, (counts.get(seed) ?? 0) + 1);
  }
  return Array.from(counts, ([seed, need]) => {
    const have = bag[seed] ?? 0;
    return { seed, have, need, missing: Math.max(0, need - have) };
  });
}

export function relatedMixes(seed: SeedId, recipes: readonly SpliceRecipe[]) {
  const harvest = seedGrows(seed);
  return {
    parents: recipes.filter(r => r.result === seed),
    next: recipes.filter(r => r.a === seed || r.b === seed),
    drinks: harvest.kind === 'material'
      ? DRINK_TYPES.filter(d => !d.event && knowsRecipe(recipeViewer(), d.id) && (d.inputs[harvest.id] ?? 0) > 0)
      : [],
  };
}
