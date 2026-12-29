// SURPRISE LADDER V6 (22 Dec): the themed SET PIECES out of pouches and chests (shared/data/surprises.json themes) as real worn
// clothes. This file: the back, hand, face, shoes and outer pieces of Old Mooring (fishing chests), Lodestar (mine pouches) and
// Gravewarden (crypt run chests); their three hats are in hats.ts. slots.ts and clothes.ts spread these tables into theirs.
// The tier IS the rank (bronze common, silver rare, gold ultra rare, diamond legendary) and follows the doll's rarity ladder
// (rarityFx.ts, measured in rarityFx.test.ts): bronze = a plain honest thing; silver = ONE sheen accent and a part 0.1 outside the
// plain doll; gold = 2 to 4 glints and a part 0.2 outside; diamond = glow, rising motes and a shape no other piece has that changes a
// third of the doll's outline. Colours are the piece's fixed icon colours (a, b). No file here imports clothes.ts or slots.ts.
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from './builder.ts';
import { blade, button, sew, shell, type Ring } from './clothKit.ts';
import { cape, clasp, mantle } from './garments.ts';
import { emberGeo, glintGeo } from './rarityFx.ts';
import { flatPoly, oval } from './shapes.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
const SIDES = [['L', -1], ['R', 1]] as const;
const PI = Math.PI;

const backZ = (f: F): number => -(f.P.torsoD * f.P.taper) / 2;
const frontZ = (f: F): number => f.P.torsoD / 2;
const shinLen = (f: F): number => {
  const thigh = (f.P.hipY - 0.02) * 0.47;
  return f.P.hipY - 0.02 - thigh;
};
/** A star glint (gold tier) and a rising mote (diamond tier). */
const glint = (f: F, bone: Parameters<F['add']>[0], seed: number, x: number, y: number, z: number, size = 0.05): void => f.add(bone, glintGeo(size, seed), 'white', x, y, z, { kind: 'spark' });
const mote = (f: F, bone: Parameters<F['add']>[0], c: PaletteName, seed: number, x: number, y: number, z: number): void => f.add(bone, emberGeo(0.026, seed), c, x, y, z, { kind: 'ember' });

const quads = new Map<string, ReturnType<typeof flatPoly>>();
/** A flat rectangle facing +z (2 triangles): stitches, stripes and buckles that lie ON a piece. */
function quad(w: number, h: number): ReturnType<typeof flatPoly> {
  const key = `${w.toFixed(3)}:${h.toFixed(3)}`;
  let g = quads.get(key);
  if (!g) quads.set(key, (g = flatPoly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]])));
  return g;
}

// ====================== OLD MOORING (fishing chests) ======================

/** bronze (navy + tan): a MOORING NET hung from the fist: a round navy net sack beside the leg with a pale cross of mesh on it, a
 *  tan head rope and two round cork floats on its outer edge. */
const mooring_net: Piece = (f, a, b) => {
  const x = -0.14;
  f.ball('handL', 0.14, a, x, -0.21, 0.02, 1, 1.35, 0.9, 2);
  f.box('handL', 0.2, 0.05, 0.17, b, x, -0.045, 0.02, { r: 0.02, s: 0 });
  for (const rz of [0.6, -0.6]) f.add('handL', quad(0.3, 0.024), 'sky', x, -0.21, 0.148, { rz });
  for (const dy of [-0.1, -0.28]) f.ball('handL', 0.062, b, x - 0.15, dy, 0.03, 1, 1, 1, 2);
  f.spike('handL', 0.1, 0.12, 0.08, a, x, -0.38, 0.02, { rz: PI });
};

/** silver (butter + navy): an OILSKIN SLICKER: a yellow storm coat over the top, a navy storm flap across the shoulders wider than
 *  the arms, a skirt flaring to the knee (the outline), a navy placket and hem, tan toggles and ONE brass clasp at the throat (sheen). */
