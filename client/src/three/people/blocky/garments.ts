// GARMENT PIECES (artist 24 Dec): the shirts, sleeves, skirts, trouser legs, belts and boots every top and bottoms is cut from, as soft
// shells (clothKit.ts) sized from the doll's Proportions. Heights: chest, hips + 0.02 and skirt share one space at rest (0 = the
// waist, the floor = -(hipY + 0.02)); an arm hangs down from 0 at the shoulder.
import type { PaletteName } from '@pixel-hotel/shared';
import type { MatKind } from '../rig3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { button, inside, patch, raised, ringAt, ringPoint, type Paint, type Ring, sew, shell } from './clothKit.ts';

type F = BlockyBuilder;
export const SIDES = ['L', 'R'] as const;
export const sideOf = (s: 'L' | 'R'): 1 | -1 => (s === 'L' ? -1 : 1);

export const thighLen = (f: F): number => (f.P.hipY - 0.02) * 0.47;
export const shinLen = (f: F): number => f.P.hipY - 0.02 - thighLen(f);
/** The floor in chest / skirt space. */
export const floorY = (f: F): number => -(f.P.hipY + 0.02);

// ---------- shirts ----------
export interface BodyOpts {
  grow?: number;
  /** How low the hem hangs (0 = the waist; default a little under it) and how far it stands out there. */
  low?: number;
  flare?: number;
}
/** The rings of a shirt body: neck, shoulders, chest, belly, hem and the hem's turned-in edge (its thickness). */
export function bodyRings(f: F, o: BodyOpts = {}): Ring[] {
  const { torsoH: h, taper: t } = f.P;
  const g = o.grow ?? 0;
  const W = f.P.torsoW / 2 + g;
  const D = f.P.torsoD / 2 + g;
  // tucked into a skirt or waistband (builder.tuck): the hem ends inside it
  const low = f.tuck ? Math.max(0, o.low ?? 0) : o.low ?? -0.045;
  const fl = f.tuck ? -0.004 : o.flare ?? 0.014;
  return [
    { y: h + 0.004, rx: W * 0.62, rz: D * 0.7, sh: 0.66 },
    { y: h - 0.028, rx: W * t * 0.97, rz: D * t * 0.95, sh: 0.86 },
    { y: h * 0.7, rx: W * (t + 0.045), rz: D * (t + 0.05) },
    { y: h * 0.28, rx: W, rz: D },
    { y: low, rx: W + fl, rz: D + fl, sh: 0.88 },
    { y: low - 0.004, rx: W - 0.02, rz: D - 0.02, sh: 0.5 },
  ];
}
/** A shirt body in one colour (or one paint per strip); returns its rings, to sew details on. */
export function body(f: F, paint: Paint | readonly Paint[] | ((i: number, j: number) => Paint), o: BodyOpts = {}, cols = 12): Ring[] {
  const r = bodyRings(f, o);
  shell(f, 'chest', r, paint, { cols, turn: 0.5 });
  return r;
}
/** A skin-coloured (or shirt-coloured) V at the throat with a rolled edge; `deep` = how far down it runs. */
export function vNeck(f: F, r: readonly Ring[], c: PaletteName, deep = 0.12, wide = 0.075): void {
  const h = f.P.torsoH;
  const y = h - 0.02 - deep / 2;
  sew(f, 'chest', r, raised([[0, -deep / 2], [wide, deep / 2], [-wide, deep / 2]], 0.004, 0.004, 1), c, 0, y, { out: 0.006 });
}
/** Crossed laces down the front (n crosses between y0 and y1). */
export function laces(f: F, r: readonly Ring[], c: PaletteName, y0: number, y1: number, n: number, w = 0.075): void {
  const step = (y1 - y0) / n;
  for (let i = 0; i < n; i++) for (const d of [1, -1]) sew(f, 'chest', r, patch(Math.hypot(w, step), 0.016, 0.01), c, 0, y0 + step * (i + 0.5), { out: 0.014, rz: d * Math.atan2(step, w) });
}
/** The little tied string of the shirts: two loops and two ends. */
export function tie(f: F, r: readonly Ring[], c: PaletteName, y: number, s = 1): void {
  for (const sx of [-1, 1]) {
    sew(f, 'chest', r, raised([[-0.03 * s, -0.012 * s], [0.03 * s, -0.018 * s], [0.03 * s, 0.018 * s], [-0.03 * s, 0.012 * s]], 0.012, 0.006), c, sx * 0.03 * s, y + 0.006 * s, { out: 0.012, rz: sx * 0.35 });
    sew(f, 'chest', r, patch(0.016 * s, 0.075 * s, 0.01), c, sx * 0.022 * s, y - 0.04 * s, { out: 0.012, rz: sx * 0.35 });
  }
}
export function buttons(f: F, r: readonly Ring[], c: PaletteName, x: number, ys: readonly number[], size = 0.026, kind: MatKind = 'metal', dir: 1 | -1 = 1): void {
  for (const y of ys) sew(f, 'chest', r, button(size), c, x, y, { out: 0.006, kind, dir });
}

