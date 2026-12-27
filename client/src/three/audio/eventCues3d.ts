// PURE (eventCues3d.test.ts): D19 SOUND PASS. The event cues of LF15 (buy, quest done, unhappy guest, empty tap), the EON2 ready earcon
// per station, the GS3 per-piece pickup clink and the rising harvest pop (IDEAS H4), the kitchen / brewhouse bed one-shots (zone beds,
// indoorZones3d.ts), the rate limit that keeps a burst of pickups from turning into a machine gun, the click -> buy reading of a button,
// and the EON5 MUSIC DUCK (Ducker: the music dips under a sting and comes back). Synth parts only (audio/sound.ts SoundPart, no files);
// rng and time come in, so every piece is testable. audio3d.ts plays them. Gains stay in the range of cues3d.ts (0.01 .. 0.09).
import type { Rank } from '@pixel-hotel/shared';
import type { CuePart, Rng } from './cues3d.ts';

const semis = (n: number): number => 2 ** (n / 12);

// ---------- LF15 event cues ----------

/** BUY: a purse set down (soft low thud) and two coins dropped on the counter, then a small warm "done" note. */
export function buyChime(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 170, f1: 110, s: 0.08, g: 0.06 },
    { t: 'tone', wave: 'triangle', f0: 2093, f1: 2093, s: 0.1, g: 0.035, delay: 0.05 },
    { t: 'tone', wave: 'triangle', f0: 2637, f1: 2637, s: 0.14, g: 0.03, delay: 0.11 },
    { t: 'tone', wave: 'sine', f0: 784, f1: 784, s: 0.3, g: 0.03, delay: 0.17 },
  ];
}

/** QUEST DONE: a soft rising four-note bell (G5 B5 D6 G6) with the top held, rounder than the square-wave level fanfare. */
export function questDone(): CuePart[] {
  const notes = [784, 988, 1175, 1568];
  const parts: CuePart[] = notes.map((f, i) => ({ t: 'tone' as const, wave: 'sine' as const, f0: f, f1: f, s: i === 3 ? 0.6 : 0.16, g: 0.04, delay: i * 0.085 }));
  parts.push({ t: 'tone', wave: 'triangle', f0: 392, f1: 392, s: 0.5, g: 0.02, delay: 0.255 });
  return parts;
}

/** UNHAPPY GUEST: a low falling "hmph" (a voiced slide down) with a breath under it. Quiet: it tells, it does not scold. */
export function unhappyHuff(rng: Rng): CuePart[] {
  const hz = 230 + rng() * 50;
  return [
    { t: 'tone', wave: 'triangle', f0: hz, f1: hz * 0.66, s: 0.24, g: 0.035 },
    { t: 'tone', wave: 'sine', f0: hz * 0.5, f1: hz * 0.36, s: 0.2, g: 0.025, delay: 0.03 },
    { t: 'hiss', s: 0.16, g: 0.016, filter: 'lowpass', freq: 700 },
  ];
}

/** EMPTY TAP: two hollow knocks on an empty keg and a dry sputter of air from the tap. */
export function emptyTapKnock(rng: Rng): CuePart[] {
  const v = 0.95 + rng() * 0.1;
  return [
    { t: 'tone', wave: 'sine', f0: 150 * v, f1: 105 * v, s: 0.09, g: 0.07 },
    { t: 'tone', wave: 'sine', f0: 150 * v, f1: 105 * v, s: 0.09, g: 0.055, delay: 0.12 },
    { t: 'hiss', s: 0.12, g: 0.022, filter: 'bandpass', freq: 1300, at: 0.24 },
  ];
}

/** A tap or stash ran dry on a serve (the LAST mug went): one falling drip, quieter than the empty knock. */
export function lastDrip(rng: Rng): CuePart[] {
  const hz = 1300 + rng() * 300;
  return [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 0.55, s: 0.07, g: 0.03 },
    { t: 'tone', wave: 'sine', f0: hz * 0.8, f1: hz * 0.45, s: 0.06, g: 0.018, delay: 0.16 },
  ];
}

