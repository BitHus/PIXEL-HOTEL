// THE FISH BOOK (29 Dec 2026): the Book's Fish tab as seven pages of six species, grouped by the water they live in, so a page is a place to go.
// A full page is read from Player.seen (nothing is saved for it): its frame turns gold and its fish may be seen in gold. Gems stay with the
// Fish tab's own 25 / 50 / 75 / 100% rewards (book.ts); a page pays none. Pure.
import { getCatchType } from './fish.ts';
import { whenLabel } from './fishWhen.ts';
import type { FishRecord, SeenMap } from './types.ts';
import { whereToFind, WHERE_UNKNOWN, type Finder } from './whereToFind.ts';

export interface FishPage {
  id: string;
  name: string;
  fish: readonly string[];
}

/** Every species stands on exactly one page (fishBook.test.ts): a new fish needs a place here. */
export const FISH_PAGES: readonly FishPage[] = [
  { id: 'shallows', name: 'Pond shallows', fish: ['mudfin', 'reed_minnow', 'pebble_perch', 'silver_dace', 'pond_loach', 'copper_trout'] },
  { id: 'depths', name: 'Pond depths', fish: ['lantern_carp', 'stripe_pike', 'moss_catfish', 'moonscale_eel', 'glass_sturgeon', 'old_king_barbel'] },
  { id: 'stone', name: 'Sand and stone', fish: ['dune_goby', 'sandglass_carp', 'mirage_koi', 'grotto_blindfish', 'flint_bass', 'lodestone_gar'] },
  { id: 'snow', name: 'Woods and snow', fish: ['clover_tench', 'bark_chub', 'fernback_trout', 'icebell_minnow', 'frostfin_char', 'northlight_char'] },
  { id: 'sky', name: 'Sun, moon and rain', fish: ['mistveil_roach', 'sunspot_bream', 'ember_shiner', 'glowgill', 'drizzle_darter', 'stormwhisker'] },
  { id: 'odd', name: 'Odd fish', fish: ['bootfish', 'pincushion_puffer', 'bumble_angelfish', 'veil_ghostfish', 'pearl_angler', 'knightfin'] },
  { id: 'tall', name: 'Tall tales', fish: ['dragonfin', 'squire_swordfish', 'cask_carp', 'big_tipper', 'rainbow_wrasse', 'nightsky_betta'] },
];

/** The page a species stands on (index in FISH_PAGES), or -1 for anything that is no fish. */
export const fishPageOf = (id: string): number => FISH_PAGES.findIndex((p) => p.fish.includes(id));

export const fishPageFound = (page: FishPage, seen: SeenMap): number => page.fish.filter((id) => seen[id] !== undefined).length;
export const fishPageFull = (page: FishPage, seen: SeenMap): boolean => fishPageFound(page, seen) === page.fish.length;

/** The pages that became full since `openedAt` (the last time the Book was opened): each gets its one moment. */
export function newlyFullPages(seen: SeenMap, openedAt: number): number[] {
  return FISH_PAGES.flatMap((p, i) => (fishPageFull(p, seen) && p.fish.some((id) => seen[id]!.firstSeenAt > openedAt) ? [i] : []));
}

/** The page this first catch fills: `seen` may or may not hold the catch already. Null = not full yet, or no fish. */
export function pageFilledBy(seen: SeenMap, id: string): FishPage | null {
  const page = FISH_PAGES[fishPageOf(id)];
  return page && page.fish.every((f) => f === id || seen[f] !== undefined) ? page : null;
}

/** The best catch of a species: its record, or the size an older save kept. `at` = its place between the smallest (0) and the biggest (1). */
export function bestFish(p: { fishRecords?: Record<string, FishRecord>; biggest?: Record<string, number> }, id: string): { cm: number; at: number } | null {
  const cm = Math.max(p.fishRecords?.[id]?.cm ?? 0, p.biggest?.[id] ?? 0);
  if (!(cm > 0)) return null;
  const { minCm = 0, maxCm = 0 } = getCatchType(id);
  return { cm, at: maxCm > minCm ? Math.min(1, Math.max(0, (cm - minCm) / (maxCm - minCm))) : 1 };
}

/** Where to go for a species not caught yet, never its name. A pond fish that has a favourite moment on the land gets that too. */
export function fishHint(id: string, who: Finder): string {
  const where = whereToFind(id, who) ?? WHERE_UNKNOWN;
  const c = getCatchType(id);
  const when = c.only ? null : whenLabel(c.when);
  return when ? `${where} On your own land it bites best ${c.when?.biomes ? 'in ' : ''}${when}.` : where;
}
