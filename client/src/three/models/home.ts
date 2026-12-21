// 3D furniture: the hotel room and home pieces (beds, shelves, desks, rugs, lamps, grand chairs).
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { bl, books, brass, bx, candle, cy, fire, glass, glow, iron, legs4, planks, ring, rod, type Build } from './common.ts';

export const HOME_SURFACES: Record<string, number> = { desk: 0.84, writing_desk: 0.8 };

function bed(g: THREE.Group, w: number, d: number): void {
  const back = -d / 2;
  bx(g, w * 0.94, 0.3, d * 0.92, 'oak', 0, 0.06, 0, 0.03);
  legs4(g, w * 0.94, d * 0.92, 0.1, 0.12, 'walnut', 0.02);
  bx(g, w * 0.88, 0.18, d * 0.86, 'cream', 0, 0.34, 0, 0.06);
  bx(g, w * 0.92, 0.12, d * 0.58, 'crimson', 0, 0.44, d * 0.15, 0.05);
  bx(g, w * 0.92, 0.24, 0.04, 'crimson', 0, 0.3, d * 0.45, 0.02);
  bx(g, w * 0.92, 0.04, 0.06, 'gold', 0, 0.54, d * 0.15 - d * 0.28, 0.01);
  for (const x of [-w * 0.2, w * 0.2]) bx(g, w * 0.36, 0.14, 0.42, 'white', x, 0.5, back + 0.42, 0.06);
  bx(g, w * 0.96, 1.1, 0.12, 'oak', 0, 0, back + 0.08, 0.03);
  bx(g, w * 0.8, 0.5, 0.03, 'clay', 0, 0.48, back + 0.15, 0.02);
  for (const s of [-1, 1]) {
    cy(g, 0.07, 0.07, 1.28, 'walnut', s * (w / 2 - 0.06), 0, back + 0.08, 8);
    bl(g, 0.08, brass(), s * (w / 2 - 0.06), 1.32, back + 0.08, 0);
    cy(g, 0.06, 0.06, 0.62, 'walnut', s * (w / 2 - 0.06), 0, d / 2 - 0.08, 8);
  }
  bx(g, w * 0.96, 0.36, 0.08, 'oak', 0, 0.22, d / 2 - 0.08, 0.02);
}

function shelfUnit(g: THREE.Group, w: number, h: number, shelves: number, wood: PaletteName, fill: (y: number, i: number) => void): void {
  for (const s of [-1, 1]) bx(g, 0.08, h, 0.6, wood, s * (w / 2 - 0.04), 0, -0.1, 0.02);
  bx(g, w, 0.04, 0.6, 'walnut', 0, 0.06, -0.1, 0);
  // TESTER 21 DEC #6: a free-standing shelf seen from behind: oak back with plank seams, not one dark slab.
  bx(g, w * 0.94, h, 0.04, 'oak', 0, 0, -0.38, 0);
  for (let i = 1; i < 5; i++) bx(g, 0.02, h - 0.12, 0.02, 'walnut', -w * 0.47 + i * w * 0.188, 0.06, -0.41, 0);
  bx(g, w + 0.06, 0.08, 0.66, wood, 0, h, -0.1, 0.02);
  bx(g, w, 0.08, 0.1, wood, 0, 0, 0.17, 0);
  const step = (h - 0.12) / shelves;
  for (let i = 0; i < shelves; i++) {
    const y = 0.1 + i * step;
    if (i > 0) bx(g, w * 0.94, 0.04, 0.56, wood, 0, y - 0.04, -0.1, 0);
    fill(y, i);
  }
}

function bookshelf(g: THREE.Group, w: number): void {
  shelfUnit(g, w * 0.96, 1.75, 4, 'oak', (y, i) => {
    books(g, -w * 0.44, i === 2 ? w * 0.05 : w * 0.44, y, -0.1, 0.36, 0.3, i * 7 + 3);
    if (i === 2) bl(g, 0.1, 'cream', w * 0.25, y + 0.1, -0.1, 0);
  });
  cy(g, 0.12, 0.1, 0.14, 'clay', w * 0.25, 1.83, -0.1, 8);
  bl(g, 0.12, 'green', w * 0.25, 2.02, -0.1, 0);
}

