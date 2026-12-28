// THE TAVERN'S FITTINGS (24 Dec, owner: the wall racks, the cupboard and the till were ugly; from his sheet tavernspul): racks, cupboards, the till.
// One family by its joinery: thick ends sawn to a curve, shelves with a worn front edge, dark iron, glazed crocks in green, brown and cream.
// Looks only: ids, footprints and tops are the old ones. The back bar and the kitchen's racks (room/shell) are built from the same parts.
import type * as THREE from 'three';
import type { Build } from './common.ts';
import { Craft, plainMug, type Tone } from './craft.ts';
import { door, knob, planks, sackOf } from './homeCraft.ts';

const WALL = -0.06;
/** Turns an outline's x to the room's z: the shaped end of a rack. */
const SIDE: readonly [number, number, number] = [0, -Math.PI / 2, 0];
type P2 = readonly [number, number];

// ---------- parts ----------

/** The end of a wall rack: d deep, h high, hollow between its shelves (`shelves` = their heights in it), a curl at the foot, a round shoulder. */
export function rackEnd(c: Craft, x: number, y: number, z: number, d: number, h: number, shelves: readonly number[], tone: Tone, t = 0.085): void {
  const out: P2[] = [[0, 0], [d * 0.3, 0], [d * 0.52, 0.045]];
  for (const s of shelves) out.push(...(s > 0.2 ? [[d * 0.6, s - 0.12] as const] : []), [d, Math.max(0.06, s - 0.055)], [d, s + 0.05], [d * 0.66, s + 0.12]);
  out.push([d * 0.56, h - 0.035], [d * 0.36, h], [0, h]);
  c.sawn(out, t, tone, x, y, z, { rot: SIDE });
}

/** A glazed jug: round belly, pale rim, one ear. h high. */
export function jug(c: Craft, x: number, y: number, z: number, tone: Tone, h = 0.24, turn = 0.4, rim: Tone = 'pale', sides = 9): void {
  c.at([x, y, z], [0, turn, 0], h / 0.24, () => {
    c.turn([[0, 0], [0.058, 0], [0.095, 0.06], [0.09, 0.125], [0.056, 0.175], [0.072, 0.24], [0.052, 0.24], [0, 0.2]], sides, tone, 0, 0, 0, { tones: [tone, tone, tone, tone, rim, rim, 'dark'] });
    c.tube([[0.055, 0.205, 0], [0.125, 0.2, 0], [0.135, 0.13, 0], [0.085, 0.085, 0]], 0.017, tone, 4);
  });
}

/** A plate standing on y, leaning back against what is behind it. */
export function standingPlate(c: Craft, x: number, y: number, z: number, r: number, tone: Tone = 'cream', well: Tone = 'foam', sides = 12): void {
  c.turn([[r * 0.6, 0], [r, 0.022], [r * 0.95, 0.036], [r * 0.66, 0.018], [0, 0.018]], sides, tone, x, y + r * 0.985, z, { rot: [Math.PI / 2 - 0.17, 0, 0], tones: [tone, tone, tone, well] });
}
/** Plates in a pile. */
export function plateStack(c: Craft, x: number, y: number, z: number, n: number, r = 0.13): void {
  for (let i = 0; i < n; i++) c.turn([[r * 0.6, 0], [r, 0.022], [r * 0.95, 0.034], [0, 0.026]], 9, i % 2 ? 'foam' : 'cream', x + (i % 2 ? 0.006 : 0), y + i * 0.03, z);
}

/** A round crock with a cloth or wooden lid, for the far racks (few triangles). */
export function crock(c: Craft, x: number, y: number, z: number, r: number, h: number, tone: Tone, lid: Tone = 'pale'): void {
  c.turn([[r * 0.8, 0], [r, h * 0.25], [r * 0.95, h * 0.78], [r * 0.7, h], [0, h]], 6, tone, x, y, z, { tones: [tone, tone, lid, lid] });
}

/** A standing bottle: square shoulders, a neck, a wax or cork stopper. */
export function bottleUp(c: Craft, x: number, y: number, z: number, h: number, tone: Tone, r = 0.07, sides = 7, stop: Tone = 'bread'): void {
  c.turn([[r, 0], [r, h * 0.55], [r * 0.42, h * 0.72], [r * 0.42, h * 0.86], [r * 0.46, h], [0, h]], sides, tone, x, y, z, { tones: [tone, tone, tone, stop, stop] });
}

