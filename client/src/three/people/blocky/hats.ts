// Blocky hats: rounded-square hats that follow the blocky head, one per hat id (clothing.json plus the role-only ones).
// Colours are the clothing icon colours (a, b). 'front' / 'all' (hides) is kept as data; since NO HAIR (owner 3 Dec late)
// every hat sits on the bare head.
// REMADE 24 DEC (artist, sheet Desktop\Bladen\clothes-rare): a hat is a soft shell (clothKit.ts) whose crown, brim edge and underside are
// ONE surface, with a real bow, plume or flower on it, instead of stacked slabs.
// Brims sit high and tip back so the face stays readable from the 30 degree camera.
import { headBand } from './headWrap.ts';
import type { PaletteName } from '@pixel-hotel/shared';
import type * as THREE from 'three';
import type { BlockyBuilder, BoxOpts, PartOpts } from './builder.ts';
import { HEAD_BOTTOM } from './proportions.ts';
import { glintGeo } from './rarityFx.ts';
import { flatPoly, oval } from './shapes.ts';
import { blade, bow, button, feather, patch, raised, ringPoint, shell, type Paint, type Ring, type ShellOpts } from './clothKit.ts';
import { hood } from './garments.ts';
import { bentCone } from './cloudMantle.ts';
import type { MatKind } from '../rig3d.ts';

type F = BlockyBuilder;
export interface HatDef {
  /** `accent` (a dyed NPC hat only, look3d Dye): the straw hat's band, the cap's feather. */
  build: (f: F, a: PaletteName, b: PaletteName, accent?: PaletteName) => void;
  hides: 'front' | 'all';
  fallback: [PaletteName, PaletteName];
  /** It sits low all round the head: the crown under it is never seen (a detailed doll leaves it out). */
  covers?: boolean;
  /** r3: head bone y of the hat's lower edge (the hair tucks under it). Default: just over the hat seat. */
  low?: (f: F) => number;
  /** r3: a ring that rests on the head (flowers, a thin circlet). Since NO HAIR (3 Dec late) it hugs the bare head. */
  onHair?: boolean;
}

function dims(f: F): { w: number; d: number; hw: number; hd: number; t: number; r: number; k: number } {
  const P = f.P;
  return { w: P.headW, d: P.headD, hw: P.headW / 2, hd: P.headD / 2, t: HEAD_BOTTOM + P.headH, r: P.headR, k: P.headH / 0.5 };
}
/** The height where a hat sits (just over the brows). */
const seat = (f: F): number => dims(f).t - 0.105 * dims(f).k;
/** The head bone y where this hat's lower edge sits (figure.ts sets it as the builder's hatBand). */
export function hatLow(f: F, h: HatDef): number {
  return h.low ? h.low(f) : seat(f) + 0.015;
}
/** Crowns sit high on the head: their band starts here. */
const crownLow = (f: F): number => dims(f).t - 0.045;
/** NO HAIR (owner 3 Dec late): how far the bare head's side stands in from its full half width at head bone y (the head's
 *  top bevel is about headR * 1.05, body.ts). A ring that rests ON the head (flower crown, circlet) uses it to hug it. */
export function headInsetAt(f: F, y: number): number {
  const { t, r } = dims(f);
  const tr = r * 1.05;
  const below = t - y;
  if (below >= tr) return 0;
  const dy = tr - below;
  return tr - Math.sqrt(Math.max(0, tr * tr - dy * dy));
}
/** A ring resting on the bare head: its band runs from y0 to y1 and stands `gap` off the head at its middle. */
const ringGrow = (f: F, y0: number, y1: number, gap: number): number => gap - headInsetAt(f, (y0 + y1) / 2);

/** A rounded-square slab centred over the head, from y0 to y1, `grow` wider than the head on every side. */
function slab(f: F, c: PaletteName, grow: number, y0: number, y1: number, o: BoxOpts = {}, z = 0): void {
  const { w, d, r } = dims(f);
  f.span('head', w + grow * 2, y0, y1, d + grow * 2, c, 0, z, { r: r + grow * 0.5, top: 0.016, bot: 0.016, s: 2, ...o });
}

// ---------- the kit: a hat stands on the hat seat, tipped back a little, everything on it tips along ----------
const PI = Math.PI;
interface Hat {
  /** A ring `g` wider than the head, y above the hat seat. */
  r: (y: number, g: number, o?: Partial<Ring>) => Ring;
  shell: (rings: readonly Ring[], paint: Paint | readonly Paint[] | ((i: number, j: number) => Paint), o?: ShellOpts) => void;
  put: (g: THREE.BufferGeometry, c: PaletteName, x: number, y: number, z: number, o?: PartOpts) => void;
  /** Puts a part on a ring at angle th, facing out. */
  on: (g: THREE.BufferGeometry, c: PaletteName, r: Ring, th: number, out?: number, o?: PartOpts) => void;
  hw: number;
  hd: number;
}
function hat(f: F, tip = 0, y0 = seat(f)): Hat {
  const { hw, hd } = dims(f);
  const [cs, sn] = [Math.cos(tip), Math.sin(tip)];
  const put: Hat['put'] = (g, c, x, y, z, o = {}) => f.add('head', g, c, x, y0 + y * cs - z * sn, y * sn + z * cs, { ...o, rx: (o.rx ?? 0) + tip });
  return {
    hw,
    hd,
    r: (y, g, o = {}) => ({ y, rx: hw + g, rz: hd + g, z: -0.01, e: 0.52, ...o }),
    shell: (rings, paint, o = {}) => shell(f, 'head', rings, paint, { cols: 14, turn: o.folds ? 0 : 0.5, ...o, at: [0, y0, 0], o: { rx: tip } }),
    put,
    on: (g, c, r, th, out = 0, o = {}) => {
      const p = ringPoint(r, th);
      put(g, c, p.x + Math.sin(th) * out, p.y, p.z + Math.cos(th) * out, { ...o, ry: (o.ry ?? 0) + th });
    },
  };
}
/** A brim: its upper side from the crown out to the edge, the edge, and the underside back to the head. `droop` = how far the edge hangs. */
const brimRings = (h: Hat, out: number, droop: number, thick = 0.022, lift?: (th: number) => { dy: number }): Ring[] => [
  h.r(0.02, 0.004, { sh: 0.72 }),
  h.r(0.012 - droop * 0.3, out * 0.55, { e: 0.56, at: lift && ((th) => ({ dy: lift(th).dy * 0.4 })) }),
  h.r(-droop, out, { e: 0.6, at: lift }),
  h.r(-droop - thick, out - 0.004, { e: 0.6, sh: 0.82, at: lift }),
  h.r(-0.012, -0.02, { sh: 0.45 }),
];
/** A plume: one long curling feather with a shorter one before it. `rz` = its lean, `curl` = how far it bends over (same sign as the lean
 *  = falls outward). */
