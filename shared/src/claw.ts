// F1 THE TAVERN CLAW (docs/PLAN-FUN-MINIGAMES.md 1; owner 1 Dec OWNER-DECISIONS Q49-50, 60-63; numbers docs/RESEARCH-FUN-MINIGAMES.md, config/claw.ts).
// A claw cabinet in the tavern holds a DAILY VISIBLE PILE of cute decor prizes. The pile's LAYOUT is the only random thing: a seeded rng from the
// day key and the player id (same day + player = same pile). A try is pure SKILL: the result is a function of the player's aim (x, z in case cells)
// and the pile. F1b (owner 4 Dec: "much too easy"): the aim is no longer a free drag; a try is THREE TIMED PRESSES on a moving claw
// (clawLanding: stop the rail sideways, stop it in depth, drop while the head swings), so the landing point comes from the player's timing:
// - the landing point within a prize's prong REACH closes on it with GRIP = 1 - distance / reach (a neighbour under a prong lowers it);
//   grip >= the prize's WEIGHT (CLAW_HOLD: heavier for rarer prizes) = it holds all the way to the chute (won, ledger 'claw', the Book);
// - grip below the weight = it SLIPS on the way up (deterministic: the higher the grip, the higher it gets) and lands CLAW_NUDGE closer to the
//   chute (into the chute = won); after CLAW_HELP_AFTER misses on the same prize the claw grips it a little better (said in the panel);
// - a prong edge within CLAW_NEAR_MULT x the reach only nudges it; else nothing is touched. No weak-claw cycles, no payout rate: the reach and
//   win rings are drawn, the grip meter is shown.
// Tries: CLAW_FREE_PER_DAY free tries a day, then TAVERN TOKENS, earned only (1 per night card, commission, renown rank; cap CLAW_TOKEN_CAP, no
// expiry), never bought, never gems, gold or gear. LEGENDARY prizes only lie in the SPECIAL pile, open once CLAW_SPECIAL_AFTER_FINDS different
// claw prizes are in the Book. Pure: the day key and time are passed in.

import { latestDayKey } from './clockBack.ts';
import prizeData from '../data/clawPrizes.json';
import {
  CLAW_BLOCK_GRIP,
  CLAW_BLOCK_R,
  CLAW_CASE_D,
  CLAW_CASE_W,
  CLAW_CHUTE,
  CLAW_CHUTE_R,
  CLAW_ENABLED,
  CLAW_FREE_PER_DAY,
  CLAW_HELP_AFTER,
  CLAW_HELP_GRIP,
  CLAW_HOLD,
  CLAW_NEAR_MULT,
  CLAW_NUDGE,
  CLAW_REACH_R,
  CLAW_PILE_GAP,
  CLAW_PILE_MARGIN,
  CLAW_PILE_MIX,
  CLAW_SPECIAL_AFTER_FINDS,
  CLAW_SPECIAL_LEGENDARY,
  CLAW_TOKEN_CAP,
} from './config.ts';
import { CLAW_MOTION, clawLanding, type ClawInput, type ClawMotion } from './clawMotion.ts';

export * from './clawMotion.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { grantEarnedHats } from './hats.ts';
import { seededRng } from './rng.ts';
import type { Rank, Rng } from './types.ts';

export type ClawPrizeKind = 'surface' | 'floor' | 'wall';

export interface ClawPrizeType {
  /** A furniture type id (shared/data/furniture/claw.json, inCatalog false, noDrop). */
  id: string;
  rank: Rank;
  /** Where it goes once won: on a table top, on the floor or on the back wall. */
  kind: ClawPrizeKind;
}

export const CLAW_PRIZES: readonly ClawPrizeType[] = (prizeData as { prizes: ClawPrizeType[] }).prizes;
const PRIZE_IDS = new Set(CLAW_PRIZES.map((p) => p.id));

export function isClawPrize(id: string): boolean {
  return PRIZE_IDS.has(id);
}

export function clawPrizeRank(id: string): Rank {
  return CLAW_PRIZES.find((p) => p.id === id)?.rank ?? 'common';
}

/** One prize lying in the case: its centre (x, z) in case cells and the misses on it today. */
export interface ClawPrizeSpot {
  slot: number;
  id: string;
  x: number;
  z: number;
  misses: number;
}

export interface ClawPile {
  /** The day key ('YYYY-MM-DD') the pile was laid out for. */
  day: string;
  /** True for the special pile (with a legendary prize; Book milestone). */
  special: boolean;
  prizes: ClawPrizeSpot[];
}

