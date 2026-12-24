// THE COMMON HOME AND PANTRY SET (24 Dec, 'Modellen opnieuw' round 24 dec, items 2 to 4; from the owner's sheets furniture-home and herberg-keuken):
// the pieces that stood beside the new table and chair as smooth orange boxes, built on the same bench (models/craft.ts). One family by its
// joinery: stout corner posts on foot blocks, a cap block on every post, boarded backs, dark iron grips. Every piece keeps a wood of its own and
// one small story (a patch, a leaning book, a towel). Ids, footprints, surface tops, seat and bed heights and fire() spots are the old ones.
import type * as THREE from 'three';
import { type Build, fire } from './common.ts';
import { Craft, plainMug, type Tone } from './craft.ts';

type V3 = readonly [number, number, number];

// ---------- parts ----------

/** A square post from the floor up to `h` on a foot block; `cap` = a wider block that ends at h. */
export function post(c: Craft, x: number, z: number, h: number, tone: Tone, t = 0.15, cap?: Tone): void {
  c.board(t + 0.05, 0.13, t + 0.05, tone, x, 0, z, { edge: 0.024, taper: [0.92, 0.92] });
  c.board(t, h - (cap ? 0.16 : 0.08), t, tone, x, 0.08, z, { grain: 'y' });
  if (cap) c.board(t + 0.07, 0.13, t + 0.07, cap, x, h - 0.13, z, { edge: 0.03 });
}

/** Standing boards side by side over a width w (their middle at x), from y up; `alongZ` = a side wall. Sharp boxes: their worn edges are painted (finish.ts). */
export function planks(c: Craft, w: number, h: number, x: number, y: number, z: number, n: number, tones: readonly Tone[], th = 0.06, alongZ = false, tops?: (i: number) => number, edge = 0): void {
  const b = w / n;
  for (let i = 0; i < n; i++) {
    const o = -w / 2 + b * (i + 0.5);
    const hh = tops ? tops(i) : h;
    if (alongZ) c.board(th, hh, b, tones[i % tones.length]!, x, y, z + o, { edge, grain: 'y' });
    else c.board(b, hh, th, tones[i % tones.length]!, x + o, y, z, { edge, grain: 'y' });
  }
}

/** The iron grip of the sheet: a short square bar standing off the wood, facing +z. */
export const grip = (c: Craft, x: number, y: number, z: number, w = 0.15, h = 0.055): Craft => c.board(w, h, 0.05, 'petrol', x, y, z + 0.02, { edge: 0.014 });

/** A drawer front with its grip, facing +z from z. */
export function drawer(c: Craft, x: number, y: number, z: number, w: number, h: number, tone: Tone): void {
  c.board(w, h, 0.05, tone, x, y, z, { edge: 0.018, streaks: 2 });
  grip(c, x, y + h / 2 - 0.028, z + 0.02, Math.min(0.2, w * 0.34));
}

/** A boarded door with two iron straps from its hinge side (hinge = -1 left, 1 right) and a grip on the other. */
export function door(c: Craft, x: number, y: number, z: number, w: number, h: number, hinge: -1 | 1, tones: readonly [Tone, Tone], n = 3): void {
  planks(c, w, h, x, y, z, n, tones, 0.05);
  for (const t of [0.14, 0.76]) {
    c.board(w * 0.66, 0.055, 0.03, 'petrol', x + hinge * w * 0.15, y + h * t, z + 0.032, { edge: 0, trim: true });
    c.stud([x + hinge * w * 0.38, y + h * t + 0.0275, z + 0.047], [0, 0, 1], 0.02);
  }
  c.board(0.045, 0.14, 0.05, 'petrol', x - hinge * (w / 2 - 0.06), y + h * 0.42, z + 0.045, { edge: 0 });
}

const COVERS: readonly Tone[] = ['oxblood', 'forest', 'navy', 'patch', 'plum', 'woad', 'cream', 'moss'];
/** Books standing on y from x0 to x1, their spines at z; now and then one leans on its neighbour. */
function bookRow(c: Craft, x0: number, x1: number, y: number, z: number, hMax: number, seed: number, d = 0.27): void {
  let x = x0;
  for (let i = 0; ; i++) {
    const r = (seed * 31 + i * 17 + ((i * i * 7) % 11)) % 24;
    const w = 0.082 + (r % 4) * 0.014;
    const h = hMax * (0.76 + (r % 5) * 0.06);
    const lean = r % 6 === 5 && i > 0;
    const wide = lean ? w + h * 0.26 : w;
    if (x + wide > x1) return;
    const tone = COVERS[(r + i * 3) % COVERS.length]!;
    if (lean) c.board(w, h, d, tone, x + wide / 2, y + 0.012, z - d / 2, { edge: 0, grain: 'y', rot: [0, 0, 0.26] });
    else {
      c.board(w, h, d, tone, x + w / 2, y, z - d / 2, { edge: 0, grain: 'y' });
      if (r % 3 !== 1) c.board(w * 0.98, 0.028, 0.012, tone === 'cream' ? 'oxblood' : 'cream', x + w / 2, y + h * (r % 2 ? 0.7 : 0.62), z + 0.002, { edge: 0, trim: true });
    }
    x += wide + 0.006;
  }
}
/** A closed book lying flat, its spine to +z. */
export function flatBook(c: Craft, x: number, y: number, z: number, tone: Tone, turn = 0, s = 1): void {
  c.at([x, y, z], [0, turn, 0], s, () => {
    c.board(0.3, 0.02, 0.21, tone, 0, 0, -0.01, { edge: 0.006 });
    c.board(0.28, 0.06, 0.2, 'cream', 0.004, 0.017, -0.006, { edge: 0 });
    c.board(0.3, 0.02, 0.21, tone, 0, 0.074, -0.01, { edge: 0.006 });
    c.board(0.31, 0.092, 0.024, tone, 0, 0.001, 0.106, { edge: 0.008 });
  });
}

