// THE OLD CLOTHES REMADE, BATCH 2 (30 Dec): the leaf jerkin, poncho, bell skirt, glowcap helm, dusk wings, geode pauldrons, ruff, bouquet, feast
// half-mask and steel sabatons. Same ids, slots, colours and rank effects as before; parts from kit.ts. wardrobe.ts registers them.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { WING_LOW, WING_WRIST, type BlockyBuilder } from '../blocky/builder.ts';
import type { Look } from '../look3d.ts';
import { button, feather, place, raised, ringAt, ringPoint, shell, type Ring } from '../blocky/clothKit.ts';
import { bodyRings, boots, floorY, shinLen, SIDES, sideOf, skinLegs } from '../blocky/garments.ts';
import { headBack, headBand, maskHalf, onHead, pin } from '../blocky/headWrap.ts';
import { faceLines, HEAD_BOTTOM } from '../blocky/proportions.ts';
import { glintGeo } from '../blocky/rarityFx.ts';
import {
  bowKnot, bracers, BRASS, buckle, cordGeo, crystal, folds, HIDE, joined, lathe, leaf, M, mix, moved, painted, PI, type Point, type Rgb, rgb, rich,
  ringOut, rivets, rnd, rope, rose, sleeves, steps, strap, surface, TAU, tint, tintRings, web, WHEAT,
} from './kit.ts';

type F = BlockyBuilder;
type Bone = Parameters<F['add']>[0];
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const GOLD = '#e0ab45';
const spark = (f: F, bone: Bone, seed: number, x: number, y: number, z: number, size = 0.05): void => f.add(bone, glintGeo(size, seed), 'white', x, y, z, { kind: 'spark' });
/** A piece that carries its own colours, laid at a point facing along n. */
const lay = (f: F, bone: Bone, g: THREE.BufferGeometry, p: THREE.Vector3, n: THREE.Vector3, rz = 0): void => tint(f, '#ffffff', () => place(f, bone, g, 'white', p, n, { rz }));
const tube = (f: F, bone: Bone, pts: readonly Point[], r: (t: number) => number, seg: number, sides: number, hex: string, kind?: typeof M | 'sheen', wide = 1): void =>
  f.add(bone, cordGeo(pts, r, { seg: steps(f, seg, 2), sides: steps(f, sides, 3), size: 0.16, wide }), 'white', 0, 0, 0, { hex, kind });