// ---------- sleeves ----------
export interface SleeveOpts {
  /** How full the lower sleeve is before the cuff gathers it (0 = straight). */
  puff?: number;
  cuff?: PaletteName;
  cuffKind?: MatKind;
  wide?: number;
}
/** Long sleeves in one piece from the shoulder over the elbow to a gathered cuff. */
export function longSleeves(f: F, paint: Paint | ((i: number, j: number, s: 'L' | 'R') => Paint), o: SleeveOpts = {}, sides: readonly ('L' | 'R')[] = SIDES): void {
  const a = f.P.armW / 2 + (o.wide ?? 0);
  const u = f.P.upper;
  const wr = -(u + f.P.fore);
  const p = o.puff ?? 0.012;
  for (const s of sides) {
    const sx = sideOf(s);
    const r: Ring[] = [
      { y: 0.06, rx: a * 0.45, rz: a * 0.55, x: -sx * 0.02, sh: 0.88 },
      { y: 0.032, rx: a * 0.97, rz: a * 1.06, x: -sx * 0.006 },
      { y: -u * 0.55, rx: a + 0.01 + p * 0.4, rz: a + 0.014 + p * 0.4, w: 0.06 },
      { y: wr + 0.095, rx: a + 0.008 + p, rz: a + 0.012 + p, w: 0.85, sh: 0.96 },
      ...(o.cuff ? [{ y: wr + 0.06, rx: a + 0.002, rz: a + 0.006, w: 1, sh: 0.66 }, { y: wr + 0.056, rx: a + 0.012, rz: a + 0.016, w: 1 }] : []),
      { y: wr + 0.012, rx: a + 0.014, rz: a + 0.018, w: 1, sh: 0.9 },
      { y: wr + 0.012, rx: a - 0.02, rz: a - 0.02, w: 1, sh: 0.5 },
    ];
    const main = typeof paint === 'function' ? (i: number, j: number): Paint => paint(i, j, s) : (): Paint => paint;
    shell(f, `arm${s}`, r, (i, j) => (j >= 4 && o.cuff ? (o.cuffKind ? [o.cuff, o.cuffKind] : o.cuff) : main(i, j)), { cols: 8, turn: 0.5, bone2: `fore${s}` });
  }
}
/** The doll's bare arm under a short sleeve: its own two skin blocks. */
export function skinArms(f: F, skin: PaletteName, sides: readonly ('L' | 'R')[] = SIDES): void {
  const P = f.P;
  if (P.soft) {
    // DOLL D: one tube from a round shoulder over the elbow, a little fuller again at the wrist (the mitten sits in it)
    const a = P.armW / 2 - 0.006;
    const wr = -(P.upper + P.fore);
    for (const s of sides) {
      const sx = sideOf(s);
      f.bare(() => shell(f, `arm${s}`, [
        { y: 0.05, rx: a * 0.4, rz: a * 0.5, x: -sx * 0.02 },
        { y: 0.026, rx: a * 0.92, rz: a, x: -sx * 0.006 },
        { y: -P.upper * 0.6, rx: a, rz: a + 0.004, w: 0.1 },
        { y: -P.upper - 0.045, rx: a + 0.001, rz: a + 0.005, w: 0.85 },
        { y: wr + 0.012, rx: a + 0.004, rz: a + 0.008, w: 1 },
      ], skin, { cols: 8, turn: 0.5, bone2: `fore${s}` }));
    }
    return;
  }
  for (const s of SIDES) {
    f.bare(() => f.span(`arm${s}`, P.armW - 0.012, -P.upper - 0.02, -0.02, P.armW - 0.006, skin, 0, 0, { r: 0.034, flat: true }));
    f.bare(() => f.span(`fore${s}`, P.armW - 0.016, -P.fore + 0.005, 0.02, P.armW - 0.01, skin, 0, 0, { r: 0.034, flat: true }));
  }
}
/** Short sleeves over bare arms: `len` = share of the upper arm, a turned edge (`trim`) that stands a little off the arm. */
export function shortSleeves(f: F, paint: Paint | ((i: number, j: number) => Paint), skin: PaletteName, len = 0.75, trim?: PaletteName, puff = 0): void {
  const a = f.P.armW / 2;
  const low = -f.P.upper * len;
  skinArms(f, skin);
  for (const s of SIDES) {
    const sx = sideOf(s);
    const r: Ring[] = [
      { y: 0.06 + puff * 0.4, rx: a * 0.45 + puff * 0.6, rz: a * 0.55 + puff * 0.6, x: -sx * 0.02, sh: 0.88 },
      { y: 0.032 + puff * 0.2, rx: a * 0.97 + puff, rz: a * 1.06 + puff, x: -sx * 0.006 },
      { y: low + 0.03, rx: a + 0.018 + puff, rz: a + 0.022 + puff, sh: puff ? 0.94 : 1 },
      ...(trim || puff ? [{ y: low + 0.026, rx: a + 0.016, rz: a + 0.02, sh: 0.72 }, { y: low + 0.022, rx: a + 0.026, rz: a + 0.03 }] : []),
      { y: low, rx: a + 0.026, rz: a + 0.03, sh: 0.9 },
      { y: low, rx: a - 0.008, rz: a - 0.004, sh: 0.5 },
    ];
    const n = r.length - 1;
    shell(f, `arm${s}`, r, (i, j) => (trim && j >= n - 3 ? trim : typeof paint === 'function' ? paint(i, j) : paint), { cols: 8, turn: 0.5 });
  }
}

