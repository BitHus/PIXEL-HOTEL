// CS7 SQUARE EVENTS in 3D (docs/PLAN-CASTLE-SQUARE.md 5.6): the festival dressing of the castle square, from SquareView.festival (shared
// squareFestival.ts: the event calendar picks it; ?season=midwinter shows it any day). Looks only, no rules.
// COST: the garlands, bulbs, the dressed pine, the snow caps and the festival board are kit meshes added to the square's static TEMPLATE
// (squareWorld3d.ts), so they bake into its one solid + one glow mesh: 0 extra draw calls. The festival board's words are one more row of
// the stalls' sign atlas (stalls3d.ts): 0 extra calls. Falling snow is the realm's Points object (realm/snowfall3d.ts): +1 call, only
// with Effects Full and motion not reduced. About 2k baked triangles while a festival is on (squareTris.test.ts keeps the whole square under budget).
// The square world is built by world.ts from the room alone, so square3d.ts sets the festival here BEFORE the room is shown.
import * as THREE from 'three';
import { festivalSwags, fountainRect, SQUARE_BOARD_CELL, STALLS, STALL_W, type PaletteName, type SquareFestival } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../kit.ts';

let current: SquareFestival | null = null;

/** square3d.ts: the festival of the visit about to be shown (null = the plain square). */
export function setSquareFestival(f: SquareFestival | null): void {
  current = f;
}

/** squareWorld3d.ts / stalls3d.ts: the festival of the visit being built. */
export function squareFestival(): SquareFestival | null {
  return current;
}

/** One pine swag with bulbs: pine pieces along a sagging curve, a bulb under every second piece (glow, baked into the glow mesh). */
function swag(t: THREE.Object3D, f: SquareFestival, x0: number, x1: number, z: number, y: number, sag: number, seed: number): void {
  const step = 0.5;
  const n = Math.max(2, Math.ceil((x1 - x0) / step));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = x0 + (x1 - x0) * u;
    const yy = y - Math.sin(u * Math.PI) * sag;
    box(t, step + 0.04, 0.14, 0.14, i % 2 ? f.garland[0] : f.garland[1], x, yy - 0.065, z, 0);
    if (i % 2 === 0) {
      const bulb = f.bulbs[(i / 2 + seed) % f.bulbs.length] as PaletteName;
      box(t, 0.08, 0.1, 0.08, mat(bulb, 1.6), x, yy - 0.18, z + 0.03, 0);
    }
  }
}

/** A small dressed pine (three cones, bulbs, a star) standing in a flower bed at (x, z) cells. */
function pine(t: THREE.Object3D, f: SquareFestival, x: number, z: number): void {
  cyl(t, 0.07, 0.09, 0.3, 'walnut', x, 0.2, z, 6);
  const tiers: [number, number, number][] = [[0.62, 0.5, 0.42], [0.46, 0.45, 0.82], [0.3, 0.42, 1.18]];
  tiers.forEach(([r, h, y], k) => cyl(t, 0.02, r, h, k % 2 ? f.garland[1] : f.garland[0], x, y, z, 8));
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const y = 0.5 + (k / 8) * 0.95;
    const r = 0.5 - (k / 8) * 0.34;
    box(t, 0.08, 0.08, 0.08, mat(f.bulbs[k % f.bulbs.length] as PaletteName, 1.6), x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0);
  }
  box(t, 0.16, 0.16, 0.06, mat('gold', 1.8), x, 1.6, z, 0);
}

/** The festival board on the fountain's front rim (TOWN MAP slice 1; it hung on the well's roof before): two tall posts standing on the rim,
 * a board (its words are the stalls' sign atlas row), pine ends. */
function board(t: THREE.Object3D, f: SquareFestival, x: number, z: number): void {
  for (const sx of [-0.7, 0.7]) box(t, 0.07, 2.3, 0.07, 'walnut', x + sx, 0.55, z, 0);
  box(t, 1.62, 0.5, 0.05, 'walnut', x, 2.72, z - 0.03, 0);
  for (const sx of [-0.88, 0.88]) {
    box(t, 0.2, 0.2, 0.12, f.garland[0], x + sx, 2.86, z, 0);
    box(t, 0.07, 0.08, 0.07, mat(f.bulbs[0] as PaletteName, 1.6), x + sx, 2.8, z + 0.08, 0);
  }
}

/** Snow caps on the tops the camera sees: the wall walk, the stall canopies, the lamp heads, the notice board roof, the fountain's rim. */
function snowCaps(t: THREE.Object3D, w: number, wallH: number, lamps: readonly { x: number; z: number }[]): void {
  // TM3: one cap per half of the wall, so each lies inside one quadrant mesh (squareQuadrants.ts).
  for (const s of [-1, 1]) box(t, w / 2 + 3.1, 0.05, 1.0, 'white', w / 2 + s * (w / 4 + 1.55), wallH + 0.16, -0.52, 0);
  // Stall canopies: the same lean-to the stripes follow (stalls3d.ts AWNING_BACK 2.75 / AWNING_FRONT 2.3 / AWNING_EDGE 0.86).
  const depth = 0.86 + 0.15;
  const len = Math.hypot(depth, 2.75 - 2.3);
  const tilt = Math.atan2(2.75 - 2.3, depth);
  for (const s of STALLS) {
    const cap = box(t, STALL_W - 0.06, 0.05, len - 0.05, 'white', 0, 0, 0, 0);
    cap.position.set(s.cell.c + STALL_W / 2, (2.75 + 2.3) / 2 + 0.09, s.cell.r + depth / 2 - 0.08);
    cap.rotation.x = tilt;
  }
  for (const l of lamps) box(t, 0.36, 0.05, 0.36, 'white', l.x, 2.47, l.z, 0);
  box(t, 1.95, 0.05, 0.46, 'white', SQUARE_BOARD_CELL.col + 1, 2.0, SQUARE_BOARD_CELL.row + 0.75, 0);
  const fr = fountainRect();
  if (fr) cyl(t, 1.97, 1.97, 0.04, 'white', fr.c + fr.w / 2, 0.6, fr.r + fr.h / 2, 8);
}

/** Adds the festival's dressing to the square's static template `t` (world units = cells). Baked with it by squareWorld3d.ts. */
export function dressSquare(t: THREE.Object3D, f: SquareFestival, w: number, wallH: number, lamps: readonly { x: number; z: number }[]): void {
  festivalSwags().forEach((s, i) => swag(t, f, s.x0, s.x1, s.z, s.y, s.sag, i));
  if (f.tree) pine(t, f, f.tree.col + 0.5, f.tree.row + 0.5);
  board(t, f, f.sign.col, f.sign.row - 0.25);
  if (f.snow) snowCaps(t, w, wallH, lamps);
}

/** The festival board's plane: where the stalls' sign atlas row is drawn (stalls3d.ts). World units. */
export function festivalSignPose(f: SquareFestival): { x: number; y: number; z: number; w: number; h: number } {
  return { x: f.sign.col, y: 2.97, z: f.sign.row - 0.25 + 0.01, w: 1.5, h: 0.4 };
}
