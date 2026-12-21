// 21 Dec STALL HERO WARE (art direction round, point 5): ONE oversized object (about half a cell) on the counter's right end of every stock
// stall, the same thing as the stall's sign emblem (stallEmblems.ts), so the sign, the ware and the awning colour answer the same question
// from the arrival zoom. Built in the stall's own frame (x 0..3, counter top at COUNTER_H); baked into the stall's mesh: no draw call, about
// 25 to 60 triangles each. Original code-built art. Looks only.
import type * as THREE from 'three';
import type { PaletteName, StallId } from '@pixel-hotel/shared';
import { ball, box as roundBox, cyl, mat } from '../kit.ts';
import { COUNTER_H } from './stallBooths3d.ts';

type T = THREE.Object3D;
/** Flat-cornered boxes only (a rounded box costs several times the triangles; the square's budget is thin: squareTris.test.ts). */
const box = (p: T, w: number, h: number, d: number, c: PaletteName | THREE.Material, x: number, y: number, z: number): THREE.Mesh => roundBox(p, w, h, d, c, x, y, z, 0);
// 22 Dec: the BACK right of the counter. From the first view (the camera stands south-east) the front-right lantern post and the seller
// both stood in front of a hero at (2.52, 1.5); here it shows between them.
const X = 2.62;
const Z = 1.4;
const Y = COUNTER_H;

