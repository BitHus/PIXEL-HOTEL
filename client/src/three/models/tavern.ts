// 3D furniture: the bar, taps, tables, chairs and stools of the tavern.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { barrel } from './barrel.ts';
import { bl, brass, bx, candle, cy, fire, glow, iron, keg, legs4, mug, planks, rod, type Build } from './common.ts';
import { RAMPS } from '../core/ramps.ts';

/** Top heights of the surfaces in this file (units). */
export const TAVERN_SURFACES: Record<string, number> = {
  bar: 1.12, counter: 1.12, counter_ext: 1.12, table: 0.82, long_table: 0.82, trestle_table: 0.8, round_table: 0.82,
  hunters_table: 0.86, feast_table: 0.86, honey_table: 0.74, barrel_table: 0.9, cask_table: 0.94, parlour_table: 0.82,
};

/** A bar run of w cells: dark body, raised front panels, clay top, brass foot rail. */
function barRun(g: THREE.Group, w: number, lamp = false): void {
  bx(g, w, 0.1, 0.78, 'outline', 0, 0, 0, 0.01);
  bx(g, w, 0.88, 0.8, 'oak', 0, 0.1, 0, 0.01);
  const n = Math.max(1, Math.round(w * 2.4));
  const pw = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + pw * (i + 0.5);
    bx(g, pw - 0.08, 0.64, 0.05, 'walnut', x, 0.2, 0.41, 0.015);
    bx(g, pw - 0.2, 0.42, 0.02, 'tan', x, 0.31, 0.44, 0);
  }
  bx(g, w + 0.02, 0.14, 1.0, 'clay', 0, 0.98, 0.02, 0.03);
  bx(g, w + 0.02, 0.025, 0.04, 'sand', 0, 1.1, 0.5, 0);
  const rail = cy(g, 0.035, 0.035, w, brass(), 0, 0, 0.55, 8);
  rail.rotation.z = Math.PI / 2;
  rail.position.y = 0.2;
  for (const x of w > 1.5 ? [-w / 2 + 0.3, w / 2 - 0.3] : [0]) bx(g, 0.05, 0.16, 0.12, brass(), x, 0.12, 0.5, 0);
  // Staff side: an open shelf under the top with mugs and a cloth.
  bx(g, w - 0.08, 0.5, 0.06, 'outline', 0, 0.3, -0.38, 0);
  bx(g, w - 0.06, 0.04, 0.14, 'oak', 0, 0.56, -0.46, 0);
  for (let i = 0; i < Math.max(1, Math.round(w * 2)); i++) mug(g, -w / 2 + 0.25 + i * 0.5, 0.6, -0.46, 0.7, i % 2 ? 'cream' : 'oak', false);
  bx(g, 0.2, 0.22, 0.02, 'cream', w / 2 - 0.22, 0.8, -0.415, 0);
  if (lamp) {
    bx(g, 0.2, 0.04, 0.2, iron('dusk'), w / 2 - 0.3, 1.12, -0.2, 0);
    cy(g, 0.06, 0.06, 0.18, glow('butter', 1.2), w / 2 - 0.3, 1.16, -0.2, 6);
    bx(g, 0.22, 0.04, 0.22, iron('dusk'), w / 2 - 0.3, 1.34, -0.2, 0);
  }
}

function table(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.96, d * 0.9, 0.7, 0.12, 'clay', 'oak', 2);
  bx(g, w * 0.84, 0.08, d * 0.74, 'oak', 0, 0.6, 0, 0.01);
  legs4(g, w * 0.96, d * 0.9, 0.62, 0.14, 'walnut', 0.06);
  // VS 4: a cloth runner down the middle (a cloth accent one step off the wood) under the candle.
  bx(g, w * 0.82, 0.014, d * 0.36, 'crimson', 0, 0.82, 0, 0);
  bx(g, w * 0.82, 0.016, 0.03, 'gold', 0, 0.82, d * 0.18, 0);
  bx(g, w * 0.82, 0.016, 0.03, 'gold', 0, 0.82, -d * 0.18, 0);
  cy(g, 0.09, 0.12, 0.05, brass(), 0, 0.83, 0, 8);
  candle(g, 0, 0.88, 0, 0.18);
}

