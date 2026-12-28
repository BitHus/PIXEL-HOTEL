// FV9 GIANT CROPS, the look (pure, no THREE): how big a giant is drawn, its merge (appear), punch and burst poses, and the rainbow
// sparkles that circle it (rare things look rare). realmPlants3d.ts draws it; the rule is shared/src/realm/giantCrops.ts.
import { CROP_TYPES, type PaletteName } from '@pixel-hotel/shared';

/** The giant is the ripe crop model this much bigger (a 3 x 3 field: about 2.3 units wide). */
export const GIANT_SCALE = 4.2;
/** A merge seen live: the nine shrink into one that swells up with an overshoot, ms. */
export const GIANT_APPEAR_MS = 900;
/** One punch: a squash, then a wobble back, ms. */
export const GIANT_HIT_MS = 480;
/** The last punch: it swells, then pops away, ms. */
export const GIANT_BURST_MS = 560;
/** The rainbow sparkles round a giant (a rainbow reads as 'rarest'; Endesga names). */
export const GIANT_SPARKLE_COLORS: readonly PaletteName[] = ['crimson', 'orange', 'gold', 'lime', 'sky', 'orchid'];
/** The burst of the last punch: the crop's own colours first, so every giant pops in its own way, then the rainbow of a rare find. */
const BURST: Readonly<Record<string, readonly PaletteName[]>> = {
  pumpkin_seed: ['orange', 'gold', 'butter'],
  sunmelon_seed: ['gold', 'lime', 'butter'],
  brown_cap_seed: ['oak', 'sand', 'cream'],
  glowcap_spore: ['plum', 'orchid', 'cyan'],
  berry_seed: ['crimson', 'red', 'rose'],
  butter_squash_seed: ['butter', 'gold', 'sand'],
  emberroot_seed: ['red', 'orange', 'gold'],
};
export function giantBurstColors(seed: string): readonly PaletteName[] {
  return [...(BURST[seed] ?? ['orange', 'gold', 'butter']), 'lime', 'orchid', 'sky'];
}
/** Orbit radius and height range of the sparkles (world units, from the centre top of the host). */
export const GIANT_SPARKLE_R = 1.55;

export interface GiantPose {
  /** Width (x, z) and height scale on top of GIANT_SCALE. */
  sx: number;
  sy: number;
  /** A lean (radians, about z) for the wobble. */
  rz: number;
  /** Lift (world units). */
  lift: number;
}

const REST: GiantPose = { sx: 1, sy: 1, rz: 0, lift: 0 };
const clamp01 = (v: number): number => (v <= 0 || Number.isNaN(v) ? 0 : v >= 1 ? 1 : v);

/** The merge: from a small swell (the nine pulled together) up past full size and back (an elastic ease out). null = done. */
export function giantAppearPose(ageMs: number): GiantPose | null {
  if (ageMs >= GIANT_APPEAR_MS) return null;
  const t = clamp01(ageMs / GIANT_APPEAR_MS);
  const e = 1 - Math.cos(t * Math.PI * 3.2) * Math.exp(-5 * t); // 0 -> overshoot -> 1
  const s = 0.3 + 0.7 * e;
  return { sx: s, sy: s * (1 + 0.12 * Math.sin(t * Math.PI * 2) * (1 - t)), rz: 0, lift: 0 };
}

/** One punch: a quick squash (wide and low), then a damped wobble side to side. `hitShare` 0..1 (hits of need) makes later punches bigger. null = done. */
export function giantHitPose(ageMs: number, hitShare = 0): GiantPose | null {
  if (ageMs >= GIANT_HIT_MS) return null;
  const t = clamp01(ageMs / GIANT_HIT_MS);
  const k = 1 + 0.6 * clamp01(hitShare);
  const squash = t < 0.18 ? Math.sin((t / 0.18) * (Math.PI / 2)) : Math.cos(((t - 0.18) / 0.82) * Math.PI * 2.5) * Math.exp(-4 * (t - 0.18));
  return { sx: 1 + 0.1 * k * squash, sy: 1 - 0.13 * k * squash, rz: Math.sin(t * Math.PI * 4) * 0.07 * k * (1 - t), lift: 0 };
}

/** The burst: it swells (1 -> 1.3) and rises a little, then shrinks to nothing. null = done. */
export function giantBurstPose(ageMs: number): GiantPose | null {
  if (ageMs >= GIANT_BURST_MS) return null;
  const t = clamp01(ageMs / GIANT_BURST_MS);
  if (t < 0.45) {
    const u = t / 0.45;
    const e = u * (2 - u);
    return { sx: 1 + 0.3 * e, sy: 1 + 0.22 * e, rz: Math.sin(u * Math.PI * 6) * 0.04, lift: 0.25 * e };
  }
  const u = (t - 0.45) / 0.55;
  const s = Math.max(0.01, 1.3 * (1 - u * u));
  return { sx: s, sy: Math.max(0.01, 1.22 * (1 - u)), rz: 0, lift: 0.25 + 0.4 * u };
}

/** The pose at rest (no animation running). */
export function giantRest(): GiantPose {
  return REST;
}

/** Sparkle `i` of `n` at time `t` (s): a slow orbit, each bobbing on its own phase; y from the host top. */
export function giantSparkle(i: number, n: number, t: number): { x: number; y: number; z: number; scale: number } {
  const a = (i / n) * Math.PI * 2 + t * 0.6;
  const bob = Math.sin(t * 2.2 + i * 1.7);
  return { x: Math.cos(a) * GIANT_SPARKLE_R, y: 1.2 + 0.45 * (i % 3) + bob * 0.2, z: Math.sin(a) * GIANT_SPARKLE_R, scale: 0.8 + 0.4 * Math.abs(Math.sin(t * 3 + i)) };
}

/** The crop's name for the giant lines, lower case ('pumpkin', 'sunmelon'). */
export function giantName(seed: string): string {
  return (CROP_TYPES.find((c) => c.seed === seed)?.name ?? 'crop').toLowerCase();
}
