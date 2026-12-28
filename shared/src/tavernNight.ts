// K1 slice 3 THE TAVERN NIGHT (docs/PLAN-TAVERN-DEEP.md slice 3; owner 30 Nov Q3 = the recommendation). Pure: time is passed in.
//
// The player rings the bell (ringBell, or holds the OPEN sign): for NIGHT_MS guests come NIGHT_ARRIVAL_MULT times as often (guests.ts),
// in the final NIGHT_LAST_ROUND_MS no new groups come and a table guest who finishes may order once more (guests.ts, real stock, normal prices).
// At the end a NIGHT CARD sums up what the guests who PAID during the night left (counted in tavern.ts collectCoins, so the card's gems equal the
// ledger's 'tavern' entries of the night). NO extra money and no card reward (owner). The clock runs only while the player is in the tavern;
// leaving the tavern, closing the sign or an offline catch-up ends the night early (the card still shows). The bell rests NIGHT_REST_MS from the start.

import { CLAW_TOKENS_NIGHT, GUEST_RAMP_ENABLED, NIGHT_ARRIVAL_MULT, NIGHT_MIN_RANK, NIGHT_LAST_ROUND_MS, NIGHT_MS, NIGHT_REST_MS } from './config.ts';
import { addClawTokens, clawTokensOver } from './claw.ts';
import { HOUSE_CHEER_ENABLED } from './config/houseCheer.ts';
import { cheerOf } from './houseCheer.ts';
import { renownRankOf } from './renown.ts';
import type { SurpriseTier } from './config/surprise.ts';
import { giveNightCrate } from './tavernGifts.ts';
import type { GameState } from './gameState.ts';
import type { TavernState } from './tavern.ts';

/** Why a night ended: its time ran out, the player left the tavern (or the game was away), or the sign was closed. */
export type NightEnd = 'done' | 'left' | 'closed';

export interface TavernNight {
  /** When the bell rang (ms). */
  startedAt: number;
  /** ms of the night still to run (counts only while the player is in the tavern). */
  leftMs: number;
  /** Guests who paid during the night. */
  served: number;
  /** Every gem they left (coins + gem tips), the same sum as the night's 'tavern' ledger entries. */
  gems: number;
  /** Of those: perfect-pour tips and gem tips. */
  tips: number;
  /** Of those: the house bonus (menu variety + seat comfort, K1 slices 1 + 2). */
  extra: number;
  /** Orders that were a perfect pour. */
  perfect: number;
  /** Gems per seat ('uid:index' of the seat, or of the bar piece for a bar guest). */
  seats: Record<string, number>;
  /** The seat that earned the most (first to reach it wins a tie), or null. */
  bestSeat: { uid: number; index: number; gems: number } | null;
  /** K1 slice 4: renown earned during the night (renown.ts addRenown; given on hand-over). Absent = 0. */
  renown?: number;
  /** 2.27 ON THE HOUSE: free mugs that counted toward the night's cap (onTheHouse.ts). Absent = 0. */
  treats?: number;
  /** G4 REGULARS: the regulars who came in during the night, once each (regulars.ts noteNightRegular). Absent = none. */
  regulars?: string[];
  /** 2.7 WHY LINES: orders handed over per item during the night (noteNightServed). Absent = none. */
  sold?: Record<string, number>;
  /** 2.7: what ran dry during the night, once per item, in the order it happened (noteNightRanOut). Absent = nothing. */
  ranOut?: NightRanOut[];
  /** 2.7: guests who left unhappy, per reason (noteNightUnhappy). Absent = nobody. */
  leftUnhappy?: Partial<Record<UnhappyWhy, number>>;
  /** C6 THE SINGER: songs the player joined during the night (song.ts joinSong). Absent = none. */
  songs?: number;
  /** F4 CELLAR RATS (cellarRats.ts): 'done' once this night's one rat round was played. Optional, no SAVE bump. */
  rats?: 'done';
  /** D-TR2: the house cheer (houseCheer.ts cheerOf) when the night ended; set only when guests had left a mark. Optional, no SAVE bump. */
  cheer?: number;
  /** AD7 #9: claw tokens the night earned that the full pouch could not hold (set at the end, only when > 0). Optional, no SAVE bump. */
  tokensLost?: number;
  /** V8: the evening chest the night earned (set at the end; the chest itself waits in TavernState.gifts). Absent = none. */
  crate?: SurpriseTier;
  /** Set once the night is over: the card shows until the player closes it (dismissNightCard). */
  ended?: NightEnd;
}

