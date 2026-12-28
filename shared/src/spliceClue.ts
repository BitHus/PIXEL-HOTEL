// GP3-4 SPLICE CLUE LADDER (docs/RESEARCH-GAMEPLAY-3DEC.md GP3-4). How much a NEW splice mix gives away grows with how often its seeds were
// already spliced (a "try" = a pair in Player.splicesFound, so no save change):
//   rung 0: nothing ("?" and the rank only);
//   rung 1 (a seed in SPLICE_CLUE_TRIES found pairs): the result's CATEGORY ("This grows a drink.");
//   rung 2 (a seed in SPLICE_SILHOUETTE_TRIES found pairs): the result's SILHOUETTE (dark icon) in the dialog and on the Book's recipe card.
// Never the name. COULD TRY: seeds in the bag that make something with another seed in the bag in a pair never found glow once (the client
// remembers which pairs already glowed, device only). Pure; no rng, no clock.
// NEXT MIX (28 Dec): every discovery points at ONE pair to try next (discovery card, Book sheet): the two seeds by name, what they make only
// as a dark silhouette. A gift of the discovery, apart from the rungs; a special (hand-authored) pair is never given away.

import { SPLICE_CLUE_TRIES, SPLICE_SILHOUETTE_TRIES } from './config.ts';
import { pairKey } from './spliceData.ts';
import { isStarterSeed, allSeedIds } from './seeds.ts';
import { fnv1a32, isSpecialPair, spliceResult } from './spliceRule.ts';
import type { SeedId } from './types.ts';

export type ClueRung = 0 | 1 | 2;

/** How many found pairs (Player.splicesFound keys "a+b") hold this seed. */
export function seedTries(seed: string, found: readonly string[]): number {
  let n = 0;
  for (const k of found) if (k.split('+').includes(seed)) n++;
  return n;
}

/** The rung of a pair: by the MORE tried of its two seeds. A found pair itself is not special here (the caller shows the known result). */
export function clueRung(a: string, b: string, found: readonly string[]): ClueRung {
  const tries = Math.max(seedTries(a, found), seedTries(b, found));
  if (tries >= SPLICE_SILHOUETTE_TRIES) return 2;
  if (tries >= SPLICE_CLUE_TRIES) return 1;
  return 0;
}

/** The Book's recipe card: show the result as a silhouette (not found yet, and an ingredient reached rung 2). */
export function bookRecipeSilhouette(recipe: { a: string; b: string }, found: readonly string[]): boolean {
  return !found.includes(pairKey(recipe.a, recipe.b)) && clueRung(recipe.a, recipe.b, found) >= 2;
}

/**
 * COULD TRY: for every seed in the bag, the keys of the pairs it makes something with another seed in the bag that were never found.
 * Seeds without such a pair are left out. `bagSeeds` = the seed ids with a count above 0 (any order, duplicates ignored).
 */
export function couldTryPairs(bagSeeds: readonly SeedId[], found: readonly string[]): Map<SeedId, string[]> {
  const seeds = [...new Set(bagSeeds)].sort();
  const done = new Set(found);
  const out = new Map<SeedId, string[]>();
  for (let i = 0; i < seeds.length; i++) {
    for (let j = i + 1; j < seeds.length; j++) {
      const a = seeds[i]!;
      const b = seeds[j]!;
      const key = pairKey(a, b);
      if (done.has(key) || !spliceResult(a, b)) continue;
      out.set(a, [...(out.get(a) ?? []), key]);
      out.set(b, [...(out.get(b) ?? []), key]);
    }
  }
  return out;
}

/** The seeds that glow now: a could-try pair not in `glowed` (the pair keys that already glowed once). Sorted by id. */
export function glowingSeeds(pairs: ReadonlyMap<SeedId, readonly string[]>, glowed: readonly string[]): SeedId[] {
  const seen = new Set(glowed);
  return [...pairs.entries()].filter(([, keys]) => keys.some((k) => !seen.has(k))).map(([s]) => s).sort();
}

/** After the player looked at a glowing seed: `glowed` plus its could-try pairs (no duplicates, order kept). */
export function markGlowed(glowed: readonly string[], keys: readonly string[]): string[] {
  const out = [...glowed];
  for (const k of keys) if (!out.includes(k)) out.push(k);
  return out;
}

/** The other seeds of a seed's could-try pairs (keys "a+b"), sorted by id: what to try it with. Pure. */
export function couldTryPartners(seed: SeedId, keys: readonly string[]): SeedId[] {
  const out = new Set<SeedId>();
  for (const k of keys) for (const s of k.split('+')) if (s !== seed) out.add(s as SeedId);
  return [...out].sort();
}

export interface NextMix {
  a: SeedId;
  b: SeedId;
  /** The seed the pair makes: draw it ONLY as a silhouette, never its name. */
  result: SeedId;
  /** The seeds of the pair that are not in the bag (empty = it can be tried now). */
  missing: SeedId[];
}

/** At most this many bag seeds are paired with each other (the whole bag still meets the new seed). */
const NEXT_BAG_MAX = 40;

/**
 * One pair to try after finding `result`: never found before, never a special recipe. The first of these that has one: the new seed with a
 * seed in the bag; two seeds in the bag; the new seed with a seed the player has seen (or any starter seed); a bag seed with such a seed; two
 * starters. Within a step a result the player never had goes first, then a pure hash of the pair (so it varies per discovery, and stays the
 * same as long as the bag does). `hand` = seed ids with a count above 0 (with the new seed when it came). Null = nothing left to find.
 */
export function nextMix(result: SeedId, p: { found: readonly string[]; hand: readonly SeedId[]; seen: Readonly<Record<string, unknown>> }): NextMix | null {
  const found = new Set(p.found);
  const hand = [...new Set(p.hand)].sort();
  const held = new Set(hand);
  const bag = hand.slice(0, NEXT_BAG_MAX);
  const met = allSeedIds().filter((s) => p.seen[s] !== undefined || isStarterSeed(s));
  const steps: readonly (readonly [readonly SeedId[], readonly SeedId[]])[] = [
    [held.has(result) ? [result] : [], hand],
    [bag, bag],
    [[result], met],
    [bag, met],
    [met, met],
  ];
  for (const [left, right] of steps) {
    let best: NextMix | null = null;
    let score = Infinity;
    for (const a of left) {
      for (const b of right) {
        const key = pairKey(a, b);
        if (a === b || found.has(key) || isSpecialPair(a, b)) continue;
        const made = spliceResult(a, b);
        if (!made) continue;
        const s = (p.seen[made] === undefined ? 0 : 1) + fnv1a32(`next|${result}|${key}`) / 4294967296;
        if (s < score) {
          score = s;
          best = { a, b, result: made, missing: [a, b].filter((x) => !held.has(x)) };
        }
      }
    }
    if (best) return best;
  }
  return null;
}
