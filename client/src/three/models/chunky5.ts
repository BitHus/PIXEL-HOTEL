// 3D furniture ROUND 5 (artist 3 Dec, docs/ART-FURNITURE-3D.md): the last old builds chunky and rounded (fireplace, pillar, window curtains,
// the candy settles and tables, all the rugs and runners, the claw cabinet) + SH13 the feast table and its bench.
// Rules CH1-CH8: fat parts, rounded, 3 tones, no black; ids, footprints, seats and fire() spots unchanged.
import * as THREE from 'three';
import { getFurnitureType, type PaletteName } from '@pixel-hotel/shared';
import { matLook, U } from '../kit.ts';
import { furnitureModel } from '../models.ts'; // lazy use only (inside claw()); the import cycle is fine at load time
import { brass, bx, cy, fire, glass, glow, iron, rod, type Build } from './common.ts';
import { fatCandle, rb, sph, tankard } from './chunky.ts';
import { cyX, disc, dot, ex } from './chunky2.ts';

const WALL = -0.06;
const gloss = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.16, metal: 0.04 });
const jelly = (c: PaletteName, opacity = 0.75, glowAmt = 0.3): THREE.Material => matLook(c, { rough: 0.08, opacity, glow: glowAmt });
const heartPts = (s: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    out.push([((16 * Math.sin(t) ** 3) * s) / 17, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s) / 17]);
  }
  return out;
};

function fireplace(g: THREE.Group, w: number): void {
  // Hearth slab, two fat brick piers, a firebox, a walnut mantel and a chimney breast.
  rb(g, w * 0.98, 0.1, 0.8, 'slate', 0, 0, -0.04, 0.04);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.27);
    for (let r = 0; r < 3; r++) rb(g, 0.5, 0.34, 0.66, r % 2 ? 'rust' : 'clay', x, 0.1 + r * 0.34, -0.1, 0.06, 2 - 1);
  }
  rb(g, w * 0.62, 0.3, 0.62, 'rust', 0, 1.0, -0.1, 0.06);
  rb(g, w * 0.5, 0.82, 0.5, 'night', 0, 0.1, -0.1, 0.05);
  rb(g, w * 0.6, 0.1, 0.5, 'slate', 0, 0.02, 0.28, 0.04);
  for (const x of [-0.2, 0.14]) { const l = cy(g, 0.08, 0.08, 0.5, 'walnut', x, 0.2, 0.18, 7); l.rotation.z = Math.PI / 2 + x * 0.6; }
  sph(g, 0.17, glow('orange', 1.8), 0, 0.36, 0.14).scale.set(1, 1.2, 0.8);
  sph(g, 0.1, glow('gold', 2), 0.1, 0.42, 0.18);
  rb(g, w * 1.04, 0.16, 0.92, 'walnut', 0, 1.28, -0.04, 0.06, 2);
  for (let r = 0; r < 2; r++) rb(g, 0.74, 0.4, 0.5, r % 2 ? 'rust' : 'clay', 0, 1.44 + r * 0.4, -0.2, 0.06);
  rb(g, 0.8, 0.1, 0.56, 'walnut', 0, 2.26, -0.2, 0.04);
  fatCandle(g, w / 2 - 0.16, 1.44, 0.12, 0.16, 0, 0.05);
  tankard(g, -w / 2 + 0.2, 1.44, 0.1, 'walnut', false);
  fire(g, 0, 0.4, 0.2, 0.15, 3, 4.5);
}

function brickPillar(g: THREE.Group): void {
  rb(g, 0.9, 0.2, 0.9, 'slate', 0, 0, 0, 0.06);
  for (let r = 0; r < 5; r++) rb(g, 0.72, 0.4, 0.72, r % 2 ? 'red' : 'rust', 0, 0.2 + r * 0.41, 0, 0.07);
  rb(g, 0.94, 0.22, 0.94, 'slate', 0, 2.26, 0, 0.07, 2);
  rb(g, 0.6, 0.62, 0.08, 'crimson', 0, 1.1, 0.38, 0.04);
  disc(g, 0.15, 0.08, brass(), 0, 1.45, 0.46, 12);
  for (const s of [-1, 1]) sph(g, 0.07, brass(), s * 0.2, 0.84, 0.44);
}

