// THE WORKSTATIONS (24 Dec, after the owner's 'stations' sheet: parts and ideas, not a copy): the cooking range, the brewing vat, the chopping table,
// the water pump, the bread oven and the anvil, built with models/craft.ts. Every station has a REST and a WORK state you can read on a phone: its
// moving parts are live groups (userData.live + `work`), at rest where a still picture of the piece wants them; room/stationWork3d.ts moves
// them. Parts that only show at work start hidden. Look only: ids, footprints, tops and what the rules know are the old ones.
import * as THREE from 'three';
import { type Build, fire, glow } from './common.ts';
import { rb } from './chunky.ts';
import { Craft, type Tone } from './craft.ts';

export type StationPart =
  | 'pot' | 'lid' | 'chunk' | 'bubble' | 'spoon' | 'foam' | 'drop' | 'knife' | 'whole' | 'cut' | 'lever' | 'water' | 'door' | 'hammer' | 'bar' | 'needle' | 'level' | 'flame' | 'stone' | 'meal';
type P3 = readonly [number, number, number];

/** The range: where the stew stands (steam and bubbles rise here, tavern/stir3d.ts stirs here). */
export const POT: P3 = [0, 1.25, 0.03];
/** The middle of the range's dial, and how its needle stands (turned about z; ready = on the green mark). */
export const DIAL: P3 = [0, 0.645, 0.41];
export const DIAL_AT = { cold: 2.3, cooking: 0.3, ready: -1.8 } as const;
/** A ready dish stands on the plate left of the pot. */
export const STOVE_DISH: P3 = [-0.66, 0.944, 0.14];
/** The brewing vat: a ready drink stands on its flat lid; the foam heap stands in the open tub. */
export const BREW_HEAD = 1.575;
export const BREW_LID: P3 = [0.235, BREW_HEAD, -0.145];
export const BREW_FOAM: P3 = [0.21, 1.6, -0.21];
/** Where the vat's tap lets go of a drop, over the tub, and how far it falls. */
export const BREW_TAP: P3 = [0.36, 0.52, 0.203];
export const BREW_FALL = 0.36;
/** The height of the level in the two sight glasses when full. */
const GLASS = { vat: 0.42, kettle: 0.2 } as const;
const KETTLE_GLASS = [-0.2, 0.495] as const;
/** The pump's spout and the water it falls in. */
export const PUMP_SPOUT: P3 = [0.2, 1.1, -0.03];
export const PUMP_POOL = 0.86;
/** The spot on the anvil's face the hammer hits. */
export const ANVIL_FACE: P3 = [-0.02, 0.9, 0.02];

/** A moving part standing at p. `order` = its place in a row of the same parts. */
function part(g: THREE.Object3D, work: StationPart, p: P3, make: (c: Craft) => void, o: { hidden?: boolean; rot?: P3; order?: number; tall?: number } = {}): void {
  const l = new THREE.Group();
  l.position.set(...p);
  if (o.rot) l.rotation.set(...o.rot);
  l.userData = { live: true, work, order: o.order ?? 0 };
  if (o.tall) l.scale.y = o.tall; // a level in a glass
  l.visible = !o.hidden;
  const c = new Craft(0, work === 'pot' || work === 'lid' || work === 'door' || work === 'cut' ? 1 : 0);
  make(c);
  c.finish(l);
  g.add(l);
}

/** A round lump, foot at 0. */
const lump = (c: Craft, r: number, h: number, tone: Tone, x = 0, y = 0, z = 0, sides = 7): void =>
  void c.turn([[0, 0], [r * 0.8, h * 0.08], [r, h * 0.42], [r * 0.72, h * 0.82], [0, h]], sides, tone, x, y, z, { trim: true });

