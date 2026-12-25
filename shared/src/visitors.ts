// C6 + GT9 + FH3: NAMED VISITORS in the tavern (docs/PLAN-WAVE-C.md C6, RESEARCH-DEEP-GROWTOPIA.md D-GT9, PLAN-BUILD-ORDER FH3). Pure, no rng.
//
// One named visitor at a time comes in as the next LONE table guest while the player is in the tavern (guests.ts arrival hook, before regulars):
//  - the NOTABLE (notables.ts): this week's visitor from renown rank 4, until their wish is served (retry after NOTABLE_RETRY_MS);
//  - the BOTANIST (GT9, from rank 2, at most once per BOTANIST_COOLDOWN_MS): asks for ONE dish on the menu; served it, she leaves a notebook page:
//    one half of an unfound SPECIAL splice recipe (shared/data/splice.json, fixed data order, never a found or already hinted one; Player.seen
//    'hint:<result>'). No gems, no gold, no chance in the reward;
//  - the ANGLER (WG8b, from rank ANGLER_FROM_RANK, only while a pond on your land holds stocked fish, at most once per ANGLER_COOLDOWN_MS): asks
//    for ONE named fish dish (one on the menu, else grilled perch); served it, he gives ANGLER_RENOWN renown and a TIP: where a region's fish
//    bites best (waterFish.json regions, data order, never a tipped one; Player.seen 'fishtip:<fish>'). No gems, no gold, no chance;
//  - the HOUSE CRITIC (FH3, from rank 3, at most once per CRITIC_COOLDOWN_MS): orders like anyone and writes a 3-point review of the tavern
//    (menu, comfort, service, 1-5 each; TavernState.critic). A plaque only (no money).
// Visitors pay normal prices; nothing here pays gems. Their look comes from their data row (guestLook(lookSeed)).

import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import data from '../data/notables.json';
import { ANGLER_COOLDOWN_MS, ANGLER_FROM_RANK, ANGLER_RENOWN, BOTANIST_COOLDOWN_MS, BOTANIST_FROM_RANK, CRITIC_COOLDOWN_MS, CRITIC_FROM_RANK, NOTABLE_FROM_RANK, NOTABLE_RENOWN, NOTABLE_RETRY_MS, VISITORS_BOOK_ID } from './config.ts';
import type { GameState } from './gameState.ts';
import { guestLook } from './guestLook.ts';
import { menuBreadth } from './houseBonus.ts';
import { applyChange } from './ledger.ts';
import { getCatchType } from './fish.ts';
import { getMaterialType, isDrinkId, isMaterialId } from './materials.ts';
import type { RegionName } from './realm/water.ts';
import { WATER_REGION_FISH } from './realm/waterFish.ts';
import { RANKS } from './ranks.ts';
import { notableChalk, notableKey, notableMet, notableOf, notableOpen, notableRows, notablesMetCount, notableWishOffers, visitorLine, wishMet, type NotableRow, type VisitorLines, type WishKind } from './notables.ts';
import { songView, type SongView } from './song.ts';
import { addRenown, renownRankOf, seatTierOfGems } from './renown.ts';
import { addSeen } from './seen.ts';
import { spliceSeedType } from './seeds.ts';
import { SPLICE_RECIPES } from './spliceData.ts';
import type { Guest, TavernState } from './tavern.ts';
import type { SeenMap } from './types.ts';
import { wishGroupBook } from './wishGroup.ts';

export type VisitorKind = 'notable' | 'botanist' | 'critic' | 'angler';

/** What a visitor was handed (noted at the hand-over, guests.ts deliverOrder). */
export interface ServedNote {
  item: string;
  perfect?: true;
  craved?: true;
}

/** Guest.visitor (runtime). */
export interface GuestVisitor {
  kind: VisitorKind;
  /** The notable's id, 'botanist' or 'critic'. */
  id: string;
  /** The seat's comfort tier when they sat down (0 Plain, 1 Cosy, 2 Lovely). */
  seatTier: number;
  /** A notable's wish kind (song.ts lets a song-wisher sing first). */
  wish?: WishKind;
  /** The botanist's (or the Angler's) dish. */
  want?: string;
  /** A song was joined while they sat. */
  sang?: boolean;
  served?: ServedNote[];
}

