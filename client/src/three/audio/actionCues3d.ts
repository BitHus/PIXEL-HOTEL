// R22-AUDIO-1 (vault 'Ontbrekende geluiden'): the ACTIONS that had no sound of their own. Pure tone and noise parts like cues3d.ts
// (actionCues3d.test.ts); audio3d.ts plays them (act(), land(), carnival()). A blow = a sharp start, a body and some weight; all soft.
import type { CuePart, Rng } from './cues3d.ts';
import { footstep, type Surface } from './surfaces3d.ts';

export type ActCue =
  | 'hop' | 'knife' | 'axe' | 'treeFall' | 'anvil' | 'knock' | 'lift'
  | 'eat' | 'plate' | 'bottle' | 'wipe'
  | 'gas' | 'gasBurst' | 'crack' | 'caveIn' | 'roll' | 'mimic' | 'slam' | 'fallen';

/** At least this long between two of the same (ms). */
export const ACT_GAP_MS: Record<ActCue, number> = {
  hop: 160, knife: 90, axe: 90, treeFall: 400, anvil: 90, knock: 500, lift: 900,
  eat: 350, plate: 240, bottle: 300, wipe: 300,
  gas: 500, gasBurst: 200, crack: 250, caveIn: 300, roll: 200, mimic: 400, slam: 200, fallen: 1500,
};

