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
import { flatPoly, oval, ring } from './shapes.ts';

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

// ====================== LODESTAR (mine pouches) ======================

/** gold (slate + orchid): GEODE PAULDRONS: a split grey geode sitting on each shoulder with a white crust in the crack and three
 *  FAT glowing orchid crystals growing OUT of it sideways, far past the arm (the outline), a harness strap with a gold buckle, three
 *  glints in the crystals. ART PASS 22 Dec: the crystals were thin blades that rose in front of the face; they are six-sided
 *  columns with a point now and stay beside the head. */
const geode_pauldrons: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  for (const [s, sx] of SIDES) {
    f.ball(`arm${s}`, 0.2, a, sx * 0.05, -0.04, 0, 1.15, 0.72, 1.25, 1);
    f.ball(`arm${s}`, 0.13, 'white', sx * 0.13, 0.03, 0, 1.0, 0.6, 1.15, 1);
    // the big crystal: a shaded column with a glowing point; [from x, from y, thickness, length, lean out from straight up]
    const [dx, dy, wd, len, out] = [0.1, 0.06, 0.13, 0.42, 1.16];
    const [ux, uy] = [sx * Math.sin(out), Math.cos(out)];
    const col = len * 0.55;
    f.box(`arm${s}`, wd, col, wd, b, sx * dx + (ux * col) / 2, dy + (uy * col) / 2, 0.01, { s: 0, rz: -sx * out, ry: PI / 4, taperBot: 0.75 });
    f.spike(`arm${s}`, wd * 1.02, len - col, wd * 1.02, 'rose', sx * dx + ux * col, dy + uy * col, 0.01, { rz: -sx * out, kind: 'glow' });
    // two smaller points beside it
    f.spike(`arm${s}`, 0.13, 0.26, 0.13, 'rose', sx * 0.17, 0.07, -0.03, { rz: -sx * 0.72, kind: 'glow' });
    f.spike(`arm${s}`, 0.12, 0.26, 0.12, b, sx * 0.14, 0.0, 0.05, { rz: -sx * 1.5, kind: 'glow' });
    glint(f, `arm${s}`, s === 'L' ? 81 : 82, sx * 0.42, 0.32, 0.06);
  }
  f.box('chest', 0.06, h * 1.25, 0.02, 'walnut', 0, h * 0.5, frontZ(f) + 0.016, { s: 0, rz: 0.72, rx: -0.1 });
  f.add('chest', oval(0.08, 0.08, 6), 'gold', 0.02, h * 0.52, frontZ(f) + 0.034, { kind: 'metal' });
  glint(f, 'chest', 83, 0.04, h * 0.55, frontZ(f) + 0.08, 0.04);
};

/** diamond (steel + cyan): the STARSEAM LANTERN, a shape no other piece has: a tall steel crook, and hanging from it a caged STAR
 *  as big as the doll's head, a white core in eight glowing rays, a streamer of small stars under it, motes rising off the light. */
