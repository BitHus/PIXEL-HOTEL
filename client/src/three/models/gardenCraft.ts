// THE GARDEN PIECES (27 Dec, sheets tuin1 and tuin2): well, rose arch, wheelbarrow, rain barrel and hay cart, which were smooth orange toys. Built on the
// bench (models/craft.ts): grey field stone in pale mortar, blue-grey shingles, brown boards in iron, real roses, hay in clumps.
// Ids, footprints and the moving parts (models/gardenBarn.ts) are the old ones. No marks on any piece.
import * as THREE from 'three';
import { Craft, type Tone } from './craft.ts';
import { aim, block, pointedLeaf, rose, Soup, spokedWheel, squareBar } from './craftShapes.ts';
import { OAKS, out, shoe, TAU, type V3 } from './setCraft.ts';
import { skin } from './shopCraft.ts';

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const noise = (a: number): number => { const s = Math.sin(a * 91.7) * 9631.7; return s - Math.floor(s); };

/** A tub of staves, open at the top, two iron bands; y = its foot. */
function pail(c: Craft, r: number, h: number, y: number, z = 0): void {
  c.turn([[0, 0], [r * 0.84, 0], [r, h], [r - 0.022, h], [r * 0.78, h * 0.3], [0, h * 0.3]], 10, 'vatOak', 0, y, z, { staves: true, tones: ['vatOakDark', undefined, 'vatStave', 'vatOakDark', 'vatOakDark'] });
  const at = (k: number): number => r * mix(0.84, 1, k);
  for (const k of [0.14, 0.68]) c.band(at(k), h * k, h * (k + 0.15), 0.01, 10, 'setIron', 0, y, z, at(k + 0.15));
}

// ---------- 1. the garden well (2 x 2) ----------

