// CROPS AFTER THE SHEETS (25 Dec 2026, Bladen/gewas3d.png and gewas3d-2.png): all twenty crops in FOUR looks (sprout, small = young, half = half grown,
// full = ripe). Sizes are read off the sheet in CELLS (1 = one soil tile, y 0 = the soil) and drawn SIZE of that, so a ripe crop keeps the
// old footprint. Each piece is a small indexed mesh with smooth normals and a colour PER CORNER (leaf: pale rib to darker edge; root: its own
// bands), so <= 200 triangles still read round. Roots are open underneath: they stand in the soil. No fixed light is baked, only a darker
// foot: plants get a random yaw, so fruit hangs on more than one side. Draws only: no rules.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import type { Soup } from '../nature/foliage.ts';

export type SheetStage = 'sprout' | 'small' | 'half' | 'full';
export type Vec = readonly [number, number, number];
export type Col = THREE.Color;

export const col = (a: PaletteName, b: PaletteName = a, k = 0): Col => new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), k);
export const mix = (a: Col, b: Col, k: number): Col => a.clone().lerp(b, Math.min(1, Math.max(0, k)));
/** The same tone darker (k < 1). */
const dim = (c: Col, k: number): Col => c.clone().multiplyScalar(k);
export const ring = (i: number, n: number, off = 0): number => (i / n) * Math.PI * 2 + off;

/** Collects the pieces of one crop into a plain triangle list. */
export class Skin {
  readonly soup: Soup = { pos: [], nrm: [], col: [] };
  /** The glowing part of a ripe rare crop (its own mesh). */
  readonly glow: Soup = { pos: [], nrm: [], col: [] };
  /** One piece: corners, their colours and triangles. Normals are smoothed inside the piece, or given (leaves: puffy whatever their folds). */
  piece(v: readonly Vec[], c: readonly Col[], tris: readonly number[], nrm?: readonly Vec[], to = this.soup): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
    g.setIndex([...tris]);
    g.computeVertexNormals();
    const n = g.getAttribute('normal');
    for (const i of tris) {
      const p = v[i]!;
      const foot = 0.66 + 0.34 * THREE.MathUtils.smoothstep(p[1], -0.02, 0.26);
      to.pos.push(...p);
      to.nrm.push(...(nrm ? nrm[i]! : [n.getX(i), n.getY(i), n.getZ(i)]));
      to.col.push(c[i]!.r * foot, c[i]!.g * foot, c[i]!.b * foot);
    }
    g.dispose();
  }
}

// ---------- leaves ----------
export interface Tone { base: Col; rib: Col; edge: Col }
/** A fuller, warmer leaf green between the palette's own. */
const leafy = (a: PaletteName, b: PaletteName, k: number, warm = 0.12, light = -0.03): Col => mix(col(a, b, k), col('gold'), warm).offsetHSL(0, 0.12, light);
const FRESH: Tone = { base: leafy('green', 'lime', 0.4), rib: leafy('lime', 'butter', 0.2), edge: leafy('green', 'lime', 0.6) };
const TURNIP_LEAF: Tone = { base: leafy('lime', 'butter', 0.1), rib: leafy('lime', 'butter', 0.12), edge: leafy('green', 'lime', 0.22) };
const CARROT_LEAF: Tone = { base: leafy('green', 'lime', 0.35), rib: leafy('lime', 'butter', 0.12), edge: leafy('green', 'lime', 0.6, 0.16) };
const GRASS: Tone = { base: leafy('green', 'lime', 0.4, 0.16), rib: leafy('lime', 'butter', 0.25), edge: leafy('green', 'lime', 0.5, 0.18) };
const TUBE: Tone = { base: leafy('lime', 'green', 0.2), rib: leafy('lime', 'green', 0.3, 0.08), edge: leafy('forest', 'green', 0.85, 0.06) };
export const VINE: Tone = { base: leafy('green', 'lime', 0.2), rib: leafy('lime', 'green', 0.35), edge: leafy('forest', 'green', 0.85) };
const POTATO_LEAF: Tone = { base: leafy('forest', 'green', 0.6, 0.06), rib: leafy('lime', 'green', 0.35), edge: leafy('forest', 'green', 0.9) };
const POTATO_TOP: Tone = { base: leafy('green', 'lime', 0.1), rib: leafy('lime', 'butter', 0.05), edge: leafy('green', 'lime', 0.3) };
const CABBAGE_OUT: Tone = { base: leafy('lime', 'butter', 0.35), rib: leafy('lime', 'butter', 0.12), edge: leafy('green', 'lime', 0.14, 0.05) };
const CABBAGE_IN: Tone = { base: leafy('green', 'lime', 0.4), rib: leafy('lime', 'butter', 0.3), edge: leafy('green', 'lime', 0.7) };
export const BEET_LEAF: Tone = { base: leafy('green', 'lime', 0.3), rib: leafy('green', 'lime', 0.7), edge: leafy('green', 'lime', 0.25) };
const BROAD: Tone = { base: leafy('green', 'lime', 0.15), rib: leafy('lime', 'green', 0.3), edge: leafy('green', 'lime', 0.05, 0.08) };
export const BRAMBLE: Tone = { base: leafy('green', 'lime', 0.1), rib: leafy('lime', 'green', 0.4), edge: leafy('green', 'lime', 0.12) };
const HONEY_LEAF: Tone = { base: leafy('lime', 'butter', 0.25), rib: leafy('lime', 'butter', 0.15), edge: leafy('green', 'lime', 0.42) };
const LEEK_LEAF: Tone = { base: leafy('lime', 'butter', 0.35), rib: leafy('green', 'lime', 0.45, 0.05), edge: leafy('forest', 'green', 0.75, 0.03) };

/** Outlines: [place along the leaf 0..1, half width 0..1] from the stalk to just before the tip. */
export type Outline = readonly (readonly [number, number])[];
const OVAL: Outline = [[0.08, 0.26], [0.3, 0.82], [0.55, 1], [0.8, 0.86], [0.96, 0.44]];
/** Turnip: a narrow foot, a wide scalloped head. */
const PADDLE: Outline = [[0.1, 0.17], [0.34, 0.56], [0.42, 0.52], [0.62, 1], [0.7, 0.9], [0.88, 0.88], [0.98, 0.42]];
/** Carrot: three round fingers a side. */
const LACE: Outline = [[0.24, 0.16], [0.42, 0.95], [0.52, 0.85], [0.5, 0.3], [0.7, 1], [0.8, 0.8], [0.76, 0.32], [0.95, 0.5]];
const BLADE: Outline = [[0.05, 0.7], [0.5, 1]];
const STRAP: Outline = [[0.05, 0.85], [0.4, 1], [0.8, 0.86], [0.96, 0.4]];
const POINTED: Outline = [[0.24, 0.8], [0.5, 1], [0.8, 0.6]];
/** Pumpkin: a broad leaf with five lobes. */
export const LOBED: Outline = [[-0.08, 0.5], [0.18, 1], [0.36, 0.98], [0.42, 0.78], [0.68, 0.98], [0.82, 0.78], [0.86, 0.4]];
export const FRILL: Outline = [[0.04, 0.5], [0.3, 0.9], [0.56, 1], [0.8, 0.9], [0.97, 0.5]];
const ROUND: Outline = [[0.08, 0.5], [0.28, 0.98], [0.42, 0.9], [0.66, 1], [0.8, 0.84], [0.97, 0.46]];

export interface Leaf { at?: Vec; yaw: number; lean: number; len: number; w: number; curl?: number; cup?: number; rib?: readonly number[]; vein?: Col; face?: number }
/** One leaf: it leaves `at` leaning `lean` from upright toward `yaw`, bends `curl` further out over its length; its edges lift by `cup`.
 *  `face` < 1 turns the light on it sideways: a leaf seen from below (a cabbage wrap) is not left dark. */