const HERO: Partial<Record<StallId, (t: T) => void>> = {
  seed_barrow(t) {
    cyl(t, 0.27, 0.34, 0.6, 'sand', X, Y, Z, 9);
    cyl(t, 0.3, 0.25, 0.1, 'cream', X, Y + 0.56, Z, 9);
    cyl(t, 0.24, 0.24, 0.05, 'butter', X, Y + 0.64, Z, 9);
    cyl(t, 0.29, 0.29, 0.06, 'rust', X, Y + 0.5, Z, 9);
    ball(t, 0.1, 'lime', X - 0.1, Y + 0.78, Z, 0);
    ball(t, 0.1, 'green', X + 0.1, Y + 0.8, Z, 0);
  },
  plank_peg(t) {
    box(t, 0.5, 0.28, 0.42, 'oak', X, Y, Z);
    box(t, 0.52, 0.04, 0.44, 'walnut', X, Y + 0.28, Z);
    box(t, 0.4, 0.05, 0.36, 'sand', X, Y + 0.32, Z);
    for (const s of [-1, 1]) box(t, 0.05, 0.5, 0.05, 'sand', X + s * 0.17, Y + 0.37, Z - 0.15);
    box(t, 0.34, 0.06, 0.04, 'sand', X, Y + 0.7, Z - 0.15);
    box(t, 0.34, 0.06, 0.04, 'sand', X, Y + 0.56, Z - 0.15);
  },
  hoop_stave(t) {
    cyl(t, 0.27, 0.27, 0.62, 'oak', X, Y, Z, 8);
    cyl(t, 0.31, 0.31, 0.4, 'oak', X, Y + 0.11, Z, 8);
    for (const k of [0.14, 0.46]) cyl(t, 0.32, 0.32, 0.05, 'steel', X, Y + k, Z, 8);
    cyl(t, 0.25, 0.25, 0.03, 'walnut', X, Y + 0.62, Z, 8);
  },
  chip_chisel(t) {
    const cube = (s: number, side: PaletteName, top: PaletteName, x: number, y: number, z: number): void => {
      box(t, s, s, s, side, x, y, z);
      box(t, s, 0.03, s, top, x, y + s - 0.03, z);
    };
    cube(0.36, 'silver', 'white', X - 0.2, Y, Z);
    cube(0.36, 'steel', 'silver', X + 0.2, Y, Z);
    cube(0.34, 'tan', 'cream', X, Y + 0.36, Z);
  },
  loose_thread(t) {
    cyl(t, 0.025, 0.04, 0.46, 'walnut', X, Y, Z, 5);
    ball(t, 0.15, 'cream', X, Y + 0.56, Z, 0);
    cyl(t, 0.36, 0.36, 0.04, 'plum', X, Y + 0.6, Z, 9);
    cyl(t, 0.02, 0.22, 0.34, 'plum', X, Y + 0.62, Z, 9);
    ball(t, 0.05, 'gold', X, Y + 0.98, Z, 0);
  },
  square_anvil(t) {
    box(t, 0.46, 0.2, 0.34, 'walnut', X - 0.16, Y, Z);
    box(t, 0.3, 0.14, 0.26, 'slate', X - 0.16, Y + 0.2, Z);
    box(t, 0.64, 0.14, 0.28, 'steel', X - 0.16, Y + 0.32, Z);
    cyl(t, 0.0, 0.13, 0.2, 'steel', X + 0.3, Y + 0.32, Z, 6).rotation.z = -Math.PI / 2;
    box(t, 0.18, 0.04, 0.2, mat('orange', 0.8), X - 0.32, Y + 0.46, Z);
  },
  parcel_counter(t) {
    box(t, 0.62, 0.44, 0.46, 'sand', X, Y, Z);
    box(t, 0.1, 0.46, 0.48, 'crimson', X, Y, Z);
    box(t, 0.64, 0.46, 0.08, 'crimson', X, Y, Z);
    ball(t, 0.08, 'red', X - 0.07, Y + 0.5, Z, 0);
    ball(t, 0.08, 'red', X + 0.07, Y + 0.5, Z, 0);
  },
  odd_shelf(t) {
    // The claw machine, open-framed so the claw and its prize show: a walnut base with a heap of prizes, four brass posts, a brass top,
    // the cable and the claw holding the red prize ball (the sign's picture).
    box(t, 0.56, 0.2, 0.46, 'walnut', X, Y, Z);
    box(t, 0.5, 0.03, 0.4, 'pine', X, Y + 0.2, Z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, 0.045, 0.62, 0.045, 'gold', X + sx * 0.25, Y + 0.2, Z + sz * 0.2);
    box(t, 0.58, 0.08, 0.48, 'gold', X, Y + 0.82, Z);
    box(t, 0.03, 0.16, 0.03, 'silver', X, Y + 0.66, Z);
    box(t, 0.16, 0.05, 0.1, 'steel', X, Y + 0.62, Z);
    for (const s of [-1, 1]) box(t, 0.035, 0.16, 0.06, 'silver', X + s * 0.1, Y + 0.48, Z).rotation.z = s * 0.35;
    ball(t, 0.1, 'red', X, Y + 0.5, Z, 0);
    ball(t, 0.09, 'butter', X - 0.13, Y + 0.29, Z + 0.06, 0);
    ball(t, 0.09, 'orchid', X + 0.12, Y + 0.29, Z - 0.04, 0);
    ball(t, 0.08, 'lime', X + 0.02, Y + 0.28, Z + 0.12, 0);
  },
  hook_kettle(t) {
    ball(t, 0.3, 'steel', X, Y + 0.3, Z, 0);
    cyl(t, 0.2, 0.22, 0.06, 'slate', X, Y, Z, 8);
    cyl(t, 0.1, 0.12, 0.08, 'slate', X, Y + 0.56, Z, 8);
    box(t, 0.3, 0.07, 0.07, 'steel', X + 0.3, Y + 0.34, Z);
    box(t, 0.44, 0.04, 0.04, 'walnut', X, Y + 0.7, Z);
  },
  tinker_rack(t) {
    cyl(t, 0.26, 0.26, 0.08, 'walnut', X, Y, Z, 8);
    cyl(t, 0.2, 0.22, 0.46, 'steel', X, Y + 0.08, Z, 8);
    cyl(t, 0.26, 0.2, 0.08, 'slate', X, Y + 0.54, Z, 8);
    cyl(t, 0.17, 0.17, 0.4, mat('gold', 1.4), X, Y + 0.14, Z, 8);
    cyl(t, 0.0, 0.2, 0.18, 'slate', X, Y + 0.62, Z, 8);
  },
  bolt_bobbin(t) {
    cyl(t, 0.3, 0.3, 0.05, 'walnut', X, Y, Z, 10);
    cyl(t, 0.1, 0.1, 0.5, 'oak', X, Y + 0.05, Z, 8);
    cyl(t, 0.25, 0.25, 0.4, 'crimson', X, Y + 0.1, Z, 10);
    cyl(t, 0.3, 0.3, 0.05, 'walnut', X, Y + 0.5, Z, 10);
  },
};

/** The hero ware of a stall, baked into its mesh (nothing for a stall without one). */
export function stallHero(t: T, id: StallId): void {
  HERO[id]?.(t);
}
