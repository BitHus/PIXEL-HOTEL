// 3D furniture ROUND 2 (artist 2 Dec, docs/ART-FURNITURE-3D.md): shelving, thin-leg tables, benches, small surface props, wall pieces,
// the renown gifts, the 16 claw prizes (real plush toys and toys, no cubes or flat cards) and the old rod builds. Same rules as round 1
// (models/chunky.ts): fat rounded parts, 3 tones, no black surfaces, props at 1.3x. Ids, footprints, surface heights unchanged.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat, matLook } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, iron, ring, rod, type Build, type C } from './common.ts';
import { fatBarrel, fatCandle, legs, rb, sph, tankard } from './chunky.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const m = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);

/** A flat outline (x, y points) extruded toward +z with a soft bevel: stars, moons, shields, pennants. (x, y, z) = its origin. */
export function ex(p: THREE.Object3D, pts: readonly (readonly [number, number])[], depth: number, c: C, x = 0, y = 0, z = 0, bevel = 0.025): THREE.Mesh {
  const shape = new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(px, py)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
  const mesh = new THREE.Mesh(geo, m(c));
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}

/** A small low-poly ball (eyes, knobs, beads): 40 triangles instead of 120. */
export function dot(p: THREE.Object3D, r: number, c: C, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 4), m(c));
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}

export const starPts = (R: number, r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI / 2 + (i * Math.PI) / 5;
  const k = i % 2 ? r : R;
  return [Math.cos(a) * k, Math.sin(a) * k] as [number, number];
});

function moonPts(R: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const a = 0.7 + (i / 10) * (Math.PI * 2 - 1.4); out.push([Math.cos(a) * R, Math.sin(a) * R]); }
  for (let i = 10; i >= 0; i--) { const a = 1.25 + (i / 10) * (Math.PI * 2 - 2.5); out.push([R * 0.42 + Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74]); }
  return out;
}

/** A lying cylinder along x (y = its centre). */
export function cyX(p: THREE.Object3D, r: number, len: number, c: C, x: number, y: number, z: number, sides = 10): THREE.Mesh {
  const mesh = cy(p, r, r, len, c, 0, 0, 0, sides);
  mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

/** A disc facing +z (wall faces, shields, dials); (x, y, z) = its centre. */
export function disc(p: THREE.Object3D, r: number, t: number, c: C, x: number, y: number, z: number, sides = 16): THREE.Mesh {
  const mesh = cy(p, r, r, t, c, 0, 0, 0, sides);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

/** Fat books from x0 to x1 standing on y. */
function fatBooks(p: THREE.Object3D, x0: number, x1: number, y: number, z: number, d: number, hMax: number, seed = 1): void {
  const cols: PaletteName[] = ['crimson', 'forest', 'navy', 'sand', 'plum', 'rust', 'cream', 'gold'];
  let x = x0;
  let s = seed * 7919 + 13;
  while (x < x1 - 0.1) {
    s = (s * 16807) % 2147483647;
    const bw = Math.min(0.11 + (s % 4) * 0.02, x1 - x);
    const bh = hMax * (0.72 + ((s >> 3) % 4) * 0.09);
    bx(p, bw, bh, d, cols[s % cols.length]!, x + bw / 2, y, z, 0);
    x += bw + 0.012;
  }
}

/** A fat jar with a lid. */
function jar(p: THREE.Object3D, x: number, y: number, z: number, fill: PaletteName, r = 0.11, h = 0.24): void {
  cy(p, r, r * 0.92, h, fill, x, y, z, 10);
  cy(p, r * 1.05, r * 1.05, 0.05, 'tan', x, y + h, z, 10);
}

// ---------- 1. shelving ----------

/** A chunky open shelf unit: fat sides, a dark back, a light cap. fill(y, i) dresses shelf i (bottom first). Front edge at z = 0.2. */
function unit(g: THREE.Group, w: number, h: number, shelves: number, wood: PaletteName, cap: PaletteName, fill: (y: number, i: number) => void): void {
  rb(g, w - 0.02, 0.12, 0.64, 'walnut', 0, 0, -0.1, 0.03);
  // TESTER 21 DEC #6: seen from behind (the shelf stands free in the hall) the dark walnut back was one black slab: oak planks with seams.
  rb(g, w * 0.92, h - 0.1, 0.06, 'oak', 0, 0.06, -0.37, 0.02);
  for (let i = 1; i < 5; i++) bx(g, 0.02, h - 0.22, 0.02, 'walnut', -w * 0.46 + i * w * 0.184, 0.12, -0.41, 0);
  // 21 Dec look round (point 10): two walnut battens across the back (top and bottom) so a free-standing shelf has a silhouette from behind.
  for (const y of [0.22, h - 0.3]) rb(g, w * 0.9, 0.12, 0.05, 'walnut', 0, y, -0.4, 0.02);
  for (const s of [-1, 1]) rb(g, 0.14, h, 0.62, wood, s * (w / 2 - 0.07), 0, -0.1, 0.05);
  rb(g, w + 0.08, 0.13, 0.7, cap, 0, h - 0.02, -0.1, 0.055, 2);
  rb(g, w + 0.1, 0.035, 0.1, 'tan', 0, h - 0.02, -0.4, 0.015);
  const step = (h - 0.14) / shelves;
  for (let i = 0; i < shelves; i++) {
    const y = 0.12 + i * step;
    if (i > 0) rb(g, w * 0.9, 0.07, 0.58, wood, 0, y - 0.07, -0.1, 0.025);
    fill(y, i);
  }
}

function bookshelf(g: THREE.Group, w: number): void {
  const W = w * 0.96;
  unit(g, W, 1.75, 3, 'oak', 'clay', (y, i) => {
    fatBooks(g, -W / 2 + 0.16, i === 1 ? W * 0.08 : W / 2 - 0.16, y, -0.08, 0.4, 0.4, i * 7 + 3);
    if (i === 1) { cy(g, 0.13, 0.1, 0.16, 'cream', W * 0.26, y, -0.08, 10); sph(g, 0.1, 'cream', W * 0.26, y + 0.2, -0.08); }
  });
  cy(g, 0.15, 0.11, 0.17, 'clay', W * 0.25, 1.86, -0.1, 10);
  sph(g, 0.15, 'green', W * 0.25, 2.1, -0.1);
  sph(g, 0.09, 'lime', W * 0.3, 2.22, -0.06);
}

function shelf(g: THREE.Group, w: number): void {
  const W = w * 0.96;
  unit(g, W, 2.0, 3, 'oak', 'clay', (y, i) => {
    if (i === 0) for (const x of [-0.42, 0.42]) sph(g, 0.2, 'sand', x * W / 2 * 1.3, y + 0.15, -0.06).scale.set(1.15, 0.72, 0.95);
    else if (i === 1) for (const x of [-0.56, -0.19, 0.19, 0.56]) tankard(g, x * W / 2, y, -0.06, x > 0 ? 'oak' : 'clay', false);
    else for (const [x, c] of [[-0.5, 'crimson'], [0, 'butter'], [0.5, 'green']] as const) jar(g, x * W / 2, y, -0.06, c, 0.14, 0.26);
  });
}

function pantry(g: THREE.Group, w: number): void {
  // Lower cupboard with two fat doors, open shelves above with jars, a sack and a loaf, herbs under the cap.
  rb(g, w * 0.96, 0.8, 0.68, 'oak', 0, 0, -0.06, 0.05);
  rb(g, w, 0.11, 0.76, 'clay', 0, 0.76, -0.06, 0.05, 2);
  for (const s of [-1, 1]) {
    rb(g, w * 0.42, 0.56, 0.08, 'clay', s * w * 0.235, 0.12, 0.27, 0.05);
    dot(g, 0.045, brass(), s * 0.09, 0.44, 0.33);
    rb(g, 0.14, 1.06, 0.52, 'oak', s * (w / 2 - 0.08), 0.85, -0.14, 0.05);
  }
  rb(g, w * 0.92, 1.02, 0.06, 'oak', 0, 0.85, -0.37, 0.02);
  // K1 22 DEC: the back is a planked cupboard back, never a bare panel: boards in two browns, two dark battens over them, and on a peg a flour
  // sack and a string of onions (all within the footprint).
  for (let i = 0; i < 6; i++) bx(g, w * 0.147, 1.72, 0.03, i % 2 ? 'tan' : 'oak', -w * 0.3875 + i * w * 0.155, 0.08, -0.405, 0);
  for (const y of [0.3, 1.46]) rb(g, w * 0.94, 0.14, 0.05, 'walnut', 0, y, -0.435, 0.02);
  bx(g, 0.3, 0.06, 0.08, brass(), -w * 0.2, 1.36, -0.45, 0);
  sph(g, 0.24, 'sand', -w * 0.2, 0.98, -0.44).scale.set(1, 1.2, 0.24);
  sph(g, 0.1, 'cream', -w * 0.2, 1.3, -0.44).scale.set(1, 0.9, 0.5);
  for (let i = 0; i < 4; i++) sph(g, 0.085, i % 2 ? 'clay' : 'orange', w * 0.24 + (i % 2 ? 0.05 : -0.05), 1.32 - i * 0.14, -0.45).scale.z = 0.55;
  // The ends: a cross batten on each side.
  for (const s of [-1, 1]) for (const y of [0.16, 0.58]) bx(g, 0.03, 0.12, 0.56, 'walnut', s * (w * 0.48 + 0.005), y, -0.06, 0);
  rb(g, w * 0.88, 0.07, 0.48, 'oak', 0, 1.3, -0.14, 0.025);
  rb(g, w + 0.04, 0.13, 0.6, 'clay', 0, 1.86, -0.14, 0.055, 2);
  for (const [x, c] of [[-0.58, 'lime'], [-0.3, 'orange'], [-0.02, 'butter']] as const) jar(g, x, 0.87, -0.1, c, 0.12, 0.22);
  sph(g, 0.22, 'sand', 0.45, 1.05, -0.12).scale.set(1, 0.9, 0.85);
  sph(g, 0.07, 'tan', 0.45, 1.27, -0.12);
  sph(g, 0.17, 'tan', -0.42, 1.48, -0.12).scale.set(1.25, 0.7, 0.9);
  for (const [x, c] of [[0.22, 'crimson'], [0.55, 'green']] as const) jar(g, x, 1.37, -0.1, c, 0.12, 0.22);
  for (const [x, c] of [[-0.5, 'green'], [-0.15, 'rust'], [0.2, 'forest'], [0.52, 'butter']] as const) cy(g, 0.035, 0.1, 0.24, c, x, 1.6, 0.1, 7);
}

function wineRack(g: THREE.Group, w: number): void {
  const W = w * 0.94;
  rb(g, W, 0.12, 0.66, 'walnut', 0, 0, -0.08, 0.03);
  rb(g, W, 1.82, 0.6, 'oak', 0, 0.1, -0.08, 0.05);
  rb(g, W + 0.08, 0.13, 0.7, 'clay', 0, 1.88, -0.08, 0.055, 2);
  const cols = 4;
  const rows = 4;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = -W * 0.36 + (i * W * 0.72) / (cols - 1);
    const y = 0.4 + j * 0.42;
    disc(g, 0.16, 0.03, 'walnut', x, y, 0.215, 12);
    if ((i + j * 2) % 7 === 3) continue;
    disc(g, 0.115, 0.1, (i + j) % 3 ? 'crimson' : 'forest', x, y, 0.262, 10);
    disc(g, 0.055, 0.06, 'cream', x, y, 0.332, 8);
  }
}

function displayCase(g: THREE.Group, w: number): void {
  rb(g, w * 0.94, 0.86, 0.72, 'oak', 0, 0, -0.04, 0.05);
  for (const x of [-w / 4, w / 4]) {
    rb(g, w * 0.4, 0.58, 0.08, 'tan', x, 0.14, 0.29, 0.05);
    dot(g, 0.04, brass(), x, 0.44, 0.35);
  }
  rb(g, w * 0.98, 0.1, 0.78, 'tan', 0, 0.84, -0.04, 0.045, 2);
  bx(g, w * 0.9, 0.7, 0.64, glass('dusk', 0.3), 0, 0.94, -0.04, 0);
  for (const z of [-0.36, 0.28]) for (const x of [-0.25, 0.25]) bx(g, 0.026, 0.69, 0.026, 'dusk', x, 0.94, z, 0);
  bx(g, 0.024, 0.14, 0.01, 'cream', -0.75, 1.43, 0.286, 0).rotation.z = -0.45;
  for (const s of [-1, 1]) for (const z of [-0.35, 0.27]) rb(g, 0.08, 0.72, 0.08, brass(), s * w * 0.45, 0.93, z, 0.02);
  rb(g, w * 0.98, 0.11, 0.78, 'oak', 0, 1.63, -0.04, 0.05, 2);
  // Three fat treasures: a red gem ball, a brass cup, a blue box with a pearl.
  sph(g, 0.15, 'crimson', -0.48, 1.09, -0.04);
  cy(g, 0.13, 0.07, 0.2, brass(), 0, 1.06, -0.04, 10);
  cy(g, 0.1, 0.12, 0.12, brass(), 0, 0.94, -0.04, 10);
  rb(g, 0.3, 0.2, 0.26, 'navy', 0.48, 0.94, -0.04, 0.05);
  sph(g, 0.09, 'cream', 0.48, 1.2, -0.04);
}

function glassCabinet(g: THREE.Group, w: number, d: number): void {
  // 1 x 2 cells: the long side runs along z.
  rb(g, w * 0.94, 0.32, d * 0.92, 'oak', 0, 0, 0, 0.06);
  bx(g, w * 0.84, 1.56, d * 0.84, glass('pine', 0.21), 0, 0.32, 0, 0);
  bx(g, 0.012, 0.15, 0.025, 'cream', w * 0.42 + 0.007, 1.64, 0.59, 0).rotation.x = 0.45;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, 0.11, 1.6, 0.11, 'oak', sx * w * 0.42, 0.3, sz * d * 0.43, 0.035);
  for (const y of [0.84, 1.34]) {
    bx(g, w * 0.82, 0.04, d * 0.82, glass('pine', 0.21), 0, y, 0, 0);
    for (const s of [-1, 1]) bx(g, 0.03, 0.045, d * 0.85, 'dusk', s * w * 0.42, y - 0.002, 0, 0);
  }
  rb(g, w * 0.98, 0.14, d * 0.96, 'tan', 0, 1.88, 0, 0.06, 2);
  rb(g, w * 0.6, 0.12, d * 0.3, 'oak', 0, 2.0, 0, 0.05);
  for (const [y, z, c] of [[0.32, -0.42, 'crimson'], [0.32, 0.38, 'gold'], [0.88, 0, 'sand'], [1.38, -0.32, 'plum'], [1.38, 0.32, 'cream']] as const) {
    cy(g, 0.11, 0.13, 0.26, c, 0, y, z, 10);
    sph(g, 0.07, c, 0, y + 0.3, z);
  }
}

