// THE OLD CLOTHES REMADE, BATCH 1 (29 Dec, owner: all old clothes to the quality of doll B, each with a character of its own): the quilted
// doublet, the patch coat, the motley doublet, the jester cap, the lanternfish hood, the fur mantle, the tankard, the hollow mask and the gilded
// slippers (the moth wings are in blocky/wings.ts). Same ids, slots, colours and rank effects as before; parts from kit.ts. wardrobe.ts registers them.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from '../blocky/builder.ts';
import type { Look } from '../look3d.ts';
import { button, place, raised, ringAt, ringPoint, sew, shell, type Paint, type Ring } from '../blocky/clothKit.ts';
import { bodyRings, boots, shinLen, SIDES, sideOf } from '../blocky/garments.ts';
import { headBack, headBand, onHead, pin } from '../blocky/headWrap.ts';
import { faceLines, HEAD_BOTTOM } from '../blocky/proportions.ts';
import { glintGeo } from '../blocky/rarityFx.ts';
import { oval } from '../blocky/shapes.ts';
import {
  backCloth, bell, BRASS, cordGeo, dagged, dyed, fin, foldMend, folds, front, girdle, HIDE, HIDE_DARK, IRON, knot, lathe, M, mend, mix, openBody, painted, PI,
  type Point, type Rgb, rgb, rich, rivets, rnd, rolls, rope, ROPE, skirts, sleeves, steps, surface, TAU, tint,
} from './kit.ts';

type F = BlockyBuilder;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const GOLD = '#e0ab45';
const LACE = '#f4efe2';
const BONE = '#e9dfc6';
const spark = (f: F, bone: Parameters<F['add']>[0], seed: number, x: number, y: number, z: number, size = 0.05): void => f.add(bone, glintGeo(size, seed), 'white', x, y, z, { kind: 'spark' });
/** A tapered tube (horn, curled toe, stalk, handle) that carries its own colours, or one shade. */
const tube = (f: F, bone: Parameters<F['add']>[0], pts: readonly Point[], r: (t: number) => number, seg: number, sides: number, paint: string | readonly (readonly [number, Rgb])[], o: { wide?: number; kind?: typeof M; shade?: (t: number, a: number) => number } = {}): void => {
  const g = cordGeo(pts, r, { seg: steps(f, seg, 2), sides: steps(f, sides, 3), size: 0.16, wide: o.wide, shade: o.shade });
  if (typeof paint === 'string') f.add(bone, g, 'white', 0, 0, 0, { hex: paint, kind: o.kind });
  else painted(f, bone, dyed(g, paint), 0, 0, 0, { kind: o.kind });
};

/** Full panes of cloth over the shoulder, gathered in a band; `pane` = the colour of a pane. */
function puffs(f: F, over: boolean, full: number, low: number, panes: number, pane: (i: number, s: 'L' | 'R') => Paint, band: string, tex: 'twill' | 'silk' = 'twill'): void {
  const a = f.P.armW / 2;
  // under a cloak or a pelt they lie flat
  const grow = over ? 0.02 : full;
  const top = over ? 0.045 : 0;
  for (const s of SIDES) {
    const sx = sideOf(s);
    const bulge = (k: number) => (th: number): { k: number; sh: number } => { const c = Math.cos(th * panes); return { k: 1 + k * c, sh: 0.86 + 0.14 * c }; };
    const R = (y: number, g: number, sh = 1, k = 0.05): Ring => ({ y, rx: a + g, rz: a + g + 0.008, x: sx * g * 0.12, sh, e: 0.85, at: bulge(k) });
    const y1 = -f.P.upper * low;
    f.as(tex, () => shell(f, `arm${s}`, [...(rich(f) ? [{ ...R(0.1 - top, -0.05, 0.8, 0), x: -sx * 0.03 }, R(0.082 - top, grow * 0.35), R(0.03 - top, grow), R(y1 + 0.05, grow * 0.92)] : [{ ...R(0.095 - top, -0.03, 0.9, 0), x: -sx * 0.02 }, R(0.02, grow)]), R(y1, 0.012, 0.6, 0)], (i) => pane(Math.floor(i / 2), s), { cols: panes * 2, keep: rich(f) }));
    f.as('seam', () => tint(f, band, () => shell(f, `arm${s}`, rich(f) ? [R(y1 + 0.012, 0.012, 0.6, 0), R(y1 + 0.012, 0.03, 1, 0), R(y1 - 0.022, 0.028, 1, 0), R(y1 - 0.022, 0.005, 0.4, 0)] : [R(y1 + 0.02, 0.022, 1, 0), R(y1 - 0.022, 0.028, 1, 0)], 'gold', { cols: 10, turn: 0.5, tex: () => 'seam' })));
  }
}
/** A stand-up collar round the neck, open a little in front, with a frill of lace over its edge. */
function collar(f: F, c: Paint, tex: 'quilt' | 'twill' | 'wool', high = 0.045): void {
  const h = f.P.torsoH;
  const R = (y: number, rx: number, rz: number, sh = 1): Ring => ({ y, rx, rz, sh, e: 0.75 });
  f.as(tex, () => shell(f, 'chest', [R(h + high - 0.01, 0.17, 0.145, 0.5), R(h + high, 0.2, 0.172), R(h + high * 0.35, 0.215, 0.185), R(h - 0.035, 0.235, 0.18, 0.8)], c, { cols: 16, arc: () => [0.16, TAU - 0.16], keep: rich(f), tex: (j) => (j === 1 ? 'seam' : null) }));
}