interface Masonry {
  /** Its middle, and the size of the lowest and the highest course. */
  x: number; z: number; foot: readonly [number, number]; head: readonly [number, number];
  rows: number; rowH: number;
  /** Bricks along the front and along a side. */
  n: readonly [number, number];
  /** The fire mouth in the front: half width, thickness of its ring, where the round part begins, how deep it goes in. */
  mouth: { r: number; ring: number; y: number; deep: number };
  /** Lit, middle and dark brick. */
  tones?: readonly [Tone, Tone, Tone];
}
/** A block of brick courses that steps in a little towards the top, the same work on all four sides, with a real hollow for the fire. Returns where the front of a course stands. */
function masonry(c: Craft, o: Masonry): (row: number) => number {
  const { x, z, rows, rowH, mouth: m } = o;
  const gap = 0.018;
  const at = (r: number, i: 0 | 1): number => o.foot[i] + ((o.head[i] - o.foot[i]) * r) / (rows - 1);
  const h = rows * rowH;
  const [w1, d1] = o.head;
  const front = z + d1 / 2;
  const out = m.r + m.ring;
  // The dark joints: one block behind the hollow, three thin walls round the mouth.
  c.board(w1 - 0.03, h, d1 - m.deep - 0.015, 'joint', x, 0, z - m.deep / 2, { edge: 0 });
  const side = w1 / 2 - 0.019 - m.r - 0.012;
  for (const s of [-1, 1]) c.board(side, h, m.deep, 'joint', x + s * (m.r + 0.012 + side / 2), 0, front - 0.015 - m.deep / 2, { edge: 0 });
  c.board(m.r * 2 + 0.03, h - m.y - m.r - 0.016, m.deep - 0.004, 'joint', x, m.y + m.r + 0.012, front - 0.017 - m.deep / 2, { edge: 0 });
  c.board(m.r * 2, m.y + m.r, 0.012, 'soot', x, 0, front - m.deep - 0.004, { edge: 0, trim: true });
  const tone = (k: number): Tone => o.tones?.[k % 5 === 0 ? 0 : k % 4 === 2 ? 2 : 1] ?? (k % 5 === 0 ? 'brickRedLit' : k % 4 === 2 ? 'brickDeep' : 'brickRed');
  for (let r = 0; r < rows; r++) {
    const [w, d] = [at(r, 0), at(r, 1)];
    const y = r * rowH + gap / 2;
    const odd = r % 2;
    const row = (len: number, n: number, put: (a: number, b: number, i: number) => void): void => {
      const cell = len / n;
      for (let i = 0; i < n + odd; i++) put(Math.max(0, cell * (i - odd / 2)), Math.min(len, cell * (i + 1 - odd / 2)), i);
    };
    const brick = (a: number, b: number, zz: number, i: number): void => { if (b - a > 0.05) c.board(b - a - gap, rowH - gap, 0.08, tone(i * 3 + r * 2), x + (a + b) / 2, y, zz, { edge: 0, trim: true }); };
    row(w, o.n[0], (a, b, i) => {
      brick(a - w / 2, b - w / 2, z - d / 2 + 0.04, i);
      const zz = z + d / 2 - 0.04;
      if (y + 0.02 >= m.y + m.r) return brick(a - w / 2, b - w / 2, zz, i + 1);
      brick(a - w / 2, Math.min(b - w / 2, -out + 0.02), zz, i + 1);
      brick(Math.max(a - w / 2, out - 0.02), b - w / 2, zz, i + 1);
    });
    for (const s of [-1, 1]) row(d - 0.16, o.n[1], (a, b, i) => {
      if (b - a > 0.05) c.board(0.08, rowH - gap, b - a - gap, tone(i * 3 + r + s + 2), x + s * (w / 2 - 0.04), y, z - d / 2 + 0.08 + (a + b) / 2, { edge: 0, trim: true });
    });
  }
  // The ring of the mouth stands a little proud.
  const zf = z + o.foot[1] / 2 + 0.012;
  c.arch(m.r, out, m.deep, 'brickRedLit', x, m.y, zf, 6);
  for (const s of [-1, 1]) c.board(m.ring, m.y, m.deep, 'brickRedLit', x + s * (m.r + m.ring / 2), 0, zf - m.deep / 2, { edge: 0, trim: true });
  return (r) => z + at(r, 1) / 2;
}

// ---------- the cooking range ----------

/** The range (sheet v3-kok): brick courses that step in, a thick plate of light iron, a black pot in the middle and the dial in the front. No pipe
 * (manager 24 Dec: not on the sheet), so with its pot it is 1.69 cells high and no tall piece for the wall-hook rule (shared placing.ts). */
