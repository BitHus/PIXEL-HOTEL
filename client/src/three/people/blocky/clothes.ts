// Blocky clothes: the TOPS, one builder per top id (shared/data/clothing.json ids, unchanged) plus the role-only monk_robe.
// bottoms.ts and outers.ts hold the other two tables (exported from here too). Colours come from the Look's ramps
// [light, base, shade, deep] or the piece's fixed icon colours.
// REMADE 24 DEC (artist, owner: the clothes are the star; sheets Desktop\Bladen\clothes-daily and clothes-rare): every piece is cut
// from soft shells (clothKit.ts, garments.ts) with a real neckline, sleeves that bend, folds and a hem, instead of stacked blocks.
import { getClothing, type PaletteName } from '@pixel-hotel/shared';
import { ramp4, type Look, type Ramp4 } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { blade, bow, button, feather, inside, patch, raised, ringAt, ringPoint, sew, shell, type Paint, type Ring } from './clothKit.ts';
import { addDrapeBands } from './drape.ts';
import { belt, body, bodyRings, boots, buttons, cape, capeCz, clasp, floorY, hood, laces, longSleeves, mantle, shortSleeves, SIDES, skinArms, sideOf, skirt, tie, vNeck } from './garments.ts';
import { emberGeo, glintGeo } from './rarityFx.ts';
import * as THREE from 'three';

export { BOTTOMS } from './bottoms.ts';
export { buildWaistApron, capeSpec, OUTER } from './outers.ts';

type F = BlockyBuilder;
type Part = (f: F, L: Look) => void;
const PI = Math.PI;
/** A mantle lies over the shoulders: caps and leaves on them would come through its cloth. */
const mantled = (L: Look): boolean => L.outer === 'cloak' || ['short_cape', 'pearlscale_mantle', 'vigil_cloak', 'hearthkeeper_mantle'].includes(L.back ?? '');
/** A cape hangs down the back: a hem that stands out behind would come through it. */
const caped = (L: Look): boolean => mantled(L) || L.outer === 'fur_mantle' || L.back === 'pilgrim_cape';

/** Round-toed boots with a dark sole (look.shoes); doll D has real boots: a taller shaft with a rolled cuff and a full round toe. */
export function buildShoes(f: F, L: Look): void {
  if (f.P.soft) {
    boots(f, L.shoes[1], { sole: L.shoes[3], shaft: 0.165, cuff: L.shoes[1], cuffOut: 0.02, cuffH: 0.045, wide: 0.004, toe: 0.012, high: 0.082, soleH: 0.024, round: true });
    return;
  }
  boots(f, L.shoes[1], { sole: L.shoes[3] });
}

/** RARE AND UP HAVE FIXED DESIGN COLOURS (plan 5.2): the piece's own ramp (icon colour 1) and accent (icon colour 2), so a
 *  piece is known at a glance whatever colour the player picked. */
export const fixedRamp = (id: string, fb: PaletteName): [Ramp4, PaletteName] => {
  const c = getClothing(id)?.icon?.colors as PaletteName[] | undefined;
  return [ramp4(c?.[0] ?? fb), c?.[1] ?? fb];
};
/** A star glint (twinkle) on a bone: flashes on its own beat, seen from every side. */
export const glint = (f: F, bone: Parameters<F['add']>[0], c: PaletteName, size: number, seed: number, x: number, y: number, z: number): void => f.add(bone, glintGeo(size, seed), c, x, y, z, { kind: 'spark' });
/** A rising ember (radiant). */
const ember = (f: F, bone: Parameters<F['add']>[0], c: PaletteName, seed: number, x: number, y: number, z: number): void => f.add(bone, emberGeo(0.024, seed), c, x, y, z, { kind: 'ember' });
/** A cut gem: a raised diamond. */
const gem = (w: number, h: number, t = 0.03): THREE.BufferGeometry => raised([[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]], t, Math.min(w, h) * 0.24, 0.8);

/** Light cloth colours: a white piece on them would vanish. */
const LIGHT = new Set<PaletteName>(['white', 'cream', 'silver', 'butter', 'sand', 'cyan', 'rose', 'lime', 'skin']);

/** An open waistcoat over a shirt: the shell leaves a V at the front (`open` = how low the V ends, a share of the chest height). */
function waistcoat(f: F, c: Paint, o: { open?: number; low?: number; gap?: number; lining?: PaletteName; grow?: number; edge?: PaletteName } = {}): Ring[] {
  const h = f.P.torsoH;
  const V = h * (o.open ?? 0.42);
  const r = bodyRings(f, { grow: o.grow ?? 0.018, low: o.low ?? -0.03, flare: 0.012 });
  const cut: Ring[] = [r[0]!, r[1]!, r[2]!, { ...ringAt(r, V), y: V }, { ...r[4]!, y: r[4]!.y + 0.034 }, { ...r[4]!, at: (th) => ({ dy: Math.cos(th) > 0.9 ? -0.012 : 0 }) }, r[5]!];
  const gap = [0.75, 0.7, 0.42, 0.03, 0.03, o.gap ?? 0.12, o.gap ?? 0.12];
  shell(f, 'chest', cut, (i, _j) => (i < 0 || i >= 12 ? o.lining ?? 'outline' : o.edge && (i === 0 || i === 11) ? o.edge : c), {
    ts: [0, 0.03, 0.12, 0.21, 0.3, 0.4, 0.5, 0.6, 0.7, 0.79, 0.88, 0.97, 1],
    arc: (j) => [gap[j]!, PI * 2 - gap[j]!],
    lip: [0.97, 0.022],
  });
  return r;
}
/** The shirt front that shows in the V. */
function shirtFront(f: F, c: PaletteName, low = 0): Ring[] {
  const r = bodyRings(f, { grow: 0.002, low });
  shell(f, 'chest', r.slice(0, 5), c, { cols: 4, arc: () => [-0.95, 0.95] });
  return r;
}