function plume(h: Hat, c: PaletteName, front: PaletteName, x: number, y: number, z: number, rz: number, size = 1, curl = 1.5, back = -0.35): void {
  h.put(feather(0.46 * size, 0.15 * size, 0.028, curl), c, x, y, z, { rz, rx: back });
  h.put(feather(0.28 * size, 0.1 * size, 0.026, curl * 0.9), front, x, y, z + 0.024, { rz: rz * 0.8, rx: back * 0.8 });
}
/** A flower facing out: five petals round a button. */
const petals = (r: number, big = false): THREE.BufferGeometry => raised(Array.from({ length: big ? 15 : 10 }, (_, i): [number, number] => {
  const t = big ? (Math.floor(i / 3) / 5) * PI * 2 + PI / 2 + [-0.32, 0.32, 0.628][i % 3]! : (i / 10) * PI * 2 + PI / 2;
  const q = big ? (i % 3 === 2 ? r * 0.62 : r) : i % 2 ? r * 0.76 : r;
  return [Math.cos(t) * q, Math.sin(t) * q];
}), 0.022, r * 0.3, 0.8);
/** A gem with a raised face. */
const gem = (w: number, y: number, t = 0.022): THREE.BufferGeometry => raised([[0, -y / 2], [w / 2, 0], [0, y / 2], [-w / 2, 0]], t, Math.min(w, y) * 0.24, 0.72);
const quad = (w: number, y: number): THREE.BufferGeometry => flatPoly([[-w / 2, -y / 2], [w / 2, -y / 2], [w / 2, y / 2], [-w / 2, y / 2]]);
/** A five-pointed star. */
const star = (s: number): THREE.BufferGeometry => raised(Array.from({ length: 10 }, (_, i): [number, number] => {
  const t = (i / 10) * PI * 2 + PI / 2;
  const q = i % 2 ? s * 0.45 : s;
  return [Math.cos(t) * q, Math.sin(t) * q];
}), 0.014, s * 0.2);