// ---------- tops ----------
export const tops: Record<string, (f: F, L: Look) => void> = {
  // the court favourite: a short quilted doublet (dye), cream silk bursting out of its slashed shoulders, slanting gold braid, a scalloped skirt
  doublet: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    const a = f.P.armW / 2;
    const r = sleeves(f, T[1], { tex: 'quilt', hem: 'seam', skin: L.skin[1], end: 0.84, puff: 0.01 });
    if (rich(f)) for (const s of SIDES) {
      const c = r[s][5]!;
      f.as('linen', () => tint(f, LACE, () => shell(f, `arm${s}`, [{ ...c, y: c.y - 0.002, rx: a + 0.02, rz: a + 0.024 }, { ...c, y: c.y - 0.034, rx: a + 0.034, rz: a + 0.036, at: folds(7, 0.1) }, { ...c, y: c.y - 0.02, rx: a - 0.01, rz: a - 0.01, sh: 0.5 }], 'cream', { cols: 14, bone2: `fore${s}` })));
    }
    puffs(f, !!L.outer, 0.056, 0.62, 6, (i) => (i % 2 ? T[1] : 'cream'), GOLD, 'silk');
    const b = bodyRings(f, { grow: 0.014, low: -0.1, flare: 0 });
    f.as('quilt', () => shell(f, 'chest', b, T[1], { cols: 18, turn: 0.5, keep: rich(f) }));
    // braid: from the shoulders slanting in to the waist, and down the middle under the buttons
    const down: Ring[] = [b[1]!, b[2]!, b[3]!, { ...ringAt(b, 0.04), y: 0.04 }];
    const side = [0.19, 0.155, 0.1, 0.075];
    f.as('twill', () => tint(f, GOLD, () => {
      for (const d of rich(f) ? [-1, 0, 1] : [0]) shell(f, 'chest', down.map((q) => ({ ...q, rx: q.rx + 0.009, rz: q.rz + 0.009 })), 'gold', { cols: 1, keep: rich(f), arc: (j) => { const q = down[j]!; const x = d * side[j]!; const m = Math.sign(x) * (Math.abs(x) / q.rx) ** (1 / 0.62); const w = d ? 0.012 / q.rx * (1 + 0.9 * Math.abs(m)) : 0.075; return [m - w, m + w]; } });
    }));
    tint(f, '#f3c65a', () => { const n = rich(f) ? 6 : 3; for (let i = 0; i < n; i++) sew(f, 'chest', b, button(0.019, 0.017, rich(f) ? 8 : 5), 'gold', 0, h * (0.86 - (i * 0.81) / n), { kind: M, out: 0.012 }); });
    collar(f, T[1], 'quilt');
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    dagged(f, 'skirt', { top: { y: 0.03, rx: W, rz: D }, mid: { y: -0.03, rx: W + 0.05, rz: D + 0.045 }, low: { y: -0.085, rx: W + 0.075, rz: D + 0.068 } }, 10, 0.062, () => T[1], { round: true, tex: 'quilt', edge: 'seam', strip: 0.034 });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.07);
    girdle(f, 0.026, 0.04, 0.024, '#33231f', BRASS);
  },
  // the lovable scavenger: a big loose coat (dye) held together by whatever turned up: odd patches, three odd buttons, two odd cuffs, a rope for a
  // belt, a knitted scarf, a wooden spoon in the pocket
  patch_coat: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    const a = f.P.armW / 2;
    const D = f.P.torsoD / 2;
    const r = sleeves(f, T[1], { tex: 'wool', skin: L.skin[1], end: 0.66, puff: 0.03, wide: 0.014 });
    // one cuff turned up and sky blue, the other a rust sock
    for (const s of SIDES) {
      const y = r[s][r[s].length - 2]!.y;
      const q = (dy: number, g: number, sh = 1): Ring => ({ y: y + dy, rx: a + g, rz: a + g + 0.004, w: 1, sh });
      if (s === 'L') f.as('linen', () => tint(f, '#4e8fb4', () => shell(f, 'armL', [q(0.05, 0.03, 0.6), q(0.056, 0.058), q(-0.018, 0.064), q(-0.018, 0.02, 0.4)], 'sky', { cols: 12, bone2: 'foreL', turn: 0.5, tex: (j) => (j === 1 ? 'hem' : null) })));
      else f.as('knit', () => tint(f, '#a4532f', () => shell(f, 'armR', [q(0.02, 0.012, 0.6), q(0.012, 0.036), q(-0.05, 0.026), q(-0.054, -0.01, 0.4)], 'rust', { cols: 12, bone2: 'foreR', turn: 0.5 })));
    }
    front(f, 'cream', 'linen', 0.1, 0.8);
    const b = openBody(f, T[1], { tex: 'wool', grow: 0.024, low: -0.1, flare: 0.002, gaps: [0.62, 0.46, 0.22, 0.05, 0.05, 0.05], lining: HIDE_DARK });
    const k = skirts(f, T[1], { up: 0.13, out: 0.085, tex: 'wool', gap: 0.09, grow: 0.022, tear: 0.034, seed: 8, waves: 6, wave: 0.035, lining: 'walnut' });
    f.belted = true;
    const at = folds(6, 0.02);
    foldMend(f, 'skirt', k, '#a83a3c', -0.62, 0.36, -0.08, -0.2, at);
    if (rich(f)) foldMend(f, 'skirt', k, '#d3a034', 1.75, 0.26, -0.13, -0.25, at);
    foldMend(f, 'skirt', k, '#4e8fb4', PI - 0.35, 0.3, -0.07, -0.2, at);
    if (rich(f)) foldMend(f, 'skirt', k, '#5d6f86', -2.0, 0.24, -0.15, -0.25, at);
    mend(f, 'chest', b, '#5d6f86', 0.155, h * 0.6, 0.115, 0.13, -0.14);
    if (rich(f)) mend(f, 'chest', b, '#8d9c4a', -0.17, h * 0.3, 0.09, 0.09, 0.2);
    mend(f, 'chest', b, '#a83a3c', 0.08, h * 0.62, 0.16, 0.13, 0.12, -1);
    if (rich(f)) mend(f, 'chest', b, '#d3a034', -0.13, h * 0.3, 0.1, 0.11, -0.16, -1);
    // elbows and one shoulder
    if (rich(f)) for (const [s, y, th, hex] of [['R', -f.P.upper * 0.42, PI / 2, '#4e8fb4'], ['L', -f.P.upper * 0.62, -PI / 2, '#d3a034']] as const) {
      const p = ringPoint({ ...ringAt(r[s], y), y }, th);
      f.as('patch', () => tint(f, hex, () => place(f, `arm${s}`, raised([[-0.055, -0.05], [0.052, -0.056], [0.056, 0.052], [-0.05, 0.054]], 0.01, 0.002, 0.85), 'tan', p.addScaledVector(V(Math.sin(th), 0, Math.cos(th)), 0), V(Math.sin(th), 0, Math.cos(th)))));
    }
    // three odd buttons
    if (rich(f)) {
    sew(f, 'chest', b, button(0.034, 0.018, 10), 'gold', 0.012, h * 0.47, { out: 0.012, kind: M });
    tint(f, BONE, () => sew(f, 'chest', b, button(0.027, 0.016, 8), 'cream', 0.018, h * 0.3, { out: 0.012 }));
    f.as('wood', () => tint(f, '#7d5233', () => sew(f, 'chest', b, raised([[-0.02, -0.032], [0.02, -0.032], [0.026, 0], [0.02, 0.032], [-0.02, 0.032], [-0.026, 0]], 0.02, 0.008), 'oak', 0.006, h * 0.16, { out: 0.01, rz: 1.35 })));
    }
    const W = f.P.torsoW / 2 + 0.036;
    const n = steps(f, 12, 8);
    rope(f, 'chest', Array.from({ length: n }, (_, i) => { const p = ringPoint({ y: 0.012, rx: W, rz: D + 0.036 }, (i / n) * TAU); return [p.x, p.y + 0.01 * Math.sin(i * 2.2), p.z] as const; }), 0.017, ROPE, true, steps(f, 20, 8));
    knot(f, -0.03, 0.01, D + 0.018);
    // the pocket and what is in it
    const p = ringPoint({ ...ringAt(k, -0.1), y: -0.1 }, 0.85);
    const n0 = V(Math.sin(0.62), 0.05, Math.cos(0.62));
    if (rich(f)) tube(f, 'skirt', [[p.x - 0.01, -0.12, p.z + 0.012], [p.x + 0.004, -0.03, p.z + 0.03], [p.x + 0.02, 0.045, p.z + 0.045]], () => 0.013, 3, 5, '#b98a55');
    if (rich(f)) f.as('wood', () => f.ball('skirt', 0.04, 'oak', p.x + 0.028, 0.075, p.z + 0.05, 0.95, 1.25, 0.5, 2, { hex: '#b98a55', ry: 0.6, rz: -0.2 }));
    f.as('patch', () => tint(f, '#8a5a38', () => place(f, 'skirt', raised([[-0.068, -0.075], [0.066, -0.078], [0.074, 0.062], [-0.072, 0.066]], 0.03, 0.012, 0.75), 'walnut', V(p.x, -0.115, p.z + 0.004), n0)));
    rolls(f, 'rust', 'knit', { n: rich(f) ? 2 : 1, out: 0.042, y: 0.004, dip: 0.04 });
  },
  // the fool: crimson and navy silk halves, everything the other way round below the belt, sewn diamonds, two rows of points with a bell on each
  motley_doublet: (f, L) => {
    const h = f.P.torsoH;
    const [A, B] = ['crimson', 'navy'] as const;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const r = sleeves(f, (s) => (s === 'L' ? B : A), { tex: 'silk', hem: 'seam', skin: L.skin[1], end: 0.84, puff: 0.02 });
    puffs(f, !!L.outer, 0.052, 0.6, 6, (i, s) => (i % 3 === 0 ? 'gold' : i % 3 === 1 ? A : s === 'L' ? B : B), GOLD, 'silk');
    const cols = 20;
    const b = bodyRings(f, { grow: 0.014, low: -0.1, flare: 0 });
    f.as('silk', () => shell(f, 'chest', b, (i) => (i < cols / 2 ? A : B), { cols, keep: rich(f) }));
    const gemGeo = raised([[0, -0.085], [0.052, 0], [0, 0.085], [-0.052, 0]], 0.012, 0.012, 0.6);
    const small = raised([[0, -0.034], [0.022, 0], [0, 0.034], [-0.022, 0]], 0.012, 0.006, 0.7);
    f.as('silk', () => {
      for (const dir of [1, -1] as const) for (const x of [-0.115, 0.115]) for (const y of [0.68, 0.27]) {
        sew(f, 'chest', b, gemGeo, x * dir > 0 === (dir > 0) ? B : A, x, h * y, { dir, out: 0.003 });
        if (rich(f)) tint(f, GOLD, () => sew(f, 'chest', b, small, 'gold', x, h * y, { dir, out: 0.012 }));
      }
      if (rich(f)) for (const s of SIDES) {
        const sx = sideOf(s);
        const y = -f.P.upper - f.P.fore * 0.18;
        const p = ringPoint({ ...ringAt(r[s], y), y }, sx * 1.35);
        place(f, `fore${s}`, small, s === 'L' ? A : B, V(p.x, y + f.P.upper, p.z), V(sx * 0.98, 0, 0.2));
      }
    });
    // gold braid down the middle, front and back, round polished buttons
    f.as('twill', () => tint(f, GOLD, () => { for (const m of [0, PI]) shell(f, 'chest', [b[1]!, b[2]!, b[3]!, { ...ringAt(b, 0.03), y: 0.03 }].map((q) => ({ ...q, rx: q.rx + 0.008, rz: q.rz + 0.008 })), 'gold', { cols: 1, keep: rich(f), arc: () => [m - 0.05, m + 0.05] }); }));
    for (const y of [0.72, 0.48, 0.24]) sew(f, 'chest', b, button(0.03, 0.026, rich(f) ? 9 : 5), 'gold', 0, h * y, { out: 0.008, kind: 'sheen' });
    // the points under the belt, the under row the other way round
    if (rich(f)) dagged(f, 'skirt', { top: { y: 0.0, rx: W - 0.01, rz: D - 0.01 }, low: { y: -0.11, rx: W + 0.065, rz: D + 0.06 } }, 8, 0.09, () => 'gold', { tex: 'silk', turn: 0.5, edge: null });
    const tips = dagged(f, 'skirt', { top: { y: 0.03, rx: W, rz: D }, mid: { y: -0.03, rx: W + 0.055, rz: D + 0.05 }, low: { y: -0.075, rx: W + 0.105, rz: D + 0.095 } }, 8, 0.09, (i) => (i % 2 ? A : B), { tex: 'silk', edge: 'seam', strip: 0.03 });
    for (const [i, p] of tips.entries()) if (rich(f) || i % 2) f.add('skirt', bell(0.03), 'gold', p.x, p.y - 0.018, p.z, { kind: M });
    // a wide pointed collar
    const ends = dagged(f, 'chest', { top: { y: h + 0.016, rx: W * 0.7, rz: D * 0.78 }, mid: { y: h + 0.002, rx: W + 0.01, rz: D + 0.012 }, low: { y: h - 0.03, rx: W + 0.05, rz: D + 0.05 } }, 8, 0.07, (i) => (i % 2 ? B : 'gold'), { tex: 'silk', edge: 'seam', strip: 0.028 });
    for (const p of ends) if (rich(f) ? Math.abs(p.z) > 0.05 : p.z > 0.05) f.add('chest', bell(0.024), 'gold', p.x, p.y - 0.012, p.z + 0.004, { kind: 'sheen' });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.1);
    girdle(f, 0.026, 0.046, 0.026, '#4a2c22', BRASS);
  },
};