/** 2.7: why a guest left unhappy: waited too long for the order, found no seat (or gave up in the door line), nothing to order, or too dear. */
export type UnhappyWhy = 'wait' | 'seat' | 'stock' | 'price';

/** 2.7: a drink that ran dry on the taps, or a dish in the food stash. */
export interface NightRanOut {
  item: string;
  where: 'tap' | 'stash';
}

/** The arrival multiplier (a config of 0 or less never divides by zero). */
const arrivalMult = (): number => (NIGHT_ARRIVAL_MULT > 0 ? NIGHT_ARRIVAL_MULT : 1);

export type NightRefusal = 'closed' | 'nothing' | 'rest' | 'running' | 'unknown';

/** True while a night runs (rung and not over). */
export function nightActive(t: Pick<TavernState, 'night'>): boolean {
  return t.night !== undefined && t.night.ended === undefined;
}

/** True in the last round of a running night. */
export function lastRound(t: Pick<TavernState, 'night'>): boolean {
  return nightActive(t) && t.night!.leftMs <= NIGHT_LAST_ROUND_MS;
}

/** ms until the bell may ring again (0 = now). */
export function nightRestLeft(t: Pick<TavernState, 'nightRestUntil'>, at: number): number {
  return Math.max(0, (t.nightRestUntil ?? 0) - at);
}

/**
 * GUEST RAMP: the bell rings only once the tavern is known (renown rank NIGHT_MIN_RANK): before that a night would change almost nothing.
 * Checked by the caller (tavernApi.ringBell) before startNight, which stays as it was.
 */
export const bellKnown = (t: Pick<TavernState, 'renown'>, on = GUEST_RAMP_ENABLED): boolean => !on || renownRankOf(t.renown ?? 0) >= NIGHT_MIN_RANK;

/**
 * Rings the bell: a night starts at `at`. Refused when the tavern is closed, nothing can be ordered (`orderable` = menuOffers(state).length,
 * passed in so this file needs no menu rules), the bell still rests, or a night runs. The wait for the next guests is divided by
 * NIGHT_ARRIVAL_MULT at once, so the rush starts with the bell. An old card that was not closed is replaced.
 */
export function startNight(state: GameState, at: number, orderable: number): { state: GameState } | { refused: NightRefusal } {
  const t = state.tavern;
  if (nightActive(t)) return { refused: 'running' };
  if (t.closed === true) return { refused: 'closed' };
  if (orderable <= 0) return { refused: 'nothing' };
  if (nightRestLeft(t, at) > 0) return { refused: 'rest' };
  const night: TavernNight = { startedAt: at, leftMs: NIGHT_MS, served: 0, gems: 0, tips: 0, extra: 0, perfect: 0, seats: {}, bestSeat: null };
  return { state: { ...state, tavern: { ...t, night, nightRestUntil: at + NIGHT_REST_MS, nextGuestInMs: t.nextGuestInMs / arrivalMult() } } };
}


/** The arrival interval during a night (divided by NIGHT_ARRIVAL_MULT), else unchanged. */
export function nightInterval(t: Pick<TavernState, 'night'>, intervalMs: number): number {
  return nightActive(t) ? intervalMs / arrivalMult() : intervalMs;
}