// ---------- tops ----------
type Run = readonly (readonly [number, Rgb])[];
const run = (...c: string[]): Run => c.map((q, i) => [i / (c.length - 1), rgb(q as `#${string}`)] as const);
const GREENS = [run('#163f27', '#2c7034', '#5f9f3e'), run('#1f4f2b', '#3f8439', '#86b548'), run('#12352a', '#235c3b', '#3f8a48')];
const AUTUMN = run('#6e3b1f', '#b8662c', '#e6b04a');
export const tops: Record<string, (f: F, L: Look) => void> = {
  // the forest rogue: real leaves, no two rows alike, a few already turned, sewn one over the other on moss green wool; bark round the wrists, a
  // cord of vine for a belt with two acorns
  leaf_jerkin: (f, L) => {
    const h = f.P.torsoH;
    const D = f.P.torsoD / 2;
    const full = rich(f);
    const r = tintRings(f, WHEAT, () => sleeves(f, 'cream', { tex: 'linen', skin: L.skin[1], end: 0.84, puff: 0.03, gather: true }));
    bracers(f, r, '#5d4330', -f.P.upper - f.P.fore * 0.5, -f.P.upper - f.P.fore * 0.84, false);
    const b = bodyRings(f, { grow: 0.004, low: -0.08, flare: 0 });
    f.as('wool', () => tint(f, '#2b5a38', () => shell(f, 'chest', b, 'pine', { cols: 14, turn: 0.5, keep: full })));
    const one = (seed: number, len: number, w: number, both = false, curl = 0.35 + 0.5 * rnd(seed, 5)): THREE.BufferGeometry => {
      const old = seed % 11 === 4;
      return leaf(len * (0.92 + 0.2 * rnd(seed, 3)), w, { curl, rows: full ? 3 : 2, run: old ? AUTUMN : GREENS[seed % 3]!, rib: rgb(old ? '#e8bd62' : '#93bd58'), jag: full ? 0.1 : 0, both });
    };
    f.as('vein', () => {
      const n = full ? 9 : 6;
      [0.3, 0.62, 0.95].forEach((k, j) => {
        for (let i = 0; i < n; i++) {
          const th = ((i + (j % 2) * 0.5) / n) * TAU;
          const q = ringAt(b, h * k);
          lay(f, 'chest', one(i + j * 5, 0.21, 0.19), ringPoint({ ...q, y: h * k, rx: q.rx + 0.012 + j * 0.004, rz: q.rz + 0.012 + j * 0.004 }, th), ringOut(q, th, 0.16), (rnd(i, j) - 0.5) * 0.3);
        }
      });
      // the skirt of long ones, seen from both sides
      const m = full ? 9 : 7;
      for (const row of full ? [0, 1] : [0]) for (let i = 0; i < m; i++) {
        const th = ((i + row * 0.5) / m) * TAU;
        const q: Ring = { y: 0.03, rx: f.P.torsoW / 2 + 0.004 + row * 0.012, rz: D + 0.004 + row * 0.012 };
        lay(f, 'skirt', one(i * 3 + row + 1, row ? 0.19 : 0.25, 0.17, true), ringPoint(q, th), ringOut(q, th, 0.3), (rnd(i, 8) - 0.5) * 0.35);
      }
      // the shoulders: a fan that lifts with the arm
      if (!L.outer && !['short_cape', 'pearlscale_mantle', 'vigil_cloak', 'hearthkeeper_mantle'].includes(L.back ?? '')) for (const s of SIDES) {
        const sx = sideOf(s);
        (full ? [-0.95, 0.95, -0.42, 0.42, 0] : [-0.6, 0.6, 0]).forEach((k, i) => lay(f, `arm${s}`, one(i + (sx > 0 ? 2 : 6), k ? 0.24 : 0.26, full ? 0.16 : 0.19, true, -1.25), V(-sx * 0.045, 0.086 + i * 0.004, -k * 0.045), V(sx * 0.3, 0.95, 0).normalize(), sx * (PI / 2 + k)));
      }
    });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.09);
    // vine and acorns
    const W = f.P.torsoW / 2 + 0.03;
    const vine = (turn: number, r0: number, hex: string): void => rope(f, 'chest', Array.from({ length: 12 }, (_, i) => { const p = ringPoint({ y: 0.035, rx: W, rz: D + 0.03 }, (i / 12) * TAU); return [p.x, p.y + 0.016 * Math.sin(i * 1.57 + turn), p.z] as const; }), r0, hex, true, steps(f, 18, 8));
    vine(0, 0.015, '#6b4a2e');
    if (full) vine(PI, 0.011, '#7fae45');
    f.belted = true;
    for (const [x, y] of [[-0.035, -0.045], [0.03, -0.07]] as const) {
      const z = D + 0.075;
      tube(f, 'chest', [[x * 0.3, 0.03, D + 0.045], [x, y + 0.04, z]], () => 0.007, 3, 3, '#6b4a2e');
      f.ball('chest', 0.026, 'gold', x, y - 0.012, z, 1, 1.35, 1, full ? 2 : 1, { kind: 'sheen', hex: '#d99a3c' });
      f.as('wool', () => f.ball('chest', 0.03, 'walnut', x, y + 0.016, z, 1, 0.62, 1, full ? 2 : 1, { hex: '#5d4027' }));
    }
  },
  // the wanderer: one thick woven blanket worn cornerwise (dye), a zigzag woven between two pale stripes, a knotted fringe, a horn toggle on a cord
  poncho: (f, L) => {
    const T = L.topColor;
    const { torsoH: h, torsoW, torsoD } = f.P;
    const full = rich(f);
    sleeves(f, T[2], { tex: 'knit', hem: 'hem', skin: L.skin[1], end: 0.84, puff: 0.0 });
    f.as('wool', () => shell(f, 'chest', bodyRings(f, { grow: 0.002 }), T[2], { cols: 10, turn: 0.5 }));
    const cols = full ? 32 : 16;
    // a diamond in plan: corners front, back and over the arms; its edges sag in
    const at = (k: number, zig = 0) => (th: number): { k: number; dy: number; sh: number } => {
      const [s, c] = [Math.abs(Math.sin(th)), Math.abs(Math.cos(th))];
      const q = (1 - 0.06 * Math.sin(2 * th) ** 2) / (s + c) ** 0.45;
      const tooth = zig * (Math.round((th / TAU) * cols) % 2 ? 1 : -1);
      return { k: 1 + (q - 1) * k ** 1.3, dy: (0.3 * s * s + 0.07 * Math.sin(2 * th) ** 2) * k ** 1.2 + 0.06 * s * s * Math.sin(k * PI) + tooth, sh: 1 - 0.1 * k * (0.5 + 0.5 * Math.cos(th * 8)) };
    };
    const R = (k: number, zig = 0, sh = 1): Ring => ({ y: h + 0.02 - (h + 0.17) * k, rx: (full ? 0.23 : 0.25) + (torsoW / 2 + 0.01) * Math.sin(Math.min(1, k) * 1.5) ** 0.44, rz: 0.165 + (torsoD / 2 + 0.02) * Math.sin(Math.min(1, k) * 1.5) ** 0.7, e: 1, sh, at: at(k, zig) });
    const cream = '#ecd9b0';
    const ks = full ? [0.02, 0.2, 0.44, 0.52, 0.625, 0.73, 0.81, 0.93, 1] : [0.02, 0.44, 0.54, 0.7, 0.8, 1];
    const zig = full ? 4 : -1;
    const rings = ks.map((k, i) => R(k, i === zig ? 0.028 : 0));
    const paint = full ? [T[1], T[1], 'cream', T[2], T[0], 'cream', T[1], T[1]] : [T[1], 'cream', T[2], 'cream', T[1]];
    f.as('wool', () => {
      const from = f.pieces.length;
      shell(f, 'chest', rings, (_i, j) => paint[j] as PaletteName, { cols, keep: true, tex: (j) => (full && j === 7 ? 'hem' : null) });
      // the inside
      shell(f, 'chest', [{ ...R(1, 0, 0.42) }, { ...R(0.45, 0, 0.3), y: h * 0.45 }], T[3], { cols: cols / 2, keep: true });
      for (const p of f.pieces.slice(from)) if (p.color === 'cream') p.hex = cream;
    });
    // the fringe: tufts of the warp
    const tuft = (th: number): { k: number; dy: number; sh: number } => { const a = at(1)(th); const i = Math.round((th / TAU) * cols * 1.5); return { ...a, k: a.k * 1.01, dy: a.dy - (i % 2 ? 0.055 : 0.004), sh: i % 2 ? 1 : 0.7 }; };
    if (full) f.as('rope', () => tint(f, cream, () => shell(f, 'chest', [{ ...R(0.99), rx: R(1).rx + 0.004, rz: R(1).rz + 0.004 }, { ...R(1), at: tuft }, { ...R(0.99, 0, 0.5), rx: R(1).rx - 0.012, rz: R(1).rz - 0.012 }], 'cream', { cols: cols * 1.5, keep: true })));
    // a rolled neck and the toggle
    f.as('knit', () => shell(f, 'chest', [{ y: h + 0.045, rx: 0.185, rz: 0.15, e: 0.8, sh: 0.6 }, { y: h + 0.05, rx: 0.215, rz: 0.175, e: 0.8 }, { y: h + 0.012, rx: 0.25, rz: 0.2, e: 0.8 }, { y: h - 0.02, rx: 0.23, rz: 0.18, e: 0.8, sh: 0.6 }], T[0], { cols: 16, keep: full }));
    const z = 0.215;
    if (full) for (const x of [-1, 1]) rope(f, 'chest', [[x * 0.07, h - 0.02, z - 0.012], [x * 0.03, h - 0.045, z + 0.022], [0, h - 0.05, z + 0.03]], 0.009, '#5d4027', false, 4);
    f.as('glaze', () => tube(f, 'chest', [[-0.05, h - 0.036, z + 0.028], [0, h - 0.05, z + 0.044], [0.05, h - 0.064, z + 0.036]], (t) => 0.01 + 0.012 * Math.sin(t * PI), 6, 6, '#efe3c6'));
  },
};

