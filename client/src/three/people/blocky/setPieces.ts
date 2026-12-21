// SURPRISE LADDER V6 (22 Dec): the themed SET PIECES out of pouches and chests (shared/data/surprises.json themes) as real worn
// clothes. This file: the back, hand, face, shoes and outer pieces of Old Mooring (fishing chests), Lodestar (mine pouches) and
// Gravewarden (crypt run chests); their three hats are in hats.ts. slots.ts and clothes.ts spread these tables into theirs.
// The tier IS the rank (bronze common, silver rare, gold ultra rare, diamond legendary) and follows the doll's rarity ladder
// (rarityFx.ts, measured in rarityFx.test.ts): bronze = a plain honest thing; silver = ONE sheen accent and a part 0.1 outside the
// plain doll; gold = 2 to 4 glints and a part 0.2 outside; diamond = glow, rising motes and a shape no other piece has that changes a
// third of the doll's outline. Colours are the piece's fixed icon colours (a, b). No file here imports clothes.ts or slots.ts.
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from './builder.ts';
import { addDrapeBands } from './drape.ts';
import { faceLines } from './proportions.ts';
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
  const fz = frontZ(f) + 0.03;
  f.span('chest', P.torsoW + 0.05, 0, h * 0.97, P.torsoD + 0.05, a, 0, 0, { r: 0.1, flat: true, taperTop: P.taper });
  const low = -P.hipY * 0.62;
  f.span('skirt', P.torsoW + 0.24, low, 0.05, P.torsoD + 0.18, a, 0, 0, { r: 0.1, top: 0.02, bot: 0.02, s: 1, taperTop: 0.7 });
  f.span('skirt', P.torsoW + 0.255, low - 0.004, low + 0.04, P.torsoD + 0.195, b, 0, 0, { r: 0.1, top: 0.012, bot: 0.012, s: 1 });
  f.hemFront = Math.max(f.hemFront ?? 0, (P.torsoD + 0.18) / 2);
  f.span('chest', P.torsoW + 0.4, h - 0.11, h + 0.005, P.torsoD + 0.2, b, 0, -0.01, { r: 0.14, top: 0.04, bot: 0.02, s: 1, taperTop: 0.62 });
  f.add('chest', quad(0.06, h * 0.74), b, 0, h * 0.4, fz);
  for (const k of [0.2, 0.44]) f.add('chest', quad(0.12, 0.035), 'tan', 0, h * k, fz + 0.004);
  f.add('chest', oval(0.08, 0.08, 6), 'gold', 0, h * 0.72, (P.torsoD + 0.2) / 2 + 0.005, { rx: -0.25, kind: 'sheen' });
};

/** silver (pine + butter): WADER BOOTS: green waders up over the knee, each with its butter top folded down and standing out on the outer side
 *  (the outline) and a brass buckle on the shin (the sheen). */
const wader_boots: Piece = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.03;
  for (const [s, sx] of SIDES) {
    f.span(`shin${s}`, w, y, y + 0.12, w + 0.11, a, 0, 0.05, { r: 0.05, top: 0.045, bot: 0.012, s: 1 });
    f.span(`shin${s}`, w, y + 0.1, 0.0, w, a, 0, 0, { r: 0.04, s: 0 });
    f.span(`thigh${s}`, w, -0.14, -0.045, w, a, 0, 0, { r: 0.04, s: 0 });
    // the folded-down top is a flap on the OUTER side only (a ring round each short leg read as one plate round both)
    f.box(`shin${s}`, 0.17, 0.045, w + 0.03, b, sx * (w / 2 + 0.065), -0.035, 0, { r: 0.02, s: 0, rz: -sx * 0.45 });
        f.add(`shin${s}`, quad(0.07, 0.05), 'gold', 0, y + 0.19, w / 2 + 0.006, { kind: 'sheen' });
  }
};

/** diamond (silver + cyan): the PEARLSCALE MANTLE, a shape no other piece has: a great scallop shell open behind the head and
 *  shoulders, seven touching ribs of pearl and silver fanning out from the nape, each ending in a glowing lobe (the scalloped rim), a silver collar with a
 *  cyan stone at the throat, motes rising like bubbles. */