/** Ends a running night now (no-op without one). */
export function endNight(state: GameState, why: NightEnd): GameState {
  if (!nightActive(state.tavern)) return state;
  return { ...state, tavern: closeNight(state.tavern, { ...state.tavern.night!, ended: why }) };
}

/**
 * F1 (owner 1 Dec Q49): a night card earns CLAW_TOKENS_NIGHT tavern token(s) for the claw, given once when the night ends,
 * only when at least one guest paid during the night (ringing and walking out earns nothing).
 */
function closeNight(t: TavernState, ended: TavernNight): TavernState {
  // D-TR2: the card keeps how the house cheer stood at the end (only when some guest left a mark).
  const cheered = HOUSE_CHEER_ENABLED && (t.cheer?.length ?? 0) > 0 ? { ...ended, cheer: cheerOf(t.cheer) } : ended;
  if (ended.served <= 0) return { ...t, night: cheered };
  // V8: the evening chest waits in the tavern, also after the card is closed.
  const gave = giveNightCrate(t, ended.served);
  const card = gave.tier ? { ...cheered, crate: gave.tier } : cheered;
  // AD7 #9: a full pouch keeps the card honest: the tokens it could not hold are noted for the card's line.
  const lost = clawTokensOver(t.claw, CLAW_TOKENS_NIGHT);
  return addClawTokens({ ...gave.tavern, night: lost > 0 ? { ...card, tokensLost: lost } : card }, CLAW_TOKENS_NIGHT);
}

/** The phase change a night step made (for the 'night' event), or null. */
export type NightPhase = 'last_round' | 'end';

/**
 * Advances a running night by dtMs. `atHome` = in the tavern or its own cellar. Away from both or with the sign closed it ends at once ('left' / 'closed'); else the clock runs and
 * the night ends when it reaches 0. Returns the phase it entered (last round, end), or null.
 */
export function stepNight(state: GameState, dtMs: number, atHome: boolean): { state: GameState; phase: NightPhase | null } {
  const t = state.tavern;
  if (!nightActive(t)) return { state, phase: null };
  if (t.closed === true) return { state: endNight(state, 'closed'), phase: 'end' };
  if (!atHome) return { state: endNight(state, 'left'), phase: 'end' };
  const before = t.night!.leftMs;
  const leftMs = Math.max(0, before - dtMs);
  const night: TavernNight = leftMs <= 0 ? { ...t.night!, leftMs: 0, ended: 'done' } : { ...t.night!, leftMs };
  const phase: NightPhase | null = leftMs <= 0 ? 'end' : before > NIGHT_LAST_ROUND_MS && leftMs <= NIGHT_LAST_ROUND_MS ? 'last_round' : null;
  return { state: { ...state, tavern: leftMs <= 0 ? closeNight(t, night) : { ...t, night } }, phase };
}

/** What one paid guest adds to a running night (tavern.ts collectCoins calls it). */
export interface NightSale {
  seatUid: number;
  seatIndex: number;
  /** All gems taken: coins + gem tip. */
  gems: number;
  /** Perfect-pour tip + gem tip. */
  tips: number;
  /** House bonus. */
  extra: number;
  perfect: boolean;
}

export function addNightSale(t: TavernState, sale: NightSale): TavernState {
  if (!nightActive(t)) return t;
  const n = t.night!;
  const key = `${sale.seatUid}:${sale.seatIndex}`;
  const seatGems = (n.seats[key] ?? 0) + sale.gems;
  const bestSeat = n.bestSeat === null || seatGems > n.bestSeat.gems ? { uid: sale.seatUid, index: sale.seatIndex, gems: seatGems } : n.bestSeat;
  return {
    ...t,
    night: { ...n, served: n.served + 1, gems: n.gems + sale.gems, tips: n.tips + sale.tips, extra: n.extra + sale.extra, perfect: n.perfect + (sale.perfect ? 1 : 0), seats: { ...n.seats, [key]: seatGems }, bestSeat },
  };
}

