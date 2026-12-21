// K1 slice 4: THE TAVERN RENOWN LADDER (docs/PLAN-TAVERN-DEEP.md slice 4, PLAN-NEXT-SLICES 2; owner 30 Nov Q4 = the recommendation).
// The tavern has its own rank. Every guest served (a table hand-over, deliverOrder, or a bar hand-over, handOver) gives
//   RENOWN_BASE + the menu-variety bonus (0..3, uncapped) + RENOWN_PER_SEAT_TIER x the seat tier (0..2) + RENOWN_PERFECT for a perfect pour.
// Renown is never lost and nothing gives it while away. Six named ranks (shared/data/renown.json) unlock named things: more guests (rank seats,
// added to guestMaxOf) and a gift item per rank from 3 (real furniture, inCatalog false, given once through applyChange, ledger reason 'renown').
// A reached rank stays PENDING until the player collects it (claimRank): the rank-up toast with Collect. No gems, no gold. Pure.

import renownData from '../data/renown.json';
import { CLAW_TOKENS_RANK, COMFORT_GEMS, GUEST_RAMP_ENABLED, GUEST_RAMP_START, RENOWN_BACKFILL_MAX, RENOWN_BACKFILL_PER, RENOWN_BASE, RENOWN_PER_SEAT_TIER, RENOWN_PERFECT } from './config.ts';
import { getClothing } from './clothing.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { menuBonus, menuBreadth } from './houseBonus.ts';
import { applyChange } from './ledger.ts';
import { addClawTokens } from './claw.ts';
import type { TavernState } from './tavern.ts';
import type { LedgerEntry } from './types.ts';
import { clothingCount } from './wardrobe.ts';
import { isSeen } from './seen.ts';

export interface RenownRank {
  rank: number;
  /** Renown needed to reach it. */
  renown: number;
  name: string;
  /** Extra guests allowed in the tavern from this rank on (added up). */
  seats?: number;
  /** GUEST RAMP (spec 21 Dec): the one extra guest this rank adds to the ramp limit (guestRamp.ts; ranks 3 and 5 add theirs through `seats`). */
  guestStep?: number;
  /** The gift: a furniture type id, given once when the rank is collected. */
  gift?: string;
  /** EI-A3 piece 19 (18 Dec): a clothing id given once per account when the rank is collected (one wardrobe copy, same ledger line). */
  wear?: string;
  /** Named unlocks shown as text: rank 1 the commission board (commissions.ts), rank 2 the cravings chalkboard (cravings.ts), later slices. */
  later?: string[];
}

export const RENOWN_RANKS: readonly RenownRank[] = (renownData as { ranks: RenownRank[] }).ranks;

/** The tier (0 Plain, 1 Cosy, 2 Lovely) a seat's comfort gems stand for (seatComfort.ts COMFORT_GEMS). */
export function seatTierOfGems(gems: number): number {
  let tier = 0;
  COMFORT_GEMS.forEach((g, i) => {
    if (gems >= g) tier = i;
  });
  return tier;
}

/** The order's renown bonus (made with the order, guests.ts makeOrder): the menu-variety bonus (uncapped) + RENOWN_PER_SEAT_TIER x the seat tier. */
export function orderRenownBonus(offerIds: readonly string[], item: string, seatGems: number): number {
  return menuBonus(menuBreadth([...offerIds, item])) + RENOWN_PER_SEAT_TIER * seatTierOfGems(seatGems);
}

/** The renown one served guest gives: RENOWN_BASE + the order's bonus + RENOWN_PERFECT for a perfect pour. */
export function renownFor(order: { renown?: number } | null | undefined, perfect: boolean): number {
  return RENOWN_BASE + Math.max(0, order?.renown ?? 0) + (perfect ? RENOWN_PERFECT : 0);
}

/** The rank (0 = none yet, 1..6) a renown total has reached. */
export function renownRankOf(renown: number): number {
  let r = 0;
  for (const k of RENOWN_RANKS) if (renown >= k.renown) r = k.rank;
  return r;
}

export function rankInfo(rank: number): RenownRank | undefined {
  return RENOWN_RANKS.find((k) => k.rank === rank);
}

