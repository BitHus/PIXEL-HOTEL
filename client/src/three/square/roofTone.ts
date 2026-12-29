// The roof family (shared config/roofs.ts) as materials: one place, so castle, houses, well and stalls never drift apart.
import * as THREE from 'three';
import { ROOF_HUES, type PaletteName, type RoofHue, type RoofPattern } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import type { Pattern } from '../nature/paint3d.ts';

const made = new Map<string, THREE.MeshStandardMaterial>();
/** A roof hue; `dark` = this much of the way to dark timber (the next course, the ridge, a lip), below 0 = toward cream (a cloth's light panel). */
export function tileTone(hue: RoofHue, dark = 0): THREE.MeshStandardMaterial {
  const key = `${hue}:${dark}`;
  let m = made.get(key);
  if (!m) {
    const c = new THREE.Color(ROOF_HUES[hue]).lerp(new THREE.Color(hex(dark < 0 ? 'cream' : 'outline')), Math.abs(dark));
    made.set(key, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })));
  }
  return m;
}
/** The dye of a striped awning (the data names it by a palette colour): the roof hue nearest to it; the pale stripes stay as they are. */
const DYES: Readonly<Partial<Record<PaletteName, RoofHue>>> = {
  crimson: 'brick', red: 'brick', rust: 'brick', orange: 'brick', rose: 'brick', plum: 'brick', navy: 'slate', sky: 'slate', cyan: 'slate', slate: 'slate',
  forest: 'moss', pine: 'moss', green: 'moss', gold: 'brown',
};
export const clothTone = (dye: PaletteName): PaletteName | THREE.MeshStandardMaterial => (DYES[dye] ? tileTone(DYES[dye]) : dye);

/** The painted pattern of a roof: the straight courses of the brick pattern serve as straight shingles. */
export const roofPat = (p: RoofPattern): Pattern => (p === 'shingles' ? 'brick' : p);
