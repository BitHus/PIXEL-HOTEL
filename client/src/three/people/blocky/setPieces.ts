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

/** silver (pine + butter): WADER BOOTS: green rubber waders over the whole leg with a big round rubber foot (the outline:
 *  the foot is longer and wider than any other boot), the top rolled down into a fat butter cuff on each thigh and a brass buckle
 *  under it (the sheen). ART PASS 22 Dec: the cuff was a flat butter flap sticking out of the ankle. */
const wader_boots: Piece = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.04;
  for (const [s, sx] of SIDES) {
    f.span(`shin${s}`, w + 0.075, y, y + 0.15, w + 0.2, a, sx * 0.042, 0.07, { r: 0.085, top: 0.075, bot: 0.02, s: 1 });
    // the leg and its rolled-down top: a fat roll, deeper than wide (the hands hang right beside it) and narrow enough that the
    // two legs stay two (one wide cuff read as a plank across both)
    f.span(`thigh${s}`, w - 0.02, -0.15, -0.03, w, a, sx * 0.004, 0, { s: 0 });
    f.span(`thigh${s}`, w - 0.004, -0.085, -0.025, w + 0.08, b, sx * 0.014, 0, { r: 0.03, flat: true });
    f.add(`thigh${s}`, quad(0.06, 0.04), 'gold', sx * 0.004, -0.115, w / 2 + 0.005, { kind: 'sheen' });
  }
};

/** diamond (silver + cyan): the PEARLSCALE MANTLE, a shape no other piece has: a mantle of pearl scales lying on the shoulders and
 *  falling to the knee in three rows (pearl, silver, a glowing cyan hem that scallops by itself), and on each shoulder an open
 *  SCALLOP SHELL: three ribs fanning out and up beside the head, each ending in a glowing lobe. A silver collar with a cyan stone at
 *  the throat, motes rising like bubbles. ART PASS 22 Dec: it was one great fan behind the head (a paper fan that hid the head from
 *  behind); now the head stays free and the piece sits on the body. */
const pearlscale_mantle: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const back = (P.torsoD * P.taper) / 2;
  addDrapeBands(
    f,
    'cape',
    {
      a0: -1.45,
      a1: 1.45,
      top: { rx: P.torsoW / 2 + 0.16, rz: back + 0.06, y: 0.0 },
      hem: { rx: P.torsoW / 2 + 0.42, rz: back + 0.32, y: -(h + P.hipY * 0.5) },
      folds: 5,
      depth: 0.05,
      cz: back + 0.025,
      rows: [0, 0.56, 0.82, 1],
    },
    // deep water, a row of pearl scales, the glowing foam (the blue also carries the icon on the cream card: all pale failed its gate)
    ['sky', 'white', [b, 'glow']],
    'steel',
  );
  // the pearl yoke on the shoulders with its cyan edge, a stone at the throat
  f.span('chest', P.torsoW + 0.42, h - 0.12, h + 0.005, P.torsoD + 0.22, a, 0, -0.01, { r: 0.14, top: 0.04, bot: 0.02, s: 1, taperTop: 0.62, kind: 'metal' });
  f.box('chest', P.torsoW + 0.435, 0.03, P.torsoD + 0.235, b, 0, h - 0.108, -0.01, { s: 0, kind: 'glow' });
  f.add('chest', oval(0.1, 0.1, 6), b, 0, h - 0.055, (P.torsoD + 0.22) / 2 - 0.035, { rx: -0.3, kind: 'glow' });
  // the shells: they open beside the head, never over it; the ribs touch (a closed shell), every rib ends in a round lobe
  for (const [, sx] of SIDES) {
    const ox = sx * 0.3;
    const oy = h - 0.03;
    const ribs: [number, number, PaletteName, PaletteName][] = [[0.6, 0.36, 'white', b], [0.93, 0.41, a, 'rose'], [1.26, 0.41, 'white', 'butter'], [1.59, 0.35, a, b]];
    for (const [ang, len, c, lobe] of ribs) {
      const [ux, uy] = [sx * Math.sin(ang), Math.cos(ang)];
      const rim = 2 * len * Math.tan(0.165) * 1.4;
      const pearl = c === 'white';
      f.box('chest', rim, len, 0.05, c, ox + (ux * len) / 2, oy + (uy * len) / 2, -0.06 - (pearl ? 0.012 : 0), { r: 0.012, s: 0, rz: -sx * ang, taperBot: 0.3, kind: pearl ? 'glow' : 'metal' });
      f.ball('chest', rim * 0.42, lobe, ox + ux * len, oy + uy * len, -0.055, 1, 0.8, 0.5, 1, { rz: -sx * ang, kind: 'glow' });
    }
  }
  const at: [number, number][] = [[-0.74, 0.5], [-0.56, 0.72], [-0.82, 0.24], [0.6, 0.76], [0.78, 0.46], [0.84, 0.2], [-0.5, -0.1], [0.54, -0.06]];
  at.forEach(([x, y], i) => mote(f, 'chest', i % 2 ? 'white' : b, (i * 0.131 + 0.07) % 1, x, y, 0));
};

