// C6 THE NOTABLE GUEST (docs/PLAN-WAVE-C.md C6 rules B; shared/data/notables.json). Pure, no rng.
//
// From renown rank NOTABLE_FROM_RANK (4 Talked about) the chalkboard names THIS WEEK'S VISITOR: a traveller with a name, a look and one wish (8 wish
// kinds). nextNotable picks them in a FIXED order among the rows open at the tavern's rank, not-yet-met rows first; a visitor never expires: they
// stay "this week's visitor" until served, however long that takes; once met, a new UTC week (cravings.ts weekIndexOf) brings the next one.
// The visitor comes alone as a normal guest (visitors.ts pickVisitor, hooked into guests.ts arrival), orders like anyone (the wish steers the order
// when the menu has a match), pays normal prices. Served the wish = met: NOTABLE_RENOWN renown, Player.seen 'notable:<id>' (the Visitors page),
// the first one ever gives the Visitors' Book (furniture visitors_book, ledger 'renown'). Not met: they pay, say a plain line and come round again
// after NOTABLE_RETRY_MS. Nothing is lost. Never gems or gold.

import { knowsRecipe, RECIPE_ITEMS, RECIPE_PAGES, type RecipeKnower } from './recipeKnown.ts';
import data from '../data/notables.json';
import { NOTABLE_FROM_RANK } from './config.ts';
import { weekIndexOf } from './cravings.ts';
import { menuFamily } from './houseBonus.ts';
import { getDrinkType, isDrinkId } from './materials.ts';
import { renownRankOf } from './renown.ts';
import { slotOfDish } from './slotRecipes.ts';
import type { TavernState } from './tavern.ts';
import type { SeenMap } from './types.ts';
import type { GuestVisitor } from './visitors.ts';

export type DrinkTierWish = 'vintage' | 'reserve';

export type Wish =
  /** A menu family (a free-slot template id like root_pot, or a slot family like fish), plus extra item ids that count too. */
  | { kind: 'family'; family: string; ids?: string[] }
  | { kind: 'item'; ids: string[] }
  /** A drink of this cask tier or better. */
  | { kind: 'tier'; tier: DrinkTierWish }
  | { kind: 'perfect' }
  /** A seat of this comfort tier or better (1 Cosy, 2 Lovely). */
  | { kind: 'seat'; tier: 1 | 2 }
  /** A drink AND a dish (they order twice). */
  | { kind: 'pair' }
  /** A song was joined while they sat. */
  | { kind: 'song' }
  /** This week's craving. */
  | { kind: 'craved' };

export type WishKind = Wish['kind'];

export type VisitorLines = {
  arrive: string[];
  wish: string[];
  met: string[];
  plain: string[];
};

export interface Notable {
  id: string;
  name: string;
  title: string;
  fromRank: 4 | 5 | 6;
  lookSeed: number;
  /** For the artist: the look in words (3D looks later). */
  lookNotes: string;
  wish: Wish;
  /** What the chalkboard shows, e.g. "any root pot". */
  wishText: string;
  lines: VisitorLines;
}

/** This week's visitor. `lastVisitAt` = when they last came in (a retry waits NOTABLE_RETRY_MS). */
export interface NotableState {
  id: string;
  /** The week they became this week's visitor. */
  week: number;
  met: boolean;
  lastVisitAt?: number;
}

export const NOTABLES: readonly Notable[] = (data as unknown as { notables: Notable[] }).notables;

export function notableOf(id: string | undefined): Notable | undefined {
  return id ? NOTABLES.find((n) => n.id === id) : undefined;
}

/** The Player.seen key of a notable who signed the Visitors' Book. */
export function notableKey(id: string): string {
  return `notable:${id}`;
}

export function notableMet(seen: SeenMap, id: string): boolean {
  return seen[notableKey(id)] !== undefined;
}

/** How many notables signed the book (the Visitors' Book page count). */
export function notablesMetCount(seen: SeenMap): number {
  return NOTABLES.filter((n) => notableMet(seen, n.id)).length;
}

/** Notable guests come from renown rank NOTABLE_FROM_RANK. */
export function notableOpen(renown: number): boolean {
  return renownRankOf(renown) >= NOTABLE_FROM_RANK;
}

/** Can this player make something that answers the wish? (A tier, a seat, a pair or a song never waits for a recipe.) */
const wishInReach = (wish: Wish, who?: RecipeKnower): boolean =>
  (wish.kind !== 'family' && wish.kind !== 'item') || RECIPE_PAGES.some((p) => knowsRecipe(who, p.id) && RECIPE_ITEMS.get(p.id)!.some((id) => itemFitsWish(wish, id)));

/**
 * This week's visitor: the current one while not met (never expires) or while met in this same week; else the next row in the FIXED data order
 * (after the current one, wrapping) among rows with fromRank <= the rank, rows not met yet first. Undefined below rank NOTABLE_FROM_RANK (and
 * the current one stays as it was). No rng.
 */
export function nextNotable(t: Pick<TavernState, 'renown' | 'notable'>, seen: SeenMap, at: number, who?: RecipeKnower): NotableState | undefined {
  const rank = renownRankOf(t.renown ?? 0);
  const cur = t.notable;
  if (rank < NOTABLE_FROM_RANK) return cur;
  const week = weekIndexOf(at);
  if (cur && (!cur.met || cur.week === week)) return cur;
  const open = NOTABLES.filter((n) => n.fromRank <= rank && wishInReach(n.wish, who));
  if (open.length === 0) return cur;
  const start = cur ? NOTABLES.findIndex((n) => n.id === cur.id) : -1;
  // The rows in fixed order, starting right after the current one.
  const order = [...NOTABLES.slice(start + 1), ...NOTABLES.slice(0, start + 1)].filter((n) => open.includes(n));
  const pick = order.find((n) => !notableMet(seen, n.id)) ?? order.find((n) => n.id !== cur?.id) ?? order[0]!;
  return { id: pick.id, week, met: false };
}

