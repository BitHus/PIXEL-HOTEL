// The BOTTOMS, one builder per id (shared/data/clothing.json), cut from the shells of garments.ts. REMADE 24 DEC (see clothes.ts).
import type { PaletteName } from '@pixel-hotel/shared';
import { ramp4, type Look } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { blade, button, inside, patch, raised, ringPoint, sew, shell, type Paint, type Ring } from './clothKit.ts';
import { fixedRamp, glint, leafRow } from './clothes.ts';
import { flatPoly } from './shapes.ts';
import { belt, floorY, legs, seat, shinLen, SIDES, sideOf, skinLegs, skirt, thighLen, trousers } from './garments.ts';

type F = BlockyBuilder;
type Part = (f: F, L: Look) => void;
const PI = Math.PI;

/** Socks: a pale band between a bare knee and the boot. */
function socks(f: F, c: PaletteName, top = 0.15): void {
  const y = -shinLen(f);
  const a = f.P.legW / 2;
  const low = Math.max(0.08, f.bootTop - 0.025); // it ends just inside the boot
  top = Math.max(top, low + 0.055);
  for (const s of SIDES) shell(f, `shin${s}`, [{ y: y + top, rx: a - 0.02, rz: a - 0.01, sh: 0.8 }, { y: y + top - 0.003, rx: a + 0.002, rz: a + 0.01 }, { y: y + low, rx: a - 0.004, rz: a + 0.004, sh: 0.86 }], c, { cols: 8, turn: 0.5 });
}
/** The front rings of a trouser leg on the shin bone (to sew a patch on). */
const shinRings = (f: F, grow: number): Ring[] => {
  const a = f.P.legW / 2 + grow;
  return [{ y: 0.04, rx: a, rz: a + 0.01 }, { y: -shinLen(f) + 0.05, rx: a, rz: a + 0.01 }];
};

