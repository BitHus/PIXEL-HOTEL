import { knownMixes } from '../../ui/bookMixes.ts';

/** Prefer a ready mix, then the fewest missing parents. Ties keep journal order. */
export function knownPair(
  result: string,
  found: readonly string[],
  stock: Readonly<Record<string, number | undefined>>,
): { a: string; b: string; missing: string[] } | null {
  let best: { a: string; b: string; missing: string[] } | null = null;
  for (const { a, b, result: seed } of knownMixes(found)) {
    if (seed !== result) continue;
    const missing = [a, b].filter(id => (stock[id] ?? 0) < 1);
    if (!missing.length) return { a, b, missing };
    if (!best || missing.length < best.missing.length) best = { a, b, missing };
  }
  return best;
}

/** The two starter cards already name each other. Offer their experiment without
 * unlocking its result or replacing a recipe the player has discovered. */
export function cardPair(id: string, found: readonly string[], stock: Readonly<Record<string, number | undefined>>) {
  const known = knownPair(id, found, stock);
  if (known || (id !== 'dirt_seed' && id !== 'stone_seed')) return known;
  const a = 'dirt_seed', b = 'stone_seed';
  return { a, b, missing: [a, b].filter(seed => (stock[seed] ?? 0) < 1), experiment: true };
}

/** The tip under a seed taken in the hand: "Turnip seeds have not met ...", "Dirt seed has not met ...". */
export const notMetLine = (name: string, mates: readonly string[]): string =>
  ` ${/seeds$/i.test(name) ? 'have' : 'has'} not met ${mates.slice(0, 2).join(' or ')} yet. Tap a young plant with it.`;
