// D17 CRYPT 3 look helpers (pure; boss3d.ts and traps3d.ts draw with them). Shape + motion + colour, never colour only.
import type { TrapLook } from '@pixel-hotel/shared';

/** The Bone King model joint of an armour piece id (shared BOSS_ARMOR_PIECES; mobs/boneKing.ts names the joints). */
export function armorJoint(piece: string): string {
  return `armor_${piece}`;
}

/** 0..1 how bright a warning glows at warn progress k (0 = it just began, 1 = it fires now). It blinks faster as it nears; under
 *  reduced motion it only grows, no flashing. */
export function blinkLevel(k: number, t: number, reduced: boolean): number {
  const c = Math.min(1, Math.max(0, k));
  if (reduced) return 0.35 + 0.65 * c;
  const hz = 3 + 9 * c;
  return 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * hz * Math.PI * 2));
}

/** How high the spikes stand (units above the plate): hidden when idle, the tips peek while it warns, up after firing. */
export function spikeHeight(look: TrapLook, k: number): number {
  if (look === 'up') return 0.16;
  if (look === 'warn') return -0.14 + 0.08 * Math.min(1, Math.max(0, k));
  return -0.3;
}

/** A dart's share of its line flown, ms after it fired (it crosses in DART_FLY_MS); null once it is gone. */
export const DART_FLY_MS = 160;
export function dartFlight(msSince: number): number | null {
  return msSince >= 0 && msSince < DART_FLY_MS ? msSince / DART_FLY_MS : null;
}

/** A fallen armour piece's arc: s seconds after the fall, from height y0 to the floor (0.06) with a bounce; done = it lies still. */
export function debrisFall(s: number, y0: number): { y: number; done: boolean } {
  const g = 9;
  const v0 = 2.2;
  const y = y0 + v0 * s - 0.5 * g * s * s;
  if (y > 0.06) return { y, done: false };
  // One small bounce after it lands, then it lies.
  const tLand = (v0 + Math.sqrt(v0 * v0 + 2 * g * (y0 - 0.06))) / g;
  const b = s - tLand;
  const yb = 0.06 + 0.9 * b - 0.5 * g * b * b;
  return yb > 0.06 ? { y: yb, done: false } : { y: 0.06, done: true };
}
