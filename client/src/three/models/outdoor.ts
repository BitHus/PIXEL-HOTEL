// 3D furniture: carpentry and farm pieces, plus the crypt and lakeside trophies.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { bl, brass, bx, candle, cy, fire, glass, glow, iron, planks, ring, rod, type Build } from './common.ts';

export const OUTDOOR_SURFACES: Record<string, number> = { plank_table: 0.82, coffin_table: 0.72 };

/** Brick courses on one face (front +z, back -z) of a block, or on both sides (x). */
function courses(g: THREE.Group, w: number, h: number, y: number, zFace: number, b: PaletteName, flip = 1): void {
  const rows = Math.max(1, Math.round(h / 0.22));
  const n = Math.max(2, Math.round(w / 0.32));
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < n; i++) {
      if ((i + r) % 2) continue;
      bx(g, w / n - 0.04, h / rows - 0.04, 0.02, b, -w / 2 + (w / n) * (i + 0.5), y + (h / rows) * r + 0.02, zFace * flip, 0);
    }
  }
}

function stones(g: THREE.Group, w: number, h: number, d: number, y: number, z: number, a: PaletteName, b: PaletteName, back = false): void {
  bx(g, w, h, d, a, 0, y, z, 0.05);
  if (back) courses(g, w, h, y, z - d / 2, b);
  const rows = Math.max(1, Math.round(h / 0.22));
  for (let r = 0; r < rows; r++) {
    const n = Math.max(2, Math.round(w / 0.32));
    for (let i = 0; i < n; i++) {
      if ((i + r) % 2) continue;
      bx(g, w / n - 0.04, h / rows - 0.04, 0.02, b, -w / 2 + (w / n) * (i + 0.5), y + (h / rows) * r + 0.02, z + d / 2, 0);
    }
  }
}

function fireplace(g: THREE.Group, w: number): void {
  // Tester 2 Dec: the back was a plain blue slab. Warm brick (walnut mortar, rust bricks) on the front, back and the chimney.
  stones(g, w * 0.96, 1.3, 0.7, 0, -0.1, 'clay', 'rust', true);
  bx(g, w * 0.5, 0.62, 0.12, 'ink', 0, 0.12, 0.22, 0.04);
  bx(g, w * 0.6, 0.12, 0.5, 'slate', 0, 0, 0.3, 0.03);
  bx(g, w * 1.02, 0.12, 0.84, 'walnut', 0, 1.3, -0.06, 0.03);
  bx(g, 0.6, 0.7, 0.5, 'clay', 0, 1.42, -0.2, 0.04);
  courses(g, 0.6, 0.7, 1.42, 0.05, 'rust');
  courses(g, 0.6, 0.7, 1.42, -0.45, 'rust');
  for (const x of [-0.18, 0.12]) { const l = cy(g, 0.06, 0.06, 0.42, 'walnut', x, 0.18, 0.2, 6); l.rotation.z = Math.PI / 2 + x; }
  bl(g, 0.12, glow('orange', 1.8), 0, 0.28, 0.22, 0);
  bl(g, 0.08, glow('gold', 2), 0.08, 0.32, 0.24, 0);
  cy(g, 0.06, 0.05, 0.18, 'clay', -0.6, 1.42, 0.05, 8);
  candle(g, 0.6, 1.42, 0.05, 0.14);
  fire(g, 0, 0.3, 0.24, 0.14, 3, 4.5);
}

function glassLamp(g: THREE.Group): void {
  cy(g, 0.16, 0.2, 0.08, 'oak', 0, 0, 0, 8);
  cy(g, 0.04, 0.05, 1.1, 'oak', 0, 0.08, 0, 8);
  cy(g, 0.08, 0.06, 0.06, brass(), 0, 1.18, 0, 8);
  cy(g, 0.14, 0.16, 0.26, glow('cyan', 0.6), 0, 1.24, 0, 8);
  cy(g, 0.06, 0.18, 0.1, 'oak', 0, 1.5, 0, 8);
  bl(g, 0.03, brass(), 0, 1.62, 0, 0);
  fire(g, 0, 1.28, 0, 0.05, 1.8, 3.5);
}

