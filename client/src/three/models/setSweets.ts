// THE SWEET SET, PART TWO (27 Dec, sheet setmeubels2): the table for two, four lamps and vases, the gumball chair, the spinning rug and the jelly throne, on the
// same bench as the first four (setCraft.ts): dark oak boards, blue-grey iron, sugar, wrapped sweets. Boards are straight, so built in code; what is
// stuffed, braided, glazed or wrapped is one bent skin. Ids, footprints, seats, table top and lamp strengths are the old ones. No marks on any piece.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { fire, glow } from './common.ts';
import { Craft, type Tone } from './craft.ts';
import { planks } from './homeCraft.ts';
import { at, OAKS, out, shoe, sugarCoat, sweet, TAU, trestles, type V3, wrapped } from './setCraft.ts';
import { skin } from './shopCraft.ts';

// ---------- parts ----------

/** A round half ball lying on a surface at p, looking along dir. */
function nub(c: Craft, p: V3, dir: V3, r: number, tone: Tone, sides = 6): void {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()));
  c.at(p, [e.x, e.y, e.z], 1, () => c.turn([[0, -r * 0.3], [r, -r * 0.3], [r * 0.94, r * 0.3], [r * 0.58, r * 0.78], [0, r * 0.94]], sides, tone, 0, 0, 0, { trim: true }));
}
/** A turned ball standing at y. */
const ball = (c: Craft, r: number, tone: Tone, x: number, y: number, z: number, sides = 8): Craft =>
  c.turn([[0, 0], [r * 0.6, r * 0.19], [r * 0.97, r * 0.69], [r * 0.97, r * 1.31], [r * 0.6, r * 1.81], [0, r * 2]], sides, tone, x, y, z);

/** A stuffed pad of half sizes hx, hz: y0 at its rim, y1 on top; `dip` = how far a button pulls the stuffing down at an inner corner (i, j). */
function pad(g: THREE.Object3D, hx: number, hz: number, y0: number, y1: number, tone: Tone, cols = 6, rows = 6, dip: (i: number, j: number) => number = () => 0): void {
  const line = (n: number, half: number): number[] => {
    const e = half - 0.05;
    return [-half, -half, ...Array.from({ length: n - 3 }, (_, i) => -e + (2 * e * i) / (n - 4)), half, half];
  };
  const [xs, zs] = [line(cols + 1, hx), line(rows + 1, hz)];
  const edge = (i: number, j: number): number => Math.min(i, j, cols - i, rows - j);
  skin(g, (u, v) => {
    const [i, j] = [Math.round(u * cols), Math.round(v * rows)];
    const e = edge(i, j);
    return [xs[i]!, e === 0 ? y0 : e === 1 ? y1 - 0.045 : y1 - dip(i, j), -zs[j]!];
  }, cols, rows, () => tone, { shade: (i, j) => (edge(i, j) === 0 ? 0.68 : edge(i, j) === 1 ? 0.94 : dip(i, j) > 0 ? 0.68 : 1.06) });
}

/** One wound band lying in the x-y plane, looking along +z: from r0 to r1 in `turns` rounds, `wide` across and `h` thick, starting at angle a0. */
function wound(g: THREE.Object3D, r0: number, r1: number, turns: number, a0: number, wide: number, h: number, tone: Tone, steps: number, braid = 0): void {
  const across = [-0.5, -0.3, 0.3, 0.5];
  const n = Math.round(turns * steps);
  skin(g, (u, v) => {
    const i = Math.round(u * 3);
    const a = a0 + v * turns * TAU;
    const r = Math.max(0.001, r0 + (r1 - r0) * v + across[i]! * wide * Math.min(1, 0.25 + v * turns * 2, 0.25 + (1 - v) * turns * 8));
    return [Math.cos(a) * r, Math.sin(a) * r, i % 3 ? h : 0];
  }, 3, n, () => tone, { shade: (i, j) => (i % 3 === 0 ? 0.74 : braid ? ((j + i) % 2 ? 1.06 : 1 - braid) : 1) });
}