/** Wall: a fat window frame with night-blue glass, a brass rod and two gathered green curtains with gold ties. */
function curtains(g: THREE.Group, w: number): void {
  const fw = w * 0.62;
  rb(g, fw, 1.28, 0.1, 'walnut', 0, 0.28, WALL + 0.05, 0.05);
  rb(g, fw - 0.24, 1.04, 0.05, glow('navy', 0.5), 0, 0.4, WALL + 0.1, 0.02);
  rb(g, 0.08, 1.02, 0.08, 'walnut', 0, 0.41, WALL + 0.11, 0.03); // 0.08 deep: its back sits behind the glass back (no shared plane)
  rb(g, fw - 0.2, 0.08, 0.08, 'walnut', 0, 0.9, WALL + 0.11, 0.03);
  rb(g, fw + 0.14, 0.1, 0.22, 'oak', 0, 0.2, WALL + 0.11, 0.04);
  cyX(g, 0.045, w * 0.98, brass(), 0, 1.68, WALL + 0.16, 8);
  for (const s of [-1, 1]) {
    sph(g, 0.07, brass(), s * w * 0.5, 1.68, WALL + 0.16);
    const x = s * w * 0.38;
    const hw = w * 0.13;
    ex(g, [[-hw, 1.62], [hw, 1.62], [hw * 0.8, 0.62], [hw * 1.1, 0.1], [-hw * 1.1, 0.1], [-hw * 0.8, 0.62]], 0.1, 'green', x, 0, WALL + 0.1, 0.03);
    rb(g, w * 0.3, 0.1, 0.17, 'gold', x, 0.74, WALL + 0.12, 0.04);
    for (const f of [-1, 1]) rb(g, 0.07, 1.4, 0.06, 'forest', x + f * w * 0.05, 0.12, WALL + 0.23, 0.025);
  }
}

// ---- candy line ----
/** The candy settle (2 x 1): puffy base, fat arms with balls, a rounded back, a soft cushion, ball feet. */
function settle(g: THREE.Group, w: number, body: PaletteName, cushion: PaletteName, foot: PaletteName, top: (z: number) => void): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) dot(g, 0.1, gloss(foot), sx * (w / 2 - 0.2), 0.1, sz * 0.2);
  rb(g, w * 0.92, 0.34, 0.66, gloss(body), 0, 0.12, 0.02, 0.12, 2);
  rb(g, w * 0.86, 0.12, 0.54, gloss(cushion), 0, 0.46, 0.08, 0.06, 2);
  rb(g, w * 0.98, 0.86, 0.2, gloss(body), 0, 0.3, -0.26, 0.1, 2);
  for (const s of [-1, 1]) {
    rb(g, 0.24, 0.5, 0.64, gloss(body), s * (w / 2 - 0.12), 0.12, 0.04, 0.1, 2);
    dot(g, 0.15, gloss(body), s * (w / 2 - 0.12), 0.64, 0.04);
  }
  top(-0.26);
}
function jellySettle(g: THREE.Group, w: number): void {
  settle(g, w, 'magenta', 'rose', 'butter', (z) => {
    for (const x of [-0.5, 0, 0.5]) dot(g, 0.22, gloss('magenta'), x * w * 0.6, 1.2, z).scale.set(1.2, 0.8, 0.6);
    rb(g, w * 0.6, 0.4, 0.06, jelly('rose'), 0, 0.62, z + 0.12, 0.03);
    dot(g, 0.07, 'white', -w * 0.28, 1.32, z + 0.14).scale.set(1.3, 0.55, 1);
  });
}
function sweetheartSettle(g: THREE.Group, w: number): void {
  settle(g, w, 'crimson', 'rose', 'rose', (z) => {
    ex(g, heartPts(0.4), 0.14, gloss('crimson'), 0, 1.38, z - 0.04, 0.04);
    ex(g, heartPts(0.28), 0.05, jelly('rose', 0.9), 0, 1.38, z + 0.12, 0.02);
  });
}