/** One broad leaf of two folds: from its stalk at the foot, bending outward. `a` = the way it points, `tilt` = how far it lies back. */
export function leaf(c: Craft, p: V3, a: number, tilt: number, len: number, wide: number, tone: Tone): void {
  c.at(p, [0, a, 0], 1, () => c.at([0, 0, 0], [tilt, 0, 0], 1, () => {
    c.board(wide, len * 0.56, 0.022, tone, 0, 0, 0, { edge: 0, grain: 'y', taper: [1, 1], trim: true });
    c.at([0, len * 0.55, 0], [0.5, 0, 0], 1, () => c.board(wide, len * 0.5, 0.02, tone, 0, 0, 0, { edge: 0, grain: 'y', taper: [0.16, 1], trim: true }));
  }));
}
/** The faceted pot of the sheet: a foot, a belly, a thick rim, earth. Its earth lies at 1.36 r. */
export function potOf(c: Craft, x: number, z: number, r: number, tone: Tone, y = 0): void {
  c.turn([[0, 0], [r * 0.68, 0], [r * 0.98, r * 0.55], [r * 0.9, r * 1.16], [r * 1.08, r * 1.18], [r * 1.08, r * 1.5], [r * 0.88, r * 1.5], [r * 0.86, r * 1.36], [0, r * 1.36]], 8, tone, x, y, z, { tones: [tone, tone, tone, tone, tone, tone, tone, 'dark'] });
}
/** A plump jar with a cloth or cork lid. */
export function jarOf(c: Craft, x: number, y: number, z: number, tone: Tone, r = 0.1, h = 0.22, lid: Tone = 'patch'): void {
  c.turn([[0, 0], [r * 0.86, 0], [r, h * 0.18], [r, h * 0.72], [r * 0.7, h * 0.92], [r * 0.7, h], [0, h]], 7, tone, x, y, z);
  c.turn([[0, 0], [r * 0.86, 0], [r * 0.8, 0.045], [0, 0.05]], 7, lid, x, y + h - 0.01, z);
}
/** A tied sack. */
export function sackOf(c: Craft, x: number, y: number, z: number, r: number, h: number, turn = 0): void {
  c.turn([[0, 0], [r * 0.86, 0], [r, h * 0.2], [r * 0.94, h * 0.48], [r * 0.4, h * 0.76], [r * 0.36, h * 0.8], [r * 0.6, h], [0, h * 0.93]], 9, 'sack', x, y, z, { rot: [0, turn, 0] });
  c.band(r * 0.4, h * 0.73, h * 0.8, 0.014, 9, 'oxblood', x, y, z);
}

// ---------- your room ----------

/** The bed of the sheet: a boarded head under a bent rail, cap blocks on four posts, a sea blue blanket with a turned hem and one patch. */
function bed(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const [k, back, foot] = [w / 2, -d / 2 + 0.12, d / 2 - 0.12];
  for (const s of [-1, 1]) {
    post(c, s * (k - 0.13), back, 1.05, 'oak', 0.17);
    post(c, s * (k - 0.13), foot, 0.62, 'oak', 0.17, 'honey');
    // The caps of the head posts lean outward, as on the sheet.
    c.board(0.27, 0.16, 0.24, 'honey', s * (k - 0.15), 0.97, back, { rot: [0, 0, s * 0.3], edge: 0.034 });
    c.board(0.09, 0.2, d - 0.34, 'oak', s * (k - 0.12), 0.18, 0, { cuts: 2, streaks: 2 });
  }
  // The head: six standing boards that rise to the middle under a rail of five pieces.
  const line: [number, number][] = [[-0.72, 0.98], [-0.44, 1.06], [-0.27, 1.25], [0.27, 1.25], [0.44, 1.06], [0.72, 0.98]].map(([x, y]) => [x! * w * 0.5, y!]);
  const top = [0.86, 0.98, 1.12, 1.12, 0.98, 0.86];
  planks(c, w - 0.4, 0, 0, 0.16, back, 6, ['chestnut', 'oak'], 0.09, false, (i) => top[i]!, 0.014);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uy] = [((b[0] - a[0]) / l) * 0.03, ((b[1] - a[1]) / l) * 0.03];
    c.beam([a[0] - ux, a[1] - uy, back], [b[0] + ux, b[1] + uy, back], 0.13, i % 2 ? 0.18 : 0.175, 'honey', { edge: 0.034 });
  }
  c.board(w - 0.4, 0.13, 0.13, 'oak', 0, 0.2, back, { cuts: 2 });
  // The foot: a low boarded panel and its rail.
  planks(c, w - 0.4, 0.26, 0, 0.16, foot, 5, ['oak', 'chestnut'], 0.07);
  c.board(w - 0.36, 0.11, 0.13, 'honey', 0, 0.4, foot, { edge: 0.028, cuts: 2, streaks: 2 });
  // Mattress, two pillows (one a little askew), the blanket hanging over both sides, its hem turned back.
  c.board(w - 0.3, 0.26, d - 0.4, 'foam', 0, 0.26, -0.01, { edge: 0.06, grain: 'z' });
  for (const s of [-1, 1]) c.board(w * 0.36, 0.13, 0.4, 'foam', s * w * 0.2, 0.5, back + 0.36, { edge: 0.052, rot: [0.16, s * 0.05 - 0.03, 0], grain: 'x' });
  const z = d * 0.115;
  c.board(w - 0.26, 0.07, d * 0.6, 'woad', 0, 0.49, z, { edge: 0.03, streaks: 3, grain: 'z' });
  for (const s of [-1, 1]) {
    c.board(0.045, 0.33, d * 0.56, 'woad', s * (k - 0.05), 0.215, z, { edge: 0.018, lean: [-s * 0.035, 0], streaks: 1, grain: 'z' });
    c.board(0.1, 0.05, d * 0.585, 'woad', s * (k - 0.115), 0.503, z, { edge: 0.022, grain: 'z', rot: [0, 0, -s * 0.24] });
  }
  c.board(w - 0.25, 0.045, 0.2, 'woadLit', 0, 0.545, z - d * 0.3 + 0.12, { edge: 0.02 });
  c.board(w - 0.245, 0.012, 0.035, 'cream', 0, 0.585, z - d * 0.3 + 0.16, { edge: 0, trim: true });
  c.strip(0.3, 0.27, 'patch', w * 0.22, 0.562, d * 0.24, 0.2);
  for (const [sx, sz, t] of [[-0.1, -0.02, 0.2], [0.1, 0.02, 0.2]] as const) c.strip(0.02, 0.2, 'oxblood', w * 0.22 + sx, 0.5635, d * 0.24 + sz, t);
  c.finish(g);
}

