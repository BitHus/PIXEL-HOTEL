// THE OLD BAKEHOUSE (28 Dec 2026, the first item set; shared moreItems.ts BAKEHOUSE_PIECES): eight heavy things from an old tavern bakery, all in
// code after the concept picture (Desktop/meshy/bakhuis-28dec/invoer/bakhuis.png): straight timber, black iron, field stone. Nothing to download and
// everything but the flames, embers and dough joins the tavern's one furniture batch. Built facing +z, floor or table at y = 0.
import * as THREE from 'three';
import { bx, fire, glow, iron, type Build } from './common.ts';
import { dot } from './chunky2.ts';
import { Craft, type Tone } from './craft.ts';
import type { LiveRecipe } from './rareFinds.ts';

type V3 = readonly [number, number, number];
type P2 = readonly [number, number];
const WALL = -0.06; // models/wall.ts W
const BLACK: Tone = 'ironDark';

function live(g: THREE.Object3D, p: V3, recipe: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(...p);
  l.userData = { live: true, ...recipe };
  g.add(l);
  return l;
}

/** A dark round loaf, r wide, with three floury cuts in its crust. */
function loaf(c: Craft, x: number, y: number, z: number, r: number, turn = 0): void {
  c.at([x, y, z], [0, turn, 0], 1, () => {
    const h = r * 0.88;
    c.turn([[0, 0], [r * 0.86, 0], [r, h * 0.3], [r * 0.9, h * 0.68], [r * 0.58, h * 0.94], [0, h]], 12, 'stoneware');
    for (const k of [-1, 0, 1]) c.board(r * (k ? 0.62 : 0.86), r * 0.1, r * 0.13, 'linen', 0, h * (k ? 0.86 : 0.93), k * r * 0.36, { edge: r * 0.03, rot: [k * 0.36, 0, 0], trim: true });
  });
}

/** A soft low heap with a waving foot: flour, dough. Its middle at the frame's zero. */
function heap(rx: number, h: number, rz: number, tone: 'flour' | 'cream' | 'wax', power = 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position!;
  const own = new THREE.Color({ flour: '#f6f1e6', cream: '#ebe8e0', wax: '#eadfc6' }[tone]);
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const wave = 1 + 0.06 * Math.sin(Math.atan2(z, x) * 5 + 1) * (1 - y);
    p.setXYZ(i, x * rx * wave, y ** power * h * (1 + 0.05 * Math.sin(x * 5 + z * 3)), z * rz * wave);
    const k = 0.84 + 0.16 * y;
    col.push(own.r * k, own.g * k, own.b * k);
  }
  geo.deleteAttribute('uv');
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo.toNonIndexed(); // (Craft parts have no index)
}

