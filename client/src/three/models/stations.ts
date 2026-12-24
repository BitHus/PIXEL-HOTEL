// THE WORKSTATIONS (24 Dec, after the owner's 'stations' sheet: parts and ideas, not a copy): the cooking range, the brewing vat, the chopping table,
// the water pump, the bread oven and the anvil, built with models/craft.ts. Every station has a REST and a WORK state you can read on a phone: its
// moving parts are live groups (userData.live + `work`), at rest where a still picture of the piece wants them; room/stationWork3d.ts moves
// them. Parts that only show at work start hidden. Look only: ids, footprints, tops and what the rules know are the old ones.
import * as THREE from 'three';
import { type Build, fire, glow } from './common.ts';
import { rb } from './chunky.ts';
import { Craft, type Tone } from './craft.ts';

export type StationPart =
  | 'lid' | 'chunk' | 'bubble' | 'spoon' | 'foam' | 'drop' | 'knife' | 'whole' | 'cut' | 'lever' | 'water' | 'door' | 'hammer' | 'bar';
type P3 = readonly [number, number, number];

/** The range: where the stew stands (steam and bubbles rise here). */
export const POT: P3 = [0.44, 1.25, 0.04];
/** The brewing vat: the flat crown of its copper lid carries a ready drink; the foam heap stands in the open tub. */
export const BREW_HEAD = 1.055;
export const BREW_FOAM: P3 = [0, 0.96, 0];
/** Where the vat's tap lets go of a drop, and the bowl under it. */
export const BREW_TAP: P3 = [0.337, 0.235, 0.337];
/** The pump's spout and the water it falls in. */
export const PUMP_SPOUT: P3 = [0.2, 1.1, -0.03];
export const PUMP_POOL = 0.86;
/** The spot on the anvil's face the hammer hits. */
export const ANVIL_FACE: P3 = [-0.02, 0.9, 0.02];

/** A moving part standing at p. `order` = its place in a row of the same parts. */
function part(g: THREE.Object3D, work: StationPart, p: P3, make: (c: Craft) => void, o: { hidden?: boolean; rot?: P3; order?: number } = {}): void {
  const l = new THREE.Group();
  l.position.set(...p);
  if (o.rot) l.rotation.set(...o.rot);
  l.userData = { live: true, work, order: o.order ?? 0 };
  l.visible = !o.hidden;
  const c = new Craft(0, work === 'lid' || work === 'door' || work === 'cut' ? 1 : 0);
  make(c);
  c.finish(l);
  g.add(l);
}

/** A round lump, foot at 0. */
const lump = (c: Craft, r: number, h: number, tone: Tone, x = 0, y = 0, z = 0, sides = 7): void =>
  void c.turn([[0, 0], [r * 0.8, h * 0.08], [r, h * 0.42], [r * 0.72, h * 0.82], [0, h]], sides, tone, x, y, z, { trim: true });

/** Courses of brick on the back and both sides of a block (middle x, z; size w x d) with a darker joint between them. */
function courses(c: Craft, w: number, d: number, z: number, y0: number, rows: number, rowH: number): void {
  const gap = 0.024;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * rowH;
    const n = Math.round(w / 0.46);
    for (let i = 0; i < n + (r % 2); i++) {
      const cell = w / n;
      const [a, b] = [Math.max(-w / 2, -w / 2 + cell * (i - (r % 2) / 2)), Math.min(w / 2, -w / 2 + cell * (i + 1 - (r % 2) / 2))];
      c.board(b - a - gap, rowH - gap, 0.05, (i * 3 + r * 2) % 5 === 0 ? 'stone' : (i + r) % 3 ? 'brick' : 'brickPale', (a + b) / 2, y, z - d / 2, { edge: 0, trim: true });
    }
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const cut = r % 2 ? 0.36 : 0.6;
      const [a, b] = k ? [cut, 1] : [0, cut];
      c.board(0.05, rowH - gap, d * (b - a) - gap, (k + r + (s > 0 ? 1 : 0)) % 3 ? 'brick' : 'brickPale', (s * w) / 2, y, z - d / 2 + (d * (a + b)) / 2, { edge: 0, trim: true });
    }
  }
}

// ---------- the cooking range ----------

