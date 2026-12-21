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
 * into the ground denominations (shared/src/gemStacks.ts: 1 blue, 5 green, 10 violet, 50 amber, 100 crimson), largest first, so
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

/** Count-up length by the size of the amount (G4, vault gem spec): 250 ms for 1-9, 370 for 10-99, 490 for 100-999, 600 max. */
export function countUpMs(n: number): number {
  const v = Math.max(1, Math.floor(Math.abs(n)));
  return Math.min(600, 250 + 120 * Math.floor(Math.log10(v)));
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

// GB1 GEM BEAT READS (tester 4 Dec day #3: "tiny white specks, two boxed +10 chips stacked, both still there at 1 s"): every flying gem
// is drawn at its OWN size's px (22-28, never the old 11-15 px), the beat has exactly ONE "+N" pop above the payer (money that joins a
// beat in flight updates that pop's number, it never adds a second one), no "+N" rides on a sprite, and everything is gone by
// BEAT_CLEAN_MS after the burst starts.

/** CSS px of a flying gem per denomination (bigger gem = bigger sprite; the baked PNG fills its box). */
export const FLY_GEM_PX: Readonly<Record<GemStackPiece['denom'], number>> = { 1: 22, 5: 23, 10: 25, 50: 27, 100: 28 };
/** The "+N" pop's whole life (ms): in over POP_IN_MS, hold, then fades out over POP_FADE_MS. */
export const POP_MS = 1000;
export const POP_IN_MS = 120;
export const POP_FADE_MS = 600;
/** The pop sits this far above the payer's screen point (px) and rises POP_RISE_PX while it lives. */
export const POP_LIFT_PX = 30;
export const POP_RISE_PX = 18;
/** Every sprite and the pop of a beat are gone this long after the burst starts (ms). */
export const BEAT_CLEAN_MS = 1200;
/** Longest flight a beat sprite may take (ms): keeps the last landing inside BEAT_CLEAN_MS with 8 sprites. */
export const BEAT_FLY_MAX_MS = BEAT_CLEAN_MS - BURST_MS - (BEAT_SPRITES_MAX - 1) * SPRITE_STAGGER_MS;

/** The "+N" pop at `ms` of its life: rises, pops 0.8 -> 1.1 -> 1 while it fades in, fades out over the last POP_FADE_MS. */
export function beatPopAt(ms: number): { dy: number; scale: number; opacity: number } {
  const t = Math.min(POP_MS, Math.max(0, ms));
  const k = t / POP_MS;
  const fadeIn = Math.min(1, t / POP_IN_MS);
  const fadeOut = Math.min(1, Math.max(0, (POP_MS - t) / POP_FADE_MS));
  const scale = t < POP_IN_MS ? 0.8 + 0.3 * (t / POP_IN_MS) : t < 2 * POP_IN_MS ? 1.1 - 0.1 * ((t - POP_IN_MS) / POP_IN_MS) : 1;
  return { dy: -POP_RISE_PX * (1 - (1 - k) ** 2), scale, opacity: Math.min(fadeIn, fadeOut) };
}

export interface PlannedSprite {
  value: number;
  denom: GemStackPiece['denom'];
  /** CSS px of the gem box. */
  px: number;
  /** Burst offset from the source (px). */
  sx: number;
  sy: number;
  /** Launch, ms after the beat starts. */
  launchMs: number;
  bend: number;
}

export interface BeatPlan {
  sprites: PlannedSprite[];
  /** The ONE "+N" of this beat: where (screen px) and what it says. */
  pop: { x: number; y: number; text: string };
}

/**
 * The whole beat for a payment of `amount` from screen point `from` (pure): the sized sprites (beatPieces), their burst offsets, launch
 * times and bends, and the ONE pop above the payer. A small beat has no burst (one sprite, launched at once). Null = nothing to fly.
 */
export function planBeat(kind: BeatKind, amount: number, inAir: number, from: { x: number; y: number }): BeatPlan | null {
  const pieces = beatPieces(kind, amount, inAir);
  const n = pieces.length;
  if (n === 0) return null;
  const burst = kind !== 'small';
  const sprites = pieces.map((p, i): PlannedSprite => {
    const sc = burst ? scatterOf(i, n) : { x: 0, y: 0 };
    return { value: p.value, denom: p.denom, px: FLY_GEM_PX[p.denom], sx: sc.x, sy: sc.y, launchMs: (burst ? BURST_MS : 0) + i * SPRITE_STAGGER_MS, bend: burst ? bendOf(i) : 0 };
  });
  return { sprites, pop: { x: Math.round(from.x), y: Math.round(from.y - POP_LIFT_PX), text: `+${Math.floor(amount)}` } };
}

/** When a beat is fully clean (ms after its start): the last landing or the end of the pop, whichever is later. */
export function beatEndMs(plan: BeatPlan, flightMs: (i: number) => number): number {
  const land = plan.sprites.reduce((m, s, i) => Math.max(m, s.launchMs + Math.min(BEAT_FLY_MAX_MS, flightMs(i))), 0);
  return Math.max(land, POP_MS);
}

/** A payer this far outside the screen (px) still gets its beat, pulled in to the edge; farther = no flight (pulse only). */
export const SOURCE_NEAR_PX = 160;
/** How far inside the screen edge a pulled-in source sits (px): the burst and the pop stay readable. */
export const SOURCE_INSET_PX = 28;

/**
 * GB1: where the beat starts for a payer at screen point `p` on a `w` x `h` screen: on screen = itself (kept SOURCE_INSET_PX from the
 * edge); just outside (a table at the edge of a narrow phone, live 412 px: the payer sat at x -19 and the beat was skipped) = pulled in;
 * farther than SOURCE_NEAR_PX outside = null (no flight).
 */
export function beatSource(p: { x: number; y: number }, w: number, h: number): { x: number; y: number } | null {
  const out = Math.max(-p.x, p.x - w, -p.y, p.y - h, 0);
  if (out > SOURCE_NEAR_PX || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const i = SOURCE_INSET_PX;
  return { x: Math.min(w - i, Math.max(i, p.x)), y: Math.min(h - i, Math.max(i + POP_LIFT_PX, p.y)) };
}