// ---------- EON2 ready earcon per station ----------

export type Station = 'stove' | 'barrel' | 'plain';

/** The station of a ready machine by its furniture type: a stove, a brewing barrel, or the plain 2D 'ready' ding for the rest. */
export function stationOf(typeId: string | undefined): Station {
  if (typeId === 'stove') return 'stove';
  if (typeId === 'brewing_barrel' || typeId === 'barrel') return 'barrel';
  return 'plain';
}

/** A STOVE batch is done: a pan-lid ding (a warm low bell) and a last little sizzle. */
export function stoveReady(): CuePart[] {
  return [
    { t: 'tone', wave: 'triangle', f0: 880, f1: 880, s: 0.5, g: 0.04 },
    { t: 'tone', wave: 'sine', f0: 880 * 2.4, f1: 880 * 2.4, s: 0.25, g: 0.014 },
    { t: 'hiss', s: 0.28, g: 0.012, filter: 'highpass', freq: 4200, at: 0.08 },
  ];
}

/** A BREW is done: two wooden knocks on the barrel and a round bubble that rises. */
export function barrelReady(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 210, f1: 125, s: 0.09, g: 0.09 },
    { t: 'tone', wave: 'sine', f0: 230, f1: 135, s: 0.09, g: 0.085, delay: 0.13 },
    { t: 'tone', wave: 'sine', f0: 170, f1: 340, s: 0.09, g: 0.06, delay: 0.3 },
  ];
}

// ---------- GS3 per-piece pickup + H4 harvest ----------

/** Base pitch of a room drop's clink by rank: rarer = higher and brighter. */
export const PICKUP_HZ: Record<Rank, number> = { common: 1568, rare: 1760, ultra_rare: 2093, legendary: 2349 };

/** One picked-up piece flies into the bag: a small clink, `step` semitones up the ladder (a quick row rises); rare+ add a sparkle. */
export function pickupClink(rank: Rank, step: number): CuePart[] {
  const f = PICKUP_HZ[rank] * semis(Math.max(0, Math.min(LADDER_TOP, step)));
  const parts: CuePart[] = [{ t: 'tone', wave: 'triangle', f0: f, f1: f, s: 0.09, g: 0.028 }];
  if (rank !== 'common') parts.push({ t: 'tone', wave: 'sine', f0: f * 1.5, f1: f * 1.5, s: 0.12, g: 0.014, delay: 0.04 });
  if (rank === 'legendary') parts.push({ t: 'tone', wave: 'sine', f0: f * 2, f1: f * 2, s: 0.2, g: 0.012, delay: 0.09 });
  return parts;
}

/** GS3 run gems: a tiny tick as a gem reaches the hand; `low` 0..1 = its denomination (moneyChips pitch: bigger = lower). */
export function gemTick(low: number, step: number): CuePart[] {
  const f = 2637 * 2 ** (-0.9 * Math.max(0, Math.min(1, low))) * semis(Math.max(0, Math.min(LADDER_TOP, step)));
  return [{ t: 'tone', wave: 'triangle', f0: f, f1: f, s: 0.06, g: 0.022 }];
}

/** H4 HARVEST POP: a leafy pop that rises `step` semitones for each quick harvest in a row. */
export function harvestPop(step: number): CuePart[] {
  const k = semis(Math.max(0, Math.min(LADDER_TOP, step)));
  return [
    { t: 'tone', wave: 'sine', f0: 300 * k, f1: 620 * k, s: 0.08, g: 0.06 },
    { t: 'hiss', s: 0.05, g: 0.02, filter: 'bandpass', freq: 1600 },
  ];
}