// ---------- hats ----------
type HatFn = (f: F, a: PaletteName, b: PaletteName, c?: PaletteName) => void;
const dims = (f: F): { hw: number; hd: number; t: number; seat: number } => ({ hw: f.P.headW / 2, hd: f.P.headD / 2, t: HEAD_BOTTOM + f.P.headH, seat: HEAD_BOTTOM + f.P.headH - 0.105 * (f.P.headH / 0.5) });
export const hats: Record<string, HatFn> = {
  // stuffed felt: a gored crown, a turned-up band of points, three floppy horns that each fall their own way, a brass bell on every end
  jester_cap: (f, a, b) => {
    const { hw, hd, t, seat } = dims(f);
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e: 0.62, z: -0.01, ...o });
    const cols = steps(f, 18, 6) & ~1;
    f.as('wool', () => shell(f, 'head', [R(t + 0.13, 0, { rx: 0, rz: 0 }), R(t + 0.115, -0.13, { e: 0.8 }), R(t + 0.05, -0.012), R(seat - 0.015, 0.026)], (i) => (Math.floor((i * 6) / cols) % 2 ? b : a), { cols, keep: rich(f) }));
    const tips = dagged(f, 'head', { top: R(seat + 0.045, 0.012, { sh: 0.8 }), mid: R(seat + 0.04, 0.05), low: R(seat - 0.004, 0.072) }, rich(f) ? 9 : 7, 0.052, (i) => (i % 2 ? b : a), { tex: 'wool', edge: 'hem', strip: 0.034, turn: 0.5 });
    tips.forEach((p) => { if (rich(f)) f.add('head', bell(0.022), 'gold', p.x, p.y - 0.006, p.z, { kind: M }); });
    // a horn is a sewn sock full of wool: a seam along it, a little lumpy
    const horn = (pts: readonly Point[], c: PaletteName, r0: number, lump: number): void => {
      f.as('wool', () => f.add('head', cordGeo(pts, (q) => r0 * (1 - 0.72 * q ** 1.15) * (1 + 0.07 * Math.sin(q * 15 + lump)), { seg: steps(f, 10, 4), sides: steps(f, 8, 5), size: 0.2, shade: (q) => 0.82 + 0.18 * Math.min(1, q * 4) }), c, 0, 0, 0));
      const [e, d] = [pts[pts.length - 1]!, pts[pts.length - 2]!];
      const dir = V(e[0] - d[0], e[1] - d[1], e[2] - d[2]).normalize().multiplyScalar(0.05);
      f.add('head', bell(0.062, rich(f)), 'gold', e[0] + dir.x, e[1] + dir.y, e[2] + dir.z, { kind: M });
      f.box('head', 0.052, 0.012, 0.012, 'outline', e[0] + dir.x, e[1] + dir.y - 0.026, e[2] + dir.z + 0.052, { s: 0 });
    };
    horn([[-0.09, t + 0.0, 0.0], [-0.2, t + 0.17, 0.02], [-0.34, t + 0.27, 0.03], [-0.48, t + 0.21, 0.04], [-0.54, t + 0.1, 0.06]], a, 0.15, 0);
    horn([[0.09, t + 0.0, 0.0], [0.2, t + 0.2, 0.0], [0.33, t + 0.23, 0.02], [0.44, t + 0.14, 0.05], [0.47, t + 0.075, 0.08]], b, 0.15, 2);
    horn([[0.0, t + 0.02, -0.06], [0.03, t + 0.23, -0.12], [0.02, t + 0.27, -0.28], [-0.03, t + 0.15, -0.4], [-0.05, t + 0.06, -0.44]], a, 0.13, 4);
    spark(f, 'head', 31, -0.6, t + 0.09, 0.12);
    spark(f, 'head', 32, 0.55, t + 0.05, 0.14);
    spark(f, 'head', 33, 0.06, t + 0.36, 0.0, 0.045);
  },
  // the head of a fish from the deep, worn as a hood: wet scales, a jaw of crooked teeth over the brow, bulging pale eyes that do not look the
  // same way, ribbed fins, and its lamp on a bent stalk
  lanternfish_hood: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const plain = !f.P.detail || f.lean < 0.6;
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e: 0.62, z: -0.02, ...o });
    const brow = t - 0.1;
    const gap = [0, 0, 0, 0, 0.74, 0.98, 1.25];
    const rings = [R(t + 0.14, 0, { rx: 0, rz: 0, z: -0.05 }), R(t + 0.125, -0.13, { z: -0.04, e: 0.8 }), R(t + 0.045, 0.0), R(brow, 0.06), R(t - 0.23, 0.062), R(0.1, 0.045), R(-0.02, -0.03, { e: 0.7, sh: 0.8 })];
    f.as('scale', () => shell(f, 'head', plain ? rings.filter((_, j) => j !== 4) : rings, a, { cols: plain ? 8 : 18, keep: !plain, arc: (j) => { const g = plain ? [0, 0, 0, 0, 0.95, 0.8][j]! : gap[j]!; return [g, TAU - g]; }, lip: plain ? undefined : [0.84, 0.03] }));
    // the lips of its open mouth: along the brow and down past the cheeks
    const lip: Point[] = [[-hw - 0.03, 0.13, hd * 0.52], [-hw * 0.86, brow - 0.055, hd * 0.98], [-hw * 0.45, brow - 0.012, hd + 0.075], [0, brow + 0.004, hd + 0.095], [hw * 0.45, brow - 0.012, hd + 0.075], [hw * 0.86, brow - 0.055, hd * 0.98], [hw + 0.03, 0.13, hd * 0.52]];
    f.as('silk', () => tube(f, 'head', plain ? lip.slice(1, 6) : lip, (q) => 0.02 + 0.022 * Math.sin(q * PI), plain ? 6 : 14, plain ? 3 : 7, '#3f7fa6'));
    const teeth = plain ? [-0.5, -0.05, 0.45] : [-0.72, -0.5, -0.29, -0.06, 0.16, 0.38, 0.58, 0.76];
    teeth.forEach((x, i) => {
      const len = [0.075, 0.05, 0.085, 0.045, 0.07, 0.055, 0.082, 0.05][i]!;
      f.spike('head', 0.05, len, 0.04, 'white', x * hw, brow - 0.03 - 0.045 * x * x, hd + 0.085 - 0.1 * x * x, { rx: PI + 0.1, rz: (rnd(i, 4) - 0.5) * 0.4, hex: '#efeedd' });
    });
    // eyes: pale domes set in a dark ring
    for (const sx of [-1, 1]) {
      const n = V(sx * 0.62, 0.34, 0.72).normalize();
      const p = V(sx * hw * 0.8, t + 0.012, hd * 0.74);
      const set = (g: THREE.BufferGeometry, c: string, out: number, x = 0, y = 0, kind?: 'glow'): void => place(f, 'head', g, 'white', p.clone().addScaledVector(n, out).add(V(x, y, 0)), n, { kind: kind });
      const from = f.pieces.length;
      if (!plain) set(button(0.105, 0.03, 12), '', 0.0);
      set(button(0.088, plain ? 0.05 : 0.066, plain ? 6 : 12), '', 0.012);
      const it = f.pieces.slice(from);
      if (!plain) it[0]!.hex = '#1c3a5c';
      it[it.length - 1]!.hex = '#e4efe2';
      const look = sx > 0 ? [0.012, -0.012] : [0.014, 0.014];
      const q = f.pieces.length;
      set(button(0.045, 0.014, plain ? 4 : 9), '', plain ? 0.055 : 0.064, look[0], look[1], 'glow');
      if (!plain) { set(button(0.022, 0.008, 7), '', 0.078, look[0], look[1]); f.pieces[q + 1]!.hex = '#10182c'; }
      f.pieces[q]!.color = b;
    }
    // fins: a crest from the brow down the back, a fan past each cheek
    const [root, tip] = [rgb('#1d5f94'), rgb('#6fd0dc')];
    const nc = plain ? 3 : 6;
    const spine = Array.from({ length: nc }, (_, i) => { const q = 0.55 + (i / (nc - 1)) * 1.75; return V(0, t - 0.17 + Math.sin(q + 0.15) * 0.29, -0.03 + Math.cos(q) * (hd + 0.02)); });
    const crest = spine.map((p, i) => { const q = 0.75 + (i / (nc - 1)) * 1.75; const l = 0.1 + 0.11 * Math.sin((i / (nc - 1)) * PI) + (i % 2 ? 0.03 : 0); return p.clone().add(V(0, Math.sin(q) * l, Math.cos(q) * l - 0.04)); });
    painted(f, 'head', fin(spine, crest, root, tip), 0, 0, 0, { tex: 'silk' });
    for (const sx of [-1, 1]) {
      const m = plain ? 2 : 5;
      const foot = Array.from({ length: m }, (_, i) => V(sx * (hw + 0.045), t * 0.32 + (i / (m - 1)) * 0.15, -0.04 + (i / (m - 1)) * 0.02));
      const ends = foot.map((p, i) => { const q = -0.55 + (i / (m - 1)) * 1.45; const l = 0.25 - 0.05 * Math.abs(i - (m - 1) / 2); return p.clone().add(V(sx * Math.cos(q) * l, Math.sin(q) * l, -0.09)); });
      painted(f, 'head', fin(foot, ends, root, tip, 0.78), 0, 0, 0, { tex: 'silk' });
    }
    // the lamp
    const up: Point[] = [[0, t + 0.08, hd * 0.55], [0, t + 0.27, hd * 0.5], [0.015, t + 0.43, hd * 0.8], [0.03, t + 0.44, hd * 1.35], [0.035, t + 0.36, hd * 1.62]];
    tube(f, 'head', up, (q) => 0.034 - 0.02 * q, plain ? 5 : 12, plain ? 3 : 6, [[0, rgb('#1b3f6b')], [0.7, rgb('#3f8fb0')], [1, rgb('#8fe6ea')]]);
    const e = up[4]!;
    f.ball('head', 0.076, b, e[0], e[1] - 0.045, e[2] + 0.02, 1, 1.12, 1, plain ? 1 : 3, { kind: 'glow' });
    if (!plain) {
      f.ball('head', 0.04, 'white', e[0] - 0.02, e[1] - 0.025, e[2] + 0.07, 1, 1, 0.6, 2, { kind: 'glow' });
      for (const [x, l] of [[-0.03, 0.09], [0.012, 0.13], [0.045, 0.08]] as const) tube(f, 'head', [[e[0] + x * 0.6, e[1] - 0.11, e[2] + 0.02], [e[0] + x * 1.2, e[1] - 0.12 - l * 0.5, e[2] + 0.03], [e[0] + x, e[1] - 0.12 - l, e[2] + 0.015]], (q) => 0.009 * (1 - q * 0.8), 3, 3, '#6fd0dc');
    }
    spark(f, 'head', 84, e[0] - 0.13, e[1] + 0.07, e[2]);
    spark(f, 'head', 85, e[0] + 0.15, e[1] - 0.02, e[2] + 0.02);
  },
};