/** The bedside chest: four posts, a drawer over an open niche with two books. The top is the old 30 px. */
export function nightstandCraft(g: THREE.Group): void {
  const c = new Craft();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(c, sx * 0.33, sz * 0.31, 0.86, 'oak', 0.12);
  for (const s of [-1, 1]) planks(c, 0.52, 0.66, s * 0.33, 0.15, 0, 3, ['chestnut', 'oak'], 0.05, true);
  planks(c, 0.56, 0.66, 0, 0.15, -0.31, 3, ['oak', 'chestnut'], 0.05);
  c.board(0.6, 0.06, 0.56, 'oak', 0, 0.14, 0, { streaks: 2 });
  c.board(0.6, 0.05, 0.5, 'chestnut', 0, 0.52, 0.02, { edge: 0.01 });
  drawer(c, 0, 0.58, 0.315, 0.53, 0.23, 'honey');
  c.board(0.9, 0.105, 0.45, 'honey', 0, 0.8325, -0.215, { edge: 0.026, streaks: 2 });
  c.board(0.87, 0.105, 0.43, 'pale', 0, 0.8325, 0.225, { edge: 0.026, streaks: 2 });
  flatBook(c, -0.05, 0.2, 0.12, 'woad', 0.12, 1.15);
  flatBook(c, 0.02, 0.306, 0.11, 'oxblood', -0.18);
  c.finish(g);
}

/** A sheet of paper with a few written lines, its middle at (x, y, z). */
function paper(c: Craft, x: number, y: number, z: number, w: number, d: number, turn: number, lines = 3): void {
  c.at([x, y, z], [0, turn, 0], 1, () => {
    c.board(w, 0.012, d, 'foam', 0, 0, 0, { edge: 0, trim: true });
    for (let i = 0; i < lines; i++) c.strip(w * (i === lines - 1 ? 0.4 : 0.7), 0.016, 'steel', i === lines - 1 ? -w * 0.15 : 0, 0.0145, -d * 0.24 + (i * d * 0.5) / Math.max(1, lines));
  });
}
/** An ink pot with a white feather. */
function quill(c: Craft, x: number, y: number, z: number, s = 1): void {
  c.at([x, y, z], [0, 0, 0], s, () => {
    c.turn([[0, 0], [0.085, 0], [0.095, 0.05], [0.05, 0.095], [0.056, 0.12], [0, 0.12]], 8, 'navy', 0, 0, 0, { tones: [undefined, undefined, undefined, undefined, 'dark'] });
    c.beam([0.01, 0.09, 0], [0.1, 0.4, -0.05], 0.018, 0.018, 'wax', { edge: 0, trim: true });
    c.beam([0.05, 0.22, -0.03], [0.125, 0.45, -0.07], 0.085, 0.028, 'foam', { edge: 0, taper: [0.4, 1], trim: true });
  });
}

/** The desk of the sheet: a thick boarded top, two drawers on the right, splayed legs on the left, a boarded back between them. */
function desk(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const k = w / 2;
  const top = 0.84;
  for (let i = 0; i < 3; i++) c.board(w * 0.975 - (i === 1 ? 0.03 : 0), 0.13, (d * 0.9) / 3, i === 1 ? 'oak' : 'honey', 0, top - 0.13, -d * 0.3 + i * d * 0.3, { grain: 'x', streaks: 2, edge: 0.024 });
  for (const s of [-1, 1]) {
    c.board(0.17, 0.72, 0.16, 'oak', -k + 0.17, 0, s * 0.31, { lean: [0.04, -s * 0.03], taper: [0.86, 0.9] });
    c.board(0.21, 0.12, 0.2, 'oak', -k + 0.17, 0, s * 0.31, { edge: 0.024 });
  }
  c.board(0.09, 0.09, 0.5, 'chestnut', -k + 0.18, 0.2, 0, {});
  // The drawer chest on its own four feet.
  const x = k - 0.41;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(c, x + sx * 0.27, sz * 0.32, 0.76, 'oak', 0.11);
  for (const s of [-1, 1]) planks(c, 0.54, 0.56, x + s * 0.27, 0.15, 0, 3, ['chestnut', 'oak'], 0.05, true);
  planks(c, 0.44, 0.56, x, 0.15, -0.325, 2, ['chestnut', 'oak'], 0.05);
  c.board(0.5, 0.05, 0.56, 'chestnut', x, 0.13, 0, { edge: 0.01 });
  drawer(c, x, 0.17, 0.325, 0.43, 0.24, 'honey');
  drawer(c, x, 0.43, 0.325, 0.43, 0.24, 'honey');
  planks(c, w - 1.12, 0.42, -0.24, 0.32, -0.33, 4, ['chestnut', 'oak'], 0.05);
  // On it: two books, a letter under way, the ink.
  flatBook(c, -k + 0.34, top, -0.13, 'forest', 0.1, 1.05);
  flatBook(c, -k + 0.36, top + 0.099, -0.14, 'oxblood', -0.22, 0.92);
  paper(c, -0.12, top, 0.1, 0.36, 0.27, 0.22);
  quill(c, 0.28, top, -0.12, 0.72);
  c.finish(g);
}