// ---------- 2. tables ----------

function huntersTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.16, d * 0.94, 'oak', 0, 0.7, 0, 0.06, 2);
  for (const x of [-w / 2 + 0.22, w / 2 - 0.22]) for (const s of [-1, 1]) cy(g, 0.11, 0.085, 0.72, 'walnut', x, 0, s * (d / 2 - 0.19), 8);
  rb(g, w - 0.6, 0.1, 0.1, 'walnut', 0, 0.24, 0, 0.03);
  // A green cloth over the middle, a loaf and a tankard.
  bx(g, 0.56, 0.014, d * 0.95, 'forest', 0, 0.86, 0, 0);
  // Keep the hanging cloth and its raised trim clear of a bench end in the next cell.
  rb(g, 0.56, 0.22, 0.03, 'forest', 0, 0.65, d * 0.47 + 0.003, 0.014);
  bx(g, 0.6, 0.04, 0.025, 'gold', 0, 0.68, d * 0.47 + 0.012, 0);
  sph(g, 0.15, 'clay', -w / 2 + 0.5, 0.95, 0).scale.set(1.2, 0.75, 0.95);
  tankard(g, w / 2 - 0.45, 0.86, 0.05);
  // ICONS R12: the hunter's trophy in the middle of the cloth: a tan stag skull plate with two BIG cream antler racks (the bag icon).
  sph(g, 0.17, 'tan', 0, 0.97, -0.02).scale.set(0.9, 0.8, 1.1);
  const A = (x: number, y: number, z: number): [number, number, number] => [x * 1.4, 0.96 + (y - 0.96) * 1.4, z];
  for (const s of [-1, 1]) {
    rod(g, A(s * 0.07, 1.0, -0.04), A(s * 0.3, 1.3, -0.08), 0.06, 'cream', 6);
    rod(g, A(s * 0.3, 1.3, -0.08), A(s * 0.38, 1.58, -0.06), 0.052, 'cream', 6);
    rod(g, A(s * 0.2, 1.17, -0.06), A(s * 0.14, 1.42, -0.02), 0.045, 'cream', 6);
    rod(g, A(s * 0.32, 1.34, -0.08), A(s * 0.52, 1.42, -0.08), 0.045, 'cream', 6);
    for (const [x, y] of [[0.38, 1.58], [0.14, 1.42], [0.52, 1.42]] as const) dot(g, 0.055, 'cream', ...A(s * x, y, -0.06));
  }
}

function feastTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.15, d * 0.94, 'oak', 0, 0.71, 0, 0.06, 2);
  legs(g, w * 0.94, d * 0.9, 0.72, 0.2, 'walnut', 0.02);
  for (const s of [-1, 1]) rb(g, 0.18, 0.72, 0.18, 'walnut', 0, 0, s * (d / 2 - 0.13), 0.05);
  bx(g, w * 0.96, 0.014, d * 0.62, 'crimson', 0, 0.86, 0, 0);
  for (const s of [-1, 1]) bx(g, w * 0.98, 0.018, 0.05, 'gold', 0, 0.86, s * d * 0.29, 0);
  // Fewer, bigger: six plates, a roast on a silver dish, two candle sticks, two goblets.
  for (const x of [-1.3, 0, 1.3]) for (const s of [-1, 1]) cy(g, 0.17, 0.13, 0.035, 'cream', x === 0 ? s * 0.62 : x, 0.87, s * 0.5, 12);
  cy(g, 0.3, 0.22, 0.08, iron('silver'), 0, 0.87, 0, 14);
  sph(g, 0.2, 'rust', 0, 1.02, 0).scale.set(1.2, 0.8, 0.95);
  for (const x of [-0.9, 0.9]) {
    cy(g, 0.055, 0.075, 0.18, brass(), x, 0.87, 0, 8);
    fatCandle(g, x, 1.03, 0, 0.16);
  }
  for (const x of [-1.6, 1.6]) for (const s of [-1, 1]) {
    cy(g, 0.07, 0.035, 0.1, brass(), x, 0.95, s * 0.22, 8);
    cy(g, 0.03, 0.06, 0.09, brass(), x, 0.87, s * 0.22, 8);
  }
}

/** BIG-TAV-0 slice C (20 Dec): a honey-coloured oak table (tan top, oak apron and legs on walnut feet) with a gilt band round the top,
 *  not a solid butter-yellow slab. The honey pot stays. */
function honeyTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.96, 0.14, d * 0.9, 'tan', 0, 0.6, 0, 0.07, 2);
  rb(g, w * 0.97, 0.04, d * 0.91, 'gold', 0, 0.62, 0, 0.02);
  rb(g, w * 0.82, 0.1, d * 0.7, 'oak', 0, 0.52, 0, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.085, 0.11, 0.56, 'oak', sx * (w / 2 - 0.2), 0, sz * (d / 2 - 0.18), 10);
    cy(g, 0.12, 0.12, 0.06, 'walnut', sx * (w / 2 - 0.2), 0, sz * (d / 2 - 0.18), 10);
  }
  // A fat honey pot with a dipper.
  cy(g, 0.15, 0.13, 0.08, 'clay', 0.4, 0.74, 0, 12);
  cy(g, 0.17, 0.15, 0.08, 'clay', 0.4, 0.81, 0, 12);
  cy(g, 0.13, 0.17, 0.06, 'clay', 0.4, 0.88, 0, 12);
  cy(g, 0.11, 0.11, 0.02, 'gold', 0.4, 0.935, 0, 12);
  rod(g, [0.42, 0.93, 0], [0.56, 1.14, 0.04], 0.028, 'oak', 6);
  dot(g, 0.05, 'gold', 0.42, 0.95, 0);
}

function plankTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.96, 0.14, d * 0.96, 'oak', 0, 0.68, 0, 0.06, 2);
  for (const z of [-d * 0.24, 0, d * 0.24]) bx(g, w * 0.9, 0.008, 0.024, 'walnut', 0, 0.82, z, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, 0.2, 0.7, 0.2, 'walnut', sx * (w / 2 - 0.22), 0, sz * (d / 2 - 0.22), 0.06);
  for (const s of [-1, 1]) rb(g, w * 0.7, 0.1, 0.1, 'walnut', 0, 0.2, s * (d / 2 - 0.22), 0.03);
  bx(g, 0.7, 0.012, 0.5, 'cream', 0, 0.82, 0, 0);
}

function caskTable(g: THREE.Group): void {
  fatBarrel(g, 0, 0, 0, 0.95, 'oak', iron('steel'), 'tan', false);
  cy(g, 0.47, 0.47, 0.08, 'clay', 0, 0.86, 0, 16);
  fatCandle(g, -0.12, 0.94, -0.1, 0.14);
}