// ---------- skirts ----------
export interface SkirtOpts {
  /** Hem height above the floor, how far the hem stands out past the waist (side, front). */
  up: number;
  out: number;
  outZ?: number;
  folds?: number;
  depth?: number;
  trim?: PaletteName;
  trimKind?: MatKind;
  trimH?: number;
  top?: number;
  grow?: number;
  at?: (th: number) => { dy?: number; k?: number };
}
/** A skirt from the waist: close at the hips (the hands hang there), then swinging out in folds to the hem; it sways with the skirt
 *  bone. Returns its rings. */
export function skirt(f: F, paint: Paint | readonly Paint[] | ((i: number, j: number) => Paint), o: SkirtOpts): Ring[] {
  const W = f.P.torsoW / 2 + (o.grow ?? 0);
  const D = f.P.torsoD / 2 + (o.grow ?? 0);
  const y0 = o.top ?? 0.03;
  const y1 = floorY(f) + o.up;
  const oz = o.outZ ?? o.out * 0.85;
  const d = o.depth ?? 0.028;
  const th = o.trimH ?? 0.045;
  const H = y0 - y1;
  const at = (k: number): { rx: number; rz: number } => ({ rx: W + o.out * k ** 1.35, rz: D + oz * k ** 1.2 });
  const kt = 1 - th / H;
  const r: Ring[] = [
    { y: y0, rx: W - 0.012, rz: D - 0.012, sh: 0.8 },
    { y: y0 - H * 0.42, ...at(0.42), fold: d * 0.5 },
    ...(o.trim ? [{ y: y1 + th, ...at(kt), fold: d * kt, sh: 0.96, at: o.at }] : []),
    { y: y1, ...at(1), fold: d, sh: 0.9, at: o.at },
    ...inside({ y: y1 + 0.006, rx: W + o.out - 0.03, rz: D + oz - 0.03, fold: d, sh: 0.45, at: o.at }, y0 - 0.02),
  ];
  const trim: Paint = o.trim ? (o.trimKind ? [o.trim, o.trimKind] : o.trim) : null;
  const n = r.length - 1;
  shell(f, 'skirt', r, (i, j) => (o.trim && j === n - 3 ? trim : j === n - 2 && o.trim && !o.trimKind ? o.trim : typeof paint === 'function' ? paint(i, j) : Array.isArray(paint) && paint.length > 2 ? (paint as readonly Paint[])[Math.min(j, paint.length - 1)]! : (paint as Paint)), { folds: o.folds ?? 8 });
  f.hemFront = Math.max(f.hemFront ?? 0, D + oz);
  return r;
}