const oilskin_slicker: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const [W, D] = [P.torsoW / 2, P.torsoD / 2];
  const low = -P.hipY * 0.62;
  const coat: Ring[] = [
    { y: h + 0.005, rx: W * 0.8, rz: D * 0.84, sh: 0.7 },
    { y: h - 0.05, rx: W + 0.028, rz: D + 0.03 },
    { y: 0.05, rx: W + 0.04, rz: D + 0.045, sh: 0.95 },
    { y: low + 0.045, rx: W + 0.125, rz: D + 0.105, w: 1 },
    { y: low, rx: W + 0.135, rz: D + 0.112, w: 1, sh: 0.92 },
    { y: low + 0.01, rx: W + 0.05, rz: D + 0.04, w: 1, sh: 0.35 },
  ];
  shell(f, 'chest', coat, [a, a, a, b, 'outline'], { cols: 9, turn: 0.5, bone2: 'skirt' });
  f.hemFront = Math.max(f.hemFront ?? 0, D + 0.112);
  // the storm flap: a round navy shoulder cape
  const flap: Ring[] = [{ y: h + 0.02, rx: W * 0.72, rz: D * 0.8, sh: 0.7 }, { y: h - 0.015, rx: W + 0.1, rz: D + 0.055 }, { y: h - 0.12, rx: W + 0.18, rz: D + 0.12, sh: 0.94 }, { y: h - 0.11, rx: W + 0.08, rz: D + 0.05, sh: 0.4 }];
  shell(f, 'chest', flap, b, { cols: 9, turn: 0.5 });
  sew(f, 'chest', coat, quad(0.055, h * 0.6), b, 0, h * 0.34, { out: 0.006 });
  for (const k of [0.16, 0.42]) sew(f, 'chest', coat, quad(0.125, 0.036), 'tan', 0, h * k, { out: 0.012 });
  sew(f, 'chest', flap, oval(0.08, 0.08, 6), 'gold', 0, h - 0.07, { out: 0.008, kind: 'sheen' });
};

/** silver (pine + butter): WADER BOOTS: green rubber waders over the whole leg with a big round rubber foot (the outline:
 *  the foot is longer and wider than any other boot), the top rolled down into a fat butter cuff on each thigh and a brass buckle
 *  under it (the sheen). ART PASS 22 Dec: the cuff was a flat butter flap sticking out of the ankle. */

/** diamond (silver + cyan): the PEARLSCALE MANTLE, a shape no other piece has: a cape of sea-blue and pearl falling to a glowing cyan hem,
 *  a pearl mantle with a glowing edge, and on each shoulder an open SCALLOP SHELL: five broad ridged ribs, cyan and rose in turn, fanning out
 *  beside the head, the cyan ones glowing. Motes rise like bubbles. */
const pearlscale_mantle: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  cape(f, { up: 0.09, out: 0.3, back: 0.24, folds: 4, depth: 0.05, arc: 1.4, c: 'sky', strips: ['navy', 'sky', 'white'], lining: 'navy', trim: b, trimKind: 'glow', trimH: 0.05, hem: (t) => (Math.abs(((t * 4) % 1) - 0.5) < 0.26 ? -0.02 : 0.02) });
  const m = mantle(f, 'white', { cols: 10, low: h * 0.5, out: 0.2, top: 0.7, gap: 0.4, trim: b, trimKind: 'glow', trimH: 0.03, lining: a });
  const cl = clasp(f, m, 0.4, a);
  f.add('chest', button(0.05, 0.034, 8), b, 0, cl.y, cl.z - 0.006, { kind: 'glow' });
  for (const [, sx] of SIDES) {
    const [ox, oy, oz] = [sx * 0.3, h - 0.11, -0.04];
    for (let i = 0; i < 5; i++) {
      const ang = 0.62 + i * 0.3;
      const len = 0.47 - Math.abs(i - 2) * 0.035;
      const pearl = i % 2 === 0;
      f.add('chest', blade(0.185, len, 0.045, 1, 0.8), pearl ? b : 'rose', ox, oy, oz, { rz: -sx * ang, ry: sx * 0.25, kind: pearl ? 'glow' : 'metal' });
    }
    f.ball('chest', 0.065, a, ox, oy + 0.01, oz + 0.03, 1, 1, 1, 1, { kind: 'glow' });
  }
  const at: [number, number][] = [[-0.74, 0.5], [-0.56, 0.72], [-0.82, 0.24], [0.6, 0.76], [0.78, 0.46], [0.84, 0.2], [-0.5, -0.1], [0.54, -0.06]];
  at.forEach(([x, y], i) => mote(f, 'chest', i % 2 ? 'white' : b, (i * 0.131 + 0.07) % 1, x, y, 0));
};