function longTable(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.97, d * 0.9, 0.7, 0.12, 'sand', 'oak', 2);
  bx(g, w * 0.9, 0.08, d * 0.72, 'oak', 0, 0.6, 0, 0.01);
  for (const x of [-w / 2 + 0.25, 0, w / 2 - 0.25]) for (const s of [-1, 1]) bx(g, 0.13, 0.62, 0.13, 'oak', x, 0, s * (d / 2 - 0.16), 0.015);
  for (const x of [-w / 4, w / 4]) mug(g, x, 0.82, 0.12, 0.9, 'walnut', false);
}

function trestleTable(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.98, d * 0.92, 0.68, 0.12, 'oak', 'walnut', 3);
  for (const x of [-w / 2 + 0.35, w / 2 - 0.35]) {
    bx(g, 0.12, 0.62, 0.12, 'walnut', x, 0.06, 0, 0.02);
    bx(g, 0.14, 0.08, d * 0.8, 'walnut', x, 0, 0, 0.02);
    bx(g, 0.1, 0.06, d * 0.7, 'walnut', x, 0.6, 0, 0.01);
  }
  const s = cy(g, 0.04, 0.04, w - 0.7, 'walnut', 0, 0, 0, 6);
  s.rotation.z = Math.PI / 2;
  s.position.y = 0.3;
}

function roundTable(g: THREE.Group, w: number): void {
  const r = w * 0.46;
  cy(g, r, r, 0.1, 'sand', 0, 0.72, 0, 20);
  cy(g, r * 0.96, r * 0.92, 0.04, 'oak', 0, 0.68, 0, 20);
  cy(g, 0.12, 0.16, 0.68, 'oak', 0, 0, 0, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const f = bx(g, 0.5, 0.08, 0.12, 'walnut', Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22, 0.02);
    f.rotation.y = -a;
  }
  cy(g, 0.12, 0.14, 0.05, brass(), 0, 0.82, 0, 8);
  candle(g, 0, 0.87, 0, 0.18);
}

function huntersTable(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.98, d * 0.92, 0.72, 0.14, 'oak', 'walnut', 3);
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) for (const s of [-1, 1]) cy(g, 0.08, 0.06, 0.72, 'walnut', x, 0, s * (d / 2 - 0.16), 8);
  bx(g, 0.5, 0.012, d * 0.94, 'forest', 0, 0.86, 0, 0);
  bx(g, 0.5, 0.2, 0.02, 'forest', 0, 0.66, d * 0.47 + 0.01, 0);
  bx(g, 0.46, 0.012, 0.02, 'gold', 0, 0.68, d * 0.47 + 0.025, 0);
  bl(g, 0.11, 'clay', -w / 2 + 0.5, 0.95, 0, 0);
  mug(g, w / 2 - 0.45, 0.86, 0.05, 0.9);
}

function feastTable(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.98, d * 0.92, 0.72, 0.12, 'oak', 'walnut', 4);
  legs4(g, w * 0.98, d * 0.92, 0.72, 0.16, 'walnut', 0.08);
  bx(g, w * 0.98, 0.014, d * 0.6, 'crimson', 0, 0.84, 0, 0);
  for (const s of [-1, 1]) {
    bx(g, w * 0.98, 0.22, 0.02, 'crimson', 0, 0.63, s * d * 0.3, 0);
    bx(g, w * 0.98, 0.03, 0.025, 'gold', 0, 0.63, s * d * 0.3, 0);
  }
  for (const x of [-1.3, -0.45, 0.45, 1.3]) for (const s of [-1, 1]) cy(g, 0.13, 0.11, 0.025, 'cream', x, 0.855, s * 0.48, 10);
  cy(g, 0.26, 0.2, 0.08, 'silver', 0, 0.855, 0, 12);
  bl(g, 0.17, 'rust', 0, 1.0, 0, 1);
  for (const x of [-0.85, 0.85]) {
    cy(g, 0.05, 0.08, 0.06, brass(), x, 0.855, 0, 8);
    rod(g, [x, 0.9, 0], [x, 1.05, 0], 0.02, brass());
    candle(g, x, 1.05, 0, 0.14);
  }
  for (const x of [-1.6, 1.6]) for (const s of [-1, 1]) cy(g, 0.04, 0.05, 0.14, brass(), x, 0.855, s * 0.25, 8);
}