// ---------- belts ----------
/** A belt round the waist with a square buckle. */
export function belt(f: F, c: PaletteName, buckle: PaletteName = 'gold', kind: MatKind = 'metal', o: { y?: number; h?: number; grow?: number; size?: number } = {}): Ring[] {
  f.belted = true;
  const y = o.y ?? 0.012;
  const h = (o.h ?? 0.062) / 2;
  const W = f.P.torsoW / 2 + (o.grow ?? 0.02);
  const D = f.P.torsoD / 2 + (o.grow ?? 0.02);
  const r: Ring[] = [
    { y: y + h, rx: W - 0.024, rz: D - 0.024, sh: 0.7 },
    { y: y + h - 0.006, rx: W, rz: D },
    { y: y - h + 0.006, rx: W, rz: D, sh: 0.86 },
    { y: y - h, rx: W - 0.024, rz: D - 0.024, sh: 0.5 },
  ];
  shell(f, 'chest', r, c, { cols: 12, turn: 0.5 });
  const s = o.size ?? 0.05;
  for (const q of [raised([[-s, -s * 0.86], [s, -s * 0.86], [s, s * 0.86], [-s, s * 0.86]], 0.02, 0.012)]) sew(f, 'chest', r, q, buckle, 0, y, { out: 0.004, kind });
  sew(f, 'chest', r, patch(s * 1.05, s * 0.8, 0.004), c, 0, y, { out: 0.024 });
  sew(f, 'chest', r, patch(s * 0.95, 0.014, 0.008), buckle, s * 0.2, y, { out: 0.026, kind });
  return r;
}

