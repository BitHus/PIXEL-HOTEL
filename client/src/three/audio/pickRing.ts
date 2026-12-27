// MINE LADDER 27 DEC: what the pickaxe's own metal adds to a blow (the rock keeps its voice, blockVoice.ts). The basic one adds nothing: a
// dull knock. Copper clonks warm and short, iron clanks heavy over a low thud, steel rings high and long.
import type { SweepTier } from '@pixel-hotel/shared';
import type { CuePart, Rng } from './cues3d.ts';

export function pickRing(tier: SweepTier, rng: Rng): CuePart[] {
  const v = 0.97 + rng() * 0.06;
  if (tier === 'copper') return [
    { t: 'tone', wave: 'triangle', f0: 520 * v, f1: 470 * v, s: 0.09, g: 0.05 },
    { t: 'tone', wave: 'sine', f0: 1180 * v, f1: 1120 * v, s: 0.06, g: 0.018 },
  ];
  if (tier === 'iron') return [
    { t: 'tone', wave: 'sine', f0: 150 * v, f1: 85 * v, s: 0.1, g: 0.07 },
    { t: 'tone', wave: 'triangle', f0: 930 * v, f1: 900 * v, s: 0.15, g: 0.045 },
  ];
  if (tier === 'steel') return [
    { t: 'tone', wave: 'triangle', f0: 1760 * v, f1: 1745 * v, s: 0.28, g: 0.035 },
    { t: 'tone', wave: 'sine', f0: 2790 * v, f1: 2770 * v, s: 0.2, g: 0.014 },
    { t: 'hiss', s: 0.03, g: 0.05, filter: 'highpass', freq: 5200 },
  ];
  return [];
}