/** rare (forest + sand), the fishmonger's: the POCKET VEST: a short sleeveless vest over the top, four fat pockets with flaps, a landing
 *  net on the back whose hoop stands up beside the head (the outline), a red and white float on a string and ONE brass hook on the chest (the sheen). */
const pocket_vest: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const [W, D] = [P.torsoW / 2, P.torsoD / 2];
  const coat: Ring[] = [
    { y: h + 0.004, rx: W * 0.84, rz: D * 0.86, sh: 0.7 },
    { y: h - 0.05, rx: W + 0.02, rz: D + 0.03 },
    { y: 0.04, rx: W + 0.032, rz: D + 0.046 },
    { y: -0.03, rx: W + 0.04, rz: D + 0.05, sh: 0.9 },
    { y: -0.026, rx: W - 0.01, rz: D, sh: 0.4 },
  ];
  shell(f, 'chest', coat, [a, a, b, 'outline'], { cols: 9, turn: 0.5 });
  sew(f, 'chest', coat, quad(0.026, h * 0.96), 'outline', 0, h * 0.44, { out: 0.006 });
  // the landing net on its ring at the back: the hoop stands up beside the head, the handle runs down across the back
  const [nx, ny, nz] = [P.headW / 2 + 0.07, h + 0.1, -(D + 0.075)];
  const [r, lean] = [0.115, -0.75];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * PI * 2;
    f.box('chest', 0.026, 2 * r * Math.sin(PI / n) + 0.016, 0.026, 'oak', nx + Math.cos(t) * r, ny + Math.sin(t) * r, nz, { s: 0, rz: t });
  }
  f.ball('chest', 0.118, 'cream', nx, ny, nz - 0.035, 1, 1, 0.6, 2);
  const len = 0.34;
  const at = r + len / 2;
  f.box('chest', 0.034, len, 0.034, 'walnut', nx + Math.sin(lean) * at, ny - Math.cos(lean) * at, nz, { r: 0.01, s: 0, rz: lean });
  const pocket = (x: number, y: number, w: number, ph: number, z: number, d: number): void => {
    f.box('chest', w, ph, d, b, x, y, z, { r: 0.02, s: 1 });
    f.box('chest', w + 0.02, 0.05, d + 0.016, a, x, y + ph / 2 - 0.012, z, { r: 0.016, s: 0 });
  };
  for (const [, sx] of SIDES) {
    pocket(sx * W * 0.52, h * 0.62, 0.14, 0.11, D + 0.05, 0.06);
    pocket(sx * W * 0.54, h * 0.18, 0.17, 0.15, D + 0.07, 0.09);
  }
  f.box('chest', 0.008, 0.1, 0.008, 'cream', W * 0.2, h * 0.36, D + 0.075, { s: 0 });
  f.ball('chest', 0.036, 'red', W * 0.2, h * 0.24, D + 0.085, 1, 1, 1, 1);
  f.ball('chest', 0.03, 'white', W * 0.2, h * 0.2, D + 0.087, 1, 1, 1, 1);
  f.add('chest', oval(0.034, 0.06, 6), 'gold', -W * 0.52, h * 0.9, D + 0.05, { kind: 'sheen' });
};

// ====================== LODESTAR (mine pouches) ======================