// ---------- bottoms ----------
export const bottoms: Record<string, (f: F, L: Look) => void> = {
  // the dancer at the village feast: three gathered tiers (dye) that swing, a scalloped lace edge under each, a silk sash tied in a big bow
  bell_skirt: (f, L) => {
    const B = L.legsColor;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const full = rich(f);
    skinLegs(f, L.skin[1], L.skin[1], -0.035);
    const y0 = 0.05;
    const H = y0 - floorY(f) - 0.05;
    const swing = (k: number): number => 0.205 * k ** 0.8;
    const R = (k: number, g: number, sh = 1, a?: Ring['at']): Ring => ({ y: y0 - H * k, rx: W + swing(k) + g, rz: D + swing(k) * 0.86 + g, sh, at: a });
    const tiers = [[0, 0.42, 7], [0.36, 0.73, 9], [0.67, 0.985, 11]] as const;
    tiers.forEach(([a, b, waves], i) => {
      const cols = full ? waves * 4 : waves + 3;
      const soft = folds(waves, full ? 0.032 : 0, i);
      const lace = (th: number): { k: number; sh: number; dy: number } => ({ ...soft(th), sh: 1, dy: full && Math.round((th / TAU) * cols) % 2 ? -0.008 : 0.004 });
      const hem = b - 0.035 / H;
      const rings = [R(a, i ? -0.012 : -0.022, 0.6), R(hem, 0.014, 1, soft), R(b, 0.026, 1, lace), R(b - 0.02, -0.012, 0.4, soft)];
      f.as('twill', () => shell(f, 'skirt', full ? rings : rings.slice(0, 3), (_i, j) => (j === 1 ? 'cream' : B[1]), { cols, keep: true, tex: (j) => (j === 1 ? 'brocade' : null) }));
    });
    // the inside of the bell
    shell(f, 'skirt', [{ ...R(0.96, -0.03, 0.4) }, { ...R(0.3, -0.05, 0.25) }], B[2], { cols: 12 });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.19);
    const S = (y: number, g: number, sh = 1): Ring => ({ y, rx: W + g, rz: D + g, sh });
    f.as('silk', () => shell(f, 'hips', [S(0.07, -0.004, 0.7), S(0.066, 0.026), S(0.02, 0.046, 0.88), S(-0.03, 0.056)], B[2], { cols: 16, turn: 0.5, keep: full }));
    bowKnot(f, 'hips', B[0], V(0.1, 0.028, D + 0.056), full ? 0.12 : 0.1, { tail: 1.5 });
  },
};

// ---------- hats ----------
const mushroom = (f: F, bone: Bone, x: number, y: number, z: number, size: number, leanX: number, leanZ: number): void => {
  const full = rich(f);
  const n = steps(f, 10, 5);
  const up = V(leanX, 1, leanZ).normalize();
  const top = V(x, y, z).addScaledVector(up, size * 1.15);
  tube(f, bone, [[x, y, z], [x + up.x * size * 0.4, y + size * 0.55, z + up.z * size * 0.5], [top.x, top.y, top.z]], (t) => size * (0.26 - 0.1 * t), 3, 5, '#e9e2cf');
  const r: [number, number, number] = [leanZ, 0, -leanX];
  // the cap: teal at its crown, paler to a glowing rim; the gills shine under it
  const cap = lathe([[size * 0.86, -size * 0.16], [size * 0.98, -size * 0.02], [size * 0.86, size * 0.3], [size * 0.5, size * 0.58], [0, size * 0.68]], n);
  const c = cap.getAttribute('color');
  const p = cap.getAttribute('position');
  for (let i = 0; i < c.count; i++) c.setXYZ(i, ...(mix(rgb('#a5f4ee'), rgb('#1f8fa8'), Math.min(1, Math.max(0, (p.getY(i) / size) * 1.7))) as [number, number, number]));
  f.as('silk', () => painted(f, bone, cap, top.x, top.y, top.z, { rx: r[0], rz: r[2] }));
  f.add(bone, lathe([[0, -size * 0.04], [size * 0.86, -size * 0.16]], n), 'cyan', top.x, top.y - 0.001, top.z, { rx: r[0], rz: r[2], kind: 'glow' });
  if (full && size > 0.08) for (const [a, k] of [[0.4, 0.3], [2.5, 0.34], [4.4, 0.28], [1.4, 0.56]] as const) {
    const q = V(Math.sin(a) * size * (k > 0.5 ? 0.5 : 0.84), size * k, Math.cos(a) * size * (k > 0.5 ? 0.5 : 0.84));
    f.ball(bone, size * 0.13, 'cyan', top.x + q.x, top.y + q.y, top.z + q.z, 1, 0.7, 1, 1, { kind: 'glow', hex: '#d8fffb' });
  }
};
export const hats: Record<string, (f: F, a: PaletteName, b: PaletteName, c?: PaletteName) => void> = {
  // the deep miner's iron hat: hammered, bound with copper, so long underground that moss and glowing caps grow on it
  glowcap_helm: (f) => {
    const { headW, headH, headD } = f.P;
    const [hw, hd, t] = [headW / 2, headD / 2, HEAD_BOTTOM + headH];
    const seat = t - 0.105 * (headH / 0.5);
    const full = rich(f);
    const cols = steps(f, 20, 10) & ~1;
    const R = (y: number, g: number, sh = 1, e = 0.7): Ring => ({ y, rx: hw + g, rz: hd + g, z: -0.01, e, sh });
    const dome = [R(t + 0.175, -hw + 0.005), R(t + 0.165, -0.15, 1, 0.85), R(t + 0.105, -0.045, 1, 0.75), R(seat + 0.03, 0.03)];
    f.as('metal', () => tint(f, '#6d7788', () => {
      shell(f, 'head', dome, ['slate', M], { cols, keep: full });
      shell(f, 'head', [R(seat + 0.04, 0.028, 0.7), R(seat + 0.02, 0.135), R(seat + 0.006, 0.15), R(seat + 0.002, 0.14, 0.6), R(seat + 0.024, 0.0, 0.4)], ['slate', M], { cols, keep: full });
    }));
    // copper: a band and two straps crossing over the crown, riveted
    const copper = '#cb7a45';
    f.as('metal', () => tint(f, copper, () => {
      shell(f, 'head', [R(seat + 0.074, 0.018, 0.6), R(seat + 0.074, 0.036), R(seat + 0.034, 0.044), R(seat + 0.034, 0.02, 0.4)], ['orange', 'sheen'], { cols, keep: full });
      if (full) for (const m of [0, PI / 2, PI, -PI / 2]) shell(f, 'head', dome.map((q, i) => ({ ...q, y: q.y + 0.006, rx: q.rx + (i ? 0.01 : 0), rz: q.rz + (i ? 0.01 : 0) })), ['orange', M], { cols: 1, keep: true, arc: (j) => { const w = [0.6, 0.16, 0.1, 0.075][j]!; return [m - w, m + w]; } });
    }));
    if (full) rivets(f, 'head', R(seat + 0.054, 0.044), Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * TAU), 0.015, '#f0c08c');
    // moss, and what grows in it
    const moss = (x: number, y: number, z: number, s: number, flat: number): void => f.as('fur', () => f.ball('head', s, 'forest', x, y, z, 1.25, flat, 1, full ? 2 : 1, { hex: '#5f8f3c' }));
    moss(hw * 0.42, t + 0.09, hd * 0.62, 0.13, 0.55);
    if (full) { moss(-hw * 0.5, t + 0.1, -hd * 0.4, 0.12, 0.5); moss(hw * 0.75, t + 0.05, hd * 0.2, 0.09, 0.6); }
    mushroom(f, 'head', hw * 0.42, t + 0.13, hd * 0.55, 0.105, 0.25, 0.3);
    mushroom(f, 'head', hw * 0.78, t + 0.08, hd * 0.42, 0.07, 0.75, 0.35);
    if (full) {
      mushroom(f, 'head', hw * 0.1, t + 0.12, hd * 0.8, 0.055, -0.3, 0.75);
      mushroom(f, 'head', -hw * 0.5, t + 0.13, -hd * 0.4, 0.085, -0.45, -0.3);
    }
  },
};