// ====================== LODESTAR (mine pouches) ======================

/** bronze (clay + slate): a GRIT KERCHIEF: a clay cloth WOUND ROUND the lower head under the eyes (it follows the head's round
 *  corners), its point hanging down over the chin, two slate stripes on the front, the knot and two tails standing out behind the
 *  right cheek (the one part outside the head). ART PASS 22 Dec: it was a flat board in front of the face. */
const grit_kerchief: Piece = (f, a, b) => {
  const P = f.P;
  const F = faceLines(P);
  const top = F.eyeY - 0.072;
  const z = P.headD / 2 + 0.012;
  f.span('head', P.headW + 0.024, 0.012, top, P.headD + 0.024, a, 0, 0, { r: P.headR + 0.012, flat: true });
  f.add('head', flatPoly([[-0.2, 0.03], [0, -0.17], [0.2, 0.03]]), a, 0, 0, z + 0.004);
  for (const dy of [-0.04, -0.09]) f.add('head', quad(0.34, 0.022), b, 0, top + dy, z + 0.006);
  const kx = P.headW / 2 + 0.03;
  f.ball('head', 0.06, a, kx, top - 0.06, -0.1, 1, 1, 1, 1);
  f.spike('head', 0.09, 0.22, 0.04, a, kx, top - 0.06, -0.1, { rz: -2.05 });
  f.spike('head', 0.08, 0.17, 0.04, a, kx, top - 0.06, -0.1, { rz: -1.25 });
};

/** silver (oak + orange): an ORE-SLING PACK: an oak frame pack on the back and a short stout yoke across the shoulders behind the
 *  neck, just wider than the head (the outline), an oak ore bucket hung tight under each end beside the arm, grey stone and ONE
 *  bright copper nugget in each (sheen). ART PASS 22 Dec: the pole was twice as long, on thin ropes, and cluttered the doll. */
const ore_sling_pack: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const z = backZ(f) - 0.09;
  f.box('chest', P.torsoW * 0.82, h * 0.85, 0.16, a, 0, h * 0.44, z, { r: 0.04, s: 1 });
  f.box('chest', P.torsoW * 0.6, 0.06, 0.03, 'walnut', 0, h * 0.5, z - 0.085, { s: 0 });
  const py = h + 0.01;
  const pz = -(P.headD / 2 + 0.045);
  f.box('chest', 0.075, 0.98, 0.075, 'walnut', 0, py, pz, { r: 0.025, flat: true, rz: PI / 2 });
  for (const [, sx] of SIDES) {
    const x = sx * 0.465;
    f.box('chest', 0.04, 0.1, 0.085, 'tan', x, py - 0.04, pz, { s: 0 });
    f.box('chest', 0.26, 0.19, 0.26, a, x, py - 0.18, pz, { r: 0.07, s: 1, taperBot: 0.76 });
    f.box('chest', 0.275, 0.04, 0.275, 'walnut', x, py - 0.1, pz, { s: 0 });
    f.ball('chest', 0.1, 'slate', x - 0.045, py - 0.06, pz - 0.025, 1, 0.8, 1, 1);
    f.ball('chest', 0.085, b, x + 0.045, py - 0.04, pz + 0.04, 1, 0.9, 1, 1, { kind: 'sheen' });
    f.box('chest', 0.055, h * 0.95, 0.02, 'walnut', sx * 0.12, h * 0.5, frontZ(f) + 0.012, { s: 0, rx: -0.12 });
  }
};

