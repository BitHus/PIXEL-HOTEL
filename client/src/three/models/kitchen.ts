// 3D furniture: the kitchen annex and brewing (stove, hatch, prep table, pantry, sink, kegs, barrels, ovens).
import type * as THREE from 'three';
import { barrel } from './barrel.ts';
import { bl, brass, bx, cy, fire, glass, glow, iron, keg, legs4, mug, planks, rod, type Build } from './common.ts';

export const KITCHEN_SURFACES: Record<string, number> = { prep_table: 0.96, barrel: 0.92, crate: 0.8 };

function stove(g: THREE.Group, w: number): void {
  bx(g, w * 0.95, 0.12, 0.86, 'outline', 0, 0, 0, 0.02);
  bx(g, w * 0.94, 0.74, 0.84, iron('slate'), 0, 0.1, 0, 0.06);
  bx(g, w * 0.98, 0.1, 0.92, iron('dusk'), 0, 0.84, 0, 0.03);
  bx(g, 0.72, 0.44, 0.06, 'ink', -0.4, 0.2, 0.43, 0.02);
  bx(g, 0.56, 0.26, 0.04, glow('orange', 1.6), -0.4, 0.27, 0.46, 0);
  for (let i = 0; i < 4; i++) bx(g, 0.03, 0.3, 0.03, iron('dusk'), -0.62 + i * 0.15, 0.25, 0.48, 0);
  bx(g, 0.5, 0.06, 0.05, brass(), 0.45, 0.6, 0.45, 0);
  bx(g, 0.36, 0.3, 0.03, iron('dusk'), 0.45, 0.22, 0.43, 0.01);
  cy(g, 0.25, 0.21, 0.28, 'ink', 0.45, 0.94, 0.06, 12);
  cy(g, 0.2, 0.2, 0.02, 'rust', 0.45, 1.21, 0.06, 12);
  rod(g, [0.66, 1.12, 0.06], [0.84, 1.14, 0.12], 0.02, 'ink');
  cy(g, 0.16, 0.18, 0.06, iron('dusk'), -0.35, 0.94, 0.1, 10);
  rod(g, [-0.35, 0.98, 0.26], [-0.35, 0.99, 0.48], 0.02, 'walnut');
  bx(g, 0.3, 1.6, 0.3, 'dusk', -0.66, 0.94, -0.26, 0.03);
  bx(g, 0.38, 0.08, 0.38, 'slate', -0.66, 2.5, -0.26, 0.02);
  fire(g, -0.4, 0.22, 0.48, 0.1, 2.5, 3.2);
}

function hatch(g: THREE.Group, w: number): void {
  bx(g, w * 0.95, 0.8, 0.8, 'walnut', 0, 0, 0, 0.03);
  for (const x of [-w / 4, w / 4]) bx(g, w * 0.4, 0.56, 0.04, 'oak', x, 0.12, 0.41, 0.02);
  bx(g, w * 0.99, 0.1, 0.9, 'clay', 0, 0.8, 0, 0.03);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) bx(g, 0.1, 0.72, 0.1, 'walnut', x, 0.9, -0.3, 0.02);
  bx(g, w * 0.98, 0.14, 0.24, 'oak', 0, 1.6, -0.3, 0.03);
  bx(g, w * 0.98, 0.1, 0.3, 'crimson', 0, 1.5, -0.12, 0.02);
  for (let i = 0; i < 4; i++) bx(g, w * 0.22, 0.06, 0.02, i % 2 ? 'cream' : 'crimson', -w * 0.36 + i * w * 0.24, 1.44, 0.04, 0);
  for (const x of [-0.45, 0.35]) {
    cy(g, 0.22, 0.18, 0.04, 'cream', x, 0.9, 0.06, 12);
    bl(g, 0.13, 'sand', x, 1.0, 0.06, 1);
  }
  bx(g, 0.12, 0.1, 0.06, brass(), 0.75, 1.62, -0.14, 0);
}

function prepTable(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.96, d * 0.9, 0.78, 0.18, 'tan', 'oak', 4);
  bx(g, w * 0.9, 0.04, d * 0.8, iron('steel'), 0, 0.28, 0, 0);
  legs4(g, w * 0.96, d * 0.9, 0.8, 0.12, 'oak', 0.04);
  bx(g, 0.5, 0.05, 0.34, 'sand', -0.3, 0.96, 0.02, 0.01);
  bx(g, 0.24, 0.015, 0.05, iron('silver'), -0.3, 1.01, 0.1, 0);
  bx(g, 0.1, 0.03, 0.04, 'walnut', -0.13, 1.01, 0.1, 0);
  for (const [x, c] of [[0.3, 'orange'], [0.42, 'green'], [0.36, 'butter']] as const) bl(g, 0.07, c, x, 1.02, -0.05 + (x - 0.36) * 0.6, 0);
  for (const x of [-0.2, 0.2]) cy(g, 0.12, 0.1, 0.06, iron('slate'), x * 2.4, 0.32, 0, 10);
}