/** A leather strap over the shoulder and round to the side: from angle `from` at the neck to `to` at the waist, front (dir 1) or back. */
const harness = (f: F, dir: 1 | -1, from: number, to: number, grow: number, hex: string): void => {
  const b = bodyRings(f, { grow, low: 0, flare: 0 });
  const pts = Array.from({ length: 7 }, (_, i) => {
    const y = f.P.torsoH * (0.99 - 0.66 * (i / 6) ** 0.8);
    const th = from + ((to - from) * i) / 6;
    const p = ringPoint({ ...ringAt(b, y), y }, dir > 0 ? th : PI - th);
    return [p.x, p.y, p.z] as const;
  });
  f.as('leather', () => f.add('chest', cordGeo(pts, 0.012, { seg: steps(f, 9, 5), sides: 4, wide: 2.3, size: 0.2 }), 'walnut', 0, 0, 0, { hex }));
};

// ---------- back ----------
export const backs: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // the night flyer: a bat's wings, four long fingers with skin blown between them, plum at the bone, magenta where the light comes through, ragged
  // dark hems, a bone hook on each wrist
  dusk_wings: (f) => {
    const P = f.P;
    const full = rich(f);
    const rootY = P.torsoH * 0.76;
    const rootZ = -Math.max(P.headD / 2 + 0.03, (P.torsoD * P.taper) / 2 + 0.1);
    const backZ = -(P.torsoD * P.taper) / 2;
    const skin: Run = [[0, rgb('#4a2660')], [0.35, rgb('#7d3a92')], [0.7, rgb('#c4508f')], [0.9, rgb('#6c2f77')], [1, rgb('#2c1838')]];
    const ink = '#33263f';
    for (const s of SIDES) {
      const sx = sideOf(s);
      const at = (o: readonly [number, number]) => (p: readonly [number, number], z = 0): Point => [(p[0] - o[0]) * sx, p[1] - o[1], z];
      const panel = (bone: Bone, o: readonly [number, number], root: readonly [number, number], tips: readonly (readonly [number, number])[], z: number, sag: number): void => {
        const q = at(o);
        f.as('leather', () => painted(f, bone, web(q(root, z), tips.map((p) => q(p, z)), { per: full ? 4 : 2, rows: full ? [0.02, 0.4, 0.8, 1] : [0.02, 0.7, 1], sag, blow: 0.07, run: skin, mirror: sx < 0 })));
      };
      const bone = (b: Bone, o: readonly [number, number], pts: readonly (readonly [number, number])[], r0: number, r1: number, z = 0): void => f.as('leather', () => tube(f, b, pts.map((p) => at(o)(p, z)), (t) => r0 + (r1 - r0) * t, r0 > 0.03 ? 6 : 4, r0 > 0.03 ? 5 : 3, ink));
      const [w1, w2, w3] = [`wing${s}`, `wing${s}2`, `wing${s}3`] as const as readonly Bone[];
      const O = [0, 0] as const;
      const wr = WING_WRIST;
      panel(w1!, O, [0, 0.05], [[0.4, 0.19], [0.56, -0.12], [0.34, -0.36], [0.04, -0.26]], -0.012, 0.12);
      bone(w1!, O, [[-0.02, 0.0], [0.14, 0.14], [0.38, 0.17]], 0.05, 0.034);
      if (full) bone(w1!, O, [[0.02, 0.03], [0.34, -0.36]], 0.022, 0.006);
      const tips = [[0.76, 0.62], [1.06, 0.36], [1.0, -0.08], [0.68, -0.32]] as const;
      panel(w2!, wr, wr, tips, 0.012, 0.2);
      for (const [i, p] of tips.entries()) if (full || i < 3) bone(w2!, wr, [wr, [(wr[0] + p[0]) / 2 + 0.01, (wr[1] + p[1]) / 2 + 0.05 - i * 0.012], [p[0] * 1.015, p[1] * 1.015]], 0.03 - i * 0.003, 0.006, 0.012);
      panel(w3!, WING_LOW, [0.04, -0.04], [[0.42, -0.2], [0.42, -0.5], [0.2, -0.56], [0.02, -0.42]], -0.075, 0.18);
      if (full) for (const p of [[0.42, -0.5], [0.2, -0.56]] as const) bone(w3!, WING_LOW, [[0.04, -0.04], p], 0.02, 0.005, -0.075);
      // the hook
      f.as('glaze', () => tube(f, w2!, [[0, 0.0, 0.01], [sx * -0.01, 0.075, 0.015], [sx * 0.045, 0.14, 0.02]], (t) => 0.03 * (1 - 0.92 * t), 4, 5, '#e3d6bd'));
    }
    // a furry back that carries them
    f.as('fur', () => {
      f.add('chest', lathe([[0, -0.2], [0.06, -0.16], [0.1, -0.02], [0.11, 0.06], [0.07, 0.13], [0, 0.15]], steps(f, 9, 5), () => 1, (th, j) => 1 + (j === 3 ? 0.12 : 0.05) * Math.cos(th * 5)), 'ink', 0, rootY, rootZ + 0.03, { hex: '#4a3756' });
      f.ball('chest', 0.08, 'ink', 0, rootY, (backZ + rootZ) / 2, 1.1, 1.1, (backZ - rootZ + 0.1) / 0.16, 1, { hex: '#3a2a46' });
    });
    for (const s of [-1, 1]) harness(f, 1, 0.62 * s, (PI / 2) * s, 0.022, '#3a2a46');
    spark(f, 'wingL2', 61, -0.42, 0.5, 0.05);
    spark(f, 'wingR2', 62, 0.66, -0.2, 0.05);
    spark(f, 'wingR2', 63, 0.4, 0.5, 0.05, 0.04);
  },
};