/** A round wrapped sweet lying along x: three pairs of stripes, or plain. r = the ball. */
function bonbon(g: THREE.Object3D, p: V3, rot: V3, r: number, tones: readonly [Tone, Tone], end = 1.8): void {
  const s = new THREE.Group();
  const n = tones[0] === tones[1] ? 9 : 12;
  wrapped(s, at([0, 0, 0], [0, Math.PI / 2, 0]), [[0, -r * (end - 0.06)], [r * 0.7, -r * end, 0.14], [r * 0.28, -r * 1.0], [r * 0.76, -r * 0.7], [r, -r * 0.24], [r, r * 0.24], [r * 0.76, r * 0.7], [r * 0.28, r * 1.0], [r * 0.7, r * end, 0.14], [0, r * (end - 0.06)]], n, n === 9 ? 0 : 0.5, (u) => tones[Math.floor(u * 6) % 2]!);
  s.position.set(...p);
  s.rotation.set(...rot);
  g.add(s);
}

/** The iron-cornered oak foot under a lamp: half its width, its height. */
function plinth(c: Craft, half: number, h: number): void {
  for (let i = 0; i < 3; i++) c.board(half * 2, h, (half * 2) / 3, OAKS[i]!, 0, 0, (i - 1) * ((half * 2) / 3), { edge: 0.014 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) shoe(c, sx * (half - 0.05), 0, sz * (half - 0.05), 0.13, h + 0.015, out(sx, sz), 0.13, 0.01);
}

// ---------- 1. the table for two (2 x 1) ----------

export function tableForTwoCraft(g: THREE.Group): void {
  const c = new Craft();
  trestles(c, 0.62);
  c.board(1.0, 0.14, 0.13, 'setOak', 0, 0.23, 0, { edge: 0.02, streaks: 2, cuts: 2 });
  c.board(1.62, 0.1, 0.58, 'setOakDark', 0, 0.54, 0, { edge: 0.014 });
  for (const i of [-1, 0, 1]) c.board(1.9, 0.13, 0.296, i ? 'setOakLit' : 'setOak', 0, 0.62, i * 0.298, { edge: 0.018, streaks: 2, cuts: 3 });
  // Two pewter plates where the guests sit.
  for (const s of [-1, 1]) c.turn([[0, 0], [0.09, 0], [0.15, 0.024], [0.146, 0.036], [0.105, 0.02], [0, 0.018]], 12, 'setIronLit', s * 0.552, 0.751, 0, { tones: ['setIron', 'setIron', 'setIronLit', 'setIronLit', 'setIron'] });
  // The candle in its iron dish; the flame keeps its height and light.
  c.turn([[0, 0], [0.105, 0], [0.11, 0.05], [0.09, 0.05], [0.085, 0.02], [0, 0.02]], 10, 'setIron', 0, 0.766, 0);
  c.turn([[0.055, 0], [0.053, 0.165], [0.04, 0.178], [0, 0.17]], 8, 'wax', 0, 0.782, 0);
  // A little jug with two sugar roses behind it.
  c.turn([[0, 0], [0.05, 0], [0.075, 0.05], [0.07, 0.1], [0.042, 0.14], [0.052, 0.18], [0.036, 0.178], [0, 0.15]], 8, 'cream', 0, 0.766, -0.2);
  c.tube([[0.05, 0.93, -0.2], [0.095, 0.915, -0.2], [0.1, 0.87, -0.2], [0.065, 0.83, -0.2]], 0.012, 'cream', 5);
  for (const s of [-1, 1]) {
    c.tube([[0, 0.9, -0.2], [s * 0.05, 1.02, -0.2]], 0.011, 'moss', 4);
    c.turn([[0, 0], [0.045, 0.012], [0.068, 0.05], [0.056, 0.092], [0.046, 0.08], [0.048, 0.1], [0.03, 0.115], [0.018, 0.098], [0, 0.112]], 8, 'oxblood', s * 0.068, 1.0, -0.2, { tones: ['wine', 'wine', 'oxblood', 'oxbloodDark', 'oxblood', 'oxblood', 'oxbloodDark', 'oxblood'] });
  }
  c.finish(g);
  // The cloth lies over the middle and hangs down in front and behind: undyed wool with a red stripe near both hems.
  const xs = [-0.3, -0.275, -0.215, 0.215, 0.275, 0.3];
  const run = [[0.52, 0.468], [0.742, 0.468], [0.764, 0.446], [0.764, 0], [0.764, -0.446], [0.742, -0.468], [0.52, -0.468]] as const;
  skin(g, (u, v) => {
    const [y, z] = run[Math.round(v * 6)]!;
    return [xs[Math.round(u * 5)]!, y, z];
  }, 5, 6, (u) => (['cream', 'wine', 'cream', 'wine', 'cream'] as const)[Math.floor(u * 5)]!, { thick: 0.012 });
  fire(g, 0, 0.96, 0, 0.065, 1.4, 3);
}

// ---------- 2. the gumdrop lamp (1 x 1, also on a table) ----------

const DOME = [[0.24, 0.165], [0.258, 0.25], [0.257, 0.36], [0.236, 0.46], [0.188, 0.55], [0.116, 0.622], [0.04, 0.655]] as const;
const domeR = (y: number): number => {
  const i = Math.max(1, DOME.findIndex((p) => p[1] >= y));
  const [a, b] = [DOME[i - 1]!, DOME[i]!];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
};
export function gumdropLampCraft(g: THREE.Group): void {
  const c = new Craft(0.08);
  c.turn([[0, 0], [0.25, 0], [0.262, 0.07], [0, 0.07]], 12, 'setOak', 0, 0, 0, { staves: true });
  c.turn([[0, 0.055], [0.276, 0.055], [0.276, 0.145], [0.25, 0.17], [0, 0.17]], 12, 'setIron');
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    c.stud([Math.cos(a) * 0.268, 0.1, Math.sin(a) * 0.268], [Math.cos(a), 0, Math.sin(a)], 0.026, 'setIronLit');
    // An iron rib over the glass, and the sugar pearls high up between two ribs.
    const b = (i / 6) * TAU;
    c.tube(DOME.map(([r, y]) => [Math.cos(b) * (r + 0.008), y, Math.sin(b) * (r + 0.008)] as const), 0.021, 'setIron', 4);
    for (const [y, turn, r] of [[0.455, -0.2, 0.027], [0.5, 0.17, 0.031], [0.575, -0.05, 0.028]] as const) {
      const [k, q] = [a + turn, domeR(y)];
      nub(c, [Math.cos(k) * q, y, Math.sin(k) * q], [Math.cos(k), 0.55, Math.sin(k)], r, 'foam', 5);
    }
  }
  c.turn([[0, 0.64], [0.075, 0.64], [0.06, 0.69], [0, 0.69]], 8, 'setIron');
  ball(c, 0.06, 'brass', 0, 0.68, 0);
  // The candle inside.
  c.turn([[0, 0.17], [0.1, 0.17], [0.11, 0.2], [0, 0.192]], 8, 'setIronLit');
  c.turn([[0.062, 0.19], [0.06, 0.35], [0.046, 0.365], [0, 0.355]], 8, 'wax');
  c.finish(g);
  g.add(new THREE.Mesh(new THREE.LatheGeometry(DOME.map(([r, y]) => new THREE.Vector2(r, y)), 18), matLook('crimson', { rough: 0.8, opacity: 0.55, glow: 0.3 })));
  fire(g, 0, 0.355, 0, 0.045, 1.3, 3);
}