// ---- DUSTY FLOUR SACK (common, floor): coarse linen, fat at the foot, a rope round its neck, a stitched patch, flour on the floor beside it. ----
function sack(g: THREE.Group): void {
  const c = new Craft(0.1);
  // One skin: a square-ish belly that sags on the floor, drawn into folds at the neck, the top standing open like a rough collar.
  const rows: readonly [number, number, number, number][] = [[0, 0, 0, 0], [0.3, 0, 0.5, 0], [0.365, 0.06, 0.6, 0.004], [0.375, 0.17, 0.55, 0.008], [0.35, 0.31, 0.4, 0.014], [0.27, 0.44, 0.2, 0.026], [0.155, 0.545, 0, 0.026], [0.125, 0.585, 0, 0.014], [0.17, 0.66, 0, 0.034], [0.2, 0.735, 0, 0.044], [0.155, 0.73, 0, 0.036], [0.08, 0.64, 0, 0.01], [0, 0.63, 0, 0]];
  const N = 20;
  const pos: number[] = [];
  const col: number[] = [];
  const cloth = new THREE.Color('#b3a994');
  const inside = new THREE.Color('#efece4');
  for (const [k, [r, y, square, fold]] of rows.entries()) for (let i = 0; i <= N; i++) {
    const t = ((i % N) / N) * Math.PI * 2;
    const box = 1 + square * (1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))) - 1) * 0.75;
    const wave = i % 2 ? fold : -fold;
    const rr = r * box + wave;
    pos.push(Math.cos(t) * rr, y + (k > 7 && k < 11 ? 0.018 * Math.sin(t * 3 + 1) : 0), Math.sin(t) * rr * 0.92);
    const w = k > 9 ? inside : cloth;
    const shade = (0.86 + 0.14 * Math.min(1, y / 0.3)) * (1 + (i % 2 ? 0.05 : -0.09) * Math.min(1, fold / 0.02)) * (k === 11 || k === 7 ? 0.8 : 1);
    col.push(w.r * shade, w.g * shade, w.b * shade);
  }
  const ix: number[] = [];
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < N; i++) {
    const a = k * (N + 1) + i;
    const b = a + N + 1;
    ix.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  skin.setIndex(ix);
  skin.computeVertexNormals();
  c.shape(skin.toNonIndexed(), 'cream');
  for (const y of [0.562, 0.598]) c.turn([[0.12, y - 0.021], [0.175, y - 0.012], [0.175, y + 0.012], [0.12, y + 0.021]], 10, 'bark', 0, 0, 0, { trim: true });
  c.tube([[0.05, 0.58, 0.155], [0.075, 0.49, 0.265], [0.08, 0.38, 0.335]], 0.02, 'bark', 5);
  c.tube([[0, 0.58, 0.165], [-0.03, 0.51, 0.245], [-0.035, 0.43, 0.31]], 0.02, 'bark', 5);
  c.at([-0.17, 0.13, 0.334], [-0.09, -0.1, 0.1], 1, () => {
    c.board(0.17, 0.16, 0.02, 'castleOak', 0, 0, 0, { edge: 0.006, trim: true });
    for (const [x, y] of [[-0.085, 0.05], [-0.085, 0.11], [0.085, 0.05], [0.085, 0.11]] as const) c.board(0.045, 0.014, 0.014, 'cream', x, y, 0.012, { edge: 0, trim: true });
  });
  c.shape(heap(0.15, 0.045, 0.09, 'flour'), 'flour', 0.23, 0, 0.4, undefined, true);
  c.finish(g);
}

// ---- BAKER'S PEEL RACK (common, wall): one thick beam, four iron straps with hooks, two peels, a rolling pole and the iron oven rake. ----
function peels(g: THREE.Group): void {
  const c = new Craft(0);
  const z = WALL + 0.17;
  c.board(0.94, 0.15, 0.11, 'castleOak', 0, 1.44, WALL + 0.055, { edge: 0.024, streaks: 2 });
  const xs = [-0.345, -0.105, 0.125, 0.355] as const;
  for (const x of xs) {
    c.board(0.055, 0.18, 0.02, BLACK, x, 1.425, WALL + 0.118, { edge: 0.004 });
    c.board(0.055, 0.02, 0.12, BLACK, x, 1.588, WALL + 0.06, { edge: 0.004, trim: true });
    c.stud([x, 1.55, WALL + 0.128], [0, 0, 1], 0.015, 'iron');
    c.tube([[x, 1.46, WALL + 0.125], [x, 1.42, WALL + 0.15], [x, 1.41, z + 0.005], [x, 1.445, z + 0.035]], 0.013, BLACK, 5);
  }
  const pole = (x: number, y0: number, tone: Tone): void => { c.board(0.046, 1.465 - y0, 0.034, tone, x, y0, z, { edge: 0.011 }); };
  pole(xs[0], 0.74, 'honey');
  c.sawn(Array.from({ length: 12 }, (_, i): P2 => [Math.cos((i / 12) * Math.PI * 2) * 0.118, Math.sin((i / 12) * Math.PI * 2) * 0.13]), 0.044, 'honey', xs[0], 0.66, z, { edge: 0.011, grain: 'y' });
  pole(xs[1], 0.68, 'castleOakLit');
  c.turn([[0, 0], [0.036, 0.01], [0.04, 0.05], [0.04, 0.3], [0.036, 0.34], [0, 0.35]], 8, 'castleOakLit', xs[1], 0.6, z);
  pole(xs[2], 0.82, 'oak');
  c.sawn([[-0.1, 0], [0.1, 0], [0.102, 0.2], [0.03, 0.29], [-0.03, 0.29], [-0.102, 0.2]], 0.044, 'oak', xs[2], 0.56, z, { edge: 0.011, grain: 'y' });
  c.tube([[xs[3], 1.46, z], [xs[3], 1.0, z], [xs[3], 0.62, z]], 0.015, BLACK, 6);
  c.board(0.19, 0.035, 0.03, BLACK, xs[3], 0.59, z, { edge: 0.006 });
  for (let i = 0; i < 5; i++) c.board(0.02, 0.07, 0.022, BLACK, xs[3] - 0.08 + i * 0.04, 0.53, z + 0.004, { edge: 0.004, trim: true });
  c.finish(g);
}