/** The extra guests the reached ranks allow (guestMaxOf adds it). */
export function rankSeats(renown: number): number {
  return RENOWN_RANKS.filter((k) => renown >= k.renown).reduce((a, k) => a + (k.seats ?? 0), 0);
}

/** GUEST RAMP: the extra guests the reached ranks add (the `seats` of ranks 3 and 5 plus the `guestStep` of ranks 1, 2 and 4). */
export function rankGuestSteps(renown: number): number {
  return RENOWN_RANKS.filter((k) => renown >= k.renown).reduce((a, k) => a + (k.seats ?? 0) + (k.guestStep ?? 0), 0);
}

/** The guests one rank adds to the limit: `seats`, plus `guestStep` while the guest ramp is on. */
const rankAdds = (k: RenownRank, on: boolean): number => (k.seats ?? 0) + (on ? (k.guestStep ?? 0) : 0);

/** The extra guests the reached ranks add to the limit now: rankGuestSteps with the guest ramp on, rankSeats with it off. */
export const rankGuestAdds = (renown: number, on = GUEST_RAMP_ENABLED): number => (on ? rankGuestSteps(renown) : rankSeats(renown));

/**
 * The named unlocks of a rank, e.g. ["Guest limit 9", "Gift: Regulars' tally board"]. guestMaxBefore = the limit without any rank
 * (RenownView.guestBase). GUEST RAMP: ranks 1, 2 and 4 add their guestStep too, and the base is at least GUEST_RAMP_START (the first
 * three guests come one at a time, a rank card always speaks of the limit after them).
 */
export function unlockLines(rank: number, guestMaxBefore = 8, on = GUEST_RAMP_ENABLED): string[] {
  const k = rankInfo(rank);
  if (!k) return [];
  const lines: string[] = [];
  const add = rankAdds(k, on);
  if (add > 0) {
    const before = RENOWN_RANKS.filter((x) => x.rank < rank).reduce((a, x) => a + rankAdds(x, on), 0);
    lines.push(`Guest limit ${(on ? Math.max(guestMaxBefore, GUEST_RAMP_START) : guestMaxBefore) + before + add}`);
  }
  if (k.gift) lines.push(`Gift: ${getFurnitureType(k.gift).name}`);
  if (k.wear) lines.push(`Gift: ${getClothing(k.wear)?.name ?? k.wear}`);
  for (const t of k.later ?? []) lines.push(t);
  return lines;
}

/** Adds renown for a served guest (and to a running night, for its card). Never lowers it. */
export function addRenown(t: TavernState, n: number): TavernState {
  if (!(n > 0)) return t;
  const night = t.night && t.night.ended === undefined ? { ...t.night, renown: (t.night.renown ?? 0) + n } : t.night;
  return { ...t, renown: (t.renown ?? 0) + n, ...(night ? { night } : {}) };
}

/** Ranks reached but not collected yet (oldest first): each shows the rank-up toast with Collect. */
export function pendingRanks(t: Pick<TavernState, 'renown' | 'renownClaimed'>): number[] {
  const got = new Set(t.renownClaimed ?? []);
  return RENOWN_RANKS.filter((k) => (t.renown ?? 0) >= k.renown && !got.has(k.rank)).map((k) => k.rank);
}

export type ClaimRefusal = 'not_reached' | 'claimed' | 'unknown';

/** The player collects a reached rank: its gift (if any) goes into the bag once (ledger 'renown'); a rank without a gift is just marked seen. */
export function claimRank(state: GameState, rank: number, at: number): { state: GameState; gift: string | null; wear?: string } | { refused: ClaimRefusal } {
  const k = rankInfo(rank);
  if (!k) return { refused: 'unknown' };
  const t = state.tavern;
  if ((t.renown ?? 0) < k.renown) return { refused: 'not_reached' };
  if ((t.renownClaimed ?? []).includes(rank)) return { refused: 'claimed' };
  let s = state;
  // EI-A3 piece 19: the rank's wearable (keg pack at rank 2) comes once per account: never again after it was traded away (Book).
  const wear = k.wear && wearUnearned(state, k.wear) ? k.wear : undefined;
  if (k.gift || wear) {
    const paid = applyChange(state, { reason: 'renown', ...(k.gift ? { addFurniture: [k.gift] } : {}), ...(wear ? { addClothing: [wear] } : {}), note: `renown rank ${rank}: ${k.name}` }, at);
    if (!paid) return { refused: 'unknown' };
    s = paid;
  }
  const renownClaimed = [...(t.renownClaimed ?? []), rank].sort((a, b) => a - b);
  // F1: every rank collected earns CLAW_TOKENS_RANK tavern token(s) for the claw.
  return { state: { ...s, tavern: addClawTokens({ ...s.tavern, renownClaimed }, CLAW_TOKENS_RANK) }, gift: k.gift ?? null, ...(wear ? { wear } : {}) };
}