function stove(g: THREE.Group, w: number): void {
  const c = new Craft();
  const face = masonry(c, { x: 0, z: 0, foot: [w * 0.94, 0.9], head: [w * 0.85, 0.82], rows: 4, rowH: 0.2, n: [4, 2], mouth: { r: 0.25, ring: 0.09, y: 0.15, deep: 0.17 } });
  c.board(w * 0.985, 0.14, 0.97, 'castTop', 0, 0.8, 0, { edge: 0.045 });
  for (const s of [-1, 1]) c.stud([s * w * 0.42, 0.865, 0.485], [0, 0, 1], 0.026, 'castLit');
  // The dial is let into the bricks over the mouth: a brass ring, a white face, a green mark.
  const [dy, dz] = [DIAL[1], face(3) - 0.02];
  c.turn([[0, 0], [0.142, 0], [0.142, 0.05], [0.118, 0.056], [0.114, 0.04], [0, 0.04]], 12, 'brass', 0, dy, dz, { rot: [Math.PI / 2, 0, 0], trim: true, tones: [undefined, undefined, undefined, undefined, 'cream'] });
  for (const a of [1.6, 2.0]) c.board(0.036, 0.034, 0.006, 'go', Math.sin(a) * 0.09, dy + Math.cos(a) * 0.09 - 0.017, dz + 0.041, { edge: 0, trim: true, rot: [0, 0, -a] });
  const [px, py, pz] = POT;
  c.finish(g);
  // Banked coals: they stay when the fire sleeps.
  for (const [dx, s] of [[-0.12, 0.09], [0.02, 0.11], [0.14, 0.08]] as const) rb(g, s, 0.045, 0.07, glow('orange', 1.1), dx, 0.0, 0.38, 0);
  fire(g, 0, 0.03, 0.36, 0.17, 2.5, 3.2);
  part(g, 'needle', [0, dy, dz + 0.046], (q) => {
    q.board(0.022, 0.108, 0.01, 'oxblood', 0, -0.02, 0, { edge: 0 });
    q.turn([[0, 0], [0.02, 0], [0, 0.014]], 6, 'castLit', 0, 0, 0, { rot: [Math.PI / 2, 0, 0] });
  }, { rot: [0, 0, DIAL_AT.cold] });
  // The pot: fat belly, thick rim, two ears; the stew stands in it. A part of its own: while you stir close by, the wide pan stands there (tavern/panScene3d.ts).
  part(g, 'pot', [px, 0.938, pz], (q) => {
    q.turn([[0, 0], [0.2, 0], [0.29, 0.08], [0.31, 0.19], [0.285, 0.3], [0.32, 0.317], [0.32, 0.362], [0.262, 0.362], [0.255, 0.312], [0, 0.312]], 10, 'cast', 0, 0, 0,
      { tones: ['cast', 'cast', 'cast', 'cast', 'castLit', 'castLit', 'castLit', 'soot', 'stew'] });
    for (const s of [-1, 1]) q.tube([[s * 0.29, 0.272, -0.09], [s * 0.4, 0.287, -0.075], [s * 0.4, 0.287, 0.075], [s * 0.29, 0.272, 0.09]], 0.03, 'castLit', 5);
  });
  // The lid: on the pot at rest, leaning on it while it cooks. Roots and bubbles ride the stew.
  part(g, 'lid', [px, 1.3, pz], (q) => {
    q.turn([[0, 0], [0.32, 0], [0.32, 0.035], [0.24, 0.075], [0.08, 0.1], [0, 0.1]], 10, 'cast', 0, 0, 0, { tones: ['cast', 'castLit'] });
    q.tube([[-0.075, 0.09, 0], [-0.075, 0.16, 0], [0.075, 0.16, 0], [0.075, 0.09, 0]], 0.024, 'castLit', 5);
  });
  for (const [i, [dx, dz2, tone2]] of ([[-0.1, 0.09, 'carrot'], [0.11, 0.06, 'leaf'], [0.0, -0.12, 'carrot'], [-0.14, -0.06, 'cream']] as const).entries())
    part(g, 'chunk', [px + dx, py - 0.02, pz + dz2], (q) => q.board(0.105, 0.07, 0.09, tone2, 0, 0, 0, { edge: 0, taper: [0.8, 0.8], rot: [0, i * 0.9, 0] }), { hidden: true, order: i });
  for (const [i, [dx, dz2]] of ([[0.02, 0.03], [0.13, -0.08], [-0.04, 0.16]] as const).entries())
    part(g, 'bubble', [px + dx, py - 0.005, pz + dz2], (q) => lump(q, 0.075, 0.075, 'carrot', 0, 0, 0, 5), { hidden: true, order: i });
  part(g, 'spoon', [px, py - 0.03, pz], (q) => {
    q.board(0.05, 0.46, 0.04, 'honey', 0, 0, 0, { edge: 0 });
    q.board(0.066, 0.05, 0.056, 'chestnut', 0, 0.42, 0, { edge: 0 });
  }, { hidden: true });
}

