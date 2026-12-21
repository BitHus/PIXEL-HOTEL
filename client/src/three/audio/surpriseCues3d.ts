// SURPRISE LADDER sounds (pure, surpriseCues3d.test.ts; vault 03 Ontwerp/Verrassingsladder.md 'Klank'): one family, WOOD and BELL, never a
// coin sound (a money sound would promise a payout). Bronze = a wooden tap, silver = the tap and one little bell, gold = two tones up,
// diamond = three glass tones. audio3d.ts plays them (surprise()) and follows the 'Gem tinks' switch.
import type { SurpriseTier } from '@pixel-hotel/shared';
import type { CuePart } from './cues3d.ts';

const wood = (): CuePart[] => [
  { t: 'tone', wave: 'sine', f0: 240, f1: 130, s: 0.09, g: 0.08 },
  { t: 'hiss', s: 0.03, g: 0.025, filter: 'lowpass', freq: 1200 },
];
const bell = (f: number, s: number, g: number, delay: number): CuePart[] => [
  { t: 'tone', wave: 'triangle', f0: f, f1: f, s, g, delay },
  { t: 'tone', wave: 'sine', f0: f * 2.4, f1: f * 2.4, s: s * 0.5, g: g * 0.3, delay },
];

/** The sound of the lid or cord opening. */
export function surpriseCue(tier: SurpriseTier): CuePart[] {
  switch (tier) {
    case 'bronze':
      return wood();
    case 'silver':
      return [...wood(), ...bell(1047, 0.35, 0.035, 0.06)];
    case 'gold':
      return [...wood(), ...bell(784, 0.3, 0.04, 0.05), ...bell(1175, 0.5, 0.04, 0.17)];
    case 'diamond':
      return [...wood(), ...[1319, 1661, 1976].map((f, i): CuePart => ({ t: 'tone', wave: 'sine', f0: f, f1: f, s: 0.45 + i * 0.15, g: 0.035, delay: 0.05 + i * 0.12 }))];
  }
}
