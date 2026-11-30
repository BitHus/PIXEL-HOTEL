// PURE (tested in usableFx.test.ts): what the 3D game shows and plays for a used piece (GameAPI.useItem's UseResult), the on/off fade of a
// lamp or fire, and where a thrown dart lands. No three.js and no rules here: the rule is shared/src/itemUse.ts; the drawing is itemUse3d.ts.
import type { UseResult } from '@pixel-hotel/shared';
import type { Sfx3d } from '../audio/audioMap3d.ts';

/** Seconds a lamp or fire takes to go fully on or off (the flame and its light fade, never a jump). */
export const USE_FADE_S = 0.35;

/** The 3D effect of a use: light on, light off, music notes, a pulse ring (clock), a sparkle (mirror), a dart, dice, hearts (the cat). */
export type UseFx = 'lightOn' | 'lightOff' | 'notes' | 'ring' | 'sparkle' | 'dart' | 'dice' | 'hearts';

export interface UseFeedback {
  /** The sound event (audio3d.sfx), or null for none (a tune plays instead). */
  sfx: Sfx3d | null;
  fx: UseFx;
  /** The panel to open (the mirror opens the Avatar panel). */
  panel: 'avatar' | null;
  /** True when the toast offers to rename the cat. */
  rename: boolean;
}

/** What the client does with a use result (same mapping as the 2D game/itemUse.ts, with 3D effects). */
export function feedbackOf(r: UseResult): UseFeedback {
  const base = { panel: null, rename: false } as const;
  switch (r.kind) {
    case 'toggle':
    case 'fire':
      return { ...base, sfx: 'click', fx: r.on ? 'lightOn' : 'lightOff' };
    case 'music':
      return { ...base, sfx: null, fx: 'notes' };
    case 'clock':
      return { ...base, sfx: 'click', fx: 'ring' };
    case 'mirror':
      return { ...base, sfx: null, fx: 'sparkle', panel: 'avatar' };
    case 'darts':
      return { ...base, sfx: r.score >= 50 ? 'catch' : 'order', fx: 'dart' };
    case 'dice':
      return { ...base, sfx: 'poured', fx: 'dice' };
    case 'pet':
      return { sfx: r.adopted ? 'perfect' : 'order', fx: 'hearts', panel: null, rename: true };
  }
}

/** One frame of a fade: k moves toward target (0 or 1) at 1 / fadeS per second, clamped. */
export function fadeStep(k: number, target: number, dt: number, fadeS = USE_FADE_S): number {
  const step = fadeS <= 0 ? 1 : dt / fadeS;
  return target > k ? Math.min(target, k + step) : Math.max(target, k - step);
}

/** How long the music notes float (s): the tune's length, at least 1 s, at most 8 s. */
export function tuneSeconds(notes: readonly (readonly [number, number])[]): number {
  const ms = notes.reduce((s, n) => s + n[1], 0);
  return Math.min(8, Math.max(1, ms / 1000));
}

/** Board radius (units) of the 3D dartboard (models/wall.ts: the outer ring is 0.27). */
export const DART_BOARD_R = 0.27;

/**
 * Where a dart lands on the board for a score of 0..50 (50 = bullseye), as an offset (units) from the board centre.
 * Higher scores land nearer the middle; a score under 6 misses the board (just outside its rim). `turn` (0..1) picks the angle.
 */
export function dartSpot(score: number, turn: number): { x: number; y: number } {
  const s = Math.min(50, Math.max(0, score));
  const r = s >= 50 ? 0 : s < 6 ? DART_BOARD_R * 1.15 : DART_BOARD_R * (1 - s / 50) * 0.95;
  const a = turn * Math.PI * 2;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}