function glazedTable(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.94, D = d * 0.88;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W / 2 - 0.18), z = sz * (D / 2 - 0.16);
    cy(g, 0.1, 0.13, 0.5, gloss('cream'), x, 0.1, z, 10);
    dot(g, 0.14, gloss('butter'), x, 0.1, z).scale.y = 0.7;
  }
  rb(g, W, 0.14, D, gloss('cream'), 0, 0.58, 0, 0.07, 2);
  rb(g, W * 0.96, 0.08, D * 0.94, gloss('rose'), 0, 0.7, 0, 0.04, 2);
  for (const x of [-0.7, -0.2, 0.3, 0.75]) dot(g, 0.07, gloss('rose'), x * (W / 2), 0.62, D / 2 - 0.01).scale.set(1, 1.6, 0.8);
  const cols: PaletteName[] = ['butter', 'lime', 'cyan', 'white', 'orchid'];
  for (let i = 0; i < 8; i++) rb(g, 0.14, 0.012, 0.05, gloss(cols[i % 5]!), (((i * 37) % 100) / 100 - 0.5) * W * 0.8, 0.77, (((i * 53) % 100) / 100 - 0.5) * D * 0.7, 0.01).rotation.y = i * 0.9;
}

function tableForTwo(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.92, D = d * 0.86;
  for (const s of [-1, 1]) {
    rb(g, 0.46, 0.12, 0.62, gloss('plum'), s * W * 0.28, 0, 0, 0.06, 2);
    cy(g, 0.12, 0.16, 0.5, gloss('plum'), s * W * 0.28, 0.1, 0, 10);
  }
  rb(g, W, 0.15, D, gloss('crimson'), 0, 0.6, 0, 0.07, 2);
  rb(g, 0.4, 0.04, D, gloss('cream'), 0, 0.72, 0, 0.012); // 0.01 proud of the top (a shared plane z-fights)
  for (const s of [-1, 1]) ex(g, heartPts(0.08), 0.03, gloss('rose'), s * W * 0.27, 0.62, D / 2 - 0.005, 0.01);
  cy(g, 0.11, 0.09, 0.08, jelly('rose', 0.75, 0.4), 0, 0.75, 0, 10);
  fatCandle(g, 0, 0.8, 0, 0.12, 1.4, 0.04);
  // ICONS R12: a big standing rose heart behind the candle and two plates, so it reads as a table FOR TWO at 32 px.
  ex(g, heartPts(0.2), 0.05, gloss('rose'), 0, 0.97, -0.2, 0.02);
  for (const s of [-1, 1]) cy(g, 0.15, 0.13, 0.03, gloss('cream'), s * W * 0.3, 0.75, 0, 12);
}