/** An iron wall bar from x0 to x1 with a riveted plate at both ends; its back on z. */
export function ironBar(c: Craft, x0: number, x1: number, y: number, z: number): void {
  c.board(x1 - x0 - 0.04, 0.075, 0.04, 'ironDark', (x0 + x1) / 2, y - 0.0375, z + 0.045, { edge: 0.012 });
  for (const s of [-1, 1]) {
    const x = s < 0 ? x0 + 0.05 : x1 - 0.05;
    c.board(0.1, 0.19, 0.075, 'ironDark', x, y - 0.095, z + 0.036, { edge: 0.018 });
    for (const t of [-1, 1]) c.stud([x, y + t * 0.055, z + 0.0735], [0, 0, 1], 0.022, 'ironPale');
  }
}
/** A hook over that bar; what hangs from it hangs at (x, y - 0.15, z + 0.15). */
export function hook(c: Craft, x: number, y: number, z: number): void {
  c.tube([[x, y + 0.045, z + 0.03], [x, y + 0.05, z + 0.085], [x, y - 0.05, z + 0.1], [x, y - 0.13, z + 0.115], [x, y - 0.15, z + 0.155], [x, y - 0.1, z + 0.185]], 0.0165, 'iron', 5);
}
/** A mug hanging by its ear at p, its mouth aside to the room. */
export function hungMug(c: Craft, x: number, y: number, z: number, tone: Tone, s = 1, yaw = 0.7): void {
  c.at([x, y, z], [0, yaw, 0], s, () => c.at([0.014, -0.225, 0], [0, 0, 1.1], 1, () => plainMug(c, 0, 0, 0, tone)));
}

/** A copper pan hanging by its handle: the ring at (x, y, z), the bowl's open side to the room. */
export function hungPan(c: Craft, x: number, y: number, z: number, r: number, len: number): void {
  c.board(0.045, len, 0.03, 'copper', x, y - len - 0.01, z - 0.015, { edge: 0.01, grain: 'y', taper: [0.75, 1] });
  c.turn([[0, 0], [r * 0.9, 0], [r, 0.085], [r * 0.88, 0.085], [r * 0.8, 0.022], [0, 0.022]], 12, 'copper', x, y - len - r * 0.92, z - 0.06, { rot: [Math.PI / 2, 0, 0], tones: ['copper', 'copper', 'copperLit', 'brick', 'copperLit'] });
}
/** A bunch of herbs hanging head down from (x, y, z). */
export function hungHerbs(c: Craft, x: number, y: number, z: number, s = 1): void {
  c.at([x, y, z], [0, 0, 0], s, () => {
    c.turn([[0, -0.42], [0.085, -0.31], [0.1, -0.22], [0.035, -0.08], [0.03, 0], [0, 0]], 7, 'sageDark', 0, 0, 0);
    for (let i = 0; i < 5; i++) c.at([0, -0.09, 0], [0.42 * Math.cos(i * 1.257), 0, 0.42 * Math.sin(i * 1.257)], 1, () => c.board(0.075, 0.22, 0.022, i % 2 ? 'sage' : 'leafDark', 0, -0.24, 0, { edge: 0, grain: 'y', taper: [0.4, 1], trim: true }));
    c.turn([[0.044, -0.1], [0.05, -0.08], [0.044, -0.05]], 7, 'patch', 0, 0, 0, { trim: true });
  });
}

/** The mug tree: a turned foot and post, two arms, two mugs hanging by their ears. `h` = its height, about 1.5 h wide. */
function mugTree(c: Craft, x: number, y: number, z: number, h: number, a: Tone, b: Tone): void {
  c.at([x, y, z], [0, 0, 0], h / 0.42, () => {
    c.turn([[0.105, 0], [0.105, 0.03], [0.03, 0.07], [0.028, 0.37], [0.046, 0.385], [0.036, 0.42], [0, 0.43]], 7, 'chestnut');
    c.beam([-0.15, 0.37, 0], [0.15, 0.31, 0], 0.034, 0.034, 'chestnut', { edge: 0 });
    for (const [s, t] of [[-1, a], [1, b]] as const) c.at([s * 0.135, s < 0 ? 0.35 : 0.295, 0.03], [0, s < 0 ? 0.35 : Math.PI - 0.35, 0], 0.78, () => c.at([0.014, -0.225, 0], [0, 0, 1.1], 1, () => {
      c.turn([[0, 0], [0.105, 0], [0.1, 0.2], [0.08, 0.2], [0, 0.06]], 7, t, 0, 0, 0, { tones: [t, t, t, 'dark'] });
      for (const hy of [0.045, 0.135]) c.board(0.08, 0.03, 0.036, t, 0.12, hy, 0, { edge: 0, trim: true });
      c.board(0.03, 0.13, 0.042, t, 0.165, 0.04, 0, { edge: 0 });
    }));
  });
}