/** Split stone cups hug the upper arms. Keep the long crystal outside the brim. */
const geode_pauldrons: Piece = (f, a, b) => {
  const h = f.P.torsoH;
  for (const [s, sx] of SIDES) {
    const bone = `arm${s}` as const;
    const edge = (y: number, rx: number, rz: number, sh: number): Ring => ({
      x: sx * 0.08, y, rx, rz, sh, e: 0.85, at: th => ({ dy: sx * 0.048 * Math.sin(th) }),
    });
    shell(f, bone, [edge(0.06, 0.015, 0.015, 0.7), edge(0.083, 0.212, 0.192, 1),
      edge(0.035, 0.24, 0.208, 0.95), edge(-0.104, 0.222, 0.182, 0.8), edge(-0.165, 0.077, 0.072, 0.55)],
      ['white', a, a, a], { cols: 4, turn: 0.5, flat: true, keep: true });
    f.box(bone, 0.15, 0.193, 0.15, b, sx * 0.212, 0.151, 0, { s: 0, rz: -sx * 0.69, taperBot: 0.72 });
    f.spike(bone, 0.15, 0.141, 0.15, b, sx * 0.273, 0.225, 0, { rz: -sx * 0.69, kind: 'glow' });
    f.spike(bone, 0.119, 0.197, 0.116, b, sx * 0.092, 0.064, 0.093, { rz: -sx * 0.57, kind: 'glow' });
    glint(f, bone, s === 'L' ? 81 : 82, sx * 0.269, 0.225, 0.08);
  }
  f.box('chest', 0.06, h * 1.25, 0.02, 'walnut', 0, h * 0.5, frontZ(f) + 0.016, { s: 0, rz: 0.72, rx: -0.1 });
  f.add('chest', oval(0.08, 0.08, 6), 'gold', 0.02, h * 0.52, frontZ(f) + 0.034, { kind: 'metal' });
};

/** Split mountain glass on a steel crook. Both jaws grip the top so the point hangs free. */
const starseam_lantern: Piece = (f, a, b) => {
  const lean = 0.32;
  const tx = -Math.sin(lean), ty = Math.cos(lean);
  const cx = tx - 0.43, cy = ty - 0.51;
  const steel = (x: number, y: number, w: number, h: number, d: number, rz = 0): void =>
    f.box('handL', w, h, d, a, x, y, 0.02, { s: 0, rz, kind: 'metal' });
  steel(tx * 0.33, ty * 0.33, 0.061, 1.34, 0.061, lean);
  steel(tx - 0.174, ty, 0.388, 0.062, 0.062);
  steel(cx + 0.04, ty - 0.04, 0.065, 0.154, 0.065, -PI / 4);
  steel(cx, ty - 0.122, 0.114, 0.11, 0.114);
  f.box('handL', 0.158, 0.564, 0.325, 'white', cx, cy, 0.02, { s: 0, kind: 'glow', taperBot: 0.48 });
  for (const [, sx] of SIDES) {
    steel(cx + sx * 0.122, cy + 0.287, 0.105, 0.324, 0.26, sx * 1.02);
    const facet = (dx: number, dy: number, rx: number, rz: number, sh: number): Ring =>
      ({ x: cx + sx * dx, y: cy + dy, z: 0.02, rx, rz, sh, e: 0.92 });
    const glass = [
      facet(0.079, 0.35, 0.002, 0.002, 0.56),
      facet(0.145, 0.209, 0.136, 0.212, 1),
      facet(0.194, 0.018 + sx * 0.06, 0.176, 0.293, 0.88),
      facet(0.125, -0.212, 0.124, 0.196, 0.65),
      facet(0.06, -0.356 - sx * 0.053, 0.001, 0.001, 0.89),
    ];
    // Six contiguous luminous faces, shaded separately to keep the cut visible in darkness.
    for (let i = 0; i < 6; i++) {
      const start = (i + 0.5) * PI / 3;
      shell(f, 'handL', glass, b, {
        cols: 1, keep: true, arc: () => [start, start + PI / 3], flat: true,
        kind: 'glow', cell: () => i % 2 ? 0.58 : 0.96,
      });
    }
  }
  const at2: [number, number][] = [[-0.3, 0.1], [0.3, 0.16], [-0.18, 0.34], [0.2, 0.4], [0.02, -0.34]];
  at2.forEach(([x, y], i) => mote(f, 'handL', i % 2 ? 'white' : b, (i * 0.127 + 0.03) % 1, cx + x, cy + y, 0.05));
};

// ====================== GRAVEWARDEN (crypt run chests) ======================

/** bronze (slate + cream): a TALLOW LANTERN: a square iron frame hanging from the fist, a pointed roof, a fat cream tallow candle
 *  inside with a small flame and a run of wax down its side. */
