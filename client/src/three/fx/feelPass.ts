// D18 FEEL PASS (IDEAS T7, T10, T11, H2, I4, I7, H12): the pure timing and look numbers of the small "feel" moments. Look and sound
// only: no rule, number or save is read or changed. No THREE, no DOM, no clock: time and the reduced-motion switch come in, so it is
// tested in Node. The drawing lives in feelBlink3d.ts (flash + slow blink), preciousBeam3d.ts (the precious ceremony),
// core/buttonSpring3d.ts (buttons) and game/spliceCard3d.ts (the name card); the frame loop puffs the dust.
import type { Rank } from '@pixel-hotel/shared';

/** A BLINK: a soft full-screen flash (peak alpha, ms) and a short slow-down of the room's animation (factor, ms). Draw only. */
export interface BlinkLook {
  flashMs: number;
  peak: number;
  /** CSS colour of the flash. */
  color: string;
  slowMs: number;
  slow: number;
}

export type BlinkKind = 'perfect' | 'strike' | 'rare' | 'ultra_rare' | 'legendary';

/** Perfect pour and perfect strike are warm and quick; a rare break is tinted by its rank, the higher the longer. Slow-downs stay
 *  short (a blink, never a pause: 60 to 160 ms), so the input still answers well under 100 ms after it. */
export const BLINK: Readonly<Record<BlinkKind, BlinkLook>> = {
  perfect: { flashMs: 220, peak: 0.16, color: '#feae34', slowMs: 90, slow: 0.35 },
  strike: { flashMs: 220, peak: 0.16, color: '#c0cbdc', slowMs: 90, slow: 0.35 },
  rare: { flashMs: 160, peak: 0.08, color: '#0099db', slowMs: 0, slow: 1 },
  ultra_rare: { flashMs: 240, peak: 0.13, color: '#b55088', slowMs: 60, slow: 0.5 },
  legendary: { flashMs: 360, peak: 0.2, color: '#feae34', slowMs: 160, slow: 0.3 },
};

/** The flash alpha `ageMs` into a blink: up in the first fifth, then an ease down to 0. Reduced motion = no flash. */
export function blinkAlpha(kind: BlinkKind, ageMs: number, reduced: boolean): number {
  const b = BLINK[kind];
  if (reduced || ageMs < 0 || ageMs >= b.flashMs) return 0;
  const k = ageMs / b.flashMs;
  if (k < 0.2) return b.peak * (k / 0.2);
  const d = (k - 0.2) / 0.8;
  return b.peak * (1 - d) * (1 - d);
}

/** The animation speed factor at `now` for a slow blink that ends at `until` (1 = normal). Reduced motion never slows. */
export function blinkSlow(now: number, until: number, factor: number, reduced: boolean): number {
  return !reduced && now < until ? factor : 1;
}

// ---------- DUST PUFFS (T11): a puff at the feet when a walk starts and when it stops ----------

/** A stop only puffs after this much walking (a tiny step is no stop). */
export const DUST_MIN_WALK_MS = 260;
/** No two puffs closer than this (a stick that flickers on and off is one puff). */
export const DUST_GAP_MS = 200;
/** Puffs per start and per stop (the particle kit scales them down on Light effects). */
export const DUST_START_N = 3;
export const DUST_STOP_N = 5;

export interface DustState {
  walking: boolean;
  /** When the current walk began (ms), or null while standing. */
  since: number | null;
  /** When the last puff went (ms). */
  lastPuff: number;
}

export function dustStart(): DustState {
  return { walking: false, since: null, lastPuff: -Infinity };
}

/** The walk flag this frame -> a puff ('start' / 'stop') or null; the state moves on in place. Reduced motion = never a puff. */
export function dustStep(s: DustState, walking: boolean, now: number, reduced: boolean): 'start' | 'stop' | null {
  if (walking === s.walking) return null;
  s.walking = walking;
  let puff: 'start' | 'stop' | null = null;
  if (walking) {
    s.since = now;
    puff = 'start';
  } else {
    const walked = s.since === null ? 0 : now - s.since;
    s.since = null;
    if (walked >= DUST_MIN_WALK_MS) puff = 'stop';
  }
  if (puff === null || reduced || now - s.lastPuff < DUST_GAP_MS) return null;
  s.lastPuff = now;
  return puff;
}

// ---------- RANK BANG (I4): a rare block breaks with its own light pop and sound per rank ----------

export interface RankBang {
  /** Extra sparks in the rank's colour (on top of the block's own chips and rare burst). */
  sparks: number;
  /** Spark colour 0..1 (additive). */
  tint: [number, number, number];
  blink: BlinkKind;
}

/** Common: nothing extra. Rare, ultra rare and legendary each a bigger pop. Colours = the rank colours (Endesga 32). */
export function rankBang(rank: Rank): RankBang | null {
  if (rank === 'rare') return { sparks: 8, tint: [0, 0.6, 0.86], blink: 'rare' };
  if (rank === 'ultra_rare') return { sparks: 14, tint: [0.71, 0.31, 0.53], blink: 'ultra_rare' };
  if (rank === 'legendary') return { sparks: 22, tint: [1, 0.68, 0.2], blink: 'legendary' };
  return null;
}

// ---------- PRECIOUS CEREMONY (I7): a column of light comes down onto a precious block as it lands, with one tone ----------

export const CEREMONY_MS = 1100;

/** The beam at `ageMs`: its bottom height over the block (falls from 3 to 0 in the first 35%), its opacity and width, or null = done. */
export function ceremonyPose(ageMs: number): { bottom: number; alpha: number; width: number } | null {
  if (ageMs < 0 || ageMs >= CEREMONY_MS) return null;
  const k = ageMs / CEREMONY_MS;
  const fall = Math.min(1, k / 0.35);
  const bottom = 3 * (1 - fall) * (1 - fall);
  const alpha = k < 0.35 ? 0.55 * fall : 0.55 * (1 - (k - 0.35) / 0.65);
  const width = k < 0.35 ? 0.5 : 0.5 + 0.4 * ((k - 0.35) / 0.65);
  return { bottom, alpha: Math.max(0, alpha), width };
}

// ---------- SPLICE NAME CARD (H12): a drum roll, then the new seed's name ----------

/** The roll before the name shows, how long the card holds, and its fade. */
export const SPLICE_ROLL_MS = 700;
export const SPLICE_HOLD_MS = 2600;
export const SPLICE_FADE_MS = 300;
/** Drum hits of the roll: they speed up toward the reveal (offsets in seconds). */
export function rollBeats(n = 12, rollS = SPLICE_ROLL_MS / 1000): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out.push(rollS * (1 - (1 - k) ** 1.6));
  }
  return out;
}

// ---------- BUTTON SPRING (T7) ----------

/** The press keyframes (CSS `scale`): in, a small overshoot, settle. One shape for every button. */
export const SPRING_KEYS: readonly number[] = [1, 0.92, 1.04, 1];
export const SPRING_MS = 200;
