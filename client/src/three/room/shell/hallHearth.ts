// A4. A shallow stone fireplace on the hall side of the west wall.
// Local +z faces the room. Keep every detail inside the existing wall trim depth; only the hearth stones lie further out, flat on the floor
// (28 Dec): thinner than a rug, so feet, rugs and furniture go over them and the paths stay as they were.
import type * as THREE from 'three';
import { cyl } from '../../kit.ts';
import { archTop, slab, wallFrame } from './shellKit.ts';
import { BEAM, IRON, IRON_LIT, RAIL, STONE, STONE_DARK, STONE_LIT, tone } from './tones.ts';

/** How thick the hearth stones lie on the floor: over the light pools (0.014, shellKit.ts), or the two flicker in each other. */
export const HEARTH_FLOOR_H = 0.02;
/** The apron is as wide as the jambs, not their feet. */
const APRON_W = 2.16;
const APRON_STONE = tone('#66656a');
const APRON_JOINT = tone('#3f3d42');

export function hallHearth(west: THREE.Group, z: number, glass: THREE.Material): void {
  const g = wallFrame(west, -1, 0, 0, z);
  slab(g, 2.24, 1.47, 0.08, STONE_DARK, 0, 0, 0.09);
  slab(g, 1.42, 0.62, 0.04, 'night', 0, 0, 0.155);
  archTop(g, 0.71, 0.04, 'night', 0, 0.61, 0.155);
  for (const sign of [-1, 1]) {
    // Hewn blocks, every other one longer: the jambs bond into the wall.
    for (let j = 0; j < 4; j++) {
      const w = j % 2 ? 0.32 : 0.4;
      slab(g, w, 0.3, 0.16, j % 2 ? STONE_DARK : STONE_LIT, sign * (0.71 + w / 2), 0.02 + j * 0.316, 0.172);
    }
    slab(g, 0.48, 0.13, 0.24, STONE_LIT, sign * 0.93, 0, 0.174);
    slab(g, 0.42, 0.186, 0.18, STONE_LIT, sign * 0.93, 1.284, 0.172);
  }
  // Voussoirs stand just proud of the two jambs. Seat a lighter keystone at the crown.
  for (let j = -4; j <= 4; j++) {
    const a = j * Math.PI / 9;
    const stone = slab(g, 0.27, j ? 0.27 : 0.36, 0.15, j % 2 ? STONE_DARK : STONE_LIT, 0, 0, 0.19);
    stone.position.set(0.82 * Math.sin(a), 0.56 + 0.74 * Math.cos(a), !j ? 0.21 : j % 2 ? 0.197 : 0.19);
    stone.rotation.z = -a;
  }
  // The mantel: one old beam with iron ends; over it the stone breast that carries the chimney (and the tavern's name).
  slab(g, 2.36, 0.17, 0.29, BEAM, 0, 1.47, 0.15);
  slab(g, 2.34, 0.04, 0.04, RAIL, 0, 1.6, 0.278);
  for (const s of [-1, 1]) slab(g, 0.12, 0.19, 0.295, IRON, s * 1.0, 1.46, 0.152);
  slab(g, 2.06, 0.5, 0.08, STONE, 0, 1.63, 0.04);
  slab(g, 1.46, 0.11, 0.21, STONE_DARK, 0, 0, 0.18);
  slab(g, 1.18, 0.045, 0.05, glass, 0, 0.112, 0.23);
  for (const x of [-0.48, -0.24, 0, 0.24, 0.48]) slab(g, 0.055, 0.2, 0.04, IRON, x, 0.08, 0.276);
  slab(g, 1.1, 0.045, 0.045, IRON, 0, 0.24, 0.277);
  // A blackened iron pot on its hook over the flame.
  slab(g, 0.028, 0.51, 0.03, IRON_LIT, 0, 0.78, 0.218);
  // Round, half sunk in the dark back (28 Dec: it was a flattened disc from the side).
  for (const [r1, r0, h, y] of [[0.142, 0.095, 0.07, 0.56], [0.142, 0.142, 0.06, 0.63], [0.115, 0.142, 0.06, 0.69]] as const) cyl(g, r1, r0, h, IRON, 0, y, 0.155, 14);
  cyl(g, 0.138, 0.138, 0.03, IRON_LIT, 0, 0.75, 0.155, 14);
  // The poker leans on the right jamb.
  slab(g, 0.026, 0.66, 0.026, IRON, 0.98, 0.13, 0.275).rotation.z = 0.05;
  slab(g, 0.09, 0.026, 0.026, IRON_LIT, 0.965, 0.79, 0.275);
  // The apron in front: one low bed in the joint's dark, two courses of the hearth's own dark stone laid in it, no two joints in line.
  slab(g, APRON_W, HEARTH_FLOOR_H - 0.003, 0.36, APRON_JOINT, 0, 0, 0.28 + 0.18).castShadow = false;
  for (const [row, widths] of [[0.62, 0.38, 0.71, 0.45], [0.41, 0.66, 0.36, 0.73]].entries()) {
    let x0 = -APRON_W / 2;
    for (const [i, w] of widths.entries()) {
      slab(g, w - 0.022, HEARTH_FLOOR_H, 0.158, (i + row) % 2 ? APRON_STONE : STONE_DARK, x0 + w / 2, 0, 0.37 + row * 0.18).castShadow = false;
      x0 += w;
    }
  }
  // On the mantel: two blue crocks and a pewter mug, a fat candle.
  for (const [x, r, h] of [[-0.88, 0.085, 0.17], [-0.62, 0.065, 0.13]] as const) {
    cyl(g, r, r * 0.8, h, 'navy', x, 1.64, 0.18, 7);
    cyl(g, r * 1.12, r * 1.12, 0.035, 'cream', x, 1.64 + h, 0.18, 7);
  }
  cyl(g, 0.065, 0.075, 0.15, 'silver', 0.82, 1.64, 0.18, 7);
  slab(g, 0.05, 0.09, 0.03, 'silver', 0.91, 1.67, 0.18);
  slab(g, 0.11, 0.21, 0.1, 'cream', 0.48, 1.64, 0.16);
  slab(g, 0.057, 0.095, 0.055, glass, 0.48, 1.85, 0.16);
}