// ---------- outer ----------
export const outers: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // the mountain chief: two shaggy pelts over the shoulders, a long wool cape with a fur hem, hammered iron discs, a leather cord with two tusks
  fur_mantle: (f, _a, b) => {
    const h = f.P.torsoH;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const c = backCloth(f, b, { up: 0.13, out: 0.16, tex: 'wool', hem: null, lining: 'walnut', liningTex: 'fur', waves: 11, wave: 0.07 });
    // shaggy: every other corner is the tip of a tuft, no two alike
    const tufts = (n: number, len: number, seed: number) => (th: number): { dy: number; k: number; sh: number } => {
      const i = ((Math.round((th / TAU) * n * 2) % (n * 2)) + n * 2) % (n * 2);
      return i % 2 ? { dy: -len * (0.55 + 0.6 * rnd(i, seed)), k: 1.0 + 0.05 * rnd(i, seed + 3), sh: 1 } : { dy: len * 0.12, k: 0.965, sh: 0.7 };
    };
    const pelt = (hex: string, y0: number, y1: number, y2: number, o0: number, o1: number, o2: number, n0: number, len: number, seed: number): void => {
      const n = steps(f, n0, 9);
      const lump = (th: number): { k: number; sh: number; dy: number } => ({ k: 1 + 0.03 * Math.sin(th * 5 + seed), dy: 0.008 * Math.sin(th * 7 + seed), sh: 0.93 + 0.07 * Math.cos(th * 6 + seed) });
      const R = (y: number, o: number, sh = 1, at?: Ring['at']): Ring => ({ y, rx: W + o, rz: D + o * 0.72, sh, e: 0.74, at });
      const g = [0.12, 0.18, 0.25, 0.42, 0.42];
      f.as('fur', () => tint(f, hex, () => shell(f, 'chest', [R(y0, o0, 0.85, lump), R((y0 + y1) / 2 + 0.018, (o0 + o1) / 2 + 0.03, 1, lump), R(y1, o1, 1, lump), R(y2, o2, 0.95, tufts(n, len, seed)), R(y2 + 0.015, o2 - 0.06, 0.4)], 'white', { cols: n * 2, keep: rich(f), arc: (j) => [g[j]!, TAU - g[j]!], lip: [0.86, 0.035] })));
    };
    pelt('#b3a48f', h * 0.86, h * 0.68, h * 0.5, 0.06, 0.19, 0.25, 19, 0.075, 5);
    pelt('#f4efe5', h + 0.014, h - 0.012, h * 0.8, -0.04, 0.155, 0.235, 17, 0.07, 2);
    // the fur along the hem of the cape
    const [q0, q1] = [c[2]!, c[3]!];
    const E = (y: number, g: number, sh = 1, at?: Ring['at']): Ring => ({ ...q1, y: q1.y + y, rx: q1.rx + g, rz: q1.rz + g, sh, at });
    const wav = folds(11, 0.07);
    f.as('fur', () => tint(f, '#f4efe5', () => shell(f, 'cape', [{ ...E(0.07, -0.004, 0.7), rx: q0.rx, rz: q0.rz, at: wav }, E(0.05, 0.026, 1, wav), E(0.0, 0.03, 0.95, (th) => { const s = wav(th); const u = tufts(15, 0.045, 9)(th); return { k: s.k * u.k, dy: u.dy, sh: s.sh * u.sh }; }), E(0.012, -0.03, 0.4)], 'white', { cols: rich(f) ? 30 : 14, keep: rich(f), arc: () => [PI - 1.17, PI + 1.17] })));
    // two hammered discs, a doubled cord between them, two tusks and a bead on it
    const [x, y, z] = [0.13, h - 0.075, D + 0.135];
    for (const sx of [-1, 1]) {
      const n = V(sx * 0.3, 0.12, 0.94).normalize();
      f.as('metal', () => tint(f, IRON, () => place(f, 'chest', button(0.062, 0.02, steps(f, 12, 6)), 'silver', V(sx * x, y, z), n, { kind: M })));
      f.as('metal', () => tint(f, BRASS, () => place(f, 'chest', button(0.03, 0.022, steps(f, 9, 5)), 'gold', V(sx * x + n.x * 0.014, y, z + 0.014), n, { kind: M })));
    }
    for (const [dy, r] of rich(f) ? ([[-0.05, 0.011], [-0.085, 0.009]] as const) : ([[-0.075, 0.012]] as const)) f.as('leather', () => tube(f, 'chest', [[-x, y - 0.01, z + 0.012], [-x * 0.5, y + dy * 0.8, z + 0.03], [0, y + dy, z + 0.036], [x * 0.5, y + dy * 0.8, z + 0.03], [x, y - 0.01, z + 0.012]], () => r, 8, 5, HIDE));
    for (const sx of [-1, 1]) f.as('glaze', () => tube(f, 'chest', [[sx * 0.022, y - 0.08, z + 0.04], [sx * 0.045, y - 0.13, z + 0.045], [sx * 0.03, y - 0.185, z + 0.05]], (q) => 0.02 * (1 - q * 0.9), 5, 6, [[0, rgb('#b89a6a')], [0.35, rgb('#efe5cc')], [1, rgb('#fbf6e8')]]));
    f.ball('chest', 0.024, 'crimson', 0, y - 0.088, z + 0.046, 1, 1, 1, 2, { hex: '#a5333a' });
    spark(f, 'chest', 51, -W - 0.2, h - 0.0, 0.1);
    spark(f, 'chest', 52, W + 0.18, h + 0.01, 0.12);
  },
};

