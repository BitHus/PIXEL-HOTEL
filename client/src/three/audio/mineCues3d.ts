// PURE (mineCues3d.test.ts): GELUID34. The mine's finds and fixtures that only had a toast note or nothing: the lanterns, the miners' chest,
// the ore cart, the ladder, a passage giving way, the heart of a vein and a potion. Tone and noise parts like cues3d.ts; audio3d.mine() plays
// them. A phone speaker hardly plays under 300 Hz, so whatever is low also has a part between 300 and 900 Hz.
import type { CuePart, Rng } from './cues3d.ts';

export type MineCue = 'lanternOn' | 'lanternOff' | 'chestLocked' | 'chestUnlock' | 'chestLoot' | 'cart' | 'ladder' | 'vault' | 'wall' | 'heart' | 'drink' | 'copper' | 'silver' | 'cobalt';

/** At least this long between two of the same (ms). */
export const MINE_GAP_MS: Record<MineCue, number> = { lanternOn: 120, lanternOff: 120, chestLocked: 400, chestUnlock: 1000, chestLoot: 800, cart: 1500, ladder: 1000, vault: 1000, wall: 800, heart: 600, drink: 500, copper: 120, silver: 600, cobalt: 200 };

/** The words of the toast (mine3d.ts) that each cue speaks for; every other toast keeps its own sound. */
export const MINE_TOAST: Record<MineCue, RegExp> = {
  lanternOn: /^(Lanterns guard|Each tap flips a lantern)/, lanternOff: /^(Lanterns guard|Each tap flips a lantern)/, chestLocked: /chest is locked/, chestUnlock: /^Every lantern burns/,
  chestLoot: /^The miners' chest: /, cart: /^Ore cart: /, ladder: /ladder/i, vault: /cracked wall gives way/, wall: /other way is shut/,
  heart: /heart/i, drink: /^\+\d+ hp$/, copper: /^Copper /, silver: /^Silver /, cobalt: /^Cobalt /,
};