// ---------- 3. the lollipop lamp (1 x 1) ----------

export function lollipopLampCraft(g: THREE.Group): void {
  const c = new Craft();
  const [y, r] = [1.808, 0.445];
  plinth(c, 0.29, 0.17);
  // A turned stem with an iron band, into the iron rim of the disc.
  c.turn([[0.2, 0.16], [0.205, 0.2], [0.165, 0.25], [0.15, 0.34], [0.112, 0.5], [0, 0.5]], 10, 'setOakLit', 0, 0, 0);
  c.turn([[0, 0.5], [0.13, 0.5], [0.138, 0.53], [0.138, 0.58], [0.13, 0.61], [0, 0.61]], 10, 'setIron');
  for (let i = 0; i < 5; i++) c.stud([Math.cos((i / 5) * TAU + 0.31) * 0.132, 0.555, Math.sin((i / 5) * TAU + 0.31) * 0.132], [Math.cos((i / 5) * TAU + 0.31), 0, Math.sin((i / 5) * TAU + 0.31)], 0.024, 'setIronLit');
  c.turn([[0.095, 0.6], [0.108, 0.8], [0.108, 1.1], [0.092, 1.42]], 10, 'setOak', 0, 0, 0, { staves: true });
  const flat: V3 = [Math.PI / 2, 0, 0];
  c.turn([[r - 0.065, -0.105], [r, -0.105], [r, 0.105], [r - 0.065, 0.105], [r - 0.065, -0.105]], 24, 'setIron', 0, y, 0, { rot: flat });
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU;
    for (const s of [-1, 1]) c.stud([Math.cos(a) * (r - 0.032), y + Math.sin(a) * (r - 0.032), s * 0.105], [0, 0, s], 0.02, 'setIronLit');
  }
  // The bow, tied round the stem: the same from the front and the back.
  const by = 1.27;
  c.turn([[0, 0], [0.118, 0], [0.13, 0.03], [0.13, 0.07], [0.118, 0.1], [0, 0.1]], 8, 'wine', 0, by - 0.05, 0);
  for (const f of [-1, 1]) {
    nub(c, [0, by, f * 0.13], [0, 0, f], 0.058, 'wine', 7);
    for (const s of [-1, 1]) {
      c.sawn([[0.02, -0.03], [0.2, -0.11], [0.235, 0], [0.2, 0.115], [0.02, 0.03]], 0.07, 'wine', 0, by, f * 0.13, { edge: 0.024, rot: [0, s < 0 ? Math.PI : 0, s * 0.12] });
      c.sawn([[0.0, 0], [0.06, -0.01], [0.15, -0.19], [0.085, -0.175], [0.04, -0.21]], 0.04, 'wine', 0, by - 0.02, f * 0.128, { edge: 0.014, rot: [0, s < 0 ? Math.PI : 0, 0] });
    }
  }
  c.finish(g);
  // The sweet: a lit white disc, on both faces a red band wound two and a quarter rounds.
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.06, r - 0.06, 0.15, 24), matLook('white', { rough: 0.8, glow: 0.3 }));
  disc.position.set(0, y, 0);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  for (const f of [0, 1]) {
    const side = new THREE.Group();
    side.position.set(0, y, f ? -0.074 : 0.074);
    side.rotation.y = f * Math.PI;
    wound(side, 0.012, r - 0.099, 2.25, 0.4, 0.08, 0.018, 'oxblood', 18);
    g.add(side);
  }
  fire(g, 0, 1.72, 0, 0.07, 1.8, 4);
}

