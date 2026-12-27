// THE SHOP SET (25 Dec, sheet winkelmeubels-1, 'Stijlkeuring' package C): the pieces from the shops that were still smooth clay-coloured boxes, built on
// the bench of the tavern furniture (models/craft.ts). One family by its joinery: separate oak boards on a dark body, blue-grey iron round the corners
// with rivets, honey tops, and a finished back. Straight boards, so built in code; the cloth and the straw are bent there too.
// Ids, footprints, surface tops and seat heights are the old ones. No letters, marks or price signs on any piece.
import * as THREE from 'three';
import type { Build } from './common.ts';
import { Craft, TONE, type Tone } from './craft.ts';
import { type FinishMat, finishMaterialLean, finishParts } from './finish.ts';
import { jarOf, planks, sackOf } from './homeCraft.ts';

type V3 = readonly [number, number, number];
const TAU = Math.PI * 2;

// ---------- parts ----------

/** An iron strap round one standing corner (sx, sz = which one) of a box with half sizes hx, hz: a plate on both faces, a rivet near each end. */
export function strap(c: Craft, hx: number, hz: number, sx: number, sz: number, y: number, h: number, wide = 0.1, rivets = 2): void {
  const t = 0.024;
  c.board(wide + t, h, t, 'castLit', sx * (hx - wide / 2 + t / 2), y, sz * (hz + t / 2), { edge: 0, trim: true, grain: 'y' });
  c.board(t, h, wide, 'castLit', sx * (hx + t / 2), y, sz * (hz - wide / 2), { edge: 0, trim: true, grain: 'y' });
  for (let i = 0; i < rivets; i++) {
    const at = rivets === 1 ? y + h / 2 : y + 0.045 + ((h - 0.09) * i) / (rivets - 1);
    c.stud([sx * (hx - wide / 2), at, sz * (hz + t)], [0, 0, sz], 0.02, 'castTop');
    c.stud([sx * (hx + t), at, sz * (hz - wide / 2)], [sx, 0, 0], 0.02, 'castTop');
  }
}
/** A flat iron band along x on a face at z (dir = the way it looks), with n rivets. */
export function flatBand(c: Craft, w: number, y: number, z: number, dir: 1 | -1, n: number, h = 0.07): void {
  c.board(w, h, 0.02, 'castLit', 0, y, z + dir * 0.01, { edge: 0, trim: true });
  for (let i = 0; i < n; i++) c.stud([-w / 2 + 0.05 + ((w - 0.1) * i) / (n - 1), y + h / 2, z + dir * 0.02], [0, 0, dir], 0.018, 'castTop');
}
const OAKS: readonly Tone[] = ['oak', 'castleOak', 'oak', 'amber', 'castleOak'];
/** A boarded box of half sizes hx, hz from y0, h high: a dark body with standing boards on all four sides (nf in front, ns on a side). */
export function boarded(c: Craft, hx: number, hz: number, y0: number, h: number, nf: number, ns: number, tones: readonly Tone[] = OAKS): void {
  c.board(hx * 2 - 0.06, h - 0.01, hz * 2 - 0.06, 'walnut', 0, y0 + 0.005, 0, { edge: 0 });
  for (const s of [-1, 1]) {
    planks(c, hx * 2, h, 0, y0, s * (hz - 0.02), nf, tones, 0.04);
    if (ns) planks(c, hz * 2 - 0.08, h, s * (hx - 0.02), y0, 0, ns, tones, 0.04, true);
  }
}