/** Keeps TavernState.notable current (the same tavern object when nothing changed). */
export function refreshNotable(t: TavernState, seen: SeenMap, at: number, who?: RecipeKnower): TavernState {
  const next = nextNotable(t, seen, at, who);
  return next === t.notable || next === undefined ? t : { ...t, notable: next };
}

const TIER_ORDER = { aged: 1, vintage: 2, reserve: 3 } as const;

function tierOf(item: string): number {
  if (!isDrinkId(item)) return 0;
  const tier = getDrinkType(item).tier;
  return tier ? TIER_ORDER[tier] : 0;
}

/** True when this drink or dish answers the wish by itself (family, item, tier, a drink for a perfect pour, this week's craving). Seat, pair and song are not about one item. */
export function itemFitsWish(wish: Wish, item: string, craved: readonly string[] = []): boolean {
  switch (wish.kind) {
    case 'family': {
      const fam = menuFamily(item);
      return fam === wish.family || slotOfDish(item)?.template.family === wish.family || (wish.ids ?? []).some((id) => id === item || menuFamily(id) === fam);
    }
    case 'item':
      return wish.ids.some((id) => id === item || (isDrinkId(item) && menuFamily(id) === menuFamily(item)));
    case 'tier':
      return tierOf(item) >= TIER_ORDER[wish.tier];
    case 'perfect':
      return isDrinkId(item);
    case 'craved':
      return craved.some((c) => menuFamily(c) === menuFamily(item));
    default:
      return false;
  }
}

/**
 * The offers the visitor looks at first (the wish steers the order when the menu has a match; else [] and they order like anyone). A pair-wisher
 * who already got one kind looks at the other kind.
 */
export function notableWishOffers<T extends { id: string }>(wish: Wish, offers: readonly T[], craved: readonly string[] = [], served: readonly { item: string }[] = []): T[] {
  if (wish.kind === 'pair') {
    if (served.length === 0) return [];
    const hadDrink = served.some((s) => isDrinkId(s.item));
    const hadDish = served.some((s) => !isDrinkId(s.item));
    if (hadDrink && hadDish) return [];
    return offers.filter((o) => (hadDrink ? !isDrinkId(o.id) : isDrinkId(o.id)));
  }
  if (wish.kind === 'seat' || wish.kind === 'song') return [];
  return offers.filter((o) => itemFitsWish(wish, o.id, craved));
}

/** True when the visit answered the wish (checked as the visitor leaves). */
export function wishMet(wish: Wish, v: Pick<GuestVisitor, 'served' | 'seatTier' | 'sang'>, craved: readonly string[] = []): boolean {
  const served = v.served ?? [];
  switch (wish.kind) {
    case 'perfect':
      return served.some((s) => s.perfect === true);
    case 'craved':
      return served.some((s) => s.craved === true || itemFitsWish(wish, s.item, craved));
    case 'seat':
      return v.seatTier >= wish.tier;
    case 'pair':
      return served.some((s) => isDrinkId(s.item)) && served.some((s) => !isDrinkId(s.item));
    case 'song':
      return v.sang === true;
    default:
      return served.some((s) => itemFitsWish(wish, s.item, craved));
  }
}

/** One of the visitor's lines; `n` (e.g. the guest id) picks it, so the same visit always says the same. */
export function visitorLine(lines: Partial<Record<string, string[]>>, moment: string, n: number): string {
  const list = lines[moment] ?? [];
  return list[Math.abs(Math.floor(n)) % Math.max(1, list.length)] ?? '';
}

/** The chalk line on the cravings board, e.g. "This week's visitor: Marrow Finch, wants any root pot" (null below the rank or before one is chosen). */
export function notableChalk(t: Pick<TavernState, 'renown' | 'notable'>): string | null {
  const n = notableOf(t.notable?.id);
  if (!n || !notableOpen(t.renown ?? 0)) return null;
  return t.notable!.met ? `${n.name} signed your Visitors' Book this week` : `This week's visitor: ${n.name}, wants ${n.wishText}`;
}

/** One row of the Visitors page (12 rows, "???" until met). */
export interface NotableRow {
  id: string;
  /** The name, or '???' until met. */
  name: string;
  title: string;
  /** The wish text once met (or for this week's visitor), else '???'. */
  wish: string;
  met: boolean;
  /** Their signature line once met, else ''. */
  signature: string;
  fromRank: number;
  /** This week's visitor. */
  thisWeek: boolean;
}

export function notableRows(seen: SeenMap, t: Pick<TavernState, 'notable'>): NotableRow[] {
  return NOTABLES.map((n) => {
    const met = notableMet(seen, n.id);
    const thisWeek = t.notable?.id === n.id;
    return { id: n.id, name: met || thisWeek ? n.name : '???', title: met || thisWeek ? n.title : '???', wish: met || thisWeek ? n.wishText : '???', met, signature: met ? (n.lines.met[0] ?? '') : '', fromRank: n.fromRank, thisWeek };
  });
}
