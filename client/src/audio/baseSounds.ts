// PURE (loudness.test.ts): the first set of game sounds as parts (audio/sound.ts plays them). They used to be calls inside Sound.play, with
// gains two to four times those of the later cues (three/audio/*Cues3d.ts); as data the same meter weighs both sets.
import type { Rank } from '@pixel-hotel/shared';
import type { SoundName, SoundPart } from './sound.ts';

type Tone = Extract<SoundPart, { t: 'tone' }>;

/** The ping of a find, by rank: the rarer, the higher (G5, B5, E6, G6). */
const FOUND_HZ: Record<Rank, number> = { common: 784, rare: 988, ultra_rare: 1319, legendary: 1568 };

const tone = (wave: OscillatorType, f0: number, f1: number, s: number, g: number, delay = 0, a?: number): Tone => ({ t: 'tone', wave, f0, f1, s, g, delay, ...(a === undefined ? {} : { a }) });
const hiss = (s: number, g: number, filter: BiquadFilterType, freq: number, a?: number): SoundPart => ({ t: 'hiss', s, g, filter, freq, ...(a === undefined ? {} : { a }) });
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The parts of a sound. `rank` only matters for 'found'; `pitch` 0..1 for hit, hurt, pop, pourTick and reelTick; `flip` = the other foot. */
export function baseParts(name: SoundName, rank: Rank = 'common', pitch = 0, flip = false): SoundPart[] {
  switch (name) {
    case 'step':
      return [hiss(0.05, 0.1, 'lowpass', flip ? 420 : 520)];
    case 'coin':
      return [tone('triangle', 1320, 1320, 0.07, 0.05), tone('triangle', 1760, 1760, 0.12, 0.05, 0.07)];
    case 'bell': // a soft two-note door chime: low, quiet, with a slow start
      return [tone('sine', 659, 659, 0.9, 0.03, 0, 0.06), tone('sine', 880, 880, 1.1, 0.023, 0.16, 0.06)];
    case 'pop':
      return [tone('sine', 280, 620, 0.1, 0.09)];
    case 'click':
      return [tone('triangle', 880, 620, 0.035, 0.055)];
    case 'hit': // J4: `pitch` = how far the block is dug: the tick rises per hit
      return [hiss(0.06, 0.1, 'bandpass', 1800), tone('square', 170 * (1 + 0.6 * pitch), 90 * (1 + 0.6 * pitch), 0.07, 0.08)];
    case 'clink': // a mug set down: two quick glassy notes
      return [tone('triangle', 2093, 2093, 0.09, 0.045), tone('triangle', 2637, 2637, 0.14, 0.032, 0.05)];
    case 'pour': // beer from a tap: a soft rushing hiss, a low gurgle under it
      return [hiss(0.7, 0.07, 'bandpass', 1400, 0.08), tone('sine', 220, 150, 0.7, 0.04)];
    case 'pourTick': { // G2: one glug while the tap is held; `pitch` is the fill, so the sound rises as the mug fills
      const hz = 180 + 520 * clamp01(pitch);
      return [tone('sine', hz, hz * 1.15, 0.09, 0.05), hiss(0.08, 0.03, 'bandpass', 1400)];
    }
    case 'murmur': // soft talk in the room: a slow swell of low, muffled noise
      return [hiss(1.4, 0.05, 'lowpass', 380, 0.4)];
    case 'hurt': { // `pitch` above 0 = the 3D game: softer, and 0.9 to 1.1 of the pitch so a row of blows varies
      const k = pitch > 0 ? 0.9 + 0.2 * pitch : 1;
      return [tone('sawtooth', 300 * k, 110 * k, 0.2, pitch > 0 ? 0.065 : 0.12), hiss(0.1, pitch > 0 ? 0.08 : 0.12, 'lowpass', 900)];
    }
    case 'kill': // a dull burst: a low thump that drops, a soft rush of noise
      return [tone('square', 220, 60, 0.14, 0.09), hiss(0.1, 0.1, 'lowpass', 700)];
    case 'chestOpen': // a creaking lid, then a small sparkle
      return [tone('sawtooth', 120, 230, 0.22, 0.045), tone('triangle', 1047, 1568, 0.2, 0.07, 0.2)];
    case 'windup': // a rising warning growl
      return [tone('sawtooth', 170, 340, 0.28, 0.045)];
    case 'levelUp': // a bright four-note run
      return [523, 659, 784, 1047].map((f, i) => tone('triangle', f, f, 0.22, 0.065, i * 0.09));
    case 'stairs': // steps going down: a falling note and a soft scuff
      return [tone('sine', 330, 165, 0.35, 0.08), hiss(0.12, 0.06, 'lowpass', 500)];
    case 'cast': // a rod swish: a quick falling hiss
      return [hiss(0.18, 0.08, 'bandpass', 2400, 0.05), tone('sine', 520, 260, 0.12, 0.04)];
    case 'splash':
      return [hiss(0.22, 0.1, 'bandpass', 1100), tone('sine', 420, 180, 0.12, 0.05)];
    case 'scoop': // R9 bucket scoop: a soft dip, a short wet hiss and one small drip as it lifts out
      return [tone('sine', 300, 560, 0.1, 0.06), hiss(0.16, 0.035, 'lowpass', 1300), tone('sine', 760, 430, 0.09, 0.03, 0.12)];
    case 'pourWater': // R9 bucket pour: a gentle stream with a few low gurgles, ending in one small splash
      return [hiss(0.45, 0.045, 'bandpass', 1900, 0.08), ...[0, 0.09, 0.18, 0.27].map((d, i) => tone('sine', 250 + i * 30, 330 + i * 20, 0.1, 0.028, d)), tone('sine', 520, 220, 0.14, 0.04, 0.36)];
    case 'reelTick': {
      const hz = 440 + 760 * clamp01(pitch);
      return [tone('triangle', hz, hz, 0.05, 0.07)];
    }
    case 'rustle':
      return [hiss(0.16, 0.05, 'highpass', 3000, 0.02)];
    case 'door': // a wooden door: a low creak that slides, then a soft thud
      return [tone('sawtooth', 140, 190, 0.18, 0.03), tone('sine', 90, 55, 0.14, 0.09, 0.16), hiss(0.08, 0.05, 'lowpass', 500)];
    case 'arrive': // a guest comes in: the latch, then the soft door chime
      return [hiss(0.05, 0.03, 'bandpass', 1500), tone('sine', 659, 659, 0.8, 0.022, 0.08, 0.05), tone('sine', 988, 988, 0.9, 0.016, 0.22, 0.05)];
    case 'ready': // a batch or brew is ready: a warm "ding-ding"
      return [tone('triangle', 784, 784, 0.25, 0.045), tone('triangle', 1175, 1175, 0.4, 0.045, 0.14)];
    case 'collect': // taking something from a stove or barrel: a rising pop and a clink
      return [tone('sine', 330, 700, 0.09, 0.08), tone('triangle', 1568, 1568, 0.12, 0.032, 0.07)];
    case 'uiOpen':
      return [tone('triangle', 520, 780, 0.07, 0.07)];
    case 'uiClose':
      return [tone('triangle', 700, 440, 0.07, 0.06)];
    case 'serve': // a mug handed over: a soft thunk and a bright clink
      return [tone('sine', 200, 120, 0.08, 0.1), tone('triangle', 2093, 2093, 0.1, 0.05, 0.05)];
    case 'bite': // a fish on the line: two quick high blips
      return [tone('square', 1175, 1175, 0.06, 0.05), tone('square', 1568, 1568, 0.09, 0.05, 0.08)];
    case 'confirm':
      return [tone('triangle', 660, 660, 0.07, 0.045), tone('triangle', 990, 990, 0.12, 0.045, 0.07)];
    case 'error':
      return [tone('square', 220, 160, 0.14, 0.05)];
    case 'found': {
      const hz = FOUND_HZ[rank];
      const parts = [tone('triangle', hz, hz, 0.16, 0.08)];
      if (rank === 'ultra_rare' || rank === 'legendary') parts.push(tone('triangle', hz * 1.5, hz * 1.5, 0.22, 0.06, 0.08));
      return parts;
    }
  }
}
