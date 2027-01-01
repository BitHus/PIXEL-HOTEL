// D18 FEEL PASS sounds (pure, feelCues3d.test.ts): a rare block's BANG per rank (I4), the one tone of the PRECIOUS ceremony (I7) and
// the DRUM ROLL before a new seed's name (H12). Synthesised tone and noise parts like cues3d.ts; audio3d.ts plays them (feel()).
import type { Rank } from '@pixel-hotel/shared';
import { rollBeats } from '../fx/feelPass.ts';
import type { CuePart } from './cues3d.ts';

/** A rare block breaks: a glassy pop on top of its own break sound. Rare = one bright ping, ultra rare = a ping and a fifth with a low
 *  thump, legendary = a deep boom, a rising sparkle and a held top note. Common = nothing extra. */
export function rankBangCue(rank: Rank): CuePart[] {
  if (rank === 'rare') {
    return [
      { t: 'tone', wave: 'sine', f0: 1480, f1: 1320, s: 0.22, g: 0.04 },
      { t: 'hiss', s: 0.08, g: 0.03, filter: 'highpass', freq: 3200 },
    ];
  }
  if (rank === 'ultra_rare') {
    return [
      { t: 'tone', wave: 'sine', f0: 140, f1: 70, s: 0.18, g: 0.06 },
      { t: 'tone', wave: 'sine', f0: 1175, f1: 1175, s: 0.3, g: 0.04 },
      { t: 'tone', wave: 'sine', f0: 1760, f1: 1760, s: 0.36, g: 0.035, delay: 0.07 },
      { t: 'hiss', s: 0.14, g: 0.035, filter: 'highpass', freq: 2600 },
    ];
  }
  if (rank === 'legendary') {
    return [
      { t: 'tone', wave: 'sine', f0: 110, f1: 48, s: 0.4, g: 0.08 },
      { t: 'hiss', s: 0.22, g: 0.05, filter: 'lowpass', freq: 600 },
      { t: 'tone', wave: 'triangle', f0: 784, f1: 784, s: 0.12, g: 0.035, delay: 0.06 },
      { t: 'tone', wave: 'triangle', f0: 1047, f1: 1047, s: 0.12, g: 0.035, delay: 0.12 },
      { t: 'tone', wave: 'triangle', f0: 1319, f1: 1319, s: 0.12, g: 0.035, delay: 0.18 },
      { t: 'tone', wave: 'sine', f0: 1568, f1: 1568, s: 0.7, g: 0.045, delay: 0.24 },
      { t: 'hiss', s: 0.3, g: 0.025, filter: 'highpass', freq: 4000, at: 0.24 },
    ];
  }
  return [];
}

/** C7: a rare or better drop appears: a short rising chime on a soft knock (not the block bang, not the pickup clink); each rank up
 *  adds one higher note and a longer ring. Common = nothing. */
export function rareDropCue(rank: Rank): CuePart[] {
  const extra = rank === 'rare' ? 0 : rank === 'ultra_rare' ? 1 : rank === 'legendary' ? 2 : -1;
  if (extra < 0) return [];
  const notes = [988, 1319, 1976, 2637, 3136].slice(0, 3 + extra);
  return [
    { t: 'tone', wave: 'sine', f0: 220, f1: 165, s: 0.1, g: 0.05 },
    ...notes.map((f, i): CuePart => ({ t: 'tone', wave: 'triangle', f0: f, f1: f, s: i === notes.length - 1 ? 0.35 + extra * 0.2 : 0.12, g: 0.038, delay: 0.1 + i * 0.065 })),
  ];
}

/** C1 FIGHT 2: the crypt's four own fight sounds (was the block 'punch' / 'break'). `step` 1..3 = the combo step: the pitch climbs.
 *  swing = the blade through the air, hit = steel on the body, finisher = a heavy blow with a low thud and a ring, kill = a crack and a falling tone. */