// ---------- 4. the sugar vase (1 x 1, also on a table; nothing wider than 0.224 from its middle: tavern/vaseMotion.ts) ----------

const POT = [[0.115, 0.045], [0.165, 0.09], [0.192, 0.17], [0.19, 0.24], [0.158, 0.32], [0.112, 0.375], [0.105, 0.42]] as const;
const potR = (y: number): number => {
  const i = Math.max(1, POT.findIndex((p) => p[1] >= y));
  const [a, b] = [POT[i - 1]!, POT[i]!];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
};
export function sugarVaseCraft(g: THREE.Group): void {
  const c = new Craft(0.05);
  c.turn([[0, 0], [0.135, 0], [0.142, 0.018], [0.142, 0.045], [0.125, 0.06], [0, 0.06]], 12, 'setIron');
  for (let i = 0; i < 6; i++) c.stud([Math.cos((i / 6) * TAU + 0.26) * 0.137, 0.031, Math.sin((i / 6) * TAU + 0.26) * 0.137], [Math.cos((i / 6) * TAU + 0.26), 0, Math.sin((i / 6) * TAU + 0.26)], 0.016, 'setIronLit');
  const heads = [[-0.084, 0.64, 0.02, 'oxblood', 'cream', -0.85], [0.086, 0.625, -0.01, 'moss', 'moss', 0.95], [0.004, 0.81, -0.025, 'cream', 'cream', 0.35]] as const;
  for (const [x, y, z] of heads) c.tube([[x * 0.3, 0.38, z * 0.3], [x * 0.55, 0.5, z * 0.6], [x, y - 0.05, z]], 0.017, 'moss', 5);
  c.finish(g);
  // The green pot: soft ribs all round.
  skin(g, (u, v) => {
    const [r, y] = POT[POT.length - 1 - Math.round(v * (POT.length - 1))]!;
    const k = r * (Math.round(u * 20) % 2 ? 0.965 : 1);
    return [Math.cos(u * TAU) * k, y, Math.sin(u * TAU) * k];
  }, 20, POT.length - 1, () => 'forest', { shade: (i, j) => (i % 2 ? 0.8 : 1) * (j > 4 ? 0.8 : 1) });
  // Sugar runs over its lip.
  const drop = [0.03, 0.1, 0.055, 0.135, 0.04, 0.085, 0.02, 0.115];
  skin(g, (u, v) => {
    const i = Math.round(u * 32) % 32;
    const long = drop[i >> 2]! * [-0.2, 0.75, 1, 0.75][i % 4]!;
    const hem = 0.335 - long;
    const [r, y] = ([[0, 0.418], [0.088, 0.418], [0.118, 0.438], [0.134, 0.415], [potR(hem) + 0.02, hem], [potR(hem - 0.012) - 0.012, hem - 0.012]] as const)[Math.round(v * 5)]!;
    return [Math.cos(u * TAU) * r, y, Math.sin(u * TAU) * r];
  }, 32, 5, () => 'foam', { shade: (_, j) => (j === 5 ? 0.7 : j === 0 ? 0.8 : 1) });
  for (const [x, y, z, a, b, tilt] of heads) {
    bonbon(g, [x, y, z], [0, 0.25, tilt], 0.082, [a, b], 1.55);
  }
}