export function leaf(s: Skin, line: Outline, tone: Tone, o: Leaf): void {
  const [ax, ay, az] = o.at ?? [0, 0, 0];
  const curl = o.curl ?? 0.7;
  const cup = o.cup ?? 0.3;
  const [c, z] = [Math.cos(o.yaw), Math.sin(o.yaw)];
  const spine = (t: number): { r: number; y: number; a: number } => {
    let [r, y] = [0, 0];
    for (let i = 0; i < 12; i++) {
      const a = o.lean + curl * t * ((i + 0.5) / 12);
      r += (Math.sin(a) * t * o.len) / 12;
      y += (Math.cos(a) * t * o.len) / 12;
    }
    return { r, y, a: o.lean + curl * t };
  };
  const at = (t: number, side: number): Vec => {
    const p = spine(t);
    const lift = Math.abs(side) * cup;
    const r = p.r - Math.cos(p.a) * lift * o.w;
    const y = p.y + Math.sin(p.a) * lift * o.w;
    return [ax + c * r - z * side * o.w, ay + y, az + z * r + c * side * o.w];
  };
  /** Round like a cushion: straight up on the rib, leaning out at the edge. */
  const puff = (t: number, side: number): Vec => {
    const p = spine(Math.max(0, t));
    const [u, w] = [Math.cos(side * 0.75), Math.sin(side * 0.75)];
    const [x, y, d] = [-c * Math.cos(p.a) * u - z * w, Math.sin(p.a) * u * (o.face ?? 0.5), -z * Math.cos(p.a) * u + c * w];
    const l = Math.hypot(x, y, d) || 1;
    return [x / l, y / l, d / l];
  };
  const ribs = [0, ...(o.rib ?? [0.4, 0.75]), 1];
  const v: Vec[] = ribs.map((t) => at(t, 0));
  const nrm: Vec[] = ribs.map((t) => puff(t, 0));
  const k: Col[] = ribs.map((t) => mix(tone.base, tone.rib, t / 0.4));
  const tris: number[] = [];
  for (const side of [-1, 1]) {
    const first = v.length;
    for (const [t, w] of line) {
      v.push(at(t, side * w));
      nrm.push(puff(t, side * w));
      k.push(mix(mix(tone.base, tone.edge, t / 0.3), tone.rib, t > 0.8 ? 0.25 : 0));
    }
    const edge = [0, ...line.map((_, i) => first + i), ribs.length - 1];
    const place = [0, ...line.map((e) => e[0]), 1];
    const add = (a: number, b: number, d: number): void => { tris.push(...(side > 0 ? [a, b, d] : [a, d, b])); };
    let [i, j] = [0, 0];
    while (i < ribs.length - 1 || j < edge.length - 1) {
      const stepEdge = j < edge.length - 1 && (i >= ribs.length - 1 || place[j + 1]! <= ribs[i + 1]!);
      if (stepEdge) {
        if (edge[j] !== i && edge[j + 1] !== i) add(i, edge[j]!, edge[j + 1]!);
        j++;
      } else {
        if (edge[j] !== i && edge[j] !== i + 1) add(i, edge[j]!, i + 1);
        i++;
      }
    }
  }
  s.piece(v, k, tris, nrm);
  if (o.vein) {
    // a coloured midrib, a hair above the blade
    const [q, m] = [at(0.45, 0), puff(0.45, 0)];
    const lift = (p: Vec, w: number, h: number): Vec => [p[0] - z * w + m[0] * h, p[1] + m[1] * h, p[2] + c * w + m[2] * h];
    s.piece([lift(at(0, 0), -0.02, 0.006), lift(at(0, 0), 0.02, 0.006), lift(q, -0.013, 0.012), lift(q, 0.013, 0.012), lift(at(0.85, 0), 0, 0.012)], Array<Col>(5).fill(o.vein), [0, 1, 2, 1, 3, 2, 2, 3, 4], [m, m, m, m, m]);
  }
}

// ---------- roots, stalks ----------
/** A turned body from the bottom ring up, `n` sides. rad / lift bend a ring per side (ribs, a ragged colour edge); round = the height of a ball's middle: lit as that ball. A radius of 0 closes it. */
export function turned(s: Skin, prof: readonly (readonly [number, number])[], n: number, paint: (row: number, side: number) => Col, o: { x?: number; z?: number; rad?: (row: number, side: number) => number; lift?: (row: number, side: number) => number; yaw?: number; round?: number } = {}): void {
  const v: Vec[] = [];
  const k: Col[] = [];
  const rows: number[][] = [];
  prof.forEach(([r, y], row) => {
    const ids: number[] = [];
    for (let i = 0; i < (r === 0 ? 1 : n); i++) {
      const a = ring(i, n, o.yaw ?? 0);
      const rr = r * (o.rad?.(row, i) ?? 1);
      ids.push(v.length);
      v.push([(o.x ?? 0) + Math.cos(a) * rr, y + (o.lift?.(row, i) ?? 0), (o.z ?? 0) + Math.sin(a) * rr]);
      k.push(paint(row, i));
    }
    rows.push(ids);
  });
  const tris: number[] = [];
  for (let r = 0; r + 1 < rows.length; r++) {
    const [lo, up] = [rows[r]!, rows[r + 1]!];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (lo.length > 1) tris.push(lo[i]!, up[i % up.length]!, lo[j]!);
      if (up.length > 1) tris.push(lo[j % lo.length]!, up[i]!, up[j]!);
    }
  }
  const c = new THREE.Vector3(o.x ?? 0, o.round ?? 0, o.z ?? 0);
  s.piece(v, k, tris, o.round === undefined ? undefined : v.map((p) => { const q = new THREE.Vector3(...p).sub(c).normalize(); return [q.x, q.y, q.z] as const; }));
}

/** A bent stalk through `pts`, radius r0 to r1 (0 = a pointed end), open at the foot. */
export function stalk(s: Skin, pts: readonly Vec[], r0: number, r1: number, a: Col, b: Col = a, n = 3): void {
  const P = pts.map((p) => new THREE.Vector3(...p));
  const v: Vec[] = [];
  const k: Col[] = [];
  const last = P.length - 1;
  let side = new THREE.Vector3(0.31, 0.12, 0.94);
  P.forEach((p, i) => {
    const d = P[Math.min(last, i + 1)]!.clone().sub(P[Math.max(0, i - 1)]!).normalize();
    side = side.clone().addScaledVector(d, -side.dot(d)).normalize();
    const up = d.clone().cross(side);
    const r = r0 + (r1 - r0) * (i / last);
    for (let j = 0; j < (r === 0 ? 1 : n); j++) {
      const q = p.clone().addScaledVector(side, Math.cos(ring(j, n)) * r).addScaledVector(up, Math.sin(ring(j, n)) * r);
      v.push([q.x, q.y, q.z]);
      k.push(mix(a, b, i / last));
    }
  });
  const tris: number[] = [];
  for (let i = 0; i < last; i++) {
    const point = r1 === 0 && i === last - 1;
    for (let j = 0; j < n; j++) {
      const [a0, a1] = [i * n + j, i * n + ((j + 1) % n)];
      const [b0, b1] = point ? [last * n, last * n] : [a0 + n, a1 + n];
      tris.push(a0, a1, b0);
      if (!point) tris.push(a1, b1, b0);
    }
  }
  s.piece(v, k, tris);
}
/** A point `d` along a lean from upright toward yaw. */
const out = (yaw: number, lean: number, d: number, y = 0): Vec => [Math.cos(yaw) * Math.sin(lean) * d, y + Math.cos(lean) * d, Math.sin(yaw) * Math.sin(lean) * d];

/** An ear of grain: rows of four pointed kernels (a folded diamond each, dark at the foot, pale at the tip) round the top of a straw, every
 *  row between the last, lit as one round ear. */