/** gold (slate + orchid): GEODE PAULDRONS: a split grey geode sitting on each shoulder with a white crust in the crack and three
 *  FAT glowing orchid crystals growing OUT of it sideways, far past the arm (the outline), a harness strap with a gold buckle, three
 *  glints in the crystals. ART PASS 22 Dec: the crystals were thin blades that rose in front of the face; they are six-sided
 *  columns with a point now and stay beside the head. */
const geode_pauldrons: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  for (const [s, sx] of SIDES) {
    f.ball(`arm${s}`, 0.2, a, sx * 0.04, 0.0, 0, 1.15, 0.9, 1.25, 1);
    f.ball(`arm${s}`, 0.13, 'white', sx * 0.1, 0.07, 0, 1.1, 0.6, 1.15, 1);
    // the big crystal: a shaded column with a glowing point; [from x, from y, thickness, length, lean out from straight up]
    const [dx, dy, wd, len, out] = [0.1, 0.06, 0.13, 0.42, 1.0];
    const [ux, uy] = [sx * Math.sin(out), Math.cos(out)];
    const col = len * 0.55;
    f.box(`arm${s}`, wd, col, wd, b, sx * dx + (ux * col) / 2, dy + (uy * col) / 2, 0.01, { s: 0, rz: -sx * out, ry: PI / 4, taperBot: 0.75 });
    f.spike(`arm${s}`, wd * 1.02, len - col, wd * 1.02, 'rose', sx * dx + ux * col, dy + uy * col, 0.01, { rz: -sx * out, kind: 'glow' });
    // two smaller points beside it
    f.spike(`arm${s}`, 0.13, 0.26, 0.13, 'rose', sx * 0.08, 0.1, -0.03, { rz: -sx * 0.5, kind: 'glow' });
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

/** silver (silver + slate): ASHCLOTH WRAPS: pale ash-grey grave cloth wound round foot and shin, two dark windings slanting across
 *  the shin, and at each outer ankle a KNOT whose loose end is a wide ribbon that stands out past the leg and then hangs down to the
 *  floor with a dark tip (the outline); a small gold pin holds each wrap (the sheen). ART PASS 22 Dec: the loose ends were thin
 *  flat slivers that read as sticks; a ribbon has width and a bend. */
const ashcloth_wraps: Piece = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.02;
  for (const [s, sx] of SIDES) {
    f.span(`shin${s}`, w, y, y + 0.09, w + 0.075, a, 0, 0.032, { r: 0.04, top: 0.035, bot: 0.012, s: 1 });
    f.span(`shin${s}`, w + 0.014, y + 0.08, y + 0.23, w + 0.014, a, 0, 0, { r: 0.04, s: 0 });
    for (const [dy, rz] of [[0.125, 0.4], [0.185, -0.4]] as const) f.add(`shin${s}`, quad(w + 0.03, 0.026), b, 0, y + dy, (w + 0.014) / 2 + 0.004, { rz: sx * rz });
    // the bow at the outer ankle: a dark knot, two fat loops and one hanging end
    const kx = sx * (w / 2 + 0.035);
    const ky = y + 0.085;
    f.ball(`shin${s}`, 0.045, b, kx, ky, 0, 1, 1, 1, 1);
    f.ball(`shin${s}`, 0.1, a, kx + sx * 0.085, ky + 0.045, 0, 1, 0.62, 0.6, 1, { rz: sx * 0.5 });
    f.ball(`shin${s}`, 0.085, a, kx + sx * 0.08, ky - 0.04, 0.0, 1, 0.55, 0.6, 1, { rz: -sx * 0.55 });
    f.add(`shin${s}`, quad(0.055, 0.055), 'gold', 0, y + 0.05, (w + 0.075) / 2 + 0.036, { rz: PI / 4, kind: 'sheen' });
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

/** diamond (dusk + butter): the VIGIL CLOAK, a shape no other piece has: a great dusk cloak hung from a broad shoulder yoke, wider
 *  than the head, falling to the floor far past the arms with a glowing hem, and SIX lit candles standing on the yoke, three on each
 *  shoulder beside the head, the tallest nearest the head. ART PASS 22 Dec: the candles floated round the head in a ring; they
 *  stand on the cloak now. */
const vigil_cloak: Piece = (f, a, b) => {
  const P = f.P;
  const h = P.torsoH;
  const back = (P.torsoD * P.taper) / 2;
  const reach = P.headW / 2 + 0.3;
  addDrapeBands(
    f,
    'cape',
    {
      a0: -1.4,
      a1: 1.4,
      top: { rx: reach - 0.03, rz: back + 0.08, y: 0.0 },
      hem: { rx: P.torsoW / 2 + 0.56, rz: back + 0.32, y: -(h + P.hipY * 0.86) },
      folds: 5,
      depth: 0.05,
      cz: back + 0.025,
      rows: [0, 0.5, 0.9, 1],
      billow: 0.03,
    },
    [a, a, [b, 'glow']],
    'night',
  );
  f.add('chest', oval(0.09, 0.09, 6), b, 0, h - 0.06, frontZ(f) + 0.03, { kind: 'glow' });
  f.box('chest', 0.3, 0.024, 0.014, b, 0, h - 0.06, frontZ(f) + 0.026, { s: 0, kind: 'glow' });
  for (const [, sx] of SIDES) {
    // a padded shoulder: a soft mound that slopes down and out, the candles stand in it
    f.ball('chest', 0.27, a, sx * (reach - 0.25), h - 0.05, -0.03, 1, 0.42, 0.78, 2);
    for (const [dx, tall, dy, dz] of [[0.07, 0.25, 0.03, -0.02], [0.165, 0.18, 0.01, 0.03], [0.25, 0.12, -0.03, -0.04]] as const) {
      const x = sx * (P.headW / 2 + dx);
      const z = -0.03 + dz;
      const y0 = h + dy;
      f.box('chest', 0.075, tall, 0.075, 'cream', x, y0 + tall / 2, z, { r: 0.02, s: 0 });
      f.spike('chest', 0.08, 0.14, 0.08, b, x, y0 + tall, z, { kind: 'glow' });
      f.ball('chest', 0.03, 'white', x, y0 + tall + 0.035, z + 0.025, 1, 1.2, 1, 1, { kind: 'glow' });
      mote(f, 'chest', dx > 0.1 ? 'white' : b, (dx * 3.1 + (sx > 0 ? 0.4 : 0.05)) % 1, x, y0 + tall + 0.2, z);
    }
  }
  mote(f, 'chest', b, 0.71, 0, h + 0.75, -0.2);
};

export const SET_BACK: Record<string, Piece> = { pearlscale_mantle, ore_sling_pack, vigil_cloak };
export const SET_HAND: Record<string, Piece> = { mooring_net, starseam_lantern, tallow_lantern };
export const SET_FACE: Record<string, Piece> = { grit_kerchief, hollow_mask };
export const SET_SHOES: Record<string, Piece> = { wader_boots, ashcloth_wraps };
export const SET_OUTER: Record<string, Piece> = { oilskin_slicker, geode_pauldrons };
/** Every id built in this file (tests). */
export const SET_PIECE_MODELS: readonly string[] = [...Object.keys(SET_BACK), ...Object.keys(SET_HAND), ...Object.keys(SET_FACE), ...Object.keys(SET_SHOES), ...Object.keys(SET_OUTER)];