/** One slice of bread lying flat: a dark crust round a pale crumb. */
function slice(c: Craft, x: number, y: number, z: number, turn: number, tilt = 0): void {
  const line = (k: number): P2[] => ([[-0.085, -0.05], [0.085, -0.05], [0.1, 0.01], [0.075, 0.06], [0, 0.078], [-0.075, 0.06], [-0.1, 0.01]] as const).map(([a, b]) => [a * k, b * k]);
  c.at([x, y, z], [-Math.PI / 2 + tilt, 0, turn], 1, () => {
    c.sawn(line(1), 0.03, 'stoneware', 0, 0, 0, { edge: 0.006 });
    c.sawn(line(0.84), 0.036, 'cream', 0, 0, 0, { edge: 0.003, trim: true });
  });
}

// ---- BAKER'S BOARD (common, on a table): three thick oak boards with a handle, a dark loaf cut open, two slices, a bread knife, flour. ----
function breadBoard(g: THREE.Group): void {
  const c = new Craft(0.02);
  const th = 0.055;
  for (const [i, z] of [-0.14, 0, 0.14].entries()) c.board(0.62, th, 0.1405, (['castleOak', 'oak', 'castleOak'] as const)[i]!, -0.04, 0, z, { edge: 0.016, streaks: 3 });
  c.at([0.27, th / 2, 0], [-Math.PI / 2, 0, 0], 1, () => c.sawn([[0, -0.07], [0.1, -0.045], [0.17, -0.05], [0.2, 0], [0.17, 0.05], [0.1, 0.045], [0, 0.07]], th * 0.9, 'oak', 0, 0, 0, { edge: 0.012 }));
  c.turn([[0, 0], [0.018, 0], [0, 0.002]], 8, 'dark', 0.42, th * 0.96, 0, { trim: true }); // the hole to hang it by
  c.at([-0.33, th + 0.075, -0.07], [0, 0, -Math.PI / 2], 1, () => c.turn([[0, 0], [0.055, 0.012], [0.094, 0.055], [0.108, 0.13], [0.104, 0.25], [0.088, 0.252], [0, 0.254]], 12, 'stoneware', 0, 0, 0, { tones: [undefined, undefined, undefined, undefined, undefined, 'cream'] }));
  for (const [x, top] of [[-0.262, 0.172], [-0.2, 0.182], [-0.138, 0.181]] as const) c.board(0.02, 0.014, 0.062, 'linen', x, th + top - 0.011, -0.07, { edge: 0.004, rot: [0, 0.35, 0], trim: true });
  slice(c, 0.03, th + 0.03, -0.075, 0.25, 0.22);
  slice(c, 0.13, th + 0.018, -0.03, -0.3);
  c.at([-0.06, th, 0.135], [0, 0.16, 0], 1, () => {
    c.board(0.25, 0.014, 0.05, 'pewter', 0.02, 0.004, 0, { edge: 0.006 });
    c.board(0.13, 0.034, 0.042, 'walnut', 0.2, 0, 0, { edge: 0.012 });
    for (const x of [0.17, 0.225]) c.stud([x, 0.034, 0], [0, 1, 0], 0.009, 'iron');
  });
  c.shape(heap(0.07, 0.034, 0.055, 'flour'), 'flour', -0.25, th, 0.1, undefined, true);
  c.finish(g);
}

// ---- DARK HEARTH LOAF (common, on a table): one big country loaf on a thick round trencher. ----
function hearthLoaf(g: THREE.Group): void {
  const c = new Craft(0.02);
  c.turn([[0, 0], [0.21, 0], [0.235, 0.015], [0.235, 0.036], [0.21, 0.045], [0, 0.045]], 14, 'oak', 0, 0, 0, { grain: 'x' });
  loaf(c, 0, 0.044, 0, 0.19, 0.5);
  c.finish(g);
}

