// L2e S3 THE OLD ONE's swim (look only; drawn by oldOne3d.ts). Pure: where the big fish is on the park pond at a time, how high its back
// rides (it surfaces and dips), how hard it thrashes, where it leaps when landed. Units = build cells (1 unit = 32 px), the lakeside
// room's own frame. r3 (critique: from the pier, where the reelers stand, the ring round the rowboat was off screen): it circles the
// PIER END, so it passes in front of, behind and right under the people pulling; under the deck it DIVES (only a shadow passes, the fin
// never cuts the planks). It stays clear of the rowboat. The shared pull (0..1) shows as a higher ride and a harder thrash.
// Tested: the spine and both body ends stay over water cells, it dives wherever it comes near the pier, it never cuts the boat.
import { LAKE_PIER } from '@pixel-hotel/shared';

/** The ring round the pier end (centre and radii, units). */
export const OLD_ONE_RING = { cx: 10.5, cz: 5.1, rx: 1.6, rz: 1.3 } as const;
/** One lap (s). */
export const OLD_ONE_LAP_S = 16;
/** One surface + dip cycle (s). */
export const OLD_ONE_SURF_S = 6.5;
/** The landing leap (s) and its top height above the water (units). */
export const OLD_ONE_LEAP_S = 1.9;
export const OLD_ONE_LEAP_H = 1.1;

export interface OldOnePose {
  x: number;
  z: number;
  /** Heading about y (radians; the model's +x is its head). */
  yaw: number;
  /** 0 = deep under (only the fin cuts the water), 1 = back and fin high out of the water. */
  surf: number;
  /** 0..1: how hard it fights (tail speed, splashes): the shared pull. */
  thrash: number;
  /** 0..1: how far it dives to pass under the pier (1 = the whole fish under the deck). */
  dive: number;
}

const PIER = { x0: LAKE_PIER.x / 32, x1: (LAKE_PIER.x + LAKE_PIER.w) / 32, z0: LAKE_PIER.y / 32, z1: (LAKE_PIER.y + LAKE_PIER.h) / 32 };
/** Distance (units) from a point to the pier deck (0 = over it). */
export function pierGap(x: number, z: number): number {
  return Math.hypot(Math.max(PIER.x0 - x, 0, x - PIER.x1), Math.max(PIER.z0 - z, 0, z - PIER.z1));
}
/** Spine points checked for the dive (units from the middle, along the heading): head, middle, tail. */
export const OLD_ONE_SPINE = [-0.95, 0, 0.95] as const;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (v: number): number => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};

/** The pose at time t (s) and pull (0..1). Swims counter-clockwise seen from above; surfaces once per OLD_ONE_SURF_S. */
export function oldOneAt(t: number, pull: number): OldOnePose {
  const r = OLD_ONE_RING;
  const p = clamp01(pull);
  const a = (t / OLD_ONE_LAP_S) * Math.PI * 2;
  const x = r.cx + Math.cos(a) * r.rx;
  const z = r.cz - Math.sin(a) * r.rz;
  // direction of travel (d/da): (-sin a * rx, -cos a * rz)
  const dx = -Math.sin(a) * r.rx;
  const dz = -Math.cos(a) * r.rz;
  const yaw = Math.atan2(-dz, dx);
  // surface: a long ride on top and a short dip (the back breaks the water about 60% of the time); a harder pull keeps it higher
  const s = 0.5 + 0.5 * Math.sin((t / OLD_ONE_SURF_S) * Math.PI * 2);
  const near = Math.min(...OLD_ONE_SPINE.map((l) => pierGap(x + Math.cos(yaw) * l, z - Math.sin(yaw) * l)));
  const dive = smooth((0.45 - near) / 0.3);
  const surf = clamp01(smooth(s * 1.4 - 0.15) * (0.8 + 0.2 * p) + 0.2 * p * p) * (1 - dive);
  return { x, z, yaw, surf, thrash: p, dive };
}

/** Where the leap comes down: the ring's east point, open deep water right in front of the pier end (where the reelers stand). */
export const OLD_ONE_LANDING = { x: OLD_ONE_RING.cx + OLD_ONE_RING.rx, z: OLD_ONE_RING.cz } as const;

/** The leap at k (0..1 of OLD_ONE_LEAP_S): height above the water, the nose pitch (radians) and the share of the way from where it
 *  was to OLD_ONE_LANDING (from the far side it sails over the pier and the people on it). */
export function oldOneLeap(k: number): { up: number; pitch: number; along: number } {
  const u = clamp01(k);
  return { up: Math.sin(u * Math.PI) * OLD_ONE_LEAP_H, pitch: (0.5 - u) * 1.6, along: u };
}

/** Eases the Old One into view (0..1) over `riseS` seconds after `since`; 0 before. */
export const oldOneRise = (t: number, since: number, riseS = 2.5): number => smooth((t - since) / riseS);