function honeyTable(g: THREE.Group, w: number, d: number): void {
  bx(g, w * 0.94, 0.1, d * 0.88, 'butter', 0, 0.64, 0, 0.05);
  bx(g, w * 0.9, 0.06, d * 0.8, 'gold', 0, 0.58, 0, 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(g, 0.06, 0.08, 0.58, 'gold', sx * (w / 2 - 0.18), 0, sz * (d / 2 - 0.16), 8);
  cy(g, 0.1, 0.12, 0.16, 'clay', 0.4, 0.74, 0, 10);
  cy(g, 0.11, 0.11, 0.03, 'gold', 0.4, 0.9, 0, 10);
  rod(g, [0.43, 0.88, 0], [0.5, 1.02, 0.02], 0.014, 'oak');
}

function chair(g: THREE.Group): void {
  bx(g, 0.64, 0.1, 0.62, 'oak', 0, 0.42, 0.02);
  legs4(g, 0.6, 0.6, 0.43, 0.09, 'walnut', 0.03);
  for (const sx of [-1, 1]) bx(g, 0.09, 0.82, 0.09, 'walnut', sx * 0.26, 0.5, -0.27, 0.015);
  bx(g, 0.56, 0.18, 0.07, 'oak', 0, 1.06, -0.27);
  bx(g, 0.56, 0.1, 0.06, 'oak', 0, 0.8, -0.27);
}

function stool(g: THREE.Group, h = 0.56, seat: PaletteName = 'crimson'): void {
  cy(g, 0.28, 0.3, 0.12, seat, 0, h, 0, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    rod(g, [Math.cos(a) * 0.14, h, Math.sin(a) * 0.14], [Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24], 0.045, 'oak');
  }
  cy(g, 0.19, 0.19, 0.03, 'oak', 0, h * 0.35, 0, 10);
}

function settle(g: THREE.Group, w: number): void {
  bx(g, w * 0.96, 0.42, 0.62, 'oak', 0, 0, 0.02, 0.03);
  bx(g, w * 0.9, 0.12, 0.6, 'crimson', 0, 0.42, 0.04, 0.05);
  bx(g, w * 0.96, 1.2, 0.12, 'oak', 0, 0.3, -0.27, 0.03);
  for (let i = 0; i < 3; i++) bx(g, w * 0.28, 0.5, 0.03, 'oak', (i - 1) * w * 0.31, 0.85, -0.2, 0.01);
  bx(g, w * 0.9, 0.36, 0.08, 'red', 0, 0.54, -0.18, 0.04);
  for (const s of [-1, 1]) bx(g, 0.1, 0.76, 0.62, 'walnut', s * (w / 2 - 0.08), 0, 0.02, 0.03);
  for (const s of [-1, 1]) bl(g, 0.06, brass(), s * (w / 2 - 0.08), 1.54, -0.27, 0);
}

function bench(g: THREE.Group, w: number, top: PaletteName = 'oak', leg: PaletteName = 'walnut', cushion?: PaletteName): void {
  planks(g, w * 0.96, 0.5, 0.36, 0.1, top, leg, 2);
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) bx(g, 0.1, 0.36, 0.42, leg, x, 0, 0, 0.02);
  bx(g, w * 0.8, 0.06, 0.06, leg, 0, 0.12, 0, 0);
  if (cushion) {
    bx(g, w * 0.86, 0.08, 0.44, cushion, 0, 0.46, 0, 0.04);
    for (const x of [-w / 4, w / 4]) bl(g, 0.025, 'gold', x, 0.54, 0, 0);
  }
}

