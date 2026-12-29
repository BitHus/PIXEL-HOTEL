// 3D furniture: back-wall pieces. Built facing +z with their back on the wall plane (z = -d/2), y = 0 at the item's bottom.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { bl, brass, bx, candle, cy, fire, glow, iron, mug, ring, rod, type Build } from './common.ts';

const W = -0.06; // the wall plane

function plaque(g: THREE.Group, w: number, h: number, y: number, c: PaletteName = 'walnut'): void {
  bx(g, w, h, 0.06, c, 0, y, W + 0.03, 0.03);
}

function hangingSign(g: THREE.Group, w: number): void {
  rod(g, [0, 1.5, W], [0, 1.5, 0.5], 0.03, iron('dusk'));
  bx(g, 0.06, 0.2, 0.06, iron('dusk'), 0, 1.4, W + 0.03, 0);
  for (const x of [-0.25, 0.25]) rod(g, [x, 1.5, 0.35], [x, 1.32, 0.35], 0.01, iron('dusk'));
  bx(g, w * 0.78, 0.6, 0.06, 'oak', 0, 0.72, 0.35, 0.03);
  bx(g, w * 0.66, 0.48, 0.02, 'walnut', 0, 0.78, 0.39, 0);
  mug(g, -0.16, 0.86, 0.4, 1.1, 'cream', false);
  bx(g, 0.24, 0.04, 0.01, 'cream', 0.14, 0.94, 0.405, 0);
  bx(g, 0.18, 0.04, 0.01, 'cream', 0.14, 0.86, 0.405, 0);
}

function banner(g: THREE.Group, w: number, cloth: PaletteName, trim: PaletteName, crown = false): void {
  rod(g, [-w * 0.46, 1.66, W + 0.06], [w * 0.46, 1.66, W + 0.06], 0.025, iron('dusk'));
  for (const s of [-1, 1]) bl(g, 0.035, brass(), s * w * 0.46, 1.66, W + 0.06, 0);
  bx(g, w * 0.7, 1.3, 0.03, cloth, 0, 0.36, W + 0.05, 0.01);
  for (const s of [-1, 1]) bx(g, w * 0.35, 0.36, 0.03, cloth, s * w * 0.175, 0.1, W + 0.05, 0).rotation.z = s * 0.5;
  bx(g, w * 0.72, 0.05, 0.035, trim, 0, 1.52, W + 0.06, 0);
  bx(g, w * 0.72, 0.04, 0.035, trim, 0, 0.4, W + 0.06, 0);
  if (crown) {
    bx(g, 0.3, 0.12, 0.03, trim, 0, 1.0, W + 0.075, 0);
    for (const x of [-0.12, 0, 0.12]) bx(g, 0.05, 0.1, 0.03, trim, x, 1.12, W + 0.075, 0);
  } else bl(g, 0.12, trim, 0, 1.0, W + 0.07, 0).scale.z = 0.25;
}

function mugShelf(g: THREE.Group, w: number): void {
  bx(g, w * 0.9, 0.06, 0.3, 'oak', 0, 0.8, W + 0.15, 0.01);
  for (const s of [-1, 1]) {
    bx(g, 0.05, 0.22, 0.05, 'walnut', s * w * 0.36, 0.58, W + 0.03, 0);
    rod(g, [s * w * 0.36, 0.6, W + 0.03], [s * w * 0.36, 0.8, W + 0.24], 0.02, 'walnut');
  }
  for (const [x, c] of [[-0.38, 'oak'], [-0.08, 'cream'], [0.24, 'oak']] as const) mug(g, x, 0.86, W + 0.17, 1, c, false);
  bl(g, 0.07, brass(), 0.46, 0.93, W + 0.15, 0);
  for (const x of [-0.3, 0, 0.3]) mug(g, x, 0.42, W + 0.1, 0.9, 'walnut', false);
  rod(g, [-0.4, 0.62, W + 0.03], [0.4, 0.62, W + 0.03], 0.015, brass());
}

function menuBoard(g: THREE.Group, w: number): void {
  plaque(g, w * 0.72, 1.0, 0.3, 'walnut');
  bx(g, w * 0.62, 0.86, 0.02, 'night', 0, 0.37, W + 0.07, 0);
  for (let i = 0; i < 5; i++) {
    bx(g, w * (i === 0 ? 0.36 : 0.32), 0.035, 0.01, i === 0 ? 'butter' : 'cream', -w * 0.06, 1.05 - i * 0.14, W + 0.08, 0);
    if (i > 0) bl(g, 0.025, 'gold', w * 0.2, 1.065 - i * 0.14, W + 0.08, 0);
  }
  bx(g, 0.3, 0.06, 0.06, 'walnut', 0.25, 0.24, W + 0.1, 0);
  cy(g, 0.012, 0.012, 0.1, 'white', 0.18, 0.3, W + 0.11, 4).rotation.z = Math.PI / 2;
}

