// SH7 WORKBENCH DISCOVERY + GP3-3 BENCH HINTS (docs/RESEARCH-SHOTS-3DEC.md SH7, docs/RESEARCH-GAMEPLAY-3DEC.md GP3-3, NOTES SH7 WORKBENCH).
// The Workshop's Bench tab: put up to BENCH_SLOTS materials from the bag on a small grid and press Try. A set whose kinds AND counts are
// exactly a recipe's inputs (shared/data/recipes.json, every station) is a RIGHT SET: the recipe goes into Player.benchFound (the bench
// notes) and can be crafted at once (Craft / Max use the normal craft rule). A wrong set says in words how close it came, never which
// recipe ("Right things, wrong count.", "Two of these belong together." ...), and counts one miss toward the recipe it came closest to;
// after BENCH_SILHOUETTE_TRIES misses toward one recipe the notes show its SILHOUETTE (the hint ladder), never its inputs.
// The bench never takes or gives anything (no ledger entry): the materials only have to BE in the bag. Pure; no rng, no clock.

import { BENCH_SILHOUETTE_TRIES, BENCH_SLOT_MAX, BENCH_SLOTS } from './config.ts';
import { RECIPES, type Recipe } from './crafting.ts';
import { isMaterialId } from './materials.ts';
import type { MaterialId, Player } from './types.ts';

export interface BenchSlot {
  id: MaterialId;
  n: number;
}

/** How a try reads, best first. 'match' = a right set; the rest are misses (GP3-3 near-miss words). */
export type BenchHint = 'match' | 'count' | 'missing' | 'extra' | 'pair' | 'one' | 'none';

export interface BenchRead {
  hint: BenchHint;
  /** The words the bench says. */
  words: string;
  /** 'match': every recipe with exactly these inputs (two recipes may share a set). Else empty. */
  matches: string[];
  /** A miss: the recipe the set came closest to (its miss counts toward it). Null for 'match' and 'none'. Never shown to the player. */
  near: string | null;
}

/** What GameAPI.benchTry answers: the read plus the recipes this try found for the first time. */
export interface BenchTryResult extends BenchRead {
  fresh: string[];
}

/** One bench try on the player: null for a bad bench or one the bag does not hold; else the read and the player with it recorded. */
export function tryBench(player: Player, slots: readonly BenchSlot[]): { result: BenchTryResult; player: Player } | null {
  const totals = benchTotals(slots);
  if (!totals || Object.keys(totals).length === 0 || !benchFits(totals, player.materials)) return null;
  const read = readBench(totals);
  const next = recordBench(player, read);
  const before = new Set(player.benchFound ?? []);
  const fresh = (next.benchFound ?? []).filter((id) => !before.has(id));
  return { result: { ...read, fresh }, player: next };
}

/** The bench as one bag: each material once with its total. Null if a slot is not a real material, not a whole count from 1 to BENCH_SLOT_MAX, or there are more than BENCH_SLOTS kinds. */
export function benchTotals(slots: readonly BenchSlot[]): Partial<Record<MaterialId, number>> | null {
  const out: Partial<Record<MaterialId, number>> = {};
  for (const s of slots) {
    if (!s || typeof s.id !== 'string' || !isMaterialId(s.id)) return null;
    if (!Number.isInteger(s.n) || s.n < 1) return null;
    out[s.id] = (out[s.id] ?? 0) + s.n;
    if ((out[s.id] ?? 0) > BENCH_SLOT_MAX) return null;
  }
  return Object.keys(out).length > BENCH_SLOTS ? null : out;
}

/** True if the bag holds everything on the bench. */
export function benchFits(totals: Partial<Record<MaterialId, number>>, materials: Partial<Record<string, number>>): boolean {
  return Object.entries(totals).every(([id, n]) => (materials[id] ?? 0) >= (n ?? 0));
}

const WORDS: Record<BenchHint, string> = {
  match: 'That makes something!',
  count: 'Right things, wrong count.',
  missing: 'These belong together, but something is missing.',
  extra: 'Something here does not belong.',
  pair: 'Two of these belong together.',
  one: 'Not quite. One of these is used in something.',
  none: 'Nothing comes of this.',
};