interface Corner { p: THREE.Vector3; n: THREE.Vector3; k: number }
export interface SkinOpts {
  /** Cloth: the under side too, this far behind the front (darker), with a hem. */
  thick?: number;
  /** A share of the tone at a corner of the sheet (hollows between bundles, a worn end). */
  shade?: (i: number, j: number) => number;
  /** What it is made of (default 'plain': cloth, leaves). */
  mat?: FinishMat;
}
/** A bent sheet through at(u, v), `cols` x `rows` pieces, a colour per column, shaded round. The front looks along du x dv. */
export function skin(g: THREE.Object3D, at: (u: number, v: number) => V3, cols: number, rows: number, tone: (u: number) => Tone, o: SkinOpts = {}): void {
  const p = (i: number, j: number): THREE.Vector3 => new THREE.Vector3(...at(i / cols, j / rows));
  const closed = p(0, rows >> 1).distanceTo(p(cols, rows >> 1)) < 1e-6;
  const n = (i: number, j: number): THREE.Vector3 => {
    const [l, r] = closed && (i === 0 || i === cols) ? [cols - 1, 1] : [Math.max(0, i - 1), Math.min(cols, i + 1)];
    const out = p(r, j).sub(p(l, j)).cross(p(i, Math.min(rows, j + 1)).sub(p(i, Math.max(0, j - 1))));
    if (out.lengthSq() > 1e-12) return out.normalize();
    // A pole, where all columns meet: away from the ring next to it.
    const k = j === 0 ? 1 : rows - 1;
    return p(i, j).multiplyScalar(2).sub(p(0, k)).sub(p(cols >> 1, k)).normalize();
  };
  const shadeOf = (i: number): THREE.Color => new THREE.Color(TONE[tone((i + 0.5) / cols)]);
  const grid: Corner[][] = Array.from({ length: cols + 1 }, (_, i) => Array.from({ length: rows + 1 }, (_, j) => ({ p: p(i, j), n: n(i, j), k: o.shade?.(i, j) ?? 1 })));
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const put = (v: THREE.Vector3, m: THREE.Vector3, c: THREE.Color, k: number): void => { pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); col.push(c.r * k, c.g * k, c.b * k); };
  for (let i = 0; i < cols; i++) {
    const c = shadeOf(i);
    for (let j = 0; j < rows; j++) {
      const [a, b, d, e] = [grid[i]![j]!, grid[i + 1]![j]!, grid[i + 1]![j + 1]!, grid[i]![j + 1]!];
      for (const q of [a, b, d, a, d, e]) put(q.p, q.n, c, q.k);
      if (o.thick) for (const q of [a, d, b, a, e, d]) put(q.p.clone().addScaledVector(q.n, -o.thick), q.n.clone().negate(), c, q.k * 0.72);
    }
  }
  // The hem on all four sides, so the cloth has a thickness and shows no open edge.
  if (o.thick) {
    const hem = (a: Corner, b: Corner, c: THREE.Color): void => {
      const [a2, b2] = [a, b].map((q) => q.p.clone().addScaledVector(q.n, -o.thick!)) as [THREE.Vector3, THREE.Vector3];
      const out = b.p.clone().sub(a.p).cross(a.n).normalize();
      for (const q of [a.p, a2, b.p, b.p, a2, b2]) put(q, out, c, 0.9);
    };
    for (let i = 0; i < cols; i++) { const c = shadeOf(i); hem(grid[i + 1]![rows]!, grid[i]![rows]!, c); hem(grid[i]![0]!, grid[i + 1]![0]!, c); }
    for (let j = 0; j < rows; j++) { hem(grid[0]![j + 1]!, grid[0]![j]!, shadeOf(0)); hem(grid[cols]![j]!, grid[cols]![j + 1]!, shadeOf(cols - 1)); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  finishParts([{ geo, mat: o.mat ?? 'plain' }], { foot: 0, ao: 0, budget: 0, lean: true });
  g.add(new THREE.Mesh(geo, finishMaterialLean()));
}
export const cloth = (g: THREE.Object3D, at: (u: number, v: number) => V3, cols: number, rows: number, tone: (u: number) => Tone, thick = 0.014): void => skin(g, at, cols, rows, tone, { thick });

// ---------- goods ----------

/** An apple standing on y, its stalk a little aslant. */
export function apple(c: Craft, x: number, y: number, z: number, r = 0.08, sides = 7, stalk = true): void {
  c.turn([[0, r * 0.12], [r * 0.6, 0], [r, r * 0.8], [r * 0.8, r * 1.45], [r * 0.3, r * 1.62], [0, r * 1.45]], sides, 'oxblood', x, y, z);
  if (stalk) c.board(r * 0.2, r * 0.6, r * 0.2, 'walnut', x + r * 0.08, y + r * 1.4, z, { edge: 0, trim: true, rot: [0, 0, -0.3] });
}
/** A cabbage standing on y: a round heart in a ring of broad leaves with pale ribs, three more closing over the top. */
export function cabbage(c: Craft, x: number, y: number, z: number, r = 0.16, leaves = 5): void {
  c.turn([[0, 0], [r * 0.6, 0], [r * 0.95, r * 0.55], [r * 0.95, r * 1.05], [r * 0.6, r * 1.5], [0, r * 1.66]], 8, 'leaf', x, y, z, { tones: ['leafDark', 'moss', 'leaf', 'leaf', 'leaf'], staves: true });
  for (let i = 0; i < leaves; i++) {
    c.at([x, y, z], [0, (i / leaves) * TAU + 0.4, 0], 1, () => c.at([0, r * 0.1, r * 0.86], [0.12, 0, 0], 1, () => {
      c.board(r * 1.1, r * 1.05, 0.02, i % 2 ? 'moss' : 'leaf', 0, 0, 0, { edge: 0, grain: 'y', trim: true, taper: [0.75, 1] });
      c.board(r * 0.11, r * 0.98, 0.014, 'leafPale', 0, 0, 0.012, { edge: 0, grain: 'y', trim: true });
    }));
  }
  for (let i = 0; i < 3; i++) c.at([x, y + r * 1.05, z], [0, (i / 3) * TAU + 0.1, 0], 1, () => c.at([0, 0, r * 0.92], [-0.86, 0, 0], 1, () => {
    c.board(r * 1.15, r * 0.95, 0.018, i ? 'leaf' : 'moss', 0, 0, 0, { edge: 0, grain: 'y', trim: true, taper: [0.55, 1] });
    c.board(r * 0.1, r * 0.8, 0.012, 'leafPale', 0, 0, 0.011, { edge: 0, grain: 'y', trim: true });
  }));
}
/** A cut block of cheese with its rind and a few holes. */
export function cheese(c: Craft, x: number, y: number, z: number, s = 1, turn = 0): void {
  c.at([x, y, z], [0, turn, 0], s, () => {
    c.board(0.26, 0.15, 0.17, 'cream', 0, 0, 0, { edge: 0.018, grain: 'x' });
    c.board(0.262, 0.02, 0.172, 'grain', 0, 0.137, 0, { edge: 0.006 });
    for (const [u, v, r] of [[-0.07, 0.09, 0.022], [0.03, 0.05, 0.026], [0.09, 0.1, 0.016]] as const) c.turn([[r, 0], [0, 0.003]], 6, 'grain', u, v, 0.086, { rot: [Math.PI / 2, 0, 0], trim: true });
  });
}
/** A wicker basket: three rows of weave, each row laid the other way round, and a thick rim. The goods lie at y + h * 0.8. */
export function basket(c: Craft, x: number, y: number, z: number, r: number, h: number, sides = 10): void {
  const at = (k: number): number => r * (0.76 + 0.24 * k);
  for (let i = 0; i < 3; i++) c.turn([[at(i / 3) + (i % 2) * 0.008, (i * h) / 3], [at((i + 1) / 3) + (i % 2) * 0.008, ((i + 1) * h) / 3]], sides, i % 2 ? 'chestnut' : 'oak', x, y, z, { staves: true, grain: 'x' });
  c.turn([[0, 0], [r * 0.95, 0]], sides, 'walnut', x, y + h * 0.9, z, { trim: true });
  c.turn([[r * 0.9, h * 0.94], [r * 1.08, h * 0.94], [r * 1.1, h * 1.08], [r * 0.9, h * 1.08], [r * 0.88, h * 0.89]], sides, 'honey', x, y, z, { staves: true, trim: true, grain: 'x' });
}

// ---------- 1. the food counter (1 x 1, stands ON the bar) ----------

/** The tops of its two steps and the middle of the plates on them (tavern/kitchenDishes3d.ts puts the real dishes there). */
export const COUNTER_STEP = { front: { y: 0.2, z: 0.17 }, back: { y: 0.44, z: -0.25 } } as const;
/**
 * The sheet's two-step counter at the size of one bar piece: a boarded body with iron corners, a honey top, a raised shelf with a low back
 * board and the brass rail on three posts in front. Its tops stay EMPTY: only a dish a guest can really have lies there. Under the shelf
 * stand the crocks of the sheet.
 */
function foodCounter(g: THREE.Group): void {
  const c = new Craft(0.05);
  const [hx, f] = [0.44, COUNTER_STEP.front.y];
  c.at([0, 0, -0.06], [0, 0, 0], 1, () => {
    boarded(c, hx, 0.38, 0, f - 0.045, 6, 5);
    for (const sx of [-1, 1]) strap(c, hx, 0.38, sx, 1, 0, f - 0.045, 0.085);
  });
  for (const [z, w] of [[0.255, 0.95], [0.02, 0.93]] as const) c.board(w, 0.05, 0.235, 'honey', 0, f - 0.05, z, { grain: 'x', streaks: 2, edge: 0.018 });
  // The raised part: a boarded back, two cheeks, a dark niche with crocks, the shelf and its low back board.
  const B = COUNTER_STEP.back.y;
  planks(c, 0.87, B - f + 0.01, 0, f - 0.05, -0.416, 6, OAKS, 0.045);
  for (const s of [-1, 1]) c.board(0.06, B - f, 0.33, 'oak', s * 0.415, f - 0.05, -0.23, { edge: 0.012, grain: 'z', streaks: 2 });
  c.board(0.78, 0.02, 0.32, 'walnut', 0, f - 0.045, -0.24, { edge: 0 });
  jarOf(c, -0.26, f - 0.025, -0.2, 'navy', 0.075, 0.13, 'cream');
  jarOf(c, 0.27, f - 0.025, -0.2, 'clay', 0.08, 0.14, 'cream');
  c.turn([[0, 0], [0.06, 0], [0.11, 0.06], [0.095, 0.06], [0, 0.03]], 9, 'oak', 0.02, f - 0.025, -0.18, { tones: ['oak', 'oak', 'honey', 'chestnut'] });
  c.board(0.95, 0.055, 0.38, 'honey', 0, B - 0.055, -0.245, { grain: 'x', streaks: 3, edge: 0.018 });
  c.board(0.84, 0.05, 0.05, 'oak', 0, B - 0.005, -0.42, { edge: 0.014 });
  for (const s of [-1, 1]) c.board(0.07, 0.085, 0.07, 'honey', s * 0.43, B - 0.005, -0.415, { edge: 0.024 });
  // The back: two iron bands across the boards.
  for (const y of [0.015, B - 0.15]) flatBand(c, 0.9, y, -0.442, -1, 5, 0.055);
  // The brass rail.
  for (const x of [-0.37, 0, 0.37]) {
    c.turn([[0, 0], [0.04, 0], [0.036, 0.02], [0.02, 0.03], [0.02, 0.07], [0.036, 0.09], [0.036, 0.115], [0.018, 0.138], [0, 0.14]], 8, 'brass', x, 0, 0.425);
  }
  c.tube([[-0.42, 0.1, 0.425], [0.42, 0.1, 0.425]], 0.016, 'brass', 6);
  c.finish(g);
}

// ---------- 2. the market stall (2 x 1, a table to put things on) ----------

const STALL_TOP = 0.94;
function marketStall(g: THREE.Group, w: number, goods: boolean): void {
  const c = new Craft();
  const [hx, hz] = [w * 0.445, 0.27];
  const z0 = -0.03;
  c.at([0, 0, z0], [0, 0, 0], 1, () => {
    boarded(c, hx, hz, 0.06, 0.78, 7, 3);
    for (const s of [-1, 1]) {
      c.board(hx * 2 + 0.02, 0.09, 0.05, 'honey', 0, 0, s * (hz + 0.005), { edge: 0.014, cuts: 2 });
      c.board(0.05, 0.09, hz * 2 - 0.05, 'honey', s * (hx - 0.01), 0, 0, { edge: 0 });
      for (const sx of [-1, 1]) strap(c, hx, hz + 0.02, sx, s, 0.02, 0.8, 0.13, 3);
      // Iron across the sides, as on the sheet.
      for (const y of [0.1, 0.72]) c.board(0.02, 0.08, hz * 2 - 0.2, 'castLit', s * (hx + 0.008), y, 0, { edge: 0, trim: true });
    }
  });
  // The top: three thick boards. The posts stand through its back corners.
  [-0.26, 0, 0.26].forEach((z, i) => c.board(w * 0.97 - (i === 1 ? 0.03 : 0), 0.1, 0.26, i === 1 ? 'oak' : 'honey', 0, STALL_TOP - 0.1, z + 0.01, { grain: 'x', streaks: 2, edge: 0.024 }));
  const [px, pz] = [w / 2 - 0.15, -0.23];
  for (const s of [-1, 1]) {
    c.board(0.2, 1.24, 0.2, 'oak', s * px, STALL_TOP - 0.02, pz, { grain: 'y', streaks: 2, edge: 0.026 });
    c.board(0.25, 0.14, 0.25, 'castLit', s * px, 2.0, pz, { edge: 0.014 });
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) c.stud([s * px + dx * 0.125, 2.07, pz + dz * 0.125], [dx, 0, dz], 0.028, 'castTop');
    c.board(0.27, 0.15, 0.27, 'honey', s * px, 2.14, pz, { edge: 0.045 });
  }
  if (goods) {
    basket(c, -0.47, STALL_TOP, 0.09, 0.225, 0.16);
    for (const [x, z, y] of [[-0.11, 0.04, 0], [0.1, 0.06, 0], [0.01, -0.1, 0], [0, 0.02, 0.09]] as const) apple(c, -0.47 + x, STALL_TOP + 0.1 + y, 0.09 + z, 0.088, 6, y > 0);
    cheese(c, 0.03, STALL_TOP, 0.11, 1.2, 0.12);
    cabbage(c, 0.46, STALL_TOP, 0.09, 0.18, 4);
  }
  c.finish(g);
  // The awning: seven stripes hung between the posts, sagging in the middle and falling forward to a wavy hem.
  const n = 7;
  cloth(g, (u, v) => {
    const mid = Math.sin(Math.PI * u);
    const hem = Math.abs(Math.sin(Math.PI * u * n));
    return [
      (u - 0.5) * (w * 0.8 + v * w * 0.17),
      2.11 - 0.13 * mid * (1 - v * 0.55) - 0.5 * v ** 1.35 - (v === 1 ? 0.055 * hem : 0),
      pz + 0.1 + 0.6 * Math.sin((v * Math.PI) / 2.15) + 0.014 * hem * v,
    ];
  }, n * 3, 4, (u) => (Math.floor(u * n) % 2 ? 'flour' : 'russet'), 0.02);
}