// ---- rugs ----
/** A woven rug: a gold-trimmed rounded slab, a base field, a mid band, a centre lozenge and fat tassels on the short ends. */
function rug(g: THREE.Group, w: number, d: number, base: PaletteName, edge: PaletteName, mid: PaletteName, centre: 'band' | 'diamond' | 'coin' = 'band'): void {
  rb(g, w * 0.94, 0.05, d * 0.9, edge, 0, 0, 0, 0.022);
  rb(g, w * 0.84, 0.06, d * 0.78, base, 0, 0, 0, 0.022);
  rb(g, w * 0.54, 0.07, d * 0.44, mid, 0, 0, 0, 0.025);
  // ICONS R12: rug and shop rug were one shape in two colours: the rug's centre is a gold-edged DIAMOND, the shop rug's a big gold COIN.
  if (centre === 'diamond') {
    const s = Math.min(w, d) * 0.3;
    rb(g, s, 0.08, s, edge, 0, 0, 0, 0.025).rotation.y = Math.PI / 4;
    rb(g, s * 0.6, 0.09, s * 0.6, base, 0, 0, 0, 0.02).rotation.y = Math.PI / 4;
    for (const sx of [-1, 1]) rb(g, 0.16, 0.08, 0.16, edge, sx * w * 0.2, 0, 0, 0.025).rotation.y = Math.PI / 4;
  } else if (centre === 'coin') {
    const r = Math.min(w, d) * 0.17;
    cy(g, r, r, 0.08, edge, 0, 0, 0, 16);
    cy(g, r * 0.7, r * 0.7, 0.09, 'butter', 0, 0, 0, 14);
    cy(g, r * 0.32, r * 0.32, 0.1, edge, 0, 0, 0, 10);
  } else rb(g, w * 0.34, 0.08, d * 0.24, base, 0, 0, 0, 0.025);
  for (const s of [-1, 1]) rb(g, 0.1, 0.035, d * 0.74, 'cream', s * (w * 0.47 + 0.05), 0, 0, 0.02);
}
function thatchRug(g: THREE.Group, w: number, d: number): void {
  const n = 5;
  for (let i = 0; i < n; i++) rb(g, w * 0.92, 0.05, (d * 0.9) / n - 0.025, i % 2 ? 'sand' : 'butter', 0, 0, -d * 0.45 + ((d * 0.9) / n) * (i + 0.5), 0.02);
  for (const x of [-0.3, 0, 0.3]) rb(g, 0.1, 0.07, d * 0.92, 'tan', x * w, 0, 0, 0.03);
}
function swirlRug(g: THREE.Group, w: number, d: number): void {
  const R = Math.min(w, d) * 0.46;
  cy(g, R, R, 0.05, gloss('cream'), 0, 0, 0, 24);
  cy(g, R * 0.78, R * 0.78, 0.06, gloss('magenta'), 0, 0, 0, 24);
  cy(g, R * 0.52, R * 0.52, 0.07, gloss('cream'), 0, 0, 0, 20);
  cy(g, R * 0.3, R * 0.3, 0.08, gloss('magenta'), 0, 0, 0, 16);
  cy(g, R * 0.14, R * 0.14, 0.09, gloss('butter'), 0, 0, 0, 12);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; dot(g, 0.07, gloss(i % 2 ? 'butter' : 'rose'), Math.cos(a) * R, 0.035, Math.sin(a) * R).scale.y = 0.55; }
}
/**
 * FIXLIST S-17 (owner: "brass rails lie ACROSS the blue blanket like a cage"; two runners side by side read as a bed): a flat WOVEN
 * RUNNER. A gold binding round a navy field, a sky line inside each long edge, a chain of sky-and-butter lozenges down the middle,
 * cream fringe on both short ends, and ONE brass rod with knobs at the head and ONE at the foot only (the rods that hold a runner).
 * Everything stays low (rods 0.11 high): it reads as a rug on the floor, never as a mattress or a ladder.
 */
function stairRunner(g: THREE.Group, w: number, d: number): void {
  const L = d * 0.86;
  rb(g, w * 0.84, 0.035, L, 'gold', 0, 0, 0, 0.015);
  rb(g, w * 0.74, 0.045, L - 0.06, 'navy', 0, 0, 0, 0.015);
  for (const s of [-1, 1]) bx(g, 0.035, 0.05, L - 0.14, 'sky', s * w * 0.29, 0, 0, 0.012);
  // The lozenge chain: one per half cell, joined by a thin sky stem.
  const n = Math.max(2, Math.round(d * 2));
  bx(g, 0.03, 0.05, L - 0.24, 'sky', 0, 0, 0, 0.01);
  for (let i = 0; i < n; i++) {
    const z = -(L - 0.24) / 2 + ((L - 0.24) * (i + 0.5)) / n;
    const s = Math.min(w * 0.3, 0.3);
    bx(g, s, 0.055, s, 'sky', 0, 0, z, 0.012).rotation.y = Math.PI / 4;
    bx(g, s * 0.45, 0.062, s * 0.45, 'butter', 0, 0, z, 0.01).rotation.y = Math.PI / 4;
  }
  for (const e of [-1, 1]) {
    const z = e * (L / 2 - 0.04);
    cyX(g, 0.032, w * 0.88, brass(), 0, 0.075, z, 8);
    for (const s of [-1, 1]) dot(g, 0.048, brass(), s * w * 0.45, 0.075, z);
    // Fringe: short cream tassels past the rod.
    for (let k = -3; k <= 3; k++) bx(g, 0.045, 0.025, 0.09, 'cream', k * w * 0.1, 0, e * (L / 2 + 0.035), 0.01);
  }
}