// ---------- outer ----------
export const outers: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // the crystal guardian: a geode on each shoulder, broken open: rough rock, bands of pale agate, a nest of orchid crystals; a harness holds them
  geode_pauldrons: (f) => {
    const h = f.P.torsoH;
    const plain = !f.P.detail || f.lean < 0.6;
    const full = rich(f);
    const [rock, pale, lilac, deep] = [rgb('#66707f'), rgb('#eadff0'), rgb('#c58bd0'), rgb('#6b2f86')];
    const [foot, tip] = [rgb('#7a2f94'), rgb('#f3b8ee')];
    for (const s of SIDES) {
      const sx = sideOf(s);
      const bone = `arm${s}` as const;
      const n = plain ? 5 : full ? 14 : 9;
      const prof = plain ? ([[0.03, -0.12], [0.2, 0.0], [0.13, 0.05]] as const) : ([[0, -0.15], [0.105, -0.125], [0.165, -0.05], [0.178, 0.02], [0.17, 0.046], [0.15, 0.05], [0.127, 0.04], [0, 0.0]] as const);
      const paint = plain ? [rock, rock, lilac] : [mix(rock, [0, 0, 0], 0.5), mix(rock, [0, 0, 0], 0.25), rock, mix(rock, [1, 1, 1], 0.15), pale, lilac, deep, deep];
      const g = lathe(prof, n, () => 1, (th, j) => 1 + (plain ? 0 : (j < 4 ? 0.09 : 0.05) * (rnd(Math.round((th / TAU) * n) + j * (j < 3 ? 17 : 0), sx + 4) - 0.5) * 2));
      const c = g.getAttribute('color');
      const rows = prof.length;
      const [p, l] = [g.getAttribute('position'), g.getAttribute('flat')];
      const lens = [0];
      for (let j = 1; j < rows; j++) lens.push(lens[j - 1]! + Math.hypot(prof[j]![0] - prof[j - 1]![0], prof[j]![1] - prof[j - 1]![1]));
      for (let i = 0; i < p.count; i++) { const j = lens.findIndex((q) => Math.abs(q / 0.16 - l.getY(i)) < 1e-4); c.setXYZ(i, ...(paint[Math.max(0, j)] as [number, number, number])); }
      const tilt = -sx * 0.85;
      const at = V(sx * 0.1, 0.035, 0);
      f.as('metal', () => painted(f, bone, g, at.x, at.y, at.z, { rz: tilt }));
      const nest = plain ? ([[0, 0, 0.055, 0.24, 0, 0.05], [0.07, 0.05, 0.04, 0.15, 0.5, 0.3]] as const) : ([[0, 0, 0.052, 0.27, 0.0, 0.0], [0.075, 0.03, 0.038, 0.19, 0.1, -0.42], [-0.06, 0.06, 0.036, 0.17, 0.4, 0.3], [0.02, -0.085, 0.04, 0.2, -0.45, -0.1], [0.04, 0.095, 0.028, 0.13, 0.6, -0.2], [-0.075, -0.04, 0.028, 0.12, -0.3, 0.45], [0.11, -0.05, 0.026, 0.11, -0.3, -0.65]] as const);
      const all = nest.slice(0, plain ? 2 : full ? 7 : 4).map(([x, z, r, len, rx, rz], i) => moved(crystal(r, len, plain ? 4 : i < 4 ? 6 : 5, foot, i % 3 === 1 ? rgb('#c9f0f5') : tip), x * sx, 0.005, z, [rx, i * 1.3, rz * sx]));
      f.as('glaze', () => painted(f, bone, joined(all), at.x, at.y, at.z, { rz: tilt }));
      spark(f, bone, s === 'L' ? 81 : 82, sx * 0.27, 0.27, 0.08);
      if (!plain) strap(f, bone, [{ y: 0.1, rx: f.P.armW / 2 + 0.012, rz: f.P.armW / 2 + 0.018 }, { y: -0.2, rx: f.P.armW / 2 + 0.012, rz: f.P.armW / 2 + 0.018 }], -0.09, 0.045, 0.01, HIDE);
    }
    const z = f.P.torsoD / 2;
    if (plain) { f.box('chest', 0.06, h * 1.25, 0.02, 'walnut', 0, h * 0.5, z + 0.012, { s: 0, rz: 0.72, rx: -0.1 }); return; }
    // the harness: two straps crossing front and back, a brass ring where they meet
    for (const dir of [1, -1] as const) for (const sx of [-1, 1]) harness(f, dir, 0.55 * sx, (-PI / 2) * sx, sx > 0 ? 0.026 : 0.02, HIDE);
    place(f, 'chest', button(0.052, 0.022, steps(f, 12, 6)), 'gold', V(0, h * 0.766, z + 0.022), V(0, 0.05, 1), { kind: M });
    place(f, 'chest', raised([[0, -0.03], [0.026, 0], [0, 0.03], [-0.026, 0]], 0.022, 0.01, 0.7), 'orchid', V(0, h * 0.766, z + 0.042), V(0, 0.05, 1));
  },
  // the pompous courtier: a cartwheel of starched linen, two rows of set pleats standing against each other, gold thread along the lace, a plum
  // velvet band with a bow and a drop
  ruff: (f, _a, b) => {
    const h = f.P.torsoH;
    const full = rich(f);
    const rx = f.P.headW / 2 + 0.115;
    const rz = f.P.headD / 2 + 0.09;
    const y = h - 0.035;
    const pleats = 17;
    const cols = full ? pleats * 4 : 24;
    const wave = (d: number) => (th: number): { dy: number; sh: number } => { const c = 1.3 * Math.cos(th * pleats + PI / 4); return full ? { dy: d * c, sh: 0.8 + 0.2 * Math.sign(d) * c } : { dy: Math.round((th / TAU) * cols) % 2 ? d : -d, sh: 1 }; };
    const R = (dy: number, k: number, w: number, sh = 1): Ring => ({ y: y + dy, rx: 0.2 + (rx - 0.2) * k, rz: 0.155 + (rz - 0.155) * k, e: 0.85, sh, at: w ? wave(w) : undefined });
    const disc = (up: 1 | -1): void => {
      const w = 0.03 * up;
      const rings = [R(up > 0 ? 0.05 : -0.045, 0, 0, 0.6), R(0.028 * up, 0.62, w * 0.75, 0.97), R(0.024 * up, 1, w, 1)];
      const o = up > 0 ? rings : rings.map((q) => ({ ...q })).reverse();
      f.as('linen', () => shell(f, 'chest', o, 'white', { cols, keep: true, tex: (j) => (j === (up > 0 ? 1 : 0) ? 'brocade' : null) }));
    };
    disc(1);
    disc(-1);
    // the edge: a ribbon that runs with the pleats and closes the two rows
    f.as('linen', () => tint(f, '#f7f1e2', () => shell(f, 'chest', [{ ...R(0.024, 1, 0.03) }, { ...R(-0.024, 1, -0.03, 0.85) }], 'white', { cols, keep: true })));
    if (full) f.as('rope', () => shell(f, 'chest', [{ ...R(0.027, 0.985, 0.03) }, { ...R(0.016, 1.01, 0.03) }], 'gold', { cols, keep: true })); // the gold thread
    f.as('silk', () => shell(f, 'chest', [{ y: y - 0.03, rx: 0.235, rz: 0.18, e: 0.7, sh: 0.7 }, { y: y - 0.042, rx: 0.255, rz: 0.195, e: 0.7 }, { y: y - 0.088, rx: 0.26, rz: 0.2, e: 0.7, sh: 0.9 }], [b, 'sheen'], { cols: 14, turn: 0.5, keep: full }));
    const z = f.P.torsoD / 2 + 0.045;
    bowKnot(f, 'chest', [b, 'sheen'], V(0, y - 0.08, z), full ? 0.1 : 0.085, { tail: 1.1 });
    f.ball('chest', 0.03, b, 0, y - 0.165, z + 0.02, 1, 1.4, 0.8, full ? 2 : 1, { kind: 'sheen', hex: '#a05ab0' });
    f.ball('chest', 0.017, 'gold', 0, y - 0.12, z + 0.022, 1, 1, 1, 1, { kind: M });
  },
};