/** ICONS R12: a coffin outline (x = length, y = width): narrow head and foot, wide shoulders a third from the head end. */
const coffinPts = (L: number, W: number): [number, number][] => [[-L / 2, -W * 0.3], [-L / 2 + L * 0.3, -W / 2], [L / 2, -W * 0.34], [L / 2, W * 0.34], [-L / 2 + L * 0.3, W / 2], [-L / 2, W * 0.3]];

function coffinTable(g: THREE.Group, w: number, d: number): void {
  // ICONS R12: the top IS a coffin (six-sided lid, plum inlay, gold cross; it read as a plain table). Lid top stays 0.72 (OUTDOOR_SURFACES).
  const body = ex(g, coffinPts(w * 0.94, d * 0.86), 0.12, 'dusk', 0, 0.56, 0, 0.03);
  body.rotation.x = -Math.PI / 2;
  const lid = ex(g, coffinPts(w * 0.78, d * 0.64), 0.02, 'plum', 0, 0.69, 0, 0.01);
  lid.rotation.x = -Math.PI / 2;
  bx(g, 0.12, 0.03, 0.4, 'gold', -w * 0.16, 0.715, 0, 0);
  bx(g, 0.36, 0.03, 0.12, 'gold', -w * 0.16, 0.716, 0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(g, 0.08, 0.12, 0.56, 'night', sx * (w / 2 - 0.22), 0, sz * (d / 2 - 0.2), 8);
  for (const sx of [-1, 1]) sph(g, 0.06, iron('steel'), sx * w * 0.3, 0.63, d * 0.44);
}

function stallTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.96, 0.14, d * 0.62, 'sand', 0, 0.68, d * 0.1, 0.055);
  rb(g, w * 0.92, 0.62, 0.1, 'oak', 0, 0.08, d * 0.36, 0.04);
  for (let i = 0; i < 3; i++) rb(g, w * 0.26, 0.4, 0.04, 'clay', (i - 1) * w * 0.3, 0.2, d * 0.41, 0.03);
  for (const s of [-1, 1]) for (const z of [d * 0.38, -d * 0.4]) rb(g, 0.13, z > 0 ? 1.86 : 2.2, 0.13, 'oak', s * (w / 2 - 0.1), 0, z, 0.04);
  for (let i = 0; i < 4; i++) {
    const s = rb(g, w / 4 + 0.01, 0.09, d * 0.98, i % 2 ? 'cream' : 'crimson', -w / 2 + (w / 4) * (i + 0.5), 1.98, -0.02, 0.04);
    s.rotation.x = 0.16;
    bx(g, w / 4 - 0.02, 0.18, 0.05, i % 2 ? 'cream' : 'crimson', -w / 2 + (w / 4) * (i + 0.5), 1.72, d * 0.48, 0);
  }
  for (const [x, c] of [[-1, 'orange'], [-0.62, 'red'], [-0.24, 'green'], [0.62, 'butter'], [1, 'plum']] as const) sph(g, 0.14, c, x * w * 0.4, 0.95, d * 0.12);
  rb(g, 0.46, 0.22, 0.32, 'tan', w * 0.07, 0.82, -0.02, 0.04);
}

// ---------- 3. benches ----------

/** D-TR1 waiting bench (3 x 1 cells, 3 places, seat top 0.52): a settle with a solid rounded back, fat arms and three red cushions. */
function waitingBench(g: THREE.Group, w: number): void {
  rb(g, w * 0.96, 0.14, 0.56, 'oak', 0, 0.32, 0.04, 0.06, 2);
  for (const x of [-w / 2 + 0.14, 0, w / 2 - 0.14]) rb(g, 0.16, 0.34, 0.5, 'walnut', x, 0, 0.04, 0.05);
  rb(g, w * 0.98, 0.66, 0.15, 'oak', 0, 0.5, -0.23, 0.1, 2);
  // BIG-TAV-0 slice D (20 Dec): madder crimson cushions on tan leather panels (were pure red on clay).
  for (let i = -1; i <= 1; i++) rb(g, w * 0.26, 0.34, 0.04, 'tan', (i * w) / 3.15, 0.66, -0.15, 0.03);
  for (const s of [-1, 1]) {
    rb(g, 0.15, 0.38, 0.56, 'walnut', s * (w / 2 - 0.075), 0.4, 0.04, 0.06);
    sph(g, 0.08, brass(), s * (w / 2 - 0.075), 0.8, 0.28);
  }
  for (let i = -1; i <= 1; i++) rb(g, w * 0.27, 0.08, 0.42, 'crimson', (i * w) / 3.15, 0.44, 0.08, 0.04);
}

function vineBench(g: THREE.Group, w: number): void {
  // ICONS R12: a real oak bench (seat, two slab ends, a low back; it read as a green caterpillar) with the vine growing ALONG the back
  // rail and down one end, leaves and three rose blooms. Seat top 0.4 as before.
  rb(g, w * 0.96, 0.14, 0.54, 'oak', 0, 0.26, 0.02, 0.06, 2);
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) rb(g, 0.17, 0.28, 0.44, 'walnut', x, 0, 0.02, 0.06);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) rb(g, 0.13, 0.5, 0.13, 'walnut', x, 0.38, -0.2, 0.05);
  rb(g, w * 0.96, 0.24, 0.12, 'tan', 0, 0.66, -0.2, 0.06, 2);
  cyX(g, 0.045, w * 0.92, 'forest', 0, 0.92, -0.16, 6);
  for (let i = 0; i < 7; i++) {
    const x = -w * 0.44 + (i * w * 0.88) / 6;
    sph(g, 0.1 + (i % 3) * 0.02, i % 2 ? 'lime' : 'green', x, 0.93 + (i % 2) * 0.04, -0.14).scale.set(1, 0.75, 0.8);
  }
  for (const y of [0.5, 0.68]) sph(g, 0.09, 'green', w / 2 - 0.12, y, -0.08).scale.set(0.8, 1, 0.8);
  for (const x of [-0.62, 0.12, 0.7]) sph(g, 0.075, 'rose', x * w / 2, 1.02, -0.06);
}

function driftwoodBench(g: THREE.Group, w: number): void {
  for (const x of [-w / 2 + 0.32, w / 2 - 0.32]) sph(g, 0.26, 'slate', x, 0.12, 0).scale.set(1, 0.75, 0.95);
  const log = cyX(g, 0.21, w * 0.94, 'tan', 0, 0.34, 0, 10);
  log.scale.set(1, 1, 0.85);
  for (const s of [-1, 1]) cyX(g, 0.15, 0.02, 'sand', s * w * 0.472, 0.34, 0, 10).scale.set(1, 1, 0.85);
  bx(g, w * 0.78, 0.03, 0.26, 'sand', 0, 0.52, 0, 0);
  rod(g, [w * 0.3, 0.42, 0.1], [w * 0.4, 0.7, 0.18], 0.05, 'tan', 6);
  sph(g, 0.07, 'forest', w * 0.4, 0.74, 0.18);
}

// ---------- 4. small surface props (one fat shape each) ----------

function diceCup(g: THREE.Group): void {
  cy(g, 0.17, 0.14, 0.3, 'oak', -0.1, 0, -0.02, 12);
  cy(g, 0.18, 0.18, 0.05, 'walnut', -0.1, 0.27, -0.02, 12);
  cy(g, 0.175, 0.175, 0.05, 'walnut', -0.1, 0.04, -0.02, 12);
  // ICONS R12: two 1.3x dice WITH pips on the top and the two faces the camera sees (cheap flat squares, not balls).
  const pips: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] };
  for (const [x, z, r, top, front, side] of [[0.2, 0.12, 0.3, 5, 3, 2], [0.26, -0.16, 0.9, 3, 1, 5]] as const) {
    const die = new THREE.Group();
    die.position.set(x, 0, z);
    die.rotation.y = r;
    g.add(die);
    const s = 0.2;
    rb(die, s, s, s, 'cream', 0, 0, 0, 0.032, 2);
    const q = s * 0.27;
    for (const [a, b] of pips[top]!) bx(die, 0.038, 0.012, 0.038, 'crimson', a * q, s, b * q, 0);
    for (const [a, b] of pips[front]!) bx(die, 0.038, 0.038, 0.012, 'night', a * q, s / 2 - 0.019 + b * q, s / 2, 0);
    for (const [a, b] of pips[side]!) bx(die, 0.012, 0.038, 0.038, 'night', s / 2, s / 2 - 0.019 + b * q, a * q, 0);
  }
}

function musicBox(g: THREE.Group): void {
  rb(g, 0.6, 0.26, 0.44, 'oak', 0, 0, 0.02, 0.06, 2);
  rb(g, 0.5, 0.03, 0.34, 'crimson', 0, 0.25, 0.02, 0.01);
  const lid = rb(g, 0.6, 0.07, 0.44, 'clay', 0, 0, 0, 0.03);
  lid.rotation.x = -1.15;
  lid.position.set(0, 0.45, -0.26);
  rb(g, 0.2, 0.1, 0.03, brass(), 0, 0.1, 0.245, 0.012);
  // A little dancer on the cloth and a fat brass crank.
  cy(g, 0.07, 0.11, 0.14, 'rose', 0, 0.28, 0.04, 8);
  sph(g, 0.07, 'skin', 0, 0.48, 0.04);
  rod(g, [0.3, 0.13, 0.02], [0.42, 0.13, 0.02], 0.028, brass(), 6);
  rod(g, [0.42, 0.13, 0.02], [0.42, 0.27, 0.06], 0.028, brass(), 6);
  dot(g, 0.05, 'crimson', 0.42, 0.29, 0.06);
}

function emberLamp(g: THREE.Group): void {
  cy(g, 0.2, 0.24, 0.07, iron('dusk'), 0, 0, 0, 10);
  cy(g, 0.19, 0.17, 0.34, glass('orange', 0.45), 0, 0.07, 0, 10);
  sph(g, 0.11, glow('red', 1.8), 0, 0.18, 0);
  sph(g, 0.07, glow('orange', 2.2), 0.04, 0.27, 0.03);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rod(g, [Math.cos(a) * 0.19, 0.06, Math.sin(a) * 0.19], [Math.cos(a) * 0.19, 0.42, Math.sin(a) * 0.19], 0.028, iron('dusk'), 5);
  }
  cy(g, 0.08, 0.23, 0.12, iron('dusk'), 0, 0.41, 0, 10);
  const r = ring(g, 0.07, 0.025, iron('steel'), 0, 0.58, 0, 10);
  r.rotation.x = 0;
  fire(g, 0, 0.18, 0, 0.04, 1.8, 3.2);
}