/** The parts of an action; `k` moves the pitch (1 = as it is), rng adds +-5% so a repeat never sounds like a loop. */
export function actCue(kind: ActCue, rng: Rng, k = 1): CuePart[] {
  const v = k * (0.95 + rng() * 0.1);
  switch (kind) {
    case 'hop': // cloth and a push off the ground: a breath, going up
      return [
        { t: 'hiss', s: 0.07, g: 0.075, filter: 'bandpass', freq: 900 * v },
        { t: 'hiss', s: 0.08, g: 0.055, filter: 'bandpass', freq: 1500 * v, at: 0.04 },
      ];
    case 'knife': // a kitchen knife through food onto the board: a short slice and a light tap (`k` up = a neat cut)
      return [
        { t: 'hiss', s: 0.045, g: 0.055, filter: 'highpass', freq: 3200 * v, a: 0.01 },
        { t: 'tone', wave: 'triangle', f0: 620 * v, f1: 430 * v, s: 0.045, g: 0.065, delay: 0.035 },
        { t: 'hiss', s: 0.025, g: 0.045, filter: 'bandpass', freq: 1500 * v, at: 0.035 },
      ];
    case 'eat': // a little crunch, then a low swallow
      return [
        { t: 'hiss', s: 0.045, g: 0.052, filter: 'bandpass', freq: 2100 * v },
        { t: 'hiss', s: 0.06, g: 0.042, filter: 'bandpass', freq: 1250 * v, at: 0.035 },
        { t: 'tone', wave: 'sine', f0: 310 * v, f1: 145 * v, s: 0.105, g: 0.034, delay: 0.16 },
        { t: 'hiss', s: 0.12, g: 0.03, filter: 'bandpass', freq: 500 * v, a: 0.025, at: 0.16 },
      ];
    case 'plate': // pottery lifts off the counter, cutlery taps the rim
      return [
        { t: 'hiss', s: 0.055, g: 0.039, filter: 'bandpass', freq: 920 * v },
        { t: 'tone', wave: 'triangle', f0: 690 * v, f1: 680 * v, s: 0.12, g: 0.032 },
        { t: 'tone', wave: 'sine', f0: 1510 * v, f1: 1505 * v, s: 0.13, g: 0.019, delay: 0.075 },
        { t: 'tone', wave: 'sine', f0: 2320 * v, f1: 2310 * v, s: 0.07, g: 0.009, delay: 0.075 },
      ];
    case 'bottle': // glass, then liquid surges up the neck and settles
      return [
        { t: 'tone', wave: 'sine', f0: 1120 * v, f1: 1110 * v, s: 0.18, g: 0.023 },
        { t: 'hiss', s: 0.19, g: 0.042, filter: 'bandpass', freq: 680 * v, a: 0.045, at: 0.035 },
        { t: 'tone', wave: 'sine', f0: 235 * v, f1: 430 * v, s: 0.085, g: 0.033, delay: 0.07 },
        { t: 'tone', wave: 'sine', f0: 290 * v, f1: 370 * v, s: 0.065, g: 0.021, delay: 0.17 },
      ];
    case 'wipe': // two cloth strokes, lighter on the return
      return [
        { t: 'hiss', s: 0.125, g: 0.054, filter: 'bandpass', freq: 1230 * v, a: 0.035 },
        { t: 'hiss', s: 0.11, g: 0.042, filter: 'bandpass', freq: 900 * v, a: 0.03, at: 0.155 },
      ];
    case 'axe': // the blade bites into wood: a dry tok
      return [
        { t: 'hiss', s: 0.03, g: 0.07, filter: 'bandpass', freq: 2100 * v },
        { t: 'tone', wave: 'triangle', f0: 430 * v, f1: 250 * v, s: 0.07, g: 0.08 },
        { t: 'tone', wave: 'sine', f0: 165 * v, f1: 95 * v, s: 0.1, g: 0.06 },
      ];
    case 'treeFall': // the last blow, the trunk cracks, leaves rush, a thud
      return [
        ...actCue('axe', rng, k),
        { t: 'tone', wave: 'sawtooth', f0: 210 * v, f1: 95 * v, s: 0.26, g: 0.022, delay: 0.1 },
        { t: 'hiss', s: 0.04, g: 0.05, filter: 'bandpass', freq: 1700 * v, at: 0.2 },
        { t: 'hiss', s: 0.2, g: 0.02, filter: 'highpass', freq: 2600, at: 0.3 },
        { t: 'hiss', s: 0.2, g: 0.032, filter: 'highpass', freq: 2100, at: 0.42 },
        { t: 'tone', wave: 'sine', f0: 105, f1: 48, s: 0.28, g: 0.09, delay: 0.6 },
        { t: 'hiss', s: 0.16, g: 0.05, filter: 'lowpass', freq: 520, at: 0.6 },
      ];
    case 'anvil': // one hammer blow on the bar
      return [
        { t: 'hiss', s: 0.02, g: 0.035, filter: 'highpass', freq: 3000 },
        { t: 'tone', wave: 'triangle', f0: 1180 * v, f1: 1165 * v, s: 0.26, g: 0.036 },
        { t: 'tone', wave: 'sine', f0: 2810 * v, f1: 2790 * v, s: 0.14, g: 0.014 },
        { t: 'tone', wave: 'sine', f0: 190, f1: 110, s: 0.07, g: 0.05 },
      ];
    case 'knock': // knuckles on a room door, three times
      return [0, 0.17, 0.34].flatMap((delay, i) => [
        { t: 'tone' as const, wave: 'triangle' as const, f0: 330 * v, f1: 210 * v, s: 0.06, g: i === 1 ? 0.05 : 0.06, delay },
        { t: 'tone' as const, wave: 'sine' as const, f0: 150 * v, f1: 100 * v, s: 0.08, g: 0.05, delay },
      ]);
    case 'lift': // the gate rattles shut, half a second of travel, a small bell
      return [
        ...[0, 0.06, 0.12, 0.18].map((at) => ({ t: 'hiss' as const, s: 0.03, g: 0.03, filter: 'bandpass' as const, freq: 2300 * v, ...(at ? { at } : {}) })),
        { t: 'tone', wave: 'triangle', f0: 82, f1: 110, s: 0.55, g: 0.045, delay: 0.24 },
        { t: 'tone', wave: 'sine', f0: 1047, f1: 1047, s: 0.6, g: 0.022, delay: 0.82 },
      ];
    case 'gas': // the warning: a hiss that swells for a second (GAS_TELL_MS 1200), before it bursts
      return [0, 0.17, 0.34, 0.51, 0.68, 0.85].map((at, i) => ({ t: 'hiss' as const, s: 0.2, g: 0.02 + i * 0.01, filter: 'bandpass' as const, freq: 3600 + i * 260, a: 0.06, ...(at ? { at } : {}) }));
    case 'gasBurst': // a soft, round puff
      return [
        { t: 'tone', wave: 'sine', f0: 150, f1: 55, s: 0.2, g: 0.08 },
        { t: 'hiss', s: 0.18, g: 0.05, filter: 'bandpass', freq: 1200 },
      ];
    case 'crack': // stone gives: two dry ticks
      return [
        { t: 'hiss', s: 0.03, g: 0.06, filter: 'bandpass', freq: 2500 * v },
        { t: 'tone', wave: 'triangle', f0: 760 * v, f1: 420 * v, s: 0.04, g: 0.045 },
        { t: 'hiss', s: 0.04, g: 0.07, filter: 'bandpass', freq: 1900 * v, at: 0.13 },
        { t: 'tone', wave: 'triangle', f0: 610 * v, f1: 330 * v, s: 0.05, g: 0.05, delay: 0.13 },
      ];
    case 'caveIn': // rock comes down: a low boom, the crash a phone can let you hear (300 to 800 Hz), then grit
      return [
        { t: 'tone', wave: 'sine', f0: 95, f1: 42, s: 0.4, g: 0.095 },
        { t: 'hiss', s: 0.45, g: 0.1, filter: 'bandpass', freq: 620 },
        { t: 'hiss', s: 0.3, g: 0.1, filter: 'bandpass', freq: 950 },
        { t: 'tone', wave: 'square', f0: 310, f1: 120, s: 0.3, g: 0.075 },
        ...[0.16, 0.27, 0.36, 0.5].map((at, i) => ({ t: 'hiss' as const, s: 0.07, g: 0.06 - i * 0.01, filter: 'bandpass' as const, freq: 1500 + rng() * 900, at })),
      ];
    case 'roll': // a dodge: cloth over the floor, lower than a sword
      return [
        { t: 'hiss', s: 0.12, g: 0.1, filter: 'bandpass', freq: 750 * v },
        { t: 'hiss', s: 0.1, g: 0.08, filter: 'lowpass', freq: 480 * v, at: 0.1 },
      ];
    case 'mimic': // the lid snaps: two wooden claps and a low growl
      return [
        { t: 'tone', wave: 'triangle', f0: 380 * v, f1: 190 * v, s: 0.07, g: 0.08 },
        { t: 'hiss', s: 0.04, g: 0.06, filter: 'bandpass', freq: 1500 },
        { t: 'tone', wave: 'triangle', f0: 320 * v, f1: 160 * v, s: 0.08, g: 0.07, delay: 0.14 },
        { t: 'tone', wave: 'sawtooth', f0: 95, f1: 140, s: 0.32, g: 0.03, delay: 0.16 },
      ];
    case 'slam': // the boss comes down: deeper than the finisher, with a crack over it that a phone does not lose
      return [
        { t: 'tone', wave: 'sine', f0: 92 * v, f1: 40 * v, s: 0.36, g: 0.1 },
        { t: 'hiss', s: 0.26, g: 0.1, filter: 'bandpass', freq: 700 * v },
        { t: 'hiss', s: 0.12, g: 0.1, filter: 'bandpass', freq: 1300 * v },
        { t: 'tone', wave: 'square', f0: 420 * v, f1: 130 * v, s: 0.26, g: 0.085 },
        { t: 'hiss', s: 0.09, g: 0.03, filter: 'bandpass', freq: 1400, at: 0.12 },
      ];
    case 'fallen': // knocked out: three soft notes going down
      return [
        { t: 'tone', wave: 'triangle', f0: 392, f1: 388, s: 0.3, g: 0.05 },
        { t: 'tone', wave: 'triangle', f0: 311, f1: 308, s: 0.34, g: 0.05, delay: 0.2 },
        { t: 'tone', wave: 'triangle', f0: 233, f1: 196, s: 0.7, g: 0.055, delay: 0.42 },
      ];
  }
}

