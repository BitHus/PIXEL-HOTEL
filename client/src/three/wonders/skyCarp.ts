// THE SKY CARP (wonder of the heights; design sheet 'Ontwerpblad Wonder 2'): a flying tavern under a balloon sewn as a fat carp, moored to
// the balancing rock. Cloth scales, seams, a rope net, sail fins that wave; below it a clinker boat with a cabin, a stove, cargo, washing
// and lanterns. Local space here: x = along the ship (bow +), y up from the ground, z = its side towards the arrival (wonder3d.ts turns it).
import * as THREE from 'three';
import { CARP_STAKES } from '@pixel-hotel/shared';
import { blend, Parts, type Rgb, rnd, tint, type V3 } from './wonderKit.ts';

const K = Math.SQRT1_2;
/** The ship's middle on the ground, from the landmark's origin; the ship lies along (1, 0, -1). */
export const CARP_AT: V3 = [4, 0, 4.5];
/** The mooring post on the rock, in ship space; the ship swings round it. */
export const CARP_POST: V3 = [0.35, 8, -2.62];
/** A landmark-space point in ship space. */
export const toShip = (x: number, y: number, z: number): V3 => {
  const a = x - CARP_AT[0];
  const b = z - CARP_AT[2];
  return [(a - b) * K, y, (a + b) * K];
};

const CREAM = tint('cream', 'white', 0.35);
const CREAM2 = tint('cream');
const KOI = tint('orange', 'clay', 0.15);
const KOI2 = tint('orange', 'red', 0.3);
const BELLY = tint('cream', 'butter', 0.25);
const FIN = tint('rust', 'orange', 0.35);
const FIN2 = tint('orange', 'gold', 0.5);
const ROPE = tint('sand', 'cream', 0.3);
const STITCH = tint('walnut', 'rust', 0.3);
const PLANK = [tint('oak'), tint('oak', 'walnut', 0.3), tint('oak', 'tan', 0.5), tint('tan', 'oak', 0.3)] as const;
const DARKW = tint('walnut');
const DECK = tint('tan', 'sand', 0.45);
const BRASS = tint('gold', 'butter', 0.2);
const IRON = tint('dusk', 'slate', 0.4);
const TILE = [tint('crimson', 'red', 0.35), tint('crimson'), tint('rust', 'red', 0.4)] as const;
const WALL = tint('cream', 'white', 0.3);
const LIT = tint('butter', 'gold', 0.35);
const TRIM = tint('forest', 'sky', 0.4);

const CY = 10.4;
/** The balloon's half height at u 0 (tail) .. 1 (nose). */
const girth = (u: number): number => 2.42 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.045 + u * 0.915)), 0.66);
const X0 = -5.4;
const LEN = 11;