/** `share` 0..1 = how many lanterns burn now (the puzzle climbs as you get closer), how far a copper streak is, how far cobalt is dug. */
export function mineCue(kind: MineCue, rng: Rng, share = 0): CuePart[] {
  const v = 0.97 + rng() * 0.06;
  const k = 2 ** (Math.max(0, Math.min(1, share)) * (7 / 12));
  switch (kind) {
    case 'lanternOn': // a switch click and a note that goes UP
      return [
        { t: 'hiss', s: 0.02, g: 0.06, filter: 'bandpass', freq: 2600 },
        { t: 'tone', wave: 'triangle', f0: 620 * k * v, f1: 930 * k * v, s: 0.16, g: 0.055, delay: 0.015 },
      ];
    case 'lanternOff': // a duller click and a note that goes DOWN
      return [
        { t: 'hiss', s: 0.02, g: 0.05, filter: 'bandpass', freq: 1300 },
        { t: 'tone', wave: 'triangle', f0: 520 * k * v, f1: 330 * k * v, s: 0.13, g: 0.05, delay: 0.015 },
      ];
    case 'chestLocked': // the lid rattles against its lock: two dull knocks, nothing gives
      return [0, 0.11].flatMap((at): CuePart[] => [
        { t: 'tone', wave: 'square', f0: 310 * v, f1: 250 * v, s: 0.05, g: 0.04, delay: at },
        { t: 'hiss', s: 0.035, g: 0.05, filter: 'bandpass', freq: 1700, ...(at ? { at } : {}) },
      ]);
    case 'chestUnlock': // the lock clunks back and three notes say: now it opens
      return [
        { t: 'hiss', s: 0.03, g: 0.07, filter: 'bandpass', freq: 2000 },
        { t: 'tone', wave: 'triangle', f0: 420, f1: 280, s: 0.07, g: 0.07 },
        ...[784, 988, 1319].map((f, i): CuePart => ({ t: 'tone', wave: 'sine', f0: f, f1: f, s: i === 2 ? 0.45 : 0.13, g: 0.05, delay: 0.14 + i * 0.09 })),
      ];
    case 'chestLoot': // a creaking lid, a wooden knock and one bell (wood and bell: a surprise, never coins)
      return [
        { t: 'tone', wave: 'sawtooth', f0: 150 * v, f1: 290 * v, s: 0.2, g: 0.03 },
        { t: 'hiss', s: 0.18, g: 0.03, filter: 'bandpass', freq: 900, a: 0.05 },
        { t: 'tone', wave: 'triangle', f0: 360, f1: 230, s: 0.08, g: 0.065, delay: 0.19 },
        { t: 'tone', wave: 'sine', f0: 1175, f1: 1175, s: 0.5, g: 0.045, delay: 0.26 },
        { t: 'tone', wave: 'sine', f0: 1760, f1: 1760, s: 0.4, g: 0.025, delay: 0.32 },
      ];
    case 'cart': { // iron wheels clacking off over the rail joints, faster and fainter, then "safe": two rising notes
      const clacks = [0, 0.14, 0.26, 0.37, 0.47, 0.56].flatMap((at, i): CuePart[] => [
        { t: 'hiss', s: 0.04, g: 0.065 - i * 0.007, filter: 'bandpass', freq: (i % 2 ? 1100 : 850) * v, ...(at ? { at } : {}) },
        { t: 'tone', wave: 'triangle', f0: 330 * v, f1: 240 * v, s: 0.05, g: 0.05 - i * 0.005, delay: at },
      ]);
      return [
        ...clacks,
        { t: 'hiss', s: 0.6, g: 0.025, filter: 'bandpass', freq: 420, a: 0.12 },
        { t: 'tone', wave: 'sine', f0: 784, f1: 784, s: 0.16, g: 0.05, delay: 0.66 },
        { t: 'tone', wave: 'sine', f0: 1175, f1: 1175, s: 0.45, g: 0.05, delay: 0.76 },
      ];
    }
    case 'ladder': // a stone slides off the hole, then two warm rising notes (after the block's own break)
      return [
        { t: 'hiss', s: 0.22, g: 0.06, filter: 'bandpass', freq: 520 * v, a: 0.06, at: 0.1 },
        { t: 'tone', wave: 'triangle', f0: 523, f1: 523, s: 0.22, g: 0.055, delay: 0.26 },
        { t: 'tone', wave: 'triangle', f0: 784, f1: 784, s: 0.5, g: 0.055, delay: 0.38 },
      ];
    case 'wall': // a passage falls shut: a thud, the crash a phone can play, falling grit
      return [
        { t: 'tone', wave: 'sine', f0: 110, f1: 50, s: 0.35, g: 0.08 },
        { t: 'tone', wave: 'square', f0: 330, f1: 140, s: 0.22, g: 0.045 },
        { t: 'hiss', s: 0.4, g: 0.085, filter: 'bandpass', freq: 620 * v },
        ...[0.14, 0.25, 0.38].map((at, i): CuePart => ({ t: 'hiss', s: 0.07, g: 0.045 - i * 0.01, filter: 'bandpass', freq: 1500 + rng() * 800, at })),
      ];
    case 'vault': // the cracked wall gives way, and something glints behind it
      return [
        ...mineCue('wall', rng),
        { t: 'tone', wave: 'sine', f0: 1319, f1: 1319, s: 0.3, g: 0.04, delay: 0.45 },
        { t: 'tone', wave: 'sine', f0: 1976, f1: 1976, s: 0.55, g: 0.035, delay: 0.56 },
      ];
    case 'heart': // the heart of a vein: a bright crystal burst
      return [
        { t: 'hiss', s: 0.08, g: 0.035, filter: 'highpass', freq: 3200 },
        ...[1047, 1319, 1568, 2093].map((f, i): CuePart => ({ t: 'tone', wave: 'triangle', f0: f * v, f1: f * v, s: i === 3 ? 0.45 : 0.14, g: 0.045, delay: i * 0.05 })),
      ];
    case 'copper': // a copper streak: a small warm pan ring, a step higher with every swing
      return [
        { t: 'tone', wave: 'triangle', f0: 587 * k * v, f1: 587 * k * v, s: 0.14, g: 0.055 },
        { t: 'tone', wave: 'sine', f0: 1480 * k * v, f1: 1480 * k * v, s: 0.09, g: 0.03 },
      ];
    case 'silver': // silver points the way: four thin bells running off
      return [880, 1175, 1568, 2349].map((f, i): CuePart => ({ t: 'tone', wave: 'sine', f0: f * v, f1: f * v, s: i === 3 ? 0.5 : 0.16, g: 0.05 - i * 0.006, delay: i * 0.085 }));
    case 'cobalt': { // pressure in the rock: a short hiss, sharper and louder the further it is dug (the burst has the long one, actionCues3d 'gas')
      const near = Math.max(0, Math.min(1, share));
      return [{ t: 'hiss', s: 0.2 + 0.16 * near, g: 0.05 + 0.035 * near, filter: 'bandpass', freq: 2900 + 1500 * near, a: 0.03 }];
    }
    case 'drink': // two swallows and one warm note
      return [
        { t: 'tone', wave: 'sine', f0: 290 * v, f1: 460 * v, s: 0.08, g: 0.07 },
        { t: 'tone', wave: 'sine', f0: 320 * v, f1: 520 * v, s: 0.08, g: 0.065, delay: 0.14 },
        { t: 'tone', wave: 'sine', f0: 659, f1: 659, s: 0.35, g: 0.04, delay: 0.3 },
      ];
  }
}