// ---------- on the wall ----------

/** The mug shelf: two thick shelves between curled ends, three mugs under three crocks. */
function mugShelf(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const k = w * 0.4;
  for (const s of [-1, 1]) rackEnd(c, s * k, 0.39, WALL, 0.26, 0.72, [0.22, 0.56], 'chestnut', 0.095);
  for (const y of [0.55, 0.89]) {
    c.board(w * 0.93, 0.07, 0.29, 'oak', 0, y, WALL + 0.16, { edge: 0.02 });
    c.board(k * 2 - 0.09, 0.09, 0.035, 'chestnut', 0, y + 0.07, WALL + 0.018, { edge: 0 });
  }
  planks(c, k * 2 - 0.08, 0.28, 0, 0.615, WALL + 0.012, 4, ['chestnut'], 0.024);
  for (const [i, t] of (['forest', 'clay', 'cream'] as const).entries()) {
    plainMug(c, (i - 1) * 0.29 - 0.035, 0.62, WALL + 0.17, (['cream', 'forest', 'chestnut'] as const)[i]!, 0.94, -0.6);
    jug(c, (i - 1) * 0.3 - 0.02, 0.96, WALL + 0.16, t, i === 1 ? 0.21 : 0.25, 0.35 - i * 0.25, t === 'cream' ? 'cream' : 'pale');
  }
  c.finish(g);
}

/** The tankard rack: a riveted iron bar on an oak board, three mugs hanging from its hooks. */
function tankardRack(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const k = w * 0.45;
  c.sawn([[-k + 0.05, 0], [k - 0.05, 0], [k, 0.06], [k, 0.17], [k - 0.05, 0.23], [-k + 0.05, 0.23], [-k, 0.17], [-k, 0.06]], 0.06, 'oak', 0, 1.0, WALL + 0.03, { grain: 'x' });
  ironBar(c, -k + 0.05, k - 0.05, 1.115, WALL + 0.055);
  for (const [i, t] of (['cream', 'forest', 'chestnut'] as const).entries()) {
    const x = (i - 1) * 0.34 + 0.05;
    hook(c, x, 1.115, WALL + 0.055);
    hungMug(c, x, 0.965, WALL + 0.055 + 0.155, t, 1.2, 0.5);
  }
  c.finish(g);
}

/** The spice rack: two troughs between shaped ends, eight stoppered jars. */
export function spiceRack(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const k = w * 0.42;
  for (const s of [-1, 1]) rackEnd(c, s * k, 0.58, WALL, 0.23, 0.66, [0.1, 0.42], 'chestnut');
  planks(c, k * 2 - 0.08, 0.5, 0, 0.66, WALL + 0.02, 5, ['oak', 'chestnut', 'oak'], 0.035);
  const tones: readonly Tone[] = ['forest', 'clay', 'cream', 'oxblood', 'patch', 'sage', 'chestnut', 'forest'];
  for (let row = 0; row < 2; row++) {
    const y = 0.65 + row * 0.32;
    c.board(k * 2 - 0.07, 0.05, 0.2, 'oak', 0, y - 0.02, WALL + 0.11, { edge: 0 });
    c.board(k * 2 - 0.07, 0.095, 0.045, 'oak', 0, y - 0.03, WALL + 0.215, { edge: 0.014 });
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.228;
      const h = 0.16 + ((i + row) % 3) * 0.014;
      c.turn([[0.066, 0], [0.076, 0.03], [0.076, h * 0.66], [0.05, h * 0.86], [0.05, h], [0, h]], 7, tones[row * 4 + i]!, x, y + 0.03, WALL + 0.11);
      c.turn([[0.044, 0], [0.062, 0.006], [0.062, 0.045], [0, 0.05]], 7, 'pale', x, y + 0.02 + h, WALL + 0.11, { trim: true });
    }
  }
  c.finish(g);
}