/** The claw's saved state (TavernState.claw, SAVE 51). */
export interface ClawState {
  /** Tavern tokens (earned only), 0..CLAW_TOKEN_CAP. */
  tokens: number;
  /** The day key of the free tries counted in freeUsed. */
  freeDay: string;
  freeUsed: number;
  /** Today's pile (null = none laid out yet). */
  pile: ClawPile | null;
}

export const NO_CLAW: ClawState = { tokens: 0, freeDay: '', freeUsed: 0, pile: null };

export function clawOf(state: Pick<GameState, 'tavern'>): ClawState {
  return state.tavern.claw ?? NO_CLAW;
}

/** Adds earned tavern tokens (capped at CLAW_TOKEN_CAP; never lowers). */
export function addClawTokens<T extends { claw?: ClawState }>(t: T, n: number): T {
  if (!(n > 0)) return t;
  const c = t.claw ?? NO_CLAW;
  const tokens = Math.min(CLAW_TOKEN_CAP, c.tokens + Math.floor(n));
  return tokens === c.tokens ? t : { ...t, claw: { ...c, tokens } };
}

/** AD7 #9: how many of `n` earned tokens the pouch cannot hold (CLAW_TOKEN_CAP); addClawTokens drops these, the player is told. */
export function clawTokensOver(claw: ClawState | undefined, n: number): number {
  if (!(n > 0)) return 0;
  return Math.max(0, (claw ?? NO_CLAW).tokens + Math.floor(n) - CLAW_TOKEN_CAP);
}

/** AD7 #9: the tokens of `earned` that did not reach the pouch between two states (0 = all kept). */
export function clawTokensLostBy(before: Pick<GameState, 'tavern'>, after: Pick<GameState, 'tavern'>, earned: number): number {
  if (!(earned > 0)) return 0;
  return Math.max(0, Math.floor(earned) - (clawOf(after).tokens - clawOf(before).tokens));
}

/** AD7 #9: the line that tells the player a token was not kept (the pouch is full). */
export function clawPouchFullText(lost: number): string {
  return `Your claw token pouch is full (${CLAW_TOKEN_CAP}): ${lost === 1 ? 'one token was' : `${lost} tokens were`} not kept. Play the claw to make room.`;
}

/** The day that counts: today, or a later day already seen (a clock moved back never refills the free tries or the pile). */
export function clawDayKey(state: Pick<GameState, 'tavern'>, todayKey: string): string {
  const c = clawOf(state);
  return latestDayKey(todayKey, [c.freeDay, c.pile?.day]);
}

/** Different claw prizes in the Book (Player.seen). */
export function clawFinds(state: Pick<GameState, 'player'>): number {
  return CLAW_PRIZES.filter((p) => (state.player.seen[p.id] ?? undefined) !== undefined).length;
}

/** The Book milestone: the special pile (with a legendary prize) is open. */
export function clawSpecialOpen(state: Pick<GameState, 'player'>): boolean {
  return clawFinds(state) >= CLAW_SPECIAL_AFTER_FINDS;
}