function ear(s: Skin, foot: Vec, yaw: number, lean: number, len: number, w: number, rows: number, pale: Col, mid: Col, deep: Col): void {
  const up = new THREE.Vector3(...out(yaw, lean, 1));
  const a = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw));
  const b = up.clone().cross(a);
  const ray = (q: number): THREE.Vector3 => a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q));
  const p = (d: number, q: number, r: number): Vec => {
    const v = new THREE.Vector3(...foot).addScaledVector(up, d).addScaledVector(ray(q), r);
    return [v.x, v.y, v.z];
  };
  const lit = (q: number, rise: number): Vec => {
    const v = ray(q).addScaledVector(up, rise).normalize();
    return [v.x, v.y, v.z];
  };
  const step = len / (rows + 1.1);
  for (let r = 0; r < rows; r++) {
    const y = r * step;
    const fat = w * [0.82, 1, 1, 0.95, 0.8, 0.6][Math.round((r * 5) / (rows - 1))]!;
    for (let i = 0; i < 4; i++) {
      const m = ring(i, 4, (r % 2) * (Math.PI / 4));
      const tip = r === rows - 1 ? 0.2 : 1.12;
      s.piece([p(y - step * 0.2, m, fat * 0.45), p(y + step * 0.95, m - 0.8, fat * 0.8), p(y + step * 0.95, m + 0.8, fat * 0.8), p(y + step * 2.1, m, fat * tip)],
        [deep, mid, mid, pale], [0, 3, 1, 0, 2, 3], [lit(m, 0), lit(m - 0.8, 0.2), lit(m + 0.8, 0.2), lit(m, 0.5)]);
    }
  }
}

// ---------- seedlings ----------
function pair(s: Skin, stem: Col, w: number, len: number, yaw = -0.78, tone = FRESH, line = OVAL): void {
  stalk(s, [[0, -0.02, 0], [0, 0.12, 0]], 0.03, 0.024, stem, stem, 4);
  for (const i of [0, 1]) leaf(s, line, tone, { at: [0, 0.1, 0], yaw: yaw + i * Math.PI, lean: 0.72, curl: 0.6, len: len * (1 - i * 0.08), w, cup: 0.25 });
}
/** Grass blades from one foot; every blade its own lean and length. */
function blades(s: Skin, tone: Tone, n: number, len: number, w: number, lean: number, curl: number, off = 0.3, line = BLADE): void {
  for (let i = 0; i < n; i++) {
    const near = i % 2;
    const yaw = ring(i, n, off);
    leaf(s, line, tone, { at: [Math.cos(yaw) * 0.025, -0.01, Math.sin(yaw) * 0.025], yaw, lean: lean * (near ? 0.45 : 1), curl: curl * (near ? 0.6 : 1), len: len * (near ? 1.08 : 0.94), w, cup: 0.3, rib: [0.5] });
  }
}

// ---------- the crops ----------
const PURPLE = col('orchid', 'plum', 0.3).offsetHSL(0, 0.08, 0);
const PURPLE_TOP = col('orchid', 'plum', 0.05).offsetHSL(0, 0.06, 0);
const IVORY = col('white', 'cream', 0.55);
function turnipRoot(s: Skin, r: number): void {
  const n = 10;
  const prof = [[0.86, 0.02], [1, 0.36], [0.95, 0.66], [0.95, 0.66], [0.62, 1], [0, 1.1]].map(([a, y]) => [a! * r, y! * r] as const);
  const rag = (row: number, i: number): number => (row === 2 || row === 3 ? (i % 2 ? 0.1 : -0.12) * r : 0);
  // two pieces share the ragged line, so the purple ends sharp on the white
  turned(s, prof.slice(0, 3), n, (row) => (row === 0 ? col('cream') : IVORY), { lift: rag });
  turned(s, prof.slice(3), n, (row) => (row === 0 ? PURPLE : PURPLE_TOP), { lift: (row, i) => rag(row + 3, i) });
}
function paddles(s: Skin, n: number, y: number, len: number, w: number, off = 0.25): void {
  for (let i = 0; i < n; i++) {
    const inner = i % 2;
    leaf(s, PADDLE, TURNIP_LEAF, { at: [0, y, 0], yaw: ring(i, n, off), lean: inner ? 0.28 : 0.66, curl: inner ? 0.75 : 1.05, len: len * (inner ? 1.08 : 1), w, cup: 0.12, rib: [0.6] });
  }
}

const ORANGE = col('orange', 'gold', 0.06);
function carrotRoot(s: Skin, r: number): void {
  const groove = dim(col('orange', 'rust', 0.45), 0.95);
  turned(s, [[r * 0.93, 0], [r, r * 0.42], [r * 0.9, r * 0.78], [r * 0.5, r * 0.98], [0, r * 0.94]], 10, (row, i) => (row === 1 && i % 5 < 2 ? groove : row >= 3 ? col('orange', 'gold', 0.3) : ORANGE));
}
function lace(s: Skin, n: number, y: number, len: number, w: number, lean = 0.62): void {
  for (let i = 0; i < n; i++) {
    const inner = i % 2;
    leaf(s, LACE, CARROT_LEAF, { at: [0, y, 0], yaw: ring(i, n, 0.2), lean: lean * (inner ? 0.42 : 1), curl: inner ? 0.35 : 0.75, len: len * (inner ? 1.02 : 1), w, cup: 0.12, rib: [0.5] });
  }
}

function leek(s: Skin, r: number, h: number, len: number, w: number, n: number, top: number): void {
  const white = col('white', 'cream', 0.35);
  const pale = col('lime', 'butter', 0.62);
  turned(s, [[r * 1.12, -0.01], [r * 0.92, h * 0.4], [r * 0.95, h * 0.72], [r * 1.2, h]], 8, (row) => (row === 0 ? white : row === 1 ? mix(white, pale, 0.2) : row === 2 ? pale : col('lime', 'green', 0.35)));
  // the cut heart
  turned(s, [[r * 0.62, h * 0.8], [r * 0.7, top], [r * 0.45, top], [0, top - 0.04]], 6, (row) => (row === 0 ? col('lime', 'green', 0.4) : row === 1 ? col('green', 'forest', 0.35) : col('green', 'lime', 0.55)));
  for (let i = 0; i < n; i++) {
    const yaw = ring(i, n, 0.2);
    const low = i % 2;
    leaf(s, STRAP, LEEK_LEAF, { at: [Math.cos(yaw) * r * 0.62, h * (low ? 0.7 : 0.82), Math.sin(yaw) * r * 0.62], yaw, lean: low ? 0.42 : 0.16, curl: low ? 1.0 : 1.1, len: len * (low ? 0.95 : 1), w, cup: 0.25, rib: [0.45, 0.8] });
  }
}

const RIPE_EAR = [col('gold', 'butter', 0.5), col('gold', 'orange', 0.1), col('orange', 'clay', 0.5)] as const;
const BARLEY_EAR = [col('butter', 'cream', 0.4), col('gold', 'butter', 0.6), col('clay', 'gold', 0.55)] as const;
const GREEN_EAR = [col('lime', 'butter', 0.62), col('lime', 'butter', 0.25), col('green', 'lime', 0.4)] as const;
const STRAW = col('gold', 'clay', 0.3);
const GREEN_STRAW = col('lime', 'green', 0.3);
/** Barley: ears lean far out and nod, each with a beard of long awns. */
function barleyEars(s: Skin, n: number, h: number, tones: readonly [Col, Col, Col], straw: Col, lean: number, size: number): void {
  for (let i = 0; i < n; i++) {
    const yaw = ring(i, n, 0.35);
    const foot = out(yaw, lean, h);
    stalk(s, [[0, 0, 0], foot], 0.024, 0.02, straw);
    const nod = lean + 0.34;
    ear(s, foot, yaw, nod, 0.34 * size, 0.088 * size, 5, ...tones);
    for (const d of [-0.4, 0.4]) {
      const a = out(yaw, nod, 0.2 * size);
      const b = out(yaw + d, nod - 0.12, 0.52 * size);
      const o = (p: Vec, k = 0): Vec => [foot[0] + p[0] - Math.sin(yaw) * k, foot[1] + p[1], foot[2] + p[2] + Math.cos(yaw) * k];
      s.piece([o(a, -0.024), o(a, 0.024), o(b)], [tones[1], tones[1], tones[0]], [0, 1, 2]);
    }
  }
}
/** Wheat: ears stand up close together, long and fat, no beard. */
function wheatEars(s: Skin, n: number, h: number, tones: readonly [Col, Col, Col], straw: Col, size: number): void {
  for (let i = 0; i < n; i++) {
    const yaw = ring(i, n, 0.9);
    const foot = out(yaw, 0.3, h * (1 - i * 0.05));
    stalk(s, [[Math.cos(yaw) * 0.03, 0, Math.sin(yaw) * 0.03], foot], 0.025, 0.02, straw);
    ear(s, foot, yaw, 0.24, 0.44 * size, 0.1 * size, 6, ...tones);
  }
}