// ---- IRON-BOUND FLOUR CHEST (rare, floor): thick boards in black iron, a heavy round lid standing open, flour and a scoop. ----
function flourChest(g: THREE.Group): void {
  const c = new Craft(0.1);
  const [w, d, y0, h] = [0.86, 0.6, 0.05, 0.46];
  const z0 = 0.08;
  for (const s of [-1, 1]) {
    for (const [i, hh] of [0.16, 0.15, 0.15].entries()) c.board(w - 0.02, hh - 0.006, 0.06, i % 2 ? 'oak' : 'castleOak', 0, y0 + i * 0.153, z0 + s * (d / 2 - 0.03), { edge: 0.012 });
    c.board(0.06, h, d - 0.1, 'castleOak', s * (w / 2 - 0.04), y0, z0, { edge: 0.01, grain: 'z', streaks: 3 });
    for (const t of [-1, 1]) c.board(0.13, 0.07, 0.13, 'castleOakDark', s * (w / 2 - 0.06), 0, z0 + t * (d / 2 - 0.06), { edge: 0 });
  }
  c.board(w - 0.1, 0.03, d - 0.1, 'castleOakDark', 0, y0 + 0.02, z0, { edge: 0 });
  c.shape(heap(w / 2 - 0.05, 0.13, d / 2 - 0.05, 'flour'), 'flour', 0, y0 + h - 0.12, z0, undefined, true);
  // Iron: two hoops round the foot and the rim, corners, a strap in the middle.
  for (const y of [y0 + 0.03, y0 + h - 0.085]) {
    for (const s of [-1, 1]) {
      c.board(w + 0.03, 0.085, 0.022, BLACK, 0, y, z0 + s * (d / 2 + 0.004), { edge: 0.006 });
      c.board(0.022, 0.085, d + 0.02, BLACK, s * (w / 2 + 0.002), y, z0, { edge: 0.006 });
      for (const x of [-0.37, 0.37]) c.stud([x, y + 0.042, z0 + s * (d / 2 + 0.016)], [0, 0, s], 0.02, 'iron');
      for (const z of [-0.18, 0.18]) c.stud([s * (w / 2 + 0.014), y + 0.042, z0 + z], [s, 0, 0], 0.02, 'iron');
    }
  }
  c.board(0.1, h - 0.02, 0.03, BLACK, 0, y0 + 0.01, z0 + d / 2 + 0.006, { edge: 0.006 });
  c.tube([[-0.03, y0 + h - 0.05, z0 + d / 2 + 0.02], [-0.03, y0 + h - 0.05, z0 + d / 2 + 0.06], [0.03, y0 + h - 0.05, z0 + d / 2 + 0.06], [0.03, y0 + h - 0.05, z0 + d / 2 + 0.02]], 0.013, 'iron', 5);
  // The lid: a quarter-round of boards on its hinge at the back, a little past upright.
  c.at([0, y0 + h, z0 - d / 2 + 0.02], [-1.3, 0, 0], 1, () => {
    const R = d * 0.56;
    const rise = 0.17;
    const at = (t: number): P2 => [d / 2 - Math.cos(t) * (d / 2), 0.05 + Math.sin(t) * rise];
    for (let i = 0; i < 5; i++) {
      const [a, b] = [at((i / 5) * Math.PI), at(((i + 1) / 5) * Math.PI)];
      c.beam([0, a[1], a[0]], [0, b[1], b[0]], w - 0.02, 0.045, i % 2 ? 'oak' : 'castleOak', { grain: 'x', edge: 0.01 });
      for (const x of [-w / 2 + 0.05, 0, w / 2 - 0.05]) c.at([0, 0.02, 0], [0, 0, 0], 1, () => c.beam([x, a[1], a[0]], [x, b[1], b[0]], 0.09, 0.022, BLACK, { edge: 0.004 }));
    }
    const end: P2[] = [[0, 0.02], ...Array.from({ length: 6 }, (_, i) => at((i / 5) * Math.PI)), [d, 0.02]];
    for (const s of [-1, 1]) c.sawn(end.map(([a, b]): P2 => [-a, b]), 0.05, 'castleOakDark', s * (w / 2 - 0.045), 0, 0, { rot: [0, Math.PI / 2, 0], edge: 0.008 });
    for (const z of [0.02, d - 0.02]) c.board(w, 0.06, 0.05, 'castleOakDark', 0, 0, z, { edge: 0.01 });
    c.board(0.09, 0.02, 0.17, BLACK, 0, 0.035, R + 0.29, { edge: 0.005, rot: [0.5, 0, 0] });
  });
  // The scoop, stuck in the flour.
  c.at([0.2, y0 + h - 0.02, z0 + 0.04], [0.5, 0.5, -0.65], 1, () => {
    c.turn([[0.075, -0.12], [0.078, 0.06], [0.06, 0.085], [0, 0.088]], 9, 'honey');
    c.board(0.042, 0.17, 0.036, 'honey', 0, 0.075, 0, { edge: 0.01 });
  });
  c.finish(g);
}