/** FH3: the house critic's review (TavernState.critic). Scores 1..5. */
export interface CriticReview {
  at: number;
  menu: number;
  comfort: number;
  service: number;
  /** The average, rounded (1..5). */
  stars: number;
  quote: string;
}

type Extra = {
  id: string;
  name: string;
  title: string;
  lookSeed: number;
  lookNotes: string;
  lines: Partial<VisitorLines> & { leave?: string[] };
  quotes?: string[];
};

const RAW = data as unknown as { botanist: Extra; critic: Extra; angler: Extra & { fishDishes: string[] } };
export const BOTANIST: Extra = RAW.botanist;
export const CRITIC: Extra = RAW.critic;
/** WG8b: the Angler (notables.json `angler`). */
export const ANGLER: Extra & { fishDishes: string[] } = RAW.angler;

/** The name, title and lines of a visitor. */
export function visitorInfo(v: Pick<GuestVisitor, 'kind' | 'id'>): { name: string; title: string; lookSeed: number; lines: Partial<Record<string, string[]>> } | undefined {
  if (v.kind === 'botanist') return BOTANIST;
  if (v.kind === 'critic') return CRITIC;
  if (v.kind === 'angler') return ANGLER;
  return notableOf(v.id);
}

export type VisitorPick = { kind: 'notable'; id: string } | { kind: 'botanist'; want: string } | { kind: 'critic' } | { kind: 'angler'; want: string };

// ---------- WG8b THE ANGLER ----------

/** A pond on the land holds stocked fish (any WG8 release entry; a drained pond's adrift fish count until taken back). */
export function hasStockedPond(realm: { pondStock?: Record<string, string[]> } | undefined): boolean {
  return Object.values(realm?.pondStock ?? {}).some((l) => l.length > 0);
}

/** The Angler's dish: one of his fish dishes on the menu now (sorted, the day picks), else the first of his list the player can make (he names it anyway); null = none yet, so he does not come. */
export function anglerDish(offerIds: readonly string[], at: number, who?: RecipeKnower): string | null {
  const on = ANGLER.fishDishes.filter((id) => offerIds.includes(id)).sort();
  return on.length > 0 ? on[Math.floor(at / 86_400_000) % on.length]! : (ANGLER.fishDishes.find((id) => knowsRecipe(who, id)) ?? null);
}

/** The Player.seen key of a tip the Angler gave. */
export const fishTipKey = (fish: string): string => `fishtip:${fish}`;

/** What the Angler tells: where a fish bites best. */
export interface FishTip {
  fish: string;
  region: RegionName;
  text: string;
}

const REGION_WORDS: Record<RegionName, string> = { meadow: 'the meadow', birchwood: 'the birchwood', pine: 'the pine heights', marsh: 'the marsh', heath: 'the heath', orchard: 'the orchard' };

/** The next tip: the region fish (waterFish.json, data order) not tipped yet, the rarest first, a fish you never caught before one you did; null when all are told. */
export function nextFishTip(seen: SeenMap): FishTip | null {
  const pairs: { fish: string; region: RegionName; rank: number; caught: boolean; order: number }[] = [];
  let order = 0;
  for (const [region, list] of Object.entries(WATER_REGION_FISH) as [RegionName, readonly string[]][])
    for (const fish of list) {
      if (seen[fishTipKey(fish)] !== undefined || pairs.some((p) => p.fish === fish)) continue;
      pairs.push({ fish, region, rank: RANKS.indexOf(getCatchType(fish).rank), caught: seen[fish] !== undefined, order: order++ });
    }
  pairs.sort((a, b) => Number(a.caught) - Number(b.caught) || b.rank - a.rank || a.order - b.order);
  const p = pairs[0];
  if (!p) return null;
  return { fish: p.fish, region: p.region, text: `${getCatchType(p.fish).name} bite best in ponds and streams of ${REGION_WORDS[p.region]}.` };
}

/** GT9: the Player.seen key of a hint page. */
export function hintKey(result: string): string {
  return `hint:${result}`;
}

/** GT9: the next notebook page: the first SPECIAL splice recipe (data order) whose result is not found and not hinted yet, or null. */
export function nextHint(seen: SeenMap): { a: string; b: string; result: string } | null {
  return SPLICE_RECIPES.find((r) => seen[r.result] === undefined && seen[hintKey(r.result)] === undefined) ?? null;
}