function lanternPost(g: THREE.Group): void {
  bx(g, 0.36, 0.12, 0.36, 'slate', 0, 0, 0, 0.03);
  bx(g, 0.12, 2.3, 0.12, 'oak', 0, 0.12, 0, 0.02);
  rod(g, [0, 2.3, 0], [0, 2.32, 0.4], 0.025, iron('dusk'));
  rod(g, [0, 2.0, 0.06], [0, 2.3, 0.3], 0.02, iron('dusk'));
  rod(g, [0, 2.32, 0.4], [0, 2.2, 0.4], 0.01, iron('dusk'));
  cy(g, 0.05, 0.13, 0.08, iron('dusk'), 0, 2.12, 0.4, 6);
  cy(g, 0.1, 0.1, 0.24, glow('butter', 1.1), 0, 1.88, 0.4, 6);
  cy(g, 0.12, 0.1, 0.04, iron('dusk'), 0, 1.84, 0.4, 6);
  fire(g, 0, 1.92, 0.4, 0.05, 2.2, 4.5);
}

function brazier(g: THREE.Group): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    rod(g, [Math.cos(a) * 0.12, 1.05, Math.sin(a) * 0.12], [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], 0.035, iron('slate'));
  }
  ring(g, 0.16, 0.02, iron('slate'), 0, 0.5, 0, 10);
  cy(g, 0.34, 0.18, 0.22, iron('slate'), 0, 1.0, 0, 12);
  ring(g, 0.34, 0.03, iron('dusk'), 0, 1.22, 0, 12);
  cy(g, 0.3, 0.3, 0.02, 'ink', 0, 1.18, 0, 12);
  for (const [x, z] of [[-0.1, 0], [0.1, 0.05], [0, -0.1]] as const) bl(g, 0.09, glow('orange', 1.6), x, 1.24, z, 0);
  fire(g, 0, 1.24, 0, 0.16, 2.6, 4.5);
}

function brickPillar(g: THREE.Group): void {
  bx(g, 0.8, 0.16, 0.8, 'slate', 0, 0, 0, 0.03);
  for (let r = 0; r < 9; r++) {
    bx(g, 0.66, 0.24, 0.66, r % 2 ? 'red' : 'rust', 0, 0.16 + r * 0.24, 0, 0.02);
    bx(g, 0.68, 0.025, 0.68, 'sand', 0, 0.16 + r * 0.24 + 0.22, 0, 0);
  }
  bx(g, 0.84, 0.16, 0.84, 'slate', 0, 2.32, 0, 0.03);
  bx(g, 0.7, 0.36, 0.04, 'crimson', 0, 1.6, 0.35, 0.01);
  bl(g, 0.08, 'gold', 0, 1.78, 0.38, 0).scale.z = 0.3;
}

function clayJug(g: THREE.Group): void {
  const b = bl(g, 0.16, 'clay', 0, 0.16, 0, 1);
  b.scale.y = 1.05;
  cy(g, 0.06, 0.1, 0.16, 'clay', 0, 0.28, 0, 8);
  cy(g, 0.075, 0.06, 0.04, 'rust', 0, 0.44, 0, 8);
  rod(g, [0.07, 0.42, 0], [0.18, 0.34, 0], 0.025, 'clay');
  rod(g, [0.18, 0.34, 0], [0.15, 0.2, 0], 0.025, 'clay');
  bx(g, 0.26, 0.03, 0.26, 'rust', 0, 0.15, 0, 0).scale.set(1.2, 1, 1.2);
  cy(g, 0.05, 0.05, 0.03, 'tan', 0, 0.48, 0, 8);
}