/**
 * D-TR1 WAITING BENCH (3 x 1 cells, 3 line places): a warm oak settle by the door with a slatted back, sand armrests, three red cushions
 * (one per place, so the three seats read) and a brass plate on the back rail. Colours from the wood and red-cloth ramps.
 */
function waitingBench(g: THREE.Group, w: number): void {
  const [, walnut, oak, sand] = RAMPS.wood;
  const cloth = RAMPS.redCloth[2];
  planks(g, w * 0.96, 0.5, 0.36, 0.1, oak, walnut, 3, 0.04);
  for (const x of [-w / 2 + 0.12, 0, w / 2 - 0.12]) {
    bx(g, 0.1, 0.36, 0.1, walnut, x, 0, 0.22, 0.02);
    bx(g, 0.1, 1.12, 0.1, walnut, x, 0, -0.22, 0.02);
  }
  for (const y of [0.6, 0.84]) bx(g, w * 0.94, 0.14, 0.06, oak, 0, y, -0.23, 0.02);
  bx(g, w * 0.98, 0.06, 0.12, sand, 0, 1.1, -0.22, 0.02);
  for (const s of [-1, 1]) {
    bx(g, 0.1, 0.06, 0.5, sand, s * (w / 2 - 0.06), 0.66, 0.02, 0.02);
    bx(g, 0.08, 0.2, 0.08, walnut, s * (w / 2 - 0.06), 0.46, 0.2, 0.02);
  }
  for (let i = -1; i <= 1; i++) bx(g, w * 0.28, 0.06, 0.38, cloth, (i * w) / 3, 0.46, 0.06, 0.03);
  bx(g, 0.24, 0.1, 0.02, brass(), 0, 0.96, -0.19, 0);
}

function trestleBench(g: THREE.Group, w: number): void {
  planks(g, w * 0.96, 0.46, 0.36, 0.1, 'oak', 'tan', 2);
  for (const x of [-w / 2 + 0.28, w / 2 - 0.28]) for (const s of [-1, 1]) rod(g, [x, 0.38, 0], [x, 0, s * 0.2], 0.04, 'tan');
}

function register(g: THREE.Group): void {
  bx(g, 0.62, 0.12, 0.46, 'walnut', 0, 0, -0.02, 0.02);
  bx(g, 0.52, 0.34, 0.08, 'oak', 0, 0.12, -0.16, 0.02);
  bx(g, 0.42, 0.22, 0.02, 'night', 0, 0.18, -0.115, 0);
  bx(g, 0.2, 0.05, 0.01, 'cream', -0.05, 0.3, -0.1, 0);
  bx(g, 0.14, 0.05, 0.01, 'cream', 0.06, 0.23, -0.1, 0);
  cy(g, 0.06, 0.06, 0.02, brass(), 0.14, 0.32, -0.1, 10).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    rod(g, [s * 0.22, 0.46, -0.16], [s * 0.22, 0.62, -0.16], 0.012, 'walnut');
    bx(g, 0.1, 0.06, 0.01, s < 0 ? 'crimson' : 'forest', s * 0.22 + 0.05, 0.56, -0.16, 0);
  }
  cy(g, 0.07, 0.07, 0.02, brass(), 0.16, 0.12, 0.08, 10);
  cy(g, 0.07, 0.07, 0.02, brass(), 0.16, 0.14, 0.08, 10);
  cy(g, 0.05, 0.05, 0.03, 'gold', -0.16, 0.12, 0.1, 8);
}

function tapStand(g: THREE.Group): void {
  bx(g, 0.74, 0.07, 0.42, 'dusk', 0, 0, 0, 0.02);
  bx(g, 0.62, 0.02, 0.2, iron('slate'), 0, 0.07, 0.08, 0);
  bx(g, 0.16, 0.36, 0.16, matSilver(), 0, 0.07, -0.08, 0.03);
  bx(g, 0.64, 0.13, 0.13, matSilver(), 0, 0.4, -0.08, 0.03);
  for (const x of [-0.22, 0.22]) {
    bx(g, 0.06, 0.12, 0.12, brass(), x, 0.3, -0.02, 0);
    bx(g, 0.04, 0.04, 0.06, brass(), x, 0.27, 0.06, 0);
    rod(g, [x, 0.5, -0.06], [x, 0.74, -0.02], 0.035, x < 0 ? 'crimson' : 'forest');
    bl(g, 0.045, 'cream', x, 0.76, -0.02, 0);
  }
  bx(g, 0.16, 0.08, 0.02, glow('butter', 0.5), 0, 0.42, -0.005, 0);
}
const matSilver = (): THREE.Material => iron('silver');

