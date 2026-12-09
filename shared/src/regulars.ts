// G4 REGULARS (+RG-1, GT-1 tastes; docs/ROADMAP.md NEXT 10 item 3, RESEARCH-GAP-TR-CUBIC-HABBO.md G4). Pure: time is passed in, no rng here.
//
// Six named locals (shared/data/regulars.json: name, role, a favourite drink or dish, a few tastes = menu families they also like, a look seed and
// their own lines). A guest who comes in ALONE is a regular when |guest id| is a multiple of REGULAR_EVERY and a regular's favourite or taste
// is on the menu now and that regular is not in already (pickRegular: deterministic, so the guests' rng stays as it was). The regular orders their
// favourite first, else one of their tastes (wishOffers, the normal price rule), else like anyone. Their little extra goes through the HOUSE BONUS
// (houseBonus.ts `regular` part) and so stays INSIDE its price cap: never extra gems on top. No streaks, no expiry, no pressure: a regular you
// missed simply comes another time. The Book's Regulars view and the visit count live in Player.seen under 'regular:<id>' (no SAVE bump).

import data from '../data/regulars.json';
import { REGULAR_EVERY, REGULAR_FAV_GEMS, REGULAR_TASTE_GEMS } from './config.ts';
import type { GameState } from './gameState.ts';
import { menuFamily } from './houseBonus.ts';
import { ERRANDS } from './errands.ts';
import { addSeen } from './seen.ts';
import { nightActive } from './tavernNight.ts';
import type { TavernState } from './tavern.ts';
import type { SeenMap } from './types.ts';
import type { RegularLookData } from './regularsStory.ts';

export interface Regular {
  id: string;
  name: string;
  role: string;
  /** The drink or dish they love (its menu family counts: an aged ale is still their ale). */
  favourite: string;
  /** GT-1 tastes: menu families they also like. */
  tastes: string[];
  /** The seed of their look (guestLook), so a regular always looks the same. */
  lookSeed: number;
  lines: { arrive: string[]; fav: string[]; plain: string[] };
  /** RG2 (regularsStory.ts): their own clothes, favourite seat types (+ how the Book says it), requests in order, five story steps, the keepsake.
   *  Optional: the errand regular-lites (errands.ts) have none of them. */
  look?: RegularLookData;
  seats?: string[];
  seatName?: string;
  asks?: string[];
  story?: string[];
  keepsake?: string;
}

export const REGULARS: readonly Regular[] = (data as { regulars: Regular[] }).regulars;

export type RegularWish = 'fav' | 'taste';

export function regularOf(id: string | undefined): Regular | undefined {
  return id ? (REGULARS.find((r) => r.id === id) ?? ERRANDS.find((e) => e.regular.id === id)?.regular) : undefined;
}

/** The Player.seen key of a regular (count = visits). */
export function regularKey(id: string): string {
  return `regular:${id}`;
}

/** What this drink or dish is to the regular: their favourite, one of their tastes, or nothing special. */
export function regularWish(r: Regular, item: string): RegularWish | null {
  const fam = menuFamily(item);
  if (fam === menuFamily(r.favourite)) return 'fav';
  return r.tastes.some((t) => menuFamily(t) === fam) ? 'taste' : null;
}

/** The offers the regular looks at first: their favourite (any tier), else their tastes, else none. */
export function wishOffers<T extends { id: string }>(r: Regular, offers: readonly T[]): T[] {
  const fav = offers.filter((o) => regularWish(r, o.id) === 'fav');
  return fav.length > 0 ? fav : offers.filter((o) => regularWish(r, o.id) === 'taste');
}

/**
 * The regular a guest who comes in alone is, or null. Deterministic (no rng): only every REGULAR_EVERY-th guest id, only regulars whose
 * favourite or a taste is on the menu now (offerIds) and who are not in the tavern already (present).
 */
export function pickRegular(guestId: number, offerIds: readonly string[], present: readonly string[], extra: readonly Regular[] = []): Regular | null {
  const n = Math.abs(guestId);
  if (REGULAR_EVERY <= 0 || n % REGULAR_EVERY !== 0) return null;
  const can = [...REGULARS, ...extra].filter((r) => !present.includes(r.id) && offerIds.some((id) => regularWish(r, id) !== null));
  return can.length > 0 ? can[Math.floor(n / REGULAR_EVERY) % can.length]! : null;
}

/** The regular's part of the house bonus for an order (before the cap): favourite, taste or nothing. */
export function regularGems(wish: RegularWish | null): number {
  return wish === 'fav' ? REGULAR_FAV_GEMS : wish === 'taste' ? REGULAR_TASTE_GEMS : 0;
}

/** One of the regular's lines; `n` (e.g. the visit count) picks it, so the same visit always says the same. */
export function regularLine(r: Regular, moment: keyof Regular['lines'], n: number): string {
  const list = r.lines[moment];
  return list[Math.abs(Math.floor(n)) % list.length] ?? '';
}

/** How often the player has seen this regular come in (0 = never met). */
export function regularVisits(seen: SeenMap, id: string): number {
  return seen[regularKey(id)]?.count ?? 0;
}

/**
 * A regular came in: one more visit in Player.seen (the first visit = met, the Book shows them), and during a running night the regular is
 * noted for the night card (once a night). `first` = never seen before.
 */
export function meetRegular(state: GameState, id: string, at: number): { state: GameState; first: boolean; visits: number } {
  const seen = state.player.seen;
  const first = seen[regularKey(id)] === undefined;
  const next = addSeen(seen, regularKey(id), 1, at);
  return { state: { ...state, player: { ...state.player, seen: next }, tavern: noteNightRegular(state.tavern, id) }, first, visits: next[regularKey(id)]!.count };
}

/** A regular came in during a running night: noted once for the card. */
export function noteNightRegular(t: TavernState, id: string): TavernState {
  if (!nightActive(t)) return t;
  const n = t.night!;
  const list = n.regulars ?? [];
  return list.includes(id) ? t : { ...t, night: { ...n, regulars: [...list, id] } };
}

/** The night card's line, e.g. "Regulars tonight: Hob Wicket, Linnet Ash" (null when none came). */
export function nightRegularsLine(ids: readonly string[] | undefined): string | null {
  const names = (ids ?? []).map((id) => regularOf(id)?.name).filter((x): x is string => !!x);
  return names.length > 0 ? `Regulars tonight: ${names.join(', ')}` : null;
}

export interface RegularRow {
  id: string;
  /** The name, or '???' until met. */
  name: string;
  role: string;
  favourite: string;
  met: boolean;
  visits: number;
  /** Their favourite (any tier) is on the menu now. */
  favOnMenu: boolean;
}

/** The Regulars rows for the bar's Menu panel and the Book: everyone, met or not (an unmet one shows only what they love). */
export function regularRows(seen: SeenMap, offerIds: readonly string[]): RegularRow[] {
  return REGULARS.map((r) => {
    const visits = regularVisits(seen, r.id);
    return { id: r.id, name: visits > 0 ? r.name : '???', role: visits > 0 ? r.role : 'Not met yet', favourite: r.favourite, met: visits > 0, visits, favOnMenu: offerIds.some((id) => regularWish(r, id) === 'fav') };
  });
}

/** How many regulars the player has met (the Book's Regulars count). */
export function regularsMet(seen: SeenMap): number {
  return REGULARS.filter((r) => regularVisits(seen, r.id) > 0).length;
}