/** 2.7: an order of `item` was handed over during a running night (guests.ts deliverOrder). */
export function noteNightServed(t: TavernState, item: string): TavernState {
  if (!nightActive(t)) return t;
  const n = t.night!;
  const sold = n.sold ?? {};
  return { ...t, night: { ...n, sold: { ...sold, [item]: (sold[item] ?? 0) + 1 } } };
}

/** 2.7: `item` ran dry (its last mug or plate was taken, or a pour found it empty) during a running night; noted once per item. */
export function noteNightRanOut(t: TavernState, item: string, where: NightRanOut['where']): TavernState {
  if (!nightActive(t)) return t;
  const n = t.night!;
  const list = n.ranOut ?? [];
  return list.some((r) => r.item === item) ? t : { ...t, night: { ...n, ranOut: [...list, { item, where }] } };
}

/** 2.7: a guest left unhappy during a running night. */
export function noteNightUnhappy(t: TavernState, why: UnhappyWhy): TavernState {
  if (!nightActive(t)) return t;
  const n = t.night!;
  const left = n.leftUnhappy ?? {};
  return { ...t, night: { ...n, leftUnhappy: { ...left, [why]: (left[why] ?? 0) + 1 } } };
}

/** The night card: shown once a night is over (null while it runs or without one). `playedMs` = how long it ran. */
export interface NightCard {
  served: number;
  gems: number;
  tips: number;
  extra: number;
  perfect: number;
  bestSeat: { uid: number; index: number; gems: number } | null;
  playedMs: number;
  ended: NightEnd;
  /** K1 slice 4: renown earned during the night. */
  renown: number;
  /** F1: tavern tokens the card earned for the claw and KEPT (0 when nobody paid). */
  tokens: number;
  /** AD7 #9: earned tokens the full pouch could not hold (absent = none). */
  tokensLost?: number;
  /** G4 REGULARS: ids of the regulars who came in (regulars.ts nightRegularsLine makes the line). */
  regulars: string[];
  /** 2.7 WHY LINES (tavernNightWhy.ts nightWhyLines makes the sentences): orders per item, what ran dry, who left unhappy. */
  sold?: Record<string, number>;
  ranOut?: NightRanOut[];
  leftUnhappy?: Partial<Record<UnhappyWhy, number>>;
  /** C6: songs joined (song.ts nightSongLine makes the line). Absent = none. */
  songs?: number;
  /** V8: the evening chest that waits (its tier). Absent = none. */
  crate?: SurpriseTier;
  /** D-TR2: the house cheer when the night ended (the why line). Absent = no guest left a mark. */
  cheer?: number;
}

export function nightCard(t: Pick<TavernState, 'night'>): NightCard | null {
  const n = t.night;
  if (!n || n.ended === undefined) return null;
  return {
    served: n.served, gems: n.gems, tips: n.tips, extra: n.extra, perfect: n.perfect, bestSeat: n.bestSeat, playedMs: NIGHT_MS - n.leftMs, ended: n.ended, renown: n.renown ?? 0, tokens: n.served > 0 ? Math.max(0, CLAW_TOKENS_NIGHT - (n.tokensLost ?? 0)) : 0, regulars: n.regulars ?? [],
    ...(n.tokensLost ? { tokensLost: n.tokensLost } : {}),
    sold: n.sold ?? {}, ranOut: n.ranOut ?? [], leftUnhappy: n.leftUnhappy ?? {},
    ...(n.songs ? { songs: n.songs } : {}),
    ...(n.crate ? { crate: n.crate } : {}),
    ...(n.cheer !== undefined ? { cheer: n.cheer } : {}),
  };
}

/** The player closed the card: the ended night is forgotten (a running night stays). */
export function dismissNightCard(state: GameState): GameState {
  const t = state.tavern;
  if (!t.night || t.night.ended === undefined) return state;
  const { night: _drop, ...rest } = t;
  return { ...state, tavern: rest };
}