function stonePlanter(g: THREE.Group): void {
  bx(g, 0.72, 0.5, 0.72, 'slate', 0, 0, 0, 0.05);
  bx(g, 0.8, 0.08, 0.8, 'steel', 0, 0.5, 0, 0.03);
  bx(g, 0.64, 0.04, 0.64, 'walnut', 0, 0.5, 0, 0);
  for (const [x, z, r, y] of [[0, 0, 0.24, 0.8], [0.18, 0.12, 0.16, 0.66], [-0.16, 0.14, 0.15, 0.64], [-0.1, -0.16, 0.17, 0.7], [0.16, -0.12, 0.14, 0.7]] as const) bl(g, r, y > 0.75 ? 'green' : 'forest', x, y, z, 1);
  for (const [x, z] of [[0.08, 0.28], [-0.22, 0.05]] as const) bl(g, 0.04, 'butter', x, 0.82, z, 0);
}

function scarecrow(g: THREE.Group): void {
  cy(g, 0.05, 0.05, 1.9, 'oak', 0, 0, -0.05, 6);
  rod(g, [-0.5, 1.35, -0.05], [0.5, 1.35, -0.05], 0.04, 'oak');
  const shirt = cy(g, 0.2, 0.26, 0.6, 'crimson', 0, 0.82, 0, 8);
  shirt.scale.z = 0.6;
  for (const s of [-1, 1]) {
    const sl = cy(g, 0.08, 0.1, 0.42, 'crimson', s * 0.34, 1.35, -0.02, 6);
    sl.rotation.z = (s * Math.PI) / 2;
    sl.position.y = 1.35;
    cy(g, 0.02, 0.06, 0.12, 'butter', s * 0.6, 1.3, -0.02, 5).rotation.z = s * 2.3;
  }
  bx(g, 0.5, 0.06, 0.3, 'walnut', 0, 0.94, 0, 0.01);
  bl(g, 0.17, 'sand', 0, 1.62, 0, 1);
  for (const s of [-1, 1]) bx(g, 0.05, 0.05, 0.02, 'ink', s * 0.06, 1.65, 0.16, 0);
  bx(g, 0.12, 0.02, 0.02, 'ink', 0, 1.56, 0.16, 0);
  cy(g, 0.12, 0.16, 0.18, 'butter', 0, 1.76, 0, 8);
  cy(g, 0.32, 0.32, 0.03, 'butter', 0, 1.76, 0, 12);
  for (let i = 0; i < 5; i++) cy(g, 0.01, 0.03, 0.16, 'butter', -0.16 + i * 0.08, 0.66, 0.12, 4).rotation.x = 0.2;
}

function strawBale(g: THREE.Group): void {
  bx(g, 0.86, 0.56, 0.7, 'butter', 0, 0, 0, 0.08);
  for (const x of [-0.22, 0.22]) {
    bx(g, 0.05, 0.58, 0.72, 'tan', x, -0.005, 0, 0);
    bx(g, 0.05, 0.02, 0.72, 'tan', x, 0.56, 0, 0);
  }
  for (let i = 0; i < 7; i++) bx(g, 0.1, 0.01, 0.012, 'gold', -0.36 + i * 0.12, 0.2 + (i % 3) * 0.1, 0.355, 0).rotation.z = (i % 2 ? 0.3 : -0.3);
  for (let i = 0; i < 4; i++) bx(g, 0.012, 0.012, 0.12, 'sand', -0.3 + i * 0.2, 0.565, (i % 2) * 0.1, 0).rotation.y = i;
}

function plankTable(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.94, d * 0.94, 0.7, 0.12, 'oak', 'walnut', 4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.14, 0.7, 0.14, 'walnut', sx * (w / 2 - 0.22), 0, sz * (d / 2 - 0.22), 0.015);
  for (const s of [-1, 1]) bx(g, w * 0.7, 0.06, 0.06, 'walnut', 0, 0.2, s * (d / 2 - 0.22), 0);
  bx(g, 0.7, 0.012, 0.5, 'cream', 0, 0.82, 0, 0);
}