function shelf(g: THREE.Group, w: number): void {
  shelfUnit(g, w * 0.96, 2.0, 4, 'oak', (y, i) => {
    if (i === 0) for (const x of [-0.5, 0, 0.5]) { const sk = bl(g, 0.16, i ? 'cream' : 'sand', x, y + 0.14, -0.1, 1); sk.scale.y = 0.85; }
    else if (i === 1) for (const x of [-0.6, -0.35, -0.1, 0.15, 0.4, 0.65]) cy(g, 0.07, 0.08, 0.18, x > 0 ? 'oak' : 'clay', x, y, -0.05, 8);
    else if (i === 2) for (const x of [-0.5, 0, 0.5]) cy(g, 0.12, 0.1, 0.2, glass('cream', 0.6), x, y, -0.1, 10);
    else books(g, -0.7, 0.7, y, -0.1, 0.3, 0.3, 5);
  });
}

function displayCase(g: THREE.Group, w: number): void {
  bx(g, w * 0.94, 0.86, 0.7, 'oak', 0, 0, -0.04, 0.03);
  for (const x of [-w / 4, w / 4]) bx(g, w * 0.4, 0.6, 0.04, 'walnut', x, 0.12, 0.32, 0.02);
  bx(g, w * 0.96, 0.06, 0.74, 'oak', 0, 0.86, -0.04, 0.02);
  bx(g, w * 0.9, 0.72, 0.64, glass('sky', 0.28), 0, 0.92, -0.04, 0);
  for (const s of [-1, 1]) for (const z of [-0.34, 0.26]) bx(g, 0.04, 0.72, 0.04, brass(), s * w * 0.45, 0.92, z, 0);
  bx(g, w * 0.96, 0.06, 0.74, 'walnut', 0, 1.64, -0.04, 0.02);
  bl(g, 0.12, 'crimson', -0.45, 1.05, -0.04, 1);
  cy(g, 0.08, 0.1, 0.3, brass(), 0, 0.92, -0.04, 8);
  bx(g, 0.24, 0.2, 0.2, 'navy', 0.45, 0.92, -0.04, 0.02);
  bl(g, 0.07, 'cyan', 0.45, 1.18, -0.04, 0);
}

function stallTable(g: THREE.Group, w: number, d: number): void {
  planks(g, w * 0.96, d * 0.6, 0.7, 0.1, 'sand', 'oak', 3, d * 0.1);
  bx(g, w * 0.96, 0.6, 0.04, 'oak', 0, 0.1, d * 0.4 - 0.02, 0.01);
  for (const s of [-1, 1]) {
    for (const z of [d * 0.38, -d * 0.4]) cy(g, 0.05, 0.05, z > 0 ? 1.9 : 2.2, 'oak', s * (w / 2 - 0.1), 0, z, 6);
  }
  for (let i = 0; i < 6; i++) {
    const s = bx(g, w / 6, 0.04, d * 0.95, i % 2 ? 'cream' : 'crimson', -w / 2 + (w / 6) * (i + 0.5), 2.0, -0.02, 0);
    s.rotation.x = 0.16;
  }
  for (let i = 0; i < 6; i++) bx(g, w / 6 - 0.02, 0.14, 0.02, i % 2 ? 'cream' : 'crimson', -w / 2 + (w / 6) * (i + 0.5), 1.78, d * 0.47, 0);
  for (const [x, c] of [[-1, 'orange'], [-0.65, 'red'], [-0.25, 'green'], [0.5, 'butter'], [0.9, 'plum']] as const) bl(g, 0.11, c, x, 0.9, d * 0.1, 0);
  bx(g, 0.5, 0.2, 0.3, 'tan', 0.15, 0.8, -0.1, 0.02);
}