// ---------- hand ----------
export const hands: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // picked this morning: three garden roses, daisies, sprigs of lavender and their leaves in a twist of paper, a silk ribbon round it
  bouquet: (f, _a) => {
    const [x, y, z] = [-0.01, 0.02, 0.05];
    const full = rich(f);
    const n = full ? 14 : 6;
    f.as('linen', () => {
      f.add('handL', lathe([[0.03, -0.15], [0.034, -0.04], [0.06, 0.05], [0.12, 0.15], [0.145, 0.175]], n, (j) => [0.7, 0.85, 1, 1, 1][j]!, (th, j) => 1 + (j > 2 ? 0.08 : 0.04) * Math.cos(th * (full ? 7 : 3))), 'cream', x, y, z, { hex: '#f3ead4' });
      f.add('handL', lathe([[0.143, 0.175], [0.09, 0.12], [0, 0.1]], full ? 12 : 6, (j) => [0.8, 0.45, 0.35][j]!), 'pine', x, y, z, { hex: '#5b7a4a' });
    });
    if (full) for (const [dx, dz] of [[-0.012, 0.01], [0.014, -0.004], [0.0, -0.014]] as const) tube(f, 'handL', [[x + dx, y - 0.13, z + dz], [x + dx * 2.2, y - 0.2, z + dz * 2.2]], () => 0.009, 2, 4, '#4f8a44');
    f.as('silk', () => shell(f, 'handL', [{ y: 0.012, rx: 0.046, rz: 0.046, e: 1, sh: 0.6 }, { y: 0.012, rx: 0.056, rz: 0.056, e: 1 }, { y: -0.03, rx: 0.05, rz: 0.05, e: 1 }, { y: -0.03, rx: 0.036, rz: 0.036, e: 1, sh: 0.5 }], ['gold', 'sheen'], { cols: 10, at: [x, y, z] }));
    if (full) bowKnot(f, 'handL', ['gold', 'sheen'], V(x + 0.02, y - 0.012, z + 0.055), 0.07, { tail: 1.3 });
    // leaves first, round the edge
    f.as('vein', () => { for (let i = 0; i < (full ? 5 : 3); i++) { const th = (i / (full ? 5 : 3)) * TAU + 0.5; lay(f, 'handL', leaf(0.17, 0.085, { curl: -0.5, rows: full ? 3 : 2, run: GREENS[i % 3]!, rib: rgb('#c9e27f'), both: true }), V(x + Math.sin(th) * 0.075, y + 0.13, z + Math.cos(th) * 0.075), V(Math.sin(th), 0.45, Math.cos(th)).normalize(), PI); } });
    const flower = (g: THREE.BufferGeometry, dx: number, dy: number, dz: number, tex: 'silk' | 'linen' = 'silk'): void => f.as(tex, () => painted(f, 'handL', g, x + dx, y + dy, z + dz, { rx: dz * 6, rz: -dx * 6 }));
    const [pink, red, peach] = [[rgb('#f7a8bd'), rgb('#c43a68')], [rgb('#d8456a'), rgb('#7d1c3c')], [rgb('#fbd3a8'), rgb('#e0835a')]] as const;
    flower(rose(0.075, pink[0], pink[1], full), -0.055, 0.235, 0.05);
    flower(rose(0.07, red[0], red[1], full), 0.065, 0.245, 0.035);
    if (full) flower(rose(0.066, peach[0], peach[1], full), 0.0, 0.27, -0.06);
    const daisy = (dx: number, dy: number, dz: number): void => {
      const k = full ? 16 : 8;
      const g = lathe([[0.012, 0], [0.052, 0.016]], k, () => 1, (th, j) => (j && Math.round((th / TAU) * k) % 2 ? 0.62 : 1));
      f.add('handL', g, 'white', x + dx, y + dy, z + dz, { rx: dz * 6, rz: -dx * 6, hex: '#fdfaf0' });
      f.ball('handL', 0.02, 'butter', x + dx * 1.02, y + dy + 0.008, z + dz * 1.02, 1, 0.7, 1, 1, { hex: '#f2c33f' });
    };
    daisy(0.01, 0.235, 0.115);
    if (full) { daisy(-0.115, 0.225, -0.03); daisy(0.12, 0.215, -0.045); daisy(0.0, 0.33, 0.005); }
    for (const [dx, dz, l] of full ? ([[-0.1, 0.075, 0.2], [0.115, 0.075, 0.18], [-0.02, -0.1, 0.24]] as const) : []) {
      const top: Point = [x + dx * 1.5, y + 0.14 + l, z + dz * 1.5];
      tube(f, 'handL', [[x + dx * 0.7, y + 0.13, z + dz * 0.7], top], () => 0.005, 2, 3, '#6a9a52');
      f.as('fur', () => tube(f, 'handL', [[x + dx * 1.18, y + 0.14 + l * 0.5, z + dz * 1.18], [top[0], top[1] + 0.012, top[2]]], (t) => (0.008 + 0.013 * Math.sin(0.3 + t * 2.7)) * (1 + 0.25 * Math.sin(t * 15)), 6, 4, '#8a6cc4'));
    }
  },
};