function pantry(g: THREE.Group, w: number): void {
  // Lower cupboard with two doors, open shelves above with jars, a sack and hanging herbs.
  bx(g, w * 0.96, 0.78, 0.66, 'oak', 0, 0, -0.06, 0.03);
  bx(g, w * 0.98, 0.07, 0.72, 'walnut', 0, 0.78, -0.06, 0.02);
  for (const s of [-1, 1]) {
    bx(g, w * 0.43, 0.6, 0.04, 'walnut', s * w * 0.235, 0.1, 0.28, 0.02);
    bx(g, w * 0.33, 0.46, 0.02, 'oak', s * w * 0.235, 0.17, 0.305, 0);
    bl(g, 0.03, brass(), s * 0.08, 0.42, 0.32, 0);
    bx(g, 0.08, 1.0, 0.5, 'walnut', s * (w / 2 - 0.06), 0.85, -0.14, 0.02);
  }
  bx(g, w * 0.94, 1.0, 0.05, 'walnut', 0, 0.85, -0.37, 0);
  for (let i = 0; i < 5; i++) bx(g, 0.02, 1.8, 0.02, 'outline', -w * 0.4 + i * w * 0.2, 0.05, -0.4, 0);
  bx(g, w * 0.86, 0.04, 0.46, 'oak', 0, 1.25, -0.14, 0);
  bx(g, w * 0.98, 0.09, 0.56, 'walnut', 0, 1.85, -0.14, 0.02);
  const jars: [number, number, 'lime' | 'orange' | 'butter' | 'crimson'][] = [[-0.6, 0.85, 'lime'], [-0.4, 0.85, 'orange'], [-0.2, 0.85, 'butter'], [0.3, 1.29, 'crimson'], [0.5, 1.29, 'lime'], [0.68, 1.29, 'orange']];
  for (const [x, y, c] of jars) {
    cy(g, 0.08, 0.08, 0.2, glass('cream', 0.5), x, y, -0.1, 8);
    cy(g, 0.065, 0.065, 0.13, c, x, y, -0.1, 8);
    cy(g, 0.085, 0.085, 0.03, 'tan', x, y + 0.2, -0.1, 8);
  }
  bl(g, 0.2, 'sand', 0.42, 1.03, -0.12, 1).scale.set(1, 0.85, 0.8);
  bl(g, 0.15, 'cream', -0.4, 1.42, -0.12, 1).scale.set(1, 0.8, 0.8);
  rod(g, [-w * 0.44, 1.78, 0.08], [w * 0.44, 1.78, 0.08], 0.015, 'walnut');
  for (const [x, c] of [[-0.55, 'green'], [-0.25, 'rust'], [0.1, 'green'], [0.4, 'butter']] as const) {
    cy(g, 0.02, 0.07, 0.24, c, x, 1.54, 0.08, 6);
  }
}

function sink(g: THREE.Group): void {
  bx(g, 0.82, 0.62, 0.7, 'oak', 0, 0, -0.04, 0.03);
  bx(g, 0.66, 0.46, 0.04, 'walnut', 0, 0.08, 0.32, 0.02);
  bx(g, 0.9, 0.24, 0.78, iron('slate'), 0, 0.62, -0.04, 0.05);
  bx(g, 0.7, 0.04, 0.58, glass('sky', 0.75), 0, 0.78, -0.02, 0);
  bx(g, 0.66, 0.02, 0.54, 'navy', 0, 0.72, -0.02, 0);
  cy(g, 0.05, 0.06, 0.5, iron('steel'), 0.28, 0.86, -0.34, 8);
  rod(g, [0.28, 1.3, -0.34], [0.28, 1.32, -0.12], 0.035, iron('steel'));
  rod(g, [0.3, 1.36, -0.34], [0.12, 1.5, -0.34], 0.022, iron('steel'));
  for (const x of [-0.24, -0.14]) cy(g, 0.12, 0.12, 0.02, 'cream', x, 0.86, -0.1 + x * 0.3, 10).rotation.x = 0.5;
}

function brewing(g: THREE.Group): void {
  barrel(g, 0, 0, 0, 1.15);
  cy(g, 0.06, 0.05, 0.08, brass(), 0, 1.07, 0, 8);
  rod(g, [0, 1.15, 0], [0, 1.3, 0], 0.022, brass());
  bl(g, 0.06, glass('cream', 0.5), 0, 1.32, 0, 1);
  bx(g, 0.04, 0.12, 0.04, brass(), 0, 0.22, 0.52, 0);
  bx(g, 0.2, 0.02, 0.01, 'cream', -0.18, 0.62, 0.45, 0);
}