const tallow_lantern: Piece = (f, a, b) => {
  const y = -0.2;
  f.box('handL', 0.018, 0.07, 0.018, a, 0, -0.065, 0, { s: 0 });
  f.box('handL', 0.19, 0.03, 0.19, a, 0, y + 0.1, 0, { s: 0 });
  f.spike('handL', 0.17, 0.085, 0.17, a, 0, y + 0.115, 0);
  f.box('handL', 0.19, 0.035, 0.19, a, 0, y - 0.1, 0, { s: 0 });
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) f.box('handL', 0.024, 0.18, 0.024, a, dx * 0.078, y, dz * 0.078, { s: 0 });
  f.box('handL', 0.095, 0.12, 0.095, b, 0, y - 0.03, 0, { r: 0.03, s: 0 });
  f.ball('handL', 0.03, b, 0.04, y - 0.07, 0.04, 1, 0.6, 1, 1);
  f.spike('handL', 0.05, 0.075, 0.05, 'butter', 0, y + 0.03, 0, { kind: 'glow' });
};

/** A folded cloak with two wax-filled pewter cups on its padded yoke. */
const vigil_cloak: Piece = (f, a, b) => {
  const h = f.P.torsoH;
  cape(f, { up: 0.035, out: 0.44, back: 0.32, folds: 5, depth: 0.06, arc: 1.42, c: a, lining: 'night', trim: b, trimKind: 'glow', trimH: 0.05 });
  // a broad padded yoke, a glowing line on its edge and a wax-gold clasp
  const m = mantle(f, a, { low: h * 0.52, out: 0.32, top: 0.86, gap: 0.42, trim: b, trimKind: 'glow', trimH: 0.022, lining: 'night', cols: 12 });
  const cl = clasp(f, m, 0.42, b);
  f.add('chest', button(0.05, 0.03, 8), b, 0, cl.y, cl.z - 0.006, { kind: 'glow' });
  for (const [, sx] of SIDES) {
    const x = sx * 0.51, y = h - 0.105;
    const wax = (dy: number, r: number, sh = 1): Ring => ({ x, y: y + dy, rx: r, rz: r, sh, e: 1 });
    shell(f, 'chest', [wax(0.186, 0.003), wax(0.187, 0.098), wax(0.057, 0.104, 0.8),
      wax(0.063, 0.148), wax(0.003, 0.119, 0.66)], [['cream', 'glow'], 'cream', ['silver', 'metal'], ['slate', 'metal']], { cols: 6 });
    f.box('chest', 0.022, 0.053, 0.022, 'walnut', x, y + 0.205, 0, { s: 0, rz: 0.16 });
    for (const [dx, drop] of [[0.033, 0.159], [-0.04, 0.099]] as const) {
      f.box('chest', 0.057, drop, 0.065, 'cream', x + dx, y + 0.075 - drop / 2, 0.126, { s: 0, taperBot: 0.72, kind: 'glow' });
    }
    f.spike('chest', 0.072, 0.112, 0.072, b, x, y + 0.215, 0, { kind: 'glow' });
    mote(f, 'chest', b, sx > 0 ? 0.4 : 0.05, x, y + 0.26, 0);
  }
  mote(f, 'chest', b, 0.71, 0, h + 0.75, -0.2);
};

export const SET_BACK: Record<string, Piece> = { pearlscale_mantle, vigil_cloak };
export const SET_HAND: Record<string, Piece> = { mooring_net, starseam_lantern, tallow_lantern };
/** The two set masks live in facePieces.ts. */
export const SET_FACE: readonly string[] = ['grit_kerchief', 'hollow_mask'];
/** The two set shoes live in shoes.ts. */
export const SET_SHOES: readonly string[] = ['wader_boots', 'ashcloth_wraps'];
export const SET_OUTER: Record<string, Piece> = { oilskin_slicker, geode_pauldrons, pocket_vest };
/** Every id built in this file (tests). */
export const SET_PIECE_MODELS: readonly string[] = [...Object.keys(SET_BACK), 'ore_sling_pack', ...Object.keys(SET_HAND), ...SET_FACE, ...SET_SHOES, ...Object.keys(SET_OUTER)];