function desk(g: THREE.Group, w: number, d: number, wood: PaletteName, top: PaletteName): void {
  planks(g, w * 0.96, d * 0.86, 0.72, 0.1, top, wood, 2);
  bx(g, 0.62, 0.62, d * 0.8, wood, w / 2 - 0.4, 0.1, 0, 0.02);
  for (const y of [0.22, 0.46]) {
    bx(g, 0.54, 0.2, 0.03, 'oak', w / 2 - 0.4, y, d * 0.41, 0.01);
    bl(g, 0.025, brass(), w / 2 - 0.4, y + 0.1, d * 0.43, 0);
  }
  for (const s of [-1, 1]) bx(g, 0.1, 0.72, 0.1, wood, -w / 2 + 0.12, 0, s * (d * 0.43 - 0.06), 0.015);
  bx(g, 0.36, 0.04, 0.28, 'cream', -0.2, 0.82, 0.02, 0).rotation.y = 0.2;
  cy(g, 0.05, 0.06, 0.08, 'ink', 0.25, 0.82, -0.1, 8);
  rod(g, [0.25, 0.86, -0.1], [0.32, 1.06, -0.18], 0.012, 'white');
  bx(g, 0.26, 0.08, 0.2, 'crimson', -w / 2 + 0.35, 0.82, -0.12, 0.01);
}

function candleLamp(g: THREE.Group): void {
  cy(g, 0.14, 0.16, 0.03, brass(), 0, 0, 0, 10);
  ring(g, 0.06, 0.015, brass(), 0.17, 0.05, 0, 8);
  candle(g, 0, 0.03, 0, 0.22, 1.6, 0.045);
}

function pot(g: THREE.Group, c: PaletteName, plant: (top: number) => void, r = 0.16): void {
  cy(g, r, r * 0.75, r * 1.5, c, 0, 0, 0, 10);
  cy(g, r * 1.1, r * 1.1, 0.05, c, 0, r * 1.5, 0, 10);
  cy(g, r * 0.95, r * 0.95, 0.02, 'walnut', 0, r * 1.5 + 0.02, 0, 10);
  plant(r * 1.5 + 0.04);
}

function rug(g: THREE.Group, w: number, d: number, base: PaletteName, edge: PaletteName, mid: PaletteName): void {
  bx(g, w * 0.94, 0.02, d * 0.9, edge, 0, 0, 0, 0);
  bx(g, w * 0.86, 0.025, d * 0.78, base, 0, 0, 0, 0);
  bx(g, w * 0.5, 0.03, d * 0.36, mid, 0, 0, 0, 0);
  bx(g, w * 0.36, 0.034, d * 0.2, base, 0, 0, 0, 0);
  for (const s of [-1, 1]) for (let i = 0; i < Math.round(d * 6); i++) bx(g, 0.06, 0.012, 0.03, 'cream', s * (w * 0.47 + 0.03), 0, -d * 0.42 + i * (d * 0.84 / Math.max(1, Math.round(d * 6) - 1)), 0);
}

function thatchRug(g: THREE.Group, w: number, d: number): void {
  const n = 7;
  for (let i = 0; i < n; i++) bx(g, w * 0.9, 0.025, (d * 0.88) / n - 0.01, i % 2 ? 'sand' : 'butter', 0, 0, -d * 0.44 + (d * 0.88 / n) * (i + 0.5), 0);
  for (let i = 0; i < 5; i++) bx(g, 0.04, 0.03, d * 0.88, 'tan', -w * 0.36 + i * w * 0.18, 0, 0, 0);
}