// ---------- 3. the crate stack (1 x 1) ----------

function crateStack(g: THREE.Group): void {
  const c = new Craft();
  const [hx, hz, H] = [0.42, 0.3, 0.8];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.08, H - 0.05, 0.08, 'castleOak', sx * (hx - 0.05), 0, sz * (hz - 0.05), { edge: 0, grain: 'y' });
  // The dark inside of both crates, so no gap shows the room through it.
  c.board(hx * 2 - 0.2, 0.62, hz * 2 - 0.2, 'walnut', 0, 0.03, 0, { edge: 0 });
  for (const [i, y] of [0.02, 0.32, 0.62].entries()) {
    const h = 0.16;
    for (const s of [-1, 1]) {
      c.board(hx * 2, h, 0.045, i === 1 ? 'amber' : 'oak', 0, y, s * (hz - 0.0225), { streaks: 2, edge: 0.014 });
      c.board(0.045, h, hz * 2 - 0.09, i === 1 ? 'oak' : 'amber', s * (hx - 0.0225), y, 0, { edge: 0, streaks: 2 });
      for (const sx of [-1, 1]) strap(c, hx, hz, sx, s, y - 0.012, h + 0.024, 0.11, 1);
    }
  }
  // Through the gaps: cabbages in the lower crate, apples in the upper one, on all four sides.
  for (const s of [-1, 1]) {
    for (const x of [-0.16, 0.17]) c.turn([[0, 0], [0.12, 0.03], [0.14, 0.1], [0.1, 0.19], [0, 0.2]], 7, 'leaf', x, 0.17, s * 0.15, { tones: ['leafDark', 'leaf', 'leaf', 'leafPale'], staves: true });
    for (const x of [-0.24, -0.08, 0.08, 0.24]) c.turn([[0, 0.02], [0.08, 0.05], [0.07, 0.13], [0, 0.15]], 6, 'oxblood', x, 0.47, s * 0.175);
  }
  for (const s of [-1, 1]) {
    c.turn([[0, 0], [0.12, 0.03], [0.14, 0.1], [0.1, 0.19], [0, 0.2]], 7, 'leaf', s * 0.26, 0.17, 0, { tones: ['leafDark', 'leaf', 'leaf', 'leafPale'], staves: true });
    for (const z of [-0.1, 0.08]) c.turn([[0, 0.02], [0.08, 0.05], [0.07, 0.13], [0, 0.15]], 6, 'oxblood', s * 0.3, 0.47, z);
  }
  c.board(hx * 2 - 0.1, 0.03, hz * 2 - 0.1, 'castleOak', 0, 0.68, 0, { edge: 0 });
  for (const [x, z, y] of [[-0.25, 0.1, 0], [-0.06, 0.13, 0], [-0.15, -0.09, 0.02], [-0.27, -0.12, 0]] as const) apple(c, x, 0.7 + y, z, 0.112, 8);
  cabbage(c, 0.19, 0.69, 0, 0.2);
  c.finish(g);
}