/** A ribbed or striped body: every rib its own piece (edge, middle, edge), so the line between two ribs stays sharp. `dent` = how deep the
 *  line lies. */
function ribbed(s: Skin, prof: readonly (readonly [number, number])[], n: number, dent: number, line: Col, face: (rib: number, row: number) => Col, x = 0, z = 0): void {
  for (let i = 0; i < n; i++) {
    const v: Vec[] = [];
    const k: Col[] = [];
    const tris: number[] = [];
    prof.forEach(([r, y], row) => {
      for (const d of r === 0 ? [0] : [-0.5, 0, 0.5]) {
        const a = ring(i + d, n);
        const rr = r * (d ? dent : 1.03);
        v.push([x + Math.cos(a) * rr, y, z + Math.sin(a) * rr]);
        k.push(d ? mix(face(i, row), line, 0.75) : face(i, row));
      }
      if (row === 0) return;
      const lo = (row - 1) * 3;
      const up = row * 3;
      if (r === 0) tris.push(lo, up, lo + 1, lo + 1, up, lo + 2);
      else for (const j of [0, 1]) tris.push(lo + j, up + j, lo + j + 1, lo + j + 1, up + j, up + j + 1);
    });
    s.piece(v, k, tris);
  }
}
function gourd(s: Skin, r: number, skin: Col, light: Col, groove: Col): void {
  ribbed(s, [[r * 0.78, -0.01], [r, r * 0.5], [r * 0.86, r * 0.98], [r * 0.4, r * 1.2], [0, r * 1.12]], 6, 0.84, groove, (_i, row) => (row >= 2 && row < 4 ? light : skin));
}
export const VINE_GREEN = leafy('forest', 'green', 0.85, 0.08);
function vineLeaf(s: Skin, from: Vec, yaw: number, rise: number, len: number, w: number, reach = 0.12, lean = 0.95): void {
  const at: Vec = [from[0] + Math.cos(yaw) * reach, from[1] + rise, from[2] + Math.sin(yaw) * reach];
  stalk(s, [from, at], 0.036, 0.026, VINE_GREEN);
  leaf(s, LOBED, VINE, { at, yaw, lean, curl: 1.15, len, w, cup: -0.12, rib: [0.45], face: 0.8 });
}
/** The curl beside a pumpkin: out of the stem, over the shoulder and round in a spiral. */
function tendril(s: Skin, y: number, r: number, yaw: number, size: number, turns = 7): void {
  const on = (d: number, h: number, side = 0): Vec => [Math.cos(yaw) * d - Math.sin(yaw) * side, h, Math.sin(yaw) * d + Math.cos(yaw) * side];
  const pts: Vec[] = [on(0, y), on(r * 0.35, y + 0.13), on(r * 0.8, y + 0.13)];
  for (let i = 0; i <= turns; i++) {
    const a = 1.0 - i * 0.95;
    const q = size * (1 - i * 0.095);
    pts.push(on(r * 1.1 + Math.cos(a) * q, y * 0.66 + Math.sin(a) * q, 0.03 + i * 0.02));
  }
  stalk(s, pts, 0.046, 0.022, VINE_GREEN, col('green', 'lime', 0.35));
}

/** A leaf lying ON the cabbage's ball: a pale rib and rim, green between, its rounded top `rise` up toward the crown. */
function fold(s: Skin, y: number, r: number, yaw: number, rise: number): void {
  const on = (a: number, up: number, k = 1): Vec => [Math.cos(yaw + a) * Math.cos(up) * r * k, y + Math.sin(up) * r * k * 0.98, Math.sin(yaw + a) * Math.cos(up) * r * k];
  const v = [on(0, -0.7), on(0, 0.35), on(0, rise + 0.12), ...[-1, 1].flatMap((d) => [on(d * 0.72, -0.6), on(d * 0.95, 0.1), on(d * 0.85, rise * 0.62), on(d * 0.42, rise)])];
  const k = [CABBAGE_IN.base, CABBAGE_IN.rib, CABBAGE_IN.rib, ...[0, 1].flatMap(() => [CABBAGE_IN.base, CABBAGE_IN.edge, CABBAGE_IN.edge, CABBAGE_IN.rib])];
  const one = [0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 6, 1, 6, 2];
  const two = one.map((i) => (i < 3 ? i : i + 4));
  const flip = (t: number[]): number[] => t.flatMap((_, i) => (i % 3 ? [] : [t[i]!, t[i + 2]!, t[i + 1]!]));
  const n = v.map((p) => { const q = new THREE.Vector3(p[0], p[1] - y, p[2]).normalize(); return [q.x, q.y, q.z] as const; });
  s.piece(v, k, [...one, ...flip(two)], n);
}
function cabbage(s: Skin, r: number, n: number, len: number, w: number, lean: number): void {
  const y = r * 0.72;
  const pale = leafy('lime', 'butter', 0.36, 0.05);
  const vein = leafy('lime', 'butter', 0.65, 0.05);
  const low = leafy('green', 'lime', 0.6);
  turned(s, [[r * 0.95, y * 0.7], [r, y + r * 0.2], [r * 0.72, y + r * 0.76], [0, y + r]], 9, (row, i) => (row === 0 ? low : row === 3 ? vein : i % 3 === 0 ? vein : pale));
  // four leaves folded over the ball, each a hair further out than the last, then the open wrap
  for (let i = 0; i < 4; i++) fold(s, y, r * (1.05 + (i % 2) * 0.035), ring(i, 4, 0.5), i % 2 ? 0.95 : 0.8);
  for (let i = 0; i < n; i++) {
    const yaw = ring(i, n, 0.3);
    leaf(s, FRILL, CABBAGE_OUT, { at: [Math.cos(yaw) * r * 0.45, 0, Math.sin(yaw) * r * 0.45], yaw, lean: lean + (i % 2) * 0.16, curl: -0.1, len, w, cup: 0.2, rib: [0.5], face: 0.35 });
  }
}

/** A mound of pointed leaves: every tier starts near the middle and hangs out and down over the one below. */
function potatoBush(s: Skin, tiers: readonly (readonly [n: number, y: number, lean: number, len: number, w: number])[], low: Tone = POTATO_LEAF, high: Tone = POTATO_TOP, line = POINTED, stem = VINE_GREEN): void {
  tiers.forEach(([n, y, lean, len, w], r) => {
    for (let i = 0; i < n; i++) {
      const yaw = ring(i, n, r * 0.6 + 0.2);
      const odd = i % 2;
      leaf(s, line, r === tiers.length - 1 ? high : low, { at: out(yaw, 1.2, 0.03, y - odd * 0.03), yaw, lean: lean + odd * 0.12, curl: 1.6, len: len * (1 - odd * 0.08), w, cup: -0.22, rib: [0.5], face: 0.8 });
    }
  });
  stalk(s, [[0, 0, 0], [0, tiers[tiers.length - 1]![1], 0]], 0.05, 0.03, stem);
}
/** Five rounded petals round a yellow heart, facing up and a little out. */
function flower(s: Skin, at: Vec, r: number, yaw: number): void {
  const v: Vec[] = [[at[0], at[1] + r * 0.12, at[2]]];
  const k: Col[] = [col('gold')];
  const tris: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ring(i, 10, yaw);
    const d = i % 2 ? r * 0.55 : r;
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
    v.push([at[0] + x, at[1] + (x * Math.cos(yaw) + z * Math.sin(yaw)) * -0.6 + (i % 2 ? 0 : r * 0.22), at[2] + z]);
    k.push(i % 2 ? col('white', 'rose', 0.3) : col('white'));
    tris.push(0, 1 + ((i + 1) % 10), 1 + i);
  }
  stalk(s, [[at[0] * 0.3, at[1] - 0.2, at[2] * 0.3], at], 0.022, 0, VINE_GREEN);
  s.piece(v, k, tris, v.map(() => [Math.cos(yaw) * 0.4, 0.92, Math.sin(yaw) * 0.4] as const));
}
function tuber(s: Skin, x: number, z: number, r: number, yaw: number): void {
  const n = r < 0.13 ? 6 : 7;
  const skin = col('sand', 'clay', 0.2);
  turned(s, [[r * 0.94, -0.01], [r * 0.96, r * 0.42], [r * 0.6, r * 0.86], [0, r]], n, (row, i) => (row === 3 ? col('sand', 'cream', 0.25) : i === 2 && row === 1 ? col('oak', 'clay', 0.5) : skin), { x, z, yaw, round: 0, rad: (_r, i) => 1 + 0.24 * Math.cos(ring(i, n) * 2) });
}

