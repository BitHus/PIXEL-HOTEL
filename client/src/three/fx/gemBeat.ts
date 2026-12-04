// LF3 + RJ1-RJ3 THE GEM BEAT (docs/RESEARCH-PHONE-MAP-HUD-JUICE-4DEC.md section 3): pure numbers for "the gems arrive" when money comes
// in (a guest paid). A burst at the source (the amount split into sized gems, GS1 beatPieces, up to 8, scatter in 120 ms), then the sprites fly with a 40 ms stagger into the gem
// pill; the pill counts up from the FIRST landing. Repeats are kept calm: payments in a row merge, at most one full beat per 400 ms,
// a routine streak drops to small beats, big beats (first of the session, a big sum, a streak end) never twice within 3 s, and the clink
// climbs one semitone per quick payment (cap +7). No DOM, no clock: time comes in (ms). The DOM side is moneyFly3d.ts.
import { gemStacks, type GemStackPiece } from '@pixel-hotel/shared';

/** Scatter at the source (ms) before the sprites fly. */
export const BURST_MS = 120;
/** Gap between sprite launches (ms). */
export const SPRITE_STAGGER_MS = 40;
/** Most sprites one beat sends; most sprites in the air at once. */
export const BEAT_SPRITES_MAX = 8;
/** Money within this long of a beat still in flight joins it (adds to its count-up, one extra sprite, no new burst). */
export const BEAT_JOIN_MS = 600;
/** Beats in the air at once; more money joins the newest. */
export const BEATS_IN_AIR_MAX = 4;
/** Full beats at most once per this long (more = small beats). */
export const FULL_BEAT_GAP_MS = 400;
/** Big beats never closer than this. */
export const BIG_BEAT_GAP_MS = 3000;
/** A routine streak: this many payments (or more) inside STREAK_WINDOW_MS before this one = a small beat. */
export const STREAK_SMALL_AFTER = 4;
export const STREAK_WINDOW_MS = 30_000;
/** Pitch ladder: a payment within this long of the last steps up a semitone; cap. */
export const LADDER_RESET_MS = 1200;
export const LADDER_MAX = 7;
/** Clinks per beat at most (more landings share). */
export const BEAT_CLINKS_MAX = 6;

export type BeatKind = 'big' | 'full' | 'small';

/**
 * GS1 GEM SIZES IN THE BEAT (owner 4 Dec, docs/RESEARCH-GEM-SIZES-4DEC.md): the gems that come OUT OF THE GUEST are the payment split
 * into the ground denominations (shared/src/gemStacks.ts: 1 blue, 5 green, 25 violet, 100 amber, 500 crimson), largest first, so
 * 6 = one 5 + one 1 and 120 = 100 + 4 x 5. The pieces always add up to the amount exactly (gemStacks merges the rest into the last piece
 * when the cap is hit). A small beat sends ONE piece (the whole amount, in the look of its largest denomination); at most
 * BEAT_SPRITES_MAX a beat and BEAT_SPRITES_MAX * 2 in the air (a full air = no pieces: the caller settles at once). Display only: the
 * ladder never changes a price, a value or the ledger (prices and the pill always show the plain 1-gem icon and a number).
 */
export function beatPieces(kind: BeatKind, amount: number, inAir: number): GemStackPiece[] {
  const n = Math.floor(amount);
  if (!(n >= 1)) return [];
  const room = BEAT_SPRITES_MAX * 2 - Math.max(0, Math.floor(inAir));
  if (room <= 0) return [];
  return gemStacks(n, kind === 'small' ? 1 : Math.min(BEAT_SPRITES_MAX, room));
}

/** Count-up length by the size of the amount: 300 ms for 1-9, 500 for 10-99, 700 for 100-999, 900 max. */
export function countUpMs(n: number): number {
  const v = Math.max(1, Math.floor(Math.abs(n)));
  return Math.min(900, 300 + 200 * Math.floor(Math.log10(v)));
}

/** The number shown at share k (0..1) of a count from `from` to `to`: ease-out quart, whole numbers, ends exactly on `to`. */
export function countUpValue(from: number, to: number, k: number): number {
  const c = Math.min(1, Math.max(0, k));
  if (c >= 1) return to;
  const e = 1 - (1 - c) ** 4;
  const v = Math.round(from + (to - from) * e);
  return from <= to ? Math.min(to, Math.max(from, v)) : Math.max(to, Math.min(from, v));
}

