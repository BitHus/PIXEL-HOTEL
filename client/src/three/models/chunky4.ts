// FURNITURE ROUND 4 (artist, 2 Dec; docs/ART-FURNITURE-3D.md): the worst of the never-rebuilt builds, chunky (CH1-CH8):
// the wall pieces with sticks and strings (fishing net, iron and pearl chandeliers, bat-wing fan, mounted fish) and the dark or
// spindly floor pieces (skull trophy, mimic chest, lollipop lamp, stone planter). Ids, footprints, wall plane, fire() spots
// (light, range) and heights as before; models.ts spreads CHUNKY4_MODELS last.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { matLook } from '../kit.ts';
import { brass, cy, fire, glow, iron, rod, type Build } from './common.ts';
import { fatCandle, rb, sph } from './chunky.ts';
import { cyX, disc, dot, ex, skull } from './chunky2.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const gloss = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.16, metal: 0.04 });

/** A fat round torus (a ring you can see on a phone): radius r, tube t, lying flat at (x, y, z). */
function fatRing(p: THREE.Object3D, r: number, t: number, c: THREE.Material | PaletteName, x: number, y: number, z: number, seg = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, seg), typeof c === 'string' ? matLook(c, {}) : c);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  p.add(m);
  return m;
}

// ---------- wall pieces ----------

/** Fishing net: a thick oak pole, the net as 3 fat sagging cords + 3 drops (no hair-thin grid), two cork floats, a crab and a starfish. */
const fishingNet: Build = (g, w) => {
  const W = w * 0.92;
  cyX(g, 0.06, W, 'oak', 0, 1.4, WALL + 0.08, 8);
  for (const s of [-1, 1]) dot(g, 0.075, 'walnut', s * W * 0.5, 1.4, WALL + 0.08);
  // The net: a soft sand sheet with a few raised cords (one big shape, the cords say "net").
  const sheet = ex(g, [[-W * 0.46, 0], [W * 0.46, 0], [W * 0.4, -0.5], [W * 0.18, -0.86], [-W * 0.16, -0.9], [-W * 0.42, -0.52]], 0.04, 'clay', 0, 1.36, WALL + 0.05, 0.015); // clay: a sand net vanished on the sand wall
  sheet.position.set(0, 1.36, WALL + 0.05);
  for (const [y, k] of [[1.18, 0.9], [0.96, 0.78], [0.74, 0.55]] as const) rod(g, [-W * 0.44 * k, y + 0.04, WALL + 0.11], [W * 0.44 * k, y - 0.02, WALL + 0.11], 0.026, 'cream', 6);
  for (const x of [-0.28, 0, 0.28]) rod(g, [x * W, 1.36, WALL + 0.11], [x * W * 0.8, 0.56 + Math.abs(x) * 0.3, WALL + 0.11], 0.024, 'cream', 6);
  for (const [x, y] of [[-0.36, 1.02], [0.38, 0.86]] as const) { const f = sph(g, 0.08, 'red', x * W, y, WALL + 0.15); f.scale.set(1, 1.25, 0.8); }
  // A starfish and a crab caught in it.
  ex(g, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? 0.05 : 0.13; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; }), 0.04, 'butter', -0.1 * W, 0.84, WALL + 0.12, 0.012);
  const crab = sph(g, 0.1, 'crimson', 0.14 * W, 1.12, WALL + 0.14);
  crab.scale.set(1.3, 0.8, 0.6);
  for (const s of [-1, 1]) dot(g, 0.05, 'crimson', 0.14 * W + s * 0.15, 1.15, WALL + 0.15);
  for (const s of [-1, 1]) dot(g, 0.025, 'cream', 0.14 * W + s * 0.04, 1.2, WALL + 0.2);
};