function wallClock(g: THREE.Group): void {
  bx(g, 0.5, 1.2, 0.14, 'walnut', 0, 0.1, -0.01, 0.03);
  cy(g, 0.2, 0.2, 0.04, 'cream', 0, 0.98, 0.07, 14).rotation.x = Math.PI / 2;
  ring(g, 0.2, 0.025, brass(), 0, 0.98, 0.08, 14).rotation.x = 0;
  bx(g, 0.02, 0.14, 0.01, 'ink', 0, 0.98, 0.1, 0);
  bx(g, 0.1, 0.02, 0.01, 'ink', 0.04, 0.98, 0.1, 0);
  bx(g, 0.3, 0.5, 0.02, glass('cream', 0.4), 0, 0.3, 0.065, 0);
  rod(g, [0, 0.78, 0.04], [0, 0.42, 0.04], 0.012, brass());
  cy(g, 0.07, 0.07, 0.02, brass(), 0, 0.4, 0.05, 10).rotation.x = Math.PI / 2;
  bx(g, 0.58, 0.08, 0.18, 'walnut', 0, 1.3, -0.01, 0.02);
}

function wallMirror(g: THREE.Group): void {
  const face = cy(g, 0.42, 0.42, 0.03, matMirror(), 0, 0.85, 0.0, 18);
  face.rotation.x = Math.PI / 2;
  face.scale.set(0.85, 1, 1.15);
  const frame = ring(g, 0.43, 0.05, brass(), 0, 0.85, 0.02, 18);
  frame.rotation.x = 0;
  frame.scale.set(0.85, 1.15, 1);
  bl(g, 0.07, brass(), 0, 1.38, 0.02, 0);
}
const matMirror = (): THREE.Material => iron('sky');

function musicBox(g: THREE.Group): void {
  bx(g, 0.4, 0.2, 0.3, 'oak', 0, 0, 0, 0.02);
  bx(g, 0.42, 0.03, 0.04, brass(), 0, 0.17, 0.14, 0);
  const lid = bx(g, 0.42, 0.04, 0.3, 'oak', 0, 0.2, -0.15, 0.01);
  lid.rotation.x = -1.1;
  lid.position.set(0, 0.32, -0.2);
  bx(g, 0.36, 0.02, 0.24, 'crimson', 0, 0.2, 0, 0);
  bl(g, 0.04, 'gold', 0, 0.24, 0, 0);
  rod(g, [0.21, 0.1, 0], [0.3, 0.1, 0], 0.012, brass());
  rod(g, [0.3, 0.1, 0], [0.3, 0.18, 0.04], 0.012, brass());
}

function petBasket(g: THREE.Group): void {
  cy(g, 0.4, 0.34, 0.26, 'sand', 0, 0, 0, 14);
  ring(g, 0.4, 0.045, 'oak', 0, 0.27, 0, 14);
  cy(g, 0.34, 0.34, 0.06, 'crimson', 0, 0.18, 0, 14);
  bl(g, 0.12, 'cream', -0.08, 0.26, 0.05, 0).scale.set(1.4, 0.5, 1);
}

function curtains(g: THREE.Group, w: number): void {
  bx(g, w * 0.7, 1.2, 0.06, 'walnut', 0, 0.3, -0.03, 0.02);
  bx(g, w * 0.6, 1.08, 0.02, glow('navy', 0.5), 0, 0.36, 0.0, 0);
  bx(g, 0.04, 1.07, 0.03, 'walnut', 0, 0.36, 0.01, 0);
  bx(g, w * 0.58, 0.04, 0.03, 'walnut', 0, 0.86, 0.01, 0);
  rod(g, [-w / 2, 1.7, 0.1], [w / 2, 1.7, 0.1], 0.03, brass());
  for (const s of [-1, 1]) {
    const c = bx(g, w * 0.22, 1.5, 0.08, 'green', s * w * 0.38, 0.15, 0.1, 0.03);
    c.scale.set(1, 1, 1);
    bx(g, w * 0.24, 0.06, 0.1, 'gold', s * w * 0.38, 0.7, 0.12, 0.01);
    for (let i = 0; i < 3; i++) bx(g, 0.03, 1.5, 0.02, 'forest', s * w * 0.38 + (i - 1) * w * 0.07, 0.15, 0.145, 0);
    bl(g, 0.04, brass(), s * w / 2, 1.7, 0.1, 0);
  }
  bx(g, w * 0.76, 0.06, 0.16, 'walnut', 0, 0.26, 0.04, 0.01);
}