// ---------- 5. the double lantern (1 x 1) ----------

export function doubleLanternCraft(g: THREE.Group): void {
  const c = new Craft();
  plinth(c, 0.24, 0.16);
  c.board(0.27, 0.07, 0.27, 'setOakLit', 0, 0.155, 0, { edge: 0.016 });
  c.board(0.165, 1.24, 0.165, 'setOakLit', 0, 0.21, 0, { edge: 0.02, streaks: 2, cuts: 2 });
  c.board(0.9, 0.135, 0.15, 'setOak', 0, 1.44, 0, { edge: 0.018, streaks: 2, cuts: 2 });
  shoe(c, 0, 1.41, 0, 0.22, 0.2, [[0, 0, 1], [0, 0, -1]]);
  for (const s of [-1, 1]) {
    c.board(0.13, 0.165, 0.18, 'setIron', s * 0.415, 1.425, 0, { edge: 0.014 });
    for (const f of [-1, 1]) c.stud([s * 0.415, 1.507, f * 0.09], [0, 0, f], 0.026, 'setIronLit');
    c.stud([s * 0.48, 1.507, 0], [s, 0, 0], 0.026, 'setIronLit');
    const x = s * 0.3;
    // Hook, ring, and the iron cage with a hipped lid.
    c.board(0.05, 0.05, 0.05, 'setIron', x, 1.395, 0, { edge: 0 });
    c.tube(Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * TAU) * 0.046, 1.352 + Math.sin((i / 6) * TAU) * 0.046, 0] as const), 0.015, 'setIronLit', 4, true);
    c.board(0.09, 0.05, 0.09, 'setIron', x, 1.27, 0, { edge: 0 });
    c.board(0.29, 0.1, 0.29, 'setIron', x, 1.18, 0, { edge: 0, taper: [0.42, 0.42] });
    c.board(0.31, 0.045, 0.31, 'setIronLit', x, 1.145, 0, { edge: 0 });
    c.board(0.31, 0.05, 0.31, 'setIronLit', x, 0.765, 0, { edge: 0 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) c.board(0.045, 0.34, 0.045, 'setIron', x + a * 0.122, 0.81, b * 0.122, { edge: 0 });
    for (const f of [-1, 1]) {
      const s2 = new THREE.Group();
      sweet(s2, [0, 0, 0], 0.075, ['oxblood', 'cream'], 0.85);
      s2.position.set(x, 0.975, f * 0.14);
      s2.rotation.z = 0.3;
      g.add(s2);
    }
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.335, 0.235), matLook('cream', { rough: 0.8, opacity: 0.8, glow: 0.7 }));
    pane.position.set(x, 0.98, 0);
    g.add(pane);
    fire(g, x, 0.96, 0, 0.04, s < 0 ? 1.4 : 0, 3.2);
  }
  c.finish(g);
}