// ---------- 4. the straw bale (1 x 1) ----------

/** Pressed straw in bundles along x, two doubled ropes that cut into it, blunt cut ends. The outside is one skin: a round ridge per bundle, dark in the hollows. */
function strawBale(g: THREE.Group): void {
  const N = 20; // bundles round the bale
  const F = 3; // facets of one bundle
  const [hy, hz, k] = [0.29, 0.345, 0.12]; // half height, half depth, the round of the long edges
  const rope = 0.215;
  // A walk round the rounded square, 0..1 -> [y, z, out y, out z].
  const [a, b, q] = [2 * (hz - k), 2 * (hy - k), (Math.PI / 2) * k];
  const whole = 2 * (a + b) + 4 * q;
  const walk = (t: number): readonly [number, number, number, number] => {
    let s = (((t % 1) + 1) % 1) * whole;
    for (let side = 0; side < 4; side++) {
      const flat = side % 2 ? b : a;
      const turn = (side * Math.PI) / 2;
      const [cu, su] = [Math.cos(turn), Math.sin(turn)];
      const place = (along: number, up: number, na: number, nu: number): readonly [number, number, number, number] => [up * cu - along * su, along * cu + up * su, nu * cu - na * su, na * cu + nu * su];
      const [reach, far] = side % 2 ? [hz, hy - k] : [hy, hz - k];
      if (s <= flat) return place(s - flat / 2, reach, 0, 1);
      s -= flat;
      if (s <= q) {
        const w = s / k;
        return place(far + Math.sin(w) * k, reach - k + Math.cos(w) * k, Math.sin(w), Math.cos(w));
      }
      s -= q;
    }
    return [hy, 0, 1, 0];
  };
  const stops = [-1, -0.93, -0.72, -rope / 0.45, 0, rope / 0.45, 0.72, 0.93, 1];
  const drawn = [0.6, 0.2, 0, 0.75, 0, 0.75, 0, 0.2, 0.6]; // how far the straw is pulled in at each stop
  const own = (i: number, m: number): number => ((i * 7 + m * 5) % 11) / 11;
  const straw: readonly Tone[] = ['sack', 'sack', 'patch', 'sack', 'sack'];
  const rows = stops.length - 1;
  skin(g, (u, v) => {
    const j = Math.round(v * rows);
    const e = Math.round(u * N * F);
    const i = Math.floor(e / F) % N;
    const [y, z, ny, nz] = walk(u);
    const ridge = e % F === 0 ? -0.034 : 0.012 * own(i, 3);
    const out = ridge - drawn[j]! * 0.05;
    const long = 0.45 + (j === 0 || j === rows ? 0.045 * own(i, j) - 0.012 : 0);
    return [stops[j]! * long, hy + 0.018 + y + ny * out, z + nz * out];
  }, N * F, rows, (u) => straw[Math.floor(u * N * F * 0.999) % 5]!, { shade: (e, j) => (e % F === 0 ? 0.72 : 1.16 + 0.2 * own(e, 1)) * (drawn[j]! > 0.7 ? 0.72 : 1) });
  const c = new Craft(0.1, 0.8);
  const mid = hy + 0.018;
  // The dark core and the cut ends of what lies inside: blunt stubs, no two as long.
  c.board(0.87, hy * 2 - 0.09, hz * 2 - 0.09, 'patch', 0, mid - hy + 0.045, 0, { edge: 0 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let m = 0; m < 5; m++) {
    const n = i * 5 + m + (s > 0 ? 3 : 0);
    c.turn([[0.074, 0], [0.03, 0.07 + 0.045 * own(n, 2)], [0, 0.074 + 0.045 * own(n, 2)]], 5, straw[n % 5]!, s * 0.41, mid - 0.186 + i * 0.124, -0.25 + m * 0.125 + (i % 2 ? 0.02 : -0.02), { rot: [0, 0, -s * Math.PI / 2], staves: true, trim: true });
  }
  // The ropes: two strands side by side in the hollow, a knot on top.
  for (const x of [-rope, rope]) {
    for (const s of [-1, 1]) c.tube(Array.from({ length: 16 }, (_, i): V3 => {
      const [y, z, ny, nz] = walk((i + 0.5) / 16);
      const out = -0.028 + (i % 2 ? 0.006 : -0.006) * s;
      return [x + s * 0.02, Math.max(0.026, mid + y + ny * out), z + nz * out];
    }), 0.027, s > 0 ? 'oak' : 'castleOak', 4, true);
    c.turn([[0, 0], [0.05, 0.012], [0.055, 0.04], [0, 0.066]], 6, 'oak', x, mid + hy - 0.02, 0.1);
    for (const s of [-1, 1]) c.beam([x, mid + hy + 0.016, 0.11], [x + s * 0.085, mid + hy + 0.004, 0.2], 0.032, 0.026, s > 0 ? 'oak' : 'castleOak', { edge: 0, trim: true });
  }
  c.finish(g);
}

// ---------- 5. the easel, scales, pole, signs and seat of the market ----------

/** An A-frame of two boards with a dark slate between them: three chalk lines, each beside a peg in the colour of the goods. */
function priceEasel(g: THREE.Group): void {
  const c = new Craft();
  c.at([0, 0, 0.27], [-0.17, 0, 0], 1, () => {
    for (const s of [-1, 1]) {
      c.board(0.1, 1.5, 0.08, 'oak', s * 0.33, 0, 0, { grain: 'y', streaks: 2, cuts: 2 });
      c.board(0.13, 0.1, 0.11, 'castLit', s * 0.33, 0.06, 0, { edge: 0.012 });
      c.board(0.14, 0.09, 0.12, 'honey', s * 0.33, 1.45, 0, { edge: 0.03 });
    }
    c.board(0.74, 0.13, 0.07, 'honey', 0, 1.3, 0, { edge: 0.02 });
    c.board(0.74, 0.11, 0.07, 'honey', 0, 0.36, 0, { edge: 0.02 });
    c.board(0.58, 0.05, 0.13, 'honey', 0, 0.45, 0.06, { edge: 0.014 }); // the chalk ledge
    c.board(0.6, 0.86, 0.03, 'ironDark', 0, 0.45, 0, { edge: 0, grain: 'y' });
    planks(c, 0.6, 0.86, 0, 0.45, -0.027, 4, ['castleOak', 'oak'], 0.022);
    c.board(0.6, 0.09, 0.02, 'oak', 0, 0.83, -0.048, { edge: 0, trim: true });
    (['oxblood', 'moss', 'grain'] as const).forEach((t, i) => {
      const y = 1.18 - i * 0.22;
      c.turn([[0, 0], [0.045, 0], [0.045, 0.02], [0.028, 0.036], [0, 0.036]], 8, t, -0.19, y, 0.015, { rot: [Math.PI / 2, 0, 0], trim: true });
      c.board(0.24, 0.024, 0.006, 'cream', 0.02, y + 0.012, 0.018, { edge: 0, trim: true, rot: [0, 0, 0.02] });
      c.board(0.15, 0.024, 0.006, 'cream', -0.025, y - 0.045, 0.018, { edge: 0, trim: true, rot: [0, 0, -0.02] });
    });
    c.board(0.11, 0.028, 0.028, 'foam', 0.14, 0.5, 0.085, { edge: 0.008, rot: [0, 0.3, 0] });
    c.board(0.09, 0.05, 0.05, 'oxblood', -0.16, 0.5, 0.085, { edge: 0.01 });
  });
  // The prop behind: one frame of two legs on an iron hinge, held by a cord.
  for (const s of [-1, 1]) c.beam([s * 0.22, 0.03, -0.38], [s * 0.2, 1.33, -0.01], 0.08, 0.06, 'castleOak', { cuts: 2 });
  c.beam([-0.21, 0.42, -0.27], [0.21, 0.42, -0.27], 0.07, 0.04, 'oak');
  c.board(0.52, 0.07, 0.06, 'castLit', 0, 1.29, -0.01, { edge: 0.012 });
  c.tube([[0.33, 0.5, 0.17], [0.27, 0.42, -0.05], [0.22, 0.45, -0.25]], 0.012, 'honey', 5);
  c.finish(g);
}

/** Merchant scales on an oak foot: a turned brass pillar, a beam tipping to the side of the weights, an apple in the other dish. */
function scales(g: THREE.Group): void {
  const c = new Craft(0.05);
  c.board(0.56, 0.09, 0.34, 'chestnut', 0, 0, 0, { edge: 0.03, streaks: 3 });
  c.board(0.42, 0.045, 0.24, 'honey', 0, 0.09, 0, { edge: 0.014, streaks: 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.stud([sx * 0.235, 0.091, sz * 0.125], [0, 1, 0], 0.02, 'castTop');
  c.turn([[0, 0], [0.085, 0], [0.085, 0.022], [0.045, 0.05], [0.032, 0.1], [0.05, 0.14], [0.032, 0.18], [0.026, 0.46], [0.045, 0.5], [0.045, 0.56], [0.05, 0.6], [0.03, 0.645], [0, 0.65]], 9, 'brass', 0, 0.13, 0);
  const [tilt, half] = [0.12, 0.32];
  c.at([0, 0.67, 0], [0, 0, -tilt], 1, () => {
    for (const s of [-1, 1]) c.beam([0, 0, 0], [s * half, 0.012, 0], 0.032, 0.055, 'brass', { edge: 0.01, taper: [1, 0.6] });
    c.turn([[0, 0], [0.05, 0.0], [0.05, 0.03], [0, 0.04]], 8, 'brassDark', 0, 0, 0.018, { rot: [Math.PI / 2, 0, 0] });
  });
  for (const s of [-1, 1]) {
    const [x, y] = [s * half, 0.68 - s * Math.sin(tilt) * half];
    const pan = y - 0.36;
    c.turn([[0, 0], [0.016, 0.01], [0, 0.03]], 6, 'steel', x, y - 0.015, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      c.tube([[x, y, 0], [x + Math.cos(a) * 0.128, pan + 0.045, Math.sin(a) * 0.128]], 0.008, 'steel', 4);
    }
    c.turn([[0, 0], [0.06, 0], [0.12, 0.025], [0.145, 0.055], [0.13, 0.055], [0.06, 0.02], [0, 0.02]], 12, 'brass', x, pan, 0, { tones: ['brassDark', 'brass', 'brass', 'brass', 'brassDark', 'brassDark'] });
    if (s < 0) apple(c, x, pan + 0.02, 0, 0.075, 9);
    else for (const [dx, dz, r, h] of [[-0.03, -0.02, 0.05, 0.09], [0.055, 0.03, 0.034, 0.06]] as const) {
      c.turn([[0, 0], [r, 0], [r, h * 0.7], [r * 0.35, h * 0.85], [r * 0.5, h * 1.1], [0, h * 1.2]], 8, 'pewter', x + dx, pan + 0.02, dz);
    }
  }
  c.finish(g);
}

/** The streamer pole: a stave tub weighted with field stones, an oak pole with iron collars, two long ribbons of cloth in the wind. */
function bannerPole(g: THREE.Group): void {
  const c = new Craft();
  c.turn([[0, 0], [0.27, 0], [0.32, 0.32], [0.27, 0.32], [0.26, 0.24], [0, 0.24]], 12, 'oak', 0, 0, 0, { staves: true, tones: ['walnut', 'oak', 'honey', 'walnut', 'dark'] });
  for (const [y, r] of [[0.045, 0.279], [0.21, 0.303]] as const) c.band(r, y, y + 0.06, 0.016, 12, 'castLit', 0, 0, 0, r + 0.011);
  for (const [x, z, r, t] of [[-0.14, -0.07, 0.1, 'stone'], [0.14, 0.05, 0.095, 'stonePale'], [0.02, 0.16, 0.085, 'stone'], [-0.11, 0.13, 0.07, 'stonePale'], [0.06, -0.15, 0.09, 'stone']] as const) c.turn([[0, 0], [r, r * 0.3], [r * 0.8, r * 0.95], [0, r * 1.2]], 6, t, x, 0.22, z, { rot: [0, x * 9, 0] });
  c.turn([[0, 0], [0.075, 0], [0.058, 2.46], [0, 2.46]], 8, 'castleOak', 0, 0.2, 0, { staves: true });
  for (const y of [0.42, 1.5, 2.2]) c.band(0.07 - y * 0.004, y, y + 0.07, 0.016, 8, 'castLit');
  c.turn([[0, 0], [0.07, 0], [0.075, 0.03], [0.045, 0.06], [0.1, 0.13], [0.1, 0.17], [0.05, 0.22], [0.02, 0.28], [0, 0.3]], 9, 'brass', 0, 2.62, 0);
  // The rope that hoists the cloth, tied off on a peg.
  c.tube([[0.075, 2.5, 0.02], [0.09, 1.7, 0.05], [0.075, 1.0, 0.08]], 0.014, 'honey', 5);
  c.board(0.16, 0.045, 0.045, 'chestnut', 0.02, 0.96, 0.08, { edge: 0.01 });
  c.tube([[0.08, 0.95, 0.1], [0.12, 0.84, 0.1], [0.06, 0.78, 0.11], [0.02, 0.86, 0.11], [0.08, 1.0, 0.1]], 0.014, 'honey', 5);
  c.finish(g);
  // Two ribbons with a cut tail, waving.
  for (const [y, len, t, ph] of [[2.54, 0.86, 'grain', 0], [2.3, 0.74, 'forest', 0.9]] as const) {
    cloth(g, (u, v) => {
      const notch = u === 1 ? -0.13 * (1 - Math.abs(v * 2 - 1)) : 0;
      return [0.05 + u * len + notch, y - v * 0.21 - u * 0.05 + 0.02 * Math.sin(u * 6 + ph), 0.075 * Math.sin(u * 5.4 + ph) * u];
    }, 8, 2, () => t);
  }
}

/** Two shingled slopes over a ridge along x: rows of thick wooden shingles, the lower row under the upper one. */
function shingles(c: Craft, w: number, y: number, run: number, n: number): void {
  for (const s of [-1, 1]) for (let row = 0; row < 2; row++) {
    const off = row ? 0.5 : 0;
    for (let i = 0; i < n + (row ? 1 : 0); i++) {
      const b = w / n;
      const x0 = Math.max(-w / 2, -w / 2 + (i - off) * b);
      const x1 = Math.min(w / 2, -w / 2 + (i + 1 - off) * b);
      const z = s * run * (row ? 0.27 : 0.74);
      c.board(x1 - x0 - 0.008, 0.045, run * 0.62, (['chestnut', 'castleOak', 'oak'] as const)[(i * 2 + row + (s > 0 ? 1 : 0)) % 3]!, (x0 + x1) / 2, y - (row ? 0.1 : 0.235) + row * 0.025, z, { edge: 0, grain: 'z', rot: [s * 0.62, 0, 0] });
    }
  }
  c.board(w + 0.04, 0.07, 0.1, 'honey', 0, y - 0.03, 0, { edge: 0.022, cuts: 2 });
}

/** The sign of a trading place, without a word on it: under a shingled roof a trader's own goods hang from the beam: a sack, a copper pan, onions, a jug. */
function tradeSign(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w * 0.4;
  for (const s of [-1, 1]) {
    c.board(0.2, 0.12, 0.42, 'chestnut', s * k, 0, 0, { edge: 0.03 });
    c.board(0.14, 1.83, 0.14, 'oak', s * k, 0.08, 0, { grain: 'y', cuts: 2, streaks: 2 });
    c.board(0.18, 0.09, 0.18, 'castLit', s * k, 0.2, 0, { edge: 0.012 });
    c.beam([s * (k - 0.05), 1.24, 0], [s * (k - 0.3), 1.52, 0], 0.08, 0.08, 'castleOak');
  }
  c.board(w * 0.94, 0.13, 0.13, 'honey', 0, 1.5, 0, { cuts: 2, streaks: 2 });
  // A plain boarded panel low between the posts, iron at its corners: the back of the piece is the same as the front.
  planks(c, k * 2 - 0.14, 0.4, 0, 0.42, 0, 7, OAKS, 0.06);
  for (const y of [0.38, 0.8]) c.board(k * 2 - 0.12, 0.09, 0.11, 'honey', 0, y, 0, { edge: 0.018, cuts: 2 });
  for (const s of [-1, 1]) flatBand(c, k * 2 - 0.16, 0.6, s * 0.03, s as 1 | -1, 6, 0.06);
  shingles(c, w * 0.98, 1.94, 0.36, 7);
  // The goods, on iron hooks.
  const hook = (x: number, y: number): Craft => c.tube([[x, 1.52, 0], [x, y, 0]], 0.012, 'ironDark', 5);
  hook(-0.45, 1.4);
  sackOf(c, -0.45, 1.05, 0, 0.13, 0.37);
  hook(-0.12, 1.42);
  c.board(0.045, 0.26, 0.03, 'copper', -0.12, 1.18, 0, { edge: 0.008, grain: 'y' });
  c.turn([[0, -0.03], [0.12, -0.03], [0.13, 0.03], [0.115, 0.03], [0.1, -0.012], [0, -0.012]], 12, 'copper', -0.12, 1.07, 0, { rot: [Math.PI / 2, 0, 0], tones: ['copper', 'copper', 'copperShine', 'copperLit', 'copperLit'] });
  hook(0.18, 1.08);
  for (const [dx, y, dz] of [[-0.045, 1.28, 0.03], [0.05, 1.24, -0.03], [-0.02, 1.15, -0.03], [0.04, 1.11, 0.04], [0, 1.03, 0]] as const) c.turn([[0, 0], [0.05, 0.015], [0.062, 0.05], [0.02, 0.095], [0, 0.12]], 7, 'onion', 0.18 + dx, y, dz);
  hook(0.47, 1.38);
  c.turn([[0, 0], [0.07, 0], [0.115, 0.1], [0.09, 0.18], [0.05, 0.22], [0.066, 0.27], [0.045, 0.27], [0, 0.22]], 9, 'navy', 0.47, 1.06, 0);
  c.tube([[0.41, 1.29, 0], [0.42, 1.38, 0], [0.47, 1.41, 0], [0.52, 1.38, 0], [0.53, 1.29, 0]], 0.014, 'ironDark', 5);
  c.finish(g);
}

/** A sawn-down cask with a stuffed cushion tied on it. The seat top is the old one (0.7). */
function barrelSeat(g: THREE.Group): void {
  const c = new Craft();
  const n = 14;
  const belly = [[0.335, 0], [0.385, 0.16], [0.395, 0.28], [0.385, 0.4], [0.345, 0.56]] as const;
  c.turn([[0, 0], ...belly, [0, 0.56]], n, 'oak', 0, 0, 0, { staves: true, boards: 4, tones: ['walnut', undefined, undefined, undefined, undefined, 'honey'] });
  for (const [y0, y1, r0, r1] of [[0.03, 0.11, 0.35, 0.374], [0.44, 0.52, 0.381, 0.361]] as const) {
    c.band(r0, y0, y1, 0.016, n, 'castLit', 0, 0, 0, r1);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const r = ((r0 + r1) / 2 + 0.016) * Math.cos(Math.PI / n);
      c.stud([Math.cos(a) * r, (y0 + y1) / 2, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], 0.02, 'castTop');
    }
  }
  c.turn([[0, 0], [0.31, 0], [0.362, 0.03], [0.375, 0.065], [0.35, 0.105], [0.26, 0.14], [0.12, 0.145], [0.03, 0.115], [0, 0.115]], 16, 'wine', 0, 0.555, 0);
  c.turn([[0, 0], [0.032, 0], [0.024, 0.018], [0, 0.022]], 8, 'cream', 0, 0.668, 0);
  for (const a of [0.6, 0.6 + Math.PI / 2, 0.6 + Math.PI, 0.6 + Math.PI * 1.5]) {
    const [x, z] = [Math.cos(a), Math.sin(a)];
    c.beam([x * 0.36, 0.6, z * 0.36], [x * 0.415, 0.42, z * 0.415], 0.028, 0.024, 'sack', { edge: 0, trim: true });
  }
  c.finish(g);
}

/** The tops things stand on, in units (shared/data/furniture.json top.h / 32; the feast table's is its runner). */
export const SHOP_SURFACES: Record<string, number> = { market_stall: STALL_TOP, feast_long_table: 0.85 };
/** Pieces dressed with goods, and what they look like once the player puts something of their own on them (room/roomView.ts). */
export const BARE_TOP: Readonly<Record<string, string>> = { market_stall: 'market_stall:bare' };

export const SHOP_CRAFT_MODELS: Record<string, Build> = {
  food_counter: foodCounter,
  market_stall: (g, w) => marketStall(g, w, true),
  'market_stall:bare': (g, w) => marketStall(g, w, false),
  market_crate_stack: crateStack,
  straw_bale: strawBale,
  market_price_easel: priceEasel,
  market_scales: scales,
  market_banner_pole: bannerPole,
  market_trade_sign: (g, w) => tradeSign(g, w),
  market_barrel_seat: barrelSeat,
};