/** A fat skull: round dome, jaw block, glowing or dark sockets. y = its bottom. */
export function skull(g: THREE.Group, x: number, y: number, z: number, r: number, eye: C = 'night'): void {
  sph(g, r, 'cream', x, y + r * 1.05, z).scale.set(1, 0.95, 1);
  rb(g, r * 1.15, r * 0.6, r * 1.0, 'cream', x, y, z + r * 0.18, r * 0.2);
  // ICONS R12: big dark sockets set into the face (they were pin dots inside the ball), a nose dot and a wide tooth line: a skull at 32 px.
  for (const s of [-1, 1]) dot(g, r * 0.3, eye, x + s * r * 0.38, y + r * 0.98, z + r * 0.9).scale.set(1, 1.1, 0.55);
  dot(g, r * 0.11, eye, x, y + r * 0.66, z + r * 0.94).scale.set(1, 1, 0.5);
  rb(g, r * 0.62, r * 0.12, 0.03, 'tan', x, y + r * 0.3, z + r * 0.69, 0.01);
}

function skullLamp(g: THREE.Group): void {
  cy(g, 0.24, 0.27, 0.06, iron('dusk'), 0, 0, 0, 10);
  skull(g, 0, 0.06, 0, 0.22, glow('orange', 2));
  cy(g, 0.055, 0.06, 0.12, 'cream', 0, 0.48, -0.02, 8);
  fire(g, 0, 0.6, -0.02, 0.06, 1.6, 3);
}

/** ICONS R12: a standing scallop shell facing +z: a fan with a scalloped rim (hinge at the bottom), raised ribs, two ear tabs. */
export function scallop(g: THREE.Group, x: number, y: number, z: number, R: number, c: C, rib: C, depth = 0.1): void {
  const pts: [number, number][] = [[0, 0]];
  const n = 7;
  for (let i = 0; i <= n * 2; i++) {
    const a = Math.PI * 0.12 + (i / (n * 2)) * Math.PI * 0.76;
    const k = i % 2 ? R * 0.9 : R;
    pts.push([-Math.cos(a) * k, Math.sin(a) * k]);
  }
  ex(g, pts, depth, c, x, y, z - depth / 2, 0.02);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 0.12 + ((i + 0.5) / n) * Math.PI * 0.76;
    rod(g, [x, y + R * 0.08, z + depth / 2 + 0.02], [x - Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86, z + depth / 2 + 0.02], R * 0.07, rib, 5);
  }
  for (const s of [-1, 1]) bx(g, R * 0.3, R * 0.2, depth, c, x + s * R * 0.2, y - R * 0.02, z, 0.02);
}

function shellLamp(g: THREE.Group): void {
  // ICONS R12: a true scallop fan (it read as a pink mitten), lit from behind, with a glowing pearl at its hinge.
  cy(g, 0.22, 0.26, 0.08, 'cream', 0, 0, 0, 12);
  scallop(g, 0, 0.1, -0.04, 0.4, glow('rose', 0.5), 'cream', 0.12);
  sph(g, 0.085, glow('white', 0.6), 0, 0.17, 0.12);
  fire(g, 0, 0.2, 0.1, 0.03, 1.5, 3);
}

function slimeJar(g: THREE.Group): void {
  cy(g, 0.22, 0.2, 0.4, glass('pine', 0.5), 0, 0, 0, 12);
  bx(g, 0.018, 0.08, 0.012, 'cream', -0.107, 0.28, 0.187, 0);
  sph(g, 0.17, glow('green', 0.65), 0, 0.15, 0).scale.y = 0.82;
  for (const s of [-1, 1]) dot(g, 0.04, 'night', s * 0.065, 0.2, 0.145);
  cy(g, 0.24, 0.24, 0.05, 'dusk', 0, 0.4, 0, 12);
  cy(g, 0.15, 0.17, 0.08, 'walnut', 0, 0.44, 0, 10);
}

function clayJug(g: THREE.Group): void {
  cy(g, 0.2, 0.2, 0.03, 'rust', 0, 0, 0, 12);
  sph(g, 0.24, 'clay', 0, 0.24, 0).scale.y = 1.02;
  cy(g, 0.1, 0.16, 0.18, 'clay', 0, 0.42, 0, 10);
  cy(g, 0.13, 0.1, 0.06, 'rust', 0, 0.59, 0, 10);
  const h = ring(g, 0.11, 0.035, 'rust', 0.22, 0.44, 0, 10);
  h.rotation.x = 0;
  bx(g, 0.34, 0.05, 0.02, 'sand', 0, 0.24, 0.235, 0);
}

function fishTank(g: THREE.Group): void {
  rb(g, 0.84, 0.09, 0.56, 'oak', 0, 0, 0, 0.035);
  bx(g, 0.74, 0.46, 0.46, glass('navy', 0.22), 0, 0.08, 0, 0);
  for (const z of [-0.23, 0.23]) bx(g, 0.73, 0.022, 0.018, 'dusk', 0, 0.455, z, 0);
  bx(g, 0.018, 0.075, 0.01, 'cream', -0.27, 0.345, 0.235, 0).rotation.z = -0.45;
  bx(g, 0.72, 0.05, 0.44, 'sand', 0, 0.085, 0, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) rb(g, 0.07, 0.48, 0.07, 'oak', s * 0.375, 0.08, z * 0.235, 0.02);
  rb(g, 0.84, 0.07, 0.56, 'tan', 0, 0.54, 0, 0.03);
  const f = sph(g, 0.08, 'orange', 0.08, 0.34, 0.05);
  f.scale.set(1.5, 1, 0.6);
  const tail = cy(g, 0, 0.06, 0.09, 'orange', 0, 0, 0, 4);
  tail.rotation.z = -Math.PI / 2;
  tail.position.set(-0.07, 0.34, 0.05);
  dot(g, 0.055, 'butter', -0.2, 0.24, -0.06).scale.set(1.5, 1, 0.6);
  for (const x of [-0.24, 0.24]) cy(g, 0.015, 0.04, 0.26, 'green', x, 0.13, -0.1, 5);
}

function visitorsBook(g: THREE.Group): void {
  // An open guest book on a small slanted stand, with a ribbon and a quill.
  rb(g, 0.66, 0.08, 0.5, 'walnut', 0, 0, 0, 0.03);
  const stand = rb(g, 0.6, 0.12, 0.44, 'oak', 0, 0.08, 0, 0.04);
  stand.rotation.x = 0.22;
  for (const s of [-1, 1]) {
    const page = rb(g, 0.27, 0.05, 0.38, 'cream', s * 0.14, 0.2, 0.0, 0.02);
    page.rotation.x = 0.22;
    page.rotation.z = -s * 0.08;
  }
  const rib = bx(g, 0.05, 0.02, 0.42, 'crimson', 0, 0.235, 0.01, 0);
  rib.rotation.x = 0.22;
  rod(g, [0.26, 0.2, 0.1], [0.36, 0.5, -0.08], 0.022, 'white', 5);
  cy(g, 0.06, 0.07, 0.09, 'night', 0.32, 0.08, 0.2, 8);
}

// ---------- 7. wall pieces (back on the wall plane, y as in models/wall.ts) ----------

function plaque(g: THREE.Group, w: number, h: number, y: number, c: C = 'walnut', t = 0.09): void {
  rb(g, w, h, t, c, 0, y, WALL + t / 2, 0.04);
}

function hangingSign(g: THREE.Group, w: number): void {
  rod(g, [0, 1.52, WALL], [0, 1.52, 0.52], 0.045, iron('dusk'), 6);
  rb(g, 0.14, 0.3, 0.07, iron('dusk'), 0, 1.36, WALL + 0.035, 0.03);
  for (const x of [-0.25, 0.25]) rod(g, [x, 1.52, 0.35], [x, 1.3, 0.35], 0.022, iron('dusk'), 5);
  rb(g, w * 0.8, 0.64, 0.1, 'oak', 0, 0.68, 0.35, 0.06, 2);
  rb(g, w * 0.66, 0.5, 0.03, 'walnut', 0, 0.75, 0.4, 0.03);
  // A big foaming tankard on the board.
  disc(g, 0.15, 0.03, 'cream', -0.02, 0.98, 0.425, 12).scale.set(1, 1, 0.7);
  rb(g, 0.26, 0.26, 0.03, 'gold', -0.02, 0.8, 0.42, 0.03);
  ring(g, 0.08, 0.025, 'gold', 0.17, 0.93, 0.425, 10).rotation.x = 0;
}

function mugShelf(g: THREE.Group, w: number): void {
  rb(g, w * 0.92, 0.09, 0.34, 'oak', 0, 0.78, WALL + 0.17, 0.035);
  rb(g, w * 0.92, 0.2, 0.06, 'walnut', 0, 0.87, WALL + 0.03, 0.02);
  for (const s of [-1, 1]) {
    const br = rb(g, 0.09, 0.3, 0.26, 'walnut', s * w * 0.36, 0.5, WALL + 0.13, 0.04);
    br.rotation.x = -0.5;
  }
  for (const [x, c] of [[-0.36, 'oak'], [0, 'cream'], [0.36, 'clay']] as const) tankard(g, x * w / 1.25, 0.87, WALL + 0.19, c, c === 'cream');
}

function menuBoard(g: THREE.Group, w: number): void {
  plaque(g, w * 0.76, 1.04, 0.28, 'oak', 0.1);
  rb(g, w * 0.62, 0.86, 0.03, 'dusk', 0, 0.37, WALL + 0.1, 0.02);
  bx(g, w * 0.4, 0.07, 0.012, 'butter', 0, 1.07, WALL + 0.132, 0);
  for (let i = 0; i < 3; i++) {
    bx(g, w * 0.3, 0.055, 0.012, 'cream', -w * 0.08, 0.88 - i * 0.18, WALL + 0.132, 0);
    disc(g, 0.04, 0.012, 'gold', w * 0.2, 0.88 - i * 0.18, WALL + 0.134, 8);
  }
  rb(g, 0.34, 0.08, 0.1, 'walnut', 0.14, 0.24, WALL + 0.14, 0.03);
  cyX(g, 0.022, 0.14, 'white', 0.1, 0.34, WALL + 0.15, 5);
}

function tankardRack(g: THREE.Group, w: number): void {
  plaque(g, w * 0.9, 0.22, 0.98, 'oak', 0.09);
  for (const [x, c] of [[-0.36, 'clay'], [0, 'oak'], [0.36, 'tan']] as const) {
    const X = x * w / 1.25;
    // ICONS R12: fatter tankards (1.25x) with a cream foam head and a thick handle toward the camera.
    rod(g, [X, 1.1, WALL + 0.06], [X, 1.07, WALL + 0.26], 0.035, brass(), 6);
    cy(g, 0.125, 0.135, 0.3, c, X, 0.66, WALL + 0.21, 10);
    cy(g, 0.14, 0.14, 0.05, iron('steel'), X, 0.71, WALL + 0.21, 10);
    cy(g, 0.11, 0.12, 0.05, 'cream', X, 0.95, WALL + 0.21, 10);
    rb(g, 0.07, 0.2, 0.07, c, X + 0.15, 0.72, WALL + 0.21, 0.025);
  }
}