/** Leaves round one foot, every second one steeper: broad crowns of the pepper, the honey root and the young plants. */
function crown(s: Skin, line: Outline, tone: Tone, n: number, y: number, len: number, w: number, lean = 0.85, curl = 1.0, off = 0.3, vein?: Col): void {
  for (let i = 0; i < n; i++) {
    const inner = i % 2;
    leaf(s, line, tone, { at: [0, y, 0], yaw: ring(i, n, off), lean: lean * (inner ? 0.5 : 1), curl, len: len * (inner ? 0.95 : 1), w, cup: 0.02, rib: [0.5], face: 0.65, vein });
  }
}
/** The side fruit starts on: seen from the front and from the corner of the sheet; the rest is spread round the plant. */
const SHOW = 1.1;
/** Three vine leaves that leave that side of a single fruit open. */
const BEHIND = [2.4, 3.95, 5.5] as const;
const around = (i: number, n: number, d: number): readonly [number, number, number] => [Math.cos(ring(i, n, SHOW)) * d, Math.sin(ring(i, n, SHOW)) * d, ring(i, n, SHOW)];
/** Fat bell peppers on short stalks under the crown. */
function peppers(s: Skin, n: number, d: number, r: number, h: number, foot: number, body: Col, light: Col, line: Col): void {
  for (let i = 0; i < n; i++) {
    const [x, z] = around(i, n, d);
    ribbed(s, [[r * 0.6, foot], [r * 0.9, foot + h * 0.35], [r, foot + h * 0.75], [r * 0.62, foot + h], [0, foot + h * 0.9]], 4, 0.86, line, (_k, row) => (row >= 2 ? light : body), x, z);
    stalk(s, [[x, foot + h * 0.86, z], [x * 0.62, foot + h * 1.35, z * 0.62]], 0.04, 0.03, VINE_GREEN);
  }
}
/** Broad leaves that leave the two fruit sides open: two pairs hang to the sides, two stand up in the middle. */
function sideCrown(s: Skin, y: number, len: number, w: number): void {
  for (const side of [0, Math.PI]) {
    for (const d of [0.95, 2.19]) leaf(s, OVAL, BROAD, { at: [0, y, 0], yaw: SHOW + side + d, lean: 0.95, curl: 1.35, len, w, cup: 0.02, rib: [0.5], face: 0.65 });
    leaf(s, POINTED, BROAD, { at: [0, y, 0], yaw: SHOW + side + 0.5, lean: 0.3, curl: 0.9, len: len * 0.72, w: w * 0.85, cup: 0.02, rib: [0.5], face: 0.65 });
  }
}
/** Raspberries: little knobs come from corners that are light and dark, in and out by turns. */
function raspberry(s: Skin, x: number, y: number, z: number, r: number): void {
  const [hi, lo] = [col('red', 'rose', 0.5), col('crimson', 'red', 0.15)];
  turned(s, [[0, y - r * 1.35], [r * 0.82, y - r * 0.55], [r, y + r * 0.35], [0, y + r]], 6, (row, i) => (row === 3 || row === 0 ? lo : (row + i) % 2 ? hi : lo), { x, z, round: y, yaw: x * 9, rad: (row, i) => ((row + i) % 2 ? 1.04 : 0.97) });
}
function plums(s: Skin, n: number, d: number, y: number, r: number, skin: Col, light: Col): void {
  for (let i = 0; i < n; i++) {
    const [x, z, yaw] = around(i, n, d);
    turned(s, [[0, y - r * 1.1], [r * 0.74, y - r * 0.72], [r, y], [r * 0.72, y + r * 0.7], [0, y + r]], 7, (row) => (row >= 3 ? light : skin), { x, z, yaw, round: y });
  }
}
/** A mushroom: a stem that swells at the foot, pale gills, a round cap (`cap` goes to the glowing mesh when it glows). */
function mushroom(s: Skin, x: number, z: number, h: number, r: number, stem: number, cap: Col, top: Col, n: number, glows = false, spots: readonly (readonly [side: number, row: number, size: number])[] = []): void {
  const [pale, shade] = [col('white', 'cream', 0.5), col('cream', 'sand', 0.25)];
  turned(s, [[stem * 1.18, -0.01], ...(n > 9 ? [[stem * 0.9, h * 0.5] as const] : []), [stem * 0.86, h]], 6, (row) => (row === 0 ? shade : pale), { x, z });
  turned(s, [[0, h * 1.02], [r, h * 0.97]], n, (row) => (row ? col('cream', 'tan', 0.35) : col('sand', 'tan', 0.4)), { x, z });
  const dome: (readonly [number, number])[] = n > 9 ? [[r, h * 0.97], [r * 0.92, h * 0.97 + r * 0.26], [r * 0.56, h * 0.97 + r * 0.54], [0, h * 0.97 + r * 0.66]] : [[r, h * 0.97], [r * 0.78, h * 0.97 + r * 0.4], [0, h * 0.97 + r * 0.66]];
  const v: Vec[] = [];
  const k: Col[] = [];
  const nrm: Vec[] = [];
  dome.forEach(([d, y], row) => {
    for (let i = 0; i < (d ? n : 1); i++) {
      const a = ring(i, n);
      v.push([x + Math.cos(a) * d, y, z + Math.sin(a) * d]);
      k.push(row === 0 ? dim(cap, 0.82) : row === 1 ? cap : top);
      const up = (n > 9 ? [0.2, 0.6, 1.8, 1] : [0.25, 0.9, 1])[row]!;
      const l = Math.hypot(d ? 1 : 0, up);
      nrm.push([(d ? Math.cos(a) : 0) / l, up / l, (d ? Math.sin(a) : 0) / l]);
    }
  });
  const tris: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const last = dome.length - 2;
    for (let row = 0; row < last; row++) tris.push(row * n + i, row * n + n + i, row * n + j, row * n + j, row * n + n + i, row * n + n + j);
    tris.push(last * n + i, last * n + n, last * n + j);
  }
  s.piece(v, k, tris, nrm, glows ? s.glow : s.soup);
  // pale spots: a diamond flat on one side of the cap, a hair in front of it
  for (const [i, row, size] of spots) {
    const [a, b, c, d] = [row * n + i, row * n + ((i + 1) % n), (row + 1) * n + i, (row + 1) * n + ((i + 1) % n)].map((q) => new THREE.Vector3(...v[q]!)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const mid = a.clone().add(b).add(c).add(d).multiplyScalar(0.25);
    const side = b.clone().sub(a).normalize();
    const up = c.clone().add(d).sub(a).sub(b).normalize();
    const face = up.clone().cross(side).normalize();
    const at = (w: number, h: number): Vec => { const q = mid.clone().addScaledVector(side, w * size * r).addScaledVector(up, h * size * r).addScaledVector(face, 0.004); return [q.x, q.y, q.z]; };
    const f: Vec = [face.x, face.y, face.z];
    s.piece([at(-1, 0), at(0, 1), at(1, 0), at(0, -1)], Array<Col>(4).fill(i % 2 ? col('cyan', 'white', 0.25) : col('white')), [0, 1, 2, 0, 2, 3], [f, f, f, f], glows ? s.glow : s.soup);
  }
}
/** One big mushroom between two small ones; `size` 1 = ripe. */
function mushrooms(s: Skin, caps: number, size: number, cap: Col, top: Col, glows = false, spotted = false): void {
  mushroom(s, 0, 0, 0.42 * size, 0.36 * size, 0.14 * size, cap, top, caps > 2 ? 12 : 10, glows, spotted ? [[1, 1, 0.17], [3, 0, 0.11], [4, 1, 0.13], [6, 1, 0.17], [9, 1, 0.15]] : []);
  for (const [i, a] of [2.45, 5.5].slice(0, caps - 1).entries()) mushroom(s, Math.cos(a) * 0.34 * size, Math.sin(a) * 0.34 * size, (0.21 - i * 0.03) * size, (0.21 - i * 0.02) * size, 0.085 * size, cap, top, 8, glows, spotted ? [[i ? 7 : 2, 0, 0.2]] : []);
}
export const BROWN = [mix(col('walnut', 'clay', 0.4), col('green'), 0.16), mix(col('walnut', 'clay', 0.7), col('green'), 0.16)] as const;
export const GLOWCAP = [col('plum', 'orchid', 0.08), col('plum', 'orchid', 0.42)] as const;
function button(s: Skin): void {
  const c = col('white', 'cream', 0.4);
  turned(s, [[0.075, -0.01], [0.06, 0.07]], 7, () => col('cream', 'sand', 0.2));
  turned(s, [[0.07, 0.06], [0.125, 0.12], [0.09, 0.21], [0, 0.245]], 9, () => c, { round: 0.12 });
}
/** The sunmelon: golden, with a narrow green stripe after every two slices (its icon and its harvest). */
function melon(s: Skin, r: number, stripes: number, skin: Col, light: Col): void {
  const green = leafy('green', 'lime', 0.25, 0.05);
  const edge = [0, 0.4, 0.8, 1];
  const prof = [[0.72, -0.01], [1, 0.62], [0.74, 1.3], [0, 1.58]] as const;
  for (let i = 0; i < stripes * 3; i++) {
    const part = i % 3;
    const turn = (e: number) => ring(Math.floor(i / 3) + edge[part + e]!, stripes);
    const v = prof.flatMap(([d, y]) => (d ? [0, 1] : [0]).map((e): Vec => [Math.cos(turn(e)) * d * r, y * r, Math.sin(turn(e)) * d * r]));
    s.piece(v, v.map(() => [skin, light, green][part]!), [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5], v.map((p) => { const l = Math.hypot(p[0], p[1] - r * 0.72, p[2]); return [p[0] / l, (p[1] - r * 0.72) / l, p[2] / l] as const; }));
  }
}
/** The forked honey root: a shoulder pushed out of the soil on three thick legs that end in the ground (its icon and its harvest). */
function honeyRoot(s: Skin, r: number, h: number): void {
  const [gold, light, foot] = [col('gold', 'sand', 0.5), col('gold', 'butter', 0.5), col('sand', 'clay', 0.45)];
  turned(s, [[r * 0.86, h * 0.5], [r * 1.06, h * 0.78], [0, h * 1.12]], 8, (row) => (row ? light : gold), { round: h * 0.6 });
  for (let i = 0; i < 3; i++) {
    const [x, z] = around(i, 3, 1);
    stalk(s, [[x * r * 0.36, h * 0.72, z * r * 0.36], [x * r * 0.82, h * 0.34, z * r * 0.82], [x * r * 1.12, -0.03, z * r * 1.12]], r * 0.62, 0, gold, foot, 5);
  }
}
function parsnipRoot(s: Skin, r: number, h: number): void {
  const [pale, line] = [mix(col('cream', 'white', 0.3), col('butter'), 0.22), col('sand', 'tan', 0.15)];
  turned(s, [[r * 0.2, -0.01], [r * 0.66, h * 0.4], [r, h * 0.8], [r * 0.6, h], [0, h * 0.97]], 9, (row) => (row === 0 ? line : row === 1 ? mix(pale, line, 0.3) : pale));
}
/** A butternut standing on its fat end. */
function squash(s: Skin, r: number, h: number, body: Col, light: Col): void {
  turned(s, [[r * 0.8, -0.01], [r, h * 0.24], [r * 0.6, h * 0.58], [r * 0.53, h * 0.86], [r * 0.34, h * 0.98], [0, h]], 10, (row, i) => (row >= 2 || i % 5 === 0 ? light : body));
  stalk(s, [[0, h * 0.96, 0], [0.03, h * 1.14, 0.02]], 0.045, 0.035, VINE_GREEN);
}
export const EMBER = col('red', 'crimson', 0.5);
/** The emberroot: wide and red, with three forked cracks that glow (its rare mark, and what sets it apart from the beet). */
function emberRoot(s: Skin, r: number, glows: boolean): void {
  const prof = [[0.92, 0], [1, 0.34], [0.72, 0.74], [0, 0.95]] as const;
  turned(s, prof.map(([a, y]) => [a * r, y * r] as const), 10, (row) => (row >= 2 ? col('red', 'crimson', 0.15) : EMBER));
  if (!glows) return;
  const hot = col('orange', 'gold', 0.4);
  const on = (a: number, y: number): Vec => {
    const d = (y < 0.34 ? 0.92 + (y / 0.34) * 0.08 : 1 - ((y - 0.34) / 0.4) * 0.28) * r * 1.02;
    return [Math.cos(a) * d, y * r + 0.004, Math.sin(a) * d];
  };
  for (let i = 0; i < 3; i++) {
    const a = ring(i, 3, 0.8);
    const v = [on(a - 0.05, 0.68), on(a + 0.05, 0.68), on(a + 0.2, 0.42), on(a + 0.32, 0.4), on(a - 0.02, 0.1), on(a + 0.55, 0.2)];
    s.piece(v, v.map(() => hot), [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 2], v.map((p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l] as const; }), s.glow);
  }
}