function coatRack(g: THREE.Group): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    rod(g, [0, 0.3, 0], [Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26], 0.03, 'walnut');
  }
  cy(g, 0.04, 0.05, 2.0, 'walnut', 0, 0, 0, 8);
  bl(g, 0.06, 'oak', 0, 2.02, 0, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rod(g, [0, 1.8, 0], [Math.cos(a) * 0.2, 1.92, Math.sin(a) * 0.2], 0.018, 'oak');
  }
  const cloak = cy(g, 0.12, 0.24, 0.9, 'crimson', 0.14, 0.9, 0.12, 10);
  cloak.scale.z = 0.5;
  bl(g, 0.08, 'crimson', 0.14, 1.82, 0.12, 0);
  cy(g, 0.12, 0.16, 0.14, 'forest', -0.14, 1.86, -0.12, 10);
  cy(g, 0.24, 0.24, 0.02, 'forest', -0.14, 1.86, -0.12, 12);
}

function glassCabinet(g: THREE.Group, w: number, d: number): void {
  // 1 x 2 cells: long side runs along z; the glass front faces +z.
  bx(g, w * 0.92, 0.3, d * 0.9, 'oak', 0, 0, 0, 0.03);
  bx(g, w * 0.88, 1.6, d * 0.86, glass('cyan', 0.25), 0, 0.3, 0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.06, 1.6, 0.06, 'oak', sx * w * 0.43, 0.3, sz * d * 0.42, 0);
  for (const y of [0.8, 1.3]) bx(g, w * 0.84, 0.03, d * 0.82, glass('cyan', 0.5), 0, y, 0, 0);
  bx(g, w * 0.96, 0.1, d * 0.94, 'oak', 0, 1.9, 0, 0.03);
  bx(g, w * 0.7, 0.12, 0.06, 'oak', 0, 2.0, 0, 0.02);
  for (const [y, z, c] of [[0.3, -0.4, 'crimson'], [0.3, 0.35, 'gold'], [0.83, 0, 'cyan'], [1.33, -0.3, 'plum'], [1.33, 0.3, 'cream']] as const) cy(g, 0.08, 0.1, 0.24, c, 0, y, z, 8);
}

function wineRack(g: THREE.Group, w: number): void {
  bx(g, w * 0.94, 1.9, 0.6, 'oak', 0, 0, -0.08, 0.03);
  bx(g, w * 0.98, 0.08, 0.66, 'walnut', 0, 1.9, -0.08, 0.02);
  const cols = 5;
  const rows = 5;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = -w * 0.4 + (i * w * 0.8) / (cols - 1);
    const y = 0.22 + j * 0.34;
    bx(g, 0.3, 0.3, 0.04, 'outline', x, y - 0.15, 0.22, 0);
    if ((i + j * 2) % 7 === 3) continue;
    const b = cy(g, 0.1, 0.1, 0.32, (i + j) % 3 ? 'crimson' : 'forest', x, y, 0.18, 8);
    b.rotation.x = Math.PI / 2;
    b.position.y = y;
    bl(g, 0.04, 'cream', x, y, 0.36, 0);
  }
  for (let i = 0; i <= cols; i++) bx(g, 0.04, 1.8, 0.04, 'oak', -w * 0.47 + (i * w * 0.94) / cols, 0.05, 0.23, 0);
}