/** True while the player holds no copy of a rank wearable and never had one (not in the Book). */
function wearUnearned(state: GameState, id: string): boolean {
  return clothingCount(state.player, id) === 0 && !isSeen(state.player.seen, id);
}

/**
 * EI-A3 piece 19 backfill: a save that collected a rank BEFORE the rank had a wearable gets it once (ledger 'renown'); the same state
 * when there is nothing to give. Called where the game hands out deeds (hats.ts grantEarnedHats callers) and on a rank claim.
 */
export function grantRankWear(state: GameState, at: number): GameState {
  const claimed = state.tavern.renownClaimed ?? [];
  const fresh = RENOWN_RANKS.filter((k) => k.wear && claimed.includes(k.rank) && wearUnearned(state, k.wear)).map((k) => k.wear!);
  if (fresh.length === 0) return state;
  return applyChange(state, { reason: 'renown', addClothing: fresh, note: `renown wear ${fresh.join(',')}` }, at) ?? state;
}

/** What the Renown tab shows. */
export interface RenownView {
  renown: number;
  rank: number;
  /** The rank's name ("New tavern" before rank 1). */
  name: string;
  /** Renown of the current rank's threshold (0 before rank 1) and of the next one (null at the top). */
  from: number;
  next: number | null;
  /** 0..1 along the way to the next rank (1 at the top). */
  progress: number;
  /** The next (up to) 3 ranks with their named unlocks. */
  upcoming: { rank: number; name: string; renown: number; unlocks: string[] }[];
  pending: number[];
  /** The guest limit without what the ranks add (ramp or level allowance + skills), for the unlock texts. */
  guestBase: number;
}

export const RENOWN_NO_RANK_NAME = 'New tavern';

export function guestLimitOf(v: Pick<RenownView, 'guestBase' | 'renown'>, on = GUEST_RAMP_ENABLED): number {
  return v.guestBase + rankGuestAdds(v.renown, on);
}

export function renownView(t: Pick<TavernState, 'renown' | 'renownClaimed'>, guestMaxBase = 8): RenownView {
  const renown = t.renown ?? 0;
  const rank = renownRankOf(renown);
  const cur = rankInfo(rank);
  const nextK = RENOWN_RANKS.find((k) => k.rank === rank + 1) ?? null;
  const from = cur?.renown ?? 0;
  const next = nextK?.renown ?? null;
  const progress = next === null ? 1 : Math.max(0, Math.min(1, (renown - from) / (next - from)));
  const upcoming = RENOWN_RANKS.filter((k) => k.rank > rank)
    .slice(0, 3)
    .map((k) => ({ rank: k.rank, name: k.name, renown: k.renown, unlocks: unlockLines(k.rank, guestMaxBase) }));
  return { renown, rank, name: cur?.name ?? RENOWN_NO_RANK_NAME, from, next, progress, upcoming, pending: pendingRanks(t), guestBase: guestMaxBase };
}

/** SAVE 49 backfill: RENOWN_BACKFILL_PER x the past 'tavern' entries (live + folded), at most RENOWN_BACKFILL_MAX. */
export function backfillRenown(ledger: readonly Pick<LedgerEntry, 'reason'>[], folded?: Record<string, { n: number }>): number {
  const live = ledger.filter((e) => e.reason === 'tavern').length;
  const old = folded?.tavern?.n ?? 0;
  return Math.min(RENOWN_BACKFILL_MAX, RENOWN_BACKFILL_PER * (live + Math.max(0, old)));
}