/** The pill's kick on a landing: the first landing 1.18 (1.25 big) up in 80 ms, back in 160; later landings 1.06 in 60 ms. */
export function pillKick(kind: BeatKind, first: boolean): { scale: number; upMs: number; downMs: number } {
  if (!first || kind === 'small') return { scale: 1.06, upMs: 20, downMs: 40 };
  return { scale: kind === 'big' ? 1.25 : 1.18, upMs: 80, downMs: 160 };
}

export interface BeatMemo {
  any: boolean;
  lastFullAt: number | null;
  lastBigAt: number | null;
  /** The last 10 payments (time, amount). */
  recent: { at: number; amount: number }[];
}

export const newBeatMemo = (): BeatMemo => ({ any: false, lastFullAt: null, lastBigAt: null, recent: [] });

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/**
 * The kind of beat for a payment (and the memo updated). BIG: the first of the session, 3x the median of the last 10 (with 3 or more
 * known), or a streak end; never within BIG_BEAT_GAP_MS of the last big (then it is a full beat). SMALL: within FULL_BEAT_GAP_MS of the
 * last full beat, or the STREAK_SMALL_AFTER+1th payment inside STREAK_WINDOW_MS. Else FULL.
 */
export function classifyBeat(m: BeatMemo, amount: number, nowMs: number, streakEnd = false): BeatKind {
  const inStreak = m.recent.filter((r) => nowMs - r.at <= STREAK_WINDOW_MS).length;
  const bigWanted = !m.any || streakEnd || (m.recent.length >= 3 && amount >= 3 * median(m.recent.map((r) => r.amount)));
  const rateOk = m.lastFullAt === null || nowMs - m.lastFullAt >= FULL_BEAT_GAP_MS;
  let kind: BeatKind;
  if (!rateOk) kind = 'small';
  else if (bigWanted && (m.lastBigAt === null || nowMs - m.lastBigAt >= BIG_BEAT_GAP_MS)) kind = 'big';
  else if (inStreak >= STREAK_SMALL_AFTER && !bigWanted) kind = 'small';
  else kind = 'full';
  m.any = true;
  m.recent.push({ at: nowMs, amount });
  if (m.recent.length > 10) m.recent.shift();
  if (kind !== 'small') m.lastFullAt = nowMs;
  if (kind === 'big') m.lastBigAt = nowMs;
  return kind;
}

/** Which beat in the air new money joins: the newest when it was born under BEAT_JOIN_MS ago or the air is full; -1 = a new beat. */
export function joinBeat(bornMs: readonly number[], nowMs: number): number {
  const i = bornMs.length - 1;
  if (i < 0) return -1;
  return nowMs - bornMs[i]! < BEAT_JOIN_MS || bornMs.length >= BEATS_IN_AIR_MAX ? i : -1;
}

export interface Ladder {
  step: number;
  lastAt: number | null;
}

/** The pitch ladder after a payment at `nowMs`: +1 semitone when within LADDER_RESET_MS of the last, capped at LADDER_MAX; else 0. */
export function ladderStep(l: Ladder, nowMs: number): number {
  l.step = l.lastAt !== null && nowMs - l.lastAt <= LADDER_RESET_MS ? Math.min(LADDER_MAX, l.step + 1) : 0;
  l.lastAt = nowMs;
  return l.step;
}

/** A landing's clink: semitones (the ladder step, alternating +-1 inside the beat) and gain (-2 dB per ladder step). Null = no clink. */
export function landingClink(ladder: number, landing: number): { semis: number; gain: number } | null {
  if (landing >= BEAT_CLINKS_MAX) return null;
  const wobble = landing === 0 ? 0 : landing % 2 ? 1 : -1;
  return { semis: ladder + wobble, gain: 10 ** ((-2 * ladder) / 20) };
}

/** Where sprite i scatters to in the burst (16-28 px from the source, spread round, a little upward). */
export function scatterOf(i: number, n: number): { x: number; y: number } {
  const a = -Math.PI / 2 + (n <= 1 ? 0 : ((i / (n - 1)) - 0.5) * Math.PI * 1.4);
  const r = 16 + ((i * 7) % 13);
  return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) };
}

/** The sideways bend of sprite i's flight curve (-0.2 .. 0.2 of the distance, alternating). */
export const bendOf = (i: number): number => (i === 0 ? 0 : (i % 2 ? 1 : -1) * (0.08 + ((i * 5) % 7) * 0.02));
