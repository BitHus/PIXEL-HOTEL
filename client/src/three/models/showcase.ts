// C5 SHOWCASE PIECES (docs/PLAN-WAVE-C.md C5): the Curio Shelf and the Best-Catch Plaque, two wall pieces (+ RB4 the Jewel Plinth, floor) in the chunky language of
// models/chunky*.ts and market6.ts (fat rounded parts, warm woods, brass, light from the top-left, no black). The THINGS they show are not
// part of the model: room/showcase3d.ts draws them at SHOWCASE_SPOTS (model space), so the merged room batch never has to change.
// Footprints and heights match shared/data/furniture.json (curio_shelf 64 x 8 px, 40 high; best_catch_plaque 48 x 6 px, 34 high).
import type * as THREE from 'three';
import { brass, bx, cy, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot, ex } from './chunky2.ts';

const WALL = -0.06;

// ---- CURIO SHELF (wall, 64 px): a walnut back with an arched crown, three oak cubbies, a brass tag under each ----
const SHELF_LEDGE = 0.2;
const SHELF_X = [-0.6, 0, 0.6] as const;

function curioShelf(g: THREE.Group, w: number): void {
  const W = w * 0.94;
  // Back board and the arched crown (a flat half-moon on top, a brass knob).
  rb(g, W, 0.97, 0.07, 'walnut', 0, 0.06, WALL + 0.035, 0.03);
  const arch: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (i / 10);
    arch.push([Math.cos(a) * W * 0.3, Math.sin(a) * 0.2]);
  }
  ex(g, arch, 0.05, 'walnut', 0, 1.03, WALL + 0.012, 0.02);
  sph(g, 0.05, brass(), 0, 1.3, WALL + 0.05);
  // Floor ledge (fat, overhanging), top board, two side walls and two dividers: three cubbies.
  rb(g, W + 0.08, 0.1, 0.3, 'oak', 0, SHELF_LEDGE - 0.1, 0.11, 0.035);
  rb(g, W + 0.04, 0.08, 0.26, 'oak', 0, 1.0, 0.09, 0.03);
  for (const x of [-W / 2 + 0.04, W / 2 - 0.04]) rb(g, 0.08, 0.82, 0.26, 'oak', x, SHELF_LEDGE, 0.08, 0.03);
  for (const x of [-0.3, 0.3]) rb(g, 0.05, 0.78, 0.2, 'tan', x, SHELF_LEDGE, 0.075, 0.02);
  // A soft green felt on each cubby floor (the things stand on it) and a small brass tag on the ledge front.
  for (const x of SHELF_X) {
    rb(g, 0.48, 0.025, 0.2, 'forest', x, SHELF_LEDGE, 0.06, 0.01);
    bx(g, 0.16, 0.06, 0.02, brass(), x, SHELF_LEDGE - 0.08, 0.265, 0);
  }
  // Two little brackets under the ledge.
  for (const x of [-W * 0.32, W * 0.32]) {
    const b: [number, number][] = [[0, 0], [0.22, 0], [0, -0.2]];
    const m = ex(g, b, 0.05, 'oak', x - 0.025, SHELF_LEDGE - 0.1, WALL + 0.07, 0.012);
    m.rotation.y = -Math.PI / 2;
  }
}

// ---- BEST-CATCH PLAQUE (wall, 48 px): an oval oak board with a walnut rim, two brass pins, a brass name plate ----
const PLAQUE_FISH_Y = 0.62;
const PLAQUE_TEXT_Y = 0.2;