function tankardRack(g: THREE.Group, w: number): void {
  plaque(g, w * 0.86, 0.18, 1.0, 'walnut');
  for (const x of [-0.42, -0.14, 0.14, 0.42]) {
    rod(g, [x, 1.08, W + 0.06], [x, 1.06, W + 0.2], 0.018, brass());
    const c = x > 0 ? 'oak' : 'clay';
    cy(g, 0.075, 0.085, 0.2, c, x, 0.76, W + 0.15, 8);
    cy(g, 0.088, 0.088, 0.03, iron('slate'), x, 0.8, W + 0.15, 8);
    bx(g, 0.03, 0.12, 0.03, c, x, 0.82, W + 0.24, 0);
  }
  plaque(g, w * 0.86, 0.12, 0.55, 'walnut');
}

function dartboard(g: THREE.Group): void {
  plaque(g, 0.62, 0.66, 0.66, 'oak');
  const rings: [number, PaletteName][] = [[0.27, 'ink'], [0.23, 'cream'], [0.17, 'crimson'], [0.11, 'cream'], [0.05, 'crimson'], [0.02, 'forest']];
  rings.forEach(([r, c], i) => cy(g, r, r, 0.03, c, 0, 0.99, W + 0.07 + i * 0.006, 16).rotation.x = Math.PI / 2);
  for (const [x, y] of [[0.06, 1.04], [-0.1, 0.92]] as const) {
    rod(g, [x, y, W + 0.11], [x + 0.04, y + 0.03, W + 0.28], 0.01, 'walnut');
    bx(g, 0.06, 0.04, 0.01, 'butter', x + 0.04, y + 0.02, W + 0.28, 0);
  }
}

function hangingLantern(g: THREE.Group): void {
  bx(g, 0.06, 0.24, 0.06, iron('dusk'), 0, 1.4, W + 0.03, 0);
  rod(g, [0, 1.6, W + 0.03], [0, 1.62, 0.28], 0.022, iron('dusk'));
  rod(g, [0, 1.62, 0.28], [0, 1.4, 0.28], 0.01, iron('dusk'));
  cy(g, 0.05, 0.15, 0.1, iron('dusk'), 0, 1.3, 0.28, 6);
  cy(g, 0.12, 0.12, 0.3, glow('butter', 1.1), 0, 1.0, 0.28, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bx(g, 0.02, 0.32, 0.02, iron('dusk'), Math.cos(a) * 0.13, 0.99, 0.28 + Math.sin(a) * 0.13, 0);
  }
  cy(g, 0.15, 0.12, 0.05, iron('dusk'), 0, 0.95, 0.28, 6);
  fire(g, 0, 1.06, 0.28, 0.06, 1.8, 3.5);
}

function ironChandelier(g: THREE.Group, w: number): void {
  bx(g, 0.08, 0.26, 0.08, iron('dusk'), 0, 1.36, W + 0.04, 0);
  rod(g, [0, 1.56, W + 0.04], [0, 1.6, 0.36], 0.025, iron('dusk'));
  for (const s of [-1, 1]) rod(g, [0, 1.6, 0.36], [s * 0.3, 1.15, 0.36], 0.01, iron('dusk'));
  rod(g, [0, 1.6, 0.36], [0, 1.15, 0.36], 0.01, iron('dusk'));
  ring(g, w * 0.3, 0.03, iron('slate'), 0, 1.12, 0.36, 12);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * w * 0.3;
    const z = 0.36 + Math.sin(a) * w * 0.3 * 0.7;
    cy(g, 0.05, 0.03, 0.04, iron('slate'), x, 1.12, z, 6);
    candle(g, x, 1.16, z, 0.12, i === 0 ? 2.2 : 0, 0.03);
  }
}