// ---------- tops ----------
export const TOPS: Record<string, Part> = {
  // EI-R1: the bound LINEN UNDERCLOTHES (an empty top, look3d LINEN): a plain undyed sand vest with short sleeves, no trim, so a doll
  // is never naked and nothing about it looks like a piece you own.
  linen: (f, L) => {
    body(f, 'sand');
    shortSleeves(f, 'sand', L.skin[1], 0.45);
  },
  // 29 DEC (list of ugliest things: "bare, modern"): a linen work shirt: a slit at the throat drawn shut with a cord, wide sleeves with a turned hem
  t_shirt: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const r = body(f, T[1]);
    shortSleeves(f, T[1], L.skin[1], 0.85, T[2]);
    shell(f, 'chest', [{ ...r[1]!, y: r[1]!.y + 0.006, sh: 1 }, { ...r[1]!, y: r[1]!.y + 0.02, rx: r[1]!.rx * 0.72, rz: r[1]!.rz * 0.84, sh: 0.9 }].reverse(), T[2], { cols: 12, turn: 0.5 });
    vNeck(f, r, T[3], 0.12, 0.05);
    laces(f, r, LIGHT.has(T[1]) ? 'walnut' : 'cream', h - 0.115, h - 0.03, 1, 0.07);
    for (const sx of [-1, 1]) sew(f, 'chest', r, patch(0.016, 0.07, 0.01), LIGHT.has(T[1]) ? 'walnut' : 'cream', sx * 0.022, h - 0.165, { out: 0.006, rz: sx * 0.16 });
  },
  // sheet: a laced throat and full sleeves gathered at the wrist
  long_sleeve: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const r = body(f, T[1]);
    longSleeves(f, T[1], { puff: 0.02, cuff: T[2] });
    vNeck(f, r, T[3], 0.13, 0.06);
    laces(f, r, LIGHT.has(T[1]) ? 'walnut' : 'cream', h - 0.13, h - 0.03, 2, 0.075);
  },
  // sheet: a buttoned waistcoat over a cream shirt, pocket flaps, a strap with two buttons at the back
  vest: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    shirtFront(f, 'cream');
    longSleeves(f, 'cream', { puff: 0.022, cuff: 'cream' });
    const r = waistcoat(f, T[1], { edge: T[2], lining: T[3] });
    buttons(f, r, 'gold', 0, [h * 0.32, h * 0.12], 0.03);
    for (const sx of [-1, 1]) sew(f, 'chest', r, patch(0.095, 0.03, 0.014), T[2], sx * 0.135, h * 0.16, { rz: sx * 0.08 });
    sew(f, 'chest', r, patch(0.2, 0.05, 0.014), T[2], 0, h * 0.18, { dir: -1 });
    buttons(f, r, 'gold', -0.065, [h * 0.18], 0.02, 'metal', -1);
    buttons(f, r, 'gold', 0.065, [h * 0.18], 0.02, 'metal', -1);
  },
  // sheet: gathered at the neck, hanging wide in soft folds to the thigh, full sleeves, a tied string
  smock: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const y1 = floorY(f) + 0.155;
    const r: Ring[] = [
      { y: h + 0.01, rx: W * 0.64, rz: D * 0.74, sh: 0.72 },
      { y: h - 0.03, rx: W * 0.88, rz: D * 0.88, fold: 0.014, sh: 0.92 },
      { y: h * 0.52, rx: W + 0.006, rz: D + 0.012, fold: 0.014 },
      { y: 0, rx: W + 0.022, rz: D + 0.045, fold: 0.024, w: 0.5 },
      { y: y1, rx: W + 0.085, rz: D + 0.085, fold: 0.034, w: 1, sh: 0.92 },
      ...inside({ y: y1 + 0.006, rx: W + 0.055, rz: D + 0.055, fold: 0.034, w: 1, sh: 0.45 }, 0.0),
    ];
    shell(f, 'chest', r, T[1], { folds: 9, bone2: 'skirt', crease: 0.84 });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.085);
    longSleeves(f, T[1], { puff: 0.034, wide: 0.004, cuff: T[1] });
    tie(f, r, LIGHT.has(T[1]) ? 'walnut' : 'cream', h - 0.06, 1.15);
  },
  // sheet: broad stripes that run on over the sleeves
  striped_shirt: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const pale: PaletteName = LIGHT.has(T[1]) ? 'navy' : 'cream';
    const base = bodyRings(f);
    const cuts = [0.86, 0.68, 0.5, 0.32, 0.14, 0.0].map((k) => ringAt(base, h * k));
    const r = [base[0]!, base[1]!, ...cuts, base[4]!, base[5]!];
    shell(f, 'chest', r, (_i, j) => (j === 0 ? T[1] : j % 2 ? pale : T[1]), { cols: 12, turn: 0.5 });
    const a = f.P.armW / 2;
    const low = -f.P.upper * 1.05;
    for (const s of SIDES) {
      const sx = sideOf(s);
      const q: Ring[] = [
        { y: 0.06, rx: a * 0.45, rz: a * 0.55, x: -sx * 0.02, sh: 0.88 },
        { y: 0.03, rx: a, rz: a * 1.06, x: -sx * 0.006 },
        { y: -0.012, rx: a + 0.012, rz: a + 0.016 },
        { y: -0.056, rx: a + 0.018, rz: a + 0.022 },
        { y: -0.1, rx: a + 0.024, rz: a + 0.028 },
        { y: low, rx: a + 0.03, rz: a + 0.034, sh: 0.92 },
        { y: low, rx: a - 0.006, rz: a - 0.004, sh: 0.5 },
      ];
      if (f.P.soft) skinArms(f, L.skin[1], [s]);
      else f.bare(() => f.span(`fore${s}`, f.P.armW - 0.016, -f.P.fore + 0.005, 0.02, f.P.armW - 0.01, L.skin[1], 0, 0, { r: 0.034, flat: true }));
      shell(f, `arm${s}`, q, (_i, j) => (j < 1 ? T[1] : j % 2 ? T[1] : pale), { cols: 8, turn: 0.5 });
    }
  },
  // sheet: a laced bodice with broad straps over a cream chemise, a long gathered skirt with a cream hem
  kirtle: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const pale: PaletteName = LIGHT.has(T[1]) ? 'white' : 'cream';
    const inner = bodyRings(f, { low: 0 });
    shell(f, 'chest', inner.slice(0, 4), pale, { cols: 12, turn: 0.5 });
    shortSleeves(f, pale, L.skin[1], 1.0, pale, 0.012);
    // the bodice: cut low and square in front and at the back, up over the shoulders at the sides
    const b = bodyRings(f, { grow: 0.012, low: 0.0, flare: -0.004 });
    const top = (th: number): { dy: number } => ({ dy: Math.abs(Math.sin(th)) > 0.62 ? 0.085 : 0 });
    const bod: Ring[] = [{ ...ringAt(b, h * 0.72), sh: 0.7, at: top, rx: b[2]!.rx - 0.02, rz: b[2]!.rz - 0.014 }, { ...ringAt(b, h * 0.7), at: top }, b[3]!, b[4]!];
    shell(f, 'chest', bod, T[1], { cols: 16, turn: 0.5 });
    sew(f, 'chest', b, patch(0.1, h * 0.6, 0.006), T[3], 0, h * 0.36, { out: 0 });
    laces(f, b, pale, h * 0.12, h * 0.62, 3, 0.09);
    skirt(f, T[1], { up: 0.045, out: 0.13, outZ: 0.15, folds: 11, depth: 0.026, trim: pale, trimH: 0.034, top: 0.035, grow: 0.012 });
    f.belted = true;
  },
  // sheet: paned puff sleeves, gold piping, a skirt of tabs, a small standing collar
  doublet: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const pale: PaletteName = LIGHT.has(T[1]) ? 'white' : 'cream';
    const r = body(f, T[1], { grow: 0.012, low: 0.0, flare: -0.008 });
    // collar
    shell(f, 'chest', [{ y: h + 0.02, rx: r[1]!.rx * 0.78, rz: r[1]!.rz * 0.92, sh: 0.8 }, { y: h + 0.024, rx: r[1]!.rx * 0.86, rz: r[1]!.rz, sh: 1 }, { y: h - 0.03, rx: r[1]!.rx * 0.97, rz: r[1]!.rz * 1.03 }], ['gold', T[2]], { cols: 10, turn: 0.5 });
    for (const x of [-0.115, 0.115]) sew(f, 'chest', r, patch(0.012, h * 0.8, 0.008), 'gold', x, h * 0.42);
    sew(f, 'chest', r, patch(0.016, h * 0.84, 0.006), T[3], 0, h * 0.42);
    buttons(f, r, 'gold', 0, [h * 0.2, h * 0.45, h * 0.7], 0.026);
    puffSleeves(f, (i) => (i % 2 ? pale : T[1]), T[2], 'gold');
    tabs(f, T[1], 'gold', 8, 0.115, 0.07);
  },
  // 29 DEC: a woollen hooded smock: the hood lying full on the shoulders behind the head, a brass clasp at the throat, two leather toggles, bound cuffs and hem
  hoodie: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const D = f.P.torsoD / 2;
    const r = bodyRings(f, { grow: 0.02, low: -0.05, flare: 0.012 });
    const rr: Ring[] = [...r.slice(0, 4), { y: -0.02, rx: r[4]!.rx + 0.008, rz: r[4]!.rz + 0.008, sh: 0.9 }, { y: -0.026, rx: r[4]!.rx - 0.012, rz: r[4]!.rz - 0.012, sh: 0.72 }, { y: -0.07, rx: r[4]!.rx - 0.01, rz: r[4]!.rz - 0.01, sh: 0.9 }, { y: -0.07, rx: r[4]!.rx - 0.04, rz: r[4]!.rz - 0.04, sh: 0.5 }];
    shell(f, 'chest', rr, [T[1], T[1], T[1], T[1], T[2]], { cols: 12, turn: 0.5 });
    longSleeves(f, T[1], { puff: 0.02, wide: 0.01, cuff: T[2] });
    // the hood: a fat roll round the neck that swells into a bag behind
    const roll = (th: number): number => Math.max(0, -Math.cos(th));
    const hr: Ring[] = [
      { y: h + 0.03, rx: 0.2, rz: 0.15, z: -0.03, sh: 0.55, at: (th) => ({ dy: roll(th) * 0.12 }) },
      { y: h + 0.045, rx: 0.25, rz: 0.2, z: -0.045, at: (th) => ({ dy: roll(th) * 0.13, k: 1 + roll(th) * 0.25 }) },
      { y: h - 0.005, rx: 0.275, rz: 0.215, z: -0.055, at: (th) => ({ dy: roll(th) * 0.03, k: 1 + roll(th) * 0.42 }) },
      { y: h - 0.07, rx: 0.235, rz: 0.175, z: -0.035, sh: 0.78, at: (th) => ({ dy: -roll(th) * 0.11, k: 1 + roll(th) * 0.3 }) },
      { y: h - 0.075, rx: 0.19, rz: 0.13, z: -0.02, sh: 0.55, at: (th) => ({ dy: -roll(th) * 0.14 }) },
    ];
    shell(f, 'chest', hr, [T[3], T[2], T[1], T[1]], { cols: 12, turn: 0.5 });
    sew(f, 'chest', r, patch(0.022, h * 0.62, 0.01), T[2], 0, h * 0.42);
    for (const y of [h * 0.52, h * 0.28]) {
      sew(f, 'chest', r, patch(0.13, 0.022, 0.012), 'walnut', 0, y, { out: 0.006 });
      sew(f, 'chest', r, button(0.02), 'tan', 0, y, { out: 0.014 });
    }
    buttons(f, r, 'gold', 0, [h - 0.1], 0.036);
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.035);
  },
  // sheet: a full apron over a shirt with rolled sleeves: bib, straps, big pocket, skirt wrapping round, a bow at the back
  apron: (f, L) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    const W = P.torsoW / 2;
    const D = P.torsoD / 2;
    const r = body(f, T[1]);
    shortSleeves(f, T[1], L.skin[1], 0.95, T[0] === T[1] ? T[2] : T[0]);
    // CLOTHING r1: on a light shirt (the cream default!) a white apron vanishes: then it is a brown leather work apron.
    const [ap, tie2] = LIGHT.has(T[1]) ? (['oak', 'walnut'] as const) : (['cream', 'sand'] as const);
    for (const sx of [-1, 1]) sew(f, 'chest', r, patch(0.042, 0.11, 0.014), ap, sx * 0.09, h * 0.76, { rz: -sx * 0.12 });
    // bib and skirt: one open shell lying on the front, wrapping past the hips
    const y1 = floorY(f) + 0.11;
    const g = 0.02;
    const A: Ring[] = [
      { ...ringAt(r, h * 0.7), sh: 0.8 },
      { ...ringAt(r, h * 0.69) },
      { ...ringAt(r, h * 0.1) },
      { y: -0.02, rx: W + 0.014, rz: D + 0.02, w: 0.4 },
      { y: y1, rx: W + 0.045, rz: D + 0.06, w: 1, sh: 0.94 },
    ].map((q, j) => ({ ...q, rx: q.rx + (j ? g : 0), rz: q.rz + (j ? g : 0) }));
    const half = [0.62, 0.64, 0.7, 1.75, 1.85];
    shell(f, 'chest', A, (i) => (i < 0 || i >= 8 ? tie2 : ap), { cols: 8, arc: (j) => [-half[j]!, half[j]!], lip: [0.94, 0.012], bone2: 'skirt' });
    shell(f, 'chest', A.slice(2).map((q) => ({ ...q, rx: q.rx - 0.012, rz: q.rz - 0.012 })), tie2, { cols: 6, arc: (j) => [half[j + 2]!, -half[j + 2]!], bone2: 'skirt' });
    sew(f, 'chest', A.slice(1), raised([[-0.095, 0.05], [-0.095, -0.03], [-0.06, -0.06], [0.06, -0.06], [0.095, -0.03], [0.095, 0.05]], 0.016, 0.012, 0.6), ap, 0, -0.03);
    sew(f, 'chest', A.slice(1), patch(0.19, 0.016, 0.008), tie2, 0, 0.018, { out: 0.016 });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.08);
    // the band and the bow behind
    shell(f, 'chest', [{ y: 0.036, rx: W + 0.004, rz: D + 0.004 }, { y: 0.034, rx: W + 0.02, rz: D + 0.02 }, { y: 0.0, rx: W + 0.022, rz: D + 0.022, sh: 0.85 }], tie2, { cols: 8, arc: () => [1.7, PI * 2 - 1.7] });
    bow(f, 'chest', ap, [0, 0.03, -D - 0.026], 0.17, true);
  },
  // rare: a knee-long tunic with broad gold borders, a laced throat and a belt
  tunic: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const r = body(f, T[1], { low: 0.0, flare: -0.004 });
    longSleeves(f, T[1], { puff: 0.014, cuff: 'gold', cuffKind: 'metal' });
    skirt(f, T[1], { up: 0.13, out: 0.075, folds: 9, depth: 0.024, trim: 'gold', trimKind: 'metal', trimH: 0.032 });
    // no badge on the chest (owner 24 Dec): the lacing alone
    laces(f, r, 'cream', h - 0.125, h - 0.035, 2, 0.055);
    belt(f, 'walnut', 'gold');
  },
  // rare, SHEEN: a laced leather jerkin over a cream shirt, two-step shoulder caps standing past the arms, a skirt of leather tabs, a
  // broad belt; the sheen runs over the brass
  jerkin: (f, L) => {
    const [T, acc] = fixedRamp('jerkin', 'walnut');
    const h = f.P.torsoH;
    shirtFront(f, 'cream');
    longSleeves(f, 'cream', { puff: 0.024, cuff: acc });
    const r = waistcoat(f, T[1], { open: 0.3, edge: acc, lining: T[3], grow: 0.022, low: 0 });
    // Under a tabard the crossed laces came through its cloth and read as an emblem (owner: no marks).
    if (L.outer !== 'tabard') laces(f, r, 'cream', h * 0.3, h * 0.72, 3, 0.1);
    if (!mantled(L)) for (const s of SIDES) shoulderCap(f, s, [[0.19, 0.0, T[1]], [0.15, 0.045, T[2]]], 'gold', 'sheen');
    if (L.outer !== 'tabard') for (const sx of [-1, 1]) buttons(f, r, 'gold', sx * 0.165, [h * 0.3, h * 0.55], 0.02, 'sheen');
    tabs(f, T[1], acc, 8, 0.17, 0.12, caped(L));
    belt(f, T[3], 'gold', 'sheen', { h: 0.075, size: 0.062, grow: 0.03 });
  },
  // ultra rare, TWINKLE. Sheet: a long hooded cloak, the hood UP round the head, broad gold edges, a plain gold clasp, an earth-brown
  // tunic and belt under it. A hat takes the hood off (it lies on the back). Glints: the clasp, the hood's point, the hem.
  wayfarer_cloak: (f, L) => {
    const [T, acc] = fixedRamp('wayfarer_cloak', 'forest');
    const P = f.P;
    const h = P.torsoH;
    const r = body(f, 'walnut', { low: -0.05 });
    longSleeves(f, 'walnut', { cuff: 'oak' });
    belt(f, 'outline', 'gold');
    if (L.outer === 'cloak' || L.outer === 'tabard') return void sew(f, 'chest', r, patch(0.02, h * 0.5, 0.006), 'oak', 0, h * 0.5);
    cape(f, { up: 0.035, out: 0.24, back: 0.2, folds: 5, depth: 0.06, arc: 1.5, c: T[1], lining: T[2], trim: acc, trimKind: 'metal', trimH: 0.05 });
    const m = mantle(f, T[1], { low: h * 0.42, out: 0.17, gap: 0.4, trim: acc, trimKind: 'metal', trimH: 0.04, dip: 0.05, lining: T[2] });
    if (!L.hat) {
      hood(f, T[1], { trim: acc, trimKind: 'metal' });
      glint(f, 'head', 'butter', 0.07, 0.13, 0, P.headH + 0.2, -0.16);
    }
    const cl = clasp(f, m, 0.4, 'gold');
    glint(f, 'chest', 'white', 0.07, 0.47, 0.02, h - 0.055, P.torsoD / 2 + 0.14);
    const low = floorY(f) + 0.06 - (h - 0.03);
    glint(f, 'cape', 'butter', 0.06, 0.29, 0.36, low, capeCz(f) - 0.2);
    glint(f, 'cape', 'butter', 0.05, 0.81, -0.3, low + 0.02, capeCz(f) - 0.32);
  },
  // legendary, RADIANT. Sheet: a dark ember-red mantle whose hem burns up into orange and gold, sharp gold-edged points all round, a
  // tall flared collar behind the head and a jewel at the throat. Glow: the hem flames, the collar's edge, the jewel; embers rise.
  ember_robe: (f) => {
    const [, acc] = fixedRamp('ember_robe', 'orange');
    const P = f.P;
    const h = P.torsoH;
    const W = P.torsoW / 2;
    const D = P.torsoD / 2;
    const r = body(f, 'outline', { low: 0 });
    longSleeves(f, 'crimson', { puff: 0.03, wide: 0.006, cuff: acc, cuffKind: 'metal' });
    // the robe under the mantle, a gold line down its front
    skirt(f, ['walnut', 'walnut', 'crimson', 'orange'], { up: 0.03, out: 0.13, folds: 8, depth: 0.03, trim: acc, trimKind: 'metal', trimH: 0.03 });
    sew(f, 'chest', r, patch(0.07, h * 0.8, 0.012), acc, 0, h * 0.38, { kind: 'metal' });
    belt(f, 'outline', acc, 'metal');
    // the great cape: ember red, burning at the hem, its points edged with light
    const point = (t: number): number => (Math.abs(((t * 5) % 1) - 0.5) < 0.26 ? -0.045 : 0.045);
    cape(f, { up: 0.075, out: 0.46, back: 0.36, folds: 5, depth: 0.05, arc: 1.62, c: 'crimson', lining: 'walnut', strips: ['walnut', 'crimson', 'rust', 'orange'], trim: 'butter', trimKind: 'glow', trimH: 0.05, hem: point });
    const m = mantle(f, 'crimson', { low: h * 0.4, out: 0.27, gap: 0.42, trim: 'orange', trimKind: 'glow', trimH: 0.05, dip: 0.06, lining: 'walnut' });
    // the collar: a flaring fan behind the head, gold rim
    const col: Ring[] = [
      { y: h + 0.31, rx: 0.58, rz: 0.44, z: -0.02, e: 0.8, at: (th) => ({ dy: 0.05 * Math.cos(6 * (th - PI)) - 0.13 * Math.max(0, Math.cos(th) + 0.75) }) },
      { y: h + 0.27, rx: 0.555, rz: 0.42, z: -0.02, e: 0.8, at: (th) => ({ dy: 0.05 * Math.cos(6 * (th - PI)) - 0.13 * Math.max(0, Math.cos(th) + 0.75) }) },
      { y: h + 0.05, rx: W + 0.19, rz: D + 0.2, e: 0.7, sh: 0.9 },
      { y: h - 0.05, rx: W * 0.86, rz: D * 0.95, e: 0.8, sh: 0.66 },
    ];
    const arc = (): readonly [number, number] => [1.35, PI * 2 - 1.35];
    shell(f, 'chest', col, [['butter', 'glow'], 'crimson'], { cols: 12, arc });
    shell(f, 'chest', col.map((q) => ({ ...q, rx: q.rx - 0.015, rz: q.rz - 0.015 })), [['orange', 'glow'], 'rust'], { cols: 12, arc: () => [PI * 2 - 1.35, 1.35] });
    // flames licking up from the hem, front and back
    const bottom = floorY(f) + 0.04;
    for (const [i, a] of [-0.62, -0.2, 0.2, 0.62, PI - 0.75, PI, PI + 0.75].entries()) {
      const back = i > 3;
      const p = back
        ? new THREE.Vector3(Math.sin(a) * (W + 0.44), 0, Math.cos(a) * (D + 0.35))
        : ringPoint({ y: 0, rx: W + 0.14, rz: D + 0.125, e: 0.62 }, a);
      const tall = i % 2 ? 0.2 : 0.15;
      f.add(back ? 'cape' : 'skirt', feather(tall * 1.25, 0.11, 0.014, (i % 2 ? 1 : -1) * 0.9, [0.9, 1, 0.6, 0.3, 0]), i % 2 ? 'orange' : 'butter', p.x, bottom + (back ? 0.05 - (h - 0.03) : 0.02), p.z + (back ? capeCz(f) : 0), { ry: a, rx: 0, rz: 0, kind: 'glow' });
    }
    // the jewel at the throat
    const cl = clasp(f, m, 0.42, 'gold', { y: h - 0.085 });
    f.add('chest', gem(0.15, 0.17, 0.03), 'gold', 0, cl.y, cl.z - 0.004, { kind: 'metal' });
    f.add('chest', gem(0.09, 0.105, 0.045), 'orange', 0, cl.y, cl.z + 0.012, { kind: 'glow' });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + 0.4;
      ember(f, 'skirt', i % 3 ? 'orange' : 'butter', (i * 0.137 + 0.05) % 1, Math.sin(a) * (W + 0.2), bottom + 0.06 + (i % 3) * 0.05, Math.cos(a) * (D + 0.2));
    }
    for (const [i, x] of [-0.42, -0.25, 0.25, 0.42].entries()) ember(f, 'chest', i % 2 ? 'butter' : 'orange', 0.61 + i * 0.09, x, h + 0.2, -0.2);
  },
  // 3D role-only (roles3d.ts): a brown robe with a rope belt and a hood lying on the back
  monk_robe: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const D = f.P.torsoD / 2;
    body(f, T[1], { low: 0 });
    longSleeves(f, T[1], { puff: 0.02, wide: 0.016, cuff: T[2] });
    const s = skirt(f, T[1], { up: 0.05, out: 0.1, folds: 8, trim: T[2] });
    shell(f, 'chest', [{ y: 0.045, rx: 0.23, rz: 0.16 }, { y: 0.03, rx: 0.262, rz: 0.192 }, { y: 0.0, rx: 0.262, rz: 0.192, sh: 0.8 }, { y: -0.014, rx: 0.23, rz: 0.16, sh: 0.6 }], 'sand', { cols: 10, turn: 0.5 });
    for (const [x, y] of [[0.075, -0.07], [0.11, -0.09]] as const) sew(f, 'skirt', s, patch(0.026, 0.15 + (x - 0.07), 0.02), 'sand', x, y, { rz: 0.08 });
    f.belted = true;
    mantle(f, T[2], { low: h * 0.62, out: 0.09, gap: 0 });
    f.ball('chest', 0.13, T[2], 0, h - 0.08, -D - 0.03, 1.2, 0.8, 0.7, 2);
  },
  // EI-A2 r4 (kept): ONE square blanket worn cornerwise, as real cloth: a V of woven stripes from every side
  poncho: (f, L) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    body(f, T[2]);
    longSleeves(f, T[2], { cuff: T[1] });
    addDrapeBands(
      f,
      'chest',
      {
        a0: -PI,
        a1: PI,
        ths: Array.from({ length: 17 }, (_, i) => -PI + (i * PI) / 8),
        top: { rx: 0.25, rz: 0.17, y: h + 0.02 },
        hem: { rx: P.torsoW / 2 + 0.22, rz: P.torsoD / 2 + 0.2, y: -0.15 },
        // a diamond in plan (corners front, back and over the arms) whose edges sag in; the arm corners hang less low
        hemAt: (th) => ({ k: (1 - 0.1 * Math.sin(2 * th) ** 2) / (Math.abs(Math.sin(th)) + Math.abs(Math.cos(th))) ** 0.8, dy: 0.3 * Math.sin(th) ** 2 + 0.07 * Math.sin(2 * th) ** 2 }),
        folds: 0,
        depth: 0,
        rows: [0, 0.3, 0.56, 0.72, 0.88, 1],
        billow: 0.07,
      },
      [T[1], T[1], T[0], T[1], T[3]],
      T[2],
    );
  },
  // Woodsman, common: a lumber-camp overshirt with a real woven CHECK, worn open over a cream shirt, sleeves rolled, tails loose
  check_overshirt: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    shirtFront(f, 'cream', -0.03);
    const b = bodyRings(f, { grow: 0.018, low: -0.1, flare: 0.034 });
    const r: Ring[] = [b[0]!, b[1]!, ...[0.76, 0.66, 0.4, 0.3, 0.04, -0.06].map((k) => ringAt(b, h * k)), { ...b[4]!, w: 0.6 }, { ...b[5]!, w: 0.6 }];
    const g = [0.75, 0.6, 0.44, 0.4, 0.3, 0.28, 0.24, 0.24, 0.3, 0.3];
    const across = (j: number): boolean => j === 2 || j === 4 || j === 6;
    const ts = [0, 0.035, 0.11, 0.155, 0.26, 0.31, 0.47, 0.53, 0.69, 0.74, 0.845, 0.89, 0.965, 1];
    const down = (i: number): boolean => i === 2 || i === 4 || i === 6 || i === 8 || i === 10;
    shell(f, 'chest', r, (i, j) => (i < 0 || i > 12 ? T[3] : i === 0 || i === 12 ? T[2] : across(j) && down(i) ? T[3] : across(j) || down(i) ? T[2] : T[1]), { ts, arc: (j) => [g[j]!, PI * 2 - g[j]!], lip: [0.97, 0.02], bone2: 'skirt' });
    shortSleeves(f, (i, j) => (j === 1 && i % 2 ? T[2] : T[1]), L.skin[1], 1.0, T[2]);
  },
  // Market Peddler, common. Sheet "patched tunic": a loose homespun coat, slit at the hem, sewn from odd patches with big stitches
  patch_coat: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const y1 = floorY(f) + 0.15;
    const b = bodyRings(f, { grow: 0.012, low: -0.02 });
    // a notch in the hem in front and behind, a little ragged
    const rag = (th: number): { dy: number } => ({ dy: Math.abs(Math.cos(th)) > 0.97 ? 0.05 : 0.012 * Math.sin(th * 5) });
    const r: Ring[] = [b[0]!, b[1]!, b[2]!, b[3]!, { y: -0.02, rx: W + 0.02, rz: D + 0.026, w: 0.5 }, { y: y1, rx: W + 0.08, rz: D + 0.075, w: 1, sh: 0.92, at: rag }, ...inside({ y: y1 + 0.006, rx: W + 0.05, rz: D + 0.045, w: 1, sh: 0.45, at: rag }, 0.0)];
    shell(f, 'chest', r, T[1], { cols: 16, turn: 0, bone2: 'skirt' });
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.07);
    longSleeves(f, (i, j, s) => (s === 'L' && j === 2 && (i === 5 || i === 6) ? 'sky' : T[1]), { puff: 0.014, wide: 0.008, cuff: T[2] });
    vNeck(f, r, T[3], 0.12, 0.055);
    laces(f, r, 'walnut', h - 0.12, h - 0.03, 2, 0.07);
    const sewn = (c: PaletteName, x: number, y: number, w: number, k: number, rz: number, dir: 1 | -1 = 1): void => {
      sew(f, 'chest', r, patch(w, k, 0.012), c, x, y, { rz, dir });
      const [cs, sn] = [Math.cos(rz), Math.sin(rz)];
    };
    sewn('crimson', -0.12, -0.02, 0.1, 0.11, 0.06);
    sewn('sky', 0.14, h * 0.45, 0.08, 0.085, -0.12);
    sewn('slate', 0.1, 0.0, 0.11, 0.11, -0.08, -1);
  },
  // Wandering Bard, rare, SHEEN: crimson and navy halves, paned puff sleeves the other way round, a dagged hem with a bell on each point
  motley_doublet: (f) => {
    const [T, acc] = fixedRamp('motley_doublet', 'crimson');
    const A = ramp4(acc);
    const h = f.P.torsoH;
    const r = body(f, (i) => (i < 6 ? T[1] : A[1]), { grow: 0.012, low: 0, flare: -0.006 }, 12);
    sew(f, 'chest', r, patch(0.022, h * 0.86, 0.01), 'gold', 0, h * 0.42);
    buttons(f, r, 'gold', 0, [h * 0.22, h * 0.46, h * 0.7], 0.03, 'sheen');
    puffSleeves(f, (i, s) => (i % 2 ? 'gold' : s === 'L' ? T[1] : A[1]), 'outline', 'gold', 0.055, (s) => (s === 'L' ? T[1] : A[1]));
    // the dags: eight points round the hips
    const pts = 8;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const dag = (th: number): { dy: number } => ({ dy: Math.cos(th * pts) > 0 ? -0.085 : 0.0 });
    shell(f, 'skirt', [{ y: 0.03, rx: W, rz: D }, { y: -0.04, rx: W + 0.05, rz: D + 0.05 }, { y: -0.075, rx: W + 0.095, rz: D + 0.09, at: dag }, ...inside({ y: -0.073, rx: W + 0.084, rz: D + 0.08, sh: 0.6, at: dag }, 0.0).slice(0, f.lean < 0.6 ? 1 : 2)], (i) => (Math.floor((i + 1) / 2) % 2 ? T[1] : A[1]), { cols: pts * 2, keep: true });
    for (let i = 0; i < pts; i++) {
      const p = ringPoint({ y: -0.165, rx: W + 0.098, rz: D + 0.093 }, (i / pts) * PI * 2);
      f.ball('skirt', 0.024, 'gold', p.x, p.y, p.z, 1, 1, 1, 1, { kind: 'metal' });
    }
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.09);
    belt(f, 'walnut', 'gold');
  },
  // Greenfinger, rare, SHEEN: a jerkin of overlapping leaves: leaf rows on the chest, big leaf epaulettes, a leaf skirt, a gold buckle
  leaf_jerkin: (f, L) => {
    const [T, acc] = fixedRamp('leaf_jerkin', 'green');
    const h = f.P.torsoH;
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    const r = body(f, T[2], { grow: 0.006, low: 0 });
    longSleeves(f, 'cream', { puff: 0.02, cuff: acc });
    leafRow(f, 'chest', r, h * 0.92, 8, 0.15, 0.17, [T[1], acc], 0.5);
    leafRow(f, 'chest', r, h * 0.55, 8, 0.15, 0.17, [acc, T[1]], 0);
    leafRow(f, 'skirt', [{ y: 0.06, rx: W, rz: D }, { y: -0.1, rx: W + 0.07, rz: D + 0.07 }], 0.03, 10, 0.15, 0.17, [T[1], acc], 0.5, 0.42);
    if (!mantled(L)) for (const s of SIDES) {
      const sx = sideOf(s);
      for (const [z, len, dn, c] of [[0.05, 0.25, 0.0, T[1]], [-0.05, 0.25, 0.0, T[2]], [0, 0.24, -0.42, acc]] as const) f.add(`arm${s}`, blade(0.15, len, 0.025), c, -sx * 0.035, 0.05, z, { rz: -sx * (1.45 - dn), rx: z * 3 });
    }
    f.hemFront = Math.max(f.hemFront ?? 0, D + 0.07);
    belt(f, 'walnut', 'gold', 'sheen');
  },
  // level 55, rare, SHEEN (sheet haardset): wine red linen that widens to the hem, thick rolled sleeves, a flat collar, three big wooden
  // buttons with a polish on them
  hearthkeeper_shirt: (f, L) => {
    const h = f.P.torsoH;
    const from = f.pieces.length;
    const r = body(f, 'crimson', { grow: 0.016, low: -0.075, flare: 0.075 });
    const a = f.P.armW / 2;
    skinArms(f, L.skin[1]);
    for (const s of SIDES) {
      const sx = sideOf(s);
      const q = (y: number, g: number, sh = 1): Ring => ({ y, rx: a + g, rz: a + g + 0.004, x: sx * g * 0.45, sh });
      shell(f, `arm${s}`, [{ y: 0.066, rx: a * 0.5, rz: a * 0.6, x: -sx * 0.02, sh: 0.9 }, q(0.03, 0.012), q(-0.085, 0.034, 0.92), q(-0.087, 0.06, 0.8), q(-0.1, 0.085), q(-0.15, 0.085, 0.92), q(-0.168, 0.058, 0.8), q(-0.15, 0.0, 0.45)], (_i, j) => (j >= 3 ? 'plum' : 'crimson'), { cols: 9, turn: 0.5 });
    }
    vNeck(f, r, L.skin[1], 0.1, 0.055);
    for (const sx of [-1, 1]) sew(f, 'chest', r, raised(sx > 0 ? [[-0.05, -0.06], [0.075, -0.035], [0.085, 0.035], [0.02, 0.04]] : [[0.05, -0.06], [-0.02, 0.04], [-0.085, 0.035], [-0.075, -0.035]], 0.02, 0.012), 'plum', sx * 0.082, h - 0.062, { out: 0.008 });
    shell(f, 'chest', [{ ...r[1]!, y: h + 0.012, rx: r[1]!.rx * 0.76, rz: r[1]!.rz * 0.86, sh: 0.8 }, { ...r[1]!, y: h + 0.008, rx: r[1]!.rx * 0.98, rz: r[1]!.rz + 0.01 }, { ...r[1]!, y: h - 0.05, rx: r[1]!.rx + 0.022, rz: r[1]!.rz + 0.026, sh: 0.9 }], 'plum', { cols: 8, arc: () => [0.95, PI * 2 - 0.95] });
    buttons(f, r, 'walnut', 0, [h * 0.58, h * 0.27, -0.015], 0.046, 'sheen');
    f.dye(from, { crimson: '#6d2440', plum: '#5c1c35', walnut: '#83502f' });
  },
  // D24 Last Table, rare: a plum waistcoat with navy lapels and gold edges over a cream shirt, a folded service cloth over the arm
  last_table_waistcoat: (f) => {
    const h = f.P.torsoH;
    shirtFront(f, 'cream');
    longSleeves(f, 'cream', { puff: 0.018, cuff: 'navy' });
    const r = waistcoat(f, 'plum', { open: 0.36, edge: 'gold', lining: 'outline', gap: 0.2 });
    for (const s of [-1, 1]) {
      const pts: [number, number][] = [[0, -0.085], [0.045, 0.0], [0.03, 0.025], [0.052, 0.045], [0.02, 0.085], [-0.02, 0.085]];
      sew(f, 'chest', r, raised(s > 0 ? pts : pts.map(([x, y]): [number, number] => [-x, y]).reverse(), 0.014, 0.008), 'navy', s * 0.085, h * 0.66, { rz: -s * 0.18 });
    }
    // a bow tie, a folded pocket cloth, two brass buttons
    for (const s of [-1, 1]) sew(f, 'chest', bodyRings(f), raised([[-0.035, -0.012], [0.035, -0.03], [0.035, 0.03], [-0.035, 0.012]].map(([x, y]) => [x!, y!] as [number, number]), 0.02, 0.008), 'crimson', s * 0.032, h - 0.06, { rz: s < 0 ? PI : 0, out: 0.01 });
    buttons(f, r, 'gold', 0, [h * 0.27, h * 0.09], 0.03, 'sheen');
    sew(f, 'chest', r, patch(0.09, 0.02, 0.012), 'navy', 0.14, h * 0.3);
    sew(f, 'chest', r, raised([[-0.03, 0], [0.03, 0], [0.04, 0.035], [0.015, 0.03], [-0.01, 0.05]], 0.01, 0.006), 'cream', 0.14, h * 0.32);
    sew(f, 'chest', r, patch(0.24, 0.04, 0.012), 'navy', 0, h * 0.2, { dir: -1 });
    sew(f, 'chest', r, patch(0.05, 0.055, 0.018), 'gold', 0, h * 0.2, { dir: -1, kind: 'sheen' });
    // the service cloth hangs folded over the forearm, clear of the hand and tray
    const a = f.P.armW / 2;
    const cl = (y: number, k: number, sh: number): Ring => ({ y, rx: a + 0.03 + k, rz: a + 0.012 + k * 0.4, x: -0.045 - k * 0.5, sh, e: 0.55 });
    shell(f, 'armL', [cl(-0.055, -0.045, 0.9), cl(-0.05, 0.0, 1), cl(-0.17, 0.018, 1), cl(-0.2, 0.02, 1), cl(-0.225, 0.02, 0.95), { ...cl(-0.22, -0.02, 0.5) }], ['cream', 'cream', 'navy', 'cream', 'sand'], { cols: 8, turn: 0.5 });
  },
  // Crypt Knight, ultra rare, TWINKLE: three-lame steel pauldrons past the arms, a gorget, a breastplate with a ridge over a quilted
  // crimson gambeson, a steel skirt; gold rims, glints wink on the shoulders and the gorget
  pauldrons: (f) => {
    const [T, acc] = fixedRamp('pauldrons', 'silver');
    const C = ramp4(acc);
    const h = f.P.torsoH;
    const wide = f.P.armW > 0.14 ? 1.08 : 1; // stout arms: the plates still stand well past them
    const W = f.P.torsoW / 2;
    const D = f.P.torsoD / 2;
    body(f, C[1], { low: 0 });
    longSleeves(f, C[1], { puff: 0.016, cuff: T[1], cuffKind: 'metal' });
    // breastplate, front and back in one, a keel down the front
    const plate: Ring[] = [
      { y: h * 0.8, rx: W * 0.86, rz: D * 0.9, sh: 0.8 },
      { y: h * 0.78, rx: W * 0.96, rz: D * 1.06 },
      { y: h * 0.42, rx: W + 0.024, rz: D + 0.045, at: (th) => ({ k: Math.cos(th) > 0.97 ? 1.09 : 1 }) },
      { y: 0.03, rx: W + 0.006, rz: D + 0.012, sh: 0.9 },
    ];
    shell(f, 'chest', plate, T[1], { cols: 12, kind: 'metal' });
    shell(f, 'chest', [{ y: h + 0.045, rx: W * 0.8, rz: D * 0.95, sh: 0.7 }, { y: h + 0.05, rx: W * 0.88, rz: D * 1.05 }, { y: h - 0.07, rx: W * 0.94, rz: D * 1.02, sh: 0.9 }], [['gold', 'metal'], [T[0], 'metal']], { cols: 12, turn: 0.5 });
    skirt(f, [[C[1], 'matte'], [C[1], 'matte'], [C[1], 'matte']], { up: 0.17, out: 0.05, folds: 8, trim: T[1], trimKind: 'metal', trimH: 0.05 });
    belt(f, 'walnut', 'gold');
    for (const s of SIDES) {
      const sx = sideOf(s);
      shoulderCap(f, s, [[0.235 * wide, -0.075, T[2]], [0.225 * wide, -0.01, T[1]], [0.2 * wide, 0.055, T[0]]], 'gold', 'metal', 'metal');
      f.add(`arm${s}`, glintGeo(0.05, s === 'L' ? 41 : 42), 'white', sx * 0.17, 0.13, 0.12, { kind: 'spark' });
    }
    glint(f, 'chest', 'white', 0.045, 43, 0.12, h + 0.02, D + 0.06);
  },
};