export const WELL = { roller: 1.5, bucket: 0.66 } as const;
const STONES: readonly Tone[] = ['field', 'fieldPale', 'fieldDark', 'field', 'dressed', 'fieldDark', 'fieldPale'];
export function gardenWellCraft(g: THREE.Group): void {
  const c = new Craft();
  // The round wall: two courses of big stones in pale mortar, a ring of cap stones, water.
  const R = 0.63;
  c.turn([[0, 0], [R, 0], [R, 0.6], [0.5, 0.6], [0.5, 0.56], [0, 0.56]], 20, 'mortar', 0, 0, 0, { tones: ['mortar', 'mortar', 'mortar', 'fieldDark', 'pool'] });
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
    const a = ((i + row * 0.5) / 9) * TAU;
    const w = 0.2 + noise(i + row * 11) * 0.02;
    const h = 0.135;
    aim(c, [Math.cos(a) * (R - 0.03), 0.15 + row * 0.285, Math.sin(a) * (R - 0.03)], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], 1, () =>
      c.pillow([[w, -h * 0.45], [w, h * 0.5], [w * 0.62, h], [-w * 0.6, h], [-w, h * 0.45], [-w, -h * 0.55], [-w * 0.55, -h], [w * 0.62, -h]], 0.085, 0.05, STONES[(i * 3 + row * 2) % 7]!));
  }
  for (let i = 0; i < 10; i++) c.at([0, 0, 0], [0, (i / 10) * TAU, 0], 1, () => c.board(0.43, 0.17, 0.22, i % 3 ? 'dressed' : 'fieldPale', 0, 0.595, 0.61, { edge: 0, grain: 'x' }));
  // Moss at the foot.
  for (const [a, s] of [[0.5, 1], [1.9, 0.8], [2.5, 1], [3.9, 0.9], [5.4, 1]] as const) for (const k of [-0.6, 0.6]) {
    const q = a + k * 0.11 * s;
    c.turn([[0.075 * s, 0], [0.06 * s, 0.055], [0, 0.08 * s]], 6, k > 0 ? 'moss' : 'leaf', Math.cos(q) * 0.71, 0, Math.sin(q) * 0.71, { trim: true });
  }
  // Two posts in iron shoes, their braces, the ridge.
  const [px, eave, ridge, deep] = [0.745, 1.7, 2.15, 0.52];
  for (const s of [-1, 1]) {
    c.board(0.165, 2.1, 0.17, 'castleOak', s * px, 0, 0, { edge: 0, grain: 'y', cuts: 2 });
    shoe(c, s * px, 0, 0, 0.23, 0.23, [[s, 0, 0], [0, 0, 1], [0, 0, -1]], 0.27);
    for (const z of [-1, 1]) c.beam([s * px, 1.52, z * 0.07], [s * px, 1.82, z * 0.34], 0.07, 0.07, 'castleOakDark', { edge: 0 });
  }
  c.turn([[0, -0.92], [0.09, -0.92], [0.09, -0.76], [0.072, -0.76], [0.072, 0.76], [0.09, 0.76], [0.09, 0.92], [0, 0.92]], 9, 'castleOakLit', 0, ridge, 0, { rot: [0, 0, Math.PI / 2] });
  // The roof: a boarded underside, two rows of round-ended shingles on each slope, barge boards.
  const slope = Math.hypot(deep, ridge - eave);
  const pitch = Math.atan2(ridge - eave, deep);
  for (const turn of [0, Math.PI]) c.at([0, 0, 0], [0, turn, 0], 1, () => c.at([0, eave, deep], [pitch - Math.PI / 2, 0, 0], 1, () => {
    c.board(1.62, slope - 0.05, 0.03, 'castleOakDark', 0, 0.05, 0, { edge: 0, grain: 'x' });
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
      const w = 0.133;
      const y0 = row * 0.31 + (noise(i + row * 7 + turn) - 0.5) * 0.03;
      c.sawn([[-w, 0.37], [-w, 0.09], [-w * 0.55, 0.012], [w * 0.55, 0.012], [w, 0.09], [w, 0.37]], 0.05, (i * 2 + row) % 3 ? 'shingle' : 'shingleLit', (i - 2.5) * 0.27, y0, 0.034 + row * 0.03, { edge: 0, rot: [0.07, 0, 0] });
    }
    for (const s of [-1, 1]) c.board(0.1, slope + 0.03, 0.13, 'castleOakLit', s * 0.845, -0.04, 0.015, { edge: 0, grain: 'y' });
  }));
  // The roller with its rope, the crank on the right.
  const y = WELL.roller;
  const lie = { rot: [0, 0, Math.PI / 2] as V3 };
  c.turn([[0.055, -0.7], [0.055, 0.7]], 8, 'castleOakLit', 0, y, 0, lie);
  for (let i = 0; i < 5; i++) c.turn([[0.07, -0.034], [0.118, 0], [0.07, 0.034]], 9, i % 2 ? 'reedPale' : 'reed', (i - 2) * 0.057, y, 0, { ...lie, trim: true });
  c.turn([[0.095, 0], [0.095, 0.03], [0.04, 0.045], [0.04, 0.08], [0, 0.08]], 10, 'setIron', 0.825, y, 0, { rot: [0, 0, -Math.PI / 2] });
  c.beam([0.895, y + 0.03, 0], [0.895, y - 0.17, 0.12], 0.05, 0.035, 'setIronLit', { edge: 0 });
  c.turn([[0, 0], [0.04, 0], [0.045, 0.05], [0.036, 0.115], [0, 0.115]], 8, 'castleOakLit', 0.875, y - 0.16, 0.115, { rot: [0, 0, -Math.PI / 2] });
  c.finish(g);
}
/** The bucket on its rope, zero at its foot: the rope ends inside the roller also when it is let down. */
export function wellBucketCraft(p: THREE.Group): void {
  const c = new Craft(0);
  const top = WELL.roller - WELL.bucket;
  pail(c, 0.165, 0.26, 0);
  c.tube([[-0.155, 0.22, 0], [-0.13, 0.35, 0], [0, 0.415, 0], [0.13, 0.35, 0], [0.155, 0.22, 0]], 0.014, 'setIronLit', 5);
  c.turn([[0.024, 0.4], [0.024, top - 0.02]], 6, 'reed', 0, 0, 0);
  c.turn([[0, 0.38], [0.046, 0.42], [0.024, 0.47], [0, 0.47]], 7, 'reedPale', 0, 0, 0);
  c.finish(p);
}

// ---------- 2. the rose arch (2 x 1, ultra rare) ----------