function spiceBundle(g: THREE.Group): void {
  rod(g, [-0.32, 1.32, W + 0.04], [0.32, 1.32, W + 0.04], 0.02, 'walnut');
  const bunches: [number, PaletteName, number][] = [[-0.22, 'green', 0.5], [0, 'rust', 0.42], [0.22, 'forest', 0.55]];
  for (const [x, c, h] of bunches) {
    rod(g, [x, 1.32, W + 0.05], [x, 1.2, W + 0.08], 0.008, 'sand');
    cy(g, 0.02, 0.1, h, c, x, 1.2 - h, W + 0.1, 7);
    ring(g, 0.03, 0.012, 'sand', x, 1.16, W + 0.1, 6);
  }
  bl(g, 0.05, 'crimson', 0.12, 0.92, W + 0.12, 0);
  bl(g, 0.05, 'crimson', 0.1, 0.84, W + 0.12, 0);
}

/** 29 DEC: a proud stag on a carved shield (it was a cuddly head with sticks): a strong neck, a long muzzle, ears out to the side, antlers that sweep up in one bent beam with three tines. */
function antlerMount(g: THREE.Group): void {
  for (const [w, h, c, z] of [[0.46, 0.5, 'walnut', 0.025], [0.38, 0.42, 'oak', 0.05]] as const) {
    bx(g, w, h * 0.6, 0.04, c, 0, 0.98 - h * 0.12, W + z, 0.02);
    const tip = bx(g, w * 0.707, w * 0.707, 0.038, c, 0, 0, 0, 0.02);
    tip.rotation.z = Math.PI / 4;
    tip.position.set(0, 0.98 - h * 0.12, W + z);
  }
  rod(g, [0, 0.84, W + 0.04], [0, 1.02, W + 0.24], 0.115, 'clay', 8);
  bl(g, 0.115, 'clay', 0, 1.05, W + 0.27, 1).scale.set(0.92, 0.95, 1.05);
  rod(g, [0, 1.03, W + 0.3], [0, 0.95, W + 0.46], 0.062, 'clay', 8);
  bl(g, 0.064, 'tan', 0, 0.94, W + 0.46, 1).scale.set(1, 0.85, 0.9);
  bl(g, 0.028, 'outline', 0, 0.962, W + 0.51, 0);
  bl(g, 0.09, 'tan', 0, 0.86, W + 0.17, 0).scale.set(1, 1.2, 0.7);
  for (const s of [-1, 1]) {
    bl(g, 0.02, 'outline', s * 0.078, 1.075, W + 0.345, 0);
    const ear = bl(g, 0.075, 'clay', s * 0.17, 1.1, W + 0.22, 0);
    ear.scale.set(1.25, 0.5, 0.4);
    ear.rotation.z = s * 0.35;
    // One bent beam, thinner at every joint, and its tines.
    const beam: [number, number, number][] = [[s * 0.05, 1.13, W + 0.24], [s * 0.15, 1.24, W + 0.18], [s * 0.3, 1.33, W + 0.17], [s * 0.38, 1.46, W + 0.2], [s * 0.36, 1.6, W + 0.24]];
    for (let i = 0; i + 1 < beam.length; i++) rod(g, beam[i]!, beam[i + 1]!, 0.027 - i * 0.004, i < 2 ? 'tan' : 'sand', 6);
    for (let i = 1; i + 1 < beam.length; i++) bl(g, 0.028 - i * 0.004, i < 2 ? 'tan' : 'sand', ...beam[i]!, 0);
    for (const [i, x, y, z] of [[1, 0.13, 1.33, 0.3], [2, 0.27, 1.48, 0.24], [3, 0.49, 1.55, 0.22]] as const) rod(g, beam[i]!, [s * x, y, W + z], 0.013, 'cream', 5);
  }
}

function wallTorch(g: THREE.Group): void {
  bx(g, 0.14, 0.3, 0.05, iron('dusk'), 0, 0.85, W + 0.025, 0);
  rod(g, [0, 0.95, W + 0.05], [0, 1.0, 0.16], 0.025, iron('dusk'));
  const t = cy(g, 0.06, 0.04, 0.42, 'walnut', 0, 0.82, 0.16, 6);
  t.rotation.x = 0.25;
  cy(g, 0.075, 0.065, 0.08, iron('dusk'), 0, 1.18, 0.2, 6);
  bl(g, 0.06, glow('orange', 1.5), 0, 1.26, 0.2, 0);
  fire(g, 0, 1.24, 0.2, 0.1, 2.2, 4);
}