// ---------- legs ----------
export interface LegOpts {
  /** How wide at the thigh, the knee and the hem (added to the bare half width). */
  thigh?: number;
  knee?: number;
  hem?: number;
  /** Where the leg ends above the floor. */
  up?: number;
  cuff?: PaletteName;
  cuffH?: number;
  cols?: number;
}
/** Trousers: a seat round the hips and two legs that bend with the knee, ending in a turned hem over the boot. */
export function trousers(f: F, paint: Paint | ((i: number, j: number, s: 'L' | 'R') => Paint), o: LegOpts = {}): void {
  seat(f, typeof paint === 'function' ? paint(0, 0, 'L') : paint);
  legs(f, paint, o);
}
export function seat(f: F, paint: Paint, grow = 0): void {
  const W = f.P.torsoW / 2 + grow;
  const D = f.P.torsoD / 2 + grow;
  shell(f, 'hips', [
    { y: 0.05, rx: W - 0.01, rz: D - 0.012 },
    { y: -0.05, rx: W - 0.006, rz: D - 0.01 },
    { y: -0.092, rx: W - 0.04, rz: D - 0.045, sh: 0.72 },
    { y: -0.1, rx: 0.03, rz: 0.03, sh: 0.55 },
  ], paint, { cols: 10, turn: 0.5 });
}
export function legs(f: F, paint: Paint | ((i: number, j: number, s: 'L' | 'R') => Paint), o: LegOpts = {}): Ring[] {
  const a = f.P.legW / 2;
  const T = thighLen(f);
  // a leg ends IN the boot: a high shaft shortens it (two cloths on one height would flicker)
  const y1 = -(f.P.hipY - 0.02) + Math.max(o.up ?? 0.085, f.bootTop - 0.02);
  const cu = o.cuffH ?? 0.035;
  const hem = a + (o.hem ?? 0.008);
  const ringsOf = (sx: number): Ring[] => [
    { y: 0.0, rx: a + (o.thigh ?? 0) * 0.7, rz: a + 0.02 + (o.thigh ?? 0), x: sx * (o.thigh ?? 0) * 0.35, sh: 0.86 },
    { y: -T * 0.62, rx: a + (o.thigh ?? 0), rz: a + 0.012 + (o.thigh ?? 0), x: sx * (o.thigh ?? 0) * 0.5, w: 0.25 },
    { y: Math.max(-T - 0.02, y1 + cu + 0.012), rx: a + (o.knee ?? 0.002), rz: a + 0.008 + (o.knee ?? 0.002), w: 0.85, sh: 0.94 },
    ...(o.cuff ? [{ y: y1 + cu, rx: hem - 0.012, rz: hem - 0.004, w: 1, sh: 0.66 }, { y: y1 + cu - 0.004, rx: hem + 0.008, rz: hem + 0.016, w: 1 }] : []),
    { y: y1, rx: hem + (o.cuff ? 0.01 : 0), rz: hem + 0.008 + (o.cuff ? 0.01 : 0), w: 1, sh: 0.84 },
    { y: y1 + 0.002, rx: a - 0.025, rz: a - 0.02, w: 1, sh: 0.45 },
  ];
  for (const s of SIDES) {
    const r = ringsOf(sideOf(s));
    const n = r.length - 1;
    shell(f, `thigh${s}`, r, (i, j) => (o.cuff && j >= n - 3 ? o.cuff : typeof paint === 'function' ? paint(i, j, s) : paint), { cols: o.cols ?? 8, turn: 0.5, bone2: `shin${s}` });
  }
  return ringsOf(1);
}
/** The doll's bare legs (its own skin blocks). */
export function skinLegs(f: F, thigh: PaletteName, shin: PaletteName = thigh, grow = -0.03): void {
  const w = f.P.legW + grow;
  if (f.P.soft) {
    // DOLL D: one tube from the hip over the knee into the boot
    const a = w / 2;
    const T = thighLen(f);
    const low = -(f.P.hipY - 0.02) + 0.05;
    for (const s of SIDES) {
      f.bare(() => shell(f, `thigh${s}`, [
        { y: 0.035, rx: a, rz: a + 0.008 },
        { y: -T * 0.6, rx: a, rz: a + 0.006, w: 0.12 },
        { y: -T - 0.04, rx: a - 0.002, rz: a + 0.002, w: 0.88 },
        { y: low, rx: a - 0.006, rz: a, w: 1 },
      ], thigh, { cols: 8, turn: 0.5, bone2: `shin${s}` }));
    }
    return;
  }
  for (const s of SIDES) {
    f.bare(() => f.span(`thigh${s}`, w, -thighLen(f) - 0.025, 0.035, w + 0.012, thigh, 0, 0, { r: 0.045, flat: true }));
    f.bare(() => f.span(`shin${s}`, w - 0.012, -shinLen(f) + 0.045, 0.025, w, shin, 0, 0, { r: 0.042, flat: true }));
  }
}