// ---------- on the floor ----------

/** A crown over a cupboard: a thick slab with an overhang on a narrower moulding, its top at y. */
function crown(c: Craft, w: number, d: number, y: number, z: number, tone: Tone, under: Tone): void {
  c.board(w, 0.095, d, tone, 0, y - 0.095, z, { edge: 0.03, streaks: 2, grain: 'x' });
  c.board(w - 0.1, 0.07, d - 0.06, under, 0, y - 0.155, z - 0.01, { edge: 0.02, grain: 'x' });
}
/** A sawn arch between two uprights: a frieze (drop > 0, hanging from y) or a skirt. w wide, h at its ends, m in the middle. */
function archBoard(c: Craft, w: number, y: number, z: number, h: number, m: number, tone: Tone): void {
  const k = w / 2;
  c.sawn([[-k, 0], [-k, -h], [-k * 0.86, -h], [-k * 0.74, -m - (h - m) * 0.35], [-k * 0.5, -m], [k * 0.5, -m], [k * 0.74, -m - (h - m) * 0.35], [k * 0.86, -h], [k, -h], [k, 0]], 0.05, tone, 0, y, z, { grain: 'x', edge: 0.012 });
}
/** Block feet, plinth and boarded back shared by the standing pieces: z0 = the back, z1 = the front. */
function carcase(c: Craft, w: number, H: number, z0: number, z1: number): void {
  const k = w / 2;
  for (const s of [-1, 1]) for (const z of [z0 + 0.09, z1 - 0.08]) c.board(0.2, 0.12, 0.18, 'chestnut', s * (k - 0.11), 0, z, { edge: 0.026 });
  c.board(w * 0.985, 0.09, z1 - z0 + 0.02, 'oak', 0, 0.1, (z0 + z1) / 2, { edge: 0.024 });
  archBoard(c, w - 0.38, 0.11, z1 - 0.05, 0.07, 0.025, 'chestnut');
  planks(c, w - 0.24, H - 0.3, 0, 0.17, z0 + 0.035, 5, ['chestnut'], 0.045);
  for (const s of [-1, 1]) c.board(0.12, H - 0.31, 0.05, 'oak', s * (k - 0.13), 0.17, z0 + 0.01, { edge: 0 });
  c.board(w - 0.32, 0.12, 0.045, 'oak', 0, H * 0.46, z0 + 0.0, { edge: 0.012 });
}

/** The store shelf: an open case with shaped ends under a thick crown; sacks and a crate below, mugs in the middle, crocks on top. */
function shelf(g: THREE.Group, w: number): void {
  const c = new Craft();
  const W = w * 0.98;
  const [k, z0, z1, H] = [W / 2, -0.4, 0.2, 2.1];
  carcase(c, W, H, z0, z1);
  const [e0, d] = [z0 + 0.02, 0.52];
  const levels = [0.83, 1.42];
  const out: P2[] = [[0, 0.17], [d, 0.17], [d, 0.3], [d * 0.8, 0.42], [d * 0.78, 0.62]];
  for (const y of levels) out.push([d, y - 0.12], [d, y + 0.04], [d * 0.8, y + 0.15], [d * 0.78, y + 0.36]);
  out.push([d, H - 0.24], [d, H - 0.13], [0, H - 0.13]);
  for (const s of [-1, 1]) c.sawn(out, 0.1, 'oak', s * (k - 0.09), 0, e0, { rot: SIDE, edge: 0.02 });
  for (const y of levels) c.board(W - 0.26, 0.075, 0.5, 'oak', 0, y - 0.075, -0.13, { edge: 0.018, grain: 'x' });
  archBoard(c, W - 0.27, H - 0.13, 0.09, 0.2, 0.07, 'chestnut');
  crown(c, W, 0.64, H, -0.1, 'oak', 'chestnut');
  sackOf(c, -0.54, 0.19, -0.08, 0.22, 0.44);
  sackOf(c, -0.13, 0.19, -0.1, 0.19, 0.38, 0.4);
  c.board(0.46, 0.21, 0.36, 'honey', 0.44, 0.19, -0.07, { edge: 0 });
  for (const [x, z, t] of [[0.32, 0, 'carrot'], [0.47, 0.03, 'beet'], [0.57, -0.1, 'moss']] as const) c.turn([[0, 0], [0.085, 0.05], [0.06, 0.14], [0, 0.16]], 7, t, x, 0.37, z);
  mugTree(c, -0.44, 0.83, -0.08, 0.46, 'cream', 'forest');
  plainMug(c, 0.15, 0.83, -0.06, 'chestnut', 1.35, 0.2);
  plateStack(c, 0.6, 0.83, -0.1, 3, 0.15);
  for (const [x, t, h] of [[-0.5, 'forest', 0.36], [0.02, 'clay', 0.3], [0.5, 'cream', 0.34]] as const) jug(c, x, 1.42, -0.1, t, h, 0.4 - x * 0.5, t === 'cream' ? 'cream' : 'pale');
  c.finish(g);
}