// ---------- face ----------
export const faces: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // the masked ball: plum velvet cut to two swept points, gold cord along every edge, pearls on the brow, three ostrich plumes and a stone at the
  // temple, tied behind with a silk bow
  half_mask: (f, a, b) => {
    const P = f.P;
    const full = rich(f);
    const { eyeX: ex, eyeY: ey } = faceLines(P);
    const hole = [0.064, 0.068] as const;
    const out = [[0.0, ey + 0.082], [0.07, ey + 0.095], [ex, ey + 0.125], [0.25, ey + 0.135], [0.34, ey + 0.165], [0.47, ey + 0.235], [0.4, ey + 0.05], [0.33, ey - 0.055], [0.25, ey - 0.1], [ex, ey - 0.108], [0.07, ey - 0.085], [0.03, ey - 0.03], [0.0, ey - 0.02]] as const;
    const lift = (s: number, y: number, k: number): number => 0.018 + 0.016 * Math.sin(Math.min(1, k) * PI) + 0.018 * Math.exp(-((s / 0.035) ** 2)) + 0.03 * Math.max(0, (s - 0.33) / 0.14) + (y > ey + 0.05 ? 0.006 : 0);
    const [dark, mid] = [rgb('#4a1f55'), rgb('#8a3f94')];
    for (const sx of [1, -1] as const) {
      if (!full) {
        f.as('brocade', () => maskHalf(f, a, sx, [ex, ey], hole, out.filter((_, i) => i % 2 === 0 || i === 5), { g: 0.02 }));
        headBand(f, b, [0, 0.18, 0.33, 0.47].map((s) => s * sx), (s) => ey + 0.1 + 0.15 * (Math.abs(s) / 0.47) ** 2, (s) => ey + 0.076 + 0.15 * (Math.abs(s) / 0.47) ** 2, { g: 0.032, kind: 'metal' });
        continue;
      }
      const rim = out.flatMap((p, i) => { const q = out[(i + 1) % out.length]!; return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const]; });
      const rows = [0, 0.2, 0.55, 0.85, 1];
      const pt = rim.map(([s, y]) => { const th = Math.atan2(y - ey, s - ex); const [s0, y0] = [ex + Math.cos(th) * hole[0], ey + Math.sin(th) * hole[1]]; return rows.map((k) => [s0 + (s - s0) * k, y0 + (y - y0) * k, k] as const); });
      f.as('brocade', () => painted(f, 'head', surface(pt.map((c) => c.map(([s, y, k]) => onHead(P, sx * s, y, lift(s, y, k)).p)), (i, j) => mix(dark, mid, Math.sin(pt[i % pt.length]![j]![2] * PI) ** 0.7), (i, j) => { const q = pt[i % pt.length]![j]!; return [(q[0] * sx) / 0.2, q[1] / 0.2]; }, { closed: true, flip: sx < 0 })));
      // gold cord round the edge and round the eye
      const cord = (pts: readonly (readonly [number, number])[], k: number, r: number, closed: boolean, seg: number): void => f.as('rope', () => f.add('head', cordGeo(pts.map(([s, y]) => { const p = onHead(P, sx * s, y, lift(s, y, k) + 0.003).p; return [p.x, p.y, p.z] as const; }), r, { closed, seg: steps(f, seg, 8), sides: 3 }), 'gold', 0, 0, 0, { hex: GOLD, kind: M }));
      cord(out.slice(0, 6), 1, 0.0105, false, 11);
      cord([...out.slice(5), out[12]!], 1, 0.0105, false, 11);
      cord(Array.from({ length: 12 }, (_, i) => [ex + Math.cos((i / 12) * TAU) * hole[0], ey + Math.sin((i / 12) * TAU) * hole[1]] as const), 0, 0.009, true, 12);
      for (const [s, y] of [[0.07, 0.068], [0.13, 0.092], [0.195, 0.1], [0.26, 0.108]] as const) pin(f, button(0.0125, 0.014, 6), 'cream', sx * s, ey + y, { out: lift(s, ey + y, 0.85) });
    }
    // the ribbon and its bow
    const back = headBack(P);
    for (const sx of [1, -1]) f.as('silk', () => headBand(f, 'plum', Array.from({ length: full ? 8 : 7 }, (_, i, n = full ? 7 : 6) => (0.36 + ((back + 0.015 - 0.36) * i) / n) * sx), () => ey + 0.14, () => ey + 0.095, { g: full ? 0.01 : 0.018, rim: false }));
    if (full) bowKnot(f, 'head', 'plum', V(0, ey + 0.115, -P.headD / 2 - 0.022), 0.11, { back: true, tail: 1.9, hex: '#7a3585' });
    else f.ball('head', 0.035, 'plum', 0, ey + 0.117, -P.headD / 2 - 0.012, 1.3, 1, 0.6, 1);
    // the plumes
    const { p } = onHead(P, -0.4, ey + 0.17, 0.03);
    f.as('fur', () => {
      for (const [c0, c1, rz, len, w, curl] of [['#6b2a78', '#c77fd0', 1.02, 0.42, 0.17, 0.9], ['#8f1f5a', '#f07aa8', 0.62, 0.52, 0.19, 0.8], ['#6b2a78', '#e3b3ea', 0.22, 0.44, 0.16, 1.0]] as const) {
        const g = leaf(len, w, { curl, rows: full ? 9 : 3, prof: [0.15, 0.7, 0.95, 1, 0.9, 0.55, 0.12], jag: full ? 0.13 : 0, run: run(c0, c1, c1), rib: mix(rgb(c1), [1, 1, 1], 0.35), both: true, cup: 0.3 });
        painted(f, 'head', g, p.x, p.y, p.z, { rx: PI, ry: 0, rz: 0.1 - rz });
      }
    });
    place(f, 'head', button(0.045, 0.02, full ? 10 : 6), 'gold', p.clone().add(V(-0.008, 0, 0.012)), V(-0.75, 0.1, 0.65).normalize(), { kind: M });
    place(f, 'head', raised([[0, -0.032], [0.026, 0], [0, 0.032], [-0.026, 0]], 0.026, 0.012, 0.75), 'cyan', p.clone().add(V(-0.02, 0, 0.022)), V(-0.75, 0.1, 0.65).normalize());
    spark(f, 'head', 30, p.x - 0.2, p.y + 0.36, p.z);
    spark(f, 'head', 31, 0.43, ey + 0.26, 0.2, 0.045);
  },
};