// ---------- boots ----------
export interface BootOpts {
  /** Shaft top above the floor. */
  shaft?: number;
  /** Extra width and extra toe length. */
  wide?: number;
  toe?: number;
  sole?: PaletteName;
  soleH?: number;
  /** Extra sole rim. */
  rim?: number;
  /** The shaft's own colour and a turned-down cuff at its top. */
  shaftC?: PaletteName;
  cuff?: PaletteName;
  cuffOut?: number;
  cuffH?: number;
  kind?: MatKind;
  toeC?: PaletteName;
  /** How high the toe is. */
  high?: number;
  /** A full round toe (one ring more) instead of a flat instep. */
  round?: boolean;
}
/** A round-toed boot in one shell: sole, foot, instep, shaft (and a cuff). Built from the top down. */
export function boots(f: F, c: PaletteName, o: BootOpts = {}, sides: readonly ('L' | 'R')[] = SIDES): Ring[] {
  f.bootTop = Math.max(f.bootTop, o.shaft ?? 0.115);
  const y = -shinLen(f);
  const a = f.P.legW / 2 + 0.004 + (o.wide ?? 0);
  const toe = o.toe ?? 0;
  const top = y + (o.shaft ?? 0.115);
  const sh = o.soleH ?? 0.022;
  const rim = o.rim ?? 0.006;
  const hi = o.high ?? 0.07;
  const cu = o.cuffH ?? 0.045;
  const co = o.cuffOut ?? 0.022;
  const zf = 0.036 + toe / 2;
  const lf = a + 0.04 + toe / 2;
  const r: Ring[] = [
    { y: top - 0.012, rx: a - 0.022, rz: a - 0.02, sh: 0.5 },
    ...(o.cuff
      ? [{ y: top + 0.004, rx: a + co * 0.6, rz: a + 0.004 + co * 0.6 }, { y: top - cu, rx: a + co, rz: a + 0.004 + co, sh: 0.9 }, { y: top - cu, rx: a, rz: a + 0.004, sh: 0.6 }]
      : [{ y: top, rx: a + 0.003, rz: a + 0.005 }]),
    { y: Math.min(top - 0.02, y + sh + hi + 0.012), rx: a, rz: a + 0.006, z: 0.004, sh: o.cuff ? 0.8 : 1 },
    ...(o.round ? [{ y: y + sh + hi * 0.86, rx: a + 0.002, rz: lf - 0.034, z: zf - 0.018 }] : []),
    { y: y + sh + hi * (o.round ? 0.55 : 0.62), rx: a + 0.006, rz: lf - (o.round ? 0.004 : 0.012), z: zf - 0.004 },
    { y: y + sh, rx: a + 0.006, rz: lf, z: zf, sh: 0.82 },
    { y: y + sh, rx: a + 0.006 + rim, rz: lf + rim, z: zf },
    { y, rx: a + 0.006 + rim, rz: lf - 0.002 + rim, z: zf, sh: 0.8 },
  ];
  const n = r.length - 1;
  const cN = o.cuff ? 3 : 0;
  const K = (p: PaletteName): Paint => (o.kind ? [p, o.kind] : p);
  // what is wider than half the room between the legs grows outward, so two boots stay two
  const room = f.P.legX - 0.007;
  for (const s of sides) shell(f, `shin${s}`, r.map((q) => ({ ...q, x: sideOf(s) * Math.max(0, q.rx - room) })), (_i, j) => (j >= n - 2 ? o.sole ?? 'outline' : o.cuff && j < cN ? o.cuff : j <= cN + (o.cuff ? 0 : 1) && o.shaftC ? K(o.shaftC) : K(c)), { cols: 8, turn: 0.5 });
  return r;
}