function stove(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  c.board(w * 0.97, 0.13, 0.92, 'stone', 0, 0, 0, { edge: 0.03 });
  c.board(w * 0.9, 0.74, 0.7, 'brick', 0, 0.12, -0.03, { edge: 0 });
  courses(c, w * 0.9, 0.7, -0.03, 0.14, 3, 0.235);
  // The front: stone corners, an open arch with the fire in it, an iron oven door.
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) c.board(r % 2 ? 0.15 : 0.2, 0.215, 0.09, r % 2 ? 'stone' : 'stonePale', s * (k * 0.925 - (r % 2 ? 0.075 : 0.1)), 0.14 + r * 0.235, 0.355, { edge: 0, trim: true });
  const x = -0.4;
  c.board(0.62, 0.66, 0.03, 'soot', x, 0.12, 0.315, { edge: 0, trim: true });
  for (const s of [-1, 1]) c.board(0.12, 0.72, 0.13, 'stonePale', x + s * 0.324, 0.12, 0.38, { edge: 0, trim: true });
  c.arch(0.266, 0, 0.13, 'stonePale', x, 0.465, 0.438, 8, [0.27, 0.375]);
  c.board(0.13, 0.17, 0.03, 'stone', x, 0.68, 0.445, { edge: 0, taper: [1.3, 1], trim: true }); // the keystone
  c.board(0.8, 0.055, 0.17, 'stone', x, 0.12, 0.385, { edge: 0, trim: true });
  for (const [dx, y, dz, turn] of [[-0.07, 0.215, 0.375, 0.3], [0.08, 0.215, 0.385, -0.35], [0, 0.29, 0.38, 0.06]] as const)
    c.turn([[0, 0], [0.05, 0], [0.05, 0.36], [0, 0.36]], 5, 'chestnut', x + dx - 0.18 * Math.cos(turn), y, dz + 0.18 * Math.sin(turn) * 0.3, { rot: [0, turn * 0.3, -Math.PI / 2], trim: true });
  const o = 0.46;
  c.board(0.62, 0.62, 0.05, 'stone', o, 0.16, 0.34, { edge: 0, trim: true });
  c.board(0.5, 0.5, 0.05, 'iron', o, 0.22, 0.375, { edge: 0, trim: true });
  for (const y of [0.3, 0.55]) { c.board(0.34, 0.06, 0.03, 'ironDark', o - 0.1, y, 0.405, { edge: 0, trim: true }); c.stud([o - 0.2, y + 0.03, 0.42], [0, 0, 1], 0.024); }
  c.tube([[o + 0.15, 0.36, 0.39], [o + 0.15, 0.37, 0.46], [o + 0.15, 0.57, 0.46], [o + 0.15, 0.58, 0.39]], 0.022, 'brass', 5);
  c.board(w * 0.985, 0.1, 0.94, 'iron', 0, 0.84, 0, { edge: 0.026 });
  for (const s of [-1, 1]) c.stud([s * k * 0.88, 0.89, 0.47], [0, 0, 1], 0.026);
  // The cauldron on its ring: fat belly, thick rim, two ears; the stew stands in it.
  const [px, py, pz] = POT;
  c.turn([[0, 0], [0.18, 0], [0.285, 0.1], [0.305, 0.2], [0.27, 0.3], [0.3, 0.317], [0.3, 0.362], [0.245, 0.362], [0.24, 0.312], [0, 0.312]], 10, 'iron', px, 0.938, pz,
    { tones: ['iron', 'iron', 'iron', 'iron', 'ironPale', 'ironPale', 'ironPale', 'soot', 'stew'] });
  for (const s of [-1, 1]) c.tube([[px + s * 0.28, 1.2, pz], [px + s * 0.38, 1.21, pz], [px + s * 0.38, 1.12, pz], [px + s * 0.28, 1.1, pz]], 0.026, 'ironPale', 4);
  // A pan by the fire (a ready dish stands on this spot), a towel over the rail of the plate.
  c.turn([[0, 0], [0.17, 0], [0.205, 0.06], [0.18, 0.06], [0.155, 0.018], [0, 0.018]], 10, 'ironDark', -0.28, 0.94, 0.15);
  c.beam([-0.47, 0.985, 0.17], [-0.84, 1.04, 0.24], 0.055, 0.035, 'honey', { edge: 0, trim: true });
  c.board(0.196, 0.355, 0.024, 'cream', 0.01, 0.6, 0.485, { edge: 0, trim: true });
  c.board(0.2, 0.028, 0.12, 'cream', 0.01, 0.938, 0.418, { edge: 0, trim: true });
  for (const y of [0.66]) c.board(0.204, 0.026, 0.03, 'oxblood', 0.01, y, 0.485, { edge: 0, trim: true });
  // The stovepipe: a stone foot, one bent-iron pipe with two collars and a rain cap.
  c.board(0.48, 0.17, 0.4, 'stonePale', -0.68, 0.93, -0.25, { edge: 0 });
  c.turn([[0, 0], [0.155, 0], [0.155, 0.32], [0.195, 0.33], [0.195, 0.42], [0.155, 0.43], [0.15, 0.82], [0.12, 0.84], [0.12, 0.98], [0, 0.98]], 9, 'iron', -0.68, 1.09, -0.25,
    { tones: [undefined, undefined, 'ironDark', 'ironDark', 'ironDark', undefined, 'ironDark', 'soot'] });
  c.turn([[0, 0], [0.29, 0], [0.3, 0.035], [0.07, 0.2], [0.05, 0.25], [0, 0.26]], 10, 'ironDark', -0.68, 2.03, -0.25);
  // The ash door on the back.
  c.board(0.5, 0.36, 0.05, 'iron', -0.42, 0.2, -0.41, { edge: 0, trim: true });
  for (const y of [0.27, 0.36, 0.45]) c.board(0.3, 0.035, 0.02, 'soot', -0.42, y, -0.436, { edge: 0, trim: true });
  c.finish(g);
  // Banked coals: they stay when the fire sleeps.
  for (const [dx, s] of [[-0.12, 0.09], [0.02, 0.11], [0.14, 0.08]] as const) rb(g, s, 0.035, 0.06, glow('orange', 1.1), x + dx, 0.17, 0.43, 0);
  fire(g, x, 0.2, 0.41, 0.17, 2.5, 3.2);
  // The lid: on the pot at rest, leaning on it while it cooks. Roots and bubbles ride the stew.
  part(g, 'lid', [px, 1.3, pz], (q) => {
    q.turn([[0, 0], [0.31, 0], [0.31, 0.035], [0.24, 0.075], [0.08, 0.1], [0, 0.1]], 10, 'ironPale', 0, 0, 0, { tones: ['iron'] });
    q.tube([[-0.075, 0.09, 0], [-0.075, 0.16, 0], [0.075, 0.16, 0], [0.075, 0.09, 0]], 0.022, 'ironDark', 5);
  });
  for (const [i, [dx, dz, tone]] of ([[-0.1, 0.09, 'carrot'], [0.11, 0.06, 'leaf'], [0.0, -0.12, 'carrot'], [-0.14, -0.06, 'cream']] as const).entries())
    part(g, 'chunk', [px + dx, py - 0.02, pz + dz], (q) => q.board(0.105, 0.07, 0.09, tone, 0, 0, 0, { edge: 0, taper: [0.8, 0.8], rot: [0, i * 0.9, 0] }), { hidden: true, order: i });
  for (const [i, [dx, dz]] of ([[0.02, 0.03], [0.13, -0.08], [-0.04, 0.16]] as const).entries())
    part(g, 'bubble', [px + dx, py - 0.005, pz + dz], (q) => lump(q, 0.075, 0.075, 'carrot', 0, 0, 0, 5), { hidden: true, order: i });
  part(g, 'spoon', [px, py - 0.03, pz], (q) => {
    q.board(0.05, 0.46, 0.04, 'honey', 0, 0, 0, { edge: 0 });
    q.board(0.066, 0.05, 0.056, 'chestnut', 0, 0.42, 0, { edge: 0 });
  }, { hidden: true });
}