// ---- the claw cabinet ----
/** S-15: the marquee says CLAW (a small canvas, lit like the glowing bar it replaces). */
let clawSign: THREE.Material | null = null;
function clawSignMat(): THREE.Material {
  if (clawSign) return clawSign;
  if (typeof document === 'undefined') return matLook('butter', {}); // node tests have no canvas
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fee761';
  g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#181425';
  g.font = 'bold 30px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('CLAW', 64, 17);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  clawSign = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.3, roughness: 0.6 });
  return clawSign;
}
/** S-15: the real prize models (shrunk) lie in the case, the same pieces the close-up panel shows. */
const CLAW_SHOWN: readonly { id: string; x: number; z: number; rot: number }[] = [
  { id: 'claw_plush_mouse', x: -0.42, z: 0.08, rot: 0.5 },
  { id: 'claw_plush_frog', x: -0.02, z: -0.1, rot: -0.4 },
  { id: 'claw_mini_mug', x: 0.36, z: 0.12, rot: 0.2 },
  { id: 'claw_plush_cat', x: 0.62, z: -0.08, rot: -0.6 },
];
function claw(m: THREE.Group, w: number, d: number): void {
  const W = w * 0.94, D = d * 0.9;
  rb(m, W, 1.05, D, 'crimson', 0, 0, 0, 0.08);
  rb(m, W * 0.98, 0.08, D * 0.98, 'oak', 0, 1.05, 0, 0.04);
  rb(m, W * 0.32, 0.4, 0.06, 'night', -W * 0.28, 0.24, D / 2 + 0.01, 0.04);
  rb(m, W * 0.32, 0.07, 0.08, brass(), -W * 0.28, 0.68, D / 2 + 0.01, 0.03);
  rb(m, 0.24, 0.12, 0.08, 'walnut', W * 0.28, 0.78, D / 2 + 0.01, 0.04);
  rb(m, 0.2, 0.26, 0.1, 'walnut', W * 0.28, 0.4, D / 2 + 0.02, 0.05);
  sph(m, 0.1, 'orange', W * 0.28, 0.72, D / 2 + 0.12);
  disc(m, 0.07, 0.05, 'gold', W * 0.12, 0.5, D / 2 + 0.06, 10);
  rb(m, W * 0.96, 1.1, D * 0.92, glass('sky', 0.22), 0, 1.13, 0, 0.03);
  for (const x of [-1, 1]) for (const z of [-1, 1]) rb(m, 0.12, 1.12, 0.12, 'oak', (x * W * 0.96) / 2, 1.13, (z * D * 0.92) / 2, 0.04);
  rb(m, W * 0.9, 0.07, D * 0.85, 'crimson', 0, 1.13, 0, 0.03);
  for (const pz of CLAW_SHOWN) {
    let t;
    try { t = getFurnitureType(pz.id); } catch { t = undefined; }
    if (!t) continue;
    const prize = furnitureModel(pz.id, t.w, t.d);
    prize.scale.setScalar(0.33 / Math.max(0.33, t.w / U, t.d / U, t.height / U));
    prize.position.set(pz.x * (W / 1.9), 1.205, pz.z);
    prize.rotation.y = pz.rot;
    m.add(prize);
  }
  rb(m, W * 0.9, 0.1, 0.1, brass(), 0, 2.1, 0, 0.04);
  rod(m, [0.1, 2.1, 0], [0.1, 1.74, 0], 0.035, iron('silver'), 6);
  cy(m, 0.1, 0.12, 0.12, brass(), 0.1, 1.64, 0, 12);
  for (const a of [0, 2.1, 4.2]) rod(m, [0.1 + Math.cos(a) * 0.08, 1.64, Math.sin(a) * 0.08], [0.1 + Math.cos(a) * 0.17, 1.46, Math.sin(a) * 0.17], 0.03, iron('silver'), 5);
  rb(m, W, 0.16, D, 'oak', 0, 2.22, 0, 0.06);
  rb(m, W * 0.72, 0.3, 0.1, 'walnut', 0, 2.38, D * 0.25, 0.05);
  rb(m, W * 0.62, 0.18, 0.05, glow('butter', 0.6), 0, 2.44, D * 0.25 + 0.06, 0.03);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.58, 0.15), clawSignMat());
  face.position.set(0, 2.44 + 0.09, D * 0.25 + 0.092);
  m.add(face);
}