// ---- BAKER'S BLUE CROCK (rare, on a table): thick salt-glazed stoneware with two ears, a pale rim, an oak lid on a cloth. ----
function crock(g: THREE.Group): void {
  const c = new Craft(0.02);
  c.turn([[0, 0], [0.12, 0], [0.165, 0.05], [0.182, 0.14], [0.168, 0.235], [0.135, 0.275], [0, 0.275]], 14, 'navy');
  c.turn([[0.171, 0.195], [0.183, 0.2], [0.177, 0.222], [0.166, 0.228]], 14, 'cream', 0, 0, 0, { trim: true });
  c.turn([[0.13, 0.268], [0.158, 0.275], [0.158, 0.305], [0.12, 0.312], [0, 0.312]], 14, 'cream');
  for (const s of [-1, 1]) c.tube([[s * 0.165, 0.225, 0], [s * 0.225, 0.215, 0], [s * 0.225, 0.14, 0], [s * 0.175, 0.125, 0]], 0.021, 'navy', 6);
  c.turn([[0, 0], [0.17, 0], [0.178, 0.012], [0.17, 0.034], [0, 0.036]], 14, 'castleOak', 0, 0.312, 0, { grain: 'x', boards: 4 });
  c.board(0.27, 0.022, 0.05, 'castleOakDark', 0, 0.346, 0, { edge: 0.007 });
  c.turn([[0.03, 0], [0.024, 0.02], [0.042, 0.045], [0.03, 0.068], [0, 0.072]], 8, 'castleOakDark', 0, 0.364, 0);
  c.finish(g);
}