function bannerStand(g: THREE.Group): void {
  for (const s of [-1, 1]) bx(g, 0.5, 0.06, 0.1, 'walnut', 0, 0, 0, 0.02).rotation.y = s > 0 ? Math.PI / 2 : 0;
  cy(g, 0.035, 0.04, 2.3, 'walnut', 0, 0, -0.05, 8);
  rod(g, [-0.32, 2.15, -0.02], [0.32, 2.15, -0.02], 0.025, 'walnut');
  bx(g, 0.56, 1.0, 0.04, 'crimson', 0, 1.15, 0.0, 0.01);
  for (const s of [-1, 1]) {
    const t = bx(g, 0.28, 0.2, 0.04, 'crimson', s * 0.14, 1.0, 0.0, 0);
    t.rotation.z = s * 0.6;
  }
  bx(g, 0.56, 0.05, 0.05, 'butter', 0, 2.08, 0.01, 0);
  bl(g, 0.12, 'butter', 0, 1.62, 0.03, 0).scale.z = 0.3;
  bl(g, 0.05, brass(), 0, 2.33, -0.05, 0);
}

function candleStand(g: THREE.Group): void {
  cy(g, 0.14, 0.17, 0.04, 'walnut', 0, 0, 0, 10);
  cy(g, 0.03, 0.04, 0.44, 'walnut', 0, 0.04, 0, 8);
  cy(g, 0.1, 0.06, 0.05, brass(), 0, 0.48, 0, 10);
  candle(g, 0, 0.53, 0, 0.18, 1.6, 0.045);
}

function candelabra(g: THREE.Group): void {
  cy(g, 0.13, 0.16, 0.04, brass(), 0, 0, 0, 10);
  cy(g, 0.03, 0.035, 0.52, brass(), 0, 0.04, 0, 8);
  for (const x of [-0.22, 0.22]) {
    rod(g, [0, 0.42, 0], [x, 0.5, 0], 0.018, brass());
    cy(g, 0.05, 0.03, 0.06, brass(), x, 0.5, 0, 8);
    candle(g, x, 0.56, 0, 0.16, 0, 0.032);
  }
  cy(g, 0.05, 0.03, 0.06, brass(), 0, 0.56, 0, 8);
  candle(g, 0, 0.62, 0, 0.18, 1.8, 0.035);
}

function emberLamp(g: THREE.Group): void {
  cy(g, 0.12, 0.15, 0.05, iron('dusk'), 0, 0, 0, 8);
  cy(g, 0.13, 0.11, 0.3, glass('orange', 0.45), 0, 0.05, 0, 8);
  bl(g, 0.08, glow('red', 1.8), 0, 0.14, 0, 0);
  bl(g, 0.05, glow('orange', 2.2), 0.03, 0.2, 0.02, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    rod(g, [Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13], [Math.cos(a) * 0.13, 0.35, Math.sin(a) * 0.13], 0.015, iron('dusk'));
  }
  cy(g, 0.06, 0.15, 0.08, iron('dusk'), 0, 0.35, 0, 8);
  ring(g, 0.05, 0.015, iron('dusk'), 0, 0.48, 0, 8).rotation.x = 0;
  fire(g, 0, 0.18, 0, 0.04, 1.8, 3.2);
}

function grandChair(g: THREE.Group, frame: PaletteName, cushion: PaletteName, backH: number, trim: PaletteName = 'gold'): void {
  bx(g, 0.66, 0.12, 0.64, frame, 0, 0.36, 0.02, 0.03);
  bx(g, 0.58, 0.08, 0.56, cushion, 0, 0.48, 0.04, 0.04);
  legs4(g, 0.62, 0.62, 0.37, 0.1, frame, 0.02);
  bx(g, 0.64, backH, 0.1, frame, 0, 0.48, -0.27, 0.03);
  bx(g, 0.48, backH - 0.2, 0.04, cushion, 0, 0.58, -0.21, 0.02);
  for (const s of [-1, 1]) {
    bx(g, 0.08, 0.3, 0.56, frame, s * 0.3, 0.5, 0.02, 0.02);
    bl(g, 0.06, trim, s * 0.3, 0.48 + backH + 0.04, -0.27, 0);
  }
  bl(g, 0.07, trim, 0, 0.48 + backH, -0.27, 0).scale.y = 1.4;
}