function counterExt(g: THREE.Group): void {
  barRun(g, 1);
}

function barrelTable(g: THREE.Group): void {
  barrel(g, 0, 0, 0, 0.9, 'oak');
  cy(g, 0.42, 0.42, 0.06, 'tan', 0, 0.84, 0, 14);
  mug(g, 0.12, 0.9, 0.08, 0.8, 'oak');
}

function caskTable(g: THREE.Group): void {
  keg(g, 0, 0, 0, 0.32, 0.8, 'oak', 'walnut');
  cy(g, 0.44, 0.44, 0.08, 'walnut', 0, 0.86, 0, 14);
  candle(g, -0.12, 0.94, -0.1, 0.12);
  cy(g, 0.06, 0.07, 0.02, brass(), -0.12, 0.94, -0.1, 8);
}

function bardStool(g: THREE.Group): void {
  stool(g, 0.72, 'crimson');
  bl(g, 0.03, 'gold', 0, 0.86, 0, 0);
  const lute = bl(g, 0.16, 'oak', 0.18, 0.2, 0.26, 1);
  lute.scale.set(1, 1.2, 0.45);
  rod(g, [0.18, 0.32, 0.26], [0.24, 0.72, 0.22], 0.028, 'walnut');
  bx(g, 0.07, 0.08, 0.04, 'gold', 0.245, 0.72, 0.22, 0);
  cy(g, 0.05, 0.05, 0.01, 'outline', 0.18, 0.22, 0.33, 8).rotation.x = Math.PI / 2;
}

function diceCup(g: THREE.Group): void {
  cy(g, 0.11, 0.09, 0.2, 'walnut', -0.06, 0, 0, 10);
  cy(g, 0.1, 0.1, 0.02, 'outline', -0.06, 0.19, 0, 10);
  for (const [x, z, r] of [[0.14, 0.08, 0.3], [0.2, -0.08, 0.9]] as const) bx(g, 0.08, 0.08, 0.08, 'cream', x, 0, z, 0.015).rotation.y = r;
  bl(g, 0.012, 'outline', 0.14, 0.08, 0.08, 0);
}

export const TAVERN_MODELS: Record<string, Build> = {
  bar: (g) => barRun(g, 1),
  counter: (g, w) => barRun(g, w, true),
  counter_ext: counterExt,
  table,
  long_table: longTable,
  trestle_table: trestleTable,
  round_table: (g, w) => roundTable(g, w),
  hunters_table: huntersTable,
  feast_table: feastTable,
  honey_table: honeyTable,
  chair,
  bar_stool: (g) => stool(g),
  hearth_stool: (g) => { stool(g, 0.4, 'clay'); bl(g, 0.02, 'oak', 0, 0.52, 0, 0); },
  plank_stool: (g) => { planks(g, 0.5, 0.5, 0.4, 0.08, 'oak', 'sand', 2); legs4(g, 0.48, 0.48, 0.4, 0.07, 'sand', 0.03); bx(g, 0.36, 0.04, 0.04, 'sand', 0, 0.14, 0.18, 0); },
  bard_stool: bardStool,
  sofa: (g, w) => settle(g, w),
  bench: (g, w) => bench(g, w, 'sand', 'oak'),
  plank_bench: (g, w) => bench(g, w, 'oak', 'sand'),
  cushion_bench: (g, w) => bench(g, w, 'oak', 'walnut', 'crimson'),
  trestle_bench: (g, w) => trestleBench(g, w),
  waiting_bench: (g, w) => waitingBench(g, w),
  register,
  tap_stand: tapStand,
  barrel_table: barrelTable,
  cask_table: caskTable,
  dice_cup: diceCup,
};