/** The scribe's desk: walnut, two pedestals, a green leather field let into the top, a sealed parchment and a candle. */
function writingDesk(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const k = w / 2;
  const top = 0.8;
  for (let i = 0; i < 3; i++) c.board(w * 0.975 - (i === 1 ? 0.03 : 0), 0.12, (d * 0.9) / 3, i === 1 ? 'chestnut' : 'walnut', 0, top - 0.126, -d * 0.3 + i * d * 0.3, { grain: 'x', streaks: 2, edge: 0.022 });
  c.board(w * 0.56, 0.012, d * 0.62, 'brass', 0, top - 0.013, 0.05, { edge: 0, trim: true });
  c.board(w * 0.53, 0.012, d * 0.56, 'forest', 0, top - 0.009, 0.05, { edge: 0, trim: true });
  for (const s of [-1, 1]) {
    const x = s * (k - 0.34);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(c, x + sx * 0.22, sz * 0.32, 0.72, 'walnut', 0.1);
    planks(c, 0.54, 0.52, x + s * 0.22, 0.15, 0, 3, ['chestnut', 'walnut'], 0.045, true);
    c.board(0.045, 0.52, 0.54, 'chestnut', x - s * 0.22, 0.15, 0, { edge: 0, grain: 'y' });
    planks(c, 0.36, 0.52, x, 0.15, -0.325, 2, ['chestnut', 'walnut'], 0.045);
    drawer(c, x, 0.15, 0.32, 0.34, 0.27, 'chestnut');
    drawer(c, x, 0.44, 0.32, 0.34, 0.22, 'chestnut');
  }
  planks(c, w - 1.12, 0.34, 0, 0.36, -0.33, 4, ['chestnut', 'walnut'], 0.045);
  c.board(w - 1.12, 0.1, 0.05, 'walnut', 0, 0.57, 0.33, {});
  // The parchment with its red seal, rolled at both ends.
  c.at([-0.14, top + 0.004, 0.07], [0, 0.14, 0], 1, () => {
    c.board(0.46, 0.012, 0.36, 'wax', 0, 0, 0, { edge: 0, trim: true });
    for (const s of [-1, 1]) c.turn([[0, 0], [0.026, 0], [0.026, 0.38], [0, 0.38]], 6, 'wax', s * 0.23, 0.026, -0.19, { rot: [Math.PI / 2, 0, 0], trim: true });
    for (const [i, l] of [0.3, 0.32, 0.18].entries()) c.strip(l, 0.02, 'steel', -0.02 - (0.32 - l) / 2, 0.0145, -0.1 + i * 0.075);
    c.turn([[0, 0], [0.045, 0], [0.036, 0.02], [0, 0.02]], 7, 'oxblood', 0.12, 0.01, 0.12);
  });
  quill(c, 0.4, top, -0.17, 1.15);
  c.turn([[0, 0], [0.08, 0], [0.13, 0.035], [0.115, 0.04], [0.07, 0.02], [0, 0.02]], 10, 'brass', -k + 0.26, top, -0.14);
  c.turn([[0, 0], [0.058, 0], [0.052, 0.18], [0.042, 0.2], [0, 0.19]], 8, 'wax', -k + 0.26, top + 0.016, -0.14);
  c.finish(g);
  fire(g, -k + 0.26, top + 0.226, -0.14, 0.065, 0, 3);
}

/** An open case of W x H on four posts: a boarded back (seen from behind too), side boards, a thick cap. `fill` dresses each shelf. */
function openCase(c: Craft, W: number, H: number, post0: Tone, back: readonly Tone[], cap: Tone, levels: readonly number[], fill: (y: number, i: number) => void): void {
  const k = W / 2;
  for (const s of [-1, 1]) {
    for (const z of [0.12, -0.31]) {
      c.board(0.21, 0.14, 0.19, post0, s * (k - 0.1), 0, z, { edge: 0.026 });
      c.board(0.15, H - 0.16, 0.14, post0, s * (k - 0.1), 0.06, z, { grain: 'y' });
    }
    planks(c, 0.32, H - 0.26, s * (k - 0.09), 0.14, -0.095, 2, back, 0.06, true);
    // The cap ends in a block over every pair of posts.
    c.board(0.27, 0.17, 0.66, cap, s * (k - 0.115), H - 0.17, -0.095, { edge: 0.034, grain: 'z' });
  }
  planks(c, W - 0.3, H - 0.24, 0, 0.12, -0.335, 6, back, 0.055);
  for (const y of [H * 0.2, H * 0.72]) c.board(W - 0.3, 0.1, 0.045, post0, 0, y, -0.378, { edge: 0, trim: true });
  for (let i = 0; i < 2; i++) c.board(W - 0.46, 0.13, 0.31, i ? post0 : cap, 0, H - 0.134, -0.25 + i * 0.3, { streaks: 2, edge: 0.024, grain: 'x' });
  // Two knee brackets under the cap make the opening read as an arch.
  for (const s of [-1, 1]) c.beam([s * (k - 0.17), H - 0.33, 0.13], [s * (k - 0.4), H - 0.15, 0.13], 0.07, 0.08, post0, { edge: 0.014 });
  levels.forEach((y, i) => {
    c.board(W - 0.3, 0.07, 0.46, i ? cap : post0, 0, y - 0.07, -0.09, { streaks: 2, edge: 0, grain: 'x' });
    fill(y, i);
  });
}

