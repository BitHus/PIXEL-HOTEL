// D9 FURNITURE THAT DOES THINGS + IDEAS D5 A SHORT NIGHT: the pure curves behind room/interactive3d.ts (time passed in, tested).
// Look only: nothing here gives, takes or saves anything.

/** The acts that open, hold and close by themselves. */
export type PokeAct = 'door' | 'book' | 'lid' | 'chest' | 'chomp';

export const POKE_OPEN_S = 0.3;
export const POKE_CLOSE_S = 0.35;
/** The mimic snaps its lid shut. */
export const CHOMP_CLOSE_S = 0.09;
/** How long each act stays open (s); the music box's lid holds for its tune instead. */
export const POKE_HOLD_S: Record<PokeAct, number> = { door: 1.8, book: 1.2, lid: 1.6, chest: 1.6, chomp: 0.45 };

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** How open an act is at `ageS` (0 shut .. 1 open), or null once it is over. `still` (reduced motion) = open at once, shut at once. */
export function pokeOpen(act: PokeAct, ageS: number, holdS: number, still: boolean): number | null {
  const close = act === 'chomp' ? CHOMP_CLOSE_S : POKE_CLOSE_S;
  const total = POKE_OPEN_S + holdS + close;
  if (ageS < 0) return 0;
  if (ageS >= total) return null;
  if (still) return 1;
  if (ageS < POKE_OPEN_S) return ease(ageS / POKE_OPEN_S);
  if (ageS < POKE_OPEN_S + holdS) return 1;
  return ease(1 - (ageS - POKE_OPEN_S - holdS) / close);
}

/** MI-9 a plush slime's squish: how long it lasts (s). */
export const SQUISH_S = 0.7;
/** MI-9 Rattles' shake: how long it lasts (s). */
export const RATTLE_S = 0.8;

/**
 * MI-9 the squish of a tapped plush slime at `ageS`: { y, xz } scale factors (squashed flat and wide, then a springy overshoot that settles),
 * or null once it is over. The volume look stays: xz = 1 / sqrt(y). `still` (reduced motion) = no squish at all (null).
 */
export function squishScale(ageS: number, still: boolean): { y: number; xz: number } | null {
  if (still || ageS < 0 || ageS >= SQUISH_S) return null;
  const t = ageS / SQUISH_S;
  // Down to 0.62 in the first 15%, then a damped spring back through 1.
  const y = t < 0.15 ? 1 - 0.38 * ease(t / 0.15) : 1 - 0.38 * Math.cos(((t - 0.15) / 0.85) * Math.PI * 2.5) * (1 - (t - 0.15) / 0.85) ** 2;
  return { y, xz: 1 / Math.sqrt(Math.max(0.3, y)) };
}

/** MI-9 Rattles' shake at `ageS`: a roll angle (rad) that shakes fast and dies away, or null once it is over. `still` = null. */
export function rattleAngle(ageS: number, still: boolean): number | null {
  if (still || ageS < 0 || ageS >= RATTLE_S) return null;
  const t = ageS / RATTLE_S;
  return Math.sin(t * Math.PI * 2 * 7) * 0.22 * (1 - t);
}

/** A drawn curtain slides over this many seconds. */
export const CURTAIN_S = 0.45;

/** One frame of a curtain sliding toward `target` (0 open, 1 drawn). */
export function curtainStep(k: number, target: 0 | 1, dt: number, still: boolean): number {
  if (still) return target;
  const step = dt / CURTAIN_S;
  return target > k ? Math.min(target, k + step) : Math.max(target, k - step);
}

/** A clock strikes 1 to 12 for a local hour 0..23 (midnight and noon = 12). */
export function chimeCount(hour24: number): number {
  const h = ((Math.floor(hour24) % 24) + 24) % 24;
  return ((h + 11) % 12) + 1;
}

/** The four-note call before the strikes, then one low strike per hour ([Hz, ms] for audio3d.tune). */
export const CHIME_INTRO: readonly (readonly [number, number])[] = [[659, 280], [523, 280], [587, 280], [392, 560]];
export const CHIME_STRIKE: readonly [number, number] = [262, 640];

export function chimeNotes(hour24: number): (readonly [number, number])[] {
  return [...CHIME_INTRO, ...Array.from({ length: chimeCount(hour24) }, () => CHIME_STRIKE)];
}

/** When each strike starts (s after the tap), for the ring pulse on the clock face. */
export function chimeTimes(hour24: number): number[] {
  const intro = CHIME_INTRO.reduce((s, n) => s + n[1], 0) / 1000;
  return Array.from({ length: chimeCount(hour24) }, (_, i) => intro + (i * CHIME_STRIKE[1]) / 1000);
}

/** D5 A SHORT NIGHT: lie in a bed and the screen dims to night, holds, then wakes in a warm morning light. No time skip. */
export const NIGHT_IN_MS = 900;
export const NIGHT_HOLD_MS = 2600;
export const NIGHT_OUT_MS = 1500;
export const NIGHT_DIM = 0.62;
export const NIGHT_TOTAL_MS = NIGHT_IN_MS + NIGHT_HOLD_MS + NIGHT_OUT_MS;

/** The tint at `ageMs`: dim 0..NIGHT_DIM and warm 0..1 (night blue -> morning amber while it lifts), or null when it is over. */
export function nightLook(ageMs: number, reduced: boolean): { dim: number; warm: number } | null {
  if (ageMs < 0 || ageMs >= NIGHT_TOTAL_MS) return null;
  if (reduced) return ageMs < NIGHT_IN_MS + NIGHT_HOLD_MS ? { dim: NIGHT_DIM * 0.8, warm: 0 } : null;
  if (ageMs < NIGHT_IN_MS) return { dim: NIGHT_DIM * ease(ageMs / NIGHT_IN_MS), warm: 0 };
  if (ageMs < NIGHT_IN_MS + NIGHT_HOLD_MS) return { dim: NIGHT_DIM, warm: 0 };
  const f = (ageMs - NIGHT_IN_MS - NIGHT_HOLD_MS) / NIGHT_OUT_MS;
  return { dim: NIGHT_DIM * (1 - ease(f)), warm: Math.min(1, f * 2.2) };
}

/** Getting up early: the night jumps to its wake-up (never back in time). */
export function nightWake(ageMs: number): number {
  return Math.max(ageMs, NIGHT_IN_MS + NIGHT_HOLD_MS);
}