// ---------- the brewing vat ----------

function vat(g: THREE.Group): void {
  const c = new Craft();
  const n = 14;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.17, 0.13, 0.17, 'chestnut', sx * 0.2, 0, sz * 0.2, { taper: [0.86, 0.86] });
  c.turn([[0, 0], [0.385, 0], [0.4, 0.3], [0.385, 0.67], [0.33, 0.67], [0.32, 0.54], [0, 0.54]], n, 'honey', 0, 0.12, 0, { staves: true, tones: ['chestnut', 'honey', 'honey', 'pale', 'walnut', 'ale'] });
  c.band(0.386, 0.13, 0.225, 0.022, n, 'petrol', 0, 0, 0, 0.392);
  c.band(0.392, 0.665, 0.765, 0.024, n, 'petrol', 0, 0, 0, 0.387);
  for (let i = 0; i < 5; i++) {
    const a = ((i * 3 + 1) / n) * Math.PI * 2;
    for (const y of [0.178, 0.715]) c.stud([Math.cos(a) * 0.405, y, Math.sin(a) * 0.405], [Math.cos(a), 0, Math.sin(a)], 0.026, 'steel');
  }
  // One stave was mended: a pale board with four nails.
  c.at([-0.09, 0.45, 0.385], [0, -0.22, 0.2], 1, () => {
    c.board(0.34, 0.15, 0.06, 'pale', 0, -0.075, 0, { edge: 0.016, streaks: 2 });
    for (const x of [-0.13, 0.13]) for (const y of [-0.035, 0.035]) c.stud([x, y, 0.03], [0, 0, 1], 0.018, 'steel');
  });
  // The hinge of the lid.
  c.board(0.22, 0.12, 0.06, 'petrol', 0, 0.68, -0.415, { edge: 0.014 });
  c.turn([[0, 0], [0.035, 0], [0.035, 0.24], [0, 0.24]], 6, 'steel', -0.12, 0.8, -0.415, { rot: [0, 0, -Math.PI / 2], trim: true });
  // The copper pipe comes out high, bends down and ends in a little tap over a bowl.
  c.at([0, 0, 0], [0, Math.PI / 4, 0], 1, () => {
    c.turn([[0, 0], [0.07, 0], [0.06, 0.03], [0, 0.03]], 8, 'steel', 0, 0.58, 0.37, { rot: [Math.PI / 2, 0, 0], trim: true });
    c.tube([[0, 0.58, 0.36], [0, 0.58, 0.435], [0, 0.555, 0.475], [0, 0.5, 0.48], [0, 0.32, 0.48], [0, 0.255, 0.478]], 0.036, 'copper', 7);
    for (const y of [0.47, 0.33]) c.turn([[0, 0], [0.052, 0], [0.052, 0.04], [0, 0.04]], 7, 'brassDark', 0, y, 0.48, { trim: true });
    c.board(0.13, 0.026, 0.04, 'steel', 0, 0.4, 0.52, { edge: 0.008, trim: true });
    c.turn([[0, 0], [0.018, 0], [0.018, 0.05], [0, 0.05]], 5, 'steel', 0, 0.413, 0.48, { rot: [Math.PI / 2, 0, 0], trim: true });
    c.turn([[0, 0], [0.06, 0], [0.095, 0.075], [0.08, 0.075], [0.055, 0.03], [0, 0.03]], 9, 'cream', 0, 0, 0.475, { tones: [undefined, undefined, undefined, undefined, 'ale'] });
  });
  c.finish(g);
  // The hammered copper lid turns on its hinge at the back; its flat crown is where a ready drink stands.
  part(g, 'lid', [0, 0.785, -0.4], (q) => {
    q.turn([[0, 0], [0.415, 0], [0.42, 0.045], [0.395, 0.055], [0.375, 0.12], [0.29, 0.2], [0.17, 0.236], [0, 0.236]], 12, 'copper', 0, 0, 0.4, { staves: true, tones: ['soot', 'steel', 'steel'] });
    q.turn([[0, 0], [0.165, 0], [0.165, 0.034], [0, 0.034]], 10, 'chestnut', 0, 0.236, 0.4);
    q.board(0.13, 0.03, 0.1, 'petrol', 0, 0.02, 0.0, { edge: 0.008 });
  });
  for (const [i, [x, z, r]] of ([[0, 0, 0.17], [-0.18, 0.07, 0.14], [0.17, 0.09, 0.15], [0.08, -0.18, 0.13], [-0.12, -0.15, 0.13], [0.0, 0.2, 0.13]] as const).entries())
    part(g, 'foam', [x, 0.68, z], (q) => lump(q, r, r * (i ? 1.15 : 1.45), i % 2 ? 'cream' : 'foam', 0, 0, 0, 9), { hidden: true, order: i });
  part(g, 'drop', BREW_TAP, (q) => lump(q, 0.028, 0.07, 'ale', 0, -0.035, 0, 5), { hidden: true });
}

