// PURE (townMix.test.ts): SQ8 TOWN SOUND, the one-shot voices of the castle square, built as tone and noise parts (cues3d.ts CuePart).
// All synthesised, small gains; rng (0..1) comes in. Birds, crickets, chatter and the mill creak are the cues3d.ts ones.
import type { CuePart, Rng } from './cues3d.ts';

/** One drop falling back into the fountain basin: a tiny upward "plip". */
export function waterDrop(rng: Rng): CuePart[] {
  const hz = 900 + rng() * 800;
  return [{ t: 'tone', wave: 'sine', f0: hz, f1: hz * 1.6, s: 0.05, g: 0.018 }];
}

/** The canal laps against the quay: a soft low slap and a hollow bloop. */
export function canalPlop(rng: Rng): CuePart[] {
  const hz = 240 + rng() * 90;
  return [
    { t: 'hiss', s: 0.16, g: 0.03, filter: 'lowpass', freq: 600 + rng() * 300 },
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 1.5, s: 0.1, g: 0.022, delay: 0.07 },
  ];
}

/** BIG-BEACH-1: one wave washing up the sand (`near` 0..1 by distance to the water): a low swell, then the brighter fizz of the
 *  wash running out (both noise, fading; a hiss part starts loud and dies away, so two of them make the rise and the hush). */
export function surfWash(near: number, rng: Rng): CuePart[] {
  const g = Math.max(0, Math.min(1, near)) ** 1.5;
  return [
    { t: 'hiss', s: 1.4 + rng() * 0.5, g: 0.035 * g, filter: 'lowpass', freq: 380 + rng() * 120 },
    { t: 'hiss', s: 1.9 + rng() * 0.6, g: 0.022 * g, filter: 'bandpass', freq: 1500 + rng() * 500, at: 0.45 },
  ];
}

/** The smith at the anvil: two or three bright taps, the last one a lighter bounce. */
export function anvilTaps(rng: Rng): CuePart[] {
  const n = rng() < 0.5 ? 2 : 3;
  const v = 0.97 + rng() * 0.06;
  const parts: CuePart[] = [];
  for (let i = 0; i < n; i++) {
    const delay = i * 0.27;
    const g = i === n - 1 ? 0.014 : 0.024;
    parts.push(
      { t: 'tone', wave: 'triangle', f0: 1244 * v, f1: 1230 * v, s: 0.22, g, delay },
      { t: 'tone', wave: 'sine', f0: 2960 * v, f1: 2940 * v, s: 0.12, g: g * 0.5, delay },
    );
  }
  return parts;
}

/** Behind the tavern door: a muffled burst of voices, now and then a far mug. */
export function tavernSpill(rng: Rng): CuePart[] {
  const parts: CuePart[] = [{ t: 'hiss', s: 0.3, g: 0.03, filter: 'lowpass', freq: 420 }];
  const hz = 150 + rng() * 90;
  for (let i = 0; i < 3; i++) parts.push({ t: 'tone', wave: 'triangle', f0: hz * (1 + 0.12 * i), f1: hz * (0.9 + 0.12 * i), s: 0.11, g: 0.016, delay: i * 0.13 });
  if (rng() < 0.4) parts.push({ t: 'tone', wave: 'sine', f0: 1900, f1: 1900, s: 0.09, g: 0.008, delay: 0.4 });
  return parts;
}

/** One stroke of the town hall bell: a deep strike with its minor-third and fifth partials, ringing out. */
export function townBell(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 330, f1: 328, s: 1.8, g: 0.045 },
    { t: 'tone', wave: 'sine', f0: 392, f1: 390, s: 1.2, g: 0.018 },
    { t: 'tone', wave: 'sine', f0: 495, f1: 493, s: 0.9, g: 0.016 },
    { t: 'tone', wave: 'triangle', f0: 660, f1: 657, s: 0.5, g: 0.012 },
  ];
}