const starseam_lantern: Piece = (f, a, b) => {
  const lean = 0.1;
  const at = (h: number): [number, number] => [-0.1 - Math.sin(lean) * h, Math.cos(lean) * h];
  const [mx, my] = at(0.33);
  f.box('handL', 0.055, 1.34, 0.055, a, mx, my, 0.02, { s: 0, rz: lean, kind: 'metal' });
  const [tx, ty] = at(1.0);
  f.box('handL', 0.36, 0.05, 0.05, a, tx - 0.155, ty, 0.02, { s: 0, kind: 'metal' });
  const cx = tx - 0.3;
  const cy = ty - 0.42;
  f.box('handL', 0.018, 0.1, 0.018, a, cx, ty - 0.05, 0.02, { s: 0, kind: 'metal' });
  f.ball('handL', 0.13, 'white', cx, cy, 0.02, 1, 1, 0.8, 1, { kind: 'glow' });
  for (let k = 0; k < 8; k++) {
    const ang = (k * PI) / 4;
    const long = k % 2 === 0;
    f.spike('handL', long ? 0.15 : 0.12, long ? 0.31 : 0.2, 0.07, long ? b : 'white', cx + Math.sin(ang) * 0.075, cy + Math.cos(ang) * 0.075, 0.02, { rz: -ang, kind: 'glow' });
  }
  f.add('handL', ring(0.225, 0.185, 8), a, cx, cy, 0.022, { kind: 'metal' });
  // the seam: two small stars falling away under the lantern
  const trail: [number, number, number, PaletteName][] = [[-0.03, -0.48, 0.095, b], [0.045, -0.6, 0.07, 'white']];
  for (const [dx, dy, r, c] of trail) {
    f.add('handL', oval(r * 2, r * 2, 4), c, cx + dx, cy + dy, 0.02, { kind: 'glow' });
    f.add('handL', oval(r * 2, r * 2, 4), c, cx + dx, cy + dy, 0.021, { rz: PI / 4, kind: 'glow' });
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

/** silver (silver + slate): ASHCLOTH WRAPS: pale ash-grey grave cloth wound round foot and shin, two dark windings slanting across
 *  the shin, and at each outer ankle a KNOT whose loose end is a wide ribbon that stands out past the leg and then hangs down to the
 *  floor with a dark tip (the outline); a small gold pin holds each wrap (the sheen). ART PASS 22 Dec: the loose ends were thin
 *  flat slivers that read as sticks; a ribbon has width and a bend. */

/** diamond (dusk + butter): the VIGIL CLOAK, a shape no other piece has: a great dusk cloak hung from a broad shoulder yoke, wider
 *  than the head, falling to the floor far past the arms with a glowing hem, and SIX lit candles standing on the yoke, three on each
 *  shoulder beside the head, the tallest nearest the head. ART PASS 22 Dec: the candles floated round the head in a ring; they
 *  stand on the cloak now. */
const vigil_cloak: Piece = (f, a, b) => {
  const h = f.P.torsoH;
  cape(f, { up: 0.035, out: 0.44, back: 0.32, folds: 5, depth: 0.06, arc: 1.42, c: a, lining: 'night', trim: b, trimKind: 'glow', trimH: 0.05 });
  // a broad padded yoke, a glowing line on its edge and a wax-gold clasp
  const m = mantle(f, a, { low: h * 0.52, out: 0.32, top: 0.86, gap: 0.42, trim: b, trimKind: 'glow', trimH: 0.022, lining: 'night', cols: 12 });
  const cl = clasp(f, m, 0.42, b);
  f.add('chest', button(0.05, 0.03, 8), b, 0, cl.y, cl.z - 0.006, { kind: 'glow' });
  for (const [, sx] of SIDES) {
    // three candles on the shoulder, the tallest nearest the head
    for (const [x0, tall, z] of [[0.43, 0.27, -0.03], [0.5, 0.18, 0.055], [0.51, 0.13, -0.09]] as const) {
      const x = sx * x0;
      const y0 = h - 0.06 - (x0 - 0.43) * 0.6;
      f.box('chest', 0.07, tall, 0.07, 'cream', x, y0 + tall / 2, z, { s: 0 });
      f.spike('chest', 0.07, 0.13, 0.07, 'orange', x, y0 + tall, z, { kind: 'glow' });
      f.spike('chest', 0.045, 0.075, 0.045, 'butter', x, y0 + tall + 0.005, z + 0.022, { kind: 'glow' });
      mote(f, 'chest', x0 > 0.45 ? 'white' : b, (x0 * 3.1 + (sx > 0 ? 0.4 : 0.05)) % 1, x, y0 + tall + 0.2, z);
    }
  }
  mote(f, 'chest', b, 0.71, 0, h + 0.75, -0.2);
};

export const SET_BACK: Record<string, Piece> = { pearlscale_mantle, vigil_cloak };
export const SET_HAND: Record<string, Piece> = { mooring_net, starseam_lantern, tallow_lantern };
/** The two set masks live in facePieces.ts. */
export const SET_FACE: readonly string[] = ['grit_kerchief', 'hollow_mask'];
/** The two set shoes live in shoes.ts. */
export const SET_SHOES: readonly string[] = ['wader_boots', 'ashcloth_wraps'];
export const SET_OUTER: Record<string, Piece> = { oilskin_slicker, geode_pauldrons };
/** Every id built in this file (tests). */
export const SET_PIECE_MODELS: readonly string[] = [...Object.keys(SET_BACK), 'ore_sling_pack', ...Object.keys(SET_HAND), ...SET_FACE, ...SET_SHOES, ...Object.keys(SET_OUTER)];