/** Iron chandelier: a fat dusk-iron hoop on three short thick chains, four fat candles on brass cups, a heavy bracket. Light as before. */
const ironChandelier: Build = (g, w) => {
  rb(g, 0.14, 0.32, 0.1, iron('dusk'), 0, 1.34, WALL + 0.05, 0.03);
  rod(g, [0, 1.6, WALL + 0.06], [0, 1.6, 0.36], 0.04, iron('dusk'), 6);
  dot(g, 0.06, iron('dusk'), 0, 1.6, 0.36);
  const R = Math.max(0.26, w * 0.3);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    rod(g, [0, 1.58, 0.36], [Math.cos(a) * R, 1.18, 0.36 + Math.sin(a) * R * 0.8], 0.028, iron('dusk'), 5);
  }
  fatRing(g, R, 0.05, iron('slate'), 0, 1.14, 0.36, 18).scale.set(1, 0.8, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * R;
    const z = 0.36 + Math.sin(a) * R * 0.8;
    cy(g, 0.075, 0.05, 0.06, brass(), x, 1.13, z, 8);
    fatCandle(g, x, 1.19, z, 0.14, i === 0 ? 2.2 : 0, 0.05);
  }
  sph(g, 0.08, iron('dusk'), 0, 1.05, 0.36).scale.y = 1.3;
};

/** Pearl chandelier: a fat rose shell dome on a brass arm, a lit pearl inside, six fat pearls hanging on short brass drops. */
const pearlChandelier: Build = (g) => {
  rb(g, 0.12, 0.26, 0.08, brass(), 0, 1.44, WALL + 0.04, 0.03);
  rod(g, [0, 1.62, WALL + 0.05], [0, 1.62, 0.32], 0.035, brass(), 6);
  rod(g, [0, 1.62, 0.32], [0, 1.46, 0.32], 0.035, brass(), 6);
  const shell = sph(g, 0.26, gloss('rose'), 0, 1.3, 0.32);
  shell.scale.set(1, 0.55, 1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rod(g, [Math.sin(a) * 0.05, 1.44, 0.32 + Math.cos(a) * 0.05], [Math.sin(a) * 0.24, 1.3, 0.32 + Math.cos(a) * 0.24], 0.03, gloss('orchid'), 5);
  }
  fatRing(g, 0.27, 0.035, brass(), 0, 1.22, 0.32, 18);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const x = Math.cos(a) * 0.24;
    const z = 0.32 + Math.sin(a) * 0.24;
    const y = 1.08 - (i % 2) * 0.07;
    rod(g, [x, 1.2, z], [x, y + 0.05, z], 0.018, brass(), 4);
    sph(g, 0.06, gloss('white'), x, y, z);
  }
  sph(g, 0.09, glow('white', 1.2), 0, 1.12, 0.32);
  fire(g, 0, 1.08, 0.32, 0.04, 1.8, 3.5);
};

/** Bat-wing fan: two fat leathery wings (extruded shapes in plum with dusk ribs) from a brass boss, no thin vanes. */
const batWingFan: Build = (g, w) => {
  const R = w * 0.46;
  for (const s of [-1, 1]) {
    const pts: [number, number][] = [[0, 0], [R * 0.25, R * 0.55], [R * 0.6, R * 0.66], [R * 0.72, R * 0.44], [R, R * 0.38], [R * 0.86, R * 0.14], [R * 0.95, -0.02], [R * 0.6, 0.02], [R * 0.36, -0.12]];
    const wing = ex(g, pts.map(([x, y]) => [s * x, y] as [number, number]), 0.05, 'plum', 0, 0.82, WALL + 0.05, 0.015);
    wing.position.set(0, 0.82, WALL + 0.05);
    for (const [x, y] of [[0.6, 0.66], [1, 0.38], [0.95, -0.02]] as const) rod(g, [0, 0.84, WALL + 0.12], [s * R * x * 0.95, 0.82 + R * y * 0.95, WALL + 0.12], 0.026, 'dusk', 5);
  }
  sph(g, 0.12, 'dusk', 0, 0.84, WALL + 0.12);
  dot(g, 0.06, brass(), 0, 0.86, WALL + 0.22);
};