// ---------- shoes ----------
export const shoes: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // the knight's foot: a leather boot under four plates that slide over each other to a beaked toe, brass rivets and edges, a winged plate at the
  // ankle, a buckled strap behind
  steel_sabatons: (f, _a, b) => {
    const k = f.P.legW / 2;
    const full = rich(f);
    const from = f.pieces.length;
    f.as('leather', () => boots(f, 'walnut', { shaft: 0.13, wide: 0.0, toe: 0.01, soleH: 0.024, rim: 0.012, round: true, sole: 'outline' }));
    for (const p of f.pieces.slice(from)) p.hex = p.color === 'outline' ? '#2c2622' : '#4d3a30';
    const steel = '#a9b3c2';
    for (const s of SIDES) {
      const sx = sideOf(s);
      const bone = `shin${s}` as const;
      const y = -shinLen(f);
      const x = sx * 0.012;
      f.as('metal', () => tint(f, steel, () => {
        // the beak
        tube(f, bone, [[x, y + 0.068, k - 0.03], [x, y + 0.064, k + 0.05], [x, y + 0.055, k + 0.11], [x, y + 0.038, k + 0.175]], (t) => 0.001 + 0.063 * (1 - t ** 2.2) ** 0.7, 7, 8, steel, M, 1.8);
        // the plates over the instep, each over the next
        const n = full ? 3 : 1;
        for (let i = n - 1; i >= 0; i--) {
          const q = i / Math.max(1, n - 1);
          const [yt, z0] = [y + 0.17 - 0.07 * q, 0.004 + 0.062 * q];
          const R = (yy: number, rx: number, rz: number, zz: number, sh = 1): Ring => ({ y: yy, rx, rz, x, z: zz, e: 0.8, sh });
          shell(f, bone, [R(yt, k + 0.004, k * 0.86, z0, 0.8), R(yt - 0.014, k + 0.022, k + 0.012, z0), R(yt - 0.075 + 0.015 * q, k + 0.03, k + 0.034, z0 + 0.004), R(yt - 0.075 + 0.015 * q, k + 0.012, k + 0.016, z0, 0.35)], ['silver', M], { cols: steps(f, 9, 5), keep: full, arc: () => [-1.45, 1.45] });
          if (full) rivets(f, bone, R(yt - 0.05, k + 0.029, k + 0.028, z0), [-1.3, 1.3], 0.013, BRASS);
        }
        // the cuff round the ankle, brass along its top
        const C = (yy: number, g: number, sh = 1): Ring => ({ y: yy, rx: k + g, rz: k + g + 0.004, x: sx * Math.max(0, g - 0.012), sh, e: 0.75 });
        shell(f, bone, [C(y + 0.195, 0.004, 0.6), C(y + 0.2, 0.034), C(y + 0.165, 0.018), C(y + 0.13, 0.024, 0.9)], ['silver', M], { cols: 10, turn: 0.5, keep: full });
        tint(f, BRASS, () => shell(f, bone, [C(y + 0.207, 0.024, 0.8), C(y + 0.207, 0.042), C(y + 0.19, 0.037), C(y + 0.19, 0.02, 0.5)], [b, 'sheen'], { cols: 10, turn: 0.5, keep: full }));
        // the wing: three plates fanned out of a boss
        for (const [len, w, rz] of full ? ([[0.2, 0.075, 0.55], [0.18, 0.07, 1.0], [0.14, 0.062, 1.42]] as const) : ([[0.2, 0.09, 0.8]] as const)) f.add(bone, feather(len, w, 0.026, sx * -0.35, [0.5, 0.95, 1, 0.7, 0]), 'silver', x + sx * (k + 0.012), y + 0.105, -0.015, { rz: -sx * rz, ry: sx * 0.35, kind: M });
      }));
      place(f, bone, button(0.03, 0.02, full ? 9 : 6), b, V(x + sx * (k + 0.03), y + 0.115, 0.0), V(sx, 0, 0.12).normalize(), { kind: 'sheen' });
      if (full) buckle(f, bone, V(x, y + 0.09, -k - 0.016), V(0, 0, -1), 0.05, 0.05, 0.012, BRASS);
    }
  },
};