/** C5 / C4: wake = a pack wakes (a low stir and a sharp tick), clear = the room is clear (three rising notes), open = a roll opened the enemy (one bright ping). */
export type FightCue = 'swing' | 'hit' | 'finisher' | 'kill' | 'wake' | 'clear' | 'open' | 'block' | 'bell' | 'burrow' | 'toll' | 'ring' | 'wind';
export function fightStepPitch(step: number): number {
  return 2 ** ((Math.max(1, Math.min(3, Math.round(step))) - 1) / 6); // two semitones a step
}
export function fightCue(kind: FightCue, step = 1): CuePart[] {
  const k = fightStepPitch(step);
  if (kind === 'wake') {
    return [
      { t: 'tone', wave: 'sine', f0: 90, f1: 140, s: 0.3, g: 0.06 },
      { t: 'hiss', s: 0.1, g: 0.06, filter: 'bandpass', freq: 2200, at: 0.12 },
      { t: 'tone', wave: 'triangle', f0: 330, f1: 311, s: 0.22, g: 0.07, delay: 0.12 },
    ];
  }
  if (kind === 'clear') {
    return [
      { t: 'tone', wave: 'triangle', f0: 523, f1: 523, s: 0.14, g: 0.04 },
      { t: 'tone', wave: 'triangle', f0: 659, f1: 659, s: 0.14, g: 0.04, delay: 0.09 },
      { t: 'tone', wave: 'triangle', f0: 784, f1: 784, s: 0.3, g: 0.045, delay: 0.18 },
      { t: 'tone', wave: 'sine', f0: 1568, f1: 1568, s: 0.4, g: 0.02, delay: 0.18 },
    ];
  }
  if (kind === 'open') {
    return [
      { t: 'tone', wave: 'sine', f0: 1320, f1: 1760, s: 0.16, g: 0.045 },
      { t: 'hiss', s: 0.05, g: 0.025, filter: 'highpass', freq: 4200 },
    ];
  }
  // The lid takes the blow: a dry wooden tok, nothing like a hit.
  if (kind === 'block') {
    return [
      { t: 'tone', wave: 'square', f0: 240, f1: 170, s: 0.05, g: 0.045 },
      { t: 'tone', wave: 'triangle', f0: 720, f1: 540, s: 0.07, g: 0.05 },
      { t: 'hiss', s: 0.03, g: 0.04, filter: 'bandpass', freq: 1500 },
    ];
  }
  // A hand bell: two strokes, bright and a little off.
  if (kind === 'bell') {
    return [0, 0.22].flatMap((at) => [
      { t: 'tone' as const, wave: 'sine' as const, f0: 880, f1: 874, s: 0.9, g: 0.055, delay: at },
      { t: 'tone' as const, wave: 'triangle' as const, f0: 2110, f1: 2090, s: 0.35, g: 0.022, delay: at },
    ]);
  }
  // The Bell Keeper's blow (S27v-2). Beat one: ONE low strike, the crook on the floor with a big dark bell under it.
  if (kind === 'toll') {
    return [
      { t: 'tone', wave: 'sine', f0: 120, f1: 62, s: 0.16, g: 0.08 },
      { t: 'hiss', s: 0.05, g: 0.04, filter: 'lowpass', freq: 800 },
      { t: 'tone', wave: 'sine', f0: 196, f1: 194, s: 0.7, g: 0.07 },
      { t: 'tone', wave: 'triangle', f0: 470, f1: 466, s: 0.35, g: 0.025 },
    ];
  }
  // Beat two: higher and open, a clang that runs outward like the ring on the floor.
  if (kind === 'ring') {
    return [
      { t: 'tone', wave: 'triangle', f0: 587, f1: 580, s: 0.55, g: 0.055 },
      { t: 'tone', wave: 'sine', f0: 1420, f1: 1390, s: 0.3, g: 0.022 },
      { t: 'hiss', s: 0.4, g: 0.045, filter: 'bandpass', freq: 1100, a: 0.12 },
    ];
  }
  // Something digs through the ground: a low grind (the 300 to 700 Hz part is what a phone lets you hear of it).
  if (kind === 'burrow') {
    return [
      { t: 'hiss', s: 0.35, g: 0.09, filter: 'bandpass', freq: 520, a: 0.08 },
      { t: 'tone', wave: 'sawtooth', f0: 110, f1: 150, s: 0.3, g: 0.035, a: 0.06 },
      { t: 'tone', wave: 'sine', f0: 70, f1: 95, s: 0.3, g: 0.05 },
    ];
  }
  // A foe draws back for its blow: a short creak that climbs and breaks off, so you hear it with your eyes elsewhere (step 1 = a big one, 3 = a small one).
  if (kind === 'wind') {
    return [
      { t: 'tone', wave: 'triangle', f0: 250 * k, f1: 430 * k, s: 0.26, g: 0.05, a: 0.05 },
      { t: 'hiss', s: 0.24, g: 0.05, filter: 'bandpass', freq: 800 * k, a: 0.14 },
    ];
  }
  if (kind === 'swing') return [{ t: 'hiss', s: 0.11, g: 0.085, filter: 'bandpass', freq: 1700 * k, a: 0.03 }];
  if (kind === 'hit') {
    return [
      { t: 'hiss', s: 0.05, g: 0.05, filter: 'highpass', freq: 2400 },
      { t: 'tone', wave: 'triangle', f0: 620 * k, f1: 410 * k, s: 0.09, g: 0.05 },
      { t: 'tone', wave: 'sine', f0: 180, f1: 110, s: 0.07, g: 0.04 },
    ];
  }
  if (kind === 'finisher') {
    return [
      { t: 'tone', wave: 'sine', f0: 130, f1: 52, s: 0.22, g: 0.085 },
      { t: 'hiss', s: 0.12, g: 0.06, filter: 'lowpass', freq: 900 },
      { t: 'hiss', s: 0.06, g: 0.05, filter: 'highpass', freq: 2800 },
      { t: 'tone', wave: 'triangle', f0: 880 * k, f1: 660 * k, s: 0.2, g: 0.045 },
      { t: 'tone', wave: 'sine', f0: 1760 * k, f1: 1700 * k, s: 0.28, g: 0.02, delay: 0.02 },
    ];
  }
  return [
    { t: 'hiss', s: 0.08, g: 0.055, filter: 'bandpass', freq: 1300 },
    { t: 'tone', wave: 'triangle', f0: 520, f1: 150, s: 0.2, g: 0.05 },
    { t: 'tone', wave: 'sine', f0: 1320, f1: 1320, s: 0.16, g: 0.025, delay: 0.05 },
  ];
}