// ---------- hand ----------
export const hands: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // the regular's own mug: fat oak staves, two riveted iron hoops, a carved handle through the fist, a head of foam that runs down one side
  tankard: (f) => {
    const [x, y, z] = [-0.215, -0.04, 0.03];
    const n = steps(f, 16, 8);
    const R = (yy: number, r: number, sh = 1): Ring => ({ y: yy, rx: r, rz: r, e: 1, sh });
    const at = [x, y, z] as const;
    f.as('wood', () => shell(f, 'handL', [R(0.13, 0.118, 0.45), R(0.168, 0.124, 0.8), R(0.172, 0.146), R(0.06, 0.163), R(-0.07, 0.166), R(-0.162, 0.152, 0.85), R(-0.17, 0, 0.6)], 'oak', { cols: n, at, keep: rich(f) }));
    f.as('metal', () => {
      for (const yy of [0.098, -0.108]) {
        const r = 0.161 + (yy > 0 ? 0.002 : 0.004);
        tint(f, '#7f8896', () => shell(f, 'handL', [R(yy + 0.024, r - 0.012, 0.5), R(yy + 0.022, r + 0.007), R(yy - 0.022, r + 0.009, 0.92), R(yy - 0.024, r - 0.01, 0.4)], ['steel', M], { cols: n, at, keep: rich(f) }));
        if (rich(f)) rivets(f, 'handL', { ...R(yy + y, r + 0.008), x, z }, [-0.5, -2.2], 0.014, '#c9ced8');
      }
    });
    // foam: a lumpy pillow over the rim, two runs down the staves
    const foam = '#fbf3df';
    f.as('silk', () => {
      const g = lathe([[0.14, -0.025], [0.176, 0.008], [0.182, 0.045], [0.135, 0.095], [0.06, 0.122], [0, 0.126]], n, (j) => [0.7, 0.86, 1, 1, 1, 1][j]!, (th, j) => 1 + (j < 5 ? 0.07 * Math.sin(th * 5 + j) + 0.05 * Math.sin(th * 3 + j * 2) : 0));
      f.add('handL', g, 'cream', x, y + 0.168, z, { hex: foam });
      for (const [th, l, r] of [[-0.75, 0.15, 0.032], [0.35, 0.085, 0.026], [-2.4, 0.11, 0.028]] as const) {
        if (!rich(f) && l < 0.15) continue;
        const [c, s] = [Math.cos(th), Math.sin(th)];
        tube(f, 'handL', [[x + s * 0.165, y + 0.19, z + c * 0.165], [x + s * 0.176, y + 0.19 - l * 0.6, z + c * 0.176], [x + s * 0.176, y + 0.185 - l, z + c * 0.176]], (q) => r * (0.85 + 0.35 * Math.sin(q * 2.6)) * (q > 0.96 ? 0.2 : 1), 5, 6, foam);
      }
      if (!rich(f)) return;
      f.ball('handL', 0.045, 'cream', x + 0.05, y + 0.275, z + 0.05, 1.1, 0.8, 1, 2, { hex: foam });
      f.ball('handL', 0.034, 'cream', x - 0.07, y + 0.26, z + 0.06, 1, 0.9, 1, 2, { hex: foam });
    });
    // the handle goes through the fist
    f.as('wood', () => tube(f, 'handL', [[x + 0.13, y + 0.105, z], [x + 0.19, y + 0.125, z], [0.01, y + 0.07, z], [0.014, y - 0.05, z], [x + 0.18, y - 0.115, z], [x + 0.13, y - 0.1, z]], () => 0.03, 12, 7, '#8d5f3c', { wide: 1.15 }));
  },
};