/** Both feet land: the step of that ground, lower and a little firmer, with a soft body under it. */
export function landing(surface: Surface, rng: Rng): CuePart[] {
  const feet = footstep(surface, false, rng).map((p) => (p.t === 'hiss' ? { ...p, freq: p.freq * 0.75, s: p.s * 1.3, g: p.g * 1.25 } : { ...p, f0: p.f0 * 0.8, f1: p.f1 * 0.8, g: p.g * 1.25 }));
  return [...feet, { t: 'tone', wave: 'sine', f0: 120, f1: 68, s: 0.09, g: 0.045 }];
}

// ---------- the carnival's barrel organ (its own tune, a waltz) ----------

/** One bar of the waltz, ms. */
export const ORGAN_BAR_MS = 1320;
/** After the tune the organ rests this many bars (somebody turns the roll round). */
export const ORGAN_REST_BARS = 8;
/** Chord roots per bar, semitones from C4, and minor or not. */
const ORGAN_CHORDS: readonly (readonly [number, boolean])[] = [
  [0, false], [0, false], [5, false], [0, false], [9, true], [2, true], [7, false], [7, false],
  [0, false], [4, true], [5, false], [5, false], [2, true], [7, false], [0, false], [0, false],
];
/** The melody per bar: [semitones from C5, start beat, beats]. */
const ORGAN_TUNE: readonly (readonly (readonly [number, number, number])[])[] = [
  [[4, 0, 1], [7, 1, 1], [4, 2, 1]], [[0, 0, 2], [2, 2, 1]], [[5, 0, 1], [9, 1, 1], [5, 2, 1]], [[4, 0, 3]],
  [[0, 0, 1], [4, 1, 1], [9, 2, 1]], [[5, 0, 2], [2, 2, 1]], [[-1, 0, 1], [2, 1, 1], [5, 2, 1]], [[7, 0, 3]],
  [[7, 0, 1], [4, 1, 1], [0, 2, 1]], [[4, 0, 2], [-1, 2, 1]], [[0, 0, 1], [5, 1, 1], [9, 2, 1]], [[12, 0, 2], [9, 2, 1]],
  [[5, 0, 1], [4, 1, 1], [2, 2, 1]], [[-1, 0, 1], [7, 1, 1], [2, 2, 1]], [[0, 0, 1], [-1, 1, 1], [2, 2, 1]], [[0, 0, 3]],
];
export const ORGAN_BARS = ORGAN_TUNE.length;