const BEET = col('crimson', 'plum', 0.35);
const BEET_TOP = col('crimson', 'orchid', 0.35);
function beetRoot(s: Skin, r: number): void {
  turned(s, [[r * 0.9, 0], [r, r * 0.4], [r * 0.72, r * 0.86], [r * 0.2, r * 1.06], [0, r * 1.2]], 10, (row) => (row <= 1 ? BEET : row === 2 ? BEET_TOP : col('crimson')));
}
function beetLeaves(s: Skin, n: number, y: number, stem: number, len: number, w: number, tilt = 0.6, line = ROUND): void {
  for (let i = 0; i < n; i++) {
    const yaw = ring(i, n, 0.4);
    const lean = tilt * (i % 2 ? 0.55 : 1);
    const top = out(yaw, lean, stem, y);
    stalk(s, [[0, y, 0], top], 0.036, 0.026, col('crimson'), col('crimson', 'red', 0.3));
    leaf(s, line, BEET_LEAF, { at: top, yaw, lean: lean + 0.12, curl: 1.0, len, w, cup: 0.06, rib: [0.5], vein: col('crimson', 'red', 0.25) });
  }
}

function onion(s: Skin, r: number, neck: number): void {
  const skin = col('sand', 'gold', 0.5);
  const line = col('clay', 'rust', 0.2);
  const light = col('sand', 'butter', 0.35);
  turned(s, [[r * 0.78, 0], [r, r * 0.48], [r * 0.7, r * 1.02], [r * 0.24, r * 1.32], [r * 0.3, neck]], 12, (row, i) => (row === 4 ? (i % 2 ? line : light) : i % 2 ? line : row >= 2 ? light : skin), { lift: (row, i) => (row === 4 && i % 2 ? -0.07 * (r / 0.29) : 0) });
}
/** Onion tops: round hollow tubes that end in a point. */
function tubes(s: Skin, n: number, y: number, len: number, r: number, lean = 0.5, off = 0.3): void {
  for (let i = 0; i < n; i++) {
    const yaw = ring(i, n, off);
    const a = lean * (i % 2 ? 0.4 : 1);
    const l = len * (i % 2 ? 1.08 : 0.95);
    const foot: Vec = [Math.cos(yaw) * r * 0.9, y, Math.sin(yaw) * r * 0.9];
    const p = (d: number, bend: number): Vec => { const q = out(yaw, a + bend, d); return [foot[0] + q[0], foot[1] + q[1], foot[2] + q[2]]; };
    stalk(s, [foot, p(l * 0.52, 0), p(l, 0.16)], r, 0, TUBE.base, TUBE.edge, 4);
  }
}