function seedName(id: string): string {
  const sp = spliceSeedType(id);
  if (sp) return sp.name;
  return isMaterialId(id) ? getMaterialType(id).name : id;
}

/** GT9: the page text, one half of the recipe: "A notebook page: Dirt seed + ??? makes something new." */
export function hintText(h: { a: string }): string {
  return `A notebook page: ${seedName(h.a)} + ??? makes something new.`;
}

/** GT9: the botanist's dish: one DISH on the menu now (fixed: sorted by id, the day picks it), or null when no dish is on. */
export function botanistDish(offerIds: readonly string[], at: number): string | null {
  const dishes = [...new Set(offerIds.filter((id) => !isDrinkId(id)))].sort();
  return dishes.length > 0 ? dishes[Math.floor(at / 86_400_000) % dishes.length]! : null;
}

/**
 * Who comes in as the next lone guest (or null): this week's NOTABLE (not met, not here, the retry time passed), else the ANGLER (WG8b: a stocked
 * pond on the land, rank ANGLER_FROM_RANK+, the cooldown passed), else the BOTANIST (rank 2+, the
 * cooldown passed, an unfound special recipe left and a dish on the menu), else the HOUSE CRITIC (rank 3+, the cooldown passed). Never while a
 * visitor is in already.
 */
export function pickVisitor(t: TavernState, seen: SeenMap, at: number, offerIds: readonly string[], opts: { stockedPond?: boolean; who?: RecipeKnower } = {}): VisitorPick | null {
  if (t.guests.some((g) => g.visitor)) return null;
  const rank = renownRankOf(t.renown ?? 0);
  const n = t.notable;
  if (n && !n.met && notableOpen(t.renown ?? 0) && notableOf(n.id) && (n.lastVisitAt === undefined || at >= n.lastVisitAt + NOTABLE_RETRY_MS)) return { kind: 'notable', id: n.id };
  if (opts.stockedPond && rank >= ANGLER_FROM_RANK && (t.anglerAt === undefined || at >= t.anglerAt + ANGLER_COOLDOWN_MS)) {
    const want = anglerDish(offerIds, at, opts.who);
    if (want) return { kind: 'angler', want };
  }
  if (rank >= BOTANIST_FROM_RANK && (t.botanistAt === undefined || at >= t.botanistAt + BOTANIST_COOLDOWN_MS) && nextHint(seen)) {
    const want = botanistDish(offerIds, at);
    if (want) return { kind: 'botanist', want };
  }
  if (rank >= CRITIC_FROM_RANK && (t.criticAt === undefined || at >= t.criticAt + CRITIC_COOLDOWN_MS)) return { kind: 'critic' };
  return null;
}

/** The lone guest becomes the visitor (their look, the seat tier from the seat's comfort gems) and the tavern notes the visit (retry / cooldown clocks). */
export function arriveVisitor(t: TavernState, guest: Guest, pick: VisitorPick, seatGems: number, at: number): { tavern: TavernState; guest: Guest } {
  const seatTier = seatTierOfGems(seatGems);
  if (pick.kind === 'notable') {
    const n = notableOf(pick.id)!;
    const visitor: GuestVisitor = { kind: 'notable', id: n.id, seatTier, wish: n.wish.kind };
    return { tavern: { ...t, notable: { ...t.notable!, lastVisitAt: at } }, guest: { ...guest, visitor, look: guestLook(n.lookSeed) } };
  }
  if (pick.kind === 'angler') return { tavern: { ...t, anglerAt: at }, guest: { ...guest, visitor: { kind: 'angler', id: ANGLER.id, seatTier, want: pick.want }, look: guestLook(ANGLER.lookSeed) } };
  if (pick.kind === 'botanist') return { tavern: { ...t, botanistAt: at }, guest: { ...guest, visitor: { kind: 'botanist', id: BOTANIST.id, seatTier, want: pick.want }, look: guestLook(BOTANIST.lookSeed) } };
  return { tavern: { ...t, criticAt: at }, guest: { ...guest, visitor: { kind: 'critic', id: CRITIC.id, seatTier }, look: guestLook(CRITIC.lookSeed) } };
}