function plaque(g: THREE.Group, w: number): void {
  const R = w * 0.46;
  const oval = (rx: number, ry: number): [number, number][] => Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * Math.PI * 2) * rx, Math.sin((i / 20) * Math.PI * 2) * ry] as [number, number]);
  ex(g, oval(R, 0.46), 0.08, 'walnut', 0, 0.56, WALL + 0.01, 0.03);
  ex(g, oval(R * 0.88, 0.39), 0.05, 'oak', 0, 0.56, WALL + 0.09, 0.02);
  // A darker water band behind the fish (where it is mounted).
  ex(g, oval(R * 0.66, 0.16), 0.02, 'navy', 0, PLAQUE_FISH_Y, WALL + 0.155, 0.01);
  // Two brass pins the fish hangs on.
  for (const x of [-0.18, 0.18]) cy(g, 0.025, 0.025, 0.12, brass(), x, PLAQUE_FISH_Y - 0.06, WALL + 0.2, 6).rotation.x = Math.PI / 2;
  // The name plate: a brass bar with two dots, below the fish (room/showcase3d.ts writes the record on it).
  rb(g, 0.62, 0.16, 0.03, brass(), 0, PLAQUE_TEXT_Y - 0.08, WALL + 0.15, 0.015);
  for (const x of [-0.27, 0.27]) dot(g, 0.016, 'walnut', x, PLAQUE_TEXT_Y, WALL + 0.168);
  // Hanging cord to a nail on top (reads as hung, not glued).
  rod(g, [-0.14, 1.0, WALL + 0.05], [0, 1.12, WALL + 0.03], 0.012, 'tan', 4);
  rod(g, [0.14, 1.0, WALL + 0.05], [0, 1.12, WALL + 0.03], 0.012, 'tan', 4);
  disc(g, 0.03, 0.03, 'steel', 0, 1.12, WALL + 0.05, 8);
}

// ---- RB4 JEWEL PLINTH (floor, 32 px, 44 high): a pale stone foot, a fluted column, a gilt-rimmed cap with a crimson cushion ----
// The jewel itself floats above the cushion and turns slowly (room/showcase3d.ts, the block's own gem look).
const PLINTH_TOP = 0.98;

function jewelPlinth(g: THREE.Group, w: number): void {
  const W = w * 0.8;
  // Stepped foot (two stone slabs), a fluted column (a round shaft + four pale ribs), the cap slab with a gold rim.
  rb(g, W, 0.12, W, 'silver', 0, 0, 0, 0.03);
  rb(g, W * 0.82, 0.1, W * 0.82, 'cream', 0, 0.12, 0, 0.03);
  cy(g, W * 0.24, W * 0.28, 0.56, 'cream', 0, 0.22, 0, 12);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rb(g, 0.06, 0.52, 0.06, 'silver', Math.cos(a) * W * 0.26, 0.24, Math.sin(a) * W * 0.26, 0.02);
  }
  rb(g, W * 0.78, 0.1, W * 0.78, 'cream', 0, 0.78, 0, 0.03);
  rb(g, W * 0.86, 0.04, W * 0.86, brass(), 0, 0.88, 0, 0.015);
  // A small crimson cushion the jewel hovers over, gold buttons at its corners.
  rb(g, W * 0.5, 0.08, W * 0.5, 'crimson', 0, 0.9, 0, 0.035);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) sph(g, 0.03, brass(), x * W * 0.22, PLINTH_TOP, z * W * 0.22);
}

/** C5: where a showcase piece's things go, in model space (x, y = bottom of the thing, z = in front of the wall). */
export const SHOWCASE_SPOTS: Record<string, readonly { x: number; y: number; z: number }[]> = {
  curio_shelf: SHELF_X.map((x) => ({ x, y: SHELF_LEDGE + 0.03, z: 0.07 })),
  best_catch_plaque: [{ x: 0, y: PLAQUE_FISH_Y, z: WALL + 0.27 }],
  jewel_plinth: [{ x: 0, y: PLINTH_TOP + 0.12, z: 0 }],
};
/** C5: the plaque's name plate middle (model space) for the record text. */
export const PLAQUE_TEXT_SPOT = { x: 0, y: PLAQUE_TEXT_Y, z: WALL + 0.185, w: 0.56, h: 0.12 };

/** C5 showcase pieces by furniture type id. */
export const SHOWCASE_MODELS: Record<string, Build> = {
  curio_shelf: (g, w) => curioShelf(g, w),
  best_catch_plaque: (g, w) => plaque(g, w),
  jewel_plinth: (g, w) => jewelPlinth(g, w),
};