// ---------- face ----------
/** One half of a stiff mask round a real eye hole: rings from the hole out to the edge, each point `lift` off the skin, painted by `shade`. */
function half(f: F, sx: 1 | -1, eye: readonly [number, number], hole: readonly [number, number], edge: readonly (readonly [number, number])[], rows: readonly number[], lift: (s: number, y: number, k: number) => number, colour: (s: number, y: number, k: number) => Rgb, cut: (th: number) => number = () => 1): THREE.BufferGeometry {
  const pt = edge.map(([s, y]) => {
    const th = Math.atan2((y - eye[1]) / hole[1], (s - eye[0]) / hole[0]);
    const c = cut(th);
    const [s0, y0] = [eye[0] + Math.cos(th) * hole[0] * c, eye[1] + Math.sin(th) * hole[1] * c];
    return rows.map((k) => [s0 + (s - s0) * k, y0 + (y - y0) * k, k] as const);
  });
  return surface(pt.map((c) => c.map(([s, y, k]) => onHead(f.P, sx * s, y, lift(s, y, k)).p)), (i, j) => colour(...pt[i]![j]!), (i, j) => { const q = pt[i % pt.length]![j]!; return [(q[0] * sx) / 0.42, q[1] / 0.42]; }, { closed: true, flip: sx > 0 });
}
/** A thin line of ink on the head through [s, y] points. */
function scratch(f: F, way: readonly (readonly [number, number])[], w: number, hex: string, g: (s: number, y: number) => number): void {
  const pts = way.flatMap((p, i) => { const q = way[i + 1]; return q ? [0, 1, 2].map((k) => [p[0] + ((q[0] - p[0]) * k) / 3, p[1] + ((q[1] - p[1]) * k) / 3] as const) : [p]; });
  const grid = pts.map(([s, y], i) => {
    const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const q = w * (i === pts.length - 1 ? 0.15 : 1);
    return [-1, 1].map((d) => onHead(f.P, s - ((b[1] - a[1]) / l) * q * d, y + ((b[0] - a[0]) / l) * q * d, g(s, y) + 0.01).p);
  });
  f.as('skin', () => { for (const flip of [false, true]) painted(f, 'head', surface(grid, () => rgb(hex as `#${string}`), (i, j) => [i, j], { flip })); });
}
/** What holds a mask on: a dark thong from its edges (`from` along the head) round the back. */
function thong(f: F, from: number, hi: number, lo: number): void {
  const back = headBack(f.P);
  f.as('leather', () => { for (const sx of [-1, 1]) headBand(f, 'walnut', Array.from({ length: 9 }, (_, i) => (from + ((back - from) * i) / 8) * sx), () => hi, () => lo, { g: 0.012 }); });
}
/** HOLLOW MASK, CHOICE B (the owner picks; `faces.hollow_mask`, the skull, is what the game wears until then): the old mask's own face, a broad flat
 *  plate with six-sided eyes, a cold diamond in each and a straight slit for a mouth, now carved, chipped and lashed on, its bent horns ringed. */