// ---------- 6. the gumball chair (1 x 1) ----------

export function gumballChairCraft(g: THREE.Group): void {
  const c = new Craft();
  const mid = -0.07; // the back stands well behind the seat spot, clear of the sitter's head
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [sx * 0.27, mid + sz * 0.3];
    c.turn([[0, 0], [0.075, 0], [0.1, 0.05], [0.1, 0.085], [0.066, 0.145], [0.098, 0.2], [0.098, 0.24], [0.06, 0.3], [0, 0.3]], 9, 'setOakLit', x, 0, z);
  }
  c.board(0.6, 0.1, 0.72, 'setOakDark', 0, 0.31, mid, { edge: 0 });
  for (const s of [-1, 1]) {
    c.board(0.66, 0.13, 0.08, 'setOakLit', 0, 0.29, mid + s * 0.355, { edge: 0.014, streaks: 2 });
    c.board(0.08, 0.129, 0.66, 'setOak', s * 0.32, 0.29, mid, { edge: 0.014, streaks: 2 });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) shoe(c, sx * 0.31, 0.285, mid + sz * 0.345, 0.13, 0.145, out(sx, sz), 0.13, 0.012);
  // The back: two posts with turned knobs, between them a boarded round with an iron rim.
  const zb = -0.41;
  for (const s of [-1, 1]) {
    c.board(0.12, 0.83, 0.12, 'setOakLit', s * 0.32, 0.41, zb, { edge: 0.016, streaks: 2, cuts: 2 });
    ball(c, 0.072, 'setOakDark', s * 0.32, 1.225, zb);
  }
  c.board(0.56, 0.08, 0.07, 'setOak', 0, 0.5, zb, { edge: 0.012 });
  const [y, r] = [0.9, 0.335];
  const face: V3 = [Math.PI / 2, 0, 0];
  c.turn([[0, -0.035], [r - 0.03, -0.035], [r - 0.03, 0.035], [0, 0.035]], 20, 'setOak', 0, y, zb, { rot: face, boards: 5, grain: 'x' });
  c.turn([[r - 0.055, -0.056], [r, -0.056], [r, 0.056], [r - 0.055, 0.056], [r - 0.055, -0.056]], 20, 'setIron', 0, y, zb, { rot: face });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    for (const f of [-1, 1]) c.stud([Math.cos(a) * (r - 0.027), y + Math.sin(a) * (r - 0.027), zb + f * 0.056], [0, 0, f], 0.018, 'brass');
  }
  for (const [x, dy, t] of [[0, 0.175, 'cream'], [-0.165, 0.055, 'oxblood'], [0.165, 0.055, 'oxblood'], [-0.105, -0.14, 'moss'], [0.105, -0.14, 'cream']] as const)
    nub(c, [x, y + dy, zb + 0.03], [0, 0, 1], 0.084, t, 10);
  c.finish(g);
  const seat = new THREE.Group();
  seat.position.set(0, 0, -0.015);
  pad(seat, 0.345, 0.32, 0.418, 0.57, 'wine');
  g.add(seat);
}

