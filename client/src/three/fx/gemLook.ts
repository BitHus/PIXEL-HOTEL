// GEM LOOKS + PICKUP CURVES (owner 2 Dec): pure numbers for the 3D gems (fx/gems3d.ts) and every ground-drop fly-in. No three.js here.
// A gem's look follows its DENOMINATION (shared/src/gemStacks.ts): 1 blue round chip, 5 green baguette, 10 violet tall kite, 50 amber double
// point, 100 crimson crown stone (cuts in fx/gemShapes.ts, G2 21 Dec), each a bit bigger.
// The curves are functions of time only (never of frames), so 30 and 144 fps look the same.
import { DROP_MAGNET_PX, gemDenomOf, type GemDenom, type PaletteName } from '@pixel-hotel/shared';

export interface GemLook {
  denom: GemDenom;
  /** Endesga steps dark, mid, light (the light falls from the top-left on the facets). */
  ramp: readonly [PaletteName, PaletteName, PaletteName];
  /** Size against the base gem (100 = 1). */
  scale: number;
  /** GEM LIGHT FIX 4 DEC: the deepest underside tone (bottom-right, away from the top-left key): always a COLOURED step, never black. */
  deep: PaletteName;
  /** G2: how square a facet must face the key to take the light step (default 0.62); the 50 keeps its gold to a sixth of the stone. */
  lightCut?: number;
}

/** Radius of the base gem (the 100), in world units (1 unit = 32 px = one cell or block). */
export const GEM_BASE_RADIUS = 0.2;

export const GEM_LOOKS: Record<GemDenom, GemLook> = {
  1: { denom: 1, ramp: ['navy', 'sky', 'cyan'], scale: 0.55, deep: 'navy' },
  5: { denom: 5, ramp: ['forest', 'green', 'lime'], scale: 0.65, deep: 'pine' },
  10: { denom: 10, ramp: ['plum', 'orchid', 'rose'], scale: 0.8, deep: 'plum' },
  50: { denom: 50, ramp: ['rust', 'orange', 'gold'], scale: 1, deep: 'walnut', lightCut: 0.72 },
  100: { denom: 100, ramp: ['plum', 'crimson', 'red'], scale: 1.2, deep: 'plum' },
};

/** The look of a gem piece worth `value` (a merged piece over the cap looks like its largest denomination). */
export const gemLookOf = (value: number): GemLook => GEM_LOOKS[gemDenomOf(value)];

/** G2 (vault spec): a crown stone carrying more than 100 (the last piece of a capped drop) grows with its value, up to 1.2 x at 500 or more. */
export const gemValueScale = (value: number): number => (value <= 100 ? 1 : 1 + 0.2 * Math.min(1, (value - 100) / 400));

/** G2 FAKE GLASS (vault spec 'Materiaal: nepglas'): numbers for the shared gem material in fx/gems3d.ts. */
export const GEM_GLASS = {
  /** Front facets: opacity in the middle of a facet seen face-on, and at the rim (fresnel). */
  centreAlpha: 0.55,
  rimAlpha: 0.95,
  /** Low quality: front facets only, one fixed opacity (no inner layer, no light spot, no sweep). */
  lowAlpha: 0.8,
  /** The core glow: the facet tone as self-light, so a gem keeps its colour in the dark crypt. */
  core: 0.25,
  /** Back facets (the inside seen through the front): their opacity. */
  backAlpha: 0.9,
  /** The white sweep band: crosses the gem in sweepS once every periodS (shared clock, own phase per gem). */
  sweepS: 0.3,
  periodS: 2.4,
  /** The light spot under a lying gem: radius against the gem's own radius, opacity (additive). */
  spotRadius: 1.3,
  spotAlpha: 0.35,
} as const;

/** The sweep band's place across the gem at clock t (s) and phase (s): 0..1 while it crosses, -1 the rest of the period. */
export function sweepAt(t: number, phase: number): number {
  const c = (((t + phase) % GEM_GLASS.periodS) + GEM_GLASS.periodS) % GEM_GLASS.periodS;
  return c < GEM_GLASS.sweepS ? c / GEM_GLASS.sweepS : -1;
}

/** Frame-rate independent follow: the share of the gap to close this frame (1 - e^(-rate * dt)). */
export const followK = (dtS: number, rate = 18): number => 1 - Math.exp(-rate * Math.max(0, dtS));

/** How long the last hop into the avatar takes after the rule took the drop (s). */
export const FLY_IN_S = 0.28;

/** JOYS D5 (IDEAS-14DEC T12): how long a ground drop hops up on its own spot before it comes to you (s), and how high (units). */
export const HOP_S = 0.2;
export const HOP_HEIGHT = 0.35;

/** The height of that little hop, k = 0..1 of HOP_S: up and back down, 0 at both ends. */
export const hopLift = (k: number): number => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * HOP_HEIGHT;

/**
 * The last hop into the avatar, k = 0..1 of FLY_IN_S: `p` = share of the way (starts slow, speeds up: ease-in), `lift` = a small arc up
 * (world units, 0 at both ends), `scale` = 1 until three quarters, then shrinks to 0.15 on arrival.
 */
export function flyCurve(k: number): { p: number; lift: number; scale: number } {
  const c = Math.min(1, Math.max(0, k));
  const p = c * c * (2.2 - 1.2 * c);
  const lift = Math.sin(c * Math.PI) * 0.45;
  const scale = c < 0.75 ? 1 : 1 - ((c - 0.75) / 0.25) * 0.85;
  return { p, lift, scale };
}

/** While the shared magnet pulls a drop (state 'magnet'): a gentle arc up by its distance to the avatar (px): 0 at the radius and on arrival. */
export function magnetLift(distPx: number): number {
  const s = 1 - Math.min(1, Math.max(0, distPx / DROP_MAGNET_PX));
  return Math.sin(s * Math.PI) * 0.3;
}

/** The slow bob of a gem at rest (world units). */
export const gemBob = (t: number, id: number): number => Math.sin(t * 2.6 + id * 1.7) * 0.035;

/** A short twinkle now and then (0 = none, 1 = brightest), different per gem: on for 0.3 s of every ~2.2 s. */
export function sparkleOf(t: number, id: number): number {
  const phase = (t / 2.2 + ((id * 0.618) % 1)) % 1;
  const on = 0.3 / 2.2;
  return phase < on ? Math.sin((phase / on) * Math.PI) : 0;
}
