// STYLE-GUIDE-FIVE R6 (Travellers Rest "three values"): the floor is darkest, furniture is at least ONE ramp step lighter, people and cloth at
// least TWO steps lighter. A step is a luminance (contrast) ratio. Pure: no three.js. The tests walk the real floor and furniture models.
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';

/** One ramp step = this contrast ratio, (L1 + 0.05) / (L2 + 0.05) on linear relative luminance. Two steps = PEOPLE_MIN_RATIO (the guide's "1.5 or more"). */
export const STEP_RATIO = 1.22;
export const FURNITURE_MIN_RATIO = STEP_RATIO;
export const PEOPLE_MIN_RATIO = 1.5;

const lin = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Relative luminance (0..1) of a #rrggbb colour. */
export function luminance(hex: string): number {
  return 0.2126 * lin(parseInt(hex.slice(1, 3), 16)) + 0.7152 * lin(parseInt(hex.slice(3, 5), 16)) + 0.0722 * lin(parseInt(hex.slice(5, 7), 16));
}

/** How many times lighter `color` reads than `floor` (1 = same; below 1 = darker than the floor). */
export function contrastOver(floor: number, color: number): number {
  return (color + 0.05) / (floor + 0.05);
}

/** The mean luminance of a floor look's palette colours (the tint the floor texture averages to). */
export function floorTint(colors: readonly PaletteName[]): number {
  return colors.reduce((a, n) => a + luminance(PALETTE[PALETTE_NAMES.indexOf(n)]!), 0) / colors.length;
}

export type ValueRole = 'furniture' | 'people';

/** True when a colour of this role stands far enough above the floor (R6). */
export function readsOffFloor(floorLum: number, colorHex: string, role: ValueRole): boolean {
  return contrastOver(floorLum, luminance(colorHex)) >= (role === 'furniture' ? FURNITURE_MIN_RATIO : PEOPLE_MIN_RATIO);
}