function throne(g: THREE.Group, w: number, d: number, wood: PaletteName, cush: PaletteName, trim: PaletteName): void {
  bx(g, w * 0.9, 0.12, d * 0.9, trim, 0, 0, 0, 0.03);
  bx(g, w * 0.8, 0.12, d * 0.4, wood, 0, 0.12, d * 0.3, 0.02);
  bx(g, w * 0.6, 0.4, d * 0.5, wood, 0, 0.12, -0.05, 0.04);
  bx(g, w * 0.54, 0.1, d * 0.46, cush, 0, 0.52, -0.02, 0.05);
  bx(g, w * 0.7, 1.8, 0.2, wood, 0, 0.12, -d * 0.3, 0.05);
  bx(g, w * 0.46, 1.1, 0.05, cush, 0, 0.66, -d * 0.3 + 0.12, 0.03);
  for (let i = 0; i < 4; i++) bx(g, 0.03, 1.6, 0.02, trim, -w * 0.27 + i * w * 0.18, 0.2, -d * 0.3 - 0.11, 0);
  for (const s of [-1, 1]) {
    bx(g, 0.16, 0.44, d * 0.54, wood, s * w * 0.33, 0.5, -0.05, 0.04);
    bl(g, 0.1, trim, s * w * 0.33, 0.98, d * 0.2, 0);
    cy(g, 0.08, 0.08, 0.3, trim, s * w * 0.3, 1.92, -d * 0.3, 8);
    bl(g, 0.1, trim, s * w * 0.3, 2.3, -d * 0.3, 0);
  }
  const crest = cy(g, 0.26, 0.26, 0.08, trim, 0, 1.8, -d * 0.3 + 0.1, 14);
  crest.rotation.x = Math.PI / 2;
  crest.position.y = 1.7;
  bl(g, 0.12, cush, 0, 1.7, -d * 0.3 + 0.16, 0).scale.z = 0.4;
}

function vineBench(g: THREE.Group, w: number): void {
  planks(g, w * 0.94, 0.48, 0.3, 0.1, 'forest', 'pine', 2);
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) bx(g, 0.12, 0.3, 0.4, 'pine', x, 0, 0, 0.03);
  for (let i = 0; i < 7; i++) {
    const x = -w * 0.44 + i * (w * 0.88) / 6;
    bl(g, 0.08 + (i % 3) * 0.02, i % 2 ? 'lime' : 'green', x, 0.4, 0.24, 0);
  }
  for (const x of [-0.6, 0.15, 0.7]) bl(g, 0.04, 'rose', x, 0.48, 0.28, 0);
  rod(g, [-w / 2 + 0.1, 0.35, 0.25], [w / 2 - 0.1, 0.38, 0.25], 0.025, 'forest');
}

function weaponRack(g: THREE.Group, w: number): void {
  for (const s of [-1, 1]) bx(g, 0.1, 1.6, 0.1, 'oak', s * (w / 2 - 0.12), 0, -0.2, 0.02);
  for (const y of [0.3, 1.2, 1.55]) bx(g, w * 0.9, 0.08, 0.1, 'oak', 0, y, -0.2, 0.01);
  bx(g, w * 0.9, 0.1, 0.5, 'walnut', 0, 0, -0.05, 0.02);
  for (const x of [-0.55, -0.25]) {
    rod(g, [x, 0.12, 0], [x, 1.55, -0.15], 0.025, 'oak');
    const tip = cy(g, 0, 0.05, 0.2, iron('silver'), x, 1.55, -0.15, 6);
    tip.rotation.x = -0.1;
  }
  for (const x of [0.1, 0.32]) {
    bx(g, 0.06, 0.9, 0.02, iron('silver'), x, 0.35, -0.12, 0);
    bx(g, 0.2, 0.04, 0.05, brass(), x, 0.28, -0.12, 0);
    bx(g, 0.04, 0.18, 0.04, 'walnut', x, 0.1, -0.12, 0);
  }
  const shield = cy(g, 0.28, 0.28, 0.06, 'crimson', 0.62, 0.9, -0.1, 12);
  shield.rotation.x = Math.PI / 2;
  shield.position.y = 0.9;
  bl(g, 0.07, brass(), 0.62, 0.9, -0.05, 0);
  ring(g, 0.28, 0.025, iron('steel'), 0.62, 0.9, -0.07, 12).rotation.x = 0;
}