export function hollowMaskFlat(f: F): void {
  const P = f.P;
  const plain = !P.detail || f.lean < 0.6;
  const { eyeX: ex, eyeY: ey } = faceLines(P);
  const [kx, ky] = [P.headW / 0.56, P.headH / 0.475];
  // the half plate, going round, and the edge point straight out from the eye in a direction
  const plate = ([[0, 0.012], [0.2, 0.03], [0.31, 0.095], [0.355, 0.2], [0.34, 0.31], [0.25, 0.385], [0, 0.415]] as const).map(([x, y]) => [x * kx, y * ky] as const);
  const reach = (th: number): readonly [number, number] => {
    const [c, d] = [Math.cos(th), Math.sin(th)];
    let best = 9;
    plate.forEach((p, i) => {
      const q = plate[(i + 1) % plate.length]!;
      const [vx, vy] = [q[0] - p[0], q[1] - p[1]];
      const det = vx * d - vy * c;
      if (Math.abs(det) < 1e-9) return;
      const t = (vx * (p[1] - ey) - vy * (p[0] - ex)) / det;
      const u = (c * (p[1] - ey) - d * (p[0] - ex)) / det;
      if (t > 0 && u > -1e-6 && u < 1 + 1e-6) best = Math.min(best, t);
    });
    return [ex + c * best, ey + d * best];
  };
  const norm = (t: number): number => ((t % TAU) + TAU) % TAU;
  const turns = plain ? [0, 1, 2, 3, 4, 5].map((i) => (i * TAU) / 6) : [...Array.from({ length: 18 }, (_, i) => (i * TAU) / 18), ...plate.map((p) => norm(Math.atan2(p[1] - ey, p[0] - ex)))].sort((x, y) => x - y).filter((t, i, l) => i === 0 || t - l[i - 1]! > 0.03);
  const hex6 = (th: number): number => Math.cos(PI / 6) / Math.cos((norm(th) % (PI / 3)) - PI / 6);
  const R = 0.078 * kx;
  const lift = (s: number, y: number, k = 0.5): number => {
    const brow = 0.012 / (1 + Math.exp(-(y / ky - 0.285) / 0.008));
    const nose = 0.02 * Math.exp(-((s / kx / 0.022) ** 2)) * Math.exp(-(((y / ky - 0.2) / 0.09) ** 2));
    return (k > 0.99 ? 0.008 : 0.032) + (brow + nose) * (k > 0.99 ? 0.4 : 1);
  };
  const [clay, smoke, dark] = [rgb('#f1ede2'), rgb('#aaa5a4'), rgb('#4b4657')];
  const paint = (s: number, y: number, k: number): Rgb => (k < 0.02 ? dark : k > 0.99 ? mix(clay, smoke, 0.8) : mix(clay, smoke, Math.min(1, Math.max(0, 0.4 - k) + 0.35 * Math.max(0, 0.09 - y / ky) * 10 + 0.35 * Math.max(0, Math.abs(s) / kx - 0.27) * 10)));
  for (const sx of [-1, 1] as const) {
    // one corner knocked off
    const edge = turns.map((t) => { const [s, y] = reach(t); const n = sx > 0 && !plain ? Math.exp(-(((t - 0.62) / 0.12) ** 2)) * 0.24 : 0; return [s + (ex - s) * n, y + (ey - y) * n] as const; });
    painted(f, 'head', half(f, sx, [ex, ey], [R, R], edge, plain ? [0, 1] : [0, 0.1, 0.5, 0.9, 1], (s, y, k) => (k < 0.02 ? 0.014 : lift(s, y, k)), paint, hex6), 0, 0, 0, { tex: 'glaze' });
    f.as('skin', () => tint(f, '#14121f', () => pin(f, oval(R * 2.1, R * 2.1, plain ? 5 : 12), 'night', sx * ex, ey, { out: plain ? 0.026 : 0.016 })));
    if (!plain) pin(f, oval(0.056, 0.066, 4), 'cyan', sx * ex, ey - 0.006, { out: 0.024, kind: 'glow' });
    // the bent horns: out, then straight up
    const { p } = onHead(P, sx * 0.3 * kx, 0.365 * ky, 0.0);
    const pts: Point[] = [[p.x - sx * 0.02, p.y - 0.03, p.z - 0.02], [p.x + sx * 0.07, p.y + 0.01, p.z], [p.x + sx * 0.135, p.y + 0.06, p.z], [p.x + sx * 0.15, p.y + 0.15, p.z], [p.x + sx * 0.135, p.y + 0.38, p.z - 0.01]];
    f.as('leather', () => tube(f, 'head', plain ? [pts[0]!, pts[2]!, pts[4]!] : pts, (q) => 0.056 * (1 - 0.93 * q ** 1.3) * (plain ? 1 : 1 + 0.12 * Math.abs(Math.sin(q * 14))), plain ? 3 : 16, plain ? 3 : 7, [[0, rgb('#2c2a3d')], [0.6, rgb('#4d4a68')], [1, rgb('#a9a3b8')]]));
    spark(f, 'head', sx < 0 ? 91 : 92, p.x + sx * 0.22, p.y + 0.3, p.z + 0.05);
  }
  f.as('skin', () => tint(f, '#14121f', () => pin(f, oval(0.2 * kx, plain ? 0.03 : 0.034, plain ? 4 : 8), 'night', 0, 0.082 * ky, { out: 0.036 })));
  if (plain) return;
  scratch(f, [[0.29 * kx, 0.3 * ky], [0.24 * kx, 0.325 * ky], [0.215 * kx, 0.3 * ky], [0.17 * kx, 0.315 * ky]], 0.0042, '#4b4657', lift);
  scratch(f, [[-0.2 * kx, 0.045 * ky], [-0.19 * kx, 0.075 * ky], [-0.215 * kx, 0.095 * ky], [-0.2 * kx, 0.12 * ky]], 0.0038, '#4b4657', lift);
  thong(f, 0.32 * kx, ey + 0.04, ey + 0.005);
}
export const faces: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // a spirit's face of pale fired clay: a heavy brow over deep empty sockets with one cold spark, black tears, a small open mouth, cracks, and
  // two ringed horns of which one has snapped
  hollow_mask: (f) => {
    const P = f.P;
    const plain = !P.detail || f.lean < 0.6;
    const F0 = faceLines(P);
    const [ex, ey] = [F0.eyeX, F0.eyeY];
    const [kx, ky] = [P.headW / 0.56, P.headH / 0.475];
    const e = (x: number, y: number): readonly [number, number] => [x * kx, y * ky];
    const bump = (s: number, y: number, s0: number, y0: number, ws: number, wy: number): number => Math.exp(-(((s / kx - s0) / ws) ** 2) - ((y / ky - y0) / wy) ** 2);
    // the relief: brow, nose ridge, cheekbones; hollow cheeks; the edge comes down to the skin
    const lift = (s: number, y: number, k = 0.5): number => 0.03 + (0.034 * bump(s, y, 0.12, 0.3, 0.1, 0.035) + 0.03 * bump(s, y, 0, 0.19, 0.03, 0.07) + 0.022 * bump(s, y, 0.17, 0.11, 0.05, 0.03) - 0.008 * bump(s, y, 0.13, 0.05, 0.05, 0.03)) * (1 - 0.6 * k ** 6) - (k > 0.99 ? 0.012 : 0);
    const [clay, smoke, dark] = [rgb('#f1ede2'), rgb('#b9b3ad'), rgb('#4b4657')];
    const paint = (s: number, y: number, k: number): Rgb => (k < 0.02 ? dark : k > 0.99 ? mix(clay, smoke, 0.75) : mix(clay, smoke, Math.min(1, 0.95 * Math.max(0, 0.42 - k) + 0.6 * bump(s, y, 0.13, 0.045, 0.05, 0.035))));
    const chin = plain ? [[0, 0.41], [0.24, 0.34], [0.2, 0.05], [0, 0.0]] : [[0, 0.408], [0.07, 0.415], [0.15, 0.4], [0.22, 0.352], [0.262, 0.28], [0.272, 0.2], [0.25, 0.125], [0.2, 0.07], [0.13, 0.025], [0.06, -0.002], [0, -0.008], [0, 0.07], [0, 0.15], [0, 0.23], [0, 0.32]];
    const edge = [...chin].reverse().map(([x, y]) => e(x!, y!));
    const chip = (sx: number): (readonly [number, number])[] => (sx > 0 && !plain ? edge.map(([s, y], i) => (i === edge.length - 5 ? [s * 0.86, y * 0.93] as const : [s, y] as const)) : edge);
    for (const sx of [-1, 1] as const) {
      const hole = [0.068 * kx, 0.074 * ky] as const;
      painted(f, 'head', half(f, sx, [ex, ey], hole, chip(sx), plain ? [0, 1] : [0, 0.12, 0.45, 0.8, 1], (s, y, k) => (k < 0.02 ? 0.02 : lift(s, y, k)), paint), 0, 0, 0, { tex: 'glaze' });
      f.as('skin', () => tint(f, '#14121f', () => pin(f, oval(0.15 * kx, 0.162 * ky, plain ? 5 : 12), 'night', sx * ex, ey, { out: plain ? 0.026 : 0.02 })));
      if (!plain) {
        pin(f, oval(0.03, 0.036, 8), 'cyan', sx * ex * 0.96, ey - 0.012, { out: 0.026, kind: 'glow' });
        // black tears
        scratch(f, [[sx * (ex + 0.004), ey - hole[1] * 0.92], [sx * (ex + 0.008), ey - hole[1] - 0.035], [sx * (ex + 0.004), ey - hole[1] - (sx > 0 ? 0.074 : 0.055)]], 0.013, '#2a2636', lift);
      }
      // the horns
      const { p } = onHead(P, sx * 0.27 * kx, 0.375 * ky, 0.0);
      const whole: Point[] = [[p.x - sx * 0.02, p.y - 0.02, p.z - 0.02], [p.x + sx * 0.1, p.y + 0.05, p.z + 0.02], [p.x + sx * 0.17, p.y + 0.17, p.z + 0.03], [p.x + sx * 0.13, p.y + 0.31, p.z - 0.01], [p.x + sx * 0.06, p.y + 0.4, p.z - 0.05]];
      const broken = sx > 0;
      const pts = broken ? whole.slice(0, 4) : whole;
      const run = [[0, rgb('#2c2a3d')], [0.55, rgb('#5a5670')], [1, broken ? rgb('#d9d2c0') : rgb('#b7b0b4')]] as const;
      const top = broken ? 0.52 : 0.94;
      f.as('leather', () => tube(f, 'head', plain ? [pts[0]!, pts[2]!, pts[pts.length - 1]!] : pts, (q) => (0.056 * (1 - top * q)) * (plain ? 1 : 1 + 0.11 * Math.abs(Math.sin(q * (broken ? 11 : 15)))), plain ? 3 : 16, plain ? 3 : 7, run));
      if (broken && !plain) {
        const q = pts[3]!;
        f.spike('head', 0.05, 0.04, 0.036, 'cream', q[0] - 0.004, q[1] - 0.004, q[2] - 0.004, { hex: '#e6dfcd', rz: 0.35, rx: -0.3 });
      }
      spark(f, 'head', sx < 0 ? 91 : 92, p.x + sx * 0.22, p.y + 0.3, p.z + 0.05);
    }
    if (plain) { pin(f, oval(0.05, 0.05, 4), 'night', 0, 0.075 * ky, { out: 0.034 }); return; }
    f.as('skin', () => {
      tint(f, '#14121f', () => pin(f, oval(0.062, 0.076, 10), 'night', 0, 0.072 * ky, { out: 0.036 }));
      // a crack from the chip
      scratch(f, [e(0.215, 0.33), e(0.18, 0.345), e(0.165, 0.315), e(0.135, 0.31), e(0.125, 0.27)], 0.0042, '#4b4657', lift);
    });
    thong(f, 0.25 * kx, ey + 0.05, ey + 0.015);
  },
};