// ---- HEAVY DOUGH TROUGH (ultra rare, floor, two cells): sloping oak boards in iron corners on two crossed trestles; the dough inside slowly swells. ----
function trough(g: THREE.Group): void {
  const c = new Craft(0.12);
  const [y0, h, top, foot, slope] = [0.44, 0.38, 0.85, 0.7, 0.13];
  const [dt, df] = [0.36, 0.23];
  // The long sides lean out, in two boards each.
  for (const s of [-1, 1]) {
    const tilt = Math.atan2(dt - df, h);
    c.at([0, y0, s * df], [s * tilt, 0, 0], 1, () => {
      const L = Math.hypot(h, dt - df);
      for (const i of [0, 1]) c.board(2 * (foot + ((i + 0.5) / 2) * slope) - 0.02, L / 2 - 0.006, 0.065, i ? 'oak' : 'castleOak', 0, (i * L) / 2, 0, { edge: 0.014, streaks: 3 });
    });
  }
  // The ends stand a little proud, with a grip sawn in the top.
  for (const s of [-1, 1]) c.at([s * foot, y0 - 0.01, 0], [0, 0, -s * Math.atan2(slope, h)], 1, () =>
    c.sawn([[-df - 0.05, 0], [df + 0.05, 0], [dt + 0.06, h + 0.05], [0.13, h + 0.05], [0.09, h + 0.005], [-0.09, h + 0.005], [-0.13, h + 0.05], [-dt - 0.06, h + 0.05]], 0.08, 'castleOakDark', 0, 0, 0, { rot: [0, Math.PI / 2, 0], edge: 0.014 }));
  c.board(foot * 2, 0.05, df * 2, 'castleOakDark', 0, y0 - 0.02, 0, { edge: 0.01 });
  // Iron straps over the corners.
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const tilt = Math.atan2(dt - df, h);
    c.at([s * (foot - 0.06), y0, t * (df + 0.042)], [t * tilt, 0, -s * Math.atan2(slope, h)], 1, () => {
      c.board(0.12, h + 0.02, 0.024, BLACK, 0, 0.01, 0, { edge: 0.006 });
      for (const y of [0.07, 0.2, 0.33]) c.stud([0, y, t * 0.012], [0, 0, t], 0.021, 'iron');
    });
  }
  // Two trestles, each two crossed beams, and the pole between them.
  for (const s of [-1, 1]) {
    const x = s * 0.5;
    for (const t of [-1, 1]) c.beam([x + t * 0.022, 0.02, t * 0.34], [x + t * 0.022, 0.56, -t * 0.33], 0.1, 0.11, t > 0 ? 'castleOak' : 'oak', { edge: 0.018 });
    c.stud([x + s * 0.075, 0.29, 0], [s, 0, 0], 0.035, 'iron');
  }
  c.board(1.0, 0.09, 0.08, 'castleOakDark', 0, 0.23, 0, { edge: 0.014 });
  // The scraper on the rim.
  c.at([0.5, y0 + h + 0.03, 0.2], [0.15, 0.6, 0.06], 1, () => {
    c.board(0.17, 0.018, 0.13, 'pewter', -0.13, 0, 0, { edge: 0.006 });
    c.board(0.2, 0.04, 0.05, 'honey', 0.05, 0, 0, { edge: 0.013 });
  });
  c.finish(g);
  const dough = new Craft(0, 0);
  dough.shape(heap(top - 0.17, 0.27, dt - 0.03, 'wax', 0.75), 'cream');
  dough.finish(live(g, [0, y0 + h - 0.13, 0], { swell: [0.14, 9] }));
}