function dartboard(g: THREE.Group): void {
  plaque(g, 0.7, 0.74, 0.62, 'oak', 0.08);
  const rings: [number, PaletteName][] = [[0.31, 'walnut'], [0.27, 'cream'], [0.2, 'crimson'], [0.13, 'cream'], [0.065, 'crimson']];
  rings.forEach(([r, c], i) => disc(g, r, 0.03, c, 0, 0.99, WALL + 0.09 + i * 0.008, 18));
  for (const [x, y, c] of [[0.05, 1.03, 'butter'], [-0.13, 0.9, 'sky']] as const) {
    rod(g, [x, y, WALL + 0.12], [x + 0.05, y + 0.04, WALL + 0.34], 0.022, 'walnut', 5);
    rb(g, 0.1, 0.1, 0.03, c, x + 0.05, y - 0.01, WALL + 0.33, 0.012);
  }
}

function spiceBundle(g: THREE.Group): void {
  cyX(g, 0.04, 0.76, 'oak', 0, 1.32, WALL + 0.07, 6);
  for (const s of [-1, 1]) rb(g, 0.09, 0.14, 0.1, 'walnut', s * 0.36, 1.25, WALL + 0.05, 0.03);
  const bunches: [number, PaletteName, number][] = [[-0.24, 'green', 0.5], [0, 'rust', 0.42], [0.24, 'forest', 0.55]];
  for (const [x, c, h] of bunches) {
    cy(g, 0.035, 0.14, h, c, x, 1.24 - h, WALL + 0.14, 8);
    // ICONS R12: a fatter twine tie and a leafy tuft at the bottom of each bunch, so they read as tied herbs (not cones).
    cy(g, 0.065, 0.065, 0.06, 'sand', x, 1.172, WALL + 0.14, 6);
    for (const s of [-1, 0, 1]) sph(g, 0.07, c, x + s * 0.08, 1.24 - h + 0.02 - Math.abs(s) * 0.03, WALL + 0.16).scale.set(0.8, 1.2, 0.7);
  }
  for (const y of [0.98, 0.86, 0.75]) sph(g, 0.065, 'crimson', 0.12, y, WALL + 0.17);
}

function antlerMount(g: THREE.Group): void {
  const sh = disc(g, 0.27, 0.08, 'oak', 0, 1.0, WALL + 0.04, 12);
  sh.scale.set(1, 1, 1.2);
  // STATUE R1 pass: a friendly stag head (was a plain ball): a long soft snout with a dark nose, bead eyes with a glint, leaf ears, and
  // THICKER antler racks with round tips (the old 0.035 sticks vanished at phone size).
  sph(g, 0.15, 'tan', 0, 1.0, WALL + 0.15).scale.set(0.9, 1, 0.9);
  sph(g, 0.1, 'sand', 0, 0.86, WALL + 0.24).scale.set(0.85, 0.75, 1.15);
  dot(g, 0.04, 'walnut', 0, 0.88, WALL + 0.35).scale.set(1.3, 0.8, 0.8);
  for (const s of [-1, 1]) {
    dot(g, 0.032, 'night', s * 0.075, 1.02, WALL + 0.27);
    dot(g, 0.013, 'white', s * 0.075 - 0.012, 1.035, WALL + 0.297);
    const ear = sph(g, 0.08, 'tan', s * 0.17, 1.07, WALL + 0.14);
    ear.scale.set(1.3, 0.6, 0.45);
    ear.rotation.z = s * 0.45;
    rod(g, [s * 0.07, 1.1, WALL + 0.17], [s * 0.3, 1.32, WALL + 0.2], 0.058, 'cream', 6);
    rod(g, [s * 0.3, 1.32, WALL + 0.2], [s * 0.4, 1.56, WALL + 0.18], 0.05, 'cream', 6);
    rod(g, [s * 0.2, 1.22, WALL + 0.19], [s * 0.16, 1.46, WALL + 0.23], 0.046, 'cream', 6);
    rod(g, [s * 0.32, 1.34, WALL + 0.2], [s * 0.52, 1.4, WALL + 0.2], 0.046, 'cream', 6);
    dot(g, 0.06, 'cream', s * 0.3, 1.32, WALL + 0.2);
    for (const [x, y] of [[0.4, 1.56], [0.16, 1.46], [0.52, 1.4]] as const) dot(g, 0.055, 'cream', s * x, y, WALL + 0.2);
  }
}

function wallClock(g: THREE.Group): void {
  rb(g, 0.56, 1.16, 0.18, 'oak', 0, 0.1, 0.01, 0.07, 2);
  rb(g, 0.66, 0.12, 0.24, 'clay', 0, 1.22, 0.01, 0.05);
  disc(g, 0.22, 0.05, 'cream', 0, 0.96, 0.1, 16);
  ring(g, 0.22, 0.035, brass(), 0, 0.96, 0.12, 16).rotation.x = 0;
  bx(g, 0.035, 0.15, 0.015, 'walnut', 0, 0.96, 0.13, 0);
  bx(g, 0.11, 0.035, 0.015, 'walnut', 0.045, 0.96, 0.13, 0);
  rb(g, 0.32, 0.46, 0.03, 'walnut', 0, 0.2, 0.09, 0.03);
  rod(g, [0, 0.66, 0.11], [0, 0.4, 0.11], 0.022, brass(), 5);
  disc(g, 0.09, 0.04, brass(), 0, 0.36, 0.12, 12);
}

function wallMirror(g: THREE.Group): void {
  const frame = disc(g, 0.46, 0.08, brass(), 0, 0.85, WALL + 0.05, 20);
  frame.scale.set(0.85, 1, 1.15);
  const face = disc(g, 0.38, 0.03, iron('slate'), 0, 0.85, WALL + 0.09, 20);
  face.scale.set(0.85, 1, 1.15);
  const glint = bx(g, 0.07, 0.34, 0.012, 'cream', -0.1, 0.78, WALL + 0.108, 0);
  glint.rotation.z = -0.5;
  sph(g, 0.09, brass(), 0, 1.41, WALL + 0.06);
}

// ---------- 6. renown gifts ----------

/** Regulars' tally board (wall, 40 px): a fat framed slate with five chalk tallies and a brass plate. */
function tallyBoard(g: THREE.Group, w: number): void {
  rb(g, w * 0.94, 0.92, 0.1, 'oak', 0, 0.2, WALL + 0.05, 0.06, 2);
  rb(g, w * 0.76, 0.66, 0.03, 'dusk', 0, 0.38, WALL + 0.1, 0.02);
  for (let i = 0; i < 4; i++) bx(g, 0.06, 0.4, 0.012, 'cream', -0.3 + i * 0.14, 0.52, WALL + 0.132, 0);
  const cross = bx(g, 0.7, 0.06, 0.012, 'cream', -0.09, 0.69, WALL + 0.136, 0);
  cross.rotation.z = 0.5;
  rb(g, 0.34, 0.1, 0.03, brass(), 0, 0.24, WALL + 0.11, 0.015);
  sph(g, 0.07, brass(), 0, 1.16, WALL + 0.07);
}

/** Swinging tavern sign (wall, 40 px): a thick iron bracket and a shield board with a gold barrel emblem. */
function swingSign(g: THREE.Group): void {
  rb(g, 0.16, 0.34, 0.07, iron('dusk'), 0, 1.24, WALL + 0.035, 0.03);
  rod(g, [0, 1.46, WALL], [0, 1.46, 0.6], 0.05, iron('dusk'), 6);
  rod(g, [0, 1.2, WALL + 0.04], [0, 1.44, 0.34], 0.035, iron('dusk'), 6);
  for (const z of [0.2, 0.5]) rod(g, [0, 1.46, z], [0, 1.28, z], 0.025, iron('dusk'), 5);
  // ICONS R12: the bag icon looks at this board's +x face (iconBakeList ICON_TURN), not the wall-front turn that showed only its edge.
  const board = ex(g, [[-0.42, 0.46], [0.42, 0.46], [0.42, -0.1], [0, -0.46], [-0.42, -0.1]], 0.1, 'crimson', 0, 0.82, 0, 0.03);
  board.rotation.y = Math.PI / 2;
  board.position.set(-0.05, 0.82, 0.35 + 0.0);
  for (const s of [-1, 1]) {
    // A lying barrel in relief on both faces: an oak belly, two gold hoops, a cream head.
    rb(g, 0.05, 0.3, 0.46, 'oak', s * 0.095, 0.7, 0.35, 0.02);
    for (const z of [-0.12, 0.12]) bx(g, 0.056, 0.32, 0.05, 'gold', s * 0.102, 0.69, 0.35 + z, 0);
    bx(g, 0.07, 0.12, 0.12, 'cream', s * 0.1, 0.79, 0.35, 0);
  }
}

/** Copper showpiece still (2 x 1): a fat copper pot on a brick hearth, a swan neck into a coiled condenser barrel, a brass tap. */
function copperStill(g: THREE.Group, w: number): void {
  const copper = iron('orange');
  rb(g, w * 0.5, 0.3, 0.84, 'rust', -w * 0.22, 0, 0, 0.05);
  rb(g, w * 0.34, 0.16, 0.06, 'night', -w * 0.22, 0.06, 0.4, 0.05);
  rb(g, w * 0.26, 0.1, 0.03, glow('orange', 1.4), -w * 0.22, 0.08, 0.43, 0.03);
  sph(g, 0.4, copper, -w * 0.22, 0.68, 0).scale.set(1, 0.95, 1);
  cy(g, 0.2, 0.3, 0.26, copper, -w * 0.22, 0.98, 0, 14);
  sph(g, 0.2, copper, -w * 0.22, 1.3, 0);
  for (const y of [0.52, 0.98]) ring(g, y < 0.6 ? 0.39 : 0.3, 0.03, brass(), -w * 0.22, y, 0, 16);
  rod(g, [-w * 0.22, 1.44, 0], [w * 0.05, 1.6, 0], 0.06, copper, 8);
  rod(g, [w * 0.05, 1.6, 0], [w * 0.26, 1.02, 0], 0.06, copper, 8);
  sph(g, 0.075, copper, w * 0.05, 1.6, 0);
  fatBarrel(g, w * 0.26, 0, 0, 1.05, 'oak', brass(), 'tan');
  for (const y of [0.3, 0.5, 0.7]) ring(g, 0.46, 0.028, copper, w * 0.26, y, 0, 16);
  rb(g, 0.3, 0.14, 0.03, brass(), -w * 0.22, 0.62, 0.395, 0.015);
}