function bookshelf(g: THREE.Group, w: number): void {
  const c = new Craft();
  const W = w * 0.98;
  const [a, b] = [-W / 2 + 0.19, W / 2 - 0.19];
  openCase(c, W, 1.86, 'oak', ['chestnut', 'walnut', 'chestnut'], 'honey', [0.21, 0.76, 1.27], (y, i) => {
    if (i === 0) {
      // Two boxes for loose papers and a few big folios.
      for (const [x, bw, t] of [[a + 0.24, 0.42, 'steel'], [a + 0.72, 0.42, 'patch']] as const) {
        c.board(bw, 0.24, 0.32, t, x, y, -0.06, { edge: 0.012 });
        c.board(bw + 0.035, 0.09, 0.345, t, x, y + 0.23, -0.06, { edge: 0.014 });
        c.board(0.12, 0.05, 0.012, 'cream', x, y + 0.1, 0.104, { edge: 0, trim: true });
      }
      bookRow(c, a + 1.0, b, y, 0.09, 0.42, 5);
    } else if (i === 1) {
      bookRow(c, a, a + 0.86, y, 0.09, 0.4, 2);
      flatBook(c, b - 0.24, y, -0.03, 'forest', 0.06, 1.15);
      flatBook(c, b - 0.23, y + 0.107, -0.03, 'woad', -0.1, 1.05);
      flatBook(c, b - 0.25, y + 0.205, -0.03, 'oxblood', 0.16, 0.9);
    } else {
      bookRow(c, a, a + 0.42, y, 0.09, 0.4, 9);
      c.turn([[0, 0], [0.1, 0], [0.13, 0.08], [0.07, 0.2], [0.09, 0.25], [0, 0.23]], 8, 'clay', a + 0.62, y, -0.05);
      bookRow(c, a + 0.8, b, y, 0.09, 0.41, 4);
    }
  });
  // The plant stands right of the free part of the top.
  const [px, py] = [w * 0.33, 1.855];
  potOf(c, px, -0.1, 0.125, 'steel', py);
  for (let i = 0; i < 7; i++) leaf(c, [px, py + 0.17, -0.1], i * 0.9, 0.35 + (i % 3) * 0.24, 0.2 + (i % 2) * 0.05, 0.085, i % 2 ? 'leaf' : 'leafDark');
  c.finish(g);
}

/** The store shelf of the tavern: honey oak, sacks below, pewter and clay mugs in the middle, jars on top. */
function shelf(g: THREE.Group, w: number): void {
  const c = new Craft();
  const W = w * 0.98;
  openCase(c, W, 2.094, 'chestnut', ['honey', 'oak'], 'honey', [0.21, 0.83, 1.42], (y, i) => {
    if (i === 0) {
      sackOf(c, -0.5, y, -0.06, 0.22, 0.44);
      sackOf(c, -0.08, y, -0.07, 0.19, 0.38, 0.4);
      c.board(0.44, 0.2, 0.36, 'oak', 0.47, y, -0.05, { edge: 0.018, streaks: 2 });
      for (const [x, z, t] of [[0.36, 0.04, 'carrot'], [0.5, 0.05, 'beet'], [0.6, -0.08, 'carrot'], [0.42, -0.12, 'moss']] as const) c.turn([[0, 0], [0.085, 0.05], [0.06, 0.14], [0, 0.16]], 7, t, x, y + 0.17, z);
    } else if (i === 1) for (const [k, x] of [-0.52, 0, 0.5].entries()) plainMug(c, x, y, -0.05, k % 2 ? 'pewter' : 'clay', 1.4, 0.5 - k * 0.4);
    else for (const [x, t, r] of [[-0.56, 'oxblood', 0.13], [-0.22, 'patch', 0.11], [0.14, 'moss', 0.13], [0.52, 'royal', 0.14]] as const) jarOf(c, x, y, -0.06, t, r, 0.2 + r * 0.7, t === 'royal' ? 'cream' : 'pale');
  });
  c.finish(g);
}