/** The offers the visitor looks at first ([] = order like anyone): the notable's wish, the botanist's one dish; the critic never steers. */
export function visitorOffers<T extends { id: string }>(v: GuestVisitor, offers: readonly T[], craved: readonly string[] = []): T[] {
  if (v.kind === 'botanist' || v.kind === 'angler') return offers.filter((o) => o.id === v.want);
  if (v.kind === 'notable') {
    const n = notableOf(v.id);
    return n ? notableWishOffers(n.wish, offers, craved, v.served ?? []) : [];
  }
  return [];
}

/** The hand-over: what the visitor got is noted (the wish is judged when they leave). */
export function noteServed(g: Guest, item: string, perfect: boolean, craved: boolean): Guest {
  if (!g.visitor) return g;
  const note: ServedNote = { item, ...(perfect ? { perfect: true as const } : {}), ...(craved ? { craved: true as const } : {}) };
  return { ...g, visitor: { ...g.visitor, served: [...(g.visitor.served ?? []), note] } };
}

/** A pair-wishing notable who got only one thing so far orders once more (guests.ts sends them back to settle). */
export function visitorOrdersAgain(g: Guest): boolean {
  const v = g.visitor;
  return v?.kind === 'notable' && v.wish === 'pair' && g.again !== true && (v.served ?? []).length === 1;
}

/** FH3: a score 1..5 from the menu breadth (1, 2, 3-4, 5-6, 7+ families). */
export function menuScore(breadth: number): number {
  return breadth >= 7 ? 5 : breadth >= 5 ? 4 : breadth >= 3 ? 3 : breadth >= 2 ? 2 : 1;
}

/** FH3: the review: menu (breadth of the menu now), comfort (the seat tier: 1 / 3 / 5), service (3, +1 a perfect pour, +1 never had to call out; 1 when never served). */
export function critique(offerIds: readonly string[], v: Pick<GuestVisitor, 'seatTier' | 'served'>, warned: boolean, at: number): CriticReview {
  const served = v.served ?? [];
  const menu = menuScore(menuBreadth(offerIds));
  const comfort = 1 + 2 * Math.max(0, Math.min(2, v.seatTier));
  const service = served.length === 0 ? 1 : 3 + (served.some((s) => s.perfect) ? 1 : 0) + (warned ? 0 : 1);
  const stars = Math.max(1, Math.min(5, Math.round((menu + comfort + service) / 3)));
  const quotes = CRITIC.quotes ?? [];
  return { at, menu, comfort, service, stars, quote: quotes[stars - 1] ?? '' };
}

export interface VisitorLeave {
  state: GameState;
  /** What the visitor says on the way out. */
  text: string;
  /** Notable: the wish was met. Botanist: she got her dish. */
  met: boolean;
  /** Notable: the first ever met gave the Visitors' Book (its furniture id). */
  gift: string | null;
  /** GT9: the notebook page given. */
  hint: { a: string; b: string; result: string; text: string } | null;
  /** FH3: the review written. */
  review: CriticReview | null;
  /** Renown given. */
  renown: number;
  /** WG8b: the Angler's tip. */
  tip?: FishTip;
}