function batWingFan(g: THREE.Group, w: number): void {
  // Two leathery wings spread from a centre boss, each made of ribbed vanes.
  const cx = 0;
  const cyy = 0.9;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = 0.15 + i * 0.36;
    const len = w * 0.48 - i * 0.06;
    const vane = bx(g, len, 0.2 - i * 0.02, 0.025, i % 2 ? 'plum' : 'dusk', 0, 0, 0, 0.01);
    vane.rotation.z = s * a;
    vane.position.set(cx + s * Math.cos(a) * len * 0.5, cyy + Math.sin(a) * len * 0.5, W + 0.05 + i * 0.006);
    rod(g, [cx, cyy, W + 0.1], [cx + s * Math.cos(a) * len, cyy + Math.sin(a) * len, W + 0.1], 0.02, 'night');
  }
  bl(g, 0.1, 'dusk', cx, cyy, W + 0.08, 0);
  bl(g, 0.045, brass(), cx, cyy, W + 0.16, 0);
}

function mountedFish(g: THREE.Group, w: number): void {
  plaque(g, w * 0.9, 0.5, 0.95, 'oak');
  const body = bl(g, 0.24, iron('steel'), -0.05, 1.2, W + 0.12, 1);
  body.scale.set(1.6, 0.7, 0.35);
  bl(g, 0.12, 'silver', -0.08, 1.15, W + 0.15, 0).scale.set(2, 0.5, 0.3);
  const tail = cy(g, 0, 0.16, 0.2, iron('slate'), 0.42, 1.2, W + 0.12, 4);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(0.44, 1.2, W + 0.12);
  bl(g, 0.03, 'ink', -0.34, 1.24, W + 0.2, 0);
  bx(g, 0.3, 0.05, 0.01, brass(), 0, 1.0, W + 0.065, 0);
}

function fishingNet(g: THREE.Group, w: number): void {
  for (let i = 0; i < 6; i++) {
    const x = -w * 0.4 + (i * w * 0.8) / 5;
    rod(g, [x, 1.36, W + 0.05], [x * 0.85, 0.3 + Math.abs(i - 2.5) * 0.08, W + 0.1], 0.01, 'tan');
  }
  for (let j = 0; j < 5; j++) {
    const y = 1.3 - j * 0.22;
    const x0 = w * (0.4 - j * 0.02);
    rod(g, [-x0, y, W + 0.06 + j * 0.01], [x0, y - 0.05, W + 0.06 + j * 0.01], 0.008, 'sand');
  }
  rod(g, [-w * 0.46, 1.38, W + 0.05], [w * 0.46, 1.38, W + 0.05], 0.025, 'oak');
  for (const [x, y, c] of [[-0.35, 0.8, 'red'], [0.2, 0.6, 'cream'], [0.45, 1.0, 'red']] as const) bl(g, 0.06, c, x, y, W + 0.12, 0);
  const star = bl(g, 0.08, 'orange', -0.05, 1.0, W + 0.12, 0);
  star.scale.z = 0.4;
}

function pearlChandelier(g: THREE.Group): void {
  rod(g, [0, 1.6, W + 0.04], [0, 1.62, 0.32], 0.022, brass());
  bx(g, 0.06, 0.2, 0.06, brass(), 0, 1.5, W + 0.04, 0);
  const shell = bl(g, 0.22, 'rose', 0, 1.24, 0.32, 1);
  shell.scale.set(1, 0.55, 1);
  ring(g, 0.24, 0.025, brass(), 0, 1.18, 0.32, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 0.24;
    const z = 0.32 + Math.sin(a) * 0.24;
    rod(g, [x, 1.18, z], [x, 1.0 - (i % 2) * 0.08, z], 0.006, 'white');
    bl(g, 0.035, 'white', x, 0.98 - (i % 2) * 0.08, z, 0);
  }
  bl(g, 0.07, glow('white', 1.2), 0, 1.06, 0.32, 0);
  fire(g, 0, 1.08, 0.32, 0.04, 1.8, 3.5);
}

export const WALL_MODELS: Record<string, Build> = {
  sign: (g, w) => hangingSign(g, w),
  banner: (g, w) => banner(g, w, 'crimson', 'gold'),
  kings_banner: (g, w) => banner(g, w, 'plum', 'gold', true),
  mug_shelf: (g, w) => mugShelf(g, w),
  menu_board: (g, w) => menuBoard(g, w),
  tankard_rack: (g, w) => tankardRack(g, w),
  dartboard,
  hanging_lantern: hangingLantern,
  iron_chandelier: (g, w) => ironChandelier(g, w),
  spice_bundle: spiceBundle,
  antler_mount: antlerMount,
  wall_torch: wallTorch,
  bat_wing_fan: (g, w) => batWingFan(g, w),
  mounted_fish: (g, w) => mountedFish(g, w),
  fishing_net: (g, w) => fishingNet(g, w),
  pearl_chandelier: pearlChandelier,
};