// ---------- 7. the spinning rug (2 x 2, flat) ----------

export function spinningRugCraft(g: THREE.Group): void {
  const lie = new THREE.Group();
  lie.rotation.x = -Math.PI / 2;
  g.add(lie);
  const c = new Craft(0, 0);
  // The jute under the wool closes the grooves; ten woollen bobbles on the hem.
  c.turn([[0, 0], [0.86, 0], [0.86, 0.016], [0, 0.016]], 30, 'woolDark');
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU;
    c.turn([[0, 0], [0.055, 0.004], [0.086, 0.034], [0.08, 0.062], [0.048, 0.084], [0, 0.09]], 9, i % 2 ? 'cream' : 'oxblood', Math.cos(a) * 0.835, 0, Math.sin(a) * 0.835);
  }
  c.finish(g);
  const up = new THREE.Group();
  up.position.z = 0.012;
  lie.add(up);
  // Two braids wound together, red and cream, and a dark one round them.
  const [turns, end] = [3, 0.735];
  const pitch = end / turns;
  for (const [a, tone] of [[0, 'cream'], [Math.PI, 'wine']] as const) wound(up, 0.03, end, turns, a, pitch * 0.5, 0.036, tone, 26, 0.2);
  wound(up, 0.79, 0.79, 1, 0, 0.12, 0.046, 'setOakDark', 56, 0.34);
}

// ---------- 8. the jelly throne (2 x 2) ----------

