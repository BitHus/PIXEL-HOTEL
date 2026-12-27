// PURE (dayCues3d.test.ts): 19 DEC SOUND PASS 2. Small calm cues for things that were silent: the pick fitting at the Forge, an Elder
// rising and falling in the crypt, a weekly weigh-in mark paid, the stream drying on the land, a mine critter find, and a tap at the
// Midwinter stall. Synth parts only (no files), gains 0.01 .. 0.06 like cues3d.ts; audio3d.day() plays them.
import type { CuePart, Rng } from './cues3d.ts';

export type DayCue = 'fit' | 'elderRise' | 'elderFelled' | 'weighIn' | 'recede' | 'critter' | 'stall';

/** One gap (ms) per cue so a burst can not machine-gun (voiceLimiter keys on the name). */
export const DAY_GAP_MS: Record<DayCue, number> = { fit: 600, elderRise: 2000, elderFelled: 1500, weighIn: 1500, recede: 1800, critter: 250, stall: 120 };

/** PICK FITTING: a snug steel "tink" of the part seating, then a short warm ring. */
export function fitSeat(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 190, f1: 120, s: 0.07, g: 0.05 },
    { t: 'tone', wave: 'triangle', f0: 1568, f1: 1568, s: 0.12, g: 0.035, delay: 0.05 },
    { t: 'tone', wave: 'triangle', f0: 2349, f1: 2349, s: 0.22, g: 0.025, delay: 0.1 },
    { t: 'tone', wave: 'sine', f0: 784, f1: 784, s: 0.3, g: 0.02, delay: 0.1 },
  ];
}

/** An ELDER rises: a low swelling drone with a slow fifth, felt more than heard. */
export function elderRise(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 82, f1: 98, s: 0.9, g: 0.05, a: 0.3 },
    { t: 'tone', wave: 'triangle', f0: 123, f1: 147, s: 0.8, g: 0.04, delay: 0.1, a: 0.3 },
    { t: 'hiss', s: 0.6, g: 0.02, filter: 'lowpass', freq: 500, a: 0.25 },
  ];
}

/** An ELDER falls: a low thump, the drone sinking away, and one soft bell of relief. */
export function elderFelled(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 120, f1: 55, s: 0.3, g: 0.06 },
    { t: 'tone', wave: 'sine', f0: 98, f1: 65, s: 0.7, g: 0.03, delay: 0.08 },
    { t: 'tone', wave: 'sine', f0: 880, f1: 880, s: 0.5, g: 0.03, delay: 0.3 },
    { t: 'tone', wave: 'sine', f0: 1319, f1: 1319, s: 0.6, g: 0.022, delay: 0.38 },
  ];
}

/** WEIGH-IN MARK PAID: the higher the mark, the more bell notes (bronze 2, silver 3, gold 4), a small rising run. */
export function weighInMark(mark: 'bronze' | 'silver' | 'gold'): CuePart[] {
  const n = mark === 'gold' ? 4 : mark === 'silver' ? 3 : 2;
  const run = [659, 784, 988, 1319].slice(0, n);
  return run.map((f, i) => ({ t: 'tone' as const, wave: 'sine' as const, f0: f, f1: f, s: i === n - 1 ? 0.5 : 0.15, g: 0.035, delay: i * 0.09 }));
}

/** The STREAM dries: a soft falling trickle, a thin water hiss that thins out. */
export function streamRecede(rng: Rng): CuePart[] {
  const hz = 900 + rng() * 200;
  return [
    { t: 'hiss', s: 0.7, g: 0.02, filter: 'bandpass', freq: 1400, a: 0.12 },
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 0.5, s: 0.09, g: 0.02, delay: 0.1 },
    { t: 'tone', wave: 'sine', f0: hz * 0.8, f1: hz * 0.4, s: 0.08, g: 0.014, delay: 0.32 },
  ];
}

/** A mine CRITTER FIND is picked up: a little dry "tick" of stone and one bright crystal note. */
export function critterFind(rng: Rng): CuePart[] {
  const v = 0.97 + rng() * 0.06;
  return [
    { t: 'tone', wave: 'sine', f0: 260 * v, f1: 170 * v, s: 0.05, g: 0.045 },
    { t: 'tone', wave: 'triangle', f0: 1760 * v, f1: 1760 * v, s: 0.2, g: 0.03, delay: 0.04 },
  ];
}

/** A tap at the MIDWINTER stall: a soft wooden knock and one tiny sleigh-bell jingle. */
export function stallTap(rng: Rng): CuePart[] {
  const v = 0.97 + rng() * 0.06;
  return [
    { t: 'tone', wave: 'sine', f0: 200 * v, f1: 130 * v, s: 0.06, g: 0.04 },
    { t: 'tone', wave: 'triangle', f0: 3136 * v, f1: 3136 * v, s: 0.1, g: 0.015, delay: 0.03 },
    { t: 'tone', wave: 'triangle', f0: 3951 * v, f1: 3951 * v, s: 0.14, g: 0.012, delay: 0.07 },
  ];
}

/** The highest mark newly passed in a weigh-in (FishUpdate['weighIn']), or null when there is none. */
export function topMark(w: { marks: { id: 'bronze' | 'silver' | 'gold' }[] } | undefined): 'bronze' | 'silver' | 'gold' | null {
  const last = w?.marks[w.marks.length - 1];
  return last ? last.id : null;
}

/** The parts of one day cue (mark only used by 'weighIn'). */
export function dayParts(kind: DayCue, rng: Rng, mark: 'bronze' | 'silver' | 'gold' = 'bronze'): CuePart[] {
  switch (kind) {
    case 'fit': return fitSeat();
    case 'elderRise': return elderRise();
    case 'elderFelled': return elderFelled();
    case 'weighIn': return weighInMark(mark);
    case 'recede': return streamRecede(rng);
    case 'critter': return critterFind(rng);
    case 'stall': return stallTap(rng);
  }
}