/** The pantry: a cupboard with two boarded doors on iron straps, open shelves above it, herbs under the cap; on its back a flour sack on a peg and onions. */
function pantry(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  const H = 1.984;
  for (const s of [-1, 1]) {
    for (const z of [0.21, -0.32]) {
      c.board(0.2, 0.13, 0.18, 'chestnut', s * (k - 0.1), 0, z, { edge: 0.026 });
      c.board(0.14, z > 0 ? 0.74 : H - 0.2, 0.13, 'chestnut', s * (k - 0.1), 0.06, z, { grain: 'y' });
    }
    c.board(0.13, H - 0.95, 0.13, 'chestnut', s * (k - 0.1), 0.86, 0.06, { grain: 'y' });
    planks(c, 0.42, 0.66, s * (k - 0.085), 0.13, -0.055, 3, ['oak', 'honey'], 0.05, true);
    planks(c, 0.28, H - 1.02, s * (k - 0.085), 0.87, -0.13, 2, ['honey', 'oak'], 0.05, true);
    c.board(0.25, 0.17, 0.56, 'honey', s * (k - 0.115), H - 0.17, -0.13, { edge: 0.034, grain: 'z' });
    door(c, s * (w * 0.21), 0.16, 0.245, w * 0.4, 0.58, s as -1 | 1, ['honey', 'oak']);
  }
  planks(c, w - 0.28, H - 0.24, 0, 0.12, -0.35, 6, ['oak', 'chestnut', 'oak'], 0.055);
  c.board(w - 0.3, 0.05, 0.5, 'oak', 0, 0.11, -0.06, { edge: 0 });
  for (let i = 0; i < 2; i++) c.board(w * 0.99, 0.1, 0.35, i ? 'honey' : 'oak', 0, 0.77, -0.215 + i * 0.34, { streaks: 2, edge: 0.024, grain: 'x' });
  c.board(w - 0.3, 0.065, 0.4, 'honey', 0, 1.3, -0.14, { streaks: 2, edge: 0 });
  for (let i = 0; i < 2; i++) c.board(w - 0.46, 0.12, 0.26, i ? 'oak' : 'honey', 0, H - 0.124, -0.26 + i * 0.25, { streaks: 2, edge: 0.022, grain: 'x' });
  // The store.
  for (const [x, t, r] of [[-0.62, 'moss', 0.115], [-0.35, 'carrot', 0.105], [-0.1, 'patch', 0.12]] as const) jarOf(c, x, 0.87, -0.1, t, r, 0.24, t === 'patch' ? 'oxblood' : 'pale');
  sackOf(c, 0.42, 0.87, -0.1, 0.2, 0.38);
  c.turn([[0, 0], [0.18, 0.01], [0.2, 0.07], [0.13, 0.15], [0, 0.17]], 9, 'bread', -0.48, 1.365, -0.1);
  c.board(0.24, 0.02, 0.03, 'cream', -0.48, 1.523, -0.1, { edge: 0, trim: true, rot: [0, 0.5, 0] });
  jarOf(c, -0.08, 1.365, -0.1, 'royal', 0.12, 0.24, 'cream');
  jarOf(c, 0.24, 1.365, -0.12, 'oxblood', 0.105, 0.21);
  jarOf(c, 0.55, 1.365, -0.1, 'clay', 0.13, 0.25, 'cream');
  for (const [i, x] of [-0.4, 0.06, 0.42].entries()) {
    for (const t of [-1, 0, 1]) c.beam([x, H - 0.13, 0.08], [x + t * 0.075, H - 0.4 + Math.abs(t) * 0.04, 0.09 - Math.abs(t) * 0.02], 0.075, 0.035, i % 2 ? 'leafDark' : 'leaf', { edge: 0, trim: true });
    c.board(0.07, 0.035, 0.06, 'patch', x, H - 0.2, 0.08, { edge: 0, trim: true });
  }
  // Behind.
  for (const y of [0.32, 1.5]) c.board(w - 0.3, 0.12, 0.045, 'chestnut', 0, y, -0.395, { edge: 0, trim: true });
  c.board(0.05, 0.05, 0.08, 'petrol', -w * 0.2, 1.4, -0.4, { edge: 0 });
  c.board(0.34, 0.48, 0.09, 'sack', -w * 0.2, 0.86, -0.42, { edge: 0.036, taper: [0.7, 1] });
  c.board(0.13, 0.08, 0.06, 'sack', -w * 0.2, 1.36, -0.42, { edge: 0.02 });
  c.board(0.16, 0.035, 0.07, 'oxblood', -w * 0.2, 1.33, -0.42, { edge: 0.01, trim: true });
  for (let i = 0; i < 4; i++) c.turn([[0, 0], [0.07, 0.035], [0.07, 0.08], [0, 0.14]], 6, 'onion', w * 0.24 + (i % 2 ? 0.05 : -0.05), 1.33 - i * 0.13, -0.42);
  c.finish(g);
}

