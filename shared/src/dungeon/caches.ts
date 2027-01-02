// CRYPT COUNTED CACHES (RESEARCH-PIXELWORLDS-NETHER-FISH-MINE C-A = RESEARCH-PW-NETHERWORLD NW1). A crypt LIFE run counts the floor's
// CACHES: every chest it starts with (mimics too, so the count never gives one away) plus the breakable that holds the carved chest
// (cryptLife.ts stash). The HUD shows 'caches n/m'. SAVE 95: a cache goes closed into the bag at home, so nothing of it is at risk. `kept` is what
// caches paid INTO THE RUN BAG in a run started before that: on death the bag and the floor's drops still keep up to that many of each item, the
// rest is lost as before. A mimic counts as opened and pays nothing. Pure: no rng, no clock; step.ts calls it (openChest, the stash hook, die, deeper), run.ts withLife starts floor 1.

import type { Loot } from './loot.ts';

export interface CacheState {
  /** The floor these counts belong to. */
  floor: number;
  /** Caches this floor started with, and how many were opened (or sprung as a mimic). */
  total: number;
  opened: number;
  /** A run from before SAVE 95: the items its opened caches paid into the run bag, merged per item: kept on death. New caches add nothing. */
  kept: Loot[];
  /** A floor before this one was left with a cache unopened (the run chest's extra roll is gone; runChest.ts). */
  missed?: true;
}

/** Gold and gems never count as cache items (they are not kept on death). */
const isItem = (l: Loot): boolean => l.qty > 0 && l.item !== 'gold' && l.item !== 'gems' && l.item !== 'gem';

/** Merges loot per item (first-seen order), items only. */
export function mergeItems(a: readonly Loot[], b: readonly Loot[] = []): Loot[] {
  const out: Loot[] = [];
  for (const l of [...a, ...b]) {
    if (!isItem(l)) continue;
    const same = out.find((x) => x.item === l.item);
    if (same) same.qty += l.qty;
    else out.push({ item: l.item, qty: l.qty });
  }
  return out;
}

/** How many caches a floor starts with: its unopened chests (mimics included) plus the carved stash (when a breakable holds one). */
export function floorCacheTotal(chests: readonly { opened: boolean }[], stash: unknown): number {
  return chests.filter((c) => !c.opened).length + (stash ? 1 : 0);
}

/** A new floor's counts; the kept items of the floors before stay. */
export function startCacheFloor(prev: CacheState | undefined, floor: number, chests: readonly { opened: boolean }[], stash: unknown): CacheState {
  return { floor, total: floorCacheTotal(chests, stash), opened: 0, kept: prev ? mergeItems(prev.kept) : [], ...(prev && (prev.missed || prev.opened < prev.total) ? { missed: true as const } : {}) };
}

/** True while every cache of every floor visited so far is open (and there was one). */
export function allCachesOpen(s: Pick<CacheState, 'total' | 'opened' | 'missed'> | undefined): boolean {
  return s !== undefined && s.missed !== true && s.total > 0 && s.opened >= s.total;
}

/** A cache opened (or a mimic sprung): one more, never past the total. */
export function openCache(s: CacheState): CacheState {
  return { ...s, opened: Math.min(s.total, s.opened + 1) };
}

/**
 * Death with caches: of `pool` (the bag's items, then the floor's drops) up to the kept count of each item stays, the rest is lost.
 * keep + lose = pool per item; keep <= kept per item; gold and gems are never in keep (they go by the old half-loss rule).
 */
export function splitOnDeath(pool: readonly Loot[], kept: readonly Loot[]): { keep: Loot[]; lose: Loot[] } {
  const left = new Map<string, number>();
  for (const k of mergeItems(kept)) left.set(k.item, k.qty);
  const keep: Loot[] = [];
  const lose: Loot[] = [];
  for (const l of pool) {
    if (l.qty <= 0) continue;
    const can = isItem(l) ? Math.min(l.qty, left.get(l.item) ?? 0) : 0;
    if (can > 0) {
      left.set(l.item, (left.get(l.item) ?? 0) - can);
      keep.push({ item: l.item, qty: can });
    }
    if (l.qty - can > 0) lose.push({ item: l.item, qty: l.qty - can });
  }
  return { keep, lose };
}

/** The HUD count, e.g. 'caches 2/4' (null = no caches on this floor or none counted). */
export function cacheLabel(s: Pick<CacheState, 'total' | 'opened'> | undefined): string | null {
  if (!s || s.total <= 0) return null;
  return `caches ${s.opened}/${s.total}`;
}