/** Gilded landmark cask (2 x 1): one huge lying cask on a carved cradle, gold hoops, a gold crest on the head and a fat tap. */
function gildedCask(g: THREE.Group, w: number): void {
  for (const x of [-w * 0.3, w * 0.3]) {
    rb(g, 0.2, 0.36, 0.86, 'walnut', x, 0, 0, 0.06);
    rb(g, 0.24, 0.1, 0.92, 'oak', x, 0, 0, 0.04);
  }
  rb(g, w * 0.62, 0.1, 0.12, 'walnut', 0, 0.1, 0, 0.03);
  // R4: lighter at night: a clay body (was oak) and softly glowing gold hoops (brass metal read black away from a light).
  const gold = matLook('gold', { rough: 0.45, metal: 0.15, glow: 0.35 });
  const L = w * 0.86;
  cyX(g, 0.5, L * 0.44, 'clay', 0, 0.72, 0, 16);
  for (const s of [-1, 1]) {
    const end = cy(g, 0.5, 0.4, L * 0.28, 'clay', 0, 0, 0, 16);
    end.rotation.z = s * (Math.PI / 2);
    end.position.set(s * L * 0.36, 0.72, 0);
    cyX(g, 0.47, 0.07, gold, s * L * 0.3, 0.72, 0, 16);
    cyX(g, 0.425, 0.07, gold, s * L * 0.455, 0.72, 0, 16);
  }
  cyX(g, 0.515, 0.08, gold, 0, 0.72, 0, 16);
  // The crest (a star on a cream plate) and the tap on the front belly.
  rb(g, 0.4, 0.3, 0.05, matLook('cream', { glow: 0.25 }), 0, 0.62, 0.5, 0.03);
  ex(g, starPts(0.12, 0.055), 0.03, gold, 0, 0.77, 0.52, 0.01);
  const tap = cy(g, 0.055, 0.055, 0.2, gold, 0, 0, 0, 8);
  tap.rotation.x = Math.PI / 2;
  tap.position.set(w * 0.3, 0.42, 0.5);
  rb(g, 0.08, 0.15, 0.08, gold, w * 0.3, 0.44, 0.58, 0.025);
  sph(g, 0.09, gold, 0, 1.26, 0);
}

// ---------- 5. claw prizes: real plush toys and toys ----------

export interface Plush { body: PaletteName; belly: PaletteName; ear: 'round' | 'point' | 'none' | 'tuft'; extra?: (g: THREE.Group) => void; snout?: PaletteName }
/** A sitting plush (surface prop, about 0.6 wide, 0.8 tall): bean body, big head, stub arms and feet, belly patch, bead eyes, blush. */
export function plush(g: THREE.Group, p: Plush): void {
  sph(g, 0.25, p.body, 0, 0.23, 0).scale.set(1, 0.95, 0.9);
  sph(g, 0.17, p.belly, 0, 0.22, 0.1).scale.set(1, 1, 0.7);
  for (const s of [-1, 1]) {
    sph(g, 0.1, p.body, s * 0.2, 0.07, 0.14).scale.set(1, 0.7, 1.2);
    sph(g, 0.085, p.body, s * 0.25, 0.3, 0.06);
  }
  sph(g, 0.24, p.body, 0, 0.6, 0.02).scale.set(1.08, 0.95, 0.95);
  for (const s of [-1, 1]) {
    dot(g, 0.038, 'night', s * 0.1, 0.63, 0.225);
    dot(g, 0.012, 'white', s * 0.1 + 0.012, 0.645, 0.258);
    dot(g, 0.04, 'rose', s * 0.17, 0.55, 0.19).scale.set(1, 0.6, 0.5);
    if (p.ear === 'round') { sph(g, 0.1, p.body, s * 0.2, 0.8, 0); sph(g, 0.06, p.belly, s * 0.2, 0.8, 0.056); }
    else if (p.ear === 'point') { cy(g, 0, 0.09, 0.16, p.body, s * 0.16, 0.76, 0, 4).rotation.y = Math.PI / 4; }
    else if (p.ear === 'tuft') { cy(g, 0, 0.06, 0.14, p.body, s * 0.16, 0.76, 0, 5).rotation.z = -s * 0.5; }
  }
  if (p.snout) { sph(g, 0.07, p.snout, 0, 0.55, 0.23).scale.set(1.2, 0.8, 0.8); dot(g, 0.025, 'rose', 0, 0.57, 0.285); }
  p.extra?.(g);
}

const mousePlush: Build = (g) => plush(g, { body: 'silver', belly: 'white', ear: 'round', snout: 'white', extra: (q) => { rod(q, [0.1, 0.1, -0.2], [0.34, 0.06, -0.12], 0.025, 'rose', 5); dot(q, 0.03, 'rose', 0.34, 0.06, -0.12); } });
const catPlush: Build = (g) => plush(g, { body: 'orange', belly: 'cream', ear: 'point', snout: 'cream', extra: (q) => {
  for (const x of [-0.08, 0.08]) bx(q, 0.035, 0.012, 0.05, 'rust', x, 0.835, 0.1, 0);
  rod(q, [0.15, 0.1, -0.2], [0.33, 0.34, -0.18], 0.045, 'orange', 6);
  dot(q, 0.055, 'cream', 0.33, 0.36, -0.18);
} });
const frogPlush: Build = (g) => plush(g, { body: 'forest', belly: 'cream', ear: 'none', extra: (q) => {
  for (const s of [-1, 1]) { sph(q, 0.09, 'forest', s * 0.12, 0.82, 0.06); dot(q, 0.05, 'cream', s * 0.12, 0.84, 0.12); dot(q, 0.028, 'night', s * 0.12, 0.845, 0.16); }
  bx(q, 0.18, 0.018, 0.02, 'night', 0, 0.52, 0.245, 0);
} });
const dragonPlush: Build = (g) => plush(g, { body: 'crimson', belly: 'sand', ear: 'tuft', snout: 'rose', extra: (q) => {
  for (const y of [0.86, 0.72]) cy(q, 0, 0.05, 0.1, 'gold', 0, y, y > 0.8 ? -0.02 : -0.18, 4);
  for (const s of [-1, 1]) { const wing = ex(q, [[0, 0], [0.22, 0.16], [0.2, -0.02], [0.1, -0.08]], 0.03, 'rust', 0, 0, 0, 0.012); wing.position.set(s * 0.16, 0.3, -0.18); wing.rotation.y = s > 0 ? -0.5 : Math.PI + 0.5; }
  rod(q, [0, 0.1, -0.2], [0.26, 0.05, -0.26], 0.05, 'crimson', 6);
  cy(q, 0, 0.06, 0.1, 'gold', 0.3, 0.02, -0.27, 4);
} });
const owlPlush: Build = (g) => plush(g, { body: 'oak', belly: 'cream', ear: 'tuft', extra: (q) => {
  for (const s of [-1, 1]) disc(q, 0.085, 0.02, 'cream', s * 0.1, 0.63, 0.2, 10);
  const beak = cy(q, 0, 0.045, 0.08, 'gold', 0, 0, 0, 4);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.56, 0.26);
  // The crown.
  cy(q, 0.12, 0.1, 0.07, brass(), 0, 0.8, 0.02, 8);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; cy(q, 0, 0.035, 0.07, brass(), Math.cos(a) * 0.09, 0.87, 0.02 + Math.sin(a) * 0.09, 4); }
  dot(q, 0.03, 'crimson', 0, 0.84, 0.13);
} });

function miniMug(gold: boolean): Build {
  return (g) => {
    const c: C = gold ? brass() : 'oak';
    cy(g, 0.21, 0.23, 0.36, c, -0.03, 0, 0, 14);
    for (const y of [0.05, 0.25]) cy(g, 0.235, 0.235, 0.05, gold ? 'butter' : iron('steel'), -0.03, y, 0, 14);
    const h = ring(g, 0.11, 0.04, c, 0.24, 0.19, 0, 10);
    h.rotation.x = 0;
    sph(g, 0.2, 'cream', -0.03, 0.37, 0).scale.set(1, 0.5, 1);
    sph(g, 0.09, 'cream', 0.08, 0.44, 0.06);
    sph(g, 0.07, 'white', -0.1, 0.45, -0.02);
    if (gold) ex(g, starPts(0.12, 0.052), 0.02, 'butter', -0.03, 0.18, 0.225, 0.008); // ICONS R12: 1.5x star
  };
}

const miniKeg: Build = (g) => {
  for (const x of [-0.16, 0.16]) rb(g, 0.1, 0.12, 0.44, 'walnut', x, 0, 0, 0.03);
  const k = fatBarrel(g, 0, 0, 0, 0.56, 'oak', brass(), 'tan', false);
  k.rotation.x = Math.PI / 2;
  k.position.set(0, 0.3, -0.25);
  const tap = cy(g, 0.035, 0.035, 0.12, brass(), 0, 0, 0, 8);
  tap.rotation.x = Math.PI / 2;
  tap.position.set(0, 0.2, 0.3);
  dot(g, 0.045, 'crimson', 0, 0.26, 0.34);
};

const toyBlocks: Build = (g) => {
  const cube = (x: number, y: number, z: number, c: PaletteName, r: number, glyph: PaletteName): void => {
    const b = rb(g, 0.34, 0.34, 0.34, c, x, y, z, 0.07, 2);
    b.rotation.y = r;
    const s = disc(g, 0.09, 0.02, glyph, 0, 0, 0, 10);
    s.position.set(x + Math.sin(r) * 0.172, y + 0.17, z + Math.cos(r) * 0.172);
    s.rotation.set(Math.PI / 2, 0, -r);
  };
  cube(-0.19, 0, 0.04, 'oak', 0.25, 'gold');
  cube(0.19, 0, -0.02, 'tan', -0.2, 'navy');
  cube(0.0, 0.34, 0.0, 'sand', 0.5, 'crimson');
  sph(g, 0.13, 'forest', 0.28, 0.13, 0.3);
};