/** The long bench of the hall (3 places, seat top 0.52): a boarded back with a bent rail, open arms, three loose cushions of undyed linen and blue. */
function waitingBench(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  for (const s of [-1, 0, 1]) {
    const x = s * (k - 0.13);
    c.board(0.17, 0.36, 0.16, 'chestnut', x, 0, 0.23, { taper: [0.86, 0.9] });
    c.board(0.16, 1.04, 0.13, 'chestnut', x, 0, -0.23, { grain: 'y', cuts: 2 });
    c.board(0.09, 0.09, 0.4, 'oak', x, 0.12, 0, {});
    if (!s) continue;
    // The arm: a post, a thick rest with a rounded front.
    c.board(0.14, 0.4, 0.14, 'chestnut', x, 0.36, 0.23, {});
    c.board(0.19, 0.1, 0.62, 'honey', x, 0.74, 0.03, { edge: 0.034, grain: 'z' });
    c.stud([x, 0.55, 0.302], [0, 0, 1], 0.03);
  }
  for (let i = 0; i < 2; i++) c.board(w * 0.985, 0.11, 0.29, i ? 'honey' : 'oak', 0, 0.33, -0.1 + i * 0.27, { streaks: 2, edge: 0.024, cuts: 2, grain: 'x' });
  c.board(w - 0.36, 0.08, 0.07, 'oak', 0, 0.12, 0, { cuts: 2 });
  // The back: nine boards, the middle ones higher, between two rails.
  const tops = [0.38, 0.4, 0.44, 0.5, 0.53, 0.5, 0.44, 0.4, 0.38];
  planks(c, w - 0.4, 0, 0, 0.5, -0.24, 9, ['oak', 'honey', 'oak'], 0.055, false, (i) => tops[i]!, 0.012);
  const line: [number, number][] = [[-1, 0.96], [-0.5, 0.98], [-0.24, 1.09], [0.24, 1.09], [0.5, 0.98], [1, 0.96]].map(([x, y]) => [x! * (k - 0.09), y!]);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    c.beam([a[0], a[1], -0.24], [b[0], b[1], -0.24], 0.125, i % 2 ? 0.14 : 0.136, 'honey', { edge: 0.03 });
  }
  for (const s of [-1, 1]) c.board(0.2, 0.15, 0.19, 'honey', s * (k - 0.115), 0.9, -0.235, { edge: 0.034 });
  c.board(w - 0.36, 0.1, 0.09, 'chestnut', 0, 0.5, -0.235, { cuts: 2 });
  for (const i of [-1, 0, 1]) c.board(w * 0.27, 0.09, 0.44, i ? 'woad' : 'oxblood', i * w * 0.29, 0.43, 0.06, { edge: 0.036, rot: [0, i * 0.02, 0] });
  c.board(0.3, 0.29, 0.1, 'cream', -k + 0.45, 0.53, -0.08, { rot: [-0.3, 0.1, 0.12], edge: 0.044 });
  c.finish(g);
}

/** A big-leaved plant in a glazed blue-grey pot. */
function plant(g: THREE.Group): void {
  const c = new Craft();
  potOf(c, 0, 0, 0.19, 'steel');
  for (let i = 0; i < 6; i++) leaf(c, [Math.sin(i * 1.047) * 0.03, 0.26, Math.cos(i * 1.047) * 0.03], i * 1.047, 0.5, 0.34, 0.19, i % 2 ? 'leaf' : 'leafDark');
  for (let i = 0; i < 4; i++) leaf(c, [0, 0.28, 0], 0.5 + i * 1.57, 0.2, 0.4, 0.17, i % 2 ? 'leafDark' : 'leaf');
  leaf(c, [0, 0.3, 0], 0.2, -0.12, 0.42, 0.16, 'leaf');
  c.finish(g);
}

function pottedFlowers(g: THREE.Group): void {
  const c = new Craft();
  potOf(c, 0, 0, 0.18, 'clay');
  c.band(0.186, 0.13, 0.17, 0.008, 8, 'cream');
  for (let i = 0; i < 6; i++) leaf(c, [Math.sin(i * 1.047 + 0.3) * 0.04, 0.24 + (i % 2) * 0.012, Math.cos(i * 1.047 + 0.3) * 0.04], i * 1.047 + 0.3, 0.8, 0.22, 0.12, i % 2 ? 'leaf' : 'leafDark');
  for (const [x, h, z, t] of [[-0.12, 0.27, 0.05, 'rose'], [0.12, 0.31, 0.03, 'foam'], [0.0, 0.41, -0.07, 'oxblood'], [0.03, 0.22, 0.14, 'rose']] as const) {
    c.beam([x * 0.3, 0.24, z * 0.3], [x, 0.24 + h, z], 0.022, 0.022, 'leafDark', { edge: 0, trim: true });
    c.turn([[0, 0], [0.05, 0.005], [0.092, 0.045], [0.034, 0.05], [0, 0.05]], 6, t, x, 0.23 + h, z, { rot: [z * 1.6, 0, -x * 1.6] });
    c.turn([[0, 0], [0.036, 0], [0.026, 0.03], [0, 0.03]], 6, 'sun', x * 1.06, 0.272 + h, z * 1.06, { rot: [z * 1.6, 0, -x * 1.6] });
  }
  c.finish(g);
}

// ---------- the kitchen's food counter ----------

/**
 * The food counter between kitchen and hall: a boarded chest with two strapped doors on stout posts, an oak plate rack over it on the back posts
 * (crocks, bowls, plates), a brass bell. Stocked plates stand on the worktop (top 0.90, tavern/kitchenDishes3d.ts), so its middle stays clear.
 * The back is the cook's side: a shelf of standing plates, bowls and a folded cloth.
 */