// ---------- crypt ----------
function boneChair(g: THREE.Group): void {
  bx(g, 0.62, 0.08, 0.6, 'sand', 0, 0.42, 0.02, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.04, 0.04, 0.42, 'cream', sx * 0.24, 0, sz * 0.24, 6);
    bl(g, 0.055, 'cream', sx * 0.24, 0.03, sz * 0.24, 0);
  }
  for (const sx of [-1, 1]) {
    cy(g, 0.04, 0.04, 0.9, 'cream', sx * 0.25, 0.48, -0.26, 6);
    bl(g, 0.06, 'cream', sx * 0.25, 1.4, -0.26, 0);
  }
  for (const y of [0.7, 0.9, 1.1]) rod(g, [-0.24, y, -0.26], [0.24, y, -0.26], 0.025, 'cream');
  const skull = bl(g, 0.13, 'cream', 0, 1.38, -0.24, 1);
  skull.scale.set(1, 0.9, 0.9);
  for (const s of [-1, 1]) bl(g, 0.03, 'ink', s * 0.045, 1.38, -0.13, 0);
}

function skull(g: THREE.Group, x: number, y: number, z: number, r: number, eye: THREE.Material | PaletteName = 'ink'): void {
  bl(g, r, 'cream', x, y + r, z, 1).scale.set(1, 0.95, 0.95);
  bx(g, r * 1.1, r * 0.5, r * 0.9, 'cream', x, y, z + r * 0.15, 0.02);
  for (const s of [-1, 1]) bl(g, r * 0.24, eye, x + s * r * 0.38, y + r * 0.95, z + r * 0.78, 0);
  bx(g, r * 0.14, r * 0.2, 0.02, 'ink', x, y + r * 0.6, z + r * 0.88, 0);
}

function skullLamp(g: THREE.Group): void {
  cy(g, 0.16, 0.18, 0.05, iron('dusk'), 0, 0, 0, 8);
  skull(g, 0, 0.05, 0, 0.16, glow('orange', 2));
  candle(g, 0, 0.36, -0.02, 0.1, 1.6, 0.03);
}