const toyKnight: Build = (g) => {
  cy(g, 0.24, 0.27, 0.07, 'tan', 0, 0, 0, 12);
  for (const s of [-1, 1]) rb(g, 0.13, 0.22, 0.15, 'steel', s * 0.085, 0.06, 0, 0.04);
  rb(g, 0.34, 0.3, 0.24, 'navy', 0, 0.26, 0, 0.08, 2);
  rb(g, 0.36, 0.06, 0.26, 'tan', 0, 0.27, 0, 0.02);
  sph(g, 0.2, 'steel', 0, 0.7, 0);
  bx(g, 0.22, 0.045, 0.02, 'night', 0, 0.7, 0.19, 0);
  cy(g, 0, 0.06, 0.2, 'crimson', 0, 0.88, -0.02, 5);
  for (const s of [-1, 1]) sph(g, 0.085, 'navy', s * 0.22, 0.44, 0);
  // Shield and sword.
  ex(g, [[-0.12, 0.13], [0.12, 0.13], [0.12, -0.02], [0, -0.15], [-0.12, -0.02]], 0.04, 'crimson', -0.27, 0.36, 0.1, 0.012);
  rb(g, 0.045, 0.4, 0.03, iron('silver'), 0.3, 0.4, 0.06, 0.012);
  rb(g, 0.15, 0.04, 0.05, brass(), 0.3, 0.4, 0.06, 0.012);
};

const toyCastle: Build = (g) => {
  rb(g, 0.84, 0.08, 0.84, 'tan', 0, 0, 0, 0.03);
  rb(g, 0.5, 0.34, 0.5, 'cream', 0, 0.07, 0, 0.04);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.13, 0.14, 0.5, 'sand', sx * 0.26, 0.07, sz * 0.26, 10);
    cy(g, 0, 0.17, 0.22, 'crimson', sx * 0.26, 0.57, sz * 0.26, 10);
  }
  cy(g, 0.16, 0.17, 0.62, 'cream', 0, 0.07, 0, 10);
  cy(g, 0, 0.21, 0.26, 'navy', 0, 0.69, 0, 10);
  rod(g, [0, 0.9, 0], [0, 1.08, 0], 0.018, 'walnut', 5);
  rb(g, 0.13, 0.08, 0.02, 'gold', 0.07, 1.0, 0, 0.008);
  rb(g, 0.16, 0.2, 0.04, 'walnut', 0, 0.07, 0.25, 0.06);
};

/** A wall pennant (24 px wide): a fat rod with brass ends and a chunky pointed flag. stripes = colours top to bottom. */
function pennant(stripes: readonly PaletteName[], emblem?: (g: THREE.Group) => void): Build {
  return (g) => {
    cyX(g, 0.04, 0.72, 'oak', 0, 0.86, WALL + 0.07, 6);
    for (const s of [-1, 1]) sph(g, 0.06, brass(), s * 0.36, 0.86, WALL + 0.07);
    const n = stripes.length;
    const top = 0.84;
    const bot = 0.1;
    const wAt = (y: number): number => 0.3 * ((y - bot) / (top - bot)) ** 0.8;
    stripes.forEach((c, i) => {
      const y1 = top - ((top - bot) * i) / n;
      const y0 = top - ((top - bot) * (i + 1)) / n;
      const pts: [number, number][] = i === n - 1 ? [[-wAt(y1), y1], [wAt(y1), y1], [0, bot]] : [[-wAt(y1), y1], [wAt(y1), y1], [wAt(y0), y0], [-wAt(y0), y0]];
      ex(g, pts, 0.05, c, 0, 0, WALL + 0.03, n > 1 ? 0 : 0.015);
    });
    emblem?.(g);
  };
}

/** The three fair charms hang from the same brass nail and rolled tin eyelet. */
export function charmHook(g: THREE.Group, x: number, tip: number): void {
  ring(g, 0.054, 0.016, iron('steel'), x, tip + 0.036, WALL + 0.033, 10).rotation.x = 0;
  dot(g, 0.037, 'gold', x, tip + 0.05, WALL + 0.03);
}

const stickerStar: Build = (g) => {
  // A short hanging eye keeps the tip and nail below the upper wall timber.
  const y = 0.36;
  charmHook(g, 0, y + 0.31);
  ex(g, starPts(0.31, 0.16), 0.05, 'slate', 0, y, WALL, 0.015);
  ex(g, starPts(0.245, 0.12), 0.05, 'gold', 0, y, WALL + 0.045, 0.017);
  for (const s of [-1, 1]) dot(g, 0.027, 'night', s * 0.055, y + 0.02, WALL + 0.11);
  bx(g, 0.075, 0.02, 0.012, 'crimson', 0, y - 0.045, WALL + 0.113, 0);
};

const stickerMoon: Build = (g) => {
  charmHook(g, -0.06, 0.9);
  ex(g, moonPts(0.4), 0.05, 'steel', -0.06, 0.5, WALL, 0.02);
  ex(g, moonPts(0.33), 0.05, 'navy', -0.05, 0.5, WALL + 0.045, 0.025);
  dot(g, 0.03, 'cream', -0.22, 0.56, WALL + 0.12);
  // Keep the rare sky accent on the pin that holds the little star.
  rod(g, [0.2, 0.78, WALL + 0.03], [0.2, 0.67, WALL + 0.03], 0.012, 'gold', 5);
  dot(g, 0.036, 'sky', 0.2, 0.78, WALL + 0.07);
  ex(g, starPts(0.1, 0.045), 0.03, 'butter', 0.2, 0.62, WALL + 0.02, 0.01);
};

// ---------- 8. the old rod builds ----------

function anchor(g: THREE.Group): void {
  rb(g, 0.6, 0.16, 0.6, 'slate', 0, 0, 0, 0.05);
  const st = iron('steel');
  rb(g, 0.13, 0.92, 0.13, st, 0, 0.14, 0, 0.04);
  rb(g, 0.52, 0.1, 0.12, st, 0, 0.88, 0, 0.04);
  // ICONS R12: a fat top ring, a curved crown of 4 segments a side and big arrow flukes (the old 2-segment arms read as a T stand).
  ring(g, 0.14, 0.05, st, 0, 1.2, 0, 12).rotation.x = 0;
  sph(g, 0.1, st, 0, 0.22, 0);
  for (const s of [-1, 1]) {
    let prev: [number, number, number] = [0, 0.22, 0];
    for (let i = 1; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 0.5;
      const p: [number, number, number] = [s * Math.sin(a) * 0.36, 0.56 - Math.cos(a) * 0.34, 0];
      rod(g, prev, p, 0.07, st, 6);
      sph(g, 0.07, st, ...p);
      prev = p;
    }
    const fl = ex(g, [[0, 0.16], [-0.1, -0.04], [0.1, -0.04]], 0.07, st, s * 0.36, 0.62, -0.035, 0.02);
    fl.rotation.z = s * 0.25;
  }
  rod(g, [0.08, 1.12, 0.07], [0.28, 0.2, 0.26], 0.04, 'tan', 5);
}

function scarecrow(g: THREE.Group): void {
  cy(g, 0.08, 0.09, 1.86, 'oak', 0, 0, -0.05, 6);
  cyX(g, 0.06, 1.04, 'oak', 0, 1.35, -0.05, 6);
  const shirt = cy(g, 0.24, 0.32, 0.62, 'crimson', 0, 0.8, 0, 10);
  shirt.scale.z = 0.65;
  // ICONS R12: longer sleeves and fat straw tufts at the cuffs (the arms-out cross is what says scarecrow), a sand patch on the shirt.
  for (const s of [-1, 1]) {
    cyX(g, 0.12, 0.5, 'crimson', s * 0.36, 1.35, -0.02, 8);
    sph(g, 0.13, 'butter', s * 0.66, 1.33, -0.02).scale.set(1, 0.8, 0.9);
    cy(g, 0.02, 0.05, 0.16, 'gold', s * 0.72, 1.16, -0.02, 4);
  }
  rb(g, 0.14, 0.14, 0.03, 'sand', 0.08, 1.06, 0.2, 0.02);
  rb(g, 0.54, 0.09, 0.36, 'walnut', 0, 0.92, 0, 0.03);
  sph(g, 0.22, 'sand', 0, 1.64, 0);
  for (const s of [-1, 1]) dot(g, 0.04, 'night', s * 0.08, 1.67, 0.2);
  bx(g, 0.14, 0.03, 0.02, 'walnut', 0, 1.56, 0.205, 0);
  cy(g, 0.15, 0.2, 0.2, 'butter', 0, 1.8, 0, 10);
  cy(g, 0.38, 0.38, 0.05, 'butter', 0, 1.78, 0, 14);
  cy(g, 0.21, 0.21, 0.05, 'crimson', 0, 1.82, 0, 10);
  for (let i = 0; i < 4; i++) cy(g, 0.02, 0.05, 0.18, 'butter', -0.18 + i * 0.12, 0.64, 0.12, 4);
}

function anvil(g: THREE.Group): void {
  cy(g, 0.34, 0.38, 0.42, 'oak', 0, 0, 0, 12);
  cy(g, 0.3, 0.3, 0.025, 'tan', 0, 0.42, 0, 12);
  for (const y of [0.08, 0.3]) cy(g, 0.375 - (y > 0.2 ? 0.02 : 0), 0.375 - (y > 0.2 ? 0.02 : 0), 0.05, iron('steel'), 0, y, 0, 12);
  rb(g, 0.36, 0.14, 0.3, iron('slate'), 0, 0.44, 0, 0.04);
  rb(g, 0.22, 0.12, 0.22, iron('slate'), 0, 0.56, 0, 0.03);
  rb(g, 0.62, 0.17, 0.32, iron('steel'), -0.04, 0.67, 0, 0.05, 2);
  const horn = cy(g, 0.02, 0.09, 0.28, iron('steel'), 0, 0, 0, 8);
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(0.4, 0.76, 0);
  // A fat hammer on the face.
  rod(g, [-0.24, 0.87, 0.04], [0.06, 0.87, 0.16], 0.035, 'oak', 6);
  rb(g, 0.14, 0.11, 0.11, iron('dusk'), 0.08, 0.84, 0.17, 0.03);
}

function weaponRack(g: THREE.Group, w: number): void {
  rb(g, w * 0.94, 0.14, 0.56, 'walnut', 0, 0, -0.05, 0.04);
  for (const s of [-1, 1]) rb(g, 0.16, 1.6, 0.16, 'oak', s * (w / 2 - 0.12), 0, -0.2, 0.05);
  for (const y of [0.34, 1.2]) rb(g, w * 0.9, 0.12, 0.13, 'oak', 0, y, -0.2, 0.04);
  rb(g, w * 0.98, 0.13, 0.2, 'clay', 0, 1.56, -0.2, 0.05, 2);
  // Two spears, a fat sword, a round shield.
  for (const x of [-0.6, -0.3]) {
    rod(g, [x, 0.12, 0], [x, 1.5, -0.14], 0.04, 'tan', 6);
    cy(g, 0, 0.08, 0.26, iron('silver'), x, 1.5, -0.145, 4);
  }
  rb(g, 0.11, 0.9, 0.04, iron('silver'), 0.12, 0.42, -0.1, 0.02);
  rb(g, 0.3, 0.07, 0.08, brass(), 0.12, 0.36, -0.1, 0.02);
  rb(g, 0.07, 0.22, 0.07, 'walnut', 0.12, 0.14, -0.1, 0.02);
  dot(g, 0.055, brass(), 0.12, 0.12, -0.1);
  disc(g, 0.32, 0.08, 'crimson', 0.62, 0.86, -0.08, 14);
  disc(g, 0.345, 0.05, iron('steel'), 0.62, 0.86, -0.1, 14);
  sph(g, 0.1, brass(), 0.62, 0.86, -0.03);
}