// ---- SH13 feast table + bench ----
function feastLongTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.15, d * 0.94, 'clay', 0, 0.67, 0, 0.06, 2);
  rb(g, w * 0.9, 0.11, d * 0.7, 'oak', 0, 0.56, 0, 0.03);
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) {
    rb(g, 0.22, 0.58, d * 0.82, 'walnut', x, 0, 0, 0.06);
    rb(g, 0.34, 0.1, d * 0.9, 'walnut', x, 0, 0, 0.04);
  }
  rb(g, w - 0.7, 0.1, 0.12, 'walnut', 0, 0.2, 0, 0.04);
  rb(g, w * 0.94, 0.03, d * 0.5, 'crimson', 0, 0.82, 0, 0.012);
  for (const s of [-1, 1]) rb(g, w * 0.94, 0.034, 0.05, 'gold', 0, 0.82, s * d * 0.25, 0.01);
  for (const x of [-w * 0.3, 0, w * 0.3]) fatCandle(g, x, 0.85, 0, 0.18, 0, 0.055);
  for (const x of [-w * 0.16, w * 0.17]) tankard(g, x, 0.85, 0.07, 'walnut', false);
  rb(g, 0.34, 0.14, 0.2, 'tan', w * 0.4, 0.85, -0.05, 0.07, 2);
}
function feastBench(g: THREE.Group, w: number): void {
  rb(g, w * 0.98, 0.13, 0.58, 'oak', 0, 0.33, 0, 0.06, 2);
  for (const x of [-w / 2 + 0.26, 0, w / 2 - 0.26]) rb(g, 0.17, 0.34, 0.48, 'walnut', x, 0, 0, 0.05);
  rb(g, w - 0.6, 0.09, 0.09, 'walnut', 0, 0.12, 0, 0.03);
  for (let i = 0; i < 4; i++) {
    const x = -w * 0.375 + i * w * 0.25;
    rb(g, w * 0.2, 0.08, 0.46, 'crimson', x, 0.46, 0, 0.04, 2);
    sph(g, 0.04, 'gold', x, 0.55, 0);
  }
}

export const CHUNKY5_SURFACES: Record<string, number> = { feast_long_table: 0.85 };

export const CHUNKY5_MODELS: Record<string, Build> = {
  stone_fireplace: (g, w) => fireplace(g, w),
  brick_pillar: brickPillar,
  window_curtains: (g, w) => curtains(g, w),
  jelly_settle: (g, w) => jellySettle(g, w),
  sweetheart_settle: (g, w) => sweetheartSettle(g, w),
  glazed_table: glazedTable,
  table_for_two: tableForTwo,
  rug: (g, w, d) => rug(g, w, d, 'crimson', 'gold', 'navy', 'diamond'),
  shop_rug: (g, w, d) => rug(g, w, d, 'green', 'gold', 'crimson', 'coin'),
  rug_runner: (g, w, d) => rug(g, w, d, 'forest', 'gold', 'crimson'),
  thatch_rug: thatchRug,
  swirl_rug: swirlRug,
  stair_runner: stairRunner,
  claw_cabinet: claw,
  feast_long_table: feastLongTable,
  feast_long_bench: (g, w) => feastBench(g, w),
};