/** The line of the arch. Its shoulder (`cut`) is a joint: below it everything stays beside the way through, above it over it. */
const ARCH = { hx: 0.79, spring: 1.45, rise: 0.66, cut: 0.633, z: 0.19 } as const;
export const ARCH_TOP = ARCH.spring + ARCH.rise;
const onArch = (a: number): readonly [number, number] => [ARCH.hx * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8, ARCH.spring + ARCH.rise * Math.abs(Math.sin(a)) ** 0.8];
const span = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
export function roseArchCraft(g: THREE.Group): void {
  const c = new Craft();
  const { hx, spring, cut, z } = ARCH;
  // Two planters of dark oak with iron corners.
  for (const s of [-1, 1]) {
    for (const [k, y] of [0, 0.15].entries()) c.board(0.35, 0.145, 0.56, k ? 'setOakDeep' : 'castleOakDark', s * 0.8, y, 0, { edge: 0 });
    c.board(0.29, 0.05, 0.5, 'soil', s * 0.8, 0.28, 0, { edge: 0 });
    for (const x of [-1, 1]) for (const f of [-1, 1]) {
      c.board(0.075, 0.31, 0.085, 'setIron', s * 0.8 + x * 0.152, 0, f * 0.255, { edge: 0, grain: 'y' });
      c.stud([s * 0.8 + x * 0.152, 0.155, f * 0.298], [0, 0, f], 0.026, 'setIronLit');
    }
  }
  // Two hoops of pale painted wood with rungs between them, all round.
  for (const f of [-1, 1]) {
    for (const s of [-1, 1]) squareBar(c, [[s * hx, 0.28, f * z], [s * hx, spring - 0.1, f * z], ...span(0.12, cut, 3).map((a): V3 => { const [x, y] = onArch(a); return [s * x, y, f * z]; })], 0.05, 'limed');
    squareBar(c, span(cut, Math.PI - cut, 8).map((a): V3 => [...onArch(a), f * z]), 0.05, 'limed');
  }
  for (const s of [-1, 1]) for (const y of [0.5, 0.78, 1.06, 1.34]) c.board(0.05, 0.075, z * 2, 'limed', s * hx, y, 0, { edge: 0, grain: 'z' });
  for (const a of [0.42, 0.95, 1.35, Math.PI - 1.35, Math.PI - 0.95, Math.PI - 0.42]) { const [x, y] = onArch(a); c.at([x, y, 0], [0, 0, a - Math.PI / 2], 1, () => c.board(0.075, 0.05, z * 2, 'limed', 0, -0.025, 0, { edge: 0, grain: 'z' })); }
  // One thick stem out of each planter, winding up its posts and over the top.
  for (const s of [-1, 1]) {
    const at = (h: number): V3 => { const a = h * 5.2 + (s > 0 ? 0 : 2); return [s * (hx + Math.cos(a) * 0.075), h, Math.sin(a) * 0.235]; };
    c.tube([...span(0.27, 1.5, 11).map(at), ...span(0.2, cut, 2).map((a, i): V3 => { const [x, y] = onArch(a); return [s * (x + 0.05), y + 0.02, mix(at(1.5)[2], 0.17 * s, (i + 1) / 3)]; })], 0.036, 'bark', 4);
    c.tube(span(cut, 1.75, 6).map((a, i): V3 => { const [x, y] = onArch(a); return [s * x, y + 0.055, Math.cos(i * 0.9) * 0.17 * s]; }), 0.032, 'bark', 4);
  }
  // Leaves: only where they hang free of the way through and inside the footprint.
  const free = (p: V3): boolean => Math.abs(p[0]) < 0.985 && p[1] < 2.27 && Math.abs(p[2]) < 0.47 && (Math.abs(p[0]) > 0.62 || p[1] > 1.83);
  const leaf = (p: V3, o: V3, up: V3, len: number, i: number): void => {
    const u = new THREE.Vector3(...up).normalize();
    const side = new THREE.Vector3(...up).cross(new THREE.Vector3(...o)).normalize().multiplyScalar(len * 0.32);
    const tip = u.clone().multiplyScalar(len).add(new THREE.Vector3(...p));
    const half = u.clone().multiplyScalar(len * 0.42).add(new THREE.Vector3(...p));
    if (![new THREE.Vector3(...p), tip, half.clone().add(side), half.clone().sub(side)].every((v) => free(v.toArray() as unknown as V3))) return;
    aim(c, p, o, up, 1, () => pointedLeaf(c, len, len * 0.64, (['leaf', 'roseLeaf', 'roseLeaf', 'leafDark'] as const)[i % 4]!));
  };
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) {
    const y = 0.5 + (i / 17) * 1.12;
    const f = i % 2 ? 1 : -1;
    const x = s * (hx + (noise(i + s * 9) - 0.5) * 0.16);
    if (i % 4 === 3) leaf([s * 0.86, y, (noise(i) - 0.5) * 0.3], [s, 0.2, 0], [0.1 * s, -0.5, f * 0.7], 0.2, i);
    else leaf([x, y, f * 0.26], [0, 0.15, f], [(noise(i * 3 + s) - 0.5) * 2.2, i % 3 ? -0.5 : 0.8, f * 0.35], 0.2 + noise(i + 5) * 0.03, i);
  }
  for (let i = 0; i < 33; i++) {
    const a = mix(0.25, Math.PI - 0.25, (i + 0.5) / 33);
    const [x, y] = onArch(a);
    const [nx, ny] = [Math.cos(a), Math.sin(a)];
    const f = i % 3 - 1;
    const w = noise(i + 40) - 0.5;
    if (f === 0) leaf([x + nx * 0.06, y + ny * 0.07, w * 0.25], [nx * 0.5, 1, 0], [(w > 0 ? 1 : -1) * ny, -nx * 0.4, w], 0.24, i);
    else leaf([x + nx * 0.03, y + ny * 0.04, f * 0.25], [nx * 0.3, 0.35, f], [nx + w * 1.4, i % 2 ? ny : -0.1, f * 0.3], 0.235, i);
  }
  // Roses: the great one over the middle, smaller ones down the posts, front and back, two on the outside.
  const bloom = (x: number, y: number, f: number, r: number, t: Tone, k = 0): void => aim(c, [x, y, f * (0.265 + r * 0.1)], [x * 0.25, y > 1.8 ? 0.35 : 0.1, f], [0, 1, 0], 1, () => rose(c, r * 1.12, t, k));
  bloom(0.02, 2.1, 1, 0.17, 'roseRed', 0.3);
  bloom(-0.36, 2.02, 1, 0.145, 'rosePink', 0.9);
  bloom(0.37, 2.0, 1, 0.12, 'roseRed', 0.1);
  bloom(-0.77, 1.7, 1, 0.13, 'roseCrimson', 0.5);
  bloom(0.77, 1.56, 1, 0.13, 'rosePink', 1.2);
  bloom(-0.79, 1.18, 1, 0.095, 'rosePink', 0.2);
  bloom(0.82, 1.02, 1, 0.1, 'roseCrimson', 0.7);
  bloom(-0.84, 0.76, 1, 0.085, 'roseRed', 1);
  bloom(0.0, 2.08, -1, 0.15, 'roseCrimson', 0.6);
  bloom(0.4, 2.0, -1, 0.13, 'rosePink', 0.2);
  bloom(-0.765, 1.68, -1, 0.125, 'roseRed', 0.4);
  bloom(0.77, 1.52, -1, 0.12, 'roseRed', 1.1);
  for (const s of [-1, 1]) aim(c, [s * 0.885, s > 0 ? 1.32 : 1.42, s * 0.05], [s, 0.1, 0], [0, 1, 0], 1, () => rose(c, 0.11, s > 0 ? 'roseRed' : 'rosePink', 0.4));
  c.finish(g);
}
/** Loose petals that drift down. */
export function petalsCraft(p: THREE.Group): void {
  const c = new Craft(0, 0);
  c.at([0, 0, 0], [-1.2, 0.4, 0.3], 1, () => pointedLeaf(c, 0.075, 0.07, 'rosePink'));
  c.at([0.08, -0.1, 0.02], [-0.9, -0.5, 0.8], 1, () => pointedLeaf(c, 0.065, 0.06, 'roseRed'));
  c.finish(p);
}