// ---------- shared by the finer tops ----------
/** A puffed upper sleeve in panes (paint per column) with a band, a straight lower sleeve under it. */
function puffSleeves(f: F, pane: (i: number, s: 'L' | 'R') => PaletteName, lower: PaletteName, band: PaletteName, grow = 0.03, fore?: (s: 'L' | 'R') => PaletteName): void {
  const a = f.P.armW / 2;
  const u = f.P.upper;
  for (const s of SIDES) {
    const sx = sideOf(s);
    const c = fore?.(s) ?? pane(0, s);
    longSleeves(f, c, { puff: 0.002, cuff: lower }, [s]);
    const r: Ring[] = [
      { y: 0.075, rx: a * 0.4, rz: a * 0.5, x: -sx * 0.02, sh: 0.72 },
      { y: 0.055, rx: a + grow * 0.6, rz: a + grow * 0.65, x: sx * 0.004 },
      { y: -0.02, rx: a + grow + 0.012, rz: a + grow + 0.014, x: sx * 0.01 },
      { y: -u * 0.62, rx: a + grow * 0.75, rz: a + grow * 0.8, sh: 0.78 },
      { y: -u * 0.8, rx: a + 0.02, rz: a + 0.024 },
      { y: -u, rx: a + 0.022, rz: a + 0.026, sh: 0.86 },
    ];
    shell(f, `arm${s}`, r, (i, j) => (j >= 3 ? band : pane(i, s)), { cols: 10 });
  }
}
/** A skirt of `n` separate tabs under the belt, each edged with a trim. */
function tabs(f: F, c: PaletteName, trim: PaletteName, n: number, len: number, out: number, flatBack = false): void {
  const W = f.P.torsoW / 2;
  const D = f.P.torsoD / 2;
  // three columns a tab: its two corners and the slit between two tabs, which runs up
  // under a cape they hang straight down behind (flatBack)
  const near = (W + 0.02) / (W + out);
  const at = (th: number): { dy: number; k: number } => ({ dy: Math.cos(th * n) < -0.4 ? len * 0.62 : 0, k: flatBack ? 1 - (1 - near) * Math.min(1, Math.max(0, 0.4 - Math.cos(th)) * 2) : 1 });
  const r: Ring[] = [
    { y: 0.03, rx: W, rz: D },
    { y: -len + 0.045, rx: W + out * 0.8, rz: D + out * 0.8, at },
    { y: -len + 0.022, rx: W + out, rz: D + out, at },
    ...inside({ y: -len + 0.026, rx: W + out - 0.012, rz: D + out - 0.012, sh: 0.6, at }, 0.0).slice(0, f.lean < 0.6 ? 1 : 2),
  ];
  shell(f, 'skirt', r, [c, trim, 'outline'], { cols: n * 3, keep: true });
  f.hemFront = Math.max(f.hemFront ?? 0, D + out);
}
/** A shoulder cap of stacked domes on the arm bone (radius, height, colour; the last one on top), each with a rim. */
function shoulderCap(f: F, s: 'L' | 'R', domes: readonly (readonly [number, number, PaletteName])[], rim: PaletteName, rimKind: 'metal' | 'sheen', kind?: 'metal'): void {
  const sx = sideOf(s);
  for (const [k, [rad, y, c]] of domes.entries()) {
    const last = k === domes.length - 1;
    const x = sx * (rad - (f.P.soft ? 0.112 : 0.13));
    const r: Ring[] = [
      ...(last ? [{ y: y + rad * 0.52, rx: 0.02, rz: 0.02, x: x - sx * rad * 0.2, e: 0.9 }] : []),
      { y: y + rad * 0.34, rx: rad * 0.68, rz: rad * 0.72, x: x - sx * rad * 0.08, e: 0.85, sh: last ? 1 : 0.8 },
      { y: y - rad * 0.12, rx: rad, rz: rad * 0.96, x, e: 0.85 },
      { y: y - rad * 0.26, rx: rad * 1.03, rz: rad * 0.99, x, e: 0.85 },
      { y: y - rad * 0.22, rx: rad * 0.7, rz: rad * 0.7, x, e: 0.85, sh: 0.4 },
    ];
    const n = r.length - 1;
    const only = domes.length > 2 && k === 1;
    shell(f, `arm${s}`, r, (_i, j) => (j === n - 2 && !only ? [rim, rimKind] : j === n - 1 ? 'outline' : kind ? [c, kind] : c), { cols: 8, turn: 0.5, o: { rz: -sx * (f.P.soft ? 0.5 : 0.3) } });
  }
}
/** Leaves hanging in a ring from height y, tip down, lying on the cloth and lifting off it at the tip. */
export function leafRow(f: F, bone: Parameters<F['add']>[0], r: readonly Ring[], y: number, n: number, w: number, len: number, c: readonly PaletteName[], turn = 0, lift = 0.16): void {
  const q = { ...ringAt(r, y), y };
  n = f.few(n);
  for (let i = 0; i < n; i++) {
    const a = ((i + turn) / n) * PI * 2;
    const p = ringPoint(q, a);
    f.add(bone, turnedDown(blade(w, len, 0.022, 1, 0.45), lift), c[i % c.length]!, p.x, p.y, p.z, { ry: a });
  }
}
const downs = new Map<string, THREE.BufferGeometry>();
/** A blade turned tip down and tilted out by `lift` radians (so a ring of them only needs a turn round y). */
function turnedDown(g: THREE.BufferGeometry, lift: number): THREE.BufferGeometry {
  const key = `${g.uuid}:${lift}`;
  let d = downs.get(key);
  if (!d) downs.set(key, (d = g.clone().rotateX(PI - lift)));
  return d;
}