/** A visitor finished and leaves: the wish is judged and its reward given (renown, a book signature, the first-ever Visitors' Book; a hint page; a review). */
export function visitorLeaves(state: GameState, g: Guest, at: number, offerIds: readonly string[], craved: readonly string[] = []): VisitorLeave {
  const v = g.visitor;
  const none: VisitorLeave = { state, text: '', met: false, gift: null, hint: null, review: null, renown: 0 };
  if (!v) return none;
  if (v.kind === 'notable') {
    const n = notableOf(v.id);
    if (!n) return none;
    const met = wishMet(n.wish, v, craved);
    if (!met) return { ...none, text: visitorLine(n.lines, 'plain', g.id) };
    const first = notablesMetCount(state.player.seen) === 0;
    let s: GameState = { ...state, player: { ...state.player, seen: notableMet(state.player.seen, n.id) ? state.player.seen : addSeen(state.player.seen, notableKey(n.id), 1, at) } };
    let gift: string | null = null;
    if (first) {
      const paid = applyChange(s, { reason: 'renown', addFurniture: [VISITORS_BOOK_ID], note: `notable guest: ${n.name}` }, at);
      if (paid) {
        s = paid;
        gift = VISITORS_BOOK_ID;
      }
    }
    const t = s.tavern;
    const notable = t.notable?.id === n.id ? { ...t.notable, met: true } : t.notable;
    s = { ...s, tavern: addRenown({ ...t, ...(notable ? { notable } : {}) }, NOTABLE_RENOWN) };
    return { ...none, state: s, text: visitorLine(n.lines, 'met', g.id), met: true, gift, renown: NOTABLE_RENOWN };
  }
  if (v.kind === 'angler') {
    const met = (v.served ?? []).some((x) => x.item === v.want);
    if (!met) return { ...none, text: visitorLine(ANGLER.lines, 'plain', g.id) };
    const tip = nextFishTip(state.player.seen);
    const seen = tip ? addSeen(state.player.seen, fishTipKey(tip.fish), 1, at) : state.player.seen;
    const s: GameState = { ...state, player: { ...state.player, seen }, tavern: addRenown(state.tavern, ANGLER_RENOWN) };
    return { ...none, state: s, text: visitorLine(ANGLER.lines, 'met', g.id), met: true, renown: ANGLER_RENOWN, ...(tip ? { tip } : {}) };
  }
  if (v.kind === 'botanist') {
    const met = (v.served ?? []).some((x) => x.item === v.want);
    const h = met ? nextHint(state.player.seen) : null;
    if (!h) return { ...none, text: visitorLine(BOTANIST.lines, met ? 'met' : 'plain', g.id), met };
    const s: GameState = { ...state, player: { ...state.player, seen: addSeen(state.player.seen, hintKey(h.result), 1, at) } };
    return { ...none, state: s, text: visitorLine(BOTANIST.lines, 'met', g.id), met: true, hint: { ...h, text: hintText(h) } };
  }
  const review = critique(offerIds, v, g.warned, at);
  return { ...none, state: { ...state, tavern: { ...state.tavern, critic: review } }, text: visitorLine(CRITIC.lines, 'leave', g.id), review };
}

/** The wish line a visitor says when the menu has nothing for their wish (null when it does, or for the critic). */
export function visitorWishLine(v: GuestVisitor, n: number): string | null {
  if (v.kind === 'critic') return null;
  // WG8b: the Angler names his dish, so the player knows what to cook.
  if (v.kind === 'angler') return `${visitorLine(ANGLER.lines, 'wish', n)} ${v.want && isMaterialId(v.want) ? getMaterialType(v.want).name : 'Grilled perch'}, ideally.`;
  const lines = v.kind === 'botanist' ? BOTANIST.lines : notableOf(v.id)?.lines;
  return lines ? visitorLine(lines, 'wish', n) || null : null;
}

/** The arrive line of a visitor. */
export function visitorArriveLine(v: GuestVisitor, n: number): string {
  const info = visitorInfo(v);
  return info ? visitorLine(info.lines, 'arrive', n) : '';
}

/** What the 3D name tag over a visitor shows. */
export function visitorTag(v: GuestVisitor | undefined): { name: string; title: string; kind: VisitorKind } | null {
  if (!v) return null;
  const info = visitorInfo(v);
  return info ? { name: info.name, title: info.title, kind: v.kind } : null;
}

/** What the bar's Menu panel and the chalkboard show of the visitors (GameAPI getVisitors). */
export interface VisitorsView {
  /** The chalk line of this week's notable (null below rank NOTABLE_FROM_RANK). */
  chalk: string | null;
  /** Notables come at this tavern's rank. */
  open: boolean;
  fromRank: number;
  /** The Visitors page: 12 rows, "???" until met. */
  rows: NotableRow[];
  /** The house critic's last review (null = none yet). */
  critic: CriticReview | null;
  /** GT9: notebook pages the botanist gave so far. */
  hints: number;
  /** WG8b: fishing tips the Angler gave so far. */
  tips: number;
  /** A GROUP WITH A WISH: a line per group that came (wishGroup.ts). */
  groups: string[];
  /** C6: the song running now (null = none). */
  song: SongView | null;
}

export function visitorsView(state: GameState, at: number): VisitorsView {
  const t = state.tavern;
  const seen = state.player.seen;
  return {
    chalk: notableChalk(t),
    open: notableOpen(t.renown ?? 0),
    fromRank: NOTABLE_FROM_RANK,
    rows: notableRows(seen, t),
    critic: t.critic ?? null,
    hints: Object.keys(seen).filter((k) => k.startsWith('hint:')).length,
    tips: Object.keys(seen).filter((k) => k.startsWith('fishtip:')).length,
    groups: wishGroupBook(seen),
    song: songView(t, at),
  };
}