// ---------- shoes ----------
export const shoes: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // the court dancer: magenta silk with gold piping and a stitched jewel, a toe that is part of the shoe: it narrows, rises and ends in a small golden curl with a bell
  gilded_slippers: (f, _a, b) => {
    const k = f.P.legW / 2;
    const from = f.pieces.length;
    f.as('silk', () => boots(f, b, { shaft: 0.105, sole: 'outline', soleH: 0.018, rim: 0.012, cuff: 'gold', cuffOut: 0.018, cuffH: 0.026, high: 0.07, round: true }));
    for (const p of f.pieces.slice(from)) if (p.color === 'outline' || p.color === 'gold') { p.hex = p.color === 'gold' ? GOLD : '#c58a2e'; p.tex = p.color === 'gold' ? 'seam' : p.tex; }
    const splay = 0.29;
    for (const s of SIDES) {
      const sx = sideOf(s);
      const bone = `shin${s}` as const;
      const y = -shinLen(f);
      const z = k - 0.01;
      const out = (d: number, yy: number): Point => [sx * (Math.sin(splay) * d), y + yy, z + Math.cos(splay) * d];
      // the silk nose of the shoe, as wide as the shoe where it starts, then the golden curl it runs into, one line
      const way: Point[] = [out(-0.03, 0.064), out(0.07, 0.06), out(0.18, 0.046), out(0.295, 0.042), out(0.38, 0.07), out(0.376, 0.132), out(0.312, 0.15), out(0.292, 0.118)];
      const thick = (q: number): number => 0.064 * (1 - q) ** 0.85 + 0.011;
      const line = new THREE.CatmullRomCurve3(way.map((p) => V(...p)));
      const part = (a: number, e: number, n: number): Point[] => Array.from({ length: n }, (_, i) => line.getPoint(a + ((e - a) * i) / (n - 1)).toArray() as unknown as Point);
      const cut = 0.5;
      f.as('silk', () => f.add(bone, cordGeo(part(0, cut + 0.004, 6), (q) => thick(q * cut), { seg: steps(f, 8, 3), sides: steps(f, 10, 5), size: 0.3, wide: 1.12, shade: (q) => 0.94 + 0.06 * q }), b, 0, 0, 0));
      f.as('skin', () => f.add(bone, cordGeo(part(cut, 1, 9), (q) => thick(cut + q * (1 - cut)) + 0.012 * Math.max(0, 1 - q * 5), { seg: steps(f, 14, 5), sides: steps(f, 8, 4), size: 0.3 }), 'gold', 0, 0, 0, { hex: '#f0bb48', kind: M }));
      const e = way[way.length - 1]!;
      f.add(bone, bell(0.022, rich(f)), 'gold', e[0], e[1] - 0.02, e[2], { kind: M, hex: '#f6cf63' });
      // a cut stone in a gold setting on the instep, gold beads down from it
      const at = (d: number, yy: number, px = 0): THREE.Vector3 => V(sx * (Math.sin(splay) * d) + px, y + yy, z + Math.cos(splay) * d);
      const n = V(sx * 0.2, 0.9, 0.35);
      if (rich(f)) place(f, bone, raised([[0, -0.036], [0.03, 0], [0, 0.036], [-0.03, 0]], 0.012, 0.004, 0.8), 'gold', at(0.052, 0.121), n, { kind: M });
      place(f, bone, raised([[0, -0.024], [0.019, 0], [0, 0.024], [-0.019, 0]], 0.022, 0.008, 0.7), 'cyan', at(0.056, 0.128), n);
      spark(f, bone, 40 + (sx > 0 ? 1 : 0), sx * 0.1, y + 0.24, z + 0.26, 0.045);
    }
  },
};