/** The dresser cupboard: two framed doors under one wide drawer, a stepped-back rack of plates and crocks between curled ends, a thick crown. */
function pantry(g: THREE.Group, w: number): void {
  const c = new Craft();
  const W = w * 0.98;
  const [k, z0, z1, H] = [W / 2, -0.43, 0.27, 1.984];
  carcase(c, W, H, z0, z1);
  for (const s of [-1, 1]) {
    planks(c, 0.58, 0.6, s * (k - 0.09), 0.18, -0.08, 3, ['oak', 'chestnut', 'oak'], 0.055, true);
    c.board(0.13, 0.62, 0.11, 'oak', s * (k - 0.1), 0.17, 0.195, { edge: 0.02, grain: 'y' });
    door(c, s * W * 0.2085, 0.185, 0.215, W * 0.405, 0.365, s as -1 | 1, ['oak', 'chestnut'], 3);
    knob(c, s * W * 0.2, 0.67, 0.26, 0.04);
  }
  c.board(W - 0.3, 0.25, 0.04, 'chestnut', 0, 0.54, 0.185, { edge: 0 });
  c.board(W * 0.8, 0.17, 0.06, 'oak', 0, 0.585, 0.225, { edge: 0.018, streaks: 2 });
  c.board(w * 0.995, 0.09, 0.75, 'honey', 0, 0.785, -0.06, { edge: 0.026, streaks: 3, grain: 'x' });
  // The rack: ends that step back in two curls.
  const d = 0.48; // the upper shelf reaches z 0.06: tavern/larder3d.ts stands produce on it
  const out: P2[] = [[0, 0.86], [d * 1.08, 0.86], [d * 1.08, 0.93], [d * 0.8, 1.02], [d * 0.72, 1.12], [d * 0.8, 1.22], [d, 1.28], [d, 1.37], [d * 0.76, 1.46], [d * 0.72, 1.6], [d * 0.84, 1.72], [d, 1.78], [d, H - 0.13], [0, H - 0.13]];
  for (const s of [-1, 1]) c.sawn(out, 0.1, 'oak', s * (k - 0.09), 0, z0 + 0.02, { rot: SIDE, edge: 0.02 });
  c.board(W - 0.26, 0.07, 0.46, 'oak', 0, 1.295, -0.17, { edge: 0.018, grain: 'x' });
  archBoard(c, W - 0.27, H - 0.13, 0.015, 0.19, 0.06, 'chestnut');
  crown(c, W, 0.64, H, -0.13, 'honey', 'chestnut');
  for (let i = 0; i < 4; i++) standingPlate(c, -0.585 + i * 0.39, 1.365, -0.27, 0.18);
  jug(c, -0.6, 0.875, -0.18, 'forest', 0.33, 0.3);
  jug(c, -0.24, 0.875, -0.2, 'clay', 0.28, -0.2);
  plateStack(c, 0.17, 0.875, -0.17, 5, 0.15);
  c.turn([[0, 0], [0.15, 0.01], [0.17, 0.06], [0.11, 0.13], [0, 0.15]], 9, 'bread', 0.56, 0.875, -0.16);
  c.finish(g);
}