// ---------- the chopping table ----------

function choppingTable(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const k = w / 2;
  // Two thick boards with a wedge let in between them; splayed legs in iron shoes.
  for (const [z, tone] of [[-d * 0.23, 'honey'], [d * 0.23, 'pale']] as const) c.board(w * 0.98, 0.17, d * 0.455, tone, 0, 0.79, z, { grain: 'x', streaks: 3, edge: 0.03, cuts: 2 });
  c.board(0.3, 0.05, 0.12, 'chestnut', 0.02, 0.913, 0, { edge: 0.01, trim: true });
  c.board(w * 0.86, 0.1, d * 0.66, 'chestnut', 0, 0.7, 0, { edge: 0.016 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    c.board(0.17, 0.74, 0.16, 'oak', s * (k - 0.13), 0, t * d * 0.32, { lean: [-s * 0.09, -t * 0.03], cuts: 2 });
    c.board(0.21, 0.13, 0.19, 'petrol', s * (k - 0.215), 0.62, t * d * 0.3, { edge: 0.016 });
    c.stud([s * (k - 0.215), 0.685, t * (d * 0.3 + 0.097)], [0, 0, t], 0.034, 'steel');
  }
  for (const s of [-1, 1]) c.board(0.09, 0.09, d * 0.62, 'chestnut', s * (k - 0.17), 0.2, 0, { edge: 0.012 });
  for (const z of [-0.2, 0, 0.2]) c.board(w - 0.3, 0.05, 0.18, z ? 'oak' : 'honey', 0, 0.27, z * d, { edge: 0.012, trim: true });
  // Under it a basket of roots and a crock.
  c.turn([[0, 0], [0.2, 0], [0.265, 0.2], [0.28, 0.2], [0.28, 0.25], [0.22, 0.25], [0.2, 0.17], [0, 0.17]], 11, 'pale', -w * 0.2, 0.32, 0, { staves: true, tones: [undefined, undefined, 'oak', 'oak', 'oak'] });
  for (const [dx, dz, tone] of [[-0.1, 0.07, 'carrot'], [0.1, 0.08, 'oxblood'], [0.0, -0.1, 'leaf'], [0.0, 0.03, 'cream']] as const) lump(c, 0.1, 0.17, tone, -w * 0.2 + dx, 0.48, dz);
  c.turn([[0, 0], [0.13, 0], [0.16, 0.1], [0.12, 0.23], [0.14, 0.25], [0.14, 0.28], [0, 0.28]], 10, 'stone', w * 0.2, 0.32, 0, { tones: [undefined, undefined, undefined, 'cream', 'cream', 'chestnut'] });
  // The bowl stays; the board is let into the top.
  c.board(0.62, 0.045, 0.46, 'oak', -0.32, 0.955, 0.03, { edge: 0.014, grain: 'x', streaks: 2 });
  c.turn([[0, 0], [0.11, 0], [0.2, 0.13], [0.175, 0.13], [0.1, 0.03], [0, 0.03]], 11, 'cream', 0.52, 0.96, 0.02);
  c.finish(g);
  // At rest a whole cabbage and the cleaver beside it; at work half of it, a heap of cuttings and a full bowl.
  part(g, 'whole', [-0.42, 0.998, -0.02], (q) => {
    lump(q, 0.16, 0.27, 'leaf', 0, 0, 0, 9);
    for (const a of [0.4, 2.4, 4.4]) q.board(0.17, 0.13, 0.035, 'leafPale', Math.cos(a) * 0.125, 0.015, Math.sin(a) * 0.125, { rot: [0, Math.PI / 2 - a, 0], edge: 0.012, taper: [0.6, 1], trim: true });
  });
  part(g, 'cut', [-0.42, 0.998, -0.02], (q) => {
    // Half a head on its side: pale flesh to the front.
    q.at([0, 0.14, -0.05], [Math.PI / 2, 0, 0], 1, () => q.turn([[0, -0.13], [0.09, -0.11], [0.15, -0.03], [0.155, 0.02], [0.135, 0.03], [0, 0.03]], 10, 'leaf', 0, 0, 0, { tones: [undefined, undefined, undefined, undefined, 'leafPale'] }));
    q.board(0.05, 0.12, 0.012, 'cream', 0, 0.03, -0.016, { edge: 0, trim: true });
    for (const [x, z, t] of [[0.0, 0.16, 0], [0.13, 0.13, 1], [0.24, 0.17, 0], [0.31, 0.06, 1], [0.12, 0.22, 1]] as const) q.board(0.085, 0.03, 0.05, t ? 'leafPale' : 'leaf', x, 0, z, { edge: 0.008, rot: [0, x * 9, 0] });
    lump(q, 0.15, 0.13, 'leaf', 0.94, 0.055, 0.04, 9);
    for (const [x, z] of [[0.87, 0.07], [1.0, 0.09], [0.95, -0.05]] as const) q.board(0.08, 0.03, 0.05, 'leafPale', x, 0.15, z, { edge: 0.008, rot: [0.2, x * 7, 0] });
  }, { hidden: true });
  part(g, 'knife', [-0.12, 1.0, 0.08], (q) => {
    // Handle to the right; the blade stands on its edge at height 0.
    q.board(0.27, 0.17, 0.022, 'steel', -0.13, 0, 0, { edge: 0.008 });
    q.board(0.03, 0.06, 0.034, 'brass', 0.01, 0.08, 0, { edge: 0.006 });
    q.board(0.21, 0.055, 0.045, 'chestnut', 0.12, 0.083, 0, { edge: 0.014 });
  }, { rot: [-Math.PI / 2, 0, 0.35] });
}

// ---------- the water pump ----------

function pump(g: THREE.Group): void {
  const c = new Craft();
  // A trough of big stones on a step.
  c.board(0.94, 0.12, 0.86, 'stone', 0, 0, 0, { edge: 0.026 });
  c.board(0.78, 0.6, 0.68, 'stone', 0, 0.1, 0, { edge: 0 });
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) {
    const a = r % 2 ? 0.5 : 0.32;
    const y = 0.13 + r * 0.19;
    c.board(a - 0.025, 0.17, 0.05, r % 2 ? 'stone' : 'stonePale', -0.42 + a / 2, y, s * 0.355, { edge: 0.01, trim: true });
    c.board(0.84 - a - 0.025, 0.17, 0.05, r % 2 ? 'stonePale' : 'stone', a / 2, y, s * 0.355, { edge: 0.01, trim: true });
    c.board(0.05, 0.17, 0.66, r % 2 ? 'stone' : 'stonePale', s * 0.4, y, 0, { edge: 0.01, trim: true });
  }
  for (const s of [-1, 1]) {
    c.board(0.92, 0.2, 0.13, 'stonePale', 0, 0.69, s * 0.355, { edge: 0.026, cuts: 2 });
    c.board(0.13, 0.2, 0.62, 'stonePale', s * 0.395, 0.69, 0, { edge: 0.02 });
  }
  c.board(0.7, 0.03, 0.62, 'water', 0, PUMP_POOL - 0.03, 0, { edge: 0, trim: true });
  // The pump: a stone post in an iron collar, a round head, a bent brass spout.
  c.board(0.25, 0.44, 0.22, 'stone', 0.2, 0.83, -0.32, { edge: 0.022, taper: [0.86, 0.9] });
  c.board(0.27, 0.07, 0.24, 'ironDark', 0.2, 1.24, -0.32, { edge: 0.016 });
  c.turn([[0, 0], [0.1, 0], [0.11, 0.05], [0.11, 0.15], [0.07, 0.21], [0, 0.23]], 9, 'iron', 0.2, 1.3, -0.32);
  c.tube([[0.2, 1.19, -0.24], [0.2, 1.21, -0.12], [0.2, 1.19, -0.055], [0.2, 1.1, -0.03]], 0.045, 'brass', 7);
  c.turn([[0, 0], [0.066, 0], [0.066, 0.04], [0, 0.04]], 7, 'brassDark', 0.2, 1.19, -0.23, { rot: [Math.PI / 2, 0, 0], trim: true });
  // A bucket waits on the rim; a scrubbing brush.
  c.turn([[0, 0], [0.1, 0], [0.13, 0.19], [0.11, 0.19], [0.095, 0.05], [0, 0.05]], 9, 'honey', -0.27, 0.83, -0.17, { staves: true, tones: [undefined, undefined, undefined, 'walnut', 'walnut'] });
  c.band(0.11, 0.06, 0.1, 0.012, 9, 'ironDark', -0.27, 0.83, -0.17, 0.116);
  c.board(0.17, 0.045, 0.08, 'pale', -0.2, 0.888, 0.355, { edge: 0.014, rot: [0, 0.2, 0] });
  c.finish(g);
  // The lever turns on a pin through the head.
  part(g, 'lever', [0.2, 1.42, -0.32], (q) => {
    q.turn([[0, 0], [0.045, 0], [0.045, 0.33], [0, 0.33]], 7, 'brass', 0, 0, -0.16, { rot: [Math.PI / 2, 0, 0] });
    q.beam([0.03, 0, 0.13], [-0.26, 0.11, 0.13], 0.06, 0.04, 'ironDark', { edge: 0.01 });
    q.beam([-0.24, 0.115, 0.13], [-0.52, 0.0, 0.13], 0.052, 0.04, 'ironDark', { edge: 0.01 });
    q.turn([[0, 0], [0.04, 0.01], [0.045, 0.1], [0, 0.12]], 7, 'chestnut', -0.5, 0.01, 0.13, { rot: [0, 0, 1.97] });
  });
  part(g, 'water', [PUMP_SPOUT[0], PUMP_POOL, PUMP_SPOUT[2]], (q) => {
    const h = PUMP_SPOUT[1] - PUMP_POOL;
    q.turn([[0, 0], [0.045, 0], [0.032, h * 0.5], [0.04, h + 0.02], [0, h + 0.02]], 7, 'water');
    q.turn([[0.05, 0.004], [0.13, 0.004], [0.1, 0.035], [0.05, 0.004]], 9, 'foam');
  }, { hidden: true });
  part(g, 'drop', PUMP_SPOUT, (q) => lump(q, 0.026, 0.065, 'water', 0, -0.04, 0, 5), { hidden: true });
}