/** A precious block lands: one clear bell-like tone with a soft air swell under it. */
export function ceremonyTone(): CuePart[] {
  return [
    { t: 'hiss', s: 0.5, g: 0.02, filter: 'bandpass', freq: 2400, a: 0.3 },
    { t: 'tone', wave: 'sine', f0: 1046, f1: 1046, s: 1.1, g: 0.045, delay: 0.32 },
    { t: 'tone', wave: 'sine', f0: 2093, f1: 2093, s: 0.5, g: 0.015, delay: 0.32 },
  ];
}

/** A short drum roll that speeds up, then one bright hit on the reveal (at the end of the roll). */
export function drumRoll(): CuePart[] {
  const beats = rollBeats();
  const parts: CuePart[] = beats.map((at, i) => ({ t: 'hiss' as const, s: 0.05, g: 0.025 + (i / beats.length) * 0.03, filter: 'lowpass' as BiquadFilterType, freq: 900, ...(at > 0 ? { at } : {}) }));
  const end = beats[beats.length - 1]! + 0.08;
  parts.push({ t: 'tone', wave: 'sine', f0: 120, f1: 60, s: 0.2, g: 0.07, delay: end });
  parts.push({ t: 'tone', wave: 'triangle', f0: 1319, f1: 1319, s: 0.35, g: 0.04, delay: end });
  parts.push({ t: 'tone', wave: 'triangle', f0: 1976, f1: 1976, s: 0.45, g: 0.03, delay: end + 0.06 });
  return parts;
}