// ---------- the brewing corner ----------

/** Where the vat and the kettle stand in their one cell: corner to corner with clear air between them, so both are seen from every side. */
const VAT = { x: 0.21, z: -0.21, turn: 0.35, foot: 0.42 } as const;
const KETTLE = { x: -0.285, z: 0.285, foot: 0.52 } as const;

/** The brewing corner (sheet v3-kok, drawn close by in drawn/brewDraw.ts): the oak vat, 1.4 dolls high on its stone foot, and a fat copper kettle on a brick
 * hearth. In one cell the sheet's widths (2.75 dolls side by side) cannot stand, so both are narrower than drawn and stand on a higher foot. */
function vat(g: THREE.Group): void {
  const c = new Craft();
  const n = 14;
  const f = VAT.foot;
  c.at([VAT.x, 0, VAT.z], [0, VAT.turn, 0], 1, () => {
    // The foot: a ring of big stones under a capstone.
    c.turn([[0, 0], [0.285, 0], [0.275, 0.17], [0.262, 0.175], [0.272, 0.185], [0.262, 0.34], [0, 0.34]], 9, 'stone', 0, 0, 0, { staves: true });
    c.turn([[0, 0], [0.3, 0], [0.31, 0.02], [0.3, 0.08], [0, 0.08]], 12, 'stonePale', 0, 0.34, 0);
    c.turn([[0, 0], [0.232, 0], [0.29, 0.2], [0.322, 0.44], [0.322, 0.64], [0.288, 0.9], [0.232, 1.1], [0.196, 1.1], [0.196, 1.0], [0, 1.0]], n, 'vatStave', 0, f, 0,
      { staves: true, tones: [undefined, undefined, undefined, undefined, undefined, undefined, 'vatOakDark', 'walnut', 'ale'] });
    c.band(0.236, f + 0.005, f + 0.095, 0.024, n, 'cast', 0, 0, 0, 0.26);
    c.band(0.305, f + 0.29, f + 0.38, 0.024, n, 'cast', 0, 0, 0, 0.316);
    c.band(0.312, f + 0.74, f + 0.83, 0.024, n, 'cast', 0, 0, 0, 0.299);
    c.band(0.26, f + 1.005, f + 1.095, 0.024, n, 'cast', 0, 0, 0, 0.236);
    // The sight glass in its iron frame, let into the staves.
    c.board(0.135, 0.52, 0.07, 'cast', 0, f + 0.38, 0.306, { edge: 0.014, trim: true });
    c.board(0.078, GLASS.vat, 0.012, 'glass', 0, f + 0.43, 0.338, { edge: 0, trim: true });
    // The tap: a plate on the wood, the body, a bent spout and a cross handle.
    const t = f + 0.19;
    c.turn([[0, 0], [0.065, 0], [0.06, 0.03], [0.035, 0.032], [0.035, 0.12], [0, 0.12]], 8, 'brass', 0, t, 0.265, { rot: [Math.PI / 2, 0, 0], trim: true });
    c.tube([[0, t, 0.37], [0, t, 0.41], [0, t - 0.02, 0.44], [0, t - 0.085, 0.44]], 0.033, 'brass', 7);
    c.board(0.03, 0.075, 0.03, 'brassDark', 0, t + 0.025, 0.364, { edge: 0, trim: true });
    c.board(0.14, 0.034, 0.038, 'brass', 0, t + 0.085, 0.37, { edge: 0.01, trim: true });
    // A little wooden tub for the drip.
    c.turn([[0, 0], [0.085, 0], [0.1, 0.17], [0.08, 0.17], [0.074, 0.12], [0, 0.12]], 9, 'chestnut', 0, 0, 0.42, { tones: [undefined, undefined, 'pale', 'walnut', 'ale'] });
    c.board(0.18, 0.09, 0.05, 'cast', 0, f + 0.985, -0.25, { edge: 0 });
  });
  // The kettle on its hearth: dull dark brick under light copper.
  const [kx, kz, ky] = [KETTLE.x, KETTLE.z, KETTLE.foot];
  masonry(c, { x: kx, z: kz, foot: [0.44, 0.43], head: [0.42, 0.41], rows: 3, rowH: 0.1735, n: [2, 2], mouth: { r: 0.105, ring: 0.045, y: 0.13, deep: 0.12 }, tones: ['brickRed', 'brickDeep', 'brickDeep'] });
  c.turn([[0, 0], [0.12, 0], [0.2, 0.06], [0.23, 0.17], [0.215, 0.28], [0.155, 0.35], [0.178, 0.365], [0.178, 0.395], [0, 0.395]], 14, 'copperLit', kx, ky, kz, { tones: ['copper', 'copper', 'copper', 'copperLit', 'copperShine', 'copperLit', 'copperShine', 'copperShine'] });
  c.turn([[0, 0], [0.17, 0], [0.165, 0.024], [0.075, 0.07], [0, 0.076]], 14, 'copperShine', kx, ky + 0.395, kz, { tones: [undefined, 'copperShine', 'copperShine'] });
  // Ears square to the line between the two; the grip on the lid.
  c.at([kx, ky, kz], [0, Math.PI / 4, 0], 1, () => {
    for (const s of [-1, 1]) c.tube([[0, 0.34, s * 0.165], [0, 0.37, s * 0.24], [0, 0.29, s * 0.275], [0, 0.22, s * 0.21]], 0.024, 'copperShine', 5);
    c.tube([[0, 0.455, -0.065], [0, 0.53, -0.065], [0, 0.53, 0.065], [0, 0.455, 0.065]], 0.021, 'copperShine', 5);
  });
  // Its own little sight glass between two brass caps.
  const [tx, tz] = KETTLE_GLASS;
  for (const y of [0.03, 0.27]) c.board(0.068, 0.035, 0.085, 'brass', tx, ky + y, tz - 0.025, { edge: 0, trim: true });
  c.board(0.048, GLASS.kettle + 0.02, 0.036, 'glass', tx, ky + 0.06, tz - 0.012, { edge: 0, trim: true });
  // Dead coals; the flames are there only while it brews. Nothing here shines of itself (owner 24 Dec: glow only for real fire and lamps).
  for (const [dx, t] of [[-0.045, 'soot'], [0.035, 'dark']] as const) c.board(0.07, 0.035, 0.055, t, kx + dx, 0, 0.43, { edge: 0, trim: true });
  c.finish(g);

  const local = (x: number, y: number, z: number): P3 => [VAT.x + x * Math.cos(VAT.turn) + z * Math.sin(VAT.turn), y, VAT.z - x * Math.sin(VAT.turn) + z * Math.cos(VAT.turn)];
  // The boarded oak lid turns on its hinge at the back; a ready drink stands on it, before the grip.
  part(g, 'lid', local(0, f + 1.1, -0.246), (q) => {
    q.turn([[0, 0], [0.246, 0], [0.246, 0.042], [0.228, 0.055], [0, 0.055]], n, 'vatStave', 0, 0, 0.246, { boards: 5, tones: ['walnut', 'vatOakDark', 'vatOakDark'] });
    q.tube([[-0.085, 0.045, 0.085], [-0.085, 0.14, 0.085], [0.085, 0.14, 0.085], [0.085, 0.045, 0.085]], 0.023, 'vatOakDark', 5);
  }, { rot: [0, VAT.turn, 0] });
  for (const [i, [x, z, r]] of ([[0, 0, 0.12], [-0.105, 0.04, 0.085], [0.1, 0.058, 0.09], [0.05, -0.1, 0.085], [-0.066, -0.092, 0.085], [0.0, 0.112, 0.085]] as const).entries())
    part(g, 'foam', local(x, f + 0.99, z), (q) => lump(q, r, r * (i ? 1.3 : 1.65), i % 2 ? 'cream' : 'foam', 0, 0, 0, 8), { hidden: true, order: i });
  part(g, 'drop', BREW_TAP, (q) => lump(q, 0.028, 0.07, 'ale', 0, -0.035, 0, 5), { hidden: true });
  part(g, 'level', local(0, f + 0.43, 0.348), (q) => q.board(0.082, GLASS.vat, 0.014, 'ale', 0, 0, 0, { edge: 0 }), { rot: [0, VAT.turn, 0], order: 0, tall: 0.65 });
  part(g, 'level', [tx, ky + 0.066, tz - 0.01], (q) => q.board(0.052, GLASS.kettle, 0.042, 'ale', 0, 0, 0, { edge: 0 }), { order: 1, tall: 0.65 });
  for (const [i, dx] of [-0.042, 0.042].entries())
    part(g, 'flame', [kx + dx, 0.03, 0.42], (q) => q.turn([[0, 0], [0.045, 0.04], [0.026, 0.11], [0, 0.17]], 5, i ? 'hot' : 'sun'), { hidden: true, order: i });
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

// ---------- the hand mill ----------

/** The top of the mill's stone, where the grain goes in. */
export const MILL_TOP = 0.86;
/** The hand mill (own model, 24 Dec): an oak tub on the floor, two thick grey stones in it, a wooden grip on the upper one, and a spout over a bowl.
 * The upper stone turns while it grinds; the bowl fills. The same from every side but the spout. */
function handMill(g: THREE.Group): void {
  const c = new Craft();
  const n = 12;
  for (const a of [0.785, 2.356, 3.927, 5.498]) c.board(0.13, 0.14, 0.13, 'chestnut', Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27, { edge: 0.012 });
  c.turn([[0, 0], [0.36, 0], [0.4, 0.36], [0.4, 0.42], [0.34, 0.42], [0.34, 0.36], [0, 0.36]], n, 'oak', 0, 0.12, 0, { staves: true, tones: ['chestnut', undefined, 'honey', 'honey', undefined, 'chestnut'] });
  c.band(0.367, 0.17, 0.24, 0.022, n, 'iron', 0, 0, 0, 0.375);
  c.band(0.393, 0.4, 0.47, 0.022, n, 'iron', 0, 0, 0, 0.4);
  // The lower stone lies in the tub, a wide lip round it.
  c.turn([[0, 0], [0.33, 0], [0.33, 0.13], [0.31, 0.15], [0, 0.15]], n, 'stone', 0, 0.48, 0);
  // The spout, and the bowl it runs into.
  c.board(0.2, 0.05, 0.2, 'honey', 0, 0.44, 0.42, { edge: 0.01, rot: [0.25, 0, 0] });
  for (const s of [-1, 1]) c.board(0.035, 0.1, 0.2, 'chestnut', s * 0.1, 0.45, 0.42, { edge: 0.008, rot: [0.25, 0, 0] });
  c.turn([[0, 0], [0.09, 0], [0.15, 0.11], [0.125, 0.11], [0.08, 0.03], [0, 0.03]], 10, 'cream', 0, 0, 0.44);
  c.finish(g);
  part(g, 'stone', [0, 0.645, 0], (q) => {
    q.turn([[0.09, 0], [0.33, 0], [0.33, 0.14], [0.3, 0.185], [0.09, 0.185], [0.075, 0.15]], n, 'stonePale', 0, 0, 0, { tones: [undefined, undefined, undefined, undefined, 'stone'] });
    q.turn([[0, 0], [0.085, 0.0], [0.05, 0.03], [0, 0.04]], 8, 'grain', 0, 0.14, 0, { trim: true });
    // Two dressed grooves show that it turns; a thick grip stands near the rim.
    for (const a of [0.9, 3.1, 5.0]) q.board(0.035, 0.012, 0.17, 'stone', Math.sin(a) * 0.2, 0.18, Math.cos(a) * 0.2, { edge: 0, trim: true, rot: [0, a, 0] });
    q.turn([[0, 0], [0.05, 0], [0.045, 0.04], [0.036, 0.05], [0.042, 0.2], [0.05, 0.24], [0.03, 0.27], [0, 0.275]], 9, 'russetLit', 0.23, 0.18, 0);
  });
  part(g, 'meal', [0, 0.035, 0.44], (q) => q.turn([[0, 0], [0.09, 0], [0.12, 0.05], [0.06, 0.12], [0, 0.14]], 9, 'flour'), { hidden: true });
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
  }, { rot: [TAP.lever.rest, 0, 0], order });
}

export const STATION_MODELS: Record<string, Build> = {
  stove: (g, w) => stove(g, w),
  brewing_barrel: (g) => vat(g),
  prep_table: choppingTable,
  sink: (g) => pump(g),
  brick_oven: (g, w) => breadOven(g, w),
  grain_mill: (g) => handMill(g),
  anvil: (g) => anvil(g),
};