function anvil(g: THREE.Group): void {
  cy(g, 0.3, 0.34, 0.42, 'oak', 0, 0, 0, 10);
  cy(g, 0.3, 0.3, 0.02, 'tan', 0, 0.42, 0, 10);
  bx(g, 0.3, 0.12, 0.26, iron('slate'), 0, 0.44, 0, 0.02);
  bx(g, 0.18, 0.12, 0.18, iron('slate'), 0, 0.56, 0, 0.01);
  bx(g, 0.56, 0.14, 0.26, iron('steel'), -0.03, 0.68, 0, 0.03);
  const horn = cy(g, 0.0, 0.07, 0.24, iron('steel'), 0.36, 0.69, 0, 8);
  horn.rotation.z = Math.PI / 2;
  horn.position.y = 0.75;
  rod(g, [-0.2, 0.83, 0.05], [0.05, 0.83, 0.14], 0.02, 'oak');
  bx(g, 0.1, 0.07, 0.07, iron('dusk'), 0.07, 0.8, 0.15, 0);
}

export const HOME_MODELS: Record<string, Build> = {
  bed,
  bookshelf: (g, w) => bookshelf(g, w),
  shelf: (g, w) => shelf(g, w),
  display_case: (g, w) => displayCase(g, w),
  stall_table: stallTable,
  desk: (g, w, d) => desk(g, w, d, 'walnut', 'tan'),
  writing_desk: (g, w, d) => desk(g, w, d, 'walnut', 'oak'),
  lamp: candleLamp,
  plant: (g) => pot(g, 'clay', (t) => { for (const [x, z, y] of [[0, 0, 0.16], [0.08, 0.05, 0.08], [-0.08, -0.03, 0.1], [0.02, -0.07, 0.24]] as const) bl(g, 0.1, y > 0.15 ? 'green' : 'forest', x, t + y, z, 0); }),
  potted_flowers: (g) => pot(g, 'clay', (t) => {
    for (const [x, z] of [[0, 0], [0.08, 0.04], [-0.07, 0.03], [0.02, -0.07]] as const) {
      rod(g, [x * 0.3, t, z * 0.3], [x, t + 0.16, z], 0.012, 'green');
      bl(g, 0.045, x > 0 ? 'crimson' : 'rose', x, t + 0.18, z, 0);
      bl(g, 0.015, 'butter', x, t + 0.21, z, 0);
    }
    bl(g, 0.08, 'forest', 0, t + 0.03, 0, 0).scale.y = 0.5;
  }, 0.13),
  rug: (g, w, d) => rug(g, w, d, 'crimson', 'gold', 'navy'),
  shop_rug: (g, w, d) => rug(g, w, d, 'green', 'gold', 'crimson'),
  rug_runner: (g, w, d) => rug(g, w, d, 'forest', 'gold', 'crimson'),
  thatch_rug: thatchRug,
  wall_clock: wallClock,
  wall_mirror: wallMirror,
  music_box: musicBox,
  pet_basket: petBasket,
  window_curtains: (g, w) => curtains(g, w),
  coat_rack: coatRack,
  glass_cabinet: glassCabinet,
  wine_rack: (g, w) => wineRack(g, w),
  banner_stand: bannerStand,
  candle_stand: candleStand,
  candelabra,
  ember_lamp: emberLamp,
  gilded_chair: (g) => grandChair(g, 'gold', 'crimson', 0.6, 'butter'),
  lord_chair: (g) => grandChair(g, 'oak', 'crimson', 1.1),
  heartwood_throne: (g, w, d) => throne(g, w, d, 'oak', 'crimson', 'gold'),
  vine_bench: (g, w) => vineBench(g, w),
  weapon_rack: (g, w) => weaponRack(g, w),
  anvil,
};