// ---------- capes, mantles and hoods ----------
/** Where the body's middle is in the cape bone's space (the bone sits just behind the shoulders). */
export const capeCz = (f: F): number => (f.P.torsoD * f.P.taper) / 2 + 0.025;
export interface CapeOpts {
  /** Hem height above the floor and how far it stands out past the body (sides, back). */
  up: number;
  out: number;
  back?: number;
  folds?: number;
  depth?: number;
  /** Half the arc it covers (radians from straight behind; past 1.3 it would lie over the arms). */
  arc?: number;
  c: Paint;
  lining: PaletteName;
  trim?: PaletteName;
  trimKind?: MatKind;
  trimH?: number;
  /** Colours of the strips above the trim, top to bottom (default all `c`). */
  strips?: readonly Paint[];
  /** Hem points: how much lower or higher the hem is at a column (0..1 along the arc). */
  hem?: (t: number) => number;
}
/** A cape hanging from the shoulders BEHIND the arms, on the cape bone (it lifts while walking): folds, a hem band, its own lining. */
export function cape(f: F, o: CapeOpts): Ring[] {
  const P = f.P;
  const top = 0.02;
  const y1 = floorY(f) + o.up - (P.torsoH - 0.03);
  const H = top - y1;
  const A = o.arc ?? 1.2;
  const cz = capeCz(f);
  const d = o.depth ?? 0.05;
  const sideW = P.torsoW / 2;
  const backD = (P.torsoD * P.taper) / 2;
  const n = o.strips?.length ?? 2;
  const kt = o.trim ? 1 - (o.trimH ?? 0.05) / H : 1;
  const hem = o.hem;
  // over a wide skirt the cape swings wider: the skirt stays under it
  const wide = f.hemFront === null ? 0 : f.hemFront - P.torsoD / 2;
  const out = Math.max(o.out, sideW * 0.05 + wide + d + 0.03);
  const back = Math.max(o.back ?? o.out * 0.7, P.torsoD / 2 - backD - 0.035 + wide + d + 0.03);
  const ring = (k: number, sh: number): Ring => ({
    y: top - H * k,
    rx: sideW * 0.95 + out * k ** 0.9,
    rz: backD + 0.035 + back * k,
    z: cz,
    e: 0.8,
    sh,
    fold: d * k,
    at: hem && k > 0.6 ? (th) => ({ dy: hem((th - (Math.PI - A)) / (2 * A)) }) : undefined,
  });
  const r: Ring[] = [{ y: top, rx: P.torsoW * 0.34, rz: backD * 0.8, z: cz, e: 0.8, sh: 0.7 }];
  for (let i = 0; i <= n; i++) r.push(ring(i === 0 ? 0.08 : (kt * i) / n, i === 0 ? 0.9 : 1));
  if (o.trim) r.push(ring(1, 0.92));
  const strips: Paint[] = [...(o.strips ? [o.strips[0]!, ...o.strips] : [o.c, o.c, o.c])];
  if (o.trim) strips.push(o.trimKind ? [o.trim, o.trimKind] : o.trim);
  const folds = o.folds ?? 4;
  const arc = (): readonly [number, number] => [Math.PI - A, Math.PI + A];
  shell(f, 'cape', r, (_i, j) => strips[j]!, { folds, arc, crease: 0.7 });
  const inner = r.slice(1).filter((_, j, a) => j === 0 || j === a.length - 1).map((q) => ({ ...q, rx: q.rx - 0.02, rz: q.rz - 0.02, y: q.y + 0.004, sh: 0.7 }));
  shell(f, 'cape', inner, o.lining, { folds, arc: () => [Math.PI + A, Math.PI - A], crease: 0.7 });
  return r;
}

/** A short mantle over the shoulders and the tops of the arms, open at the throat (gap in radians). */
export function mantle(f: F, c: Paint, o: { low?: number; out?: number; gap?: number; top?: number; trim?: PaletteName; trimKind?: MatKind; trimH?: number; cols?: number; dip?: number; lining?: PaletteName } = {}): Ring[] {
  const P = f.P;
  const h = P.torsoH;
  const low = o.low ?? h * 0.5;
  const out = o.out ?? 0.13;
  const W = P.torsoW / 2;
  const D = P.torsoD / 2;
  const dip = o.dip ?? 0;
  const at = dip ? (th: number) => ({ dy: -dip * Math.max(0, Math.abs(Math.cos(th)) - 0.35) }) : undefined;
  const tr = o.trimH ?? 0.035;
  const r: Ring[] = [
    { y: h + 0.02, rx: W * 0.7, rz: D * 0.78, sh: 0.7 },
    { y: h - 0.02, rx: W + out * (o.top ?? 0.45), rz: D + out * 0.3 },
    ...(o.trim ? [{ y: low + tr, rx: W + out * 0.96, rz: D + out * 0.75, at }] : []),
    { y: low, rx: W + out, rz: D + out * 0.8, sh: 0.92, at },
    { y: low + 0.012, rx: W + out - 0.05, rz: D + out * 0.8 - 0.05, sh: 0.45, at },
  ];
  const n = r.length - 1;
  const T: Paint = o.trim ? (o.trimKind ? [o.trim, o.trimKind] : o.trim) : null;
  const g = o.gap ?? 0.35;
  shell(f, 'chest', r, (i, j) => (o.trim && (j === n - 2) ? T : j === n - 1 ? o.lining ?? (typeof c === 'string' ? c : 'outline') : c), {
    cols: o.cols ?? 14,
    ...(g > 0 ? { arc: (j: number) => [g * (0.6 + (0.4 * j) / n), Math.PI * 2 - g * (0.6 + (0.4 * j) / n)] as const, lip: [0.9, 0.03] as const } : { turn: 0.5 }),
  });
  return r;
}