export const HATS: Record<string, HatDef> = {
  // sheet: woven straw, a brim that droops all round, a green ribbon tied in a bow behind
  straw_hat: { hides: 'front', fallback: ['gold', 'tan'], build: (f, a, _b, accent = 'green') => {
    const h = hat(f, -0.1);
    const weave = (i: number, j: number): number => ((i + j) % 2 ? 1 : 0.86);
    const b = brimRings(h, 0.17, 0.035);
    h.shell([h.r(0.205, -0.3, { e: 0.8 }), h.r(0.2, -0.14, { e: 0.6 }), h.r(0.155, -0.055), h.r(0.08, -0.024), h.r(0.02, -0.01), ...b.slice(1)], a, { cell: weave, cols: 16 });
    h.shell([h.r(0.088, -0.02, { sh: 0.8 }), h.r(0.086, -0.006), h.r(0.024, 0.008, { sh: 0.86 })], accent, { cols: 16 });
    const z = -(h.hd + 0.03);
    bow(f, 'head', accent, [0, seat(f) + 0.075, z], 0.23, true);
  } },
  // a knitted cap: ribs over the crown, a rolled ribbed brim, a fat pompom
  wool_cap: { hides: 'front', fallback: ['crimson', 'clay'], build: (f, a, b) => {
    const h = hat(f, -0.04);
    h.shell([h.r(0.255, -0.33, { e: 0.8 }), h.r(0.235, -0.18, { fold: 0.012, e: 0.65 }), h.r(0.165, -0.04, { fold: 0.02 }), h.r(0.06, 0.026, { fold: 0.02, sh: 0.86 })], a, { folds: 11, crease: 0.8 });
    h.shell([h.r(0.09, 0.0, { sh: 0.7 }), h.r(0.092, 0.046, { fold: 0.012 }), h.r(0.0, 0.052, { fold: 0.012, sh: 0.92 }), h.r(-0.012, 0.0, { sh: 0.5 })], b, { folds: 11, crease: 0.76 });
    f.ball('head', 0.1, b, 0, seat(f) + 0.3, -0.04, 1, 0.92, 1, 2);
  } },
  // sheet: a white band with a red ribbon under it, a high cloud of puffs on top, the ribbon knotted behind
  cook_cap: { hides: 'front', fallback: ['white', 'cream'], build: (f, a, b) => {
    const h = hat(f, -0.05);
    void b;
    h.shell([h.r(0.1, 0.0, { sh: 0.72 }), h.r(0.095, 0.03), h.r(0.03, 0.026)], a);
    h.shell([h.r(0.034, 0.02), h.r(0.028, 0.034), h.r(-0.008, 0.032, { sh: 0.88 }), h.r(-0.012, 0.0, { sh: 0.5 })], 'crimson');
    h.shell([
      h.r(0.4, -0.34, { e: 0.9, sh: 0.86 }),
      h.r(0.4, -0.17, { e: 0.8, fold: 0.03 }),
      h.r(0.34, 0.06, { e: 0.75, fold: 0.06 }),
      h.r(0.235, 0.135, { e: 0.72, fold: 0.07 }),
      h.r(0.125, 0.085, { e: 0.66, fold: 0.05, sh: 0.86 }),
      h.r(0.085, 0.02, { sh: 0.6 }),
    ], a, { folds: 8, crease: 0.82 });
    bow(f, 'head', 'crimson', [0, seat(f) + 0.0, -(h.hd + 0.045)], 0.2, true);
  } },
  // rare. Sheet: a big soft green beret in gores, slouched back, a gold button over the brow and a curling red plume
  feather_cap: { hides: 'front', fallback: ['forest', 'green'], build: (f, a, b, accent) => {
    const h = hat(f, -0.14);
    h.shell([h.r(0.045, 0.0, { sh: 0.6 }), h.r(0.045, 0.02), h.r(-0.01, 0.018, { sh: 0.86 })], b);
    h.shell([
      h.r(0.2, -0.34, { e: 0.9 }),
      h.r(0.185, -0.14, { e: 0.76, fold: 0.012 }),
      h.r(0.125, 0.09, { e: 0.72, fold: 0.03 }),
      h.r(0.075, 0.115, { e: 0.7, fold: 0.034, sh: 0.9 }),
      h.r(0.035, 0.01, { sh: 0.55 }),
    ], a, { folds: 8, crease: 0.82 });
    h.put(button(0.03, 0.026, 6), a, 0, 0.2, -0.01, { rx: -PI / 2 });
    h.put(button(0.06, 0.036, 9), 'gold', -h.hw * 0.42, 0.075, h.hd + 0.09, { kind: 'metal', ry: -0.2 });
    plume(h, accent ?? 'red', accent ?? 'crimson', -h.hw * 0.42, 0.08, h.hd + 0.06, 0.15, 1.15, -1.5, -0.5);
  } },
  // a soft hood close round the face with a rounded point, on a short shoulder cape
  hood_coif: { hides: 'all', fallback: ['green', 'pine'], build: (f, a, b) => {
    hood(f, a, { trim: b, peak: 0.12, peakBack: 0.14 });
    shoulders(f, a, b);
  } },
  // rare. Sheet: a tall top hat, a curled brim, a red ribbon with a gold buckle in front and a bow behind
  tavern_keeper_hat: { hides: 'front', fallback: ['walnut', 'gold'], build: (f, a, b) => {
    const h = hat(f, -0.1);
    const br = brimRings(h, 0.125, 0.0, 0.026, (th) => ({ dy: 0.035 * Math.abs(Math.sin(th)) }));
    h.shell([h.r(0.322, -0.3, { e: 0.8, sh: 0.9 }), h.r(0.335, -0.04), h.r(0.32, -0.02), h.r(0.15, -0.05), h.r(0.02, -0.03), ...br.slice(1)], a);
    h.shell([h.r(0.108, -0.045, { sh: 0.7 }), h.r(0.102, -0.03), h.r(0.026, -0.014, { sh: 0.86 })], 'crimson');
    h.put(raised([[-0.055, -0.045], [0.055, -0.045], [0.055, 0.045], [-0.055, 0.045]], 0.018, 0.012), b, 0, 0.064, h.hd - 0.032, { kind: 'metal' });
    h.put(patch(0.055, 0.04, 0.006), 'walnut', 0, 0.064, h.hd - 0.013);
    bow(f, 'head', 'crimson', [0, seat(f) + 0.125, -(h.hd + 0.012)], 0.2, true);
  } },
  // rare: a waxed bucket hat, stitched brim, a plain band
  fisher_hat: { hides: 'front', fallback: ['navy', 'sky'], build: (f, a, b) => {
    const h = hat(f, -0.1);
    const br = brimRings(h, 0.12, 0.07);
    h.shell([h.r(0.2, -0.3, { e: 0.8 }), h.r(0.196, -0.11, { e: 0.6 }), h.r(0.17, -0.05), h.r(0.02, 0.0), ...br.slice(1)], [a, a, a, a, a, b, a]);
    h.shell([h.r(0.085, -0.02, { sh: 0.75 }), h.r(0.08, -0.004), h.r(0.026, 0.01, { sh: 0.86 })], b);
  } },
  // rare, the fishmonger's: a broad flat hat woven of reeds, a green band, a cattail and two blades of reed stuck in it, a brass hook (the sheen)
  reedbrim_hat: { hides: 'front', fallback: ['sand', 'forest'], build: (f, a, b) => {
    const h = hat(f, -0.09);
    const br = brimRings(h, 0.235, 0.05);
    h.shell([h.r(0.2, -0.27, { e: 0.8 }), h.r(0.19, -0.1, { e: 0.6 }), h.r(0.1, -0.03), h.r(0.02, 0.0), ...br.slice(1)], (i, j) => (j >= 4 ? 'oak' : j % 2 ? a : 'tan'));
    h.shell([h.r(0.088, -0.018, { sh: 0.75 }), h.r(0.083, -0.002), h.r(0.024, 0.012, { sh: 0.86 })], b);
    const x = h.hw + 0.015;
    h.put(blade(0.05, 0.36, 0.014, 1, 0.5), 'green', x, 0.05, 0.03, { rz: -0.62, rx: -0.2 });
    h.put(blade(0.045, 0.27, 0.014, 1, 0.5), b, x, 0.05, 0.09, { rz: -0.95, rx: 0.1 });
    f.box('head', 0.02, 0.24, 0.02, 'tan', x + 0.03, seat(f) + 0.15, -0.06, { s: 0, rz: -0.22 });
    f.box('head', 0.055, 0.12, 0.055, 'walnut', x + 0.075, seat(f) + 0.31, -0.06, { r: 0.022, s: 1, rz: -0.22 });
    h.on(oval(0.05, 0.07, 7), 'gold', h.r(0.055, 0.008), -0.5, 0.01, { kind: 'sheen' });
  } },
  // rare: a bandit's cap of black cloth, its band knotted behind (no skull: owner 24 Dec, no symbols)
  skull_cap: { hides: 'front', fallback: ['night', 'slate'], build: (f, a, b) => {
    const h = hat(f, -0.06);
    h.shell([h.r(0.19, -0.33, { e: 0.8 }), h.r(0.17, -0.12, { e: 0.6 }), h.r(0.1, 0.004), h.r(0.03, 0.03)], a);
    h.shell([h.r(0.045, 0.01, { sh: 0.7 }), h.r(0.042, 0.04), h.r(-0.015, 0.038, { sh: 0.86 }), h.r(-0.018, 0.0, { sh: 0.5 })], b);
    bow(f, 'head', b, [0, seat(f) + 0.015, -(h.hd + 0.045)], 0.17, true);
  } },
  // ultra rare. Sheet: a thick wreath of leaves with a big white blossom in front and pink and lilac flowers all round
  flower_crown: { hides: 'front', onHair: true, fallback: ['pine', 'orchid'], build: (f, a, b) => {
    const { hw, hd } = dims(f);
    const y0 = seat(f) + 0.005;
    const y1 = y0 + 0.036;
    const g0 = ringGrow(f, y0, y1, 0.014);
    // the band is the FIRST piece of the hat (blocky.test measures that it hugs the head)
    slab(f, a, g0, y0, y1, { s: 1 }, 0);
    const R: Ring = { y: (y0 + y1) / 2, rx: hw + g0, rz: hd + g0, e: 0.55 };
    const n = f.few(14);
    for (let i = 0; i < n; i++) {
      const th = ((i + 0.5) / n) * PI * 2;
      const p = ringPoint(R, th);
      f.add('head', blade(0.11, 0.17, 0.024), i % 3 === 0 ? a : i % 3 === 1 ? 'green' : 'forest', p.x, p.y, p.z, { ry: th, rz: i % 2 ? 0.75 : -2.2, rx: 0.12 });
    }
    const flowers: [number, number, PaletteName, PaletteName][] = [
      [0, 0.12, 'white', 'gold'], [0.62, 0.085, 'rose', 'butter'], [-0.62, 0.085, 'rose', 'butter'], [PI / 2, 0.095, b, 'butter'], [-PI / 2, 0.095, b, 'butter'],
      [PI, 0.115, 'white', 'gold'], [PI - 0.7, 0.085, 'rose', 'butter'], [PI + 0.7, 0.085, b, 'butter'],
    ];
    for (const [th, r, c, mid] of flowers) {
      const p = ringPoint(R, th);
      const k = 0.022;
      const [x, y, z] = [p.x + Math.sin(th) * k, p.y + r * 0.22, p.z + Math.cos(th) * k];
      f.add('head', petals(r, r > 0.1), c, x, y, z, { ry: th });
      f.add('head', button(r * 0.3, r * 0.2, 6), mid, x + Math.sin(th) * 0.02, y, z + Math.cos(th) * 0.02, { ry: th });
    }
  } },
  // ultra rare. Sheet: a steel helm open at the face, the slotted visor pushed up over the brow, a gold hinge on each ear, a jaw
  // guard, a great red plume sweeping back
  knight_helm: { hides: 'all', fallback: ['steel', 'silver'], build: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e: 0.5, z: -0.005, ...o });
    const M: Paint = [a, 'metal'];
    const S: Paint = [b, 'metal'];
    // the skull and the jaw: one shell, open at the face, closed again under the chin
    const gap = [-0.02, -0.02, -0.02, -0.02, 0.62, 0.7, 0.5, -0.03, -0.03];
    shell(f, 'head', [R(t + 0.13, -0.3, { e: 0.9 }), R(t + 0.1, -0.16, { e: 0.7 }), R(t, 0.02), R(t - 0.1, 0.05), R(t - 0.14, 0.052), R(0.17, 0.052), R(0.085, 0.056), R(0.04, 0.05), R(-0.03, 0.0, { sh: 0.8 })], (i, j) => (i < 0 || i >= 12 ? (j > 3 && j < 7 ? 'outline' : null) : i === 0 || i === 11 ? S : j === 7 ? S : M), {
      ts: [0, 0.035, 0.12, 0.2, 0.29, 0.39, 0.5, 0.61, 0.71, 0.8, 0.88, 0.965, 1],
      arc: (j) => [gap[j]!, PI * 2 - gap[j]!],
      lip: [0.9, 0.05],
    });
    // the raised visor: a snout of plate with four dark slits
    const V: Ring[] = [R(t + 0.02, 0.02, { sh: 0.8 }), R(t + 0.0, 0.075), R(t - 0.1, 0.105, { at: (th) => ({ k: 1 + 0.05 * Math.cos(th) }) }), R(t - 0.16, 0.1), R(t - 0.15, 0.03, { sh: 0.4 })];
    shell(f, 'head', V, (_i, j) => (j === 2 ? S : j === 3 ? 'outline' : M), { cols: 8, arc: () => [-1.25, 1.25] });
    for (const x of [-0.195, -0.07, 0.07, 0.195]) f.add('head', quad(0.05, 0.095), 'ink', x, t - 0.05, hd + (Math.abs(x) > 0.1 ? 0.094 : 0.108), { rx: -0.3 });
    for (const sx of [-1, 1]) f.add('head', button(0.085, 0.04, 10), 'gold', sx * (hw + 0.07), t - 0.13, 0.03, { ry: (sx * PI) / 2, kind: 'metal' });
    f.box('head', 0.05, 0.05, hd * 1.35, b, 0, t + 0.115, -0.05, { s: 0, kind: 'metal' });
    // the plume
    f.add('head', button(0.055, 0.05, 8), 'gold', 0, t + 0.13, -0.02, { rx: -PI / 2, kind: 'metal' });
    // three thick feathers in the helm's middle plane: up out of the socket, over and down behind
    for (const [len, w, lean, curl, dy, c] of [[0.56, 0.22, 0.75, 2.2, -0.02, 'crimson'], [0.42, 0.2, 0.35, 2.3, -0.01, 'red'], [0.27, 0.16, -0.1, 1.9, 0.0, 'crimson']] as const) f.add('head', feather(len, w, 0.075, curl, [0.5, 1, 1, 0.8, 0.45, 0]), c, 0, t + 0.13 + dy, -0.02, { ry: PI / 2, rz: -lean });
  } },
  // legendary. Sheet: a flaring gold crown, tall points with a great one in front, red gems all round. A glowing gem and glints.
  gold_crown: { hides: 'front', low: crownLow, fallback: ['gold', 'butter'], build: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const y = t - 0.075;
    const top = (th: number): { dy: number; k: number } => {
      const up = Math.cos(th * 8) > 0;
      const front = Math.cos(th) > 0.98;
      return { dy: up ? (front ? 0.14 : 0.075) : -0.035, k: up ? 1.05 : 1 };
    };
    const R = (yy: number, g: number, o: Partial<Ring> = {}): Ring => ({ y: yy, rx: hw + g, rz: hd + g, e: 0.6, ...o });
    const G: Paint = [a, 'metal'];
    const out = [R(y + 0.15, 0.052, { at: top }), R(y + 0.055, 0.03), R(y + 0.052, 0.046), R(y + 0.012, 0.042), R(y + 0.008, 0.028), R(y - 0.014, -0.045, { sh: 0.7 })];
    shell(f, 'head', out, [G, G, [b, 'metal'], G, G], { cols: 16, keep: true });
    shell(f, 'head', [R(y + 0.152, 0.046, { at: top }), R(y + 0.03, -0.01, { sh: 0.6 })], G, { cols: 16, keep: true, arc: () => [PI * 2, 0] });
    for (let i = 0; i < 8; i++) {
      const th = (i / 8) * PI * 2;
      const p = ringPoint(R(y + (i ? 0.105 : 0.125), 0.05), th);
      f.add('head', i ? gem(0.06, 0.08) : gem(0.11, 0.15, 0.03), 'red', p.x, p.y, p.z, { ry: th, rx: 0, kind: i ? 'matte' : 'glow' });
      const q = ringPoint(R(y + (i ? 0.24 : 0.305), 0.075), th);
      f.ball('head', i ? 0.022 : 0.03, b, q.x, q.y, q.z, 1, 1, 1, 1, { kind: 'metal' });
    }
    f.add('head', glintGeo(0.06, 11), 'white', hw * 0.8, y + 0.29, hd * 0.75, { kind: 'spark' });
    f.add('head', glintGeo(0.075, 12), 'white', -hw * 0.45, y + 0.33, hd * 0.9, { kind: 'spark' });
    f.add('head', glintGeo(0.05, 13), 'white', 0.1, y + 0.3, -hd, { kind: 'spark' });
  } },
  // legendary: a drowned king's crown, bent, one point broken, weed over the band, a shell and a glowing pearl
  sunken_crown_hat: { hides: 'front', low: crownLow, fallback: ['forest', 'silver'], build: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const y = t - 0.075;
    const R = (yy: number, g: number, o: Partial<Ring> = {}): Ring => ({ y: yy, rx: hw + g, rz: hd + g, e: 0.6, ...o });
    const hs = [0.12, 0.05, 0.075, 0.03, 0.09, 0.0, 0.07, 0.08];
    const top = (th: number): { dy: number; k: number } => {
      const i = Math.round((((th / (PI * 2)) % 1) + 1) * 8) % 8;
      const up = Math.cos(th * 8) > 0;
      return { dy: up ? hs[i]! : -0.045, k: up ? 1.06 : 1 };
    };
    const o = { cols: 16, keep: true };
    shell(f, 'head', [R(y + 0.15, 0.05, { at: top }), R(y + 0.055, 0.03), R(y + 0.05, 0.044), R(y + 0.0, 0.04), R(y - 0.014, -0.045, { sh: 0.65 })], [[b, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal']], o);
    shell(f, 'head', [R(y + 0.152, 0.044, { at: top }), R(y + 0.03, -0.01, { sh: 0.55 })], [a, 'metal'], { ...o, arc: () => [PI * 2, 0] });
    for (const [th, len, w] of [[-0.75, 0.2, 0.06], [-0.5, 0.13, 0.045], [0.95, 0.17, 0.055], [2.2, 0.22, 0.06], [3.7, 0.18, 0.05]] as const) {
      const p = ringPoint(R(y + 0.05, 0.052), th);
      f.add('head', blade(w, len, 0.014), 'green', p.x, p.y, p.z, { ry: th, rx: PI });
    }
    f.add('head', petals(0.055), 'rose', -0.12, y + 0.045, hd + 0.045, {});
    f.ball('head', 0.05, 'cyan', 0, y + 0.11, hd + 0.05, 1, 1, 0.7, 2, { kind: 'glow' });
    f.add('head', glintGeo(0.06, 21), 'white', 0.09, y + 0.2, hd + 0.08, { kind: 'spark' });
    f.add('head', glintGeo(0.05, 22), 'cyan', -hw * 0.8, y + 0.25, 0.1, { kind: 'spark' });
  } },
  // rare: a round pit helmet with ribs, a leather strap and a brass lamp with a glowing face
  miner_lamp_cap: { hides: 'front', fallback: ['orange', 'butter'], build: (f, a, b) => {
    const h = hat(f, -0.05);
    const br = brimRings(h, 0.07, 0.012, 0.024, (th) => ({ dy: -0.012 * Math.cos(th) }));
    h.shell([h.r(0.215, -0.33, { e: 0.85 }), h.r(0.19, -0.13, { e: 0.66, fold: 0.012 }), h.r(0.11, 0.0, { fold: 0.012 }), h.r(0.03, 0.022), ...br.slice(1)], a, { folds: 8, crease: 0.86 });
    h.shell([h.r(0.075, 0.012, { sh: 0.7 }), h.r(0.072, 0.03), h.r(0.035, 0.034, { sh: 0.86 })], 'walnut');
    h.put(button(0.105, 0.05, 10), 'slate', 0, 0.09, h.hd + 0.02, { kind: 'metal' });
    f.ball('head', 0.085, 'slate', 0, seat(f) + 0.09, h.hd + 0.035, 1, 1, 0.7, 1, { kind: 'metal' });
    h.put(button(0.072, 0.022, 10), b, 0, 0.087, h.hd + 0.09, { kind: 'glow' });
    h.put(oval(0.05, 0.045, 6), 'white', -0.015, 0.1, h.hd + 0.113, { kind: 'glow' });
  } },
  // 3D role-only hats (roles3d.ts).
  kettle_helm: { hides: 'front', fallback: ['steel', 'silver'], build: (f, a, b) => {
    const h = hat(f, -0.08);
    const br = brimRings(h, 0.125, 0.055);
    h.shell([h.r(0.225, -0.33, { e: 0.85 }), h.r(0.195, -0.14, { e: 0.66 }), h.r(0.11, -0.01), h.r(0.02, 0.008), ...br.slice(1)], [[a, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal'], [b, 'metal'], a]);
    h.shell([h.r(0.075, -0.002, { sh: 0.75 }), h.r(0.072, 0.014), h.r(0.03, 0.022, { sh: 0.86 })], [b, 'metal']);
  } },
  merchant_hat: { hides: 'front', fallback: ['plum', 'gold'], build: (f, a, b) => {
    const h = hat(f, -0.12);
    h.shell([h.r(0.06, 0.0, { sh: 0.7 }), h.r(0.056, 0.02), h.r(-0.01, 0.018, { sh: 0.86 })], [b, 'metal']);
    h.shell([h.r(0.215, -0.33, { e: 0.9, x: 0.03 }), h.r(0.2, -0.14, { e: 0.76, x: 0.03, fold: 0.012 }), h.r(0.135, 0.09, { e: 0.72, x: 0.02, fold: 0.03 }), h.r(0.085, 0.1, { e: 0.7, x: 0.015, fold: 0.034, sh: 0.9 }), h.r(0.045, 0.01, { sh: 0.55 })], a, { folds: 8, crease: 0.82 });
    h.put(button(0.05, 0.03, 8), b, h.hw * 0.5, 0.07, h.hd + 0.08, { kind: 'metal', ry: 0.25 });
    plume(h, 'cream', 'sand', h.hw * 0.5, 0.1, h.hd + 0.05, -0.15, 1.05, 1.5, -0.5);
  } },
  circlet: { hides: 'front', onHair: true, fallback: ['gold', 'sky'], build: (f, a, b) => {
    const { hd, t, k } = dims(f);
    const y = t - 0.1 * k;
    // NO HAIR (3 Dec late): the band hugs the bare head; the gem sits on its front.
    const g = ringGrow(f, y, y + 0.034, 0.012);
    slab(f, a, g, y, y + 0.034, { kind: 'metal' }, 0);
    f.add('head', raised([[-0.07, -0.02], [0, -0.05], [0.07, -0.02], [0, 0.085]], 0.02, 0.012), a, 0, y + 0.02, hd + g, { kind: 'metal' });
    f.add('head', gem(0.05, 0.075), b, 0, y + 0.02, hd + g + 0.018, { kind: 'glow' });
  } },
};
/** The short shoulder cape a hood stands on. */
function shoulders(f: F, a: PaletteName, trim: PaletteName, kind?: MatKind, grow = 0): void {
  const P = f.P;
  const W = P.torsoW / 2 + grow;
  const D = P.torsoD / 2 + grow;
  shell(f, 'head', [
    { y: 0.035, rx: W * 0.8, rz: D * 0.95, sh: 0.62 },
    { y: 0.012, rx: W + 0.02, rz: D + 0.035 },
    { y: -0.06, rx: W + 0.085, rz: D + 0.075, fold: 0.012 },
    { y: -0.09, rx: W + 0.095, rz: D + 0.082, fold: 0.014, sh: 0.92 },
    { y: -0.086, rx: W + 0.03, rz: D + 0.03, sh: 0.4 },
  ], [a, a, kind ? [trim, kind] : trim, 'outline'], { folds: 6, crease: 0.82 });
}

// rare, SHEEN. Sheet: a violet wizard's hat, a wide drooping brim edged in gold, a tall crown that bends over at its tip, a gold band
// (no diamond on it: owner 24 Dec)
HATS.pointed_hat = { hides: 'front', fallback: ['plum', 'gold'], build: (f, a, b) => {
  const h = hat(f, -0.1);
  const t = (y: number, k: number, x: number, z: number, sh = 1): Ring => ({ y, rx: k, rz: k * 0.92, x, z: -0.01 + z, e: 0.8, sh, fold: 0.012 });
  h.shell([t(0.5, 0.05, 0.05, -0.09, 0.85), t(0.42, 0.085, 0.03, -0.075), t(0.3, 0.15, 0.0, -0.035), t(0.19, 0.225, 0, -0.01, 0.94), h.r(0.1, -0.045, { e: 0.66 }), h.r(0.02, -0.01, { sh: 0.8 })], a, { folds: 6, crease: 0.84 });
  // the tip: bent over backwards and hanging
  h.put(feather(0.3, 0.13, 0.055, 2.6, [0.75, 0.95, 0.8, 0.55, 0]), a, 0.045, 0.46, -0.085, { rx: -0.35, rz: 0.1 });
  const br = brimRings(h, 0.185, 0.075);
  h.shell([br[0]!, br[1]!, h.r(-0.055, 0.155, { e: 0.6 }), br[2]!, br[3]!, br[4]!], [a, a, [b, 'sheen'], [b, 'metal'], a], { cols: 16 });
  h.shell([h.r(0.1, -0.05, { e: 0.66, sh: 0.8 }), h.r(0.092, -0.022, { e: 0.66 }), h.r(0.02, 0.012, { e: 0.6 }), h.r(0.0, 0.0, { sh: 0.7 })], [b, 'sheen']);
} };

// level 80, rare, SHEEN (sheet haardset): soft taupe felt, a full crown whose tip folds over to one side, a drooping brim, a broad cream band
HATS.hearthkeeper_hat = { hides: 'front', fallback: ['walnut', 'cream'], build: (f, a, b) => {
  const from = f.pieces.length;
  const h = hat(f, -0.1);
  const dip = (th: number): { dy: number } => ({ dy: -0.022 * Math.sin(th) ** 2 });
  const br = brimRings(h, 0.165, 0.05, 0.03, dip);
  h.shell([h.r(0.12, -0.03, { e: 0.62 }), h.r(0.02, -0.004, { sh: 0.85 }), ...br.slice(1)], a, { cols: 16 });
  // [x, y, half width, half depth] along the crown
  h.put(bentCone([[0, 0.1, h.hw - 0.03, h.hd - 0.03], [0, 0.19, h.hw - 0.045, h.hd - 0.04], [0.005, 0.28, h.hw - 0.1, h.hd - 0.08], [0.01, 0.34, h.hw - 0.18, h.hd - 0.14], [0.02, 0.38, 0.1, 0.1], [0.02, 0.388, 0.01, 0.01]]), a, 0, 0, -0.02);
  // the tip is a horn of its own that grows out of the crown (one tube round so tight a bend tears open on its inner side)
  h.put(bentCone([[0.0, 0.25, 0.22, 0.19], [0.08, 0.36, 0.18, 0.17], [0.185, 0.405, 0.125, 0.13], [0.27, 0.372, 0.09, 0.096], [0.313, 0.306, 0.066, 0.07], [0.316, 0.272, 0.01, 0.01]]), a, 0, 0, -0.02);
  h.shell([h.r(0.125, -0.036, { e: 0.6, sh: 0.8 }), h.r(0.12, -0.008, { e: 0.6 }), h.r(0.032, 0.014, { e: 0.56 }), h.r(0.022, -0.004, { sh: 0.7 })], [b, 'sheen'], { cols: 16 });
  f.dye(from, { walnut: '#7a645c', cream: '#ecd3a8' });
} };

// rare, SHEEN: a trapper's cap: rust wool in gores, a thick turned-up fur brim and fur ear flaps past the cheeks
HATS.woodsman_cap = { hides: 'front', fallback: ['rust', 'tan'], build: (f, a, b) => {
  const h = hat(f, -0.05);
  h.shell([h.r(0.24, -0.33, { e: 0.85 }), h.r(0.22, -0.16, { e: 0.66, fold: 0.01 }), h.r(0.15, -0.02, { fold: 0.016 }), h.r(0.06, 0.02, { sh: 0.8 })], a, { folds: 8, crease: 0.84 });
  h.shell([h.r(0.115, 0.01, { sh: 0.7 }), h.r(0.125, 0.06, { fold: 0.02 }), h.r(0.02, 0.075, { fold: 0.024, sh: 0.94 }), h.r(-0.02, 0.0, { sh: 0.5 })], b, { folds: 10, crease: 0.8 });
  for (const sx of [-1, 1]) {
    const q = (y: number, rx: number, rz: number, x: number, sh = 1, fold = 0.014): Ring => ({ y, rx, rz, x: sx * x, z: -0.01, e: 0.75, sh, fold });
    shell(f, 'head', [q(seat(f) + 0.02, 0.03, 0.08, h.hw + 0.02, 0.8), q(seat(f) - 0.04, 0.05, 0.11, h.hw + 0.05), q(seat(f) - 0.17, 0.055, 0.105, h.hw + 0.075), q(seat(f) - 0.235, 0.03, 0.06, h.hw + 0.08, 0.8), q(seat(f) - 0.245, 0.004, 0.01, h.hw + 0.08, 0.7, 0)], b, { folds: 5, crease: 0.82 });
  }
  f.ball('head', 0.05, a, 0, seat(f) + 0.255, -0.03, 1, 0.8, 1, 1, { kind: 'sheen' });
} };
// rare, SHEEN: a wide soft velvet beret slouched to one side, a brooch and two long white plumes sweeping past the head
HATS.plumed_beret = { hides: 'front', fallback: ['plum', 'gold'], build: (f, a, b) => {
  const h = hat(f, -0.1);
  h.shell([h.r(0.05, 0.0, { sh: 0.6 }), h.r(0.048, 0.02), h.r(-0.01, 0.018, { sh: 0.86 })], [b, 'sheen']);
  const lean = (th: number): { dy: number } => ({ dy: -0.028 * Math.sin(th) });
  h.shell([h.r(0.22, -0.33, { e: 0.9, x: 0.05 }), h.r(0.2, -0.13, { e: 0.76, x: 0.06, fold: 0.012, at: lean }), h.r(0.145, 0.12, { e: 0.72, x: 0.05, fold: 0.034, at: lean }), h.r(0.108, 0.13, { e: 0.7, x: 0.045, fold: 0.036, sh: 0.9, at: lean }), h.r(0.04, 0.01, { sh: 0.55 })], a, { folds: 8, crease: 0.8 });
  h.put(button(0.055, 0.034, 9), b, h.hw * 0.75, 0.06, h.hd + 0.07, { ry: 0.5, kind: 'sheen' });
  plume(h, 'white', 'silver', h.hw * 0.78, 0.08, h.hd + 0.02, -0.5, 1.25, 1.5, -0.5);
  h.put(feather(0.42, 0.13, 0.028, 1.5), 'cream', h.hw * 0.7, 0.1, h.hd - 0.06, { rz: 0.05, rx: -0.6 });
} };
// common: a broad floppy travelling hat with a cord and a green feather tucked in it
HATS.peddler_hat = { hides: 'front', fallback: ['oak', 'sand'], build: (f, a, b) => {
  const h = hat(f, -0.07);
  const br = brimRings(h, 0.18, 0.045, 0.024, (th) => ({ dy: 0.026 * Math.cos(th * 3 + 0.6) }));
  h.shell([h.r(0.17, -0.3, { e: 0.8, sh: 0.86 }), h.r(0.195, -0.12, { e: 0.66 }), h.r(0.15, -0.05), h.r(0.02, -0.01), ...br.slice(1)], a, { cols: 16 });
  h.shell([h.r(0.08, -0.028, { sh: 0.75 }), h.r(0.076, -0.012), h.r(0.026, 0.004, { sh: 0.86 })], b);
  h.put(blade(0.085, 0.27, 0.022), 'green', -h.hw * 0.72, 0.05, h.hd * 0.75, { rz: 0.55, rx: -0.3 });
} };
// common: a white sailor's cap: a soft round top on a navy band, a glossy peak
HATS.sailor_cap = { hides: 'front', fallback: ['white', 'navy'], build: (f, a, b) => {
  const h = hat(f, -0.06);
  h.shell([h.r(0.1, 0.0, { sh: 0.7 }), h.r(0.096, 0.024), h.r(-0.01, 0.024, { sh: 0.88 }), h.r(-0.014, 0.0, { sh: 0.5 })], b);
  h.shell([h.r(0.2, -0.34, { e: 0.9, sh: 0.9 }), h.r(0.215, 0.02, { e: 0.7 }), h.r(0.19, 0.085, { e: 0.68 }), h.r(0.15, 0.08, { e: 0.68, sh: 0.92 }), h.r(0.085, 0.014, { sh: 0.62 })], a);
  peak(h, b, 0.15);
} };
// D24 Last Table cap, rare: a navy page's cap, a cream piping, a peak, a folded napkin with a brass pin at the side
HATS.last_table_cap = { hides: 'front', fallback: ['navy', 'cream'], build: (f, a, b) => {
  const h = hat(f, -0.06);
  h.shell([h.r(0.075, 0.004, { sh: 0.7 }), h.r(0.072, 0.026), h.r(0.05, 0.026), h.r(-0.01, 0.024, { sh: 0.88 }), h.r(-0.014, 0.0, { sh: 0.5 })], [b, b, 'dusk', 'dusk']);
  const lean = (th: number): { dy: number } => ({ dy: -0.03 * Math.sin(th) });
  h.shell([h.r(0.225, -0.33, { e: 0.9 }), h.r(0.215, -0.1, { e: 0.7, at: lean }), h.r(0.165, 0.055, { e: 0.66, at: lean }), h.r(0.125, 0.06, { e: 0.66, sh: 0.92, at: lean }), h.r(0.065, 0.012, { sh: 0.6 })], a);
  peak(h, a, 0.14);
  for (const sx of [-1, 1]) h.put(button(0.026, 0.016, 7), 'gold', sx * 0.15, 0.025, h.hd + 0.018, { kind: 'metal' });
  for (const [rz, len, c] of [[-0.25, 0.23, b], [-0.62, 0.21, 'sand'], [0.12, 0.2, b]] as const) h.put(blade(0.12, len, 0.024, 1, 0.6), c, h.hw + 0.03, 0.05, 0.04 + rz * 0.03, { rz, ry: PI / 2 - 0.5 });
  h.put(button(0.042, 0.03, 8), 'gold', h.hw + 0.05, 0.075, 0.06, { ry: PI / 2, kind: 'metal' });
} };
/** A cap's peak: a curved tongue over the brow (upper side, edge, underside). */
function peak(h: Hat, c: PaletteName, out: number): void {
  const reach = (k: number): ((th: number) => { k: number; dy: number }) => (th) => ({ k: 1 + (k / h.hd) * Math.max(0, Math.cos(th * 1.35)), dy: -0.035 * (k / 0.15) * Math.max(0, Math.cos(th * 1.35)) });
  h.shell([h.r(0.014, 0.012, { sh: 0.75 }), h.r(0.004, 0.016, { at: reach(out) }), h.r(-0.014, 0.014, { at: reach(out), sh: 0.8 }), h.r(-0.006, 0.0, { sh: 0.45 })], c, { cols: 8, arc: () => [-1.1, 1.1] });
}

// ultra rare, TWINKLE: a jester's cap: crimson and gold gores, a dagged collar, two fat horns curling out and down to round gold bells
HATS.jester_cap = { hides: 'front', fallback: ['crimson', 'gold'], build: (f, a, b) => {
  const h = hat(f, -0.04);
  const s = seat(f);
  h.shell([h.r(0.23, -0.33, { e: 0.85 }), h.r(0.2, -0.14, { e: 0.66 }), h.r(0.1, 0.004), h.r(0.03, 0.022)], (i) => (i < 7 ? b : a));
  // the dagged band: points hanging over the brow all round
  const dag = (th: number): { dy: number } => ({ dy: Math.cos(th * 9) > 0 ? -0.05 : 0.02 });
  h.shell([h.r(0.075, 0.012, { sh: 0.7 }), h.r(0.07, 0.044), h.r(0.0, 0.062, { at: dag }), h.r(0.004, 0.02, { at: dag, sh: 0.45 })], [b, b, 'outline'], { cols: 18, turn: 0, keep: true });
  for (const sx of [-1, 1]) {
    const c = sx < 0 ? a : b;
    // the horn rises out of the crown, bends out, and its end hangs
    const q = (y: number, k: number, x: number, sh = 1): Ring => ({ y: s + y, rx: k, rz: k, x: sx * x, z: -0.04, e: 0.85, sh });
    shell(f, 'head', [q(0.415, 0.05, 0.335), q(0.39, 0.095, 0.3), q(0.3, 0.12, 0.23), q(0.13, 0.15, 0.16, 0.85)], c, { cols: 8 });
    shell(f, 'head', [q(0.42, 0.03, 0.36), q(0.395, 0.085, 0.39), q(0.32, 0.075, 0.455), q(0.24, 0.05, 0.5, 0.85), q(0.22, 0.02, 0.505, 0.7)], c, { cols: 8 });
    const [bx, by] = [sx * 0.51, s + 0.175];
    f.ball('head', 0.068, 'gold', bx, by, -0.04, 1, 1, 1, 1, { kind: 'metal' });
    f.box('head', 0.06, 0.014, 0.03, 'outline', bx, by - 0.03, 0.012, { s: 0 });
    f.add('head', glintGeo(0.05, sx < 0 ? 31 : 32), 'white', bx + sx * 0.05, by + 0.07, 0.0, { kind: 'spark' });
  }
  f.add('head', glintGeo(0.045, 33), 'white', 0, s + 0.27, h.hd - 0.05, { kind: 'spark' });
} };

// rare, SHEEN: a wreath of dark holly with red berries, four cream candles with small glowing flames, a gold band under it
HATS.candle_crown = { hides: 'front', onHair: true, fallback: ['forest', 'butter'], build: (f, a, b) => {
  const { hw, hd } = dims(f);
  const y0 = seat(f) + 0.005;
  const y1 = y0 + 0.04;
  const g0 = ringGrow(f, y0, y1, 0.016);
  slab(f, 'gold', g0, y0, y0 + 0.026, { s: 1, kind: 'sheen' }, 0);
  const R: Ring = { y: y1 - 0.01, rx: hw + g0 + 0.004, rz: hd + g0 + 0.004, e: 0.55 };
  const n = f.few(14);
  for (let i = 0; i < n; i++) {
    const th = ((i + 0.5) / n) * PI * 2;
    const p = ringPoint(R, th);
    f.add('head', blade(0.09, 0.14, 0.022, 1, 0.5), i % 2 ? a : 'pine', p.x, p.y, p.z, { ry: th, rz: i % 2 ? 1.15 : -1.15, rx: 0.1 });
    if (i % 3 === 0) f.ball('head', 0.03, 'red', p.x + Math.sin(th) * 0.022, p.y + 0.012, p.z + Math.cos(th) * 0.022, 1, 1, 1, 1);
  }
  for (let i = 0; i < 4; i++) {
    const p = ringPoint({ ...R, rx: R.rx - 0.03, rz: R.rz - 0.03 }, (i / 4) * PI * 2 + PI / 4);
    const q = (y: number, k: number, sh = 1): Ring => ({ y: y1 + y, rx: k, rz: k, x: p.x, z: p.z, e: 1, sh });
    shell(f, 'head', [q(0.125, 0.006, 0.8), q(0.13, 0.026), q(0.0, 0.028, 0.86), q(-0.03, 0.04, 0.8)], 'cream', { cols: 6 });
    f.ball('head', 0.03, b, p.x, y1 + 0.165, p.z, 1, 1.6, 1, 1, { kind: 'glow' });
  }
} };

// ---------- M-E MINE GEAR (19 Dec): the glowcap helm (forge-made, shared/src/mineGear.ts) ----------
// rare, SHEEN: a round slate miner's helmet, a brim all round, a copper cup on the brow holding a cluster of glowing cyan crystals
HATS.glowcap_helm = { hides: 'front', fallback: ['slate', 'cyan'], build: (f, a, b) => {
  const h = hat(f, -0.06);
  const br = brimRings(h, 0.12, 0.02, 0.028);
  h.shell([h.r(0.235, -0.33, { e: 0.85 }), h.r(0.205, -0.13, { e: 0.66 }), h.r(0.11, 0.0), h.r(0.02, 0.02), ...br.slice(1)], [[a, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal'], a]);
  h.shell([h.r(0.07, 0.008, { sh: 0.7 }), h.r(0.066, 0.026), h.r(0.026, 0.032, { sh: 0.86 })], 'walnut');
  h.shell([{ y: 0.12, rx: 0.1, rz: 0.07, z: h.hd + 0.03, e: 0.8, sh: 0.6 }, { y: 0.125, rx: 0.115, rz: 0.08, z: h.hd + 0.03, e: 0.8 }, { y: 0.03, rx: 0.075, rz: 0.055, z: h.hd + 0.03, e: 0.8, sh: 0.85 }], ['orange', 'sheen'], { cols: 8 });
  for (const [x, len, rz, w] of [[0, 0.26, 0, 0.12], [-0.05, 0.17, 0.5, 0.085], [0.05, 0.19, -0.45, 0.09]] as const) h.put(blade(w, len, w * 0.45, 1, 0.6), b, x, 0.07, h.hd + 0.035, { rz, kind: 'glow' });
} };

// ---------- SURPRISE LADDER V6 (22 Dec): the three set hats (the other set pieces: setPieces.ts) ----------
// gold (Old Mooring, navy + cyan, TWINKLE + GLOW): the LANTERNFISH HOOD: the head of a deep-sea fish worn as a hood, pale round eyes
// with a lit pupil, a row of teeth over the brow, a fin out past each cheek and a crest along the top, and its LURE: a stalk
// arching up and forward off the forehead with a glowing bulb high over the face (the outline); two glints beside the light.
HATS.lanternfish_hood = { hides: 'front', fallback: ['navy', 'cyan'], build: (f, a, b) => {
  const { hw, hd, t } = dims(f);
  const y = seat(f) + 0.01;
  slab(f, a, 0.045, y, t + 0.1, { r: dims(f).r + 0.05, top: 0.2, bot: 0.03, s: 2 }, -0.02);
  for (const sx of [-1, 1]) {
    // the cheek flap: it bends with the head and ends round
    headBand(f, a, [0.42, 0.5, 0.62, 0.76, 0.84].map((s) => s * sx), () => y + 0.05, (s) => 0.19 + 0.13 * (Math.abs(Math.abs(s) - 0.63) / 0.21) ** 2, { g: 0.045, rows: [0, 0.6, 1] });
    f.ball('head', 0.085, 'white', sx * hw * 0.66, t - 0.015, hd * 0.82, 1, 1, 0.6, 1);
    f.ball('head', 0.042, b, sx * hw * 0.66, t - 0.015, hd * 0.82 + 0.045, 1, 1, 0.6, 1, { kind: 'glow' });
    f.spike('head', 0.07, 0.3, 0.2, 'sky', sx * (hw + 0.03), t * 0.5, -0.06, { rz: -sx * 1.2 });
  }
  for (let i = -2; i <= 2; i++) f.spike('head', 0.07, 0.075, 0.045, 'white', i * 0.115, y + 0.008, hd + 0.035, { rx: Math.PI });
  for (let i = 0; i < 3; i++) f.spike('head', 0.06, 0.17 - i * 0.03, 0.16, 'sky', 0, t + 0.075, -0.06 - i * 0.14, { rx: -0.35 });
  const lz = hd * 0.5;
  f.box('head', 0.034, 0.32, 0.034, a, 0, t + 0.23, lz, { s: 0, rx: 0.45 });
  f.box('head', 0.034, 0.16, 0.034, a, 0, t + 0.385, lz + 0.135, { s: 0, rx: 1.25 });
  f.ball('head', 0.085, b, 0, t + 0.39, lz + 0.26, 1, 1, 1, 2, { kind: 'glow' });
  for (const [x, yy, seed] of [[-0.16, 0.5, 84], [0.17, 0.44, 85]] as const) f.add('head', glintGeo(0.05, seed), 'white', x, t + yy, lz + 0.24, { kind: 'spark' });
} };

// silver (Lodestar, slate + butter, SHEEN): the CANDLE-BRIM HELM: an iron kettle helm pulled down over the brow, a brim sloping low round
// it, ONE brass band and three tallow candles standing on the brim, the tall one at the front.
HATS.candle_brim_helm = { hides: 'front', fallback: ['slate', 'butter'], low: (f) => seat(f) - 0.03, build: (f, a, b) => {
  const { t } = dims(f);
  const y0 = seat(f) - 0.02;
  const h = hat(f, -0.05, y0);
  const H = t + 0.13 - y0;
  h.shell([h.r(H, -0.33, { e: 0.85 }), h.r(H * 0.86, -0.15, { e: 0.66 }), h.r(H * 0.52, 0.0), h.r(0.02, 0.03), h.r(-0.035, 0.135, { e: 0.6 }), h.r(-0.058, 0.13, { e: 0.6, sh: 0.8 }), h.r(-0.02, -0.01, { sh: 0.45 })], [[a, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal'], [a, 'metal'], a], { cols: 10 });
  h.shell([h.r(0.085, 0.008, { sh: 0.75 }), h.r(0.08, 0.03), h.r(0.036, 0.036, { sh: 0.86 })], ['gold', 'sheen'], { cols: 10 });
  for (const [x, z] of [[-(h.hw + 0.075), -0.02], [h.hw + 0.075, -0.02], [0, h.hd + 0.075]] as const) {
    const q = (y: number, k: number, sh = 1): Ring => ({ y, rx: k, rz: k, x, z, e: 1, sh });
    const top = x === 0 ? Math.max(H + 0.064, 0.264) : 0.135;
    const r = x === 0 ? 0.081 : 0.05;
    h.shell([q(top, 0.003, 0.85), q(top, r), q(0.043, r, 0.86), q(0.045, r + 0.025), q(-0.027, r + 0.01, 0.67)],
      [b, 'cream', ['night', 'metal'], ['night', 'metal']], { cols: 4 });
    h.shell([q(top + 0.041, 0.011), q(top - 0.002, 0.014)], 'walnut', { cols: 4 });
  }
} };
// silver (Gravewarden, dusk + silver, SHEEN): the WARDEN'S COWL: one deep soft hood that falls to a point behind, a silver edge round the
// face and a mantle with a silver clasp at the throat
HATS.wardens_cowl = { hides: 'all', fallback: ['dusk', 'silver'], build: (f, a, b) => {
  const P = f.P;
  hood(f, a, { trim: b, trimKind: 'sheen', peak: 0.24, peakBack: 0.26, grow: 0.055 });
  shoulders(f, a, b, 'metal', 0.02);
  f.add('head', gem(0.11, 0.13, 0.03), b, 0, -0.045, P.torsoD / 2 + 0.085, { kind: 'sheen' });
} };
