// The OUTER pieces, one builder per id (fixed colours a, b: the clothing icon colours), and the waiter's waist apron. REMADE 24 DEC
// (see clothes.ts). setPieces.ts holds the oilskin slicker and the geode pauldrons.
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from './builder.ts';
import { bow, button, patch, raised, ringPoint, sew, shell, type Ring } from './clothKit.ts';
import type { DrapeSpec } from './drape.ts';
import { belt, bodyRings, cape, capeCz, floorY, mantle } from './garments.ts';
import { glintGeo } from './rarityFx.ts';
import { ring } from './shapes.ts';
import { SET_OUTER } from './setPieces.ts';

type F = BlockyBuilder;
type Outer = (f: F, a: PaletteName, b: PaletteName) => void;
const PI = Math.PI;
const glint = (f: F, bone: Parameters<F['add']>[0], seed: number, x: number, y: number, z: number, size = 0.045): void => f.add(bone, glintGeo(size, seed), 'white', x, y, z, { kind: 'spark' });

/** EI-A2 r4: a cape as cloth (drape.ts) for the back pieces: narrow at the top, flaring to a wavy hem `len` below, `wide` = how far
 *  the hem stands out past the body. On the cape bone (it lifts while walking). */
export const capeSpec = (f: F, len: number, wide: number, folds: number, depth: number, trimAt = 0.86): DrapeSpec => {
  const P = f.P;
  const back = (P.torsoD * P.taper) / 2;
  return {
    a0: -0.9,
    a1: 0.9,
    top: { rx: (P.torsoW * P.taper) / 2 + 0.09, rz: back + 0.03, y: 0.02 },
    hem: { rx: P.torsoW / 2 + wide, rz: back + 0.03 + wide * 0.55, y: -len },
    folds,
    depth,
    cz: capeCz(f),
    rows: [0, trimAt, 1],
  };
};
/** Body rings a little outside any top (pieces lying over a shirt). */
const over = (f: F, grow = 0.034): Ring[] => bodyRings(f, { grow, low: 0 });

/** The waiter's waist apron (Look.apron, when no outer piece is worn). */
export function buildWaistApron(f: F): void {
  const W = f.P.torsoW / 2;
  const D = f.P.torsoD / 2;
  const hem = f.hemFront ?? 0;
  const z = Math.max(D + 0.05, hem + 0.02);
  const y1 = floorY(f) + 0.12;
  const r: Ring[] = [
    { y: 0.056, rx: W + 0.018, rz: D + 0.018, sh: 0.8 },
    { y: 0.05, rx: W + 0.034, rz: D + 0.034 },
    { y: 0.0, rx: W + 0.038, rz: D + 0.038 },
  ];
  shell(f, 'chest', r, 'cream', { cols: 12, turn: 0.5 });
  const s: Ring[] = [r[2]!, { y: y1, rx: Math.max(W + 0.07, W + z - D), rz: z, sh: 0.94 }];
  shell(f, 'skirt', s, 'cream', { cols: 6, arc: (j) => [-0.95 - j * 0.1, 0.95 + j * 0.1], lip: [0.96, 0.02] });
  shell(f, 'skirt', s.map((q) => ({ ...q, rx: q.rx - 0.012, rz: q.rz - 0.012 })), 'sand', { cols: 4, arc: (j) => [0.95 + j * 0.1, -0.95 - j * 0.1] });
  sew(f, 'skirt', s, raised([[-0.075, 0.035], [-0.075, -0.02], [-0.05, -0.04], [0.05, -0.04], [0.075, -0.02], [0.075, 0.035]], 0.014, 0.01), 'cream', 0, -0.07);
  sew(f, 'skirt', s, patch(0.15, 0.014, 0.006), 'sand', 0, -0.04, { out: 0.014 });
}