/** The bottle rack: four troughs between tall shaped ends, standing bottles behind a lip, a few places empty. */
function wineRack(g: THREE.Group, w: number): void {
  const c = new Craft();
  const W = w * 0.98;
  const [k, z0, z1, H] = [W / 2, -0.4, 0.27, 2.01];
  carcase(c, W, H + 0.08, z0, z1);
  const rows = [0.23, 0.68, 1.13, 1.58];
  const d = 0.62;
  const out: P2[] = [[0, 0.17], [d, 0.17]];
  // Every trough stands a little further back than the one below it.
  for (const [i, y] of rows.entries()) { const f = d - i * 0.07; out.push([f, y + 0.13], [f - 0.05, y + 0.18], [f - 0.18, y + 0.26], [f - 0.2, y + (i === 3 ? 0.36 : 0.4)]); }
  out.push([0.12, H], [0, H]);
  for (const s of [-1, 1]) c.sawn(out, 0.11, 'oak', s * (k - 0.09), 0, z0 + 0.02, { rot: SIDE, edge: 0.022 });
  const tones: readonly Tone[] = ['forest', 'chestnut', 'cream', 'forest', 'oxblood'];
  rows.forEach((y, j) => {
    const f = z0 + 0.02 + d - j * 0.07;
    c.board(W - 0.28, 0.05, f - z0 - 0.05, 'chestnut', 0, y - 0.04, (f + z0) / 2, { edge: 0, grain: 'x' });
    c.board(W - 0.27, 0.13, 0.055, 'oak', 0, y - 0.03, f - 0.045, { edge: 0.018 });
    for (let i = 0; i < 5; i++) {
      if ((i + j * 3) % 9 === 4) continue;
      bottleUp(c, (i - 2) * 0.305, y + 0.01, f - 0.21, 0.36 + ((i * 2 + j) % 3) * 0.018, tones[(i + j * 2) % 5]!, 0.098, 7, i % 2 ? 'wax' : 'bread');
    }
  });
  c.finish(g);
}

// ---------- on the bar ----------

/**
 * The till (28 Dec): a battered oak money chest with a round lid, black iron straps and its lock on the barkeep's side (+z); beside it a pair of
 * scales weighing a gem and a leather purse that lies open (blue gems: the game's money).
 */
