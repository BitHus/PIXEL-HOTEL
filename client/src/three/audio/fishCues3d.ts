// PURE (fishCues3d.test.ts): FISHING FEEL 17 DEC sound cues, built as tone and noise parts (cues3d.ts CuePart) that audio3d.fishCue plays.
// All synthesised. Random variation comes in as rng, so every cue is testable. Gains stay small (the master volume does the rest).
import type { Rank } from '@pixel-hotel/shared';
import type { RodTier } from '../fx/toolTiers3d.ts';
import type { CuePart, Rng } from './cues3d.ts';

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** A nibble: one tiny soft tick on the float (R21-FISH-2: quieter and shorter than the bite, never two notes). */
export function nibblePlip(rng: Rng): CuePart[] {
  const hz = 620 + rng() * 80;
  return [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 0.7, s: 0.05, g: 0.035 },
    { t: 'hiss', s: 0.03, g: 0.01, filter: 'bandpass', freq: 2400 },
  ];
}

/** R21-FISH-2: the bite: a deep gulp as the bobber is pulled under (audio3d plays the two rising 'bite' blips on top of it). */
export function bitePlunge(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 290, f1: 85, s: 0.2, g: 0.12 },
    { t: 'hiss', s: 0.16, g: 0.06, filter: 'lowpass', freq: 1100 },
  ];
}

/** The strike: a rod whoosh up and the line snapping tight with a rising zing. */
export function strikeZing(): CuePart[] {
  return [
    { t: 'hiss', s: 0.12, g: 0.05, filter: 'bandpass', freq: 1500 },
    { t: 'tone', wave: 'sawtooth', f0: 420, f1: 1250, s: 0.14, g: 0.03, delay: 0.03 },
    { t: 'tone', wave: 'sine', f0: 140, f1: 90, s: 0.1, g: 0.06 },
  ];
}

/** A tug in the fight: the line sings as it runs out; higher and brighter with the tension (0..1). */
export function lineZing(tension: number, rng: Rng): CuePart[] {
  const k = clamp01(tension);
  const hz = (520 + 700 * k) * (0.97 + rng() * 0.06);
  return [
    { t: 'tone', wave: 'sawtooth', f0: hz, f1: hz * 1.25, s: 0.16, g: 0.018 + 0.017 * k },
    { t: 'hiss', s: 0.1, g: 0.02, filter: 'highpass', freq: 3200 },
  ];
}

/** The rod creaks under a heavy strain (only played from a high tension). */
export function rodCreak(rng: Rng): CuePart[] {
  const hz = 95 + rng() * 25;
  return [
    { t: 'tone', wave: 'square', f0: hz, f1: hz * 0.8, s: 0.12, g: 0.02 },
    { t: 'tone', wave: 'square', f0: hz * 1.3, f1: hz * 1.05, s: 0.08, g: 0.014, delay: 0.09 },
  ];
}

/** The fish breaks the surface (a fight leap or the catch): a splash; `big` 0..1 makes it fuller. */
export function fishSplash(big: number, rng: Rng): CuePart[] {
  const b = clamp01(big);
  return [
    { t: 'hiss', s: 0.18 + 0.14 * b, g: 0.05 + 0.03 * b, filter: 'lowpass', freq: 1800 + rng() * 400 },
    { t: 'tone', wave: 'sine', f0: 320 - 80 * b, f1: 110, s: 0.12, g: 0.05 },
  ];
}

/** The catch lands: a splash out of the water and a rising flourish, one note more per rank (rarer = more and higher). */
export function landedFlourish(rank: Rank): CuePart[] {
  const n = { common: 2, rare: 3, ultra_rare: 4, legendary: 5 }[rank];
  const base = { common: 784, rare: 880, ultra_rare: 988, legendary: 1047 }[rank];
  const steps = [1, 1.26, 1.5, 2, 2.52];
  const parts: CuePart[] = [{ t: 'hiss', s: 0.22, g: 0.05, filter: 'lowpass', freq: 1600 }];
  for (let i = 0; i < n; i++) parts.push({ t: 'tone', wave: 'triangle', f0: base * steps[i]!, f1: base * steps[i]!, s: 0.16 + (i === n - 1 ? 0.2 : 0), g: 0.05, delay: 0.12 + i * 0.075 });
  return parts;
}

/** FISHING LADDER: one tick of the reel's ratchet: the basic one a dull wooden tock, copper a warm click, mithril a fine bright tick. */
export function rodClick(tier: RodTier, rng: Rng): CuePart[] {
  const v = 0.96 + rng() * 0.08;
  if (tier === 'starter') return [{ t: 'tone', wave: 'triangle', f0: 230 * v, f1: 150 * v, s: 0.035, g: 0.022 }];
  if (tier === 'copper') return [
    { t: 'tone', wave: 'triangle', f0: 760 * v, f1: 620 * v, s: 0.028, g: 0.016 },
    { t: 'hiss', s: 0.012, g: 0.012, filter: 'bandpass', freq: 2600 },
  ];
  if (tier === 'merrow') return [{ t: 'tone', wave: 'sine', f0: 1250 * v, f1: 1650 * v, s: 0.04, g: 0.012 }]; // a wet little plip
  if (tier === 'star') return [{ t: 'tone', wave: 'sine', f0: 2637 * v, f1: 2637 * v, s: 0.07, g: 0.008 }, { t: 'tone', wave: 'sine', f0: 3951 * v, f1: 3951 * v, s: 0.05, g: 0.004 }]; // glass
  return [{ t: 'tone', wave: 'sine', f0: 2350 * v, f1: 2250 * v, s: 0.04, g: 0.01 }, { t: 'hiss', s: 0.008, g: 0.008, filter: 'highpass', freq: 5200 }];
}