/** Mounted fish: an oak shield plaque, a fat silver-blue fish with a light belly, a sky fin, a big eye, a brass name plate. */
const mountedFish: Build = (g, w) => {
  rb(g, w * 0.88, 0.52, 0.08, 'oak', 0, 0.94, WALL + 0.04, 0.06, 2);
  rb(g, w * 0.76, 0.42, 0.04, 'walnut', 0, 0.99, WALL + 0.09, 0.04);
  const body = sph(g, 0.22, 'steel', -0.04, 1.2, WALL + 0.16);
  body.scale.set(1.55, 0.72, 0.45);
  const belly = sph(g, 0.17, 'silver', -0.06, 1.14, WALL + 0.19);
  belly.scale.set(1.6, 0.5, 0.4);
  const tail = ex(g, [[0, 0], [0.2, 0.16], [0.17, 0], [0.2, -0.16]], 0.05, 'sky', 0.27, 1.2, WALL + 0.14, 0.012);
  tail.position.set(0.27, 1.2, WALL + 0.14);
  const fin = ex(g, [[-0.1, 0], [0.04, 0.12], [0.12, 0]], 0.04, 'sky', -0.02, 1.33, WALL + 0.15, 0.01);
  fin.position.set(-0.02, 1.33, WALL + 0.15);
  dot(g, 0.045, 'white', -0.27, 1.24, WALL + 0.25);
  dot(g, 0.025, 'night', -0.28, 1.24, WALL + 0.28);
  rb(g, 0.34, 0.08, 0.03, brass(), 0, 0.99, WALL + 0.115, 0.015);
};

// ---------- floor pieces ----------

/** Skull trophy: a two-tone stone plinth, a big skull, two fat curling horns (three thick segments each, cream to tan). */
const skullTrophy: Build = (g) => {
  rb(g, 0.56, 0.12, 0.56, 'slate', 0, 0, 0, 0.04);
  rb(g, 0.46, 0.24, 0.46, 'steel', 0, 0.1, 0, 0.05);
  rb(g, 0.54, 0.07, 0.54, 'silver', 0, 0.32, 0, 0.03);
  skull(g, 0, 0.38, 0.02, 0.2);
  for (const s of [-1, 1]) {
    const pts: [number, number, number][] = [[s * 0.15, 0.68, 0], [s * 0.3, 0.78, -0.03], [s * 0.38, 0.94, -0.02], [s * 0.32, 1.06, 0.02]];
    for (let i = 0; i < 3; i++) rod(g, pts[i]!, pts[i + 1]!, 0.065 - i * 0.015, i < 2 ? 'cream' : 'tan', 7);
    dot(g, 0.035, 'tan', pts[3]![0], pts[3]![1], pts[3]![2]);
  }
};

/** Mimic chest: a fat oak chest with the lid open like a jaw, big cream teeth, a rose tongue, two glowing eyes under the lid, brass bands. */
const mimicChest: Build = (g) => {
  rb(g, 0.8, 0.44, 0.6, 'oak', 0, 0.02, 0, 0.06, 2);
  rb(g, 0.84, 0.08, 0.64, 'walnut', 0, 0, 0, 0.03);
  for (const x of [-0.27, 0.27]) rb(g, 0.08, 0.46, 0.63, brass(), x, 0.02, 0, 0.02);
  rb(g, 0.72, 0.07, 0.5, 'crimson', 0, 0.42, 0, 0.03);
  const lid = new THREE.Group();
  lid.position.set(0, 0.46, -0.28);
  lid.rotation.x = -0.6;
  rb(lid, 0.82, 0.2, 0.6, 'oak', 0, 0, 0.3, 0.07, 2);
  for (const x of [-0.27, 0.27]) rb(lid, 0.08, 0.22, 0.62, brass(), x, -0.005, 0.3, 0.02);
  for (let i = 0; i < 5; i++) { const t = cy(lid, 0.055, 0, 0.1, 'cream', -0.28 + i * 0.14, 0, 0, 4); t.rotation.x = Math.PI; t.position.set(-0.28 + i * 0.14, -0.04, 0.56); }
  g.add(lid);
  for (let i = 0; i < 5; i++) cy(g, 0.055, 0, 0.11, 'cream', -0.28 + i * 0.14, 0.46, 0.27, 4);
  const tongue = rb(g, 0.2, 0.05, 0.36, 'rose', 0.05, 0.44, 0.24, 0.025);
  tongue.rotation.x = 0.45;
  for (const s of [-1, 1]) dot(g, 0.055, glow('butter', 1.4), s * 0.15, 0.6, 0.12);
};

