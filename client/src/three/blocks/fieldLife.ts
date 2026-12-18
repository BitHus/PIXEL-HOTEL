// FARM 17 DEC A LIVING FIELD: the feel of crops between planting and the punch (Stardew / Travellers Rest pattern: you SEE a field grow
// and it answers your feet). Pure (no three.js), tested in Node; realm/realmPlants3d.ts draws it. Look only: no rule, number or save.
// - STAGE TURN: a plant that moves up a stage while drawn does a little boing (squash, stretch, settle) with a leaf puff; turning RIPE
//   is a bigger boing and a gold sparkle (the FV18 ripe chime of plantMarks3d plays with it).
// - BRUSH: walking through or past a plant makes it lean away from your step and wobble back.
import type { PlantStage } from '@pixel-hotel/shared';
import { spliceInPose } from './spliceFx.ts';

/** A stage-up boing, ms. */
export const GROW_BOING_MS = 420;
/** The ripe boing (bigger and longer), ms. */
export const RIPE_BOING_MS = 620;
/** A brushed plant's lean and wobble back, ms. */
export const SWAY_MS = 720;
/** Height swing of the boings (share of the plant's height). */
export const GROW_BOING_AMP = 0.16;
export const RIPE_BOING_AMP = 0.26;
/** The largest lean of a brushed plant, radians (about 20 degrees). */
export const SWAY_MAX_RAD = 0.35;
/** A plant whose middle is within this of the feet (world units, flat) is brushed. */
export const BRUSH_RADIUS = 0.62;
/** In ROOMS a plant stands on its own block cell the avatar cannot step into, so the feet pass about 1 cell from its middle:
 *  a plant within this of the feet (flat) is brushed (tester 18 Dec: 0.62 almost never fired there). Next cell yes, diagonal no. */
export const ROOM_BRUSH_RADIUS = 1.15;

/** True when feet at (x, z) brush the room plant of cell (c, r) (its middle at c + 0.5, r + 0.5). Pure. */
export function roomPlantBrushed(c: number, r: number, x: number, z: number): boolean {
  return Math.hypot(c + 0.5 - x, r + 0.5 - z) <= ROOM_BRUSH_RADIUS;
}
/** At most this many turn effects (puffs, sparkles) start per re-check: a long pause never fires a whole field at once. */
export const TURN_FX_MAX = 6;

/** 'splice' = SPLICE AT ONCE: the new plant pops in (spliceFx.ts), never from stageTurn. */
export type TurnKind = 'grow' | 'ripe' | 'splice';

const ORDER: Record<PlantStage, number> = { sprout: 0, small: 1, full: 2 };

/** What a plant did between two looks: turned ripe, grew a stage, or nothing (same, harvested, or a new plant). */
export function stageTurn(prev: { stage: PlantStage; ripe: boolean } | null, next: { stage: PlantStage; ripe: boolean }): TurnKind | null {
  if (!prev) return null;
  if (next.ripe && !prev.ripe) return 'ripe';
  if (ORDER[next.stage] > ORDER[prev.stage] && !next.ripe) return 'grow';
  return null;
}

const clamp01 = (v: number): number => (v <= 0 || Number.isNaN(v) ? 0 : v >= 1 ? 1 : v);

/** Width (x and z) and height scale of a boing at k = 0..1: a squash first, then a stretch past 1, then settles on 1. Volume kept. */
export function boingPose(k: number, amp: number): { sx: number; sy: number } {
  const t = clamp01(k);
  const sy = 1 - amp * Math.sin(t * Math.PI * 2.5) * (1 - t) ** 2;
  return { sx: 1 / Math.sqrt(sy), sy };
}

/** The boing of a turn kind at age ms (null once it is over). */
export function turnPose(kind: TurnKind, ageMs: number): { sx: number; sy: number } | null {
  if (kind === 'splice') return spliceInPose(ageMs);
  const dur = kind === 'ripe' ? RIPE_BOING_MS : GROW_BOING_MS;
  if (ageMs >= dur) return null;
  return boingPose(ageMs / dur, kind === 'ripe' ? RIPE_BOING_AMP : GROW_BOING_AMP);
}

/** The lean of a brushed plant at k = 0..1 as a share of SWAY_MAX_RAD: leans away at once, wobbles back past upright, ends still. */
export function swayLean(k: number): number {
  const t = clamp01(k);
  if (t >= 1) return 0;
  return Math.cos(t * Math.PI * 3.5) * (1 - t) ** 2 * Math.min(1, t * 12 + 0.35);
}

/**
 * The tilt (world x and z rotation, radians) of a plant at (px, pz) brushed by feet moving (dx, dz), at sway k: it leans AWAY from the
 * step (the top goes where the feet go). A positive rotation about x tips the top toward +z, a positive one about z toward -x.
 */
export function swayTilt(dx: number, dz: number, k: number): { rx: number; rz: number } {
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { rx: 0, rz: 0 };
  const a = SWAY_MAX_RAD * swayLean(k);
  return { rx: (dz / len) * a, rz: (-dx / len) * a };
}

/** The plant hosts ("x,y,z" of the block under the plant) the feet brush: the plant's middle within BRUSH_RADIUS, standing on its level. */
export function brushedHosts(
  feet: { x: number; y: number; z: number },
  hosts: Iterable<{ key: string; x: number; y: number; z: number }>,
): string[] {
  const out: string[] = [];
  for (const h of hosts) {
    if (Math.abs(h.y + 1 - feet.y) > 0.7) continue;
    if (Math.hypot(h.x + 0.5 - feet.x, h.z + 0.5 - feet.z) <= BRUSH_RADIUS) out.push(h.key);
  }
  return out;
}