// ---------- 3. the wheelbarrow (2 x 1) ----------

function turnip(c: Craft, x: number, y: number, z: number, r: number, lean: V3, seed: number): void {
  c.at([x, y, z], lean, 1, () => {
    c.turn([[0, -r], [r * 0.6, -r * 0.72], [r, -r * 0.1], [r * 0.97, r * 0.25], [r * 0.62, r * 0.7], [0, r * 0.82]], 10, 'turnipTop', 0, 0, 0, { tones: ['cream', 'cream', 'cream', 'turnipTop', 'turnipTop'] });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + seed; aim(c, [Math.cos(a) * 0.015, r * 0.75, Math.sin(a) * 0.015], [-Math.cos(a), 0.55, -Math.sin(a)], [Math.cos(a) * 0.62, 1, Math.sin(a) * 0.62], 1, () => pointedLeaf(c, r * (1.55 + (i % 2) * 0.25), r * 0.85, i % 2 ? 'roseLeaf' : 'leaf')); }
  });
}
export function wheelbarrowCraft(g: THREE.Group): void {
  const c = new Craft();
  // The wheel between two beams that carry the tub; the handles come out at the right.
  const [wx, wr] = [-0.7, 0.27];
  c.at([wx, wr, 0], [0, 0, 0], 1, () => spokedWheel(c, wr, 0.1, 8, 18));
  c.turn([[0, -0.22], [0.032, -0.22], [0.032, 0.22], [0, 0.22]], 8, 'setIronLit', wx, wr, 0, { rot: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) {
    c.beam([-0.77, 0.262, s * 0.155], [0.5, 0.39, s * 0.22], 0.085, 0.07, 'castleOakDark', { edge: 0.015 });
    c.beam([0.3, 0.49, s * 0.26], [0.72, 0.6, s * 0.27], 0.085, 0.085, 'castleOakDark', { edge: 0.02 });
    c.beam([0.7, 0.595, s * 0.27], [0.95, 0.66, s * 0.27], 0.105, 0.105, 'cord', { edge: 0.032 });
    c.board(0.12, 0.38, 0.1, 'castleOakDark', 0.36, 0, s * 0.26, { edge: 0.018, grain: 'y', lean: [-0.09, -s * 0.05] });
    c.stud([wx, wr, s * 0.215], [0, 0, s], 0.035, 'setIronLit');
  }
  c.board(0.06, 0.06, 0.48, 'castleOak', 0.33, 0.16, 0, { edge: 0, grain: 'z' });
  // The flared tub: three boards a side, iron on the corners.
  const T = { y0: 0.4, y1: 0.83, x0: [-0.36, -0.6], x1: [0.34, 0.5], z: [0.24, 0.38] } as const;
  const at = (k: number): { y: number; a: number; b: number; z: number } => ({ y: mix(T.y0, T.y1, k), a: mix(T.x0[0], T.x0[1], k), b: mix(T.x1[0], T.x1[1], k), z: mix(T.z[0], T.z[1], k) });
  const th = 0.045;
  c.board(0.7, 0.05, 0.48, 'setOakDark', -0.01, T.y0 - 0.01, 0, { edge: 0 });
  for (let i = 0; i < 3; i++) {
    const [p, q] = [at(i / 3), at((i + 1) / 3)];
    const [l, h] = [p.y + 0.004, q.y - 0.004];
    for (const s of [-1, 1]) block(c, [[p.a, l, s * p.z], [p.b, l, s * p.z], [p.b, l, s * (p.z - th)], [p.a, l, s * (p.z - th)]], [[q.a, h, s * q.z], [q.b, h, s * q.z], [q.b, h, s * (q.z - th)], [q.a, h, s * (q.z - th)]], (['vatOak', 'setOakLit', 'vatOak'] as const)[i]!);
    for (const [u, v, d] of [[p.a, q.a, th], [p.b, q.b, -th]] as const) block(c, [[u, l, p.z - th], [u + d, l, p.z - th], [u + d, l, th - p.z], [u, l, th - p.z]], [[v, h, q.z - th], [v + d, h, q.z - th], [v + d, h, th - q.z], [v, h, th - q.z]], (['setOakLit', 'vatOak', 'setOakLit'] as const)[i]!);
  }
  const [lo, hi] = [at(-0.02), at(1.02)];
  const [W, t] = [0.095, 0.014];
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const [x0, x1] = e < 0 ? [lo.a - t, hi.a - t] : [lo.b + t, hi.b + t];
    const strap = (x: number, h: { y: number; z: number }): [V3, V3, V3, V3] => [[x, h.y, s * (h.z + t)], [x - e * W, h.y, s * (h.z + t)], [x - e * W, h.y, s * (h.z - 0.01)], [x, h.y, s * (h.z - 0.01)]];
    const end = (x: number, h: { y: number; z: number }): [V3, V3, V3, V3] => [[x, h.y, s * (h.z + t)], [x, h.y, s * (h.z - W)], [x - e * 0.024, h.y, s * (h.z - W)], [x - e * 0.024, h.y, s * (h.z + t)]];
    block(c, strap(x0, lo), strap(x1, hi), 'setIron', true);
    block(c, end(x0, lo), end(x1, hi), 'setIron', true);
    for (const k of [0.2, 0.82]) {
      const p = at(k);
      const x = (e < 0 ? p.a : p.b);
      c.stud([x - e * 0.035, p.y, s * (p.z + t)], [0, -0.3, s], 0.022, 'setIronLit');
      c.stud([x + e * t, p.y, s * (p.z - 0.045)], [e, -0.4, 0], 0.022, 'setIronLit');
    }
  }
  // Earth, turnips, carrots.
  skin(g, (u, v) => { const a = -u * TAU; const r = Math.sin((v * Math.PI) / 2); const box = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.75; return [-0.05 + Math.cos(a) * (1 - v) * box * 0.5, 0.775 + r * 0.075 + noise(Math.round(u * 12) % 12 + v * 9) * 0.02 * (v < 1 ? 1 : 0), Math.sin(a) * (1 - v) * box * 0.325]; }, 12, 3, () => 'soil');
  turnip(c, -0.4, 0.885, 0.13, 0.115, [0.25, 0, 0.15], 0.2);
  turnip(c, -0.33, 0.885, -0.15, 0.11, [-0.25, 0, 0.1], 0.9);
  turnip(c, -0.13, 0.9, 0.06, 0.12, [0.1, 0, -0.05], 1.4);
  turnip(c, 0.07, 0.885, -0.15, 0.11, [-0.2, 0, -0.15], 0.5);
  for (const [x, z, a] of [[0.13, 0.17, 0.3], [0.3, 0.09, 0.1], [0.32, -0.13, -0.25]] as const) c.at([x, 0.86, z], [0, a, -0.95], 1, () => {
    c.turn([[0, -0.17], [0.04, -0.08], [0.066, 0.05], [0.058, 0.1], [0, 0.12]], 8, 'carrot');
    for (const k of [-1, 0, 1]) aim(c, [0, 0.11, 0], [-1, 0.2, k * 0.3], [0.35, 1, k * 0.7], 1, () => pointedLeaf(c, 0.13, 0.065, k ? 'leaf' : 'roseLeaf'));
  });
  c.finish(g);
}