export const SHEET_CROPS = {
  turnip: {
    sprout: (s) => pair(s, FRESH.rib, 0.115, 0.33),
    small: (s) => { paddles(s, 2, 0, 0.55, 0.17, -0.78); paddles(s, 2, 0, 0.3, 0.1, 0.9); },
    half: (s) => { turnipRoot(s, 0.19); paddles(s, 6, 0.15, 0.62, 0.17); },
    full: (s) => { turnipRoot(s, 0.31); paddles(s, 6, 0.29, 0.6, 0.19); },
  },
  carrot: {
    sprout: (s) => pair(s, FRESH.rib, 0.08, 0.34, -0.6, CARROT_LEAF, POINTED),
    small: (s) => lace(s, 5, 0, 0.46, 0.15, 0.75),
    half: (s) => { carrotRoot(s, 0.15); lace(s, 6, 0.1, 0.58, 0.17, 0.75); },
    full: (s) => { carrotRoot(s, 0.28); lace(s, 6, 0.25, 0.56, 0.18, 0.75); },
  },
  leek: {
    sprout: (s) => blades(s, TUBE, 3, 0.4, 0.052, 0.4, 0.3, -0.78),
    small: (s) => blades(s, TUBE, 6, 0.54, 0.075, 0.5, 0.5),
    half: (s) => leek(s, 0.13, 0.3, 0.46, 0.11, 5, 0.66),
    full: (s) => leek(s, 0.17, 0.4, 0.52, 0.135, 6, 0.78),
  },
  barley: {
    sprout: (s) => blades(s, GRASS, 4, 0.4, 0.045, 0.75, 0.7, -0.78),
    small: (s) => blades(s, GRASS, 7, 0.5, 0.05, 0.9, 0.8),
    half: (s) => { barleyEars(s, 2, 0.3, GREEN_EAR, GREEN_STRAW, 0.24, 0.95); blades(s, GRASS, 5, 0.56, 0.055, 1.0, 0.8, 1.1); },
    full: (s) => { barleyEars(s, 3, 0.36, BARLEY_EAR, STRAW, 0.38, 1.14); blades(s, GRASS, 5, 0.54, 0.075, 0.95, 0.75, 1.4); },
  },
  wheat: {
    sprout: (s) => blades(s, GRASS, 5, 0.4, 0.045, 0.5, 0.35, -0.78),
    small: (s) => blades(s, GRASS, 9, 0.56, 0.052, 0.6, 0.45),
    half: (s) => { wheatEars(s, 2, 0.32, GREEN_EAR, GREEN_STRAW, 0.95); blades(s, GRASS, 6, 0.5, 0.055, 0.9, 0.6, 0.1); },
    full: (s) => { wheatEars(s, 3, 0.38, RIPE_EAR, STRAW, 1.05); blades(s, GRASS, 4, 0.5, 0.06, 1.0, 0.65, 0.1); },
  },
  pumpkin: {
    sprout: (s) => pair(s, FRESH.rib, 0.14, 0.34, -0.95, VINE),
    small: (s) => { for (const [i, l] of [1, 0.75, 0.95, 0.7].entries()) vineLeaf(s, [0, 0, 0], ring(i, 4, -0.78), 0.26 * l, 0.36 * l, 0.2 * l); },
    half: (s) => {
      gourd(s, 0.25, leafy('green', 'lime', 0.5, 0.1), leafy('lime', 'butter', 0.12), leafy('forest', 'green', 0.7));
      for (const [i, l] of [1, 0.9, 0.95].entries()) vineLeaf(s, [0, 0.28, 0], ring(i, 3, 0.4), 0.16, 0.31 * l, 0.18 * l, 0.24, 1.0);
    },
    full: (s) => {
      gourd(s, 0.38, col('orange', 'gold', 0.12), col('orange', 'gold', 0.45), col('rust', 'orange', 0.3));
      for (const yaw of [2.5, 4.4]) vineLeaf(s, [0, 0.4, 0], yaw, 0.13, 0.46, 0.27, 0.2, 1.1);
      tendril(s, 0.42, 0.36, 0.2, 0.19);
    },
  },
  cabbage: {
    sprout: (s) => pair(s, FRESH.rib, 0.13, 0.3, -0.7, CABBAGE_OUT, FRILL),
    small: (s) => { for (let i = 0; i < 7; i++) leaf(s, FRILL, CABBAGE_OUT, { yaw: ring(i, 7), lean: i % 2 ? 0.35 : 0.85, curl: 0.55, len: i % 2 ? 0.34 : 0.4, w: 0.13, cup: 0.15, rib: [0.5] }); },
    half: (s) => cabbage(s, 0.21, 5, 0.48, 0.25, 0.95),
    full: (s) => cabbage(s, 0.33, 6, 0.44, 0.28, 0.9),
  },
  potato: {
    sprout: (s) => { pair(s, VINE_GREEN, 0.1, 0.29, -0.78, POTATO_LEAF, POINTED); pair(s, VINE_GREEN, 0.075, 0.21, 0.7, FRESH, POINTED); },
    small: (s) => potatoBush(s, [[6, 0.12, 0.7, 0.42, 0.14], [4, 0.2, 0.2, 0.3, 0.12]]),
    half: (s) => {
      potatoBush(s, [[6, 0.17, 0.85, 0.52, 0.2], [5, 0.33, 0.7, 0.44, 0.19], [3, 0.44, 0.2, 0.27, 0.13]]);
      flower(s, [0.12, 0.57, 0.07], 0.12, 0.5);
      flower(s, [-0.11, 0.55, -0.07], 0.11, 3.6);
    },
    full: (s) => {
      potatoBush(s, [[5, 0.22, 0.85, 0.54, 0.24], [3, 0.37, 0.65, 0.46, 0.24], [2, 0.47, 0.2, 0.28, 0.16]]);
      flower(s, [0.05, 0.63, 0.03], 0.15, 0.5);
      for (const [a, d, q] of [[0.75, 0.42, 0.15], [1.75, 0.42, 0.125], [4.1, 0.42, 0.145]] as const) tuber(s, Math.cos(a) * d, Math.sin(a) * d, q, a + 1.4);
    },
  },
  beet: {
    sprout: (s) => pair(s, col('crimson'), 0.11, 0.31, -0.78, BEET_LEAF),
    small: (s) => beetLeaves(s, 5, 0, 0.2, 0.3, 0.13, 0.5),
    half: (s) => { beetRoot(s, 0.17); beetLeaves(s, 5, 0.15, 0.24, 0.38, 0.18); },
    full: (s) => { beetRoot(s, 0.28); beetLeaves(s, 5, 0.29, 0.24, 0.42, 0.22, 0.62); },
  },
  onion: {
    sprout: (s) => tubes(s, 2, -0.01, 0.37, 0.034, 0.4, -0.78),
    small: (s) => tubes(s, 6, -0.01, 0.56, 0.048, 0.55),
    half: (s) => { onion(s, 0.2, 0.34); tubes(s, 5, 0.24, 0.5, 0.05, 0.62); },
    full: (s) => { onion(s, 0.32, 0.5); tubes(s, 6, 0.38, 0.52, 0.06, 0.62); },
  },
  // ---------- the second sheet ----------
  pepper: {
    sprout: (s) => pair(s, FRESH.rib, 0.1, 0.36, -0.7, BROAD),
    small: (s) => { stalk(s, [[0, 0, 0], [0, 0.16, 0]], 0.04, 0.03, VINE_GREEN); crown(s, OVAL, BROAD, 6, 0.14, 0.46, 0.14, 0.95, 0.9); },
    half: (s) => { peppers(s, 2, 0.24, 0.14, 0.26, 0.05, leafy('green', 'lime', 0.4), leafy('lime', 'green', 0.2), VINE_GREEN); stalk(s, [[0, 0, 0], [0, 0.4, 0]], 0.05, 0.035, VINE_GREEN); sideCrown(s, 0.38, 0.52, 0.18); },
    full: (s) => { peppers(s, 2, 0.27, 0.215, 0.4, 0, col('red', 'crimson', 0.25), col('red', 'orange', 0.12), col('crimson')); stalk(s, [[0, 0, 0], [0, 0.52, 0]], 0.055, 0.04, VINE_GREEN); sideCrown(s, 0.5, 0.6, 0.21); },
  },
  berry: {
    sprout: (s) => pair(s, FRESH.rib, 0.105, 0.3, -0.9, BRAMBLE, FRILL),
    small: (s) => potatoBush(s, [[5, 0.14, 0.75, 0.42, 0.17], [4, 0.24, 0.25, 0.3, 0.14]], BRAMBLE, BRAMBLE, FRILL),
    half: (s) => {
      potatoBush(s, [[5, 0.18, 0.85, 0.48, 0.2], [5, 0.34, 0.55, 0.4, 0.17]], BRAMBLE, BRAMBLE, POINTED);
      for (const [i, y] of [0.5, 0.46, 0.48].entries()) { const [x, z, yaw] = around(i, 3, 0.2); flower(s, [x, y + 0.06, z], 0.11, yaw); }
    },
    full: (s) => {
      potatoBush(s, [[5, 0.2, 0.85, 0.5, 0.21], [4, 0.4, 0.55, 0.38, 0.19]], BRAMBLE, BRAMBLE, POINTED);
      for (const [i, y] of [0.33, 0.27, 0.34, 0.26].entries()) { const [x, z] = around(i, 4, 0.37); raspberry(s, x, y, z, 0.145); }
      flower(s, [0.02, 0.6, 0.03], 0.11, 0.8);
    },
  },
  sunmelon: {
    sprout: (s) => pair(s, FRESH.rib, 0.125, 0.36, -0.85, VINE),
    small: (s) => { for (const [i, l] of [1, 0.8, 0.9].entries()) vineLeaf(s, [0, 0, 0], ring(i, 3, -0.9), 0.24 * l, 0.36 * l, 0.2 * l); tendril(s, 0.2, 0.26, 0.4, 0.1, 5); },
    half: (s) => { melon(s, 0.22, 4, col('lime', 'gold', 0.55), col('lime', 'butter', 0.65)); for (const yaw of BEHIND) vineLeaf(s, [0, 0.32, 0], yaw, 0.12, 0.36, 0.2, 0.2, 1.05); },
    full: (s) => { melon(s, 0.33, 5, col('gold', 'orange', 0.3), col('gold', 'butter', 0.35)); for (const yaw of [2.6, 4.3]) vineLeaf(s, [0, 0.49, 0], yaw, 0.09, 0.44, 0.25, 0.2, 1.1); tendril(s, 0.5, 0.34, -0.5, 0.15); },
  },
  honey_root: {
    sprout: (s) => pair(s, HONEY_LEAF.rib, 0.085, 0.37, -0.6, HONEY_LEAF),
    small: (s) => crown(s, OVAL, HONEY_LEAF, 5, 0, 0.56, 0.13, 0.62, 0.65, -0.78),
    half: (s) => { honeyRoot(s, 0.14, 0.2); crown(s, OVAL, HONEY_LEAF, 7, 0.19, 0.6, 0.14, 0.62, 1.0); },
    full: (s) => { honeyRoot(s, 0.2, 0.38); crown(s, OVAL, HONEY_LEAF, 8, 0.38, 0.62, 0.15, 0.6, 1.1); },
  },
  brown_cap: {
    sprout: button,
    small: (s) => mushrooms(s, 2, 0.55, ...BROWN),
    half: (s) => mushrooms(s, 2, 0.8, ...BROWN),
    full: (s) => mushrooms(s, 3, 1.05, ...BROWN),
  },
  glowcap: {
    sprout: button,
    small: (s) => mushrooms(s, 2, 0.55, ...GLOWCAP, false, true),
    half: (s) => mushrooms(s, 2, 0.8, ...GLOWCAP, false, true),
    full: (s) => mushrooms(s, 3, 1.05, ...GLOWCAP, true, true),
  },
  parsnip: {
    sprout: (s) => pair(s, FRESH.rib, 0.06, 0.36, -0.6, CARROT_LEAF),
    small: (s) => lace(s, 6, 0, 0.44, 0.15, 0.7),
    half: (s) => { parsnipRoot(s, 0.17, 0.2); lace(s, 6, 0.17, 0.54, 0.18, 0.95); },
    full: (s) => { parsnipRoot(s, 0.23, 0.46); lace(s, 7, 0.42, 0.56, 0.18, 1.05); },
  },
  butter_squash: {
    sprout: (s) => pair(s, FRESH.rib, 0.13, 0.34, -0.7, BROAD),
    small: (s) => { for (const [i, l] of [1, 0.9, 0.95, 0.7].entries()) vineLeaf(s, [0, 0, 0], ring(i, 4, -0.9), 0.2 * l, 0.36 * l, 0.23 * l, 0.1, 0.8); },
    half: (s) => { squash(s, 0.17, 0.38, col('sand', 'gold', 0.35), col('sand', 'butter', 0.4)); for (const yaw of BEHIND) vineLeaf(s, [0, 0.05, 0], yaw, 0.27, 0.4, 0.23, 0.2, 0.95); },
    full: (s) => { squash(s, 0.25, 0.62, col('gold', 'clay', 0.4), col('gold', 'sand', 0.4)); for (const yaw of BEHIND) vineLeaf(s, [0, 0.1, 0], yaw, 0.4, 0.54, 0.33, 0.24, 0.95); },
  },
  hedge_plum: {
    sprout: (s) => pair(s, col('plum', 'crimson', 0.4), 0.09, 0.33, -0.8, BROAD),
    small: (s) => { for (const i of [0, 1, 2]) stalk(s, [[0, 0, 0], out(ring(i, 3, 0.3), 0.6, 0.24)], 0.04, 0.026, col('walnut', 'oak', 0.3)); crown(s, FRILL, BROAD, 6, 0.16, 0.42, 0.14, 0.95, 0.8); },
    half: (s) => { plums(s, 3, 0.27, 0.19, 0.12, leafy('green', 'lime', 0.5), leafy('lime', 'butter', 0.2)); potatoBush(s, [[5, 0.4, 0.85, 0.46, 0.18], [2, 0.46, 0.25, 0.32, 0.15]], BROAD, BROAD, POINTED, col('walnut', 'oak', 0.3)); },
    full: (s) => { plums(s, 3, 0.31, 0.19, 0.18, col('plum', 'orchid', 0.4), col('orchid', 'rose', 0.25)); potatoBush(s, [[5, 0.46, 0.8, 0.48, 0.2], [2, 0.52, 0.25, 0.34, 0.17]], BROAD, BROAD, POINTED, col('walnut', 'oak', 0.3)); },
  },
  emberroot: {
    sprout: (s) => pair(s, col('red', 'crimson', 0.4), 0.085, 0.36, -0.6, BEET_LEAF, POINTED),
    small: (s) => beetLeaves(s, 5, 0, 0.18, 0.4, 0.1, 0.55, FRILL),
    half: (s) => { emberRoot(s, 0.2, false); beetLeaves(s, 5, 0.14, 0.24, 0.48, 0.18, 0.62, FRILL); },
    full: (s) => { emberRoot(s, 0.3, true); beetLeaves(s, 5, 0.24, 0.24, 0.54, 0.21, 0.66, FRILL); },
  },
} satisfies Record<string, Record<SheetStage, (s: Skin) => void>>;
export type SheetCropId = keyof typeof SHEET_CROPS;

/** Drawn size per sheet cell, before plants3d.ts makes it bigger again (PLANT_SCALE x STAGE_BOOST): the size of the sheet where the tile allows it. */
export const SHEET_SIZE: Readonly<Record<SheetStage, number>> = { sprout: 0.52, small: 0.62, half: 0.72, full: 0.72 };
/** The farthest a crop may stand from its middle: half a tile in the world, as before. */
export const SHEET_REACH = 0.37;

/** The triangles of one crop and stage, sized for the cell (glow = empty, or the part that glows). */
export function sheetCrop(id: SheetCropId, stage: SheetStage): { body: Soup; glow: Soup } {
  const s = new Skin();
  SHEET_CROPS[id][stage](s);
  let reach = 0;
  for (const { pos } of [s.soup, s.glow]) for (let i = 0; i < pos.length; i += 3) reach = Math.max(reach, Math.abs(pos[i]!), Math.abs(pos[i + 2]!));
  const k = Math.min(SHEET_SIZE[stage], SHEET_REACH / reach);
  for (const part of [s.soup, s.glow]) part.pos = part.pos.map((v) => v * k);
  return { body: s.soup, glow: s.glow };
}