/** The layout seed for a day and a player (FNV-1a of "claw:<day>:<player>"). */
export function clawPileSeed(day: string, playerId: number): number {
  let h = 2166136261;
  const s = `claw:${day}:${playerId}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);

/** Picks n different prizes of a rank (as many as exist; repeats only when the rank has fewer). */
function pickOfRank(rank: Rank, n: number, rng: Rng): string[] {
  const pool = CLAW_PRIZES.filter((p) => p.rank === rank).map((p) => p.id);
  const out: string[] = [];
  let left = [...pool];
  for (let i = 0; i < n && pool.length > 0; i++) {
    if (left.length === 0) left = [...pool];
    const k = Math.floor(rng() * left.length);
    out.push(left[k]!);
    left.splice(k, 1);
  }
  return out;
}

/**
 * Lays out a pile: CLAW_PILE_MIX prizes per rank (+ CLAW_SPECIAL_LEGENDARY legendary in the special pile), each at least CLAW_PILE_GAP from the
 * others, CLAW_PILE_MARGIN from the walls and clear of the chute. rng decides the LAYOUT only.
 */
export function layoutPile(day: string, special: boolean, rng: Rng): ClawPile {
  const mix: [Rank, number][] = [
    ['common', CLAW_PILE_MIX.common],
    ['rare', CLAW_PILE_MIX.rare],
    ['ultra_rare', CLAW_PILE_MIX.ultra_rare],
    ['legendary', CLAW_PILE_MIX.legendary + (special ? CLAW_SPECIAL_LEGENDARY : 0)],
  ];
  const ids = mix.flatMap(([rank, n]) => pickOfRank(rank, n, rng));
  const spots: ClawPrizeSpot[] = [];
  const free = (x: number, z: number): boolean =>
    dist(x, z, CLAW_CHUTE.x, CLAW_CHUTE.z) >= CLAW_CHUTE_R + CLAW_PILE_GAP && spots.every((s) => dist(x, z, s.x, s.z) >= CLAW_PILE_GAP);
  ids.forEach((id, slot) => {
    let x = 0;
    let z = 0;
    let ok = false;
    for (let i = 0; i < 300 && !ok; i++) {
      x = round2(CLAW_PILE_MARGIN + rng() * (CLAW_CASE_W - 2 * CLAW_PILE_MARGIN));
      z = round2(CLAW_PILE_MARGIN + rng() * (CLAW_CASE_D - 2 * CLAW_PILE_MARGIN));
      ok = free(x, z);
    }
    if (!ok) {
      // A grid walk finds the first free spot (never reached with the default numbers).
      outer: for (let gz = CLAW_PILE_MARGIN; gz <= CLAW_CASE_D - CLAW_PILE_MARGIN; gz += 0.1) {
        for (let gx = CLAW_PILE_MARGIN; gx <= CLAW_CASE_W - CLAW_PILE_MARGIN; gx += 0.1) {
          if (free(gx, gz)) {
            x = round2(gx);
            z = round2(gz);
            ok = true;
            break outer;
          }
        }
      }
    }
    if (ok) spots.push({ slot, id, x, z, misses: 0 });
  });
  return { day, special, prizes: spots };
}

/** The prong reach of a prize (by rank): a landing point closer than this closes ON it. */
export function reachOf(p: Pick<ClawPrizeSpot, 'id'>): number {
  return CLAW_REACH_R[clawPrizeRank(p.id)];
}

/** The prize's weight: the grip (0..1) needed to hold it all the way to the chute. */
export function holdOf(p: Pick<ClawPrizeSpot, 'id'>): number {
  return CLAW_HOLD[clawPrizeRank(p.id)];
}

/** The grip bonus after CLAW_HELP_AFTER misses on this prize. */
export function helpOf(p: Pick<ClawPrizeSpot, 'misses'>): number {
  return p.misses >= CLAW_HELP_AFTER ? CLAW_HELP_GRIP : 0;
}

/** The WIN radius (no neighbour under a prong): landing this close holds the prize. reach x (1 - hold + help). */
export function winRadius(p: Pick<ClawPrizeSpot, 'id' | 'misses'>): number {
  return round2(reachOf(p) * Math.max(0, 1 - holdOf(p) + helpOf(p)));
}

/** The grip (0..1, two decimals) the claw gets on a prize landing at (x, z): 1 - distance / reach, + help, x CLAW_BLOCK_GRIP when blocked. */
export function gripAt(p: ClawPrizeSpot, land: ClawAim, blocked: boolean): number {
  const d = dist(land.x, land.z, p.x, p.z);
  const raw = 1 - d / reachOf(p);
  if (raw <= 0) return 0;
  const g = Math.min(1, raw + helpOf(p)) * (blocked ? CLAW_BLOCK_GRIP : 1);
  return Math.floor(g * 100 + 1e-9) / 100;
}

/** The pile for today (a new one when there is none or it is from an earlier day). Returns the same state when nothing changed. */
export function ensurePile(state: GameState, todayKey: string): GameState {
  if (!CLAW_ENABLED) return state;
  const day = clawDayKey(state, todayKey);
  const c = clawOf(state);
  if (c.pile && c.pile.day === day) return state;
  const pile = layoutPile(day, clawSpecialOpen(state), seededRng(clawPileSeed(day, state.player.id)));
  return { ...state, tavern: { ...state.tavern, claw: { ...c, pile } } };
}

export interface ClawAim {
  x: number;
  z: number;
}

/**
 * What one try did. land = where the claw came down; grip = how well it closed (0..1, the meter) against hold = the prize's weight.
 * 'grab' held all the way (won); 'nudge' = it slipped on the way up (lifted) or a prong edge pushed it: it slid toward the chute; 'chute' = that
 * slide dropped it in (won); 'empty' touched nothing. blocked = a neighbour was under a prong.
 */
export type ClawOutcome =
  | { kind: 'grab'; slot: number; id: string; land: ClawAim; grip: number; hold: number; blocked: boolean }
  | { kind: 'chute'; slot: number; id: string; land: ClawAim; grip: number; hold: number; lifted: boolean; from: ClawAim; to: ClawAim; blocked: boolean }
  | {
      kind: 'nudge';
      slot: number;
      id: string;
      land: ClawAim;
      grip: number;
      hold: number;
      lifted: boolean;
      from: ClawAim;
      to: ClawAim;
      blocked: boolean;
      misses: number;
      helped: boolean;
    }
  | { kind: 'empty'; land: ClawAim };

/** Clamps an aim into the case (null for a non-number). */
export function clampAim(aim: ClawAim): ClawAim | null {
  if (!Number.isFinite(aim.x) || !Number.isFinite(aim.z)) return null;
  return { x: Math.max(0, Math.min(CLAW_CASE_W, aim.x)), z: Math.max(0, Math.min(CLAW_CASE_D, aim.z)) };
}

/** Slides a prize CLAW_NUDGE toward the chute (never past its centre). */
export function nudgeTowardChute(p: ClawAim): ClawAim {
  const d = dist(p.x, p.z, CLAW_CHUTE.x, CLAW_CHUTE.z);
  if (d <= 0) return { ...p };
  const step = Math.min(CLAW_NUDGE, d);
  return { x: round2(p.x + ((CLAW_CHUTE.x - p.x) / d) * step), z: round2(p.z + ((CLAW_CHUTE.z - p.z) / d) * step) };
}

/**
 * The pure grab at a landing point (clawLanding of the try's presses): the pile after it and the outcome. Same input = same result.
 * The prize the claw closes on = the one it grips best (then the nearest, then the lowest slot).
 */
export function clawGrab(pile: ClawPile, landRaw: ClawAim): { pile: ClawPile; outcome: ClawOutcome } {
  const land = clampAim(landRaw) ?? { x: 0, z: 0 };
  if (!clampAim(landRaw)) return { pile, outcome: { kind: 'empty', land } };
  const by = (p: ClawPrizeSpot): number => dist(land.x, land.z, p.x, p.z);
  const order = (a: ClawPrizeSpot, b: ClawPrizeSpot): number => by(a) - by(b) || a.slot - b.slot;
  const blockedFor = (t: ClawPrizeSpot): boolean => pile.prizes.some((p) => p.slot !== t.slot && by(p) < CLAW_BLOCK_R);
  const touched = pile.prizes
    .filter((p) => by(p) < reachOf(p))
    .map((p) => ({ p, blocked: blockedFor(p) }))
    .map((c) => ({ ...c, grip: gripAt(c.p, land, c.blocked) }))
    .sort((a, b) => b.grip - a.grip || order(a.p, b.p));
  const best = touched[0];
  if (best && best.grip > 0 && best.grip >= holdOf(best.p)) {
    const t = best.p;
    return {
      pile: { ...pile, prizes: pile.prizes.filter((p) => p.slot !== t.slot) },
      outcome: { kind: 'grab', slot: t.slot, id: t.id, land, grip: best.grip, hold: holdOf(t), blocked: best.blocked },
    };
  }
  let target: ClawPrizeSpot | undefined;
  let grip = 0;
  let blocked = false;
  if (best && best.grip > 0) {
    target = best.p;
    grip = best.grip;
    blocked = best.blocked;
  } else {
    target = pile.prizes.filter((p) => by(p) < reachOf(p) * CLAW_NEAR_MULT).sort(order)[0];
    if (target) blocked = blockedFor(target);
  }
  if (!target) return { pile, outcome: { kind: 'empty', land } };
  const t = target;
  const lifted = grip > 0;
  const hold = holdOf(t);
  const from = { x: t.x, z: t.z };
  const to = nudgeTowardChute(from);
  if (dist(to.x, to.z, CLAW_CHUTE.x, CLAW_CHUTE.z) <= CLAW_CHUTE_R) {
    return {
      pile: { ...pile, prizes: pile.prizes.filter((p) => p.slot !== t.slot) },
      outcome: { kind: 'chute', slot: t.slot, id: t.id, land, grip, hold, lifted, from, to, blocked },
    };
  }
  const misses = t.misses + 1;
  const helped = t.misses < CLAW_HELP_AFTER && misses >= CLAW_HELP_AFTER;
  const prizes = pile.prizes.map((p) => (p.slot === t.slot ? { ...p, x: to.x, z: to.z, misses } : p));
  return { pile: { ...pile, prizes }, outcome: { kind: 'nudge', slot: t.slot, id: t.id, land, grip, hold, lifted, from, to, blocked, misses, helped } };
}

/** Free tries left today and the tokens. */
export function clawTries(state: Pick<GameState, 'tavern'>, todayKey: string): { free: number; tokens: number } {
  const c = clawOf(state);
  const day = clawDayKey(state, todayKey);
  const used = c.freeDay === day ? c.freeUsed : 0;
  return { free: Math.max(0, CLAW_FREE_PER_DAY - used), tokens: c.tokens };
}

export type ClawRefusal = 'off' | 'no_tries' | 'empty' | 'bad_aim' | 'pile_changed';

export interface ClawPlay {
  state: GameState;
  outcome: ClawOutcome;
  /** The prize won (furniture id), or null. */
  prize: string | null;
  paidWith: 'free' | 'token';
}

/**
 * One try at the claw: the three press times (ClawInput) give the landing point (clawLanding); lays out today's pile if needed, pays a free
 * try (first) or a token, runs the grab, gives a won prize (ledger 'claw').
 */
export function playClaw(state0: GameState, input: ClawInput, todayKey: string, at: number): ClawPlay | { refused: ClawRefusal } {
  if (!CLAW_ENABLED) return { refused: 'off' };
  const aim = clawLanding(input);
  if (!aim) return { refused: 'bad_aim' };
  if (input.pileDay !== undefined && input.pileDay !== clawDayKey(state0, todayKey)) return { refused: 'pile_changed' };
  const state = ensurePile(state0, todayKey);
  const c = clawOf(state);
  const pile = c.pile;
  if (!pile || pile.prizes.length === 0) return { refused: 'empty' };
  const day = clawDayKey(state, todayKey);
  const tries = clawTries(state, todayKey);
  if (tries.free <= 0 && tries.tokens <= 0) return { refused: 'no_tries' };
  const paidWith = tries.free > 0 ? 'free' : 'token';
  const usedBefore = c.freeDay === day ? c.freeUsed : 0;
  const { pile: next, outcome } = clawGrab(pile, aim);
  const claw: ClawState = paidWith === 'free' ? { ...c, freeDay: day, freeUsed: usedBefore + 1, pile: next } : { ...c, tokens: c.tokens - 1, pile: next };
  let s: GameState = { ...state, tavern: { ...state.tavern, claw } };
  const prize = outcome.kind === 'grab' || outcome.kind === 'chute' ? outcome.id : null;
  if (prize) {
    const paid = applyChange(s, { reason: 'claw', addFurniture: [prize], note: `claw prize ${prize}` }, at);
    if (!paid) return { refused: 'empty' };
    s = grantEarnedHats(paid, at); // EI-A3: 12 different prizes earn the jester cap
  }
  return { state: s, outcome, prize, paidWith };
}

/** What the claw panel shows (everything visible before a try). */
export interface ClawView {
  enabled: boolean;
  day: string;
  free: number;
  freePerDay: number;
  tokens: number;
  tokenCap: number;
  special: boolean;
  /** Different claw prizes found / needed for the special pile. */
  finds: number;
  specialAfter: number;
  /** reach = the prong ring (closes on it), win = the inner ring (holds), hold = its weight (the grip meter's line). */
  prizes: (ClawPrizeSpot & { rank: Rank; reach: number; win: number; hold: number; helped: boolean })[];
  caseW: number;
  caseD: number;
  chute: ClawAim;
  chuteR: number;
  /** The moving claw's numbers (the client draws the same motion; clawMotion.ts). */
  motion: ClawMotion;
}

/** The panel's view of a state that already has today's pile (ensurePile first). */
export function clawView(state: GameState, todayKey: string): ClawView {
  const c = clawOf(state);
  const tries = clawTries(state, todayKey);
  const prizes = (c.pile?.prizes ?? []).map((p) => ({
    ...p,
    rank: clawPrizeRank(p.id),
    reach: reachOf(p),
    win: winRadius(p),
    hold: holdOf(p),
    helped: p.misses >= CLAW_HELP_AFTER,
  }));
  return {
    enabled: CLAW_ENABLED,
    day: clawDayKey(state, todayKey),
    free: tries.free,
    freePerDay: CLAW_FREE_PER_DAY,
    tokens: tries.tokens,
    tokenCap: CLAW_TOKEN_CAP,
    special: c.pile?.special ?? false,
    finds: clawFinds(state),
    specialAfter: CLAW_SPECIAL_AFTER_FINDS,
    prizes,
    caseW: CLAW_CASE_W,
    caseD: CLAW_CASE_D,
    chute: { x: CLAW_CHUTE.x, z: CLAW_CHUTE.z },
    chuteR: CLAW_CHUTE_R,
    motion: { ...CLAW_MOTION },
  };
}