const kindsOf = (r: Recipe): string[] => Object.entries(r.inputs).filter(([, n]) => (n ?? 0) > 0).map(([id]) => id);

/** Reads a bench (totals from benchTotals). An empty bench reads as 'none'. */
export function readBench(totals: Partial<Record<MaterialId, number>>, recipes: readonly Recipe[] = RECIPES): BenchRead {
  const mine = Object.entries(totals).filter(([, n]) => (n ?? 0) > 0) as [string, number][];
  if (mine.length === 0) return { hint: 'none', words: WORDS.none, matches: [], near: null };
  const have = new Map(mine);
  let best: { r: Recipe; shared: number; off: number; dist: number } | null = null;
  const matches: string[] = [];
  for (const r of recipes) {
    const kinds = kindsOf(r);
    const shared = kinds.filter((k) => have.has(k)).length;
    if (shared === 0) continue;
    const off = mine.length - shared + (kinds.length - shared);
    const dist = kinds.reduce((d, k) => (have.has(k) ? d + Math.abs((have.get(k) ?? 0) - (r.inputs[k as MaterialId] ?? 0)) : d), 0);
    if (off === 0 && dist === 0) {
      matches.push(r.id);
      continue;
    }
    if (!best || shared > best.shared || (shared === best.shared && (off < best.off || (off === best.off && dist < best.dist)))) best = { r, shared, off, dist };
  }
  if (matches.length > 0) return { hint: 'match', words: WORDS.match, matches, near: null };
  if (!best) return { hint: 'none', words: WORDS.none, matches: [], near: null };
  const kinds = kindsOf(best.r);
  const extra = mine.length - best.shared;
  const missing = kinds.length - best.shared;
  let hint: BenchHint;
  if (extra === 0 && missing === 0) hint = 'count';
  else if (extra === 0) hint = 'missing';
  else if (missing === 0) hint = 'extra';
  else hint = best.shared >= 2 ? 'pair' : 'one';
  const words = hint === 'pair' && best.shared >= 3 ? 'Three of these belong together.' : hint === 'missing' && mine.length === 1 ? 'This goes into something, but not alone.' : WORDS[hint];
  return { hint, words, matches: [], near: best.r.id };
}

/** Records a read on the player: a right set adds its recipes to benchFound (and clears their misses); a miss counts toward `near` unless already found. */
export function recordBench(player: Player, read: BenchRead): Player {
  const found = player.benchFound ?? [];
  if (read.hint === 'match') {
    const fresh = read.matches.filter((id) => !found.includes(id));
    if (fresh.length === 0) return player;
    const misses = { ...(player.benchMisses ?? {}) };
    for (const id of fresh) delete misses[id];
    return { ...player, benchFound: [...found, ...fresh], benchMisses: misses };
  }
  if (!read.near || found.includes(read.near)) return player;
  const misses = player.benchMisses ?? {};
  return { ...player, benchMisses: { ...misses, [read.near]: (misses[read.near] ?? 0) + 1 } };
}

/** The recipes found at the bench that still exist, in recipes.json order. */
export function benchFoundRecipes(player: Player, recipes: readonly Recipe[] = RECIPES): Recipe[] {
  const found = new Set(player.benchFound ?? []);
  return recipes.filter((r) => found.has(r.id));
}

/** GP3-3 hint ladder: recipes not found yet that BENCH_SILHOUETTE_TRIES or more misses came closest to (the notes show only their silhouette). */
export function benchSilhouettes(player: Player, recipes: readonly Recipe[] = RECIPES): Recipe[] {
  const found = new Set(player.benchFound ?? []);
  const misses = player.benchMisses ?? {};
  return recipes.filter((r) => !found.has(r.id) && (misses[r.id] ?? 0) >= BENCH_SILHOUETTE_TRIES);
}

/** The bench slots that hold a recipe's inputs (tap a found recipe in the notes to set it up again). */
export function benchSlotsFor(recipe: Recipe): BenchSlot[] {
  return Object.entries(recipe.inputs)
    .filter(([, n]) => (n ?? 0) > 0)
    .slice(0, BENCH_SLOTS)
    .map(([id, n]) => ({ id: id as MaterialId, n: n ?? 0 }));
}