// ---------- the bread oven ----------

function breadOven(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  const [x, z, y0] = [-0.42, -0.05, 0.5];
  // The stone bench with a log store under its right half.
  c.board(w * 0.97, 0.1, 0.92, 'stone', 0, 0, 0, { edge: 0.024 });
  c.board(1.08, 0.36, 0.82, 'stone', -k + 0.575, 0.08, 0, { edge: 0 });
  c.board(0.8, 0.36, 0.05, 'stone', k - 0.5, 0.08, -0.37, { edge: 0 });
  c.board(0.14, 0.36, 0.82, 'stonePale', k - 0.11, 0.08, 0, { edge: 0.016 });
  for (let r = 0; r < 2; r++) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const cut = r ? 0.42 : 0.64;
    const [a, b] = i ? [cut, 1.1] : [0, cut];
    c.board(b - a - 0.026, 0.16, 0.05, (i + r) % 2 ? 'stone' : 'stonePale', -k + 0.03 + (a + b) / 2, 0.1 + r * 0.175, s * 0.42, { edge: 0, trim: true });
  }
  for (const [i, [dx, dy]] of ([[-0.2, 0], [0, 0], [0.2, 0], [-0.1, 0.155], [0.1, 0.155]] as const).entries())
    c.turn([[0, 0], [0.085, 0], [0.085, 0.66], [0, 0.66]], 6, i % 2 ? 'oak' : 'chestnut', 0.52 + dx, 0.18 + dy, -0.3, { rot: [Math.PI / 2, 0, 0], tones: ['pale', undefined, 'pale'], trim: true });
  c.board(w * 0.985, 0.09, 0.95, 'stonePale', 0, 0.42, 0, { edge: 0.024, cuts: 3 });
  // The round dome in three courses, a stone pot on its crown.
  const rings: [number, number, number, number][] = [[0.44, 0.0, 0.425, 0.21], [0.415, 0.2, 0.345, 0.4], [0.335, 0.39, 0.16, 0.56]];
  for (const [i, [r0, h0, r1, h1]] of rings.entries()) c.turn([[0, h0], [r0, h0], [r1 + (r0 - r1) * 0.42, h0 + (h1 - h0) * 0.6], [r1, h1], [0, h1]], 12, i % 2 ? 'brickPale' : 'brick', x, y0, z, { staves: true });
  c.board(0.27, 0.33, 0.27, 'stone', x, y0 + 0.52, z, { edge: 0.022, taper: [0.88, 0.88] });
  c.board(0.35, 0.09, 0.35, 'stonePale', x, y0 + 0.83, z, { edge: 0.02 });
  c.board(0.16, 0.012, 0.16, 'soot', x, y0 + 0.918, z, { edge: 0, trim: true });
  // The mouth: a stone arch before the dome.
  c.arch(0.24, 0.345, 0.2, 'stonePale', x, 0.63, 0.465, 8);
  c.turn([[0, 0], [0.35, 0], [0.35, 0.012], [0, 0.012]], 12, 'stone', x, 0.63, 0.262, { rot: [Math.PI / 2, 0, 0], trim: true });
  for (const s of [-1, 1]) c.board(0.105, 0.14, 0.2, 'stonePale', x + s * 0.2925, 0.5, 0.365, { edge: 0.01, trim: true });
  c.board(0.5, 0.14, 0.02, 'soot', x, 0.5, 0.386, { edge: 0, trim: true });
  c.at([x, 0.63, 0.386], [Math.PI / 2, 0, 0], 1, () => c.turn([[0, 0], [0.25, 0], [0.25, 0.01], [0, 0.01]], 14, 'soot', 0, 0, 0, { trim: true }));
  lump(c, 0.095, 0.1, 'bread', x + 0.1, 0.505, 0.425, 8);
  // The bench: two loaves on the peel, a flour crock.
  c.board(0.42, 0.035, 0.34, 'pale', 0.44, 0.51, 0.08, { edge: 0, grain: 'x' });
  c.beam([0.64, 0.528, 0.08], [0.93, 0.545, 0.02], 0.06, 0.04, 'pale', { edge: 0 });
  for (const [dx, dz] of [[-0.09, 0.05], [0.1, -0.05]] as const) {
    lump(c, 0.105, 0.13, 'bread', 0.44 + dx, 0.54, 0.08 + dz, 9);
    c.board(0.14, 0.012, 0.022, 'cream', 0.44 + dx, 0.655, 0.08 + dz, { edge: 0, trim: true, rot: [0, 0.6, 0] });
  }
  c.turn([[0, 0], [0.1, 0], [0.13, 0.1], [0.1, 0.22], [0.115, 0.26], [0, 0.26]], 9, 'cream', 0.8, 0.505, -0.27, { tones: [undefined, undefined, undefined, undefined, 'chestnut'] });
  c.finish(g);
  rb(g, 0.26, 0.035, 0.03, glow('orange', 1.1), x - 0.07, 0.505, 0.42, 0);
  fire(g, x - 0.09, 0.515, 0.425, 0.1, 0);
  // The iron door hangs on the left jamb.
  part(g, 'door', [x - 0.25, 0.505, 0.475], (q) => {
    q.at([0.25, 0.125, 0.012], [Math.PI / 2, 0, 0], 1, () => q.turn([[0, -0.012], [0.236, -0.012], [0.236, 0.012], [0, 0.012]], 14, 'iron'));
    q.board(0.472, 0.125, 0.024, 'iron', 0.25, 0, 0.012, { edge: 0, trim: true });
    for (const y of [0.05, 0.2]) { q.board(0.32, 0.05, 0.022, 'ironDark', 0.15, y, 0.03, { edge: 0.008 }); q.stud([0.06, y + 0.025, 0.04], [0, 0, 1], 0.02, 'ironPale'); }
    q.tube([[0.38, 0.09, 0.02], [0.38, 0.09, 0.075], [0.38, 0.2, 0.075], [0.38, 0.2, 0.02]], 0.02, 'brass', 5);
  });
}