const semis = (hz: number, n: number): number => hz * 2 ** (n / 12);

/** Bar `n` of the organ, counting on for ever (tune, rest, tune ...): bass on one, the chord on two and three, the pipes on top. */
export function organBar(n: number): CuePart[] {
  const i = n % (ORGAN_BARS + ORGAN_REST_BARS);
  const chord = ORGAN_CHORDS[i];
  const tune = ORGAN_TUNE[i];
  if (!chord || !tune) return [];
  const beat = ORGAN_BAR_MS / 3000;
  const [root, minor] = chord;
  const parts: CuePart[] = [{ t: 'tone', wave: 'triangle', f0: semis(130.81, root), f1: semis(130.81, root), s: beat * 1.1, g: 0.026 }];
  for (const b of [1, 2]) for (const third of [minor ? 3 : 4, 7]) {
    const hz = semis(261.63, root + third);
    parts.push({ t: 'tone', wave: 'triangle', f0: hz, f1: hz, s: beat * 0.6, g: 0.011, delay: b * beat });
  }
  for (const [note, at, len] of tune) {
    const hz = semis(523.25, note);
    parts.push({ t: 'tone', wave: 'triangle', f0: hz, f1: hz, s: beat * len * 1.15, g: 0.03, delay: at * beat });
    parts.push({ t: 'tone', wave: 'sine', f0: hz * 2.006, f1: hz * 2.006, s: beat * len, g: 0.009, delay: at * beat }); // the second, slightly off pipe
  }
  return parts;
}

/** How loud the organ is this many cells from the carousel: full close by, never quite gone inside the fence. */
export function organLevel(dist: number): number {
  return Math.max(0.3, Math.min(1, 1 - (dist - 5) / 15));
}
