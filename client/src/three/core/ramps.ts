// STYLE-GUIDE-FIVE R4 + section 3: the 11 colour RAMPS. Every material = one ramp of 4-5 Endesga 32 steps, dark to light, hue-shifted
// (warm lights, cool shadows), never a lerp to white or black. Pure (no three.js): blockTextures.ts and mine/mineMap3d.ts step along them.
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';

export const RAMPS = {
  wood: ['outline', 'walnut', 'oak', 'sand', 'cream'],
  stone: ['night', 'dusk', 'slate', 'steel', 'silver'],
  toyGrass: ['pine', 'forest', 'green', 'lime', 'butter'],
  ember: ['crimson', 'rust', 'orange', 'gold', 'butter'],
  redCloth: ['plum', 'crimson', 'red', 'rose', 'skin'],
  water: ['night', 'navy', 'sky', 'cyan', 'white'],
  candy: ['plum', 'orchid', 'rose', 'skin', 'white'],
  brick: ['walnut', 'rust', 'clay', 'sand', 'cream'],
  skin: ['walnut', 'tan', 'skin', 'cream'],
  uiDark: ['ink', 'night', 'dusk', 'slate'],
  stairAccent: ['ink', 'navy', 'sky'],
} as const satisfies Record<string, readonly PaletteName[]>;

export type RampName = keyof typeof RAMPS;
export const RAMP_NAMES = Object.keys(RAMPS) as RampName[];

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const dist = (a: string, b: string): number => {
  const p = rgb(a);
  const q = rgb(b);
  return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
};

/** The hex steps of a ramp, dark to light. */
export const rampHex = (name: RampName): string[] => RAMPS[name].map(hexOf);

/** A position t in 0..1 along a ramp (rounded to the nearest step). */
export function rampStep(name: RampName, t: number): string {
  const r = RAMPS[name];
  return hexOf(r[Math.max(0, Math.min(r.length - 1, Math.round(t * (r.length - 1))))]!);
}

/** Where a colour sits: the first ramp that holds it, else the ramp step nearest to it (so every result is a ramp step). */
function locate(color: string): { ramp: RampName; i: number } {
  const c = color.toLowerCase();
  let best = { ramp: RAMP_NAMES[0]!, i: 0 };
  let bestD = Infinity;
  for (const ramp of RAMP_NAMES) {
    const r = RAMPS[ramp];
    for (let i = 0; i < r.length; i++) {
      const d = dist(c, hexOf(r[i]!));
      if (d < bestD) {
        bestD = d;
        best = { ramp, i };
      }
    }
  }
  return best;
}

/** `steps` ramp steps lighter (> 0) or darker (< 0) than a colour, clamped at the ends of its ramp. Hue-shifted by the ramp, never white or black. */
export function shiftStep(color: string, steps: number): string {
  const { ramp, i } = locate(color);
  const r = RAMPS[ramp];
  return hexOf(r[Math.max(0, Math.min(r.length - 1, i + steps))]!);
}

export const lighten = (color: string, steps = 1): string => shiftStep(color, steps);
export const darken = (color: string, steps = 1): string => shiftStep(color, -steps);

/** The old free fade k (-0.5..0.5, + = lighter) as whole ramp steps: |k| under 0.1 = same, to 0.3 = one step, above = two. */
export function fadeSteps(k: number): number {
  const a = Math.abs(k);
  const n = a < 0.1 ? 0 : a < 0.3 ? 1 : 2;
  return k < 0 ? -n : n;
}

/** Drop-in for the old shade(color, k): the colour k lighter or darker, as a ramp step. */
export const rampShade = (color: string, k: number): string => shiftStep(color, fadeSteps(k));

/** True when a colour is one of the Endesga 32 (any case). */
export const inPalette = (color: string): boolean => (PALETTE as readonly string[]).includes(color.toLowerCase());