// ---------- the anvil ----------

function anvil(g: THREE.Group): void {
  const c = new Craft(0.14, 0.45);
  c.turn([[0, 0], [0.41, 0], [0.37, 0.12], [0.35, 0.42], [0.325, 0.45], [0, 0.45]], 12, 'chestnut', 0, 0, 0, { staves: true, tones: [undefined, undefined, undefined, 'pale', 'pale'] });
  c.band(0.352, 0.29, 0.37, 0.022, 12, 'ironDark', 0, 0, 0, 0.347);
  for (const s of [-1, 1]) for (const t of [-1, 1]) c.stud([s * 0.19, 0.51, t * 0.13], [0, 1, 0], 0.03, 'ironPale');
  // One heavy casting: foot, waist, face with a heel on the left and a horn on the right.
  c.board(0.52, 0.1, 0.38, 'iron', 0, 0.43, 0, { edge: 0.026 });
  c.board(0.36, 0.17, 0.26, 'iron', 0, 0.51, 0, { edge: 0.02, taper: [0.78, 0.8] });
  c.board(0.44, 0.1, 0.27, 'iron', -0.02, 0.655, 0, { edge: 0.014, taper: [1.2, 1.1] });
  c.board(0.6, 0.16, 0.3, 'ironPale', -0.09, 0.74, 0, { edge: 0.022, cuts: 2 });
  c.turn([[0, 0], [0.125, 0], [0.115, 0.08], [0.065, 0.2], [0.02, 0.27], [0, 0.275]], 9, 'iron', 0.2, 0.795, 0, { rot: [0, 0, -Math.PI / 2] });
  c.board(0.055, 0.014, 0.055, 'soot', -0.32, 0.894, 0, { edge: 0, trim: true });
  // The tongs lean on the stump.
  c.at([0.02, 0.0, 0.37], [-0.12, 0, 0.12], 1, () => {
    for (const s of [-1, 1]) c.tube([[s * 0.07, 0.01, 0.03], [s * 0.05, 0.24, 0.03], [-s * 0.05, 0.36, 0.03], [-s * 0.012, 0.46, 0.03]], 0.02, 'ironDark', 5);
    c.stud([0, 0.3, 0.05], [0, 0, 1], 0.03, 'brass');
  });
  c.finish(g);
  part(g, 'hammer', [0.22, 0.9, 0.09], (q) => {
    // The grip is the turning point; the head lies on the face to the left.
    q.beam([0.07, 0.035, 0], [-0.25, 0.06, 0], 0.05, 0.045, 'honey', { edge: 0.012 });
    q.board(0.13, 0.15, 0.12, 'ironDark', -0.24, 0.0, 0, { edge: 0.018 });
    q.board(0.136, 0.03, 0.126, 'ironPale', -0.24, -0.002, 0, { edge: 0.008 });
  }, { rot: [0, 0.35, 0] });
  part(g, 'bar', [-0.2, 0.9, 0.0], (q) => {
    q.board(0.34, 0.045, 0.07, 'hot', 0.16, 0, 0, { edge: 0.01 });
    q.board(0.3, 0.04, 0.06, 'ironDark', -0.15, 0.002, 0, { edge: 0.01 });
  }, { hidden: true });
}

