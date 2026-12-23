// PURE (barCues3d.test.ts): THE BAR AND THE CELLAR you hear (24 Dec, build list 61 + 65). Short, tight cues with a little variation: the tap opens
// and shuts exactly with the finger, a nearly empty keg sputters, and a cask tells its age: a ripening one plops now and then, a knock sounds
// hollow (empty), bright (young) or deep (old). Synth parts only (cues3d.ts), rng passed in, no Web Audio here.
import type { CaskTier } from '@pixel-hotel/shared';
import type { CuePart, Rng } from './cues3d.ts';

/** The handle goes over: a small wooden clack and the first rush. No tail: the glugs carry the pour, so it is over when the finger is. */
export function tapOpen(rng: Rng): CuePart[] {
  const v = 0.95 + rng() * 0.1;
  return [
    { t: 'tone', wave: 'triangle', f0: 340 * v, f1: 230 * v, s: 0.045, g: 0.05 },
    { t: 'hiss', s: 0.12, g: 0.035, filter: 'bandpass', freq: 1500 },
  ];
}

/** The finger lets go: the handle knocks home, the mug lands dull on the bar, one drop follows (`drop` false = nothing was poured). */
export function tapShut(rng: Rng, drop = true): CuePart[] {
  const v = 0.94 + rng() * 0.12;
  const out: CuePart[] = [{ t: 'tone', wave: 'triangle', f0: 250 * v, f1: 140 * v, s: 0.05, g: 0.07 }];
  if (!drop) return out;
  const hz = 1150 + rng() * 350;
  out.push(
    { t: 'tone', wave: 'sine', f0: 150 * v, f1: 85 * v, s: 0.09, g: 0.09, delay: 0.1 },
    { t: 'hiss', s: 0.05, g: 0.03, filter: 'lowpass', freq: 500, at: 0.1 },
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 0.55, s: 0.06, g: 0.03, delay: 0.24 },
  );
  return out;
}

/** The last mugs: air in the pipe. A spit of foam with a loose low flutter, never twice the same. */
export function tapSputter(rng: Rng): CuePart[] {
  const hz = 95 + rng() * 60;
  return [
    { t: 'hiss', s: 0.05 + rng() * 0.05, g: 0.05, filter: 'bandpass', freq: 700 + rng() * 900 },
    { t: 'tone', wave: 'sawtooth', f0: hz * 1.3, f1: hz, s: 0.06, g: 0.022 },
    { t: 'hiss', s: 0.04, g: 0.035, filter: 'bandpass', freq: 1500 + rng() * 700, at: 0.07 + rng() * 0.03 },
  ];
}

const DEPTH: Record<CaskTier, number> = { fresh: 1, aged: 0.8, vintage: 0.64, reserve: 0.5 };

/** A ripening cask lets go of one bubble past its bung: the older, the lower and rounder. Quiet: it is a room sound. */
export function caskPlop(tier: CaskTier, rng: Rng): CuePart[] {
  const hz = 330 * DEPTH[tier] * (0.94 + rng() * 0.12);
  return [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 1.75, s: 0.07, g: 0.05 },
    { t: 'tone', wave: 'sine', f0: hz * 2.1, f1: hz * 2.6, s: 0.04, g: 0.016, delay: 0.06 },
  ];
}

/** Two knuckles on the head: an empty cask rings hollow, a full one is short, and deeper with age. */
export function caskKnock(tier: CaskTier | null, rng: Rng): CuePart[] {
  const v = 0.97 + rng() * 0.06;
  const hz = (tier === null ? 210 : 175 * DEPTH[tier]) * v;
  const s = tier === null ? 0.2 : 0.07;
  return [0, 0.15].flatMap((delay): CuePart[] => [
    { t: 'tone', wave: 'sine', f0: hz * 1.15, f1: hz, s, g: tier === null ? 0.075 : 0.1, delay },
    { t: 'tone', wave: 'triangle', f0: hz * 2.7, f1: hz * 2.4, s: 0.03, g: 0.03, delay },
  ]);
}

/** The bung comes out: a round pop, then the mugs fill. */
export function bungPop(rng: Rng): CuePart[] {
  const v = 0.96 + rng() * 0.08;
  return [
    { t: 'tone', wave: 'sine', f0: 240 * v, f1: 620 * v, s: 0.06, g: 0.13 },
    { t: 'hiss', s: 0.16, g: 0.03, filter: 'bandpass', freq: 1700, at: 0.05 },
    ...[0.16, 0.25, 0.34].map((delay, i): CuePart => ({ t: 'tone', wave: 'sine', f0: 260 + i * 70, f1: 340 + i * 90, s: 0.08, g: 0.045, delay })),
  ];
}

/** Mugs go into the cask: a run of glugs that climbs as it fills, and the bung is tapped home. */
export function caskFill(rng: Rng): CuePart[] {
  const v = 0.96 + rng() * 0.08;
  return [
    ...[0, 0.1, 0.2, 0.3].map((delay, i): CuePart => ({ t: 'tone', wave: 'sine', f0: (150 + i * 45) * v, f1: (205 + i * 55) * v, s: 0.09, g: 0.06, delay })),
    { t: 'tone', wave: 'triangle', f0: 300, f1: 170, s: 0.05, g: 0.08, delay: 0.46 },
    { t: 'tone', wave: 'triangle', f0: 330, f1: 185, s: 0.05, g: 0.06, delay: 0.58 },
  ];
}