const pearlscale_mantle: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const z = -(P.headD / 2 + 0.045);
  const cy = h * 0.55;
  const lobes: PaletteName[] = [b, 'rose', 'white', 'butter', 'white', 'rose', b];
  for (let i = 0; i < 7; i++) {
    const ang = -1.26 + i * 0.42;
    const len = 0.82 - Math.abs(ang) * 0.12;
    const [sx, sy] = [Math.sin(ang), Math.cos(ang)];
    const pearl = i % 2 === 1;
    // the ribs touch at the rim (a closed shell, not a hand of cards); every rib ends in a round lobe: the scalloped edge
    const rim = 2 * len * Math.tan(0.21) * 1.04;
    f.box('chest', rim, len, 0.04, pearl ? 'white' : a, (sx * len) / 2, cy + (sy * len) / 2, z - (pearl ? 0.014 : 0), { r: 0.012, s: 0, rz: -ang, taperBot: 0.12, kind: pearl ? 'glow' : 'metal' });
    f.ball('chest', rim / 2, lobes[i]!, sx * len, cy + sy * len, z - 0.005, 1, 0.6, 0.3, 1, { rz: -ang, kind: 'glow' });
  }
  // the hinge of the shell and the collar that carries it
  f.ball('chest', 0.12, a, 0, cy, z + 0.03, 1.3, 0.8, 0.6, 1, { kind: 'metal' });
  f.span('chest', P.torsoW * P.taper + 0.1, h - 0.09, h + 0.0, P.torsoD * P.taper + 0.1, a, 0, 0, { r: 0.12, top: 0.03, bot: 0.02, s: 0, kind: 'metal' });
  f.add('chest', oval(0.085, 0.085, 6), b, 0, h - 0.06, (P.torsoD * P.taper) / 2 + 0.058, { kind: 'glow' });
  const at: [number, number][] = [[-0.74, 0.5], [-0.5, 0.9], [-0.2, 1.06], [0.16, 1.1], [0.5, 0.92], [0.76, 0.54], [-0.62, 0.2], [0.64, 0.24]];
  at.forEach(([x, y], i) => mote(f, 'chest', i % 2 ? 'white' : b, (i * 0.131 + 0.07) % 1, x, y, z + 0.05));
};

// ====================== LODESTAR (mine pouches) ======================

/** bronze (clay + slate): a GRIT KERCHIEF tied over nose and mouth against the dust, two slate stripes across it, its knot and two
 *  tails standing out behind the right cheek (the one part outside the head). */
const grit_kerchief: Piece = (f, a, b) => {
  const P = f.P;
  const F = faceLines(P);
  const z = P.headD / 2 + 0.014;
  const w = F.eyeX + 0.17;
  const top = F.eyeY - 0.065;
  f.add('head', flatPoly([[-w, top], [-w * 0.95, top - 0.15], [0, top - 0.23], [w * 0.95, top - 0.15], [w, top]]), a, 0, 0, z);
  for (const dy of [-0.045, -0.105]) f.box('head', w * 1.75, 0.024, 0.01, b, 0, top + dy, z + 0.004, { s: 0 });
  const kx = P.headW / 2 + 0.035;
  f.ball('head', 0.055, a, kx, top - 0.04, -0.04, 1, 1, 1, 1);
  f.spike('head', 0.08, 0.22, 0.035, a, kx, top - 0.04, -0.04, { rz: -2.05 });
  f.spike('head', 0.07, 0.17, 0.035, a, kx, top - 0.04, -0.04, { rz: -1.25 });
};

/** silver (oak + orange): an ORE-SLING PACK: an oak frame pack with a carrying pole through its top, far wider than the arms (the
 *  outline), a rope sling and a basket on each end, grey stone and ONE bright copper nugget in each (sheen). */
const ore_sling_pack: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const z = backZ(f) - 0.09;
  f.box('chest', P.torsoW * 0.82, h * 0.85, 0.16, a, 0, h * 0.44, z, { r: 0.04, s: 1 });
  f.box('chest', P.torsoW * 0.6, 0.06, 0.03, 'walnut', 0, h * 0.5, z - 0.085, { s: 0 });
  const py = h * 0.9;
  const pz = -(P.headD / 2 + 0.07);
  f.box('chest', 1.28, 0.055, 0.055, 'walnut', 0, py, pz, { s: 0 });
  for (const [, sx] of SIDES) {
    const x = sx * 0.58;
    f.box('chest', 0.022, 0.26, 0.022, 'tan', x, py - 0.13, pz, { s: 0 });
    f.box('chest', 0.21, 0.15, 0.21, a, x, py - 0.33, pz, { r: 0.05, s: 1, taperBot: 0.78 });
    f.box('chest', 0.225, 0.03, 0.225, 'walnut', x, py - 0.265, pz, { s: 0 });
    f.ball('chest', 0.075, 'slate', x - 0.035, py - 0.23, pz - 0.01, 1, 0.8, 1, 1);
    f.ball('chest', 0.06, b, x + 0.04, py - 0.215, pz + 0.03, 1, 0.9, 1, 1, { kind: 'sheen' });
    f.box('chest', 0.055, h * 0.95, 0.02, 'walnut', sx * 0.12, h * 0.5, frontZ(f) + 0.012, { s: 0, rx: -0.12 });
  }
};