function hatch(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  for (const s of [-1, 1]) {
    post(c, s * (k - 0.1), 0.33, 0.8, 'chestnut', 0.15);
    // The two back posts carry the plate rack.
    post(c, s * (k - 0.1), -0.33, 1.6, 'chestnut', 0.15);
    c.board(0.19, 0.07, 0.19, 'petrol', s * (k - 0.1), 0.98, -0.33, { edge: 0 });
    planks(c, 0.52, 0.64, s * (k - 0.09), 0.12, 0, 4, ['oak', 'honey', 'oak'], 0.05, true);
    door(c, s * w * 0.2125, 0.15, 0.345, w * 0.405, 0.58, s as -1 | 1, ['oak', 'honey'], 4);
    // Struts from the post to the rack.
    c.beam([s * (k - 0.1), 1.14, -0.27], [s * (k - 0.1), 1.42, -0.08], 0.08, 0.08, 'oak', { edge: 0 });
  }
  c.board(0.09, 0.62, 0.05, 'chestnut', 0, 0.13, 0.35, { edge: 0 });
  // The worktop: three thick boards, one a paler repair.
  for (let i = 0; i < 3; i++) c.board(w * 0.99 - (i === 1 ? 0.03 : 0), 0.13, 0.31, i === 1 ? 'oak' : i ? 'pale' : 'honey', 0, 0.77, -0.31 + i * 0.31, { streaks: 2, edge: 0.026, grain: 'x' });
  // The cook's side.
  planks(c, w - 0.36, 0.64, 0, 0.12, -0.3, 5, ['walnut', 'chestnut'], 0.04);
  for (const y of [0.13, 0.43]) c.board(w - 0.34, 0.05, 0.2, 'honey', 0, y, -0.38, { edge: 0, streaks: 2 });
  for (let i = 0; i < 4; i++) c.turn([[0, 0], [0.09, 0], [0.12, 0.022], [0, 0.03]], 8, i === 2 ? 'royal' : 'foam', -w * 0.3 + i * 0.27, 0.6, -0.375, { rot: [-Math.PI / 2 + 0.12, 0, 0] });
  for (const [x, t] of [[-w * 0.31, 'royal'], [-w * 0.16, 'clay']] as const) for (const y of [0.18, 0.24]) c.turn([[0, 0], [0.055, 0], [0.105, 0.075], [0.085, 0.075], [0, 0.02]], 7, t, x, y, -0.385);
  for (const [i, t] of (['cream', 'oxblood', 'cream'] as const).entries()) c.board(0.36, 0.055, 0.17, t, w * 0.17, 0.18 + i * 0.053, -0.385, { edge: 0 });
  // The plate rack over it (24 Dec: a striped market awning does not belong indoors): a shallow oak shelf with a lip, held by the back posts,
  // crocks on it, a ladle and herbs under it. It ends well behind the worktop's front, so the plates show from above.
  c.board(w * 0.98, 0.07, 0.4, 'oak', 0, 1.42, -0.25, { edge: 0.02, streaks: 2, grain: 'x' });
  c.board(w * 0.98, 0.12, 0.05, 'chestnut', 0, 1.43, -0.035, { edge: 0.014 });
  c.board(w * 0.98, 0.3, 0.05, 'walnut', 0, 1.45, -0.43, { edge: 0.018, cuts: 2 });
  for (const s of [-1, 1]) c.board(0.05, 0.22, 0.36, 'chestnut', s * w * 0.475, 1.47, -0.25, { edge: 0.014 });
  // Two stone jars with cloth lids, a stack of bowls, three standing plates.
  for (const [x, t, lid] of [[-w * 0.36, 'clay', 'cream'], [-w * 0.23, 'cream', 'oxblood']] as const) {
    c.turn([[0, 0], [0.08, 0], [0.105, 0.05], [0.1, 0.15], [0.07, 0.19], [0, 0.19]], 8, t, x, 1.49, -0.24);
    c.turn([[0, 0.05], [0.055, 0.045], [0.092, 0], [0, 0]], 8, lid, x, 1.67, -0.24);
  }
  for (const [i, t] of (['clay', 'cream', 'clay'] as const).entries()) c.turn([[0, 0], [0.06, 0], [0.12, 0.07], [0.1, 0.07], [0, 0.02]], 8, t, w * 0.02, 1.49 + i * 0.045, -0.23);
  for (let i = 0; i < 3; i++) c.turn([[0, 0], [0.09, 0], [0.125, 0.022], [0, 0.03]], 8, i === 1 ? 'royal' : 'cream', w * 0.19 + i * w * 0.115, 1.61, -0.36, { rot: [Math.PI / 2 - 0.2, 0, 0] });
  c.board(0.03, 0.22, 0.03, 'petrol', -w * 0.3, 1.2, -0.12, { edge: 0 });
  c.turn([[0, 0], [0.05, 0.015], [0.065, 0.06], [0, 0.05]], 7, 'petrol', -w * 0.3, 1.15, -0.1);
  c.turn([[0, 0], [0.045, 0.05], [0.05, 0.12], [0.018, 0.2], [0, 0.22]], 6, 'leaf', -w * 0.12, 1.2, -0.12);
  // The bell hangs from an iron arm on the right front.
  const bx = w * 0.38;
  c.board(0.035, 0.05, 0.5, 'petrol', bx, 1.36, 0.2, { edge: 0 });
  c.turn([[0, 0], [0.028, 0], [0.028, 0.05], [0, 0.05]], 6, 'petrol', bx, 1.31, 0.42);
  c.turn([[0.09, 0], [0.105, 0.01], [0.078, 0.05], [0.066, 0.11], [0.03, 0.14], [0, 0.14]], 9, 'brass', bx, 1.18, 0.42);
  c.turn([[0, 0], [0.028, 0.01], [0.028, 0.035], [0, 0.05]], 6, 'brassDark', bx, 1.155, 0.42);
  c.turn([[0, 0], [0.085, 0], [0, 0.03]], 9, 'dark', bx, 1.184, 0.42, { trim: true });
  c.finish(g);
}

export const HOME_CRAFT_MODELS: Record<string, Build> = {
  bed,
  desk,
  writing_desk: writingDesk,
  bookshelf: (g, w) => bookshelf(g, w),
  shelf: (g, w) => shelf(g, w),
  pantry: (g, w) => pantry(g, w),
  waiting_bench: (g, w) => waitingBench(g, w),
  plant,
  potted_flowers: pottedFlowers,
  serving_hatch: (g, w) => hatch(g, w),
};