// ---- OLD EMBER BREAD OVEN (legendary, floor, two by two cells, fire on / off): a vault of field stones on a heavy foot, a brick mouth with real
// depth, embers and flames, an iron door swung open, two dark loaves on the shelf, a banded chimney. ----
function oven(g: THREE.Group): void {
  const c = new Craft();
  const GREYS: readonly Tone[] = ['ashlarDark', 'ashlar', 'fieldPale', 'ashlar', 'field', 'ashlarDark', 'ashlar'];
  const grey = (n: number): Tone => GREYS[n % GREYS.length]!;
  const SOFT = { proud: 0.05, gap: 0.011, inset: 0.05 } as const;
  const [W, back, front, base] = [0.86, -0.84, 0.5, 0.5];
  const [R, r, vb, vf] = [0.76, 0.36, -0.78, 0.42];
  // The foot: a mortar block in two courses, the corner stones run round.
  c.board(W * 2, base, front - back, 'mortar', 0, 0, (front + back) / 2, { edge: 0, open: ['-y'] });
  for (const k of [0, 1]) {
    const [y0, y1] = [k * 0.25, k * 0.25 + 0.25];
    const end = (e: number) => (p: P2, q: P2): boolean => Math.abs(Math.abs(p[0]) - e) < 1e-6 && Math.abs(p[0] - q[0]) < 1e-6;
    const cuts = k ? [-W, -0.5, 0.05, 0.42, W] : [-W, -0.3, 0.3, W];
    for (const s of [1, -1]) for (let i = 0; i + 1 < cuts.length; i++)
      c.stoneOn((a, y, h) => [s * a, y, s > 0 ? front + h : back - h], [[cuts[i]!, y0], [cuts[i + 1]!, y0], [cuts[i + 1]!, y1], [cuts[i]!, y1]], grey(i + k * 3 + (s > 0 ? 0 : 2)), { ...SOFT, rim: (p, q) => (end(W)(p, q) ? 'corner' : 'joint') });
    const mid = (front + back) / 2;
    const half = (front - back) / 2;
    const side = k ? [-half, -0.1, half] : [-half, -0.3, 0.2, half];
    for (const s of [1, -1]) for (let i = 0; i + 1 < side.length; i++)
      c.stoneOn((a, y, h) => [s * (W + h), y, mid - s * a], [[side[i]!, y0], [side[i + 1]!, y0], [side[i + 1]!, y1], [side[i]!, y1]], grey(i * 2 + k + (s > 0 ? 1 : 4)), { ...SOFT, rim: (p, q) => (end(half)(p, q) ? 'meet' : 'joint') });
  }
  c.board(W * 2 + 0.05, 0.035, front - back + 0.05, 'ashlarDark', 0, base - 0.012, (front + back) / 2, { edge: 0.012, open: ['-y'] });
  // The vault: solid behind, hollow in front.
  const arc = (rr: number, from: number, to: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return [Math.cos(t) * rr, Math.sin(t) * rr]; });
  const deep = 0.46;
  c.sawn(arc(R, 0, Math.PI, 12), vf - deep - vb, 'mortar', 0, base, (vf - deep + vb) / 2, { edge: 0 });
  c.sawn([...arc(R, 0, Math.PI, 12), ...arc(r, Math.PI, 0, 8)], deep, 'mortar', 0, base, vf - deep / 2, { edge: 0 });
  c.arch(r - 0.006, r - 0.006, deep, 'brickSmoked', 0, base, vf - 0.01, 8);
  c.board(r * 2, r, 0.01, 'soot', 0, base, vf - deep + 0.008, { edge: 0, trim: true, open: ['-z'] });
  c.board(r * 2, 0.012, deep, 'soot', 0, base + 0.02, vf - deep / 2, { edge: 0, trim: true, open: ['-y'] });
  const rows = 7;
  const step = (Math.PI * R) / rows;
  for (let k = 0; k < rows; k++) {
    const cuts = k % 2 ? [vb, -0.5, -0.05, vf] : [vb, -0.26, 0.16, vf];
    for (let i = 0; i + 1 < cuts.length; i++)
      c.stoneOn((a, b, h) => [Math.cos(b / R) * (R + h), base + Math.sin(b / R) * (R + h), -a], [[-cuts[i + 1]!, k * step], [-cuts[i]!, k * step], [-cuts[i]!, (k + 1) * step], [-cuts[i + 1]!, (k + 1) * step]], grey(k * 3 + i * 2), SOFT);
  }
  const ring = (r0: number, r1: number, n: number, tone: (i: number) => Tone, proud: number, s: 1 | -1): void => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
      const p = (rr: number, t: number): P2 => [Math.cos(t) * rr, base + 0.01 + Math.sin(t) * rr];
      c.stoneOn((u, v, h) => [s * u, v, s > 0 ? vf + h : vb - h], [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], tone(i), { proud, gap: 0.008, inset: 0.028 });
    }
  };
  ring(0.5, R - 0.005, 7, (i) => grey(i * 2 + 1), 0.055, 1);
  ring(r - 0.012, 0.505, 9, (i) => (['brickDeep', 'brickSmoked', 'brickDeep', 'brickRed'] as const)[i % 4]!, 0.08, 1);
  ring(0.4, R - 0.005, 7, (i) => grey(i * 3 + 2), 0.055, -1);
  ring(0.09, 0.4, 3, (i) => grey(i + 3), 0.055, -1);
  // The shelf on two corbels, with the last batch.
  for (const s of [-1, 1]) c.board(0.15, 0.2, 0.22, 'ashlarDark', s * 0.38, base - 0.24, front + 0.13, { edge: 0.03 });
  c.board(1.12, 0.085, 0.42, 'ashlarPale', 0, base - 0.035, 0.7, { edge: 0.024 });
  loaf(c, -0.24, base + 0.05, 0.71, 0.14, 0.4);
  loaf(c, 0.09, base + 0.05, 0.75, 0.125, 1.1);
  // The iron door, hung on the right.
  c.at([0.44, base + 0.055, 0.53], [0, -0.55, 0], 1, () => {
    c.sawn([[0, 0], [0.46, 0], [0.46, 0.2], [0.38, 0.33], [0.23, 0.385], [0.08, 0.33], [0, 0.2]], 0.04, BLACK, 0, 0, 0, { edge: 0.01 });
    for (const y of [0.05, 0.2]) {
      c.board(0.36, 0.04, 0.062, 'cast', 0.17, y, 0, { edge: 0 });
      for (const x of [0.06, 0.3]) for (const s of [-1, 1]) c.stud([x, y + 0.02, s * 0.031], [0, 0, s], 0.013, 'castLit');
    }
    c.tube([[0.4, 0.15, 0.02], [0.4, 0.15, 0.06], [0.4, 0.25, 0.06], [0.4, 0.25, 0.02]], 0.012, 'castLit', 5);
  });
  // The chimney.
  const cz = -0.22;
  c.board(0.6, 0.2, 0.5, 'ashlar', 0, base + 0.66, cz, { edge: 0.03, taper: [0.86, 0.86] });
  c.board(0.5, 0.2, 0.42, 'ashlarDark', 0, base + 0.86, cz, { edge: 0.026, taper: [0.92, 0.92] });
  c.board(0.53, 0.075, 0.45, BLACK, 0, base + 1.02, cz, { edge: 0.008 });
  for (const s of [-1, 1]) {
    for (const x of [-0.15, 0.15]) c.stud([x, base + 1.058, cz + s * 0.226], [0, 0, s], 0.02, 'iron');
    for (const z of [0]) c.stud([s * 0.266, base + 1.058, cz + z], [s, 0, 0], 0.02, 'iron');
  }
  for (const s of [-1, 1]) {
    c.board(0.5, 0.13, 0.12, 'fieldPale', 0, base + 1.095, cz + s * 0.15, { edge: 0.026 });
    c.board(0.12, 0.13, 0.2, 'field', s * 0.19, base + 1.095, cz, { edge: 0.02 });
  }
  c.board(0.28, 0.02, 0.2, 'soot', 0, base + 1.12, cz, { edge: 0, trim: true });
  // The fire: dark coals, two split logs, embers that keep glowing.
  for (const [i, [x, z]] of ([[-0.2, 0.1], [-0.04, 0.02], [0.14, 0.08], [0.03, 0.2], [-0.13, 0.22], [0.21, 0.2]] as const).entries()) c.turn([[0.075, 0], [0.066, 0.045], [0, 0.07]], 5, i % 2 ? BLACK : 'cast', x, base + 0.03, z, { rot: [0, i * 1.3, 0] });
  c.beam([-0.22, base + 0.1, 0.24], [0.12, base + 0.13, 0.02], 0.075, 0.075, 'castleOakDark', { edge: 0.018 });
  c.beam([0.22, base + 0.1, 0.23], [-0.08, base + 0.15, 0.05], 0.075, 0.075, 'dark', { edge: 0.018 });
  c.finish(g);
  for (const [x, z, s] of [[-0.12, 0.12, 0.05], [0.05, 0.12, 0.055], [0.17, 0.16, 0.04], [-0.04, 0.25, 0.042], [-0.23, 0.17, 0.035]] as const) dot(g, s, glow('orange', 1.5), x, base + 0.055, z);
  bx(g, 0.5, 0.014, 0.3, iron('rust'), 0, base + 0.032, 0.12, 0);
  fire(g, -0.1, base + 0.11, 0.16, 0.2);
  fire(g, 0.12, base + 0.11, 0.14, 0.17);
  fire(g, 0.01, base + 0.13, 0.02, 0.15);
  const spark = live(g, [0.02, base + 0.12, 0.3], { rise: [0.2, 2.3], offStill: true });
  dot(spark, 0.012, glow('gold', 2), -0.08, 0, 0);
  dot(spark, 0.01, glow('orange', 2), 0.1, 0.03, 0.02);
}

export const BAKEHOUSE_MODELS: Record<string, Build> = {
  bakehouse_sack: (g) => sack(g),
  bakehouse_peels: (g) => peels(g),
  bakehouse_board: (g) => breadBoard(g),
  bakehouse_loaf: (g) => hearthLoaf(g),
  bakehouse_chest: (g) => flourChest(g),
  bakehouse_crock: (g) => crock(g),
  bakehouse_trough: (g) => trough(g),
  bakehouse_oven: (g) => oven(g),
};