function boneChair(g: THREE.Group): void {
  rb(g, 0.72, 0.14, 0.68, 'sand', 0, 0.38, 0.02, 0.06, 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.065, 0.065, 0.4, 'cream', sx * 0.26, 0, sz * 0.24, 8);
    sph(g, 0.09, 'cream', sx * 0.26, 0.05, sz * 0.24);
  }
  for (const sx of [-1, 1]) {
    cy(g, 0.065, 0.065, 0.86, 'cream', sx * 0.27, 0.5, -0.26, 8);
    sph(g, 0.09, 'cream', sx * 0.27, 1.38, -0.26);
  }
  // ICONS R12: crossed bones on the back and a big skull crest between the post tops (a plain chair at 32 px before).
  cyX(g, 0.055, 0.54, 'cream', 0, 0.62, -0.26, 6);
  for (const s of [-1, 1]) {
    rod(g, [-0.2 * s, 0.66, -0.2], [0.2 * s, 1.06, -0.2], 0.05, 'cream', 6);
    for (const e of [-1, 1]) dot(g, 0.065, 'cream', e * 0.2 * s, e > 0 ? 1.06 : 0.66, -0.2);
  }
  skull(g, 0, 1.0, -0.22, 0.28);
}

function boneThrone(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.92, 0.16, d * 0.92, 'slate', 0, 0, 0, 0.05);
  rb(g, w * 0.62, 0.42, d * 0.52, 'sand', 0, 0.14, 0.02, 0.08);
  rb(g, w * 0.5, 0.1, d * 0.44, 'plum', 0, 0.54, 0.04, 0.045, 2);
  for (let i = 0; i < 5; i++) {
    const x = -w * 0.32 + (i * w * 0.64) / 4;
    const h = 1.55 + (2 - Math.abs(i - 2)) * 0.235; // 2.28 including the centre finial
    cy(g, 0.085, 0.1, h, 'cream', x, 0.14, -d * 0.28, 8);
    dot(g, 0.12, 'cream', x, 0.14 + h, -d * 0.28);
  }
  for (const s of [-1, 1]) {
    rod(g, [s * w * 0.33, 0.52, -d * 0.2], [s * w * 0.33, 0.88, d * 0.2], 0.075, 'cream', 6);
    skull(g, s * w * 0.33, 0.84, d * 0.2, 0.15);
  }
  // ICONS R12: a dark slate back slab behind the bone pipes (the throne silhouette) and the crown skull IN FRONT of the middle pipe
  // (it sat inside it), bigger, with glowing eyes.
  rb(g, w * 0.78, 1.5, 0.14, 'dusk', 0, 0.14, -d * 0.36, 0.08, 2);
  skull(g, 0, 1.5, -d * 0.1, 0.36, glow('cyan', 1.5));
}

function petBasket(g: THREE.Group): void {
  cy(g, 0.44, 0.36, 0.26, 'sand', 0, 0, 0, 16);
  for (const y of [0.07, 0.17]) ring(g, y < 0.1 ? 0.39 : 0.425, 0.03, 'tan', 0, y, 0, 16);
  ring(g, 0.43, 0.065, 'oak', 0, 0.28, 0, 16);
  cy(g, 0.36, 0.36, 0.11, 'crimson', 0, 0.18, 0, 16);
  // ICONS R12: a curled sleeping cat on the cushion (the bag icon is a basket WITH a cat): a fat orange body, a head with two ears and
  // closed eyes, a cream chest, a tail wrapped round the front; the rose yarn ball beside it.
  sph(g, 0.24, 'orange', 0.04, 0.33, -0.04).scale.set(1.2, 0.62, 1);
  sph(g, 0.15, 'orange', -0.16, 0.42, 0.12);
  sph(g, 0.09, 'cream', -0.14, 0.38, 0.22).scale.set(1, 0.8, 0.7);
  for (const s of [-1, 1]) cy(g, 0, 0.06, 0.12, 'rust', -0.16 + s * 0.08, 0.52, 0.1, 4);
  for (const s of [-1, 1]) bx(g, 0.05, 0.015, 0.015, 'walnut', -0.16 + s * 0.055, 0.44, 0.27, 0);
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 5, 10, Math.PI * 0.9), m('rust'));
  tail.rotation.x = Math.PI / 2;
  tail.rotation.z = 0.2;
  tail.position.set(0.1, 0.33, 0.04);
  g.add(tail);
  sph(g, 0.08, 'rose', 0.3, 0.32, 0.2);
}

// ---------- 9. keg stack, the green throne ----------

function kegStack(g: THREE.Group): void {
  for (const x of [-0.28, 0.28]) rb(g, 0.13, 0.1, 0.8, 'walnut', x, 0, 0, 0.03);
  const lying = (x: number, y: number): void => {
    const k = fatBarrel(g, 0, 0, 0, 0.5, 'clay', iron('steel'), 'sand', false);
    k.rotation.x = Math.PI / 2;
    k.position.set(x, y + 0.21, -0.225);
  };
  lying(-0.22, 0.06);
  lying(0.22, 0.06);
  lying(0, 0.42);
}

function sunkenThrone(g: THREE.Group): void {
  rb(g, 0.86, 0.14, 0.84, 'slate', 0, 0, 0, 0.05);
  rb(g, 0.72, 0.36, 0.64, 'forest', 0, 0.12, 0.02, 0.08, 2);
  rb(g, 0.56, 0.1, 0.5, 'pine', 0, 0.44, 0.06, 0.045, 2);
  rb(g, 0.74, 1.62, 0.18, 'forest', 0, 0.12, -0.3, 0.1, 2);
  for (let i = 0; i < 3; i++) {
    cy(g, 0.085, 0.11, 0.4, 'forest', (i - 1) * 0.25, 1.68, -0.3, 8);
    sph(g, 0.09, 'gold', (i - 1) * 0.25, 2.14, -0.3);
  }
  for (const s of [-1, 1]) {
    rb(g, 0.15, 0.32, 0.6, 'forest', s * 0.33, 0.44, 0.02, 0.06);
    sph(g, 0.08, 'gold', s * 0.33, 0.78, 0.28);
  }
  for (const [x, y, c] of [[-0.24, 0.82, 'cyan'], [0.22, 1.2, 'white'], [-0.08, 1.46, 'rose'], [0.26, 0.4, 'sky']] as const) sph(g, 0.075, c, x, y, -0.2);
  // ICONS R12: what makes it SUNKEN at 32 px: a big rose scallop crest on the back, lime seaweed fronds up both sides.
  scallop(g, 0, 1.6, -0.17, 0.3, 'rose', 'cream', 0.08);
  for (const s of [-1, 1]) {
    let prev: [number, number, number] = [s * 0.42, 0.14, -0.1];
    for (let i = 1; i <= 4; i++) {
      // The frond has a radius of 0.05. Its outer bends must stay inside the half-cell.
      const p: [number, number, number] = [s * (i % 2 ? 0.445 : 0.4), 0.14 + i * 0.32, -0.1 + (i % 2) * 0.05];
      rod(g, prev, p, 0.05, 'lime', 5);
      prev = p;
    }
  }
}

/** Round 2 (2 Dec): the rebuilt pieces by furniture type id. */
export const CHUNKY2_MODELS: Record<string, Build> = {
  bookshelf: (g, w) => bookshelf(g, w),
  shelf: (g, w) => shelf(g, w),
  pantry: (g, w) => pantry(g, w),
  wine_rack: (g, w) => wineRack(g, w),
  display_case: (g, w) => displayCase(g, w),
  glass_cabinet: glassCabinet,
  hunters_table: huntersTable,
  feast_table: feastTable,
  honey_table: honeyTable,
  plank_table: plankTable,
  cask_table: caskTable,
  coffin_table: coffinTable,
  stall_table: stallTable,
  waiting_bench: (g, w) => waitingBench(g, w),
  vine_bench: (g, w) => vineBench(g, w),
  driftwood_bench: (g, w) => driftwoodBench(g, w),
  dice_cup: diceCup,
  music_box: musicBox,
  ember_lamp: emberLamp,
  skull_lamp: skullLamp,
  shell_lamp: shellLamp,
  slime_jar: slimeJar,
  clay_jug: clayJug,
  fish_tank: fishTank,
  visitors_book: visitorsBook,
  sign: (g, w) => hangingSign(g, w),
  mug_shelf: (g, w) => mugShelf(g, w),
  menu_board: (g, w) => menuBoard(g, w),
  tankard_rack: (g, w) => tankardRack(g, w),
  dartboard,
  spice_bundle: spiceBundle,
  antler_mount: antlerMount,
  wall_clock: wallClock,
  wall_mirror: wallMirror,
  renown_tally_board: (g, w) => tallyBoard(g, w),
  renown_swing_sign: swingSign,
  renown_copper_still: (g, w) => copperStill(g, w),
  renown_gilded_cask: (g, w) => gildedCask(g, w),
  claw_plush_mouse: mousePlush,
  claw_plush_frog: frogPlush,
  claw_plush_cat: catPlush,
  claw_plush_dragon: dragonPlush,
  claw_plush_owl: owlPlush,
  claw_mini_mug: miniMug(false),
  claw_gold_tankard: miniMug(true),
  claw_mini_keg: miniKeg,
  claw_toy_blocks: toyBlocks,
  claw_toy_knight: toyKnight,
  claw_toy_castle: toyCastle,
  claw_pennant: pennant(['crimson'], (g) => { ex(g, starPts(0.1, 0.045), 0.02, 'gold', 0, 0.62, WALL + 0.09, 0.008); }),
  claw_barrel_banner: pennant(['forest'], (g) => { disc(g, 0.11, 0.03, 'oak', 0, 0.62, WALL + 0.1, 12); disc(g, 0.07, 0.03, 'tan', 0, 0.62, WALL + 0.115, 12); }),
  // Three wool dyes separated by bands of undyed linen, still six stripes.
  claw_rainbow_pennant: pennant(['crimson', 'sand', 'cream', 'forest', 'sand', 'navy']),
  claw_sticker_star: stickerStar,
  claw_sticker_moon: stickerMoon,
  anchor,
  scarecrow,
  anvil,
  weapon_rack: (g, w) => weaponRack(g, w),
  bone_chair: boneChair,
  bone_throne: boneThrone,
  pet_basket: petBasket,
  keg_stack: kegStack,
  sunken_throne: sunkenThrone,
};
