// FISHING FEEL 17 DEC (owner: "fishing feels boring"): pure helpers for how the core action FEELS in 3D. Look only: the rules (timing,
// odds, the reel) stay in shared/src/fishing.ts. No three.js, no clock, no Math.random: time and rolls come in, so every number is tested.
//   - the ROD BEND: a spring that follows the line's load (float, nibble twitch, bite yank, the strike whip, the fight's strain)
//   - the LINE: slack sag while waiting, taut in the bite and the reel, a hum (a small standing wave) when the strain is high
//   - the LEAPS: a fighting fish jumps clear of the water on a dash; the caught one flies out of the water to the angler
import type { Rank } from '@pixel-hotel/shared';

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The rod's bend spring: x = the bend (radians summed over the pole; + = toward the line, - = whipped back), v = its speed. */
export interface RodSpring {
  x: number;
  v: number;
}
export const ROD_STIFF = 170;
export const ROD_DAMP = 14;
/** The bend never goes past these (radians over the whole pole): a hard pull, a whip back. */
export const ROD_MAX = 1.1;
export const ROD_MIN = -0.5;

/** One step of the rod spring toward `target` (dtMs is capped, so a slow frame never throws it). */
export function springStep(s: RodSpring, target: number, dtMs: number): RodSpring {
  const dt = Math.min(50, Math.max(0, dtMs)) / 1000;
  const a = (target - s.x) * ROD_STIFF - s.v * ROD_DAMP;
  const v = s.v + a * dt;
  const x = Math.max(ROD_MIN, Math.min(ROD_MAX, s.x + v * dt));
  return { x, v: x === ROD_MAX || x === ROD_MIN ? 0 : v };
}

/** What the bobber is doing (shared bobberState().look). */
export type BobberLook = 'float' | 'nibble' | 'under' | 'reel' | 'none';

/** The bend the rod settles to: a light droop while the bobber floats, a twitch on a nibble, a deep yank while the bobber is under, and
 *  in the reel a load that grows with the line strain (0..1); a heavy pull or a dive loads it a little more. */
export function rodLoad(look: BobberLook, strain = 0, mood?: string): number {
  if (look === 'float') return 0.06;
  if (look === 'nibble') return 0.2;
  if (look === 'under') return 0.5;
  if (look === 'reel') return 0.3 + 0.5 * clamp01(strain) + (mood === 'pull' || mood === 'dive' ? 0.15 : 0);
  return 0;
}

/** A kick to the rod's speed on a fishing moment (radians/s): the nibble and the bite pull the tip down, the strike WHIPS it back
 *  (the angler yanks), a tug in the reel snaps it down, the catch lifts it out of the water. */
export function rodKick(t: 'nibble' | 'bite' | 'hooked' | 'tug' | 'caught' | 'escaped'): number {
  switch (t) {
    case 'nibble':
      return 2.5;
    case 'bite':
      return 6;
    case 'hooked':
      return -10;
    case 'tug':
      return 5;
    case 'caught':
      return -7;
    case 'escaped':
      return -4;
  }
}

/** The line's sag (world units, at its middle): slack while waiting (more over a longer line), almost none on a nibble (the fish takes up
 *  the slack), taut in the bite, and in the reel the strain pulls it straight. */
export function lineSag(look: BobberLook, length: number, strain = 0): number {
  if (look === 'float') return 0.06 + 0.05 * Math.max(0, length);
  if (look === 'nibble') return 0.03;
  if (look === 'under') return 0.01;
  if (look === 'reel') return 0.05 * (1 - clamp01(strain));
  return 0.1;
}

/** The line's hum: a small sideways standing wave at point k (0 = rod tip, 1 = bobber) that grows with the strain; zero below HUM_FROM. */
export const HUM_FROM = 0.35;
export function lineHum(strain: number, k: number, t: number): number {
  const s = clamp01((strain - HUM_FROM) / (1 - HUM_FROM));
  return s * 0.03 * Math.sin(k * Math.PI) * Math.sin(t * 47);
}

/** A leap's arc at k (0..1): straight from `from` to `to`, lifted by a parabola that peaks at `height` halfway. */
export function leapArc(k: number, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, height: number): { x: number; y: number; z: number } {
  const c = clamp01(k);
  return { x: from.x + (to.x - from.x) * c, y: from.y + (to.y - from.y) * c + 4 * height * c * (1 - c), z: from.z + (to.z - from.z) * c };
}

/** A fight leap: the fish clears the water on a fresh dash (mood 'burst'), never twice within LEAP_GAP_MS; `roll` 0..1 (client random). */
export const LEAP_GAP_MS = 2200;
export const LEAP_CHANCE = 0.6;
export function fightLeapNow(prevMood: string | undefined, mood: string | undefined, sinceLastMs: number, roll: number): boolean {
  return mood === 'burst' && prevMood !== 'burst' && sinceLastMs >= LEAP_GAP_MS && roll < LEAP_CHANCE;
}
export const FIGHT_LEAP_MS = 520;
export const FIGHT_LEAP_HEIGHT = 0.55;

/** The catch leap out of the water to the angler: rarer catches hang in the air longer. */
export const CATCH_LEAP_MS: Record<Rank, number> = { common: 520, rare: 600, ultra_rare: 720, legendary: 860 };
export const CATCH_LEAP_HEIGHT = 1.1;
/** How strongly a leaping fish glows in its rank colour (rare things must look rare): commons stay a plain silhouette. */
export const LEAP_GLOW: Record<Rank, number> = { common: 0, rare: 0.35, ultra_rare: 0.65, legendary: 1 };

/** The splash size (0..1.5, fishWater3d createSplash) of a reel moment: a dash, a heavy pull's wallow, a dive's plunge. */
export function thrashSplash(mood: string | undefined): number {
  return mood === 'dive' ? 1.2 : mood === 'pull' ? 0.8 : mood === 'burst' ? 0.6 : 0;
}