export function buildSkyCarp(d: Parts): void {
  const pick = (a: readonly Rgb[], ...k: [number, number?, number?]): Rgb => a[Math.floor(rnd(...k) * a.length)]!;
  // ---------- the balloon ----------
  const N = d.n(44, 40);
  const st = Parts.stations(N, (u) => ({ p: [X0 + u * LEN, CY + 0.35 * Math.sin(u * Math.PI) - 0.1, 0], r: girth(u) }), () => [0, 1, 0]);
  const wide = (a: number): number => 1 - 0.1 * Math.abs(Math.sin(a)) - 0.05 * Math.max(0, -Math.cos(a));
  /** The koi's coat: orange blots on cream, white belly. */
  const coat = (u: number, a: number, k: number): Rgb => {
    const c = Math.cos(a);
    if (c < -0.55) return BELLY;
    const s = Math.sin(a);
    const f = Math.sin(u * 13 + s * 1.7) + 0.8 * Math.sin(u * 7.3 - s * 2.6 + 1.2) + 0.55 * c;
    if (u > 0.9) return KOI;
    return f > 0.75 ? (rnd(k, 3) < 0.5 ? KOI : KOI2) : rnd(k, 5) < 0.3 ? CREAM2 : CREAM;
  };
  d.tube(st, d.n(24, 20), (i, a) => blend(coat(i / N, a, i), STITCH, 0.06), (_i, a) => wide(a));
  const skinAt = (u: number, a: number, out = 0): { p: THREE.Vector3; n: THREE.Vector3 } => {
    const R = girth(u) * wide(a);
    const n = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
    const slope = (girth(Math.min(1, u + 0.01)) - girth(Math.max(0, u - 0.01))) / (0.02 * LEN);
    const o = new THREE.Vector3(-slope, n.y, n.z).normalize();
    return { p: new THREE.Vector3(X0 + u * LEN, CY + 0.35 * Math.sin(u * Math.PI) - 0.1, 0).addScaledVector(n, R).addScaledVector(o, out), n: o };
  };
  if (d.hi) {
    // sewn cloth scales, tips to the tail
    for (let row = 0; row < 25; row++) {
      const u = 0.83 - row * 0.032;
      const n = Math.max(8, Math.round((girth(u) * 6.283) / 0.72));
      for (let i = 0; i < n; i++) {
        const a = ((i + (row & 1) * 0.5) / n) * Math.PI * 2;
        const { p, n: out } = skinAt(u, a, 0.0);
        const back = new THREE.Vector3(-1, 0, 0).addScaledVector(out, out.x).normalize();
        const w = ((girth(u) * 6.283) / n) * 1.06;
        const c = coat(u - 0.02, a, row * 31 + i);
        d.frame(p, new THREE.Vector3().crossVectors(out, back), out, back, () => d.scale(w, 0.66, 0.1, c, blend(c, tint('white'), 0.3)));
      }
    }
  }
  // rope net: rings and long lines, a stitched seam behind the head
  for (const u of d.hi ? [0.16, 0.33, 0.5, 0.67] : [0.25, 0.6]) {
    const n = d.n(20, 10);
    for (let i = 0; i < n; i++) {
      const q = (k: number): V3 => skinAt(u, (k / n) * Math.PI * 2, 0.13).p.toArray() as unknown as V3;
      d.stick(q(i), q(i + 1), 0.045, 0.045, d.n(5, 3), ROPE);
    }
  }
  const seam = d.n(30, 14);
  for (let i = 0; i < seam; i++) {
    const a = (i / seam) * Math.PI * 2;
    const b = ((i + 1) / seam) * Math.PI * 2;
    d.stick(skinAt(0.86, a, 0.03).p.toArray() as unknown as V3, skinAt(0.86, b, 0.03).p.toArray() as unknown as V3, 0.075, 0.075, d.n(6, 3), FIN);
    if (d.hi) d.stick(skinAt(0.835, a, 0.08).p.toArray() as unknown as V3, skinAt(0.885, a, 0.05).p.toArray() as unknown as V3, 0.035, 0.035, 4, STITCH);
  }
  // the face: button eyes, sewn lips, barbels
  for (const s of [-1, 1]) {
    const { p, n } = skinAt(0.915, s * 1.12, -0.04);
    const side = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
    d.frame(p, side, new THREE.Vector3().crossVectors(n, side), n, () => {
      const lay = (r: number, z: number, h: number, c: Rgb): void => d.at([0, 0, z], [Math.PI / 2, 0, 0], () => d.lathe([[0, 0], [r, 0], [r, h * 0.6], [r * 0.86, h], [0, h]], d.n(18, 10), c));
      lay(0.62, 0, 0.14, tint('white'));
      lay(0.4, 0.13, 0.12, tint('ink', 'night', 0.5));
      d.ball(0.11, [0.13, 0.15, 0.27], tint('white'), { seg: 7 });
      if (d.hi) for (let i = 0; i < 12; i++) d.stick([Math.cos(i * 0.5236) * 0.55, Math.sin(i * 0.5236) * 0.55, 0.12], [Math.cos(i * 0.5236) * 0.72, Math.sin(i * 0.5236) * 0.72, 0.0], 0.03, 0.03, 4, STITCH);
    });
    for (const [y, l] of [[-0.3, 1.5], [-0.65, 1.0]] as const)
      d.moves({ sway: (x, yy) => Math.max(0, CY + y - yy) * 0.35 }, () => d.limb([[X0 + LEN - 0.35, CY + y + 0.1, s * 0.5], [X0 + LEN + 0.35, CY + y - 0.1, s * 0.9], [X0 + LEN + 0.3, CY + y - l * 0.7, s * 1.05], [X0 + LEN + 0.65, CY + y - l, s * 1.1]], 0.08, 0.03, d.n(7, 4), d.n(10, 5), () => FIN2));
  }
  d.at([X0 + LEN - 0.02, CY - 0.12, 0], [0, Math.PI / 2, 0], () => {
    d.at([0, 0, 0], [0, 0, 0], () => d.ring(0.42, 0.16, FIN2, { seg: d.n(18, 10) }));
    d.ball([0.36, 0.36, 0.1], [0, 0, 0.0], tint('crimson', 'outline', 0.4));
  });
  // fins of sailcloth on battens
  const cloth = (l: number) => (x: number, y: number): Rgb => blend(FIN2, FIN, Math.min(1, Math.hypot(x, y) / l));
  const wave = (from: number, k: number) => ({ sway: (x: number): number => Math.max(0, from - x) * k });
  d.moves(wave(-5, 0.42), () => {
    d.at([X0 + 0.25, CY, 0], [0, Math.PI, 0], () => {
      d.fin([[0.12, 1.5], [0.38, 2.1], [0.66, 2.9], [0.92, 3.1]], cloth(3), DARKW, 0.3, 0.09);
      d.fin([[-0.92, 2.9], [-0.66, 2.8], [-0.38, 2.0], [-0.12, 1.5]], cloth(3), DARKW, 0.3, 0.09);
    });
    d.ball([0.5, 0.42, 0.42], [X0 + 0.15, CY - 0.05, 0], BRASS, { metal: 1 });
  });
  d.moves({ sway: (_x, y) => Math.max(0, y - 13) * 0.14 }, () => d.at([1.5, CY + 2.2, 0], [0, Math.PI, 0], () => d.fin([[1.75, 1.4], [1.45, 2.3], [1.1, 2.75], [0.78, 3.0], [0.5, 3.3], [0.28, 3.7]], cloth(3), DARKW, 0.2, 0.09)));
  d.at([-2.6, CY - 2.0, 0], [0, Math.PI, 0], () => d.fin([[-0.9, 1.0], [-0.5, 1.4], [-0.15, 1.6]], cloth(1.6), DARKW, 0.15, 0.08));
  for (const s of [-1, 1])
    d.moves({ sway: (_x, _y, z) => (Math.abs(z) > 0 ? 0.2 : 0) }, () => d.at([2.0, CY - 1.0, s * 1.95], [s * -1.15 + (s < 0 ? 0 : 0), Math.PI, 0], () => d.at([0, 0, 0], [0, 0, 0], () => d.fin(s > 0 ? [[-1.2, 1.5], [-0.85, 1.9], [-0.5, 1.95], [-0.18, 1.7]] : [[-1.2, 1.5], [-0.85, 1.9], [-0.5, 1.95], [-0.18, 1.7]], cloth(1.9), DARKW, 0.16, 0.08))));

  // ---------- the boat: lapped planks on a curved keel ----------
  const HX = 3.9;
  const half = (x: number, k: number): number => {
    const u = Math.abs(x) / HX;
    const end = x < 0 ? Math.pow(Math.max(0, 1 - Math.pow(u, 4) * 0.55), 0.5) : Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), 0.6);
    return 1.32 * end * Math.pow(Math.min(1, 0.16 + k * 0.95), 0.55);
  };
  const rail = (x: number): number => 5.75 + 0.5 * Math.pow(Math.abs(x) / HX, 2.2);
  const keel = (x: number): number => 3.72 + 0.75 * Math.pow(Math.abs(x) / HX, 3);
  const X = (i: number, n: number): number => -HX + (2 * HX * i) / n;
  const nx = d.n(22, 12);
  const rows = d.n(7, 4);
  for (const s of [-1, 1])
    for (let j = 0; j < rows; j++) {
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= nx; i++) {
        const x = X(i, nx);
        const y = (k: number): number => keel(x) + (rail(x) - keel(x)) * k;
        const lo = j / rows;
        const hi = (j + 1) / rows;
        const zl = half(x, lo) + 0.06;
        const zh = half(x, hi);
        // outside lower edge, outside upper edge, inside upper, inside lower: a closed plank
        for (const [yy, z] of [[y(lo) - 0.04, zl], [y(hi), zh + 0.01], [y(hi), zh - 0.09], [y(lo), zl - 0.16]] as const) pos.push(x, yy, s * Math.max(0.02, z));
        if (i > 0)
          for (let e = 0; e < 4; e++) {
            const a = (i - 1) * 4 + e;
            const b = (i - 1) * 4 + ((e + 1) % 4);
            if (s > 0) idx.push(a, a + 4, b, b, a + 4, b + 4);
            else idx.push(a, b, a + 4, b, b + 4, a + 4);
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const flat = g.toNonIndexed();
      flat.computeVertexNormals();
      g.dispose();
      const c = j === rows - 1 ? TRIM : j === rows - 2 ? WALL : pick(PLANK, j, 81);
      d.add(flat, c);
    }
  // gunwale, keel, stem with a curl, stern
  for (const s of [-1, 1]) for (let i = 0; i < nx; i++) d.stick([X(i, nx), rail(X(i, nx)) + 0.02, s * half(X(i, nx), 1)], [X(i + 1, nx), rail(X(i + 1, nx)) + 0.02, s * half(X(i + 1, nx), 1)], 0.09, 0.09, d.n(6, 4), DARKW);
  d.limb(Array.from({ length: 9 }, (_, i): V3 => [X(i, 8), keel(X(i, 8)) - 0.06, 0]), 0.13, 0.13, d.n(7, 4), d.n(18, 8), () => DARKW);
  d.limb([[HX - 0.15, keel(HX), 0], [HX + 0.12, 5.4, 0], [HX + 0.3, 6.5, 0], [HX + 0.05, 7.1, 0], [HX - 0.32, 6.95, 0], [HX - 0.25, 6.65, 0]], 0.17, 0.08, d.n(9, 5), d.n(18, 8), () => DARKW);
  d.ball(0.17, [HX - 0.2, 6.75, 0], BRASS, { metal: 1 });
  d.box(0.2, 1.9, half(-HX, 0.8) * 2, [-HX + 0.02, 5.25, 0], pick(PLANK, 5, 5), { bevel: 0.05 });
  for (const s of [-1, 1]) d.box(0.08, 0.42, 0.4, [-HX - 0.09, 5.55, s * 0.42], LIT, { glow: 1 });
  d.box(0.12, 0.62, 0.1, [-HX - 0.1, 5.55, 0], BRASS, { metal: 1 });
  // the deck, planked
  const dk = d.n(15, 1);
  for (let i = 0; i < dk; i++) {
    const w = 2.3 / dk;
    const z = -1.15 + (i + 0.5) * w;
    let r = HX - 0.2;
    while (r > 0 && half(r, 0.62) < Math.abs(z) + w / 2) r -= 0.1;
    d.box(r + HX - 0.15, 0.1, w * 0.95, [(r - HX + 0.15) / 2, 4.98, z], d.hi ? blend(DECK, PLANK[2], rnd(i, 82) * 0.6) : DECK);
  }
  // rail posts and the ropes to the net
  for (let i = 0; i <= 8; i++) {
    const x = -3.4 + i * 0.84;
    for (const s of [-1, 1]) {
      const z = s * half(x, 1);
      if (d.hi) d.ball(0.12, [x, rail(x) + 0.1, z], BRASS, { seg: 7, metal: 1 });
      const u = (x * 0.92 - X0) / LEN;
      const top = skinAt(u, s * 2.05, 0.08).p.toArray() as unknown as V3;
      d.stick([x, rail(x), z], top, 0.035, 0.035, d.n(5, 3), ROPE);
      if (d.hi && i < 8) d.stick([x + 0.42, rail(x + 0.42) + 1.0, z * 1.1], top, 0.022, 0.022, 4, ROPE);
    }
  }

  // ---------- on board ----------
  // the cabin: plaster on beams, a tiled saddle roof, lit windows, a crooked chimney that smokes
  d.at([-2.25, 5.02, 0], [0, 0, 0], () => {
    d.box(1.9, 1.35, 1.7, [0, 0.67, 0], WALL);
    for (const x of [-0.95, 0.95]) for (const z of [-0.85, 0.85]) d.box(0.17, 1.4, 0.17, [x, 0.7, z], DARKW, { bevel: 0.03 });
    for (const z of [-0.87, 0.87]) {
      d.box(2.0, 0.13, 0.12, [0, 1.33, z], DARKW);
      d.box(2.0, 0.13, 0.12, [0, 0.08, z], DARKW);
      for (const x of [-0.45, 0.45]) {
        d.box(0.42, 0.5, 0.06, [x, 0.8, z], LIT, { glow: 1 });
        d.box(0.05, 0.5, 0.09, [x, 0.8, z], DARKW);
        d.box(0.52, 0.08, 0.14, [x, 0.52, z], TRIM);
        d.box(0.52, 0.08, 0.14, [x, 1.08, z], TRIM);
      }
    }
    d.at([0, 1.33, 0], [0, Math.PI / 2, 0], () => d.slab([[-0.86, 0], [0.86, 0], [0, 0.78]], 1.86, WALL));
    d.box(0.08, 1.0, 0.55, [0.97, 0.52, 0], PLANK[1], { bevel: 0.02 });
    d.ball(0.05, [1.03, 0.5, 0.18], BRASS, { metal: 1, seg: 5 });
    const rowsT = d.n(6, 3);
    const nT = d.n(9, 4);
    for (const s of [-1, 1])
      for (let r = 0; r < rowsT; r++)
        for (let i = 0; i < nT; i++) {
          const k = (r + 0.35) / rowsT;
          const w = 2.35 / nT;
          d.box(w * 0.99, 0.09, (1.42 / rowsT) * 1.35, [-1.175 + (i + 0.5) * w, 1.3 + k * 0.9, s * (1.12 - k * 1.1)], pick(TILE, i, r, s), { rot: [s * 0.69 + s * 0.08, 0, 0], bevel: 0.03 });
        }
    d.box(2.4, 0.14, 0.2, [0, 2.24, 0], TILE[1], { bevel: 0.05 });
    d.at([-0.55, 1.75, 0.35], [0, 0, 0.07], () => {
      d.box(0.36, 0.95, 0.36, [0, 0.35, 0], tint('steel', 'tan', 0.4), { bevel: 0.05 });
      d.box(0.46, 0.13, 0.46, [0, 0.8, 0], tint('slate'), { bevel: 0.03 });
      for (let i = 0; i < d.n(5, 3); i++) d.moves({ flow: { at: [0, 0.9, 0], to: [-2.4, 0.75, 0.9], rate: 0.16, phase: i / d.n(5, 3) } }, () => d.ball([0.26, 0.22, 0.24], [0, 0.9, 0], tint('white', 'silver', 0.35), { seg: 7 }));
    });
    // the tavern sign: a mug on a bar
    d.stick([1.0, 1.2, 0.95], [1.0, 1.2, 1.75], 0.04, 0.04, 5, IRON);
    d.moves({ sway: 0.08 }, () => d.at([1.0, 0.82, 1.45], [0, Math.PI / 2, 0], () => {
      d.box(0.55, 0.5, 0.07, [0, 0, 0], PLANK[1], { bevel: 0.03 });
      d.box(0.2, 0.26, 0.1, [-0.03, -0.03, 0], BRASS);
      d.box(0.26, 0.09, 0.12, [-0.03, 0.12, 0], tint('white'));
      d.box(0.07, 0.16, 0.09, [0.12, -0.03, 0], BRASS);
      for (const x of [-0.2, 0.2]) d.stick([x, 0.24, 0], [x, 0.38, 0], 0.015, 0.015, 4, IRON);
    }));
  });
  // the stove under the balloon's mouth keeps it up
  d.at([0.1, 5.02, 0], [0, 0, 0], () => {
    d.lathe([[0, 0], [0.42, 0], [0.5, 0.35], [0.42, 0.8], [0.2, 1.0], [0.16, 1.1], [0, 1.1]], d.n(12, 7), IRON, { metal: 0.6 });
    d.stick([0, 1.0, 0], [0, 2.4, 0], 0.13, 0.13, d.n(8, 5), IRON);
    d.lathe([[0.13, 2.35], [0.34, 2.75], [0.3, 2.78], [0.0, 2.45]], d.n(10, 6), BRASS, { metal: 1 });
    d.ball([0.2, 0.3, 0.2], [0, 2.85, 0], tint('gold', 'butter', 0.4), { glow: 1, seg: 7 });
    d.box(0.3, 0.3, 0.1, [0, 0.42, 0.44], tint('orange', 'gold', 0.4), { glow: 1 });
  });
  // the wheel, cargo, flowers, washing
  d.at([-0.95, 5.0, 0.0], [0, Math.PI / 2, 0], () => {
    d.stick([0, 0, 0], [0, 0.75, 0], 0.09, 0.07, 6, DARKW);
    d.at([0, 0.85, 0.1], [0, 0, 0], () => {
      d.ring(0.33, 0.045, PLANK[0], { seg: d.n(16, 8) });
      for (let i = 0; i < 4; i++) d.stick([Math.cos(i * 0.785) * -0.48, Math.sin(i * 0.785) * -0.48, 0], [Math.cos(i * 0.785) * 0.48, Math.sin(i * 0.785) * 0.48, 0], 0.03, 0.03, 4, PLANK[2]);
    });
  });
  if (d.hi) {
    for (const [x, z, r] of [[1.2, -0.75, 0.32], [1.75, -0.62, 0.3], [2.35, -0.4, 0.28]] as const) d.at([x, 5.03, z], [0, x, 0], () => d.barrel(r, r * 2.1, PLANK[0], PLANK[1], BRASS));
    d.at([1.45, 5.7, -0.7], [0, 0.4, 0], () => d.barrel(0.27, 0.55, PLANK[2], PLANK[0], BRASS));
    for (const [x, z, s] of [[1.5, 0.72, 0.5], [2.05, 0.6, 0.42], [1.55, 0.7, 0.34]] as const) {
      const y = s === 0.34 ? 5.7 : 5.03;
      d.box(s, s, s, [x, y + s / 2, z], PLANK[3], { bevel: 0.03, rot: [0, s, 0] });
      for (const k of [0.16, 0.84]) d.box(s * 1.05, s * 0.14, s * 1.05, [x, y + s * k, z], DARKW, { rot: [0, s, 0] });
    }
    d.ball([0.17, 0.16, 0.17], [2.05, 5.58, 0.6], tint('orange'), { seg: 8 });
    d.ball([0.15, 0.14, 0.15], [2.62, 5.15, 0.2], tint('red', 'orange', 0.4), { seg: 8 });
    // flower boxes hung on the outside
    for (const s of [-1, 1])
      for (const x of [-1.55, 0.55, 2.0]) {
        const z = s * (half(x, 1) + 0.16);
        d.box(0.8, 0.2, 0.22, [x, rail(x) - 0.2, z], DARKW, { bevel: 0.03 });
        for (let i = 0; i < 6; i++) {
          d.ball([0.12, 0.1, 0.12], [x - 0.34 + i * 0.136, rail(x) - 0.06, z], i & 1 ? tint('green') : tint('green', 'lime', 0.4), { seg: 5 });
          d.ball(0.065, [x - 0.34 + i * 0.136, rail(x) + 0.05 + 0.04 * rnd(i, 91), z + s * 0.05], [tint('rose'), tint('white'), tint('butter'), tint('orchid')][i % 4]!, { seg: 5 });
        }
      }
    // washing between two of the lines, bunting from stem to roof
    const wash = [tint('sky', 'white', 0.3), tint('cream'), tint('rose'), tint('lime', 'butter', 0.4)];
    d.rope([0.65, 6.95, 0.85], [3.2, 6.9, 0.5], 0.12, 0.02, ROPE);
    wash.forEach((c, i) => d.moves({ sway: (_x, y) => Math.max(0, 6.9 - y) * 0.16 }, () => d.at([1.05 + i * 0.56, 6.78, 0.79 - i * 0.075], [0, 0.13, 0], () => d.slab(i % 2 ? [[-0.2, 0], [0.2, 0], [0.17, -0.55], [-0.17, -0.55]] : [[-0.13, 0], [0.13, 0], [0.3, -0.16], [0.2, -0.26], [0.14, -0.2], [0.14, -0.55], [-0.14, -0.55], [-0.14, -0.2], [-0.2, -0.26], [-0.3, -0.16]], 0.035, c))));
    const flags = [tint('red'), tint('butter'), tint('sky'), tint('lime'), tint('white'), tint('orchid')];
    const A: V3 = [HX + 0.1, 7.05, 0];
    const B: V3 = [-1.15, 7.3, 0];
    d.rope(A, B, 0.28, 0.02, ROPE, 10);
    for (let i = 1; i < 14; i++) {
      const k = i / 14;
      d.moves({ sway: 0.07 }, () => d.at([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k - 0.28 * 4 * k * (1 - k), 0], [0, 0, 0], () => d.slab([[-0.13, 0], [0.13, 0], [0, -0.32]], 0.03, flags[i % 6]!)));
    }
  }
  for (const [x, s] of d.hi ? ([[-3.5, 1], [-3.5, -1], [0.9, 1], [0.9, -1], [3.3, 1], [3.3, -1]] as const) : ([[-3.5, 1], [3.3, 1], [0.9, -1]] as const)) {
    const z = s * (half(x, 1) + 0.34);
    d.stick([x, rail(x) + 0.1, z - s * 0.4], [x, rail(x) + 0.3, z], 0.035, 0.035, 5, IRON);
    d.at([x, rail(x) + 0.3, z], [0, 0, 0], () => d.lantern(0.85, IRON, LIT));
  }

  // ---------- screws, rudder, anchor, ladder, moorings ----------
  for (const s of [-1, 1]) {
    d.stick([-3.0, 4.75, s * 0.9], [-3.0, 4.75, s * 2.0], 0.09, 0.08, 6, DARKW);
    d.at([-3.15, 4.75, s * 2.0], [0, 0, Math.PI / 2], () => d.lathe([[0, -0.42], [0.17, -0.34], [0.22, 0], [0.14, 0.42], [0, 0.46]], d.n(10, 6), BRASS, { metal: 1 }));
    d.at([-3.62, 4.75, s * 2.0], [0, Math.PI / 2, 0], () =>
      d.moves({ spin: { at: [0, 0, 0], axis: [0, 0, 1], rate: s * 1.7 } }, () => {
        for (let i = 0; i < 4; i++) d.at([0, 0, 0], [0, 0, (i * Math.PI) / 2], () => d.at([0, 0, 0], [0, 0.5, 0], () => d.slab([[-0.06, 0.1], [0.06, 0.1], [0.19, 0.55], [0.14, 0.86], [-0.05, 0.92], [-0.13, 0.55]], 0.05, (_x, y) => (y > 0.7 ? tint('red') : PLANK[2]))));
        d.ball([0.14, 0.14, 0.2], [0, 0, 0], BRASS, { metal: 1, seg: 8 });
      }));
  }
  d.at([-HX - 0.12, 4.6, 0], [0, 0, 0], () => d.slab([[0, 0.75], [0, -0.75], [-0.75, -0.95], [-0.95, -0.35], [-0.55, 0.45]], 0.12, (_x, y) => (y < -0.6 ? BRASS : PLANK[0])));
  d.rope([3.2, 5.3, -0.95], [3.35, 2.5, -1.15], 0, 0.035, ROPE);
  d.at([3.35, 2.4, -1.15], [0, 0.6, 0], () => {
    d.stick([0, 0, 0], [0, -0.95, 0], 0.06, 0.07, 6, IRON);
    d.stick([-0.28, -0.12, 0], [0.28, -0.12, 0], 0.045, 0.045, 5, IRON);
    d.at([0, -0.6, 0], [0, 0, Math.PI], () => d.ring(0.38, 0.06, IRON, { seg: d.n(10, 6), arc: Math.PI }));
    for (const s of [-1, 1]) d.stick([s * 0.38, -0.6, 0], [s * 0.4, -0.38, 0], 0.11, 0.01, 4, IRON);
  });
  // the rope ladder down to the grass: come aboard
  const lz = half(1.35, 1) + 0.12;
  for (const x of [1.15, 1.6]) d.moves({ sway: (_x, y) => Math.max(0, 5.4 - y) * 0.022 }, () => d.stick([x, 5.95, lz - 0.1], [x, 0.18, lz + 0.05], 0.035, 0.035, d.n(5, 3), ROPE));
  for (let i = 0; i < d.n(13, 7); i++) d.moves({ sway: (_x, y) => Math.max(0, 5.4 - y) * 0.022 }, () => d.box(0.62, 0.07, 0.12, [1.375, 0.3 + i * (5.2 / d.n(13, 7)), lz + 0.03], i & 1 ? PLANK[2] : PLANK[0], { bevel: 0.02 }));
  // moored to the ring on the rock and to two stakes in the ground
  const ring: V3 = [CARP_POST[0], CARP_POST[1] + 0.55, CARP_POST[2]];
  d.rope([2.6, rail(2.6), -half(2.6, 1)], ring, 0.22, 0.05, ROPE);
  d.rope([-1.4, rail(-1.4), -half(-1.4, 1)], ring, 0.22, 0.05, ROPE);
  CARP_STAKES.forEach(([x, z], i) => d.rope(i ? [-3.3, rail(-3.3), -half(-3.3, 1)] : [3.3, rail(3.3), -half(3.3, 1)], toShip(x, 0.72, z), 0.12, 0.05, ROPE));
}

/** What stays put while the ship swings: the iron post on the rock and the two stakes. */
export function buildCarpMoorings(d: Parts): void {
  d.at(CARP_POST, [0, 0, 0], () => {
    d.lathe([[0, -0.2], [0.26, -0.2], [0.26, 0.05], [0.14, 0.12], [0.12, 0.5], [0.24, 0.58], [0.24, 0.72], [0, 0.78]], d.n(12, 7), IRON, { metal: 0.6 });
    d.at([0, 0.5, 0], [Math.PI / 2, 0, 0], () => d.ring(0.17, 0.055, ROPE, { seg: 10 }));
  });
  for (const [x, z] of CARP_STAKES) {
    const [sx, , sz] = toShip(x, 0, z);
    d.stick([sx, -1.6, sz], [sx, 0.95, sz], 0.19, 0.16, d.n(9, 6), DARKW);
    d.ball([0.2, 0.09, 0.2], [sx, 0.95, sz], PLANK[2], { seg: 8 });
    for (let i = 0; i < 3; i++) d.at([sx, 0.6 + i * 0.09, sz], [Math.PI / 2, 0, 0], () => d.ring(0.2, 0.05, ROPE, { seg: d.n(10, 6) }));
  }
}