// ---------- 4. the rain barrel (1 x 1) ----------

const BARREL: readonly (readonly [number, number])[] = [[0.33, 0], [0.385, 0.18], [0.428, 0.43], [0.434, 0.58], [0.412, 0.81], [0.355, 1.04]];
const barrelR = (y: number): number => { const i = Math.max(1, BARREL.findIndex((p) => p[1] >= y)); const [a, b] = [BARREL[i - 1]!, BARREL[i]!]; return mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])); };
export function rainBarrelCraft(g: THREE.Group): void {
  const c = new Craft();
  const [n, Z, Y] = [18, -0.045, 0.13];
  for (const s of [-1, 1]) c.board(0.2, 0.15, 0.68, 'castleOakDark', s * 0.24, 0, Z, { edge: 0.025, grain: 'z' });
  c.at([0, Y, Z], [0, 0, 0], 1, () => {
    c.turn([[0, 0], ...BARREL, [0.365, 1.11], [0.3, 1.11], [0.295, 1.03], [0, 1.03]], n, 'graveOakLit', 0, 0, 0, { staves: true, tones: ['graveOakDark', undefined, undefined, undefined, undefined, undefined, 'castleOak', 'castleOakLit', 'castleOakDark', 'pool'] });
    for (const y of [0.05, 0.38, 0.87]) {
      const [r0, r1] = [barrelR(y), barrelR(y + 0.1)];
      c.band(r0, y, y + 0.1, 0.02, n, 'setIron', 0, 0, 0, r1);
      const r = ((r0 + r1) / 2 + 0.02) * Math.cos(Math.PI / n);
      for (let i = 0; i < 9; i++) { const a = ((i * 2) / n) * TAU; c.stud([Math.cos(a) * r, y + 0.05, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], 0.024, 'setIronLit'); }
    }
    // A lily leaf and its flower on the water.
    c.at([-0.07, 1.04, -0.02], [0, 0.6, 0], 1, () => {
      const s = new Soup();
      const p = (i: number): V3 => { const a = 0.25 + (i / 10) * (TAU - 0.5); return [Math.cos(a) * 0.15, 0.004 + (i % 2) * 0.004, -Math.sin(a) * 0.15]; };
      for (let i = 0; i < 10; i++) s.tri([0, 0.002, 0], p(i), p(i + 1), i % 2 ? 'leaf' : 'roseLeaf');
      c.shape(s.geo(), 'leaf', 0, 0, 0, undefined, true);
    });
    for (const [m, len, up] of [[7, 0.1, 0.55], [5, 0.075, 1.6]] as const) for (let i = 0; i < m; i++) { const a = (i / m) * TAU; aim(c, [0.05 + Math.cos(a) * 0.012, 1.052, 0.02 + Math.sin(a) * 0.012], [-Math.cos(a) * up, 1, -Math.sin(a) * up], [Math.cos(a), up, Math.sin(a)], 1, () => pointedLeaf(c, len, 0.055, 'foam')); }
    c.turn([[0.026, 0], [0.02, 0.03], [0, 0.035]], 7, 'sun', 0.05, 1.05, 0.02, { trim: true });
    // The tin ladle over the rim.
    c.at([0.2, 0, 0.27], [0, 0.63, 0], 1, () => {
      c.tube([[0, 1.04, -0.075], [0, 1.13, -0.05], [0, 1.14, 0.02], [0, 1.07, 0.055], [0, 0.8, 0.1]], 0.02, 'silver', 5);
      c.turn([[0, -0.045], [0.05, -0.03], [0.078, 0.02], [0.064, 0.02], [0.04, -0.012], [0, -0.022]], 10, 'silver', 0, 0.74, 0.118, { rot: [1.25, 0, 0] });
    });
  });
  // The tap and the pail under it.
  c.turn([[0.055, 0], [0.055, 0.025], [0.034, 0.03], [0.034, 0.07]], 10, 'gold', 0, 0.5, 0.36, { rot: [Math.PI / 2, 0, 0] });
  c.tube([[0, 0.5, 0.39], [0, 0.505, 0.42], [0, 0.48, 0.448], [0, 0.415, 0.452]], 0.036, 'gold', 8);
  c.turn([[0.018, 0], [0.018, 0.07], [0.028, 0.075], [0.028, 0.105], [0, 0.11]], 8, 'gold', 0, 0.52, 0.41);
  c.board(0.17, 0.034, 0.036, 'goldLit', 0, 0.595, 0.41, { edge: 0.012 });
  for (const s of [-1, 1]) c.turn([[0, 0], [0.026, 0.012], [0.026, 0.034], [0, 0.046]], 7, 'goldLit', s * 0.09, 0.589, 0.41);
  pail(c, 0.108, 0.21, 0, 0.385);
  c.finish(g);
}