export const OUTER: Record<string, Outer> = {
  // a broad belt and a pouch with a flap (a top that is belted already only gets the pouch)
  belt: (f, a, b) => {
    if (!f.belted) belt(f, a, b, 'metal', { h: 0.07, size: 0.055 });
    const x = f.P.torsoW / 2 - 0.055;
    const z = f.P.torsoD / 2 + 0.045;
    f.box('hips', 0.115, 0.115, 0.075, 'oak', x, -0.035, z, { r: 0.035, s: 1, ry: 0.3 });
    f.box('hips', 0.125, 0.05, 0.088, a, x, 0.008, z, { r: 0.02, s: 1, ry: 0.3 });
    f.add('hips', button(0.02), b, x + 0.012, -0.012, z + 0.048, { ry: 0.3, kind: 'metal' });
  },
  // rare: two broad panels front and back, gold borders, a sun disc on the chest, dagged foot
  tabard: (f, a, b) => {
    const P = f.P;
    const h = P.torsoH;
    const W = P.torsoW / 2;
    const D = P.torsoD / 2;
    const hemZ = Math.max(D + 0.06, (f.hemFront ?? 0) + 0.02);
    const y1 = floorY(f) + 0.09;
    const dag = (th: number): { dy: number } => ({ dy: 0.03 * Math.cos(Math.sin(th) * 14) });
    const r: Ring[] = [
      { y: h + 0.005, rx: W * 0.8, rz: D * 0.82, sh: 0.75 },
      { y: h - 0.03, rx: W + 0.02, rz: D + 0.024 },
      { y: 0.02, rx: W + 0.034, rz: D + 0.045, w: 0.4 },
      { y: y1 + 0.04, rx: W + 0.07, rz: hemZ, w: 1, at: dag },
      { y: y1, rx: W + 0.075, rz: hemZ + 0.004, w: 1, at: dag, sh: 0.94 },
    ];
    for (const mid of [0, PI]) shell(f, 'chest', r, (i, j) => (j === 3 || i <= 0 || i >= 7 ? [b, 'metal'] : a), { ts: [0, 0.09, 0.24, 0.41, 0.59, 0.76, 0.91, 1], arc: (j) => [mid - (j < 2 ? 0.62 : 0.66), mid + (j < 2 ? 0.62 : 0.66)], lip: [0.96, mid ? -0.022 : 0.022], bone2: 'skirt' });
    // the panels' inside (a seated or turning doll shows it)
    for (const mid of [0, PI]) shell(f, 'chest', r.slice(1).map((q) => ({ ...q, rx: q.rx - 0.012, rz: q.rz - 0.012 })), 'walnut', { cols: 4, arc: () => [mid + 0.66, mid - 0.66], bone2: 'skirt' });
    // a plain gold sun: a disc and eight rays
    const pts = Array.from({ length: 16 }, (_, i): [number, number] => {
      const t = (i / 16) * PI * 2;
      const q = i % 2 ? 0.045 : 0.078;
      return [Math.cos(t) * q, Math.sin(t) * q];
    });
    sew(f, 'chest', r, raised(pts, 0.012, 0.006), b, 0, h * 0.52, { kind: 'metal' });
    if (!f.belted) belt(f, 'walnut', 'gold', 'metal', { grow: 0.052 });
  },
  // rare: a travelling cloak: a shoulder mantle closed by a gold clasp, a long lined cape in deep folds with a border
  cloak: (f, a, b) => {
    cape(f, { up: 0.06, out: 0.2, back: 0.17, folds: 5, depth: 0.05, arc: 1.4, c: a, lining: b, trim: b, trimH: 0.045 });
    mantle(f, a, { low: f.P.torsoH * 0.44, out: 0.21, top: 0.68, gap: 0.42, trim: b, trimH: 0.034, lining: b });
    const D = f.P.torsoD / 2 + 0.06;
    for (const sx of [-1, 1]) f.add('chest', button(0.038, 0.024, 8), 'gold', sx * 0.085, f.P.torsoH - 0.07, D, { rx: -0.25, ry: sx * 0.3, kind: 'metal' });
    f.box('chest', 0.12, 0.018, 0.014, 'gold', 0, f.P.torsoH - 0.076, D + 0.012, { s: 0, kind: 'metal' });
  },
  // a fat knitted roll with a knot, one striped tail down the front, the other thrown back over the shoulder
  long_scarf: (f, a, b) => {
    const h = f.P.torsoH;
    const D = f.P.torsoD / 2;
    const roll: Ring[] = [
      { y: h + 0.03, rx: 0.2, rz: 0.15, sh: 0.6 },
      { y: h + 0.045, rx: 0.255, rz: 0.2, fold: 0.02 },
      { y: h - 0.02, rx: 0.3, rz: 0.24, fold: 0.024 },
      { y: h - 0.09, rx: 0.265, rz: 0.205, fold: 0.02, sh: 0.84 },
      { y: h - 0.1, rx: 0.2, rz: 0.14, sh: 0.5 },
    ];
    shell(f, 'chest', roll, a, { folds: 10, crease: 0.8 });
    f.box('chest', 0.13, 0.12, 0.09, a, 0.075, h - 0.075, D + 0.07, { r: 0.04, s: 1, rz: 0.25 });
    const z = Math.max(D + 0.045, (f.hemFront ?? 0) + 0.01);
    const t = (y: number, k = 0): Ring => ({ y, rx: 0.062 + k, rz: 0.018, x: 0.085 + (h - y) * 0.05, z: z + 0.02 * (y / h), e: 0.5 });
    shell(f, 'chest', [t(h - 0.1), t(0.1, 0.002), t(0.05, 0.003), t(0.01, 0.004), t(-0.04, 0.005), t(-0.08, 0.006), { ...t(-0.11, 0.008), sh: 0.8 }], [a, b, a, b, a, b], { cols: 6 });
    // the back tail, on the cape bone (it lifts with the walk), swinging out past the arm
    f.box('cape', 0.125, 0.3, 0.036, a, -0.2, -0.1, -0.06, { r: 0.014, s: 1, rz: -0.85, rx: 0.12 });
    for (const [k, c] of [[0.17, b], [0.215, a], [0.26, b]] as const) f.box('cape', 0.13, 0.046, 0.04, c, -0.2 - Math.sin(0.85) * k, -0.1 - Math.cos(0.85) * k, -0.055, { s: 0, rz: -0.85, rx: 0.12 });
  },
  // rare, SHEEN: a great pleated millstone ruff: a deep figure-of-eight frill wider than the head, a plum ribbon and drop pendant
  ruff: (f, a, b) => {
    const h = f.P.torsoH;
    const rx = f.P.headW / 2 + 0.1;
    const rz = f.P.headD / 2 + 0.08;
    const wave = (d: number) => (th: number): { dy: number } => ({ dy: d * Math.cos(th * 13) });
    const y = h - 0.03;
    const r: Ring[] = [
      { y: y + 0.03, rx: 0.2, rz: 0.16, e: 0.8, sh: 0.62 },
      { y: y + 0.05, rx: rx * 0.8, rz: rz * 0.8, e: 0.8, at: wave(0.012), fold: 0.01 },
      { y: y + 0.03, rx, rz, e: 0.8, at: wave(0.03) },
      { y: y - 0.045, rx, rz, e: 0.8, at: wave(-0.03), sh: 0.92 },
      { y: y - 0.06, rx: rx * 0.72, rz: rz * 0.72, e: 0.8, at: wave(-0.012), sh: 0.7 },
      { y: y - 0.05, rx: 0.2, rz: 0.15, e: 0.8, sh: 0.5 },
    ];
    shell(f, 'chest', r, (_i, j) => (j === 2 ? 'silver' : j > 2 ? 'steel' : a), { folds: 13, crease: 0.55, keep: true });
    shell(f, 'chest', [{ y: y - 0.045, rx: 0.245, rz: 0.185, e: 0.7 }, { y: y - 0.09, rx: 0.25, rz: 0.19, e: 0.7, sh: 0.85 }], [b, 'sheen'], { cols: 12, turn: 0.5 });
    f.add('chest', raised([[0, -0.065], [0.04, 0.0], [0, 0.04], [-0.04, 0.0]], 0.03, 0.014, 0.8), b, 0, y - 0.13, f.P.torsoD / 2 + 0.03, { kind: 'sheen' });
  },
  // Woodsman: a thick twisted rope round the waist, a knot with two frayed ends, a coil of spare rope on the right hip
  rope_sash: (f, a, b) => {
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    f.belted = true;
    const tw = (th: number): { dy: number } => ({ dy: 0.006 * Math.sin(th * 12) });
    shell(f, 'chest', [{ y: 0.055, rx: W, rz: D, sh: 0.7 }, { y: 0.04, rx: W + 0.03, rz: D + 0.03, at: tw }, { y: 0.0, rx: W + 0.03, rz: D + 0.03, at: tw }, { y: -0.018, rx: W, rz: D, sh: 0.6 }], a, { cols: 16, cell: (i) => (i % 2 ? 0.8 : 1) });
    const z = Math.max(D + 0.045, (f.hemFront ?? 0) + 0.01);
    f.box('chest', 0.085, 0.075, 0.06, a, -0.06, 0.018, D + 0.04, { r: 0.025, s: 1, rz: 0.3 });
    for (const [x, rz, len] of [[-0.085, -0.2, 0.2], [-0.035, 0.12, 0.16]] as const) {
      f.box('hips', 0.036, len, 0.036, a, x, 0.02 - len / 2, z, { r: 0.012, s: 0, rz });
      f.box('hips', 0.052, 0.045, 0.052, b, x + Math.sin(rz) * len * 0.5, 0.015 - len, z, { s: 0, rz, taperTop: 0.6 });
    }
    const cx = W - 0.05;
    const cz = z + 0.02;
    for (const k of [0, 1]) {
      f.add('hips', ring(0.095 - k * 0.012, 0.05, 10), k ? b : a, cx, -0.12 + k * 0.008, cz + k * 0.014, { ry: 0.25 });
      f.add('hips', ring(0.095 - k * 0.012, 0.05, 10), a, cx, -0.12 + k * 0.008, cz - 0.01, { ry: PI + 0.25 });
    }
    f.box('hips', 0.05, 0.075, 0.05, b, cx, -0.03, cz, { r: 0.015, s: 0, ry: 0.25 });
  },
  // Market Peddler: a fat drawstring purse on the left hip, coins peeking out
  coin_purse: (f, a, b) => {
    if (!f.belted) belt(f, 'walnut', b);
    // in front of the hip, clear of the hanging hand
    const x = -(f.P.torsoW / 2 - 0.06);
    const z = Math.max(f.P.torsoD / 2 + 0.09, (f.hemFront ?? 0) + 0.04);
    const q = (y: number, k: number, sh = 1, fold = 0): Ring => ({ y, rx: k, rz: k * 0.9, x, z, e: 0.9, sh, fold });
    shell(f, 'hips', [q(-0.052, 0.012, 0.5), q(-0.03, 0.06, 1, 0.02), q(-0.075, 0.036, 0.7), q(-0.115, 0.082, 1, 0.012), q(-0.175, 0.105, 1, 0.012), q(-0.24, 0.06, 0.78), q(-0.25, 0.01, 0.6)], a, { folds: 6, crease: 0.84 });
    shell(f, 'hips', [q(-0.064, 0.05), q(-0.084, 0.052, 0.8)], 'crimson', { cols: 8 });
    f.box('hips', 0.024, 0.09, 0.024, 'walnut', x + 0.035, -0.02, z, { s: 0, rz: 0.6 });
    for (const [dx, dz, t] of [[-0.02, 0.02, -0.3], [0.025, 0.03, 0.35]] as const) f.add('hips', button(0.03, 0.01, 8), b, x + dx, -0.03, z + dz, { rx: -0.5, rz: t, kind: 'metal' });
  },
  // Midwinter, ultra rare, TWINKLE: a fat ring of white fur wider than the head over a short lined cape, two gold rosettes
  fur_mantle: (f, a, b) => {
    const h = f.P.torsoH;
    cape(f, { up: 0.2, out: 0.12, back: 0.12, folds: 4, depth: 0.035, arc: 1.25, c: b, lining: 'walnut', trim: a, trimH: 0.05 });
    const rx = f.P.headW / 2 + 0.16;
    const rz = f.P.headD / 2 + 0.11;
    const y = h - 0.05;
    const tuft = (th: number): { dy: number } => ({ dy: -0.03 * Math.max(0, Math.cos(th * 11)) });
    const r: Ring[] = [
      { y: y + 0.05, rx: 0.2, rz: 0.16, e: 0.8, sh: 0.7 },
      { y: y + 0.075, rx: rx * 0.72, rz: rz * 0.72, e: 0.8, fold: 0.02 },
      { y: y + 0.02, rx, rz, e: 0.8, fold: 0.045 },
      { y: y - 0.07, rx: rx * 0.95, rz: rz * 0.95, e: 0.8, fold: 0.05, at: tuft, sh: 0.92 },
      { y: y - 0.05, rx: rx * 0.6, rz: rz * 0.6, e: 0.8, sh: 0.5 },
    ];
    shell(f, 'chest', r, a, { folds: 11, crease: 0.76 });
    for (const sx of [-1, 1]) f.add('chest', button(0.045, 0.028, 8), 'gold', sx * 0.08, y - 0.06, rz + 0.005, { kind: 'metal' });
    f.box('chest', 0.12, 0.018, 0.014, 'gold', 0, y - 0.064, rz + 0.012, { s: 0, kind: 'metal' });
    glint(f, 'chest', 51, -rx + 0.04, y + 0.09, 0.06);
    glint(f, 'chest', 52, rx - 0.08, y + 0.1, 0.08);
  },
  // Hearth Host, ultra rare, TWINKLE + GLOW: a thick knitted shawl, a deep point behind, glowing ember knots along its edge, a gold pin
  ember_shawl: (f, a, b) => {
    const h = f.P.torsoH;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const pt = (th: number): { dy: number } => ({ dy: -0.17 * Math.max(0, -Math.cos(th)) ** 3 - 0.09 * Math.max(0, Math.cos(th)) ** 6 });
    const r: Ring[] = [
      { y: h + 0.035, rx: W * 0.8, rz: D * 0.9, sh: 0.62 },
      { y: h + 0.045, rx: W + 0.05, rz: D + 0.04 },
      { y: h - 0.05, rx: W + 0.15, rz: D + 0.1, fold: 0.014 },
      { y: h * 0.52, rx: W + 0.185, rz: D + 0.13, fold: 0.02, at: (th) => ({ dy: pt(th).dy * 0.6 }) },
      { y: h * 0.4, rx: W + 0.2, rz: D + 0.14, fold: 0.024, at: pt },
      { y: h * 0.42, rx: W + 0.14, rz: D + 0.09, fold: 0.02, at: pt, sh: 0.42 },
    ];
    shell(f, 'chest', r, (_i, j) => (j === 3 ? 'rust' : j === 4 ? 'outline' : a), { folds: 10, crease: 0.76, arc: () => [0.12, PI * 2 - 0.12], lip: [0.9, 0.03] });
    const n = f.few(11);
    for (let i = 0; i < n; i++) {
      const th = 0.2 + (i / (n - 1)) * (PI * 2 - 0.4);
      const p = ringPoint(r[4]!, th);
      f.add('chest', raised([[0, -0.05], [0.022, 0], [0, 0.022], [-0.022, 0]], 0.012, 0.006, 1), b, p.x * 1.02, p.y, p.z * 1.02, { ry: th, kind: 'glow' });
    }
    f.add('chest', button(0.042, 0.03, 8), 'gold', 0, h - 0.06, D + 0.115, { rx: -0.2, kind: 'metal' });
    glint(f, 'chest', 61, -W - 0.17, h * 0.7, 0.05);
    glint(f, 'chest', 62, W + 0.15, h * 0.62, 0.08);
    glint(f, 'chest', 63, 0.06, h - 0.02, D + 0.16);
  },
  // Master Builder: a thick leather mason's apron with a tool pocket (a chisel in it) and a hammer on the right hip
  mason_apron: (f, a, b) => {
    const h = f.P.torsoH;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const z = Math.max(D + 0.07, (f.hemFront ?? 0) + 0.02);
    const r: Ring[] = [
      { y: h * 0.8, rx: W * 0.98, rz: D + 0.024, sh: 0.9 },
      { y: h * 0.76, rx: W + 0.012, rz: D + 0.032 },
      { y: 0.02, rx: W + 0.036, rz: D + 0.045, w: 0.4 },
      { y: floorY(f) + 0.1, rx: W + 0.06, rz: z, w: 1, sh: 0.92 },
    ];
    const half = [0.6, 0.64, 0.92, 1.0];
    shell(f, 'chest', r, (i) => (i < 0 || i >= 6 ? 'walnut' : a), { cols: 6, arc: (j) => [-half[j]!, half[j]!], lip: [0.96, 0.026], bone2: 'skirt' });
    shell(f, 'chest', r.slice(1).map((q) => ({ ...q, rx: q.rx - 0.014, rz: q.rz - 0.014 })), 'walnut', { cols: 4, arc: (j) => [half[j + 1]!, -half[j + 1]!], bone2: 'skirt' });
    for (const sx of [-1, 1]) sew(f, 'chest', over(f, 0.012), patch(0.036, h * 0.3, 0.016), 'walnut', sx * 0.1, h * 0.86, { rz: sx * 0.14 });
    if (!f.belted) belt(f, 'walnut', b, 'metal', { grow: 0.05 });
    sew(f, 'skirt', r, patch(0.2, 0.09, 0.022), 'walnut', 0, -0.1);
    f.box('skirt', 0.034, 0.12, 0.03, b, -0.055, -0.04, z - 0.005, { s: 0, kind: 'metal' });
    const hx = W - 0.02;
    f.box('hips', 0.036, 0.2, 0.036, 'oak', hx, -0.11, z + 0.01, { s: 0 });
    f.box('hips', 0.13, 0.06, 0.065, b, hx, -0.01, z + 0.01, { r: 0.016, s: 1, kind: 'metal' });
  },
  // rare, SHEEN: a broad silk sash from the right shoulder to the left hip, gold edges, a medallion, a great bow at the hip
  herald_sash: (f, a, b) => {
    const h = f.P.torsoH;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const slope = (th: number): { dy: number } => ({ dy: Math.sin(th) * h * 0.5 });
    const y = h * 0.5;
    const R = (dy: number, k: number, sh = 1): Ring => ({ y: y + dy, rx: W + k, rz: D + k + 0.008, sh, at: slope });
    shell(f, 'chest', [R(0.072, 0.012, 0.7), R(0.066, 0.036), R(0.05, 0.04), R(-0.05, 0.044), R(-0.066, 0.04), R(-0.07, 0.014, 0.6)], [b, [b, 'metal'], a, [b, 'metal'], a], { cols: 16 });
    f.add('chest', button(0.062, 0.02, 10), b, 0, y, D + 0.056, { kind: 'sheen' });
    f.add('chest', button(0.03, 0.016, 6), a, 0, y, D + 0.074);
    bow(f, 'hips', a, [-(W + 0.1), 0.02, 0.09], 0.24);
    f.add('hips', button(0.026, 0.02, 7), b, -(W + 0.1), 0.02, 0.125, { kind: 'metal' });
  },
  // forge-made, rare, SHEEN: a thick quilted coat: padded rolls on the shoulders past the arms, quilting ridges all round, a short skirt,
  // one copper buckle
  padded_mine_coat: (f, a, b) => {
    const h = f.P.torsoH;
    const b0 = over(f, 0.03);
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const q = (k: number, g: number, sh = 1): Ring => ({ y: h * k, rx: W * (k > 0.6 ? 0.96 : 1) + g, rz: D * (k > 0.6 ? 0.96 : 1) + g, sh });
    const r: Ring[] = [b0[0]!, q(0.9, 0.024), q(0.72, 0.045), q(0.63, 0.028, 0.66), q(0.44, 0.05), q(0.35, 0.034, 0.66), q(0.16, 0.054), q(0.07, 0.04, 0.66), { y: -0.09, rx: W + 0.085, rz: D + 0.085 }, { y: -0.12, rx: W + 0.075, rz: D + 0.075, sh: 0.9 }, { y: -0.115, rx: W + 0.03, rz: D + 0.03, sh: 0.4 }];
    shell(f, 'chest', r, (_i, j) => (j === 8 ? b : a), { cols: 12, turn: 0.5 });
    sew(f, 'chest', r, patch(0.05, h * 0.8, 0.02), 'walnut', 0, h * 0.42, { out: 0.014 });
    sew(f, 'chest', r, patch(0.26, 0.04, 0.02), 'walnut', 0, h * 0.5, { out: 0.022 });
    f.add('chest', raised([[-0.045, -0.04], [0.045, -0.04], [0.045, 0.04], [-0.045, 0.04]], 0.024, 0.012), 'orange', 0, h * 0.5, D + 0.075, { kind: 'sheen' });
    for (const s of ['L', 'R'] as const) {
      const sx = s === 'L' ? -1 : 1;
      const k = (y: number, g: number, sh = 1): Ring => ({ y, rx: g, rz: g * 0.98, x: sx * 0.035, sh, e: 0.85 });
      shell(f, `arm${s}`, [k(0.085, 0.03), k(0.075, 0.095), k(0.03, 0.15), k(0.005, 0.135, 0.66), k(-0.03, 0.155), k(-0.065, 0.13, 0.9), k(-0.06, 0.08, 0.45)], a, { cols: 8, turn: 0.5, o: { rz: -sx * (f.P.soft ? 0.5 : 0.3) } });
    }
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.08);
  },
  ...SET_OUTER,
};