/** gold (slate + orchid): GEODE PAULDRONS: a split grey geode on each shoulder with a white crust in the crack, a cluster of glowing orchid crystals growing up and
 *  out of it far past the arm (the outline), a harness strap with a gold buckle, three glints in the crystals. */
const geode_pauldrons: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  for (const [s, sx] of SIDES) {
    f.ball(`arm${s}`, 0.22, a, sx * 0.05, 0.02, 0, 1.2, 0.8, 1.15, 1);
    f.ball(`arm${s}`, 0.13, 'white', sx * 0.07, 0.1, 0.02, 1.2, 0.45, 1.1, 1);
    const shards: [number, number, number, number, PaletteName][] = [[0.06, 0.1, 0.34, 0.45, b], [0.16, 0.06, 0.27, 1.05, b], [-0.02, 0.11, 0.22, -0.1, 'rose']];
    for (const [dx, dy, len, out, c] of shards) f.spike(`arm${s}`, 0.14, len, 0.14, c, sx * dx, dy, 0.01, { rz: -sx * out, kind: 'glow' });
    glint(f, `arm${s}`, s === 'L' ? 81 : 82, sx * 0.3, 0.3, 0.06);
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
  const trail: [number, number, number, PaletteName][] = [[-0.03, -0.48, 0.095, b], [0.05, -0.66, 0.07, 'white']];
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

/** silver (silver + slate): ASHCLOTH WRAPS: pale ash-grey grave cloth wound round foot and shin with a dark band, two loose ends
 *  lifting out from each ankle past the leg (the outline) and a small gold pin holding each wrap (the sheen). */
const ashcloth_wraps: Piece = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.02;
  const tail = (len: number, wd: number, sx: number): ReturnType<typeof flatPoly> => {
    const pts: [number, number][] = [[0, -wd / 2], [sx * len, -wd * 0.2], [sx * len * 0.92, wd * 0.55], [0, wd / 2]];
    return flatPoly(sx > 0 ? pts : [...pts].reverse());
  };
  for (const [s, sx] of SIDES) {
    f.span(`shin${s}`, w, y, y + 0.09, w + 0.075, a, 0, 0.032, { r: 0.04, top: 0.035, bot: 0.012, s: 1 });
    f.span(`shin${s}`, w + 0.012, y + 0.08, y + 0.22, w + 0.012, a, 0, 0, { r: 0.04, s: 0 });
    f.span(`shin${s}`, w + 0.02, y + 0.115, y + 0.155, w + 0.02, b, 0, 0, { r: 0.04, s: 0 });
    // the loose ends: seen from the front and from behind (two sheets back to back)
    for (const [len, wd, dy, rz, c, dz] of [[0.28, 0.075, 0.1, 0.5, a, -0.03], [0.2, 0.055, 0.05, 0.12, b, -0.05]] as const) {
      f.add(`shin${s}`, tail(len, wd, sx), c, sx * (w / 2 - 0.01), y + dy, dz, { rz: sx * rz });
      f.add(`shin${s}`, tail(len, wd, -sx), c, sx * (w / 2 - 0.01), y + dy, dz - 0.002, { rz: -sx * rz, ry: PI });
    }
    f.add(`shin${s}`, quad(0.055, 0.055), 'gold', 0, y + 0.185, (w + 0.012) / 2 + 0.004, { rz: PI / 4, kind: 'sheen' });
  }
};

/** gold (white + night): the HOLLOW MASK: a bone-white mask over the whole face with two big empty eyes, a cold light deep in each, a
 *  stitched mouth, and two dark horns that rise from its brow and curve in high over the head (the outline); a glint on each tip. */