/** Lollipop lamp: a puffy cream base, a FAT striped stick, a big lit sugar-glass disc with a fat swirl and a bow. Light as before. */
const lollipopLamp: Build = (g) => {
  rb(g, 0.54, 0.12, 0.54, gloss('cream'), 0, 0, 0, 0.06, 2);
  for (let i = 0; i < 7; i++) cy(g, 0.065, 0.065, 0.18, gloss(i % 2 ? 'rose' : 'white'), 0, 0.12 + i * 0.18, 0, 10);
  const pop = disc(g, 0.36, 0.16, matLook('rose', { rough: 0.1, opacity: 0.82, glow: 0.5 }), 0, 1.82, 0, 20);
  pop.rotation.x = Math.PI / 2;
  const sw = fatRing(g, 0.22, 0.045, gloss('magenta'), 0, 1.82, 0.08, 18);
  sw.rotation.x = 0;
  dot(g, 0.08, gloss('magenta'), 0, 1.82, 0.1);
  for (const s of [-1, 1]) { const b = rb(g, 0.16, 0.11, 0.06, gloss('crimson'), 0, 0, 0, 0.03); b.rotation.z = s * 0.5; b.position.set(s * 0.09, 1.42, 0.04); }
  dot(g, 0.05, gloss('crimson'), 0, 1.47, 0.07);
  dot(g, 0.06, matLook('white', { glow: 0.9 }), -0.15, 1.96, 0.16);
  fire(g, 0, 1.72, 0, 0.06, 1.8, 4);
};

/** Stone planter: a warm sandstone tub (no dark slate block) with a fat rim, a round green shrub and three butter flowers. */
const stonePlanter: Build = (g) => {
  rb(g, 0.66, 0.08, 0.66, 'steel', 0, 0, 0, 0.03);
  rb(g, 0.62, 0.46, 0.62, 'tan', 0, 0.06, 0, 0.06, 2);
  rb(g, 0.74, 0.1, 0.74, 'sand', 0, 0.48, 0, 0.04, 2);
  rb(g, 0.58, 0.04, 0.58, 'walnut', 0, 0.53, 0, 0.02);
  for (const [x, z, r, y, c] of [[0, 0, 0.25, 0.8, 'green'], [0.18, 0.13, 0.17, 0.68, 'forest'], [-0.17, 0.14, 0.16, 0.66, 'green'], [-0.1, -0.16, 0.17, 0.72, 'forest'], [0.15, -0.12, 0.15, 0.72, 'green']] as const) sph(g, r, c, x, y, z);
  for (const [x, y, z] of [[0.08, 0.98, 0.18], [-0.2, 0.86, 0.2], [0.24, 0.82, -0.02]] as const) {
    sph(g, 0.06, 'butter', x, y, z);
    dot(g, 0.03, 'orange', x, y + 0.01, z + 0.05);
  }
};

/** Round 4 type ids (models.ts spreads this last). */
export const CHUNKY4_MODELS: Record<string, Build> = {
  fishing_net: fishingNet,
  iron_chandelier: ironChandelier,
  pearl_chandelier: pearlChandelier,
  bat_wing_fan: batWingFan,
  mounted_fish: mountedFish,
  skull_trophy: skullTrophy,
  mimic_chest: mimicChest,
  lollipop_lamp: lollipopLamp,
  stone_planter: stonePlanter,
};