/** THE TAP (owner 24 Dec, sheets v2-tap-*; drawn close by in tavern/pourDraw.ts): where its parts stand, for tap 0 (left) and 1 (right).
 * tavern/barLooks3d.ts fills the glasses in the pillars, tavern/tavernLife3d.ts puts the mug under the spout, room/stationWork3d.ts pulls the lever. */
export const TAP = {
  pillar: { x: [-0.15, 0.15], z: -0.08 },
  /** The level column in the pillar: from `y`, `h` high. */
  glass: { r: 0.05, y: 0.19, h: 0.34 },
  lever: { x: [-0.26, 0.26], y: 0.63, z: -0.08, rest: -0.08, pulled: -0.62 },
  mug: { x: [-0.31, 0.31], y: 0.07, z: 0.03 },
  spout: 0.42,
} as const;

/** One upright lever: a brass neck and a big rounded grip, red on the left tap and green on the right. */
export function tapLever(g: THREE.Group, order: 0 | 1): void {
  part(g, 'lever', [TAP.lever.x[order], TAP.lever.y, TAP.lever.z], (q) => {
    q.turn([[0.03, 0], [0.034, 0.09]], 8, 'brass');
    q.turn([[0, 0], [0.038, 0], [0.062, 0.19], [0.056, 0.24], [0.034, 0.266], [0, 0.275]], 9, order === 0 ? 'oxblood' : 'forest', 0, 0.085, 0);
    // The mark of its cask in the wall behind the bar (room/shell/backBar.ts): a round one on the red tap, a diamond on the green; on both sides.
    for (const s of [-1, 1]) {
      if (order === 0) q.turn([[0.036, 0], [0.036, 0.016], [0, 0.016]], 8, 'cream', 0, 0.255, s * 0.05, { rot: [(s * Math.PI) / 2, 0, 0], trim: true });
      else q.at([0, 0.255, s * 0.058], [0, 0, Math.PI / 4], 1, () => q.board(0.056, 0.056, 0.018, 'cream', 0, -0.028, 0, { edge: 0, trim: true }));
    }
  }, { rot: [TAP.lever.rest, 0, 0], order });
}

export const STATION_MODELS: Record<string, Build> = {
  stove: (g, w) => stove(g, w),
  brewing_barrel: (g) => vat(g),
  prep_table: choppingTable,
  sink: (g) => pump(g),
  brick_oven: (g, w) => breadOven(g, w),
  anvil: (g) => anvil(g),
};