/** What closes a mantle at the throat: a bar from its one front edge to the other (`gap` as given to mantle), with a gold disc on each
 *  edge (`pair`). Gives the middle of the bar, for a jewel. */
export function clasp(f: F, r: readonly Ring[], gap: number, c: PaletteName, o: { y?: number; pair?: number; bar?: number; kind?: MatKind } = {}): { y: number; z: number } {
  const y = o.y ?? f.P.torsoH - 0.075;
  const n = r.length - 1;
  const j = Math.max(0, r.findIndex((q, i) => i < n && r[i + 1]!.y <= y));
  const k = j + (r[j]!.y - y) / Math.max(0.001, r[j]!.y - r[j + 1]!.y);
  const p = ringPoint(ringAt(r, y), gap * (0.6 + (0.4 * k) / n));
  if (o.pair) for (const sx of [-1, 1]) f.add('chest', button(o.pair, o.pair * 0.6, 8), c, sx * (p.x + o.pair * 0.4), y, p.z - 0.004, { rx: -0.2, ry: sx * 0.3, kind: o.kind ?? 'metal' });
  const h = o.bar ?? 0.02;
  f.box('chest', p.x * 2 + 0.02, h, h * 0.8, c, 0, y, p.z + 0.004, { s: 0, kind: o.kind ?? 'metal' });
  return { y, z: p.z + 0.004 + h * 0.4 };
}

/** A hood UP round the head: a soft dome to a point that leans back, an arched opening framing the face, a trimmed edge. */
export function hood(f: F, c: PaletteName, o: { trim: PaletteName; trimKind?: MatKind; peak?: number; peakBack?: number; low?: number; grow?: number }): Ring[] {
  const P = f.P;
  const t = P.headH + 0.005;
  const g = o.grow ?? 0.045;
  const W = P.headW / 2 + g;
  const D = P.headD / 2 + g;
  const pk = o.peak ?? 0.16;
  const pb = o.peakBack ?? 0.12;
  const e = 0.5;
  const r: Ring[] = [
    { y: t + pk, rx: 0.012, rz: 0.012, z: -pb - 0.06, e, sh: 1 },
    { y: t + pk * 0.55, rx: W * 0.36, rz: D * 0.44, z: -pb * 0.55, e: 0.85 },
    { y: t + 0.045, rx: W * 0.75, rz: D * 0.84, z: -0.02, e: 0.72 },
    { y: t - 0.085, rx: W * 0.965, rz: D * 1.05, z: 0.01, e: 0.56 },
    { y: t - 0.2, rx: W * 1.045, rz: D * 1.05, z: 0.0, e: 0.54 },
    { y: P.headH * 0.22, rx: W * 1.0, rz: D * 1.0, z: 0, e: 0.54, sh: 0.95 },
    { y: o.low ?? -0.03, rx: W * 0.74, rz: D * 0.76, z: 0, e: 0.66, sh: 0.8 },
  ];
  const gap = [-0.03, -0.03, -0.03, 0.1, 0.62, 0.8, 0.66];
  const T: Paint = o.trimKind ? [o.trim, o.trimKind] : o.trim;
  shell(f, 'head', r, (i, j) => (i < 0 || i >= 14 ? (j >= 2 ? 'outline' : null) : (i === 0 || i === 13) && j >= 2 ? T : c), {
    ts: [0, 0.035, 0.1, 0.18, 0.27, 0.36, 0.44, 0.5, 0.56, 0.64, 0.73, 0.82, 0.9, 0.965, 1],
    arc: (j) => [gap[j]!, Math.PI * 2 - gap[j]!],
    lip: [0.86, 0.06],
  });
  return r;
}