/** Its arm: a fat striped roll out of the post, the paper end twisted in front ([radius, z, folds]). */
const ARM = [[0, -0.48], [0.168, -0.48], [0.168, 0], [0.166, 0.2], [0.145, 0.31], [0.062, 0.37], [0.135, 0.475, 0.16], [0, 0.45]] as const;
export function jellyThroneCraft(g: THREE.Group): void {
  const c = new Craft();
  // Two steps up to an iron-bound foot.
  for (let i = 0; i < 2; i++) {
    const [w, z] = [1.86 - i * 0.26, 0.9 - i * 0.22];
    c.board(w, 0.13, z + 0.78 - i * 0.02, 'setOakDark', 0, i * 0.12, (z - 0.78 + i * 0.02) / 2 - 0.006, { edge: 0 });
    for (let k = 0; k < 2; k++) c.board(w + 0.03, 0.135, 0.225, OAKS[k + i]!, 0, i * 0.12 + (i ? 0.004 : 0), z - 0.112 - k * 0.225, { edge: k ? 0 : 0.018, streaks: k ? 1 : 2 });
  }
  const [hx, zf, zb] = [0.7, 0.44, -0.72];
  c.board(hx * 2 - 0.06, 0.22, zf - zb - 0.06, 'setOakDark', 0, 0.24, (zf + zb) / 2, { edge: 0 });
  for (const s of [-1, 1]) {
    planks(c, hx * 2 - 0.04, 0.235, 0, 0.245, s > 0 ? zf - 0.04 : zb + 0.04, 4, OAKS, 0.06);
    planks(c, zf - zb - 0.1, 0.23, s * (hx - 0.03), 0.243, (zf + zb) / 2, 4, OAKS, 0.06, true);
    c.board(hx * 2 + 0.02, 0.09, 0.05, 'setIron', 0, 0.3, s > 0 ? zf + 0.005 : zb - 0.005, { edge: 0 });
    c.board(0.05, 0.09, zf - zb - 0.06, 'setIron', s * (hx + 0.005), 0.301, (zf + zb) / 2, { edge: 0 });
    for (const x of [-0.5, 0, 0.5]) c.stud([x, 0.345, s > 0 ? zf + 0.03 : zb - 0.03], [0, 0, s], 0.028, 'setIronLit');
    for (const z of [-0.45, 0.15]) c.stud([s * (hx + 0.03), 0.345, z], [s, 0, 0], 0.028, 'setIronLit');
    // Post, arm.
    c.board(0.19, 1.6, 0.24, 'setOakLit', s * 0.6, 0.46, -0.57, { edge: 0.022, streaks: 2 });
    c.board(0.17, 0.12, 0.84, 'setOak', s * 0.6, 0.47, -0.04, { edge: 0, grain: 'z' });
  }
  // The back: boards, as finished behind as in front, two battens.
  planks(c, 1.04, 1.5, 0, 0.46, -0.6, 6, OAKS, 0.1);
  for (const y of [0.62, 1.5]) c.board(1.03, 0.11, 0.05, 'setOakLit', 0, y, -0.665, { edge: 0 });
  c.board(1.56, 0.12, 0.38, 'setOak', 0, 1.94, -0.57, { edge: 0.016 });
  // The crown on top: a bowed oak rail with a brass plate on both faces and five round sweets.
  const [cy, cz] = [2.09, -0.57];
  const bow = (x: number, h: number, k: number): number => cy + h - k * x * x;
  const xs = [-0.62, -0.42, -0.21, 0, 0.21, 0.42, 0.62];
  c.sawn([[-0.62, cy - 0.02], [0.62, cy - 0.02], ...xs.slice().reverse().map((x) => [x, bow(x, 0.27, 0.36)] as const)], 0.13, 'setOakLit', 0, 0, cz, { edge: 0.018, grain: 'x' });
  c.sawn([[-0.4, cy + 0.035], [0.4, cy + 0.035], ...xs.slice(1, -1).reverse().map((x) => [x * 0.91, bow(x, 0.225, 0.62)] as const)], 0.17, 'brass', 0, 0, cz, { edge: 0.014, grain: 'x' });
  for (const [i, x] of [-0.56, -0.29, 0, 0.29, 0.56].entries()) {
    const y = bow(x, 0.27, 0.36);
    c.turn([[0.034, -0.02], [0.05, 0.055], [0, 0.055]], 5, 'brass', x, y, cz);
    ball(c, i === 2 ? 0.088 : 0.074, (['cream', 'moss', 'oxblood', 'moss', 'cream'] as const)[i]!, x, y + 0.04, cz, 7);
  }
  c.finish(g);
  const mid = new THREE.Group();
  mid.position.z = cz;
  sugarCoat(mid, { top: 2.09, ix: 0.7, iz: 0.12, r: 0.1, flat: [13, 3], hx: 0.82, hz: 0.24 });
  g.add(mid);
  // Seat and back of red leather, the back drawn in by five buttons.
  const seat = new THREE.Group();
  seat.position.set(0, 0, -0.03);
  pad(seat, 0.49, 0.445, 0.465, 0.6, 'wine', 5, 5);
  g.add(seat);
  const tuft = (i: number, j: number): boolean => (i === 4 && j === 6) || ((i === 3 || i === 5) && (j === 4 || j === 8));
  const back = new THREE.Group();
  back.position.set(0, 1.235, -0.56);
  back.rotation.x = Math.PI / 2;
  pad(back, 0.47, 0.69, 0, 0.13, 'wine', 8, 12, (i, j) => (tuft(i, j) ? 0.05 : 0));
  g.add(back);
  const b = new Craft(0, 0);
  for (const [i, j] of [[4, 6], [3, 4], [5, 4], [3, 8], [5, 8]] as const) nub(b, [((i - 4) / 3) * 0.435, 1.235 + ((j - 6) / 5) * 0.655, -0.474], [0, 0, 1], 0.034, 'oxblood', 4);
  b.finish(g);
  // Two rolls of striped sugar for arms.
  for (const s of [-1, 1]) wrapped(g, at([s * 0.6, 0.735, 0]), ARM, 12, s * 0.45, (u) => (['oxblood', 'cream'] as const)[Math.floor(u * 6) % 2]!);
  // The red stone in the brass keeps its slow beat.
  const jewel = new THREE.Group();
  jewel.position.set(0, cy + 0.13, cz + 0.09);
  jewel.userData = { live: true, beat: 0.8 };
  g.add(jewel);
  const stone = new THREE.Mesh(new THREE.SphereGeometry(0.058, 7, 5), glow('crimson', 0.35));
  jewel.add(stone);
}