function coffinTable(g: THREE.Group, w: number, d: number): void {
  const top = bx(g, w * 0.9, 0.16, d * 0.76, 'night', 0, 0.56, 0, 0.04);
  top.scale.set(1, 1, 1);
  bx(g, w * 0.82, 0.04, d * 0.66, 'plum', 0, 0.72, 0, 0.01);
  bx(g, 0.1, 0.03, 0.4, 'gold', -w * 0.1, 0.74, 0, 0);
  bx(g, 0.36, 0.03, 0.1, 'gold', -w * 0.1, 0.74, 0.05, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(g, 0.05, 0.08, 0.56, 'night', sx * (w / 2 - 0.2), 0, sz * (d / 2 - 0.18), 6);
  for (const sx of [-1, 1]) bl(g, 0.04, iron('slate'), sx * w * 0.42, 0.64, d * 0.38, 0);
}

function boneThrone(g: THREE.Group, w: number, d: number): void {
  bx(g, w * 0.9, 0.14, d * 0.9, 'slate', 0, 0, 0, 0.04);
  bx(g, w * 0.6, 0.42, d * 0.5, 'sand', 0, 0.14, 0, 0.05);
  bx(g, w * 0.5, 0.08, d * 0.46, 'plum', 0, 0.56, 0.02, 0.03);
  for (let i = 0; i < 7; i++) {
    const x = -w * 0.33 + (i * w * 0.66) / 6;
    const h = 1.6 + (3 - Math.abs(i - 3)) * 0.28;
    cy(g, 0.05, 0.06, h, 'cream', x, 0.14, -d * 0.28, 6);
    bl(g, 0.08, 'cream', x, 0.14 + h, -d * 0.28, 0);
  }
  for (const s of [-1, 1]) {
    rod(g, [s * w * 0.32, 0.5, -d * 0.2], [s * w * 0.32, 0.9, d * 0.22], 0.05, 'cream');
    skull(g, s * w * 0.32, 0.86, d * 0.2, 0.1);
  }
  skull(g, 0, 2.25, -d * 0.24, 0.2, glow('cyan', 1.5));
}

function slimeJar(g: THREE.Group): void {
  cy(g, 0.15, 0.13, 0.32, glass('cyan', 0.35), 0, 0, 0, 10);
  bl(g, 0.11, glow('lime', 0.9), 0, 0.12, 0, 1).scale.y = 0.8;
  bl(g, 0.03, 'ink', -0.04, 0.16, 0.09, 0);
  bl(g, 0.03, 'ink', 0.04, 0.16, 0.09, 0);
  cy(g, 0.1, 0.1, 0.05, 'walnut', 0, 0.32, 0, 10);
  cy(g, 0.16, 0.16, 0.03, 'green', 0, 0.32, 0, 10).scale.set(1, 1, 1);
}

function skullTrophy(g: THREE.Group): void {
  bx(g, 0.5, 0.3, 0.5, 'slate', 0, 0, 0, 0.04);
  bx(g, 0.58, 0.06, 0.58, 'steel', 0, 0.3, 0, 0.02);
  skull(g, 0, 0.36, 0, 0.18);
  for (const s of [-1, 1]) rod(g, [s * 0.14, 0.62, 0], [s * 0.3, 0.86, -0.04], 0.03, 'cream');
}

function mimicChest(g: THREE.Group): void {
  bx(g, 0.78, 0.46, 0.58, 'oak', 0, 0, 0, 0.04);
  const lid = bx(g, 0.8, 0.22, 0.6, 'oak', 0, 0, 0, 0.06);
  lid.rotation.x = -0.45;
  lid.position.set(0, 0.62, -0.1);
  for (const x of [-0.3, 0, 0.3]) bx(g, 0.06, 0.47, 0.6, brass(), x, 0, 0, 0.01);
  bx(g, 0.72, 0.1, 0.5, 'red', 0, 0.42, 0, 0.03);
  for (let i = 0; i < 6; i++) {
    const x = -0.3 + i * 0.12;
    const t = cy(g, 0, 0.035, 0.09, 'cream', x, 0.44, 0.27, 4);
    t.rotation.x = Math.PI;
    t.position.y = 0.5;
  }
  const tongue = bx(g, 0.18, 0.04, 0.34, 'rose', 0.05, 0.42, 0.34, 0.02);
  tongue.rotation.x = 0.5;
  for (const s of [-1, 1]) bl(g, 0.045, glow('butter', 1.4), s * 0.14, 0.66, 0.16, 0);
}

// ---------- lake ----------
function fishTank(g: THREE.Group): void {
  bx(g, 0.62, 0.06, 0.42, 'oak', 0, 0, 0, 0.02);
  bx(g, 0.56, 0.4, 0.36, glass('sky', 0.35), 0, 0.06, 0, 0);
  bx(g, 0.54, 0.28, 0.34, glass('navy', 0.25), 0, 0.07, 0, 0);
  bx(g, 0.54, 0.04, 0.34, 'sand', 0, 0.06, 0, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) bx(g, 0.03, 0.4, 0.03, 'oak', s * 0.28, 0.06, z * 0.17, 0);
  bx(g, 0.62, 0.04, 0.42, 'oak', 0, 0.46, 0, 0.01);
  const f = bl(g, 0.045, 'orange', 0.05, 0.26, 0.02, 0);
  f.scale.set(1.6, 1, 0.6);
  bl(g, 0.03, 'butter', -0.14, 0.18, -0.05, 0).scale.set(1.6, 1, 0.6);
  for (const x of [-0.18, 0.16]) cy(g, 0.008, 0.02, 0.2, 'green', x, 0.1, -0.08, 4);
}

function shellLamp(g: THREE.Group): void {
  cy(g, 0.13, 0.16, 0.05, 'cream', 0, 0, 0, 10);
  const sh = bl(g, 0.17, glow('rose', 0.5), 0, 0.2, 0, 1);
  sh.scale.set(1, 0.9, 0.7);
  for (let i = 0; i < 5; i++) rod(g, [0, 0.06, 0.1], [-0.14 + i * 0.07, 0.34, 0.1], 0.012, 'rose');
  bl(g, 0.05, 'white', 0, 0.12, 0.1, 0);
  fire(g, 0, 0.16, 0.06, 0.03, 1.5, 3);
}

function driftwoodBench(g: THREE.Group, w: number): void {
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) bl(g, 0.2, 'slate', x, 0.12, 0, 0).scale.set(1, 0.8, 0.9);
  const log = cy(g, 0.17, 0.19, w * 0.92, 'tan', 0, 0, 0, 8);
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.32;
  log.scale.set(1, 1, 0.8);
  bx(g, w * 0.8, 0.02, 0.24, 'sand', 0, 0.47, 0, 0);
  for (const x of [-0.4, 0.3]) bl(g, 0.05, iron('steel'), x, 0.36, 0.15, 0);
  rod(g, [0.6, 0.38, 0.1], [0.8, 0.6, 0.15], 0.025, 'tan');
}