/** FV18 PLUCK SIZE: how big the thing pulled out of the ground is. Small = most crops and every block seed; big = the heavy crops. */
export type PluckSize = 'small' | 'big' | 'giant';
/** The crops that come out of the ground heavy (a pumpkin, a melon, a head of cabbage, a squash). */
const BIG_CROP_SEEDS: ReadonlySet<string> = new Set(['pumpkin_seed', 'sunmelon_seed', 'cabbage_seed', 'butter_squash_seed']);
/** The pluck size of a plant by its seed id (unknown / null = small). A giant is told by the giant harvest itself, not by its seed. */
export function pluckSizeOf(seed: string | null | undefined): PluckSize {
  return seed && BIG_CROP_SEEDS.has(seed) ? 'big' : 'small';
}

/**
 * FV18 PLUCK BY SIZE: the H4 harvest pop pitched by what comes up. Small = the leafy pop as before (rises `step` semitones in a row);
 * big = a fifth lower with a soft earthy thump under it; giant = a deep thump, a low pop and a long leafy rustle (no ladder: one giant
 * is one event). Same quiet range as every other cue.
 */
export function cropPluck(size: PluckSize, step: number): CuePart[] {
  if (size === 'small') return harvestPop(step);
  const k = semis(Math.max(0, Math.min(LADDER_TOP, step)));
  if (size === 'big') {
    return [
      { t: 'tone', wave: 'sine', f0: 200 * k, f1: 410 * k, s: 0.11, g: 0.065 },
      { t: 'tone', wave: 'sine', f0: 120, f1: 70, s: 0.09, g: 0.05 },
      { t: 'hiss', s: 0.07, g: 0.022, filter: 'bandpass', freq: 1100 },
    ];
  }
  return [
    { t: 'tone', wave: 'sine', f0: 95, f1: 48, s: 0.22, g: 0.08 },
    { t: 'tone', wave: 'sine', f0: 150, f1: 300, s: 0.16, g: 0.06, delay: 0.06 },
    { t: 'hiss', s: 0.35, g: 0.03, filter: 'bandpass', freq: 900, at: 0.04, a: 0.08 },
  ];
}

/** The ladder never climbs above this many semitones (a fifth): it stays pleasant. */
export const LADDER_TOP = 7;

/**
 * RATE LIMIT + PITCH LADDER for bursts (pickups, harvests): at most `max` sounds per `windowMs`; a sound within `chainMs` of the last one
 * climbs one step (0 .. LADDER_TOP), a pause resets the ladder. next(now) = the step to play, or null = skip (over the limit).
 */
export class BurstLadder {
  private times: number[] = [];
  private last = -1e9;
  private step = -1;
  constructor(
    readonly max = 6,
    readonly windowMs = 300,
    readonly chainMs = 600,
  ) {}

  next(now: number): number | null {
    this.times = this.times.filter((t) => now - t < this.windowMs);
    if (this.times.length >= this.max) return null;
    this.times.push(now);
    this.step = now - this.last <= this.chainMs ? Math.min(LADDER_TOP, this.step + 1) : 0;
    this.last = now;
    return this.step;
  }
}

// ---------- zone bed one-shots (kitchen / brewhouse; indoorZones3d.ts) ----------

/** KITCHEN: a pot burbles (two or three low round blubs). */
export function potBurble(rng: Rng): CuePart[] {
  const n = 2 + Math.floor(rng() * 2);
  return Array.from({ length: n }, (_, i) => {
    const hz = 95 + rng() * 40;
    return { t: 'tone' as const, wave: 'sine' as const, f0: hz, f1: hz * 1.6, s: 0.08, g: 0.022, delay: i * (0.09 + rng() * 0.07) };
  });
}

/** KITCHEN idle: one tiny ember tick from the banked stove. */
export function emberTick(rng: Rng): CuePart[] {
  return [{ t: 'hiss', s: 0.02 + rng() * 0.02, g: 0.012 + rng() * 0.008, filter: 'highpass', freq: 2800 + rng() * 1800 }];
}

/** BREWHOUSE: one drip from a cask tap into the tray. */
export function caskDrip(rng: Rng): CuePart[] {
  const hz = 1400 + rng() * 500;
  return [{ t: 'tone', wave: 'sine', f0: hz, f1: hz * 0.6, s: 0.05, g: 0.016 }];
}