const hollow_mask: Piece = (f, a, b) => {
  const P = f.P;
  const F = faceLines(P);
  const z = P.headD / 2 + 0.016;
  const w = P.headW / 2 - 0.04;
  const lo = F.mouthY - 0.1;
  f.add('head', flatPoly([[0, lo], [w * 0.72, lo + 0.05], [w, F.eyeY], [w * 0.86, F.eyeY + 0.17], [0, F.eyeY + 0.21], [-w * 0.86, F.eyeY + 0.17], [-w, F.eyeY], [-w * 0.72, lo + 0.05]]), a, 0, 0, z);
  for (const [, sx] of SIDES) {
    f.add('head', oval(0.16, 0.18, 7), b, sx * F.eyeX, F.eyeY + 0.005, z + 0.004);
    f.add('head', oval(0.06, 0.06, 4), 'cyan', sx * F.eyeX, F.eyeY - 0.015, z + 0.008, { kind: 'glow' });
    const hx = sx * w * 0.8;
    const hy = F.eyeY + 0.13;
    f.spike('head', 0.13, 0.36, 0.11, 'dusk', hx, hy, z - 0.07, { rz: -sx * 0.5 });
    f.spike('head', 0.085, 0.24, 0.075, 'dusk', hx + sx * 0.15, hy + 0.27, z - 0.07, { rz: sx * 0.3 });
  }
  f.add('head', quad(0.2, 0.026), b, 0, F.mouthY - 0.015, z + 0.004);
  for (const dx of [-0.05, 0.05]) f.add('head', quad(0.022, 0.07), b, dx, F.mouthY - 0.015, z + 0.005);
  glint(f, 'head', 91, -w * 0.8 - 0.1, F.eyeY + 0.62, z - 0.05);
  glint(f, 'head', 92, w * 0.8 + 0.1, F.eyeY + 0.62, z - 0.05);
};

/** diamond (dusk + butter): the VIGIL CLOAK, a shape no other piece has: a great dusk cloak that spreads from the shoulders to the
 *  floor far past the arms with a glowing hem, peaked shoulders, and a ring of seven lit candles that floats round the wearer. */
const vigil_cloak: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const back = (P.torsoD * P.taper) / 2;
  addDrapeBands(
    f,
    'cape',
    {
      a0: -1.35,
      a1: 1.35,
      top: { rx: (P.torsoW * P.taper) / 2 + 0.12, rz: back + 0.03, y: 0.02 },
      hem: { rx: P.torsoW / 2 + 0.5, rz: back + 0.3, y: -(h + P.hipY * 0.86) },
      folds: 5,
      depth: 0.05,
      cz: back + 0.025,
      rows: [0, 0.5, 0.9, 1],
      billow: 0.03,
    },
    [a, a, [b, 'glow']],
    'night',
  );
  for (const [, sx] of SIDES) {
    f.spike('chest', 0.24, 0.3, 0.2, a, sx * (P.torsoW / 2 + 0.06), h - 0.1, -0.04, { rz: -sx * 1.05 });
    f.add('chest', oval(0.075, 0.075, 6), b, sx * 0.1, h - 0.07, frontZ(f) + 0.03, { kind: 'glow' });
  }
  f.box('chest', 0.2, 0.02, 0.014, b, 0, h - 0.08, frontZ(f) + 0.028, { s: 0, kind: 'glow' });
  // the vigil: seven candles on a ring round the head, the back ones higher so all seven show
  for (let i = 0; i < 7; i++) {
    const t = -1.5 + i * 0.5;
    const x = Math.sin(t) * 0.66;
    const y = h + 0.34 + Math.cos(t) * 0.42;
    const z = -0.1 - Math.cos(t) * 0.12;
    f.box('chest', 0.055, 0.13, 0.055, 'cream', x, y, z, { r: 0.02, s: 0 });
    f.spike('chest', 0.07, 0.13, 0.07, b, x, y + 0.065, z, { kind: 'glow' });
    f.ball('chest', 0.028, 'white', x, y + 0.09, z + 0.02, 1, 1.2, 1, 1, { kind: 'glow' });
    mote(f, 'chest', i % 2 ? 'white' : b, (i * 0.139 + 0.05) % 1, x, y + 0.16, z);
  }
};

export const SET_BACK: Record<string, Piece> = { pearlscale_mantle, ore_sling_pack, vigil_cloak };
export const SET_HAND: Record<string, Piece> = { mooring_net, starseam_lantern, tallow_lantern };
export const SET_FACE: Record<string, Piece> = { grit_kerchief, hollow_mask };
export const SET_SHOES: Record<string, Piece> = { wader_boots, ashcloth_wraps };
export const SET_OUTER: Record<string, Piece> = { oilskin_slicker, geode_pauldrons };
/** Every id built in this file (tests). */
export const SET_PIECE_MODELS: readonly string[] = [...Object.keys(SET_BACK), ...Object.keys(SET_HAND), ...Object.keys(SET_FACE), ...Object.keys(SET_SHOES), ...Object.keys(SET_OUTER)];