function anchor(g: THREE.Group): void {
  bx(g, 0.5, 0.14, 0.5, 'slate', 0, 0, 0, 0.04);
  cy(g, 0.04, 0.04, 0.9, iron('steel'), 0, 0.14, 0, 8);
  rod(g, [-0.2, 0.86, 0], [0.2, 0.86, 0], 0.035, iron('steel'));
  ring(g, 0.07, 0.022, iron('steel'), 0, 1.1, 0, 8).rotation.x = 0;
  for (const s of [-1, 1]) {
    rod(g, [0, 0.22, 0], [s * 0.3, 0.32, 0], 0.035, iron('steel'));
    rod(g, [s * 0.3, 0.32, 0], [s * 0.34, 0.5, 0], 0.035, iron('steel'));
    cy(g, 0, 0.05, 0.1, iron('steel'), s * 0.34, 0.5, 0, 4);
  }
  rod(g, [0.04, 1.06, 0.03], [0.22, 0.2, 0.2], 0.015, 'tan');
}

function sunkenThrone(g: THREE.Group): void {
  bx(g, 0.8, 0.12, 0.78, 'slate', 0, 0, 0, 0.04);
  bx(g, 0.66, 0.36, 0.6, 'forest', 0, 0.12, 0.02, 0.05);
  bx(g, 0.58, 0.08, 0.52, 'pine', 0, 0.48, 0.04, 0.03);
  bx(g, 0.7, 1.6, 0.14, 'forest', 0, 0.12, -0.3, 0.05);
  for (let i = 0; i < 3; i++) cy(g, 0.06, 0.08, 0.4, 'forest', (i - 1) * 0.24, 1.72, -0.3, 6);
  for (let i = 0; i < 3; i++) bl(g, 0.06, 'gold', (i - 1) * 0.24, 2.16, -0.3, 0);
  for (const s of [-1, 1]) bx(g, 0.1, 0.3, 0.56, 'forest', s * 0.32, 0.48, 0.02, 0.03);
  for (const [x, y, c] of [[-0.24, 0.8, 'cyan'], [0.22, 1.2, 'white'], [-0.1, 1.45, 'rose'], [0.3, 0.3, 'steel']] as const) bl(g, 0.05, c, x, y, -0.22, 0);
}

export const OUTDOOR_MODELS: Record<string, Build> = {
  stone_fireplace: (g, w) => fireplace(g, w),
  glass_lamp: glassLamp,
  lantern_post: lanternPost,
  iron_brazier: brazier,
  brick_pillar: brickPillar,
  clay_jug: clayJug,
  stone_planter: stonePlanter,
  scarecrow,
  straw_bale: strawBale,
  plank_table: plankTable,
  bone_chair: boneChair,
  skull_lamp: skullLamp,
  coffin_table: coffinTable,
  bone_throne: boneThrone,
  slime_jar: slimeJar,
  skull_trophy: skullTrophy,
  mimic_chest: mimicChest,
  fish_tank: fishTank,
  shell_lamp: shellLamp,
  driftwood_bench: (g, w) => driftwoodBench(g, w),
  anchor,
  sunken_throne: sunkenThrone,
};