function kegRack(g: THREE.Group, w: number): void {
  for (const x of [-w / 2 + 0.12, 0, w / 2 - 0.12]) bx(g, 0.1, 0.3, 0.7, 'walnut', x, 0, 0, 0.02);
  for (const x of [-w / 4, w / 4]) {
    keg(g, x, 0.1, 0.02, 0.3, 0.66, 'walnut', 'dusk', 'z', 'oak');
    cy(g, 0.03, 0.03, 0.1, brass(), x, 0.3, 0.38, 6).rotation.x = Math.PI / 2;
    cy(g, 0.07, 0.07, 0.01, 'orange', x, 0.52, 0.36, 8).rotation.x = Math.PI / 2;
  }
  keg(g, 0, 0.62, 0.02, 0.25, 0.58, 'walnut', 'dusk', 'z', 'oak');
}

function kegStack(g: THREE.Group): void {
  for (const x of [-0.2, 0.2]) keg(g, x, 0, 0, 0.19, 0.7, 'clay', iron('steel'), 'z', 'sand');
  keg(g, 0, 0.33, 0, 0.19, 0.7, 'clay', iron('steel'), 'z', 'sand');
  for (const x of [-0.25, 0.25]) bx(g, 0.08, 0.06, 0.7, 'walnut', x, 0, 0, 0);
}

function brickOven(g: THREE.Group, w: number): void {
  bx(g, w * 0.94, 0.5, 0.86, 'slate', 0, 0, 0, 0.04);
  const dome = bl(g, 0.66, 'rust', 0, 0.5, -0.02, 2);
  dome.scale.set(1.35, 0.95, 0.65);
  for (let i = 0; i < 5; i++) bx(g, 0.14, 0.05, 0.02, 'crimson', -0.6 + i * 0.3, 0.75 + (i % 2) * 0.18, 0.4 - Math.abs(i - 2) * 0.08, 0);
  bx(g, 0.5, 0.36, 0.12, 'ink', 0, 0.5, 0.36, 0.08);
  bx(g, 0.4, 0.22, 0.04, glow('orange', 1.6), 0, 0.53, 0.42, 0.02);
  bx(g, 0.6, 0.06, 0.2, 'slate', 0, 0.44, 0.42, 0.02);
  cy(g, 0.12, 0.14, 0.5, 'red', 0.3, 1.0, -0.2, 8);
  rod(g, [0.5, 0.5, 0.5], [0.85, 1.1, 0.45], 0.02, 'walnut');
  bx(g, 0.22, 0.02, 0.18, 'walnut', 0.45, 0.47, 0.52, 0);
}

function crate(g: THREE.Group): void {
  bx(g, 0.78, 0.76, 0.78, 'tan', 0, 0, 0, 0.02);
  for (const y of [0.02, 0.68]) for (const s of [-1, 1]) {
    bx(g, 0.82, 0.08, 0.06, 'oak', 0, y, s * 0.39, 0);
    bx(g, 0.06, 0.08, 0.82, 'oak', s * 0.39, y, 0, 0);
  }
  for (const s of [-1, 1]) {
    bx(g, 0.06, 0.76, 0.06, 'oak', s * 0.38, 0, 0.38, 0);
    rod(g, [-0.33 * s, 0.1, 0.4], [0.33 * s, 0.66, 0.4], 0.03, 'oak');
  }
  for (const y of [0.25, 0.5]) bx(g, 0.72, 0.01, 0.01, 'walnut', 0, y, 0.395, 0);
  bx(g, 0.78, 0.02, 0.78, 'sand', 0, 0.76, 0, 0);
}

function farmBarrel(g: THREE.Group): void {
  barrel(g, 0, 0, 0, 1, 'walnut', 'steel');
  cy(g, 0.28, 0.28, 0.02, 'navy', 0, 0.87, 0, 12);
  cy(g, 0.26, 0.26, 0.01, glass('sky', 0.7), 0, 0.885, 0, 12);
  rod(g, [0.1, 0.88, 0.05], [0.3, 1.2, -0.15], 0.02, 'tan');
  cy(g, 0.07, 0.06, 0.06, 'tan', 0.1, 0.86, 0.05, 8);
}

export const KITCHEN_MODELS: Record<string, Build> = {
  stove: (g, w) => stove(g, w),
  serving_hatch: (g, w) => hatch(g, w),
  prep_table: prepTable,
  pantry: (g, w) => pantry(g, w),
  sink,
  brewing_barrel: brewing,
  barrel: (g) => { barrel(g, 0, 0, 0, 1, 'oak', 'steel'); mug(g, 0.1, 0.92, 0.05, 0.8, 'walnut', false); },
  farm_barrel: farmBarrel,
  keg_rack: (g, w) => kegRack(g, w),
  keg_stack: kegStack,
  brick_oven: (g, w) => brickOven(g, w),
  crate,
};
