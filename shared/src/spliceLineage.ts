// SPLICE LINEAGE (GP3-11): "grown from A + B" and "First found <date>" for a spliced seed. Derived only, nothing is stored: the pairs come
// from the recipe data (special + general rule, spliceRule.ts allRecipes), the date from the Book's own find counter (Player.seen).
import { allRecipes } from './spliceRule.ts';
import { pairKey } from './spliceData.ts';
import type { SeedId, SeenMap } from './types.ts';

export interface LineageLine {
  a: SeedId;
  b: SeedId;
  /** True = hand-authored recipe. */
  special: boolean;
  /** The player has harvested this pair (its key is in Player.splicesFound). */
  found: boolean;
}

export interface SpliceLineage {
  /** Pairs that make the seed: found ones first, then special, then by pair key. */
  lines: LineageLine[];
  /** First time the player found the seed (ms), or null when never found (or no record). */
  firstFoundAt: number | null;
}

let BY_RESULT: Map<string, LineageLine[]> | null = null;
function index(): Map<string, LineageLine[]> {
  if (!BY_RESULT) {
    BY_RESULT = new Map();
    for (const r of allRecipes()) {
      const list = BY_RESULT.get(r.result) ?? [];
      list.push({ a: r.a, b: r.b, special: r.special, found: false });
      BY_RESULT.set(r.result, list);
    }
  }
  return BY_RESULT;
}

/** True if some pair makes this seed. */
export function hasLineage(seed: string): boolean {
  return index().has(seed);
}

/** The lineage of a seed, or null when no pair makes it (a starter seed, a crop seed...). Pure. */
export function spliceLineage(seed: string, found: readonly string[], seen: Readonly<SeenMap>): SpliceLineage | null {
  const base = index().get(seed);
  if (!base) return null;
  const lines = base.map((l) => ({ ...l, found: found.includes(pairKey(l.a, l.b)) }));
  lines.sort((x, y) => Number(y.found) - Number(x.found) || Number(y.special) - Number(x.special) || pairKey(x.a, x.b).localeCompare(pairKey(y.a, y.b)));
  const entry = seen[seed];
  return { lines, firstFoundAt: entry && entry.count > 0 ? entry.firstSeenAt : null };
}

/** "Grown from A + B" for the best pair (names by `nameOf`), "and N more pairs" when several make it; null = no lineage. */
export function lineageText(l: SpliceLineage, nameOf: (id: string) => string): string | null {
  const top = l.lines[0];
  if (!top) return null;
  const more = l.lines.length - 1;
  return `Grown from ${nameOf(top.a)} + ${nameOf(top.b)}${more > 0 ? ` (and ${more} more pair${more === 1 ? '' : 's'})` : ''}`;
}

/** "First found 3 Dec 2026" (UTC), or null when never found. */
export function firstFoundText(l: SpliceLineage): string | null {
  if (l.firstFoundAt === null) return null;
  const d = new Date(l.firstFoundAt);
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]!;
  return `First found ${d.getUTCDate()} ${mon} ${d.getUTCFullYear()}`;
}