// ---------- 5. the hay cart (2 x 1) ----------

export function hayCartCraft(g: THREE.Group): void {
  const c = new Craft();
  const X = -0.22;
  for (const s of [-1, 1]) c.at([X, 0.375, s * 0.42], [0, 0, 0], 1, () => spokedWheel(c, 0.375, 0.085, 8, 20));
  c.turn([[0.035, -0.4], [0.035, 0.4]], 7, 'setIron', X, 0.375, 0, { rot: [Math.PI / 2, 0, 0] });
  // The bed, two rails on four corner stakes, a rail at both ends.
  for (let i = 0; i < 4; i++) c.board(1.24, 0.08, 0.166, OAKS[i]!, X, 0.44, (i - 1.5) * 0.17, { edge: 0, grain: 'x' });
  const [x0, x1, z] = [X - 0.61, X + 0.61, 0.325];
  for (const x of [x0, x1]) for (const s of [-1, 1]) c.board(0.115, 0.52, 0.1, 'castleOakDark', x, 0.4, s * z, { edge: 0.02, grain: 'y' });
  for (const [k, y] of [0.56, 0.74].entries()) {
    for (const s of [-1, 1]) c.board(1.24, 0.115, 0.05, k ? 'castleOakLit' : 'castleOak', X, y, s * (z + 0.02), { edge: 0 });
    for (const x of [x0, x1]) c.board(0.05, 0.115, 0.6, k ? 'castleOak' : 'castleOakLit', x + Math.sign(x - X) * 0.02, y, 0, { edge: 0, grain: 'z' });
  }
  // Two bent shafts to the right on their props.
  for (const s of [-1, 1]) {
    const S = s * 0.24;
    c.beam([0.1, 0.4, S], [0.6, 0.43, S], 0.085, 0.075, 'castleOakDark', { edge: 0 });
    c.beam([0.58, 0.428, S], [0.77, 0.505, S], 0.083, 0.073, 'castleOakDark', { edge: 0 });
    c.beam([0.75, 0.5, S], [0.96, 0.47, S], 0.08, 0.07, 'castleOak', { edge: 0.016 });
    c.board(0.09, 0.43, 0.085, 'castleOak', 0.58, 0, S, { edge: 0.014, grain: 'y' });
  }
  c.board(0.055, 0.055, 0.44, 'castleOakDark', 0.58, 0.18, 0, { edge: 0, grain: 'z' });
  // The hay: a round loaf under rows of clumps that hang over each other and over the rails.
  const [H, hx, hz, y0] = [0.6, 0.64, 0.302, 0.8];
  const on = (a: number, v: number, puff = 0): V3 => { const r = Math.cos((v * Math.PI) / 2) ** 0.7 + puff; const q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** -0.45; return [X + Math.cos(a) * r * hx * q, y0 + Math.sin((v * Math.PI) / 2) ** 0.9 * H + puff * 0.5, Math.sin(a) * r * hz * q]; };
  c.finish(g);
  const h = new Craft(0, 0);
  const s = new Soup();
  for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) {
    const [a, b] = [(i / 14) * TAU, ((i + 1) / 14) * TAU];
    const [v, w] = [j / 4 - 0.04, (j + 1) / 4];
    const lim = (k: number): number => Math.max(0, Math.min(1, k));
    s.quad(on(a, lim(v)), on(a, lim(w)), on(b, lim(w)), on(b, lim(v)), 'hayDark');
  }
  h.shape(s.geo(), 'hayDark');
  const clumps = [[16, 0.2, 0.34], [15, 0.42, 0.34], [12, 0.62, 0.32], [8, 0.8, 0.3], [5, 0.95, 0.26]] as const;
  clumps.forEach(([m, v, len], row) => {
    for (let i = 0; i < m; i++) {
      const a = ((i + (row % 2) * 0.5) / m) * TAU + (noise(i + row * 20) - 0.5) * 0.12;
      const p = new THREE.Vector3(...on(a, v, 0.015));
      const low = new THREE.Vector3(...on(a, Math.max(0, v - 0.3), 0.055));
      if (row === 0) low.y -= 0.12;
      const down = low.sub(p).normalize();
      const o = new THREE.Vector3(Math.cos(a) / hx, 0, Math.sin(a) / hz).normalize().multiplyScalar(Math.cos((v * Math.PI) / 2));
      o.y = Math.sin((v * Math.PI) / 2) + 0.1;
      const l = len * (0.88 + noise(i * 3 + row) * 0.26);
      const wide = 0.088 + noise(i + row * 5) * 0.022;
      const tone: Tone = (['hay', 'hayLit', 'hay', 'hayLit', 'hayPale'] as const)[(i * 2 + row) % 5]!;
      aim(h, p.toArray() as unknown as V3, o.toArray() as unknown as V3, down.toArray() as unknown as V3, 1, () => {
        const t = new Soup();
        const [ra, rb, m1, le, ri, tip]: V3[] = [[-wide * 0.75, 0, 0], [wide * 0.75, 0, 0], [0, l * 0.45, 0.05], [-wide, l * 0.6, 0.004], [wide, l * 0.6, 0.004], [0, l, 0.012]];
        const n = (x: number, y: number): V3 => new THREE.Vector3(x, y, 1).normalize().toArray() as unknown as V3;
        const [A, B, M, L, R, T] = [n(-0.5, -0.4), n(0.5, -0.4), n(0, 0), n(-0.75, 0.1), n(0.75, 0.1), n(0, 0.6)];
        t.tri(ra!, rb!, m1!, tone, [0.72, 0.72, 1.02], [A, B, M]).tri(rb!, ri!, m1!, tone, [0.72, 0.84, 1.02], [B, R, M]).tri(ri!, tip!, m1!, tone, [0.84, 1, 1.02], [R, T, M]).tri(tip!, le!, m1!, tone, [1.06, 0.92, 1.1], [T, L, M]).tri(le!, ra!, m1!, tone, [0.92, 0.78, 1.1], [L, A, M]);
        h.shape(t.geo(), tone, 0, 0, 0, undefined, true);
      });
    }
  });
  // Two ropes over the load, tied to the rails.
  for (const x of [X - 0.32, X + 0.3]) h.tube(Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * Math.PI; const k = Math.sin(a); return [x, i % 12 ? 0.86 + k ** 0.62 * 0.6 : 0.7, Math.cos(a) * (i % 12 ? 0.41 : 0.385)]; }), 0.024, 'reedPale', 6);
  // The fork stands in the load.
  h.at([X + 0.42, 1.0, 0.05], [0.06, 0, -0.26], 1, () => {
    h.turn([[0.026, 0], [0.026, 0.42], [0.034, 0.43], [0.034, 0.49], [0, 0.5]], 7, 'castleOakDark');
    h.tube([[-0.085, 0.68, 0], [-0.085, 0.55, 0], [-0.05, 0.5, 0], [0.05, 0.5, 0], [0.085, 0.55, 0], [0.085, 0.68, 0]], 0.019, 'ironPale', 5);
    h.tube([[0, 0.48, 0], [0, 0.69, 0]], 0.019, 'ironPale', 5);
  });
  h.finish(g);
}