function register(g: THREE.Group): void {
  const c = new Craft(0.05);
  c.board(0.86, 0.05, 0.5, 'oldOakDark', 0, 0, 0, { edge: 0.016, streaks: 3 });
  const top = 0.05;
  // The chest: boards on all four sides, the round lid is one turned piece half sunk in it.
  const [x0, w, d, h] = [-0.17, 0.46, 0.36, 0.215];
  c.board(w, h, d, 'oldOak', x0, top, 0, { edge: 0.016, streaks: 2, grain: 'x' });
  for (const s of [-1, 1]) for (const [y, t] of [[0.02, 'castleOak'], [0.115, 'oldOakLit']] as const) c.board(w - 0.05, 0.085, 0.02, t, x0, top + y, s * (d / 2 + 0.002), { edge: 0.008, streaks: 2 });
  const r = d / 2 + 0.004;
  c.turn([[0, 0], [r, 0], [r, w - 0.012], [0, w - 0.012]], 16, 'castleOak', x0 + (w - 0.012) / 2, top + h - 0.045, 0, { rot: [0, 0, Math.PI / 2], staves: true, tones: ['oldOak', 'castleOak', 'oldOak'] });
  // Iron: two straps over the lid and down both faces, a rim along the lid.
  for (const s of [-1, 1]) {
    const x = x0 + s * 0.145;
    c.at([x, top + h - 0.045, 0], [0, 0, Math.PI / 2], 1, () => c.band(r - 0.002, -0.032, 0.032, 0.014, 16, 'ironDark'));
    for (const f of [-1, 1]) {
      c.board(0.064, h - 0.03, 0.018, 'ironDark', x, top, f * (d / 2 + 0.013), { edge: 0.006 });
      for (const y of [0.035, 0.115]) c.stud([x, top + y, f * (d / 2 + 0.0225)], [0, 0, f], 0.018, 'castLit');
    }
    c.board(0.05, h * 0.7, 0.07, 'ironDark', x0 + s * (w / 2 - 0.012), top, d / 2 - 0.028, { edge: 0.01 });
    c.board(0.05, h * 0.7, 0.07, 'ironDark', x0 + s * (w / 2 - 0.012), top, -d / 2 + 0.028, { edge: 0.01 });
  }
  for (const f of [-1, 1]) c.board(w + 0.012, 0.03, 0.022, 'cast', x0, top + h - 0.045, f * (d / 2 + 0.005), { edge: 0.008 });
  // The lock: a hasp from the lid and a fat iron box with its keyhole.
  c.board(0.05, 0.1, 0.02, 'cast', x0, top + h - 0.05, d / 2 + 0.018, { edge: 0.006 });
  c.board(0.115, 0.115, 0.045, 'iron', x0, top + 0.065, d / 2 + 0.024, { edge: 0.014 });
  c.board(0.02, 0.045, 0.006, 'soot', x0, top + 0.092, d / 2 + 0.046, { edge: 0, trim: true });
  c.turn([[0, 0], [0.018, 0], [0, 0.004]], 7, 'soot', x0, top + 0.135, d / 2 + 0.0465, { rot: [Math.PI / 2, 0, 0], trim: true });
  // The scales.
  const [sx, sz] = [0.245, 0.09];
  c.turn([[0.075, 0], [0.075, 0.022], [0.036, 0.036], [0.015, 0.05], [0.014, 0.4], [0.026, 0.415], [0.018, 0.438], [0, 0.452]], 8, 'brassDark', sx, top, sz, { tones: ['castleOak', 'castleOak'] });
  c.tube([[sx - 0.115, top + 0.368, sz], [sx - 0.05, top + 0.396, sz], [sx, top + 0.38, sz], [sx + 0.05, top + 0.396, sz], [sx + 0.115, top + 0.368, sz]], 0.013, 'brassDark', 5);
  for (const s of [-1, 1]) {
    const [x, y] = [sx + s * 0.11, top + 0.215];
    for (const a of [0.5, 2.6, 4.7]) c.beam([x + Math.cos(a) * 0.055, y + 0.01, sz + Math.sin(a) * 0.055], [x, y + 0.155, sz], 0.009, 0.009, 'ironDark', { edge: 0, trim: true });
    c.turn([[0, -0.022], [0.044, -0.014], [0.068, 0.012], [0.059, 0.012], [0, -0.006]], 9, 'brass', x, y, sz);
    if (s < 0) c.turn([[0, 0], [0.032, 0.03], [0.02, 0.05], [0, 0.05]], 6, 'gem', x, y - 0.008, sz);
    else c.turn([[0.03, 0], [0.027, 0.04], [0.013, 0.046], [0.016, 0.06], [0, 0.066]], 7, 'ironDark', x, y - 0.01, sz);
  }
  // The purse on the guests' side: a slumped leather bag pulled shut with a cord, a few gems beside it.
  const [px, pz] = [0.27, -0.12];
  c.at([px, top, pz], [0.05, 0.5, 0.1], 1, () => {
    c.turn([[0, 0.004], [0.082, 0], [0.112, 0.03], [0.104, 0.072], [0.064, 0.108], [0.028, 0.124], [0.066, 0.165], [0.044, 0.168], [0, 0.14]], 9, 'leather', 0, 0, 0, { staves: true, tones: ['hide', 'leather', 'leather', 'leather', 'leather', 'leather', 'leatherLit', 'hide'] });
    c.band(0.03, 0.113, 0.133, 0.012, 9, 'undyed');
    c.beam([0.02, 0.12, 0.034], [0.05, 0.045, 0.108], 0.012, 0.012, 'undyed', { edge: 0, trim: true });
  });
  for (const [x, z, s, t] of [[-0.14, -0.035, 0.036, 'gem'], [-0.115, -0.08, 0.03, 'gemDeep'], [0.115, -0.06, 0.03, 'gem']] as const) c.turn([[0, 0], [s, s * 0.9], [s * 0.6, s * 1.45], [0, s * 1.45]], 6, t, px + x, top, pz + z, { rot: [0, x * 30, 0] });
  c.finish(g);
}

export const FITTINGS_MODELS: Record<string, Build> = {
  mug_shelf: (g, w) => mugShelf(g, w),
  tankard_rack: (g, w) => tankardRack(g, w),
  shelf: (g, w) => shelf(g, w),
  pantry: (g, w) => pantry(g, w),
  wine_rack: (g, w) => wineRack(g, w),
  register,
};