/** BREWHOUSE: the old wood of the vats settles (a slow, very quiet creak). */
export function woodCreak(rng: Rng): CuePart[] {
  const hz = 120 + rng() * 40;
  return [
    { t: 'tone', wave: 'sawtooth', f0: hz * 1.4, f1: hz, s: 0.4, g: 0.007 },
    { t: 'hiss', s: 0.3, g: 0.007, filter: 'bandpass', freq: 800 + rng() * 300, a: 0.1 },
  ];
}

/** Kitchen one-shots for the kitchen build (research 15 Dec item 9): cask thunk on a collected brew, pan clank on a batch start. */
export function caskThunk(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 115, f1: 70, s: 0.18, g: 0.08 },
    { t: 'hiss', s: 0.1, g: 0.025, filter: 'lowpass', freq: 420 },
  ];
}

export function panClank(rng: Rng): CuePart[] {
  const v = 0.96 + rng() * 0.08;
  return [
    { t: 'tone', wave: 'sine', f0: 230 * v, f1: 180 * v, s: 0.07, g: 0.045 },
    { t: 'tone', wave: 'triangle', f0: 1250 * v, f1: 1240 * v, s: 0.14, g: 0.028 },
    { t: 'tone', wave: 'sine', f0: 1870 * v, f1: 1860 * v, s: 0.1, g: 0.014, delay: 0.01 },
  ];
}

// ---------- the buy reading of a button ----------

export type ClickCue = 'buy' | 'confirm' | 'click';

/** A pressed button: a confirm whose label carries a price ("Buy for 40", "Upgrade for 300") or starts with Buy = 'buy'; other confirms chime. */
export function clickCue(isConfirm: boolean, label: string): ClickCue {
  if (!isConfirm) return 'click';
  const t = label.trim().toLowerCase();
  return /^buy\b/.test(t) || /\bfor \d/.test(t) ? 'buy' : 'confirm';
}

// ---------- EON5 music duck ----------

export type DuckKind = 'perfect' | 'quest' | 'fanfare' | 'legendary';

/** How deep the music dips (factor of its volume) and how long it stays down (ms) under each sting. */
export const DUCK_PLANS: Record<DuckKind, { depth: number; holdMs: number }> = {
  perfect: { depth: 0.7, holdMs: 200 },
  quest: { depth: 0.45, holdMs: 800 },
  fanfare: { depth: 0.35, holdMs: 1000 },
  legendary: { depth: 0.3, holdMs: 1500 },
};
/** The dip takes this long to go down, and this long to come back. */
export const DUCK_ATTACK_MS = 80;
export const DUCK_RELEASE_MS = 700;

/** EON5: the music level under stings. duck(now, kind) starts one; level(now) = the volume factor now (the deepest running duck wins). */
export class Ducker {
  private ducks: { t0: number; depth: number; holdMs: number }[] = [];

  duck(now: number, kind: DuckKind): void {
    this.ducks.push({ t0: now, ...DUCK_PLANS[kind] });
  }

  level(now: number): number {
    let out = 1;
    this.ducks = this.ducks.filter((d) => now - d.t0 < DUCK_ATTACK_MS + d.holdMs + DUCK_RELEASE_MS);
    for (const d of this.ducks) out = Math.min(out, duckLevel(now - d.t0, d.depth, d.holdMs));
    return out;
  }
}

/** One duck's level `t` ms after it started: down linearly over the attack, held, back up linearly over the release. */
export function duckLevel(t: number, depth: number, holdMs: number): number {
  if (t < 0) return 1;
  if (t < DUCK_ATTACK_MS) return 1 - (1 - depth) * (t / DUCK_ATTACK_MS);
  if (t < DUCK_ATTACK_MS + holdMs) return depth;
  const r = (t - DUCK_ATTACK_MS - holdMs) / DUCK_RELEASE_MS;
  return r >= 1 ? 1 : depth + (1 - depth) * r;
}