const LONG_TOPS: ReadonlySet<string> = new Set(['tunic', 'smock', 'patch_coat', 'kirtle', 'ember_robe', 'monk_robe']);
export const BOTTOMS: Record<string, Part> = {
  // EI-R1: the bound linen drawers (an empty bottoms): short undyed sand legs over bare shins
  linen: (f, L) => {
    seat(f, 'sand');
    skinLegs(f, L.skin[1]);
    legs(f, 'sand', { up: 0.17, hem: 0.012, cols: 8 });
  },
  trousers: (f, L) => {
    const B = L.legsColor;
    trousers(f, B[1], { knee: 0.004, hem: 0.006, up: 0.095, cuff: B[2], cuffH: 0.03 });
  },
  // sheet: short wide legs with a turned hem over bare knees
  shorts: (f, L) => {
    const B = L.legsColor;
    seat(f, B[1]);
    skinLegs(f, L.skin[1]);
    legs(f, B[1], { up: 0.172, thigh: 0.022, knee: 0.03, hem: 0.034, cuff: B[2], cuffH: 0.028 });
  },
  skirt: (f, L) => {
    const B = L.legsColor;
    skinLegs(f, L.skin[1], L.skin[1], -0.035);
    skirt(f, B[1], { up: 0.12, out: 0.12, folds: 10, depth: 0.03, trim: B[2], trimH: 0.03 });
    shell(f, 'hips', [{ y: 0.055, rx: f.P.torsoW / 2 - 0.01, rz: f.P.torsoD / 2 - 0.01 }, { y: 0.02, rx: f.P.torsoW / 2 + 0.01, rz: f.P.torsoD / 2 + 0.01, sh: 0.9 }], B[2], { cols: 12, turn: 0.5 });
  },
  // trousers with big sewn-on patches: one knee, the other shin, the seat
  patched: (f, L) => {
    const B = L.legsColor;
    trousers(f, B[1], { knee: 0.012, hem: 0.01, up: 0.09, thigh: 0.006, cuff: B[0] === B[1] ? B[2] : B[0], cuffH: 0.032 });
    const r = shinRings(f, 0.012);
    const other = (c: PaletteName, alt: PaletteName): PaletteName => (B[1] === c ? alt : c);
    for (const [s, c, y, rz] of [['shinL', other('sand', 'crimson'), 0.0, 0.12], ['shinR', other('crimson', 'sky'), -0.01, -0.14]] as const) {
      sew(f, s, r, patch(0.115, 0.085, 0.012), c, 0, y, { rz });
      for (const k of [-1, 1]) sew(f, s, r, patch(0.012, 0.034, 0.006), 'cream', k * 0.03, y + 0.042, { rz, out: 0.012 });
      for (const k of [-1, 1]) sew(f, s, r, patch(0.034, 0.012, 0.006), 'cream', k * 0.057, y, { rz, out: 0.01 });
    }
    sew(f, 'hips', [{ y: 0.05, rx: f.P.torsoW / 2, rz: f.P.torsoD / 2 - 0.012 }, { y: -0.05, rx: f.P.torsoW / 2, rz: f.P.torsoD / 2 - 0.012 }, { y: -0.092, rx: f.P.torsoW / 2 - 0.03, rz: f.P.torsoD / 2 - 0.045 }], patch(0.12, 0.07, 0.012), other('sky', 'sand'), 0.08, -0.04, { dir: -1, rz: 0.1 });
  },
  // striped hose under a short pumpkin trunk of panes
  striped_hose: (f, L) => {
    const B = L.legsColor;
    const pale: PaletteName = B[1] === 'cream' || B[1] === 'white' ? 'navy' : 'cream';
    const a = f.P.legW / 2;
    const y = -shinLen(f);
    for (const s of SIDES) {
      const low = Math.max(0.07, f.bootTop - 0.025);
      const top = Math.max(0.17, low + 0.07);
      const r: Ring[] = [0, 0.22, 0.48, 0.74, 1].map((k, j) => ({ y: y + top + (low - top) * k, rx: a - 0.006, rz: a + 0.004, sh: j ? 1 : 0.8 }));
      shell(f, `shin${s}`, r, (_i, j) => (j % 2 ? B[1] : pale), { cols: 8, turn: 0.5 });
    }
    seat(f, B[2]);
    legs(f, (i) => (i % 2 ? pale : B[1]), { up: 0.17, thigh: 0.034, knee: 0.03, hem: 0.002, cuff: B[2], cuffH: 0.022, cols: 10 });
  },
  // wide soft legs gathered into a band over the boot, a drawstring
  baggy: (f, L) => {
    const B = L.legsColor;
    trousers(f, B[1], { thigh: 0.05, knee: 0.056, hem: 0.004, up: 0.085, cuff: B[2], cuffH: 0.026 });
    for (const sx of [-1, 1]) f.add('hips', patch(0.022, 0.09, 0.012), 'cream', sx * 0.028, -0.05, f.P.torsoD / 2 + 0.004, { rz: sx * 0.24 });
  },
  // sheet: a bib with a pocket, buttoned straps crossing the back, side pockets, turned-up pale hems
  overalls: (f, L) => {
    const B = L.legsColor;
    const P = f.P;
    const h = P.torsoH;
    const W = P.torsoW / 2;
    const D = P.torsoD / 2;
    trousers(f, B[1], { thigh: 0.012, knee: 0.012, hem: 0.014, up: 0.085, cuff: B[0], cuffH: 0.04 });
    // waist and bib stand proud of whatever the top draws on the chest
    const g = 0.024;
    const t = P.taper;
    const w: Ring[] = [
      { y: h * 0.62, rx: (W + g) * 0.95, rz: (D + g) * 0.95, sh: 0.9 },
      { y: h * 0.6, rx: (W + g) * 0.96, rz: (D + g) * 0.97 },
      { y: h * 0.14, rx: W + g, rz: D + g },
      { y: 0.05, rx: W + g, rz: D + g },
      { y: -0.045, rx: W + 0.018, rz: D + 0.018, sh: 0.9 },
      { y: -0.085, rx: W - 0.02, rz: D - 0.02, sh: 0.7 },
    ];
    const half = [0.62, 0.64, 0.74];
    shell(f, 'chest', w.slice(0, 3), B[1], { cols: 6, arc: (j) => [-half[j]!, half[j]!], lip: [0.95, 0.03] });
    shell(f, 'chest', [{ ...w[2]!, rx: W + g - 0.02, rz: D + g - 0.02, y: h * 0.145, sh: 0.7 }, w[2]!, w[3]!, w[4]!, w[5]!], B[1], { cols: 12, turn: 0.5 });
    sew(f, 'chest', w, raised([[-0.065, 0.045], [-0.065, -0.025], [-0.04, -0.045], [0.04, -0.045], [0.065, -0.025], [0.065, 0.045]], 0.014, 0.01), B[2], 0, h * 0.36);
    sew(f, 'chest', w, patch(0.13, 0.014, 0.008), B[0], 0, h * 0.46, { out: 0.014 });
    const up: Ring[] = [{ y: h + 0.005, rx: W * t + 0.004, rz: D * t + 0.004 }, { y: h * 0.7, rx: W * (t + 0.045) + 0.004, rz: D * (t + 0.05) + 0.004 }, { y: h * 0.28, rx: W + 0.004, rz: D + 0.004 }, { y: 0, rx: W + 0.012, rz: D + 0.012 }];
    for (const sx of [-1, 1]) {
      sew(f, 'chest', up, patch(0.048, h * 0.42, 0.02), B[1], sx * 0.115, h * 0.78, { rz: -sx * 0.05 });
      for (const [x, y] of [[0.105, h * 0.8], [0.055, h * 0.36]] as const) sew(f, 'chest', up, patch(0.048, h * 0.5, 0.02), B[1], sx * x, y, { dir: -1, rz: sx * 0.27 });
      sew(f, 'chest', w, button(0.028), 'gold', sx * 0.108, h * 0.56, { out: 0.02, kind: 'metal' });
      sew(f, 'chest', w, patch(0.075, 0.06, 0.016), B[2], sx * 0.165, -0.01, { rz: sx * 0.06 });
    }
  },
  // rare, SHEEN. Sheet: a deep pleated tartan, a broad belt with a brass buckle and a leather strap end, wool socks. The plaid's loose
  // end hangs off the right hip past the hem (the outline), pinned with a bright brooch.
  kilt: (f, L) => {
    const [B, acc] = fixedRamp('kilt', 'pine');
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    skinLegs(f, L.skin[1], L.skin[1], -0.03);
    socks(f, 'cream', 0.14);
    const y0 = 0.03;
    const y1 = floorY(f) + 0.13;
    const H = y0 - y1;
    const cut = [0, 0.3, 0.42, 0.66, 0.78, 1];
    const at = (k: number): { rx: number; rz: number } => ({ rx: W + 0.14 * k ** 1.2, rz: D + 0.125 * k ** 1.1 });
    const r: Ring[] = [...cut.map((k, j): Ring => ({ y: y0 - H * k, ...at(k), fold: 0.03 * Math.min(1, k * 1.6), sh: j ? 1 : 0.8 })), ...inside({ y: y1 + 0.006, rx: W + 0.11, rz: D + 0.095, fold: 0.03, sh: 0.45 }, 0.0)];
    // the check: gold-green lines down every other pleat, two crimson bands round, bright where they cross
    shell(f, 'skirt', r, (i, j) => (j >= 5 ? 'outline' : j === 1 ? (i % 4 === 0 ? 'butter' : 'gold') : j === 3 ? (i % 4 === 0 ? 'gold' : acc) : i % 4 === 0 ? 'green' : i % 4 === 2 ? B[2] : 'forest'), { folds: 12, crease: 0.76 });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.12);
    // the loose end of the plaid with a gold fringe line
    const px = W + 0.075;
    const end: Ring[] = [
      { y: 0.05, rx: 0.02, rz: 0.075, x: px - 0.07 },
      { y: -0.05, rx: 0.026, rz: 0.1, x: px + 0.0 },
      { y: -0.17, rx: 0.026, rz: 0.115, x: px + 0.055 },
      { y: -0.2, rx: 0.026, rz: 0.118, x: px + 0.066 },
      { y: -0.235, rx: 0.02, rz: 0.12, x: px + 0.076, sh: 0.9 },
      { y: -0.23, rx: 0.004, rz: 0.1, x: px + 0.072, sh: 0.4 },
    ];
    shell(f, 'skirt', end, ['forest', 'forest', acc, 'gold', 'outline'], { cols: 4, turn: 0.5 });
    belt(f, 'walnut', 'gold', 'sheen', { h: 0.07, size: 0.056, grow: 0.024 });
    f.add('skirt', button(0.05, 0.03, 8), 'silver', W + 0.02, 0.03, 0.09, { ry: 0.9, kind: 'sheen' });
    sew(f, 'skirt', r, patch(0.045, 0.12, 0.016), 'walnut', 0.115, -0.075, { rz: 0.12 });
  },
  // rare, SHEEN. Sheet: huge soft knee breeches gathered at the waist and into a band under the knee, a gold rosette on each band, hose
  // and buckled garter ends standing out past the legs
  breeches: (f, L) => {
    const [, acc] = fixedRamp('breeches', 'cream');
    const B = ramp4('oak');
    // under a tunic or smock the balloons are pressed flat (they would stand through its skirt)
    const k = LONG_TOPS.has(L.top) ? 0 : 1;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const T = thighLen(f);
    const a = f.P.legW / 2;
    shell(f, 'hips', [{ y: 0.055, rx: W - 0.01, rz: D - 0.01 }, { y: 0.02, rx: W + 0.012, rz: D + 0.01 }, { y: -0.03, rx: W + 0.022, rz: D + 0.024 }, { y: -0.09, rx: W - 0.02, rz: D - 0.02, sh: 0.72 }, { y: -0.1, rx: 0.03, rz: 0.03, sh: 0.5 }], [B[2], B[1], B[1], B[1]], { cols: 12, turn: 0.5 });
    for (const s of SIDES) {
      const sx = sideOf(s);
      const r: Ring[] = [
        { y: 0.02, rx: a + 0.02 * k, rz: a + 0.04 * k, x: sx * 0.03 * k, sh: 0.86 },
        { y: -T * 0.35, rx: a + 0.075 * k, rz: a + 0.075 * k, x: sx * 0.055 * k, fold: 0.018 },
        { y: -T * 0.95, rx: a + 0.082 * k, rz: a + 0.08 * k, x: sx * 0.058 * k, fold: 0.02, w: 0.7 },
        { y: -T - 0.03, rx: a + 0.012, rz: a + 0.018, x: sx * 0.006, w: 1, fold: 0.008, sh: 0.62 },
        { y: -T - 0.034, rx: a + 0.024, rz: a + 0.03, w: 1 },
        { y: -T - 0.064, rx: a + 0.022, rz: a + 0.028, w: 1, sh: 0.86 },
        { y: -T - 0.064, rx: a - 0.01, rz: a - 0.01, w: 1, sh: 0.5 },
      ];
      shell(f, `thigh${s}`, r, [B[1], B[1], B[1], acc, acc, 'outline'], { folds: 7, crease: 0.88, bone2: `shin${s}` });
      // the garter: a gold rosette and two ribbon ends on the outer side
      const gx = sx * (a + 0.034);
      f.add(`shin${s}`, button(0.036, 0.026, 8), 'gold', gx, -0.048, 0.03, { ry: sx * 1.2, kind: 'sheen' });
      for (const k of [0, 1]) f.add(`shin${s}`, blade(0.05, 0.085, 0.012, 1, 0.75), 'crimson', gx, -0.045, 0.034 - k * 0.024, { rz: -sx * (2.75 + k * 0.3), ry: sx * 0.6 });
    }
    socks(f, 'cream', 0.1);
    for (const y of [-0.005, -0.045]) f.add('hips', button(0.018), 'gold', 0, y, D + 0.022, { kind: 'sheen' });
  },
  // ultra rare, TWINKLE. Sheet: a night-blue overskirt that opens in front over pale silk, falling in deep scallops edged with gold, violet
  // toward the hem, little stars on it. Motion: the bell sways. Glints: two on the bell, two loose stars beside it.
  moonweave: (f, L) => {
    const [B, acc] = fixedRamp('moonweave', 'silver');
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    skinLegs(f, L.skin[1], L.skin[1], -0.035);
    // the silk under it
    skirt(f, B[1], { up: 0.03, out: 0.17, outZ: 0.17, folds: 10, depth: 0.028, trim: 'white', trimH: 0.03, grow: -0.004 });
    const y0 = 0.045;
    const y1 = floorY(f) + 0.045;
    const H = y0 - y1;
    const at = (k: number): { rx: number; rz: number } => ({ rx: W + 0.012 + 0.235 * k ** 1.25, rz: D + 0.012 + 0.2 * k ** 1.15 });
    const scallop = (th: number): { dy: number } => ({ dy: 0.055 * Math.cos(th * 5) + 0.03 * Math.cos(th) });
    const r: Ring[] = [
      { y: y0, ...at(0), sh: 0.85 },
      { y: y0 - H * 0.34, ...at(0.34), fold: 0.012 },
      { y: y0 - H * 0.62, ...at(0.62), fold: 0.024, at: (th) => ({ dy: scallop(th).dy * 0.5 }) },
      { y: y1 + 0.045, ...at(0.88), fold: 0.03, at: scallop },
      { y: y1, ...at(1), fold: 0.034, at: scallop },
      ...inside({ y: y1 + 0.01, rx: at(1).rx - 0.035, rz: at(1).rz - 0.035, fold: 0.034, sh: 0.6, at: scallop }, 0.0),
    ];
    const g = [0.16, 0.36, 0.56, 0.72, 0.78, 0.78, 0.4];
    const gold: Paint = ['gold', 'metal'];
    const n = 20;
    shell(f, 'skirt', r, (i, j) => (i < 0 || i >= n ? 'plum' : j === 3 || ((i === 0 || i === n - 1) && j < 4) ? gold : j < 2 ? 'navy' : 'plum'), { folds: n / 2, arc: (j) => [g[j]!, PI * 2 - g[j]!], lip: [0.95, 0.03], crease: 0.82 });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.2);
    shell(f, 'skirt', [{ y: 0.065, rx: W, rz: D, sh: 0.8 }, { y: 0.06, rx: W + 0.03, rz: D + 0.03 }, { y: 0.018, rx: W + 0.042, rz: D + 0.042, sh: 0.9 }], gold, { cols: 12, turn: 0.5 });
    f.add('skirt', raised([[0, -0.07], [0.04, 0], [0, 0.05], [-0.04, 0]], 0.03, 0.014, 0.8), 'cyan', 0, 0.03, D + 0.044, { kind: 'glow' });
    // stars sewn on the night cloth, front quarters and back
    for (const [a, k, s] of [[1.0, 0.55, 0.03], [-1.05, 0.42, 0.024], [2.5, 0.5, 0.03], [-2.7, 0.62, 0.024], [PI, 0.36, 0.026]] as const) {
      const p = ringPoint({ y: y0 - H * k, ...at(k) }, a);
      f.add('skirt', flatPoly([[0, -s], [s * 0.3, -s * 0.3], [s, 0], [s * 0.3, s * 0.3], [0, s], [-s * 0.3, s * 0.3], [-s, 0], [-s * 0.3, -s * 0.3]]), 'white', p.x * 1.05, p.y, p.z * 1.05, { ry: a, kind: 'glow' });
    }
    glint(f, 'skirt', 'cyan', 0.06, 0.21, -(W + 0.16), y0 - H * 0.5, D + 0.02);
    glint(f, 'skirt', 'cyan', 0.055, 0.64, W + 0.14, y0 - H * 0.55, -D - 0.06);
    glint(f, 'skirt', 'white', 0.075, 0.38, -(W + 0.36), y0 - H * 0.42, 0.04);
    glint(f, 'skirt', 'cyan', 0.06, 0.9, W + 0.38, y0 - H * 0.2, -0.05);
  },
  // a wide bell to just above the shoes in deep soft folds, a broad waistband with a little bow, a pale hem
  bell_skirt: (f, L) => {
    const B = L.legsColor;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    skinLegs(f, L.skin[1], L.skin[1], -0.035);
    skirt(f, B[1], { up: 0.05, out: 0.2, outZ: 0.17, folds: 12, depth: 0.036, trim: B[0], trimH: 0.05 });
    shell(f, 'hips', [{ y: 0.062, rx: W - 0.005, rz: D - 0.005, sh: 0.8 }, { y: 0.056, rx: W + 0.02, rz: D + 0.02 }, { y: 0.0, rx: W + 0.036, rz: D + 0.036, sh: 0.9 }], B[2], { cols: 12, turn: 0.5 });
    for (const s of [-1, 1]) f.add('hips', raised([[0, -0.012], [0.07, -0.035], [0.07, 0.035], [0, 0.012]], 0.024, 0.01), B[0], 0, 0.03, D + 0.03, { rz: s < 0 ? PI : 0 });
  },
  // Greenfinger, rare, SHEEN: forest leggings wound with lime vines, a skirt of big leaves standing out round the hips, a gold seed pod
  vine_wrap: (f) => {
    const [B, acc] = fixedRamp('vine_wrap', 'forest');
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    trousers(f, B[1], { knee: 0.004, hem: 0.004, up: 0.08 });
    const a = f.P.legW / 2 + 0.014;
    for (const s of SIDES) {
      const sx = sideOf(s);
      for (const [y, k] of [[0.0, 1], [-0.045, 1]] as const) shell(f, `shin${s}`, [{ y: y + 0.012, rx: a, rz: a + 0.01, at: (th) => ({ dy: Math.sin(th) * 0.03 * sx * k }) }, { y: y - 0.012, rx: a, rz: a + 0.01, sh: 0.8, at: (th) => ({ dy: Math.sin(th) * 0.03 * sx * k }) }], acc, { cols: 8, turn: 0.5 });
      f.add(`shin${s}`, blade(0.07, 0.1, 0.014), acc, sx * 0.05, -0.02, a + 0.012, { rz: -sx * 0.9 });
    }
    const q: Ring[] = [{ y: 0.05, rx: W, rz: D }, { y: -0.1, rx: W + 0.05, rz: D + 0.05 }];
    leafRow(f, 'skirt', q, -0.005, 9, 0.17, 0.2, [B[2], B[1]], 0.5, 0.6);
    leafRow(f, 'skirt', q, 0.03, 9, 0.16, 0.2, [acc, 'green'], 0, 0.78);
    shell(f, 'hips', [{ y: 0.062, rx: W, rz: D, sh: 0.8 }, { y: 0.056, rx: W + 0.02, rz: D + 0.02 }, { y: 0.024, rx: W + 0.022, rz: D + 0.022, sh: 0.86 }], B[3], { cols: 10, turn: 0.5 });
    f.ball('hips', 0.04, 'gold', 0, 0.035, D + 0.03, 1.25, 0.9, 0.8, 1, { kind: 'sheen' });
  },
};
