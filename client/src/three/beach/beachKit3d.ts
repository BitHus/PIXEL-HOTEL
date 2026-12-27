// SOUTH BEACH, the carpenter's kit (27 Dec, from the sheets strandhuizen / strandkramen / strandspullen): what every hut, stall, boat and small
// thing on the shore is made of, so they are one family. Rounded stones, crooked driftwood, rope windings, big scalloped shingles, sagging
// sailcloth, clinker hulls and snow with a body. Bent sheets with soft normals and flat colours; the scene bakes them (squareBake.ts), so only
// triangles count. A thing built here wears its OWN snow: beachModels.ts lists the places the general snowfall leaves alone. No rules here.
import * as THREE from 'three';
import { painted, type Pattern } from '../nature/paint3d.ts';
import { block, DARK, GLASS, IRON, lid, shade, STONE, STONE_D, STONE_L, stick, type T, type V3 } from '../square/stallKit3d.ts';
import { poly, tube, type Tone } from '../square/townPieces3d.ts';

export const DRIFT = shade('#a18b76');
export const DRIFT_L = shade('#c3ae97');
export const DRIFT_D = shade('#7c6857');
export const TIMBER = shade('#97694a');
export const TIMBER_L = shade('#b98c62');
export const PALE = shade('#d8b98e');
export const BARK = shade('#6f4b39');
export const ROPE = shade('#54484a');
export const HEMP = shade('#d5c3a3');
export const SAIL = shade('#f1ede4');
export const SNOW = shade('#f6f9fd');
export const SNOW_D = shade('#d9e2ee');
export const RED = shade('#bb3d45');
export const BLUE = shade('#3f74a8');
const STONES = [STONE, STONE_L, STONE, STONE_D] as const;

export const rnd = (seed: number): number => {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const TAU = Math.PI * 2;
const add = (p: T, pos: number[], nor: number[], c: Tone, pat: Pattern): void => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, typeof c === 'string' ? shade(c) : c);
  m.castShadow = m.receiveShadow = true;
  p.add(painted(m, pat));
};
/** A bent sheet of points (rows of equal length), smooth over the whole sheet, seen from the side `look` points to at a face's middle. */
export function sheet(p: T, rows: readonly (readonly V3[])[], tone: Tone | ((row: number, col: number) => Tone), look: (mid: THREE.Vector3) => V3, pat: Pattern = 'none'): void {
  const n = rows[0]!.length;
  const pts = rows.flat().map((v) => new THREE.Vector3(...v));
  const nor = new Map<string, THREE.Vector3>();
  const key = (v: THREE.Vector3): string => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
  const byTone = new Map<Tone, number[]>();
  const [ab, ac, mid] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c + 1 < n; c++) {
    const [i, j, k, l] = [r * n + c, r * n + c + 1, (r + 1) * n + c + 1, (r + 1) * n + c];
    for (const tri of [[i, j, k], [i, k, l]] as const) {
      const [a, b, d] = [pts[tri[0]]!, pts[tri[1]]!, pts[tri[2]]!];
      const face = ab.copy(b).sub(a).cross(ac.copy(d).sub(a)).clone();
      if (face.lengthSq() < 1e-10) continue;
      mid.copy(a).add(b).add(d).divideScalar(3);
      const flip = face.dot(new THREE.Vector3(...look(mid))) < 0;
      if (flip) face.negate();
      for (const v of [a, b, d]) {
        const s = nor.get(key(v));
        if (s) s.add(face);
        else nor.set(key(v), face.clone());
      }
      const t = typeof tone === 'function' ? tone(r, c) : tone;
      let list = byTone.get(t);
      if (!list) byTone.set(t, (list = []));
      list.push(...(flip ? [tri[0], tri[2], tri[1]] : tri));
    }
  }
  for (const v of nor.values()) v.normalize();
  for (const [t, list] of byTone) add(p, list.flatMap((i) => pts[i]!.toArray()), list.flatMap((i) => nor.get(key(pts[i]!))!.toArray()), t, pat);
}
const away = (x: number, y: number, z: number) => (m: THREE.Vector3): V3 => [m.x - x, m.y - y, m.z - z];
/** Square-ish round: 1 = a circle, 0.55 = a worn block. */
const ringAt = (k: number, n: number, sq: number): [number, number] => {
  const [c, s] = [Math.cos((k / n) * TAU + TAU / n / 2), Math.sin((k / n) * TAU + TAU / n / 2)];
  return [Math.sign(c) * Math.abs(c) ** sq, Math.sign(s) * Math.abs(s) ** sq];
};
/** A worn stone (40 triangles), y = its foot. */
export function stone(p: T, x: number, y: number, z: number, w: number, h: number, d: number, seed = 1, yaw = 0, c: Tone = STONES[Math.floor(rnd(seed) * 4)]!, sq = 0.6): void {
  const n = 8;
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const rows = ([[0.86, 0], [1, 0.42], [0.8, 0.9], [0, 1]] as const).map(([r, u]) => Array.from({ length: n + 1 }, (_, k): V3 => {
    const [a, b] = ringAt(k % n, n, sq);
    const q = r * (0.94 + rnd(seed * 3 + (k % n)) * 0.12);
    const [lx, lz] = [(a * w * q) / 2, (b * d * q) / 2];
    return [x + lx * cy + lz * sy, y + h * u, z - lx * sy + lz * cy];
  }));
  sheet(p, rows, c, away(x, y + h * 0.4, z));
}
/** A rounded post or log between two points, crooked by `bend`; closed ends in `end`. */
export function pole(p: T, a: V3, b: V3, r0: number, r1: number, c: Tone, end: Tone = c, bend = 0, seed = 1, sides = 7, seg = bend ? 4 : 1): void {
  const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const dir = vb.clone().sub(va).normalize();
  const u = new THREE.Vector3(0, 0, 1).cross(dir);
  if (u.lengthSq() < 0.01) u.set(1, 0, 0).cross(dir);
  u.normalize();
  const w = dir.clone().cross(u);
  const mids: THREE.Vector3[] = [];
  const rows = Array.from({ length: seg + 1 }, (_, i) => {
    const t = i / seg;
    const o = Math.sin(t * Math.PI) * bend;
    const m = va.clone().lerp(vb, t).addScaledVector(u, o * Math.sin(seed * 2.4)).addScaledVector(w, o * Math.cos(seed * 1.7 + t * 2));
    mids.push(m);
    const r = (r0 + (r1 - r0) * t) * (bend ? 0.94 + rnd(seed + i * 5) * 0.14 : 1);
    return Array.from({ length: sides + 1 }, (_, k): V3 => m.clone().addScaledVector(u, Math.cos((k / sides) * TAU) * r).addScaledVector(w, Math.sin((k / sides) * TAU) * r).toArray() as V3);
  });
  const near = new THREE.Vector3();
  const line = new THREE.Line3(va, vb);
  sheet(p, rows, c, (m) => {
    // (with a bend the middle line is off by less than the radius: the side stays right)
    line.closestPointToPoint(m, true, near);
    const i = Math.round(Math.min(1, near.distanceTo(va) / Math.max(1e-6, va.distanceTo(vb))) * seg);
    return [m.x - mids[i]!.x, m.y - mids[i]!.y, m.z - mids[i]!.z];
  });
  for (const [row, m, s] of [[rows[0]!, mids[0]!, -1], [rows[seg]!, mids[seg]!, 1]] as const) {
    if (s < 0 && a[1] <= 0.12 && Math.abs(dir.y) > 0.8) continue; // it stands on the ground
    const top = m.clone().addScaledVector(dir, s * (row === rows[0] ? r0 : r1) * 0.12).toArray() as V3;
    sheet(p, [row, row.map(() => top)], end, () => [dir.x * s, dir.y * s, dir.z * s]);
  }
}
/** Rope wound round a standing post: `n` fat turns, y = the lowest. */
export function windings(p: T, x: number, y: number, z: number, r: number, n = 3, c: Tone = ROPE, th = 0.065): void {
  for (let i = 0; i < n; i++) {
    const rows = ([[r * 0.98, 0], [r + th * 0.75, 0.5], [r * 0.98, 1]] as const).map(([q, u]) => Array.from({ length: 9 }, (_, k): V3 => [x + Math.cos((k / 8) * TAU) * q, y + (i + u) * th * 1.1, z + Math.sin((k / 8) * TAU) * q]));
    sheet(p, rows, c, away(x, y + (i + 0.5) * th * 1.1, z));
  }
}
/** A coil of fat rope lying down: `n` turns, each a closed ring. */
export function coil(p: T, x: number, y: number, z: number, r: number, n: number, c: Tone, th = 0.05): void {
  for (let i = 0; i < n; i++) {
    const [q, cy] = [r - i * th * 0.25, y + th + i * th * 1.7];
    const rows = Array.from({ length: 6 }, (_, j) => Array.from({ length: 11 }, (_, k): V3 => {
      const [a, b] = [(j / 5) * TAU, (k / 10) * TAU];
      return [x + Math.cos(b) * (q + Math.cos(a) * th), cy + Math.sin(a) * th, z + Math.sin(b) * (q + Math.cos(a) * th)];
    }));
    sheet(p, rows, c, (m) => {
      const l = Math.hypot(m.x - x, m.z - z) || 1;
      return [m.x - x - ((m.x - x) / l) * q, m.y - cy, m.z - z - ((m.z - z) / l) * q];
    });
  }
}
/** A driftwood post on a flat foot stone, bound with rope at the foot and (at `knot`) higher up. */
export function driftPost(p: T, x: number, z: number, h: number, seed: number, knot = 0, r = 0.12, lean = 0): void {
  stone(p, x, 0, z, 0.52, 0.17, 0.48, seed, seed, STONE, 0.85);
  pole(p, [x, 0.08, z], [x + lean, h, z], r * 1.08, r * 0.94, DRIFT, DRIFT_L, 0.05, seed);
  windings(p, x, 0.17, z, r * 1.06, 3);
  if (knot) windings(p, x + lean * (knot / h), knot, z, r * 1.02, 3);
}

/** A cap of snow with a round edge, y = what it lies on. */
export function snowPad(p: T, x: number, y: number, z: number, w: number, d: number, h = 0.1, seed = 1, yaw = 0, sq = 0.75): void {
  const n = 10;
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const rows = ([[0.94, -0.01], [1, 0.4], [0.78, 0.86], [0, 1]] as const).map(([r, u]) => Array.from({ length: n + 1 }, (_, k): V3 => {
    const [a, b] = ringAt(k % n, n, sq);
    const q = r * (0.9 + rnd(seed * 7 + (k % n)) * 0.18);
    const [lx, lz] = [(a * w * q) / 2, (b * d * q) / 2];
    return [x + lx * cy + lz * sy, y + h * u, z - lx * sy + lz * cy];
  }));
  sheet(p, rows, (r) => (r === 0 ? SNOW_D : SNOW), away(x, y - h, z));
}

export interface Roof {
  /** Half the ridge's length, and how much longer the eave is at each end. */
  half: number;
  splay: number;
  /** Ridge to eave on the ground plan; heights of the ridge and the eave; how far the slope hangs in. */
  run: number;
  ridge: number;
  eave: number;
  bell: number;
  tiles: readonly [Tone, Tone, Tone];
  under: Tone;
  courses: number;
  seed: number;
}
export const roofAt = (r: Roof, u: number): number => {
  const t = u / r.run;
  return r.ridge - (r.ridge - r.eave) * (t + r.bell * t * (1 - t));
};
/** A roof of big scalloped shingles in overlapping courses, ridge along x: a closed underside, verge boards, a fat ridge beam; in winter a
 * blanket of snow that bulges over the last course but one, so the tiles still show below it. */
export function shingles(p: T, r: Roof, snow: boolean): void {
  const slope = (u: number): number => (roofAt(r, u + 0.01) - roofAt(r, u - 0.01)) / 0.02;
  const wide = (u: number): number => r.half + r.splay * (u / r.run);
  const step = r.run / r.courses;
  const buf = new Map<Tone, { pos: number[]; nor: number[] }>();
  const bank = (c: Tone): { pos: number[]; nor: number[] } => {
    let b = buf.get(c);
    if (!b) buf.set(c, (b = { pos: [], nor: [] }));
    return b;
  };
  for (const s of [1, -1] as const) {
    const at = (x: number, u: number, lift: number): V3 => {
      const k = slope(u);
      const l = Math.hypot(1, k);
      return [x, roofAt(r, u) + lift / l, s * (u - (k * lift) / l)];
    };
    const normal = (u: number, sx: number, su: number): V3 => {
      const k = slope(u);
      const v = new THREE.Vector3(sx, 1, s * (-k + su)).normalize();
      return [v.x, v.y, v.z];
    };
    for (let i = 0; i < r.courses; i++) {
      const [u0, u1] = [Math.max(0, i * step - 0.06), (i + 1) * step + 0.04];
      const W = wide(u1) + 0.03;
      const n = Math.round((W * 2) / 0.5);
      const w = (W * 2) / n;
      const off = i % 2 ? 0.5 : 0;
      for (let k = 0; k < n + (off ? 1 : 0); k++) {
        const [xa, xb] = [Math.max(-W, -W + (k - off) * w), Math.min(W, -W + (k + 1 - off) * w)];
        if (xb - xa < 0.1) continue;
        const seed = r.seed + i * 31 + k * 7 + (s > 0 ? 0 : 400);
        const tile = r.tiles[Math.floor(rnd(seed) * 3)]!;
        const e = u1 + (rnd(seed + 2) - 0.5) * 0.05;
        const g = 0.012;
        const top = 0.03;
        const low = 0.115 + rnd(seed + 4) * 0.025;
        const [x0, x1] = [xa + g, xb - g];
        const xw = x1 - x0;
        const cx = (x0 + x1) / 2;
        const len = e - u0;
        // The outline: two top corners, the sides, then the round lower edge.
        const ring: [number, number][] = [[x1, u0], [x1, e - len * 0.3], [x1 - xw * 0.14, e - len * 0.08], [cx + xw * 0.16, e], [cx - xw * 0.16, e], [x0 + xw * 0.14, e - len * 0.08], [x0, e - len * 0.3], [x0, u0]];
        const lift = (u: number): number => top + (low - top) * ((u - u0) / len);
        const { pos, nor } = bank(tile);
        const mid: V3 = at(cx, u0 + len * 0.55, lift(u0 + len * 0.55) + 0.02);
        const nv = ring.map(([x, u]) => normal(u, ((x - cx) / xw) * 0.7, u > e - len * 0.35 ? 0.35 : 0));
        const nm = normal(u0 + len * 0.55, 0, 0);
        for (let q = 0; q < 8; q++) {
          if (q === 7) continue; // the top edge lies under the next course
          const [a, b] = [ring[q]!, ring[q + 1]!];
          const [pa, pb] = [at(a[0], a[1], lift(a[1])), at(b[0], b[1], lift(b[1]))];
          const tri = s < 0 ? [[mid, nm], [pa, nv[q]!], [pb, nv[q + 1]!]] : [[mid, nm], [pb, nv[q + 1]!], [pa, nv[q]!]];
          for (const [v, m] of tri as [V3, V3][]) {
            pos.push(...v);
            nor.push(...m);
          }
        }
        {
          const pa = at(ring[7]![0], u0, top);
          const pb = at(ring[0]![0], u0, top);
          const tri = s < 0 ? [mid, pa, pb] : [mid, pb, pa];
          for (const v of tri) {
            pos.push(...v);
            nor.push(...nm);
          }
        }
        // The thick lower edge.
        const lip = bank(r.under);
        for (let q = 1; q < 6; q++) {
          const [a, b] = [ring[q]!, ring[q + 1]!];
          const [pa, pb] = [at(a[0], a[1], lift(a[1])), at(b[0], b[1], lift(b[1]))];
          const [qa, qb] = [at(a[0], a[1] - 0.01, lift(a[1]) - 0.085), at(b[0], b[1] - 0.01, lift(b[1]) - 0.085)];
          const o = normal(e, ((a[0] + b[0]) / 2 - cx) * 2, 1.4);
          for (const v of s < 0 ? [pa, qa, qb, pa, qb, pb] : [pa, qb, qa, pa, pb, qb]) {
            lip.pos.push(...v);
            lip.nor.push(...o);
          }
        }
      }
    }
    // Under the tiles: one closed sheet, seen from above between the scallops and from below under the eave.
    const us = [0, r.run * 0.35, r.run * 0.7, r.run + 0.02];
    const flat = us.map((u): V3[] => [at(-wide(u), u, 0.0), at(wide(u), u, 0.0)]);
    sheet(p, flat, r.under, () => [0, 1, 0]);
    sheet(p, us.map((u): V3[] => [at(-wide(u), u, -0.1), at(wide(u), u, -0.1)]), TIMBER, () => [0, -1, 0], 'planks');
    poly(p, TIMBER, [at(-wide(r.run), r.run + 0.02, -0.1), at(wide(r.run), r.run + 0.02, -0.1), at(wide(r.run), r.run + 0.02, 0.01), at(-wide(r.run), r.run + 0.02, 0.01)], [0, 0, s]);
    // Round verge boards that follow the hanging slope.
    for (const sx of [-1, 1]) {
      const pts = [0.02, r.run * 0.5, r.run + 0.02].map((u) => at(sx * (wide(u) - 0.02), u, -0.05));
      for (let q = 0; q < 2; q++) pole(p, pts[q]!, pts[q + 1]!, 0.085, 0.085, TIMBER, TIMBER_L, 0, 1, 6);
    }
  }
  for (const [c, b] of buf) add(p, b.pos, b.nor, c, 'none');
  pole(p, [-r.half - 0.2, r.ridge + 0.08, 0], [r.half + 0.2, r.ridge + 0.08, 0], 0.15, 0.15, TIMBER, TIMBER_L, 0, 1, 8);
  if (snow) snowBlanket(p, r, slope, wide);
}
function snowBlanket(p: T, r: Roof, slope: (u: number) => number, wide: (u: number) => number): void {
  const cols = Math.max(12, Math.round(r.half * 7));
  // Soft lobes along the lower edge; it ends a course and a half above the eave.
  const edge = (c: number, s: number): number => r.run * (1 - 1.45 / r.courses) + 0.13 * Math.sin(c * 1.15 + r.seed + s) + 0.06 * Math.sin(c * 0.55 + s * 2);
  // One run from the south edge over the ridge to the north edge: [share of the way down, thickness].
  const cross = [[1, 0.09], [1.035, 0.17], [1, 0.26], [0.86, 0.31], [0.6, 0.27], [0.36, 0.31], [0.14, 0.33], [0, 0.42]] as const;
  const rows: V3[][] = [];
  for (const s of [1, -1] as const) {
    const part = cross.map(([t, h]) => Array.from({ length: cols + 3 }, (_, i): V3 => {
      const c = Math.min(cols, Math.max(0, i - 1));
      const last = i === 0 || i === cols + 2;
      const u = Math.max(0, edge(c, s) * t);
      const k = u < 0.02 ? 0 : slope(u);
      const l = Math.hypot(1, k);
      const side = Math.abs(c / cols - 0.5) * 2;
      // Soft drifts, so the light finds a shape on it.
      const lift = last ? 0.06 : h * (side > 0.96 ? 0.72 : 1) * (1 + Math.min(1, t * 2) * (0.22 * Math.sin(c * 1.15 + r.seed + s + t * 2.2) + 0.1 * Math.sin(c * 2.3 + t * 5)));
      const x = (c / cols - 0.5) * 2 * (wide(u) - (last ? 0.03 : 0.0));
      return [x, roofAt(r, u) + lift / l, s * (u - (k * lift) / l)];
    }));
    rows.push(...(s > 0 ? part : part.slice(0, -1).reverse()));
  }
  sheet(p, rows, (q) => (q === 0 || q === rows.length - 2 ? SNOW_D : SNOW), away(0, r.eave - 0.8, 0));
}

/** A course of rounded stones round a rectangle (its foundation). `gap` = leave the south side open between these x. */
export function plinth(p: T, w: number, d: number, h: number, seed: number, gap?: readonly [number, number]): void {
  const side = (len: number, put: (t: number, l: number, i: number) => void): void => {
    const n = Math.round(len / 0.52);
    for (let i = 0; i < n; i++) put(-len / 2 + (len * (i + 0.5)) / n, len / n, i);
  };
  for (const s of [1, -1]) {
    side(w, (t, l, i) => {
      if (s > 0 && gap && t > gap[0] - 0.1 && t < gap[1] + 0.1) return;
      stone(p, t, 0, (s * d) / 2, l * 1.06, h * (0.86 + rnd(seed + i + s) * 0.3), 0.3, seed + i * 3 + s, 0);
    });
    side(d, (t, l, i) => stone(p, (s * w) / 2, 0, t, 0.3, h * (0.86 + rnd(seed + i * 2 + s) * 0.3), l * 1.06, seed + i * 5 + s * 2, 0));
  }
}
const CHIM = shade('#8a8f9b');
/** A chimney of worn blocks, two a course; its top = y1. */
export function chimney(p: T, x: number, z: number, y0: number, y1: number, snow: boolean, seed: number): void {
  const n = Math.max(2, Math.round((y1 - y0) / 0.34));
  const h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const cap = i === n - 1;
    for (const k of [-1, 1]) {
      const [dx, dz] = i % 2 ? [0, k * 0.15] : [k * 0.15, 0];
      stone(p, x + dx, y0 + i * h, z + dz, (i % 2 ? 0.58 : 0.32) + (cap ? 0.08 : 0), h * 1.08, (i % 2 ? 0.32 : 0.58) + (cap ? 0.08 : 0), seed + i * 2 + k, 0, (i * 2 + k) % 3 ? STONE_D : CHIM, 0.45);
    }
  }
  if (snow) snowPad(p, x, y1 + 0.02, z, 0.6, 0.6, 0.14, seed);
}

/** A striped sailcloth from the high back edge to the front, sagging both ways, with round scallops in front; cream underneath. */
export function sailRoof(p: T, w: number, back: V3, front: V3, stripes: number, a: Tone, b: Tone, snow: boolean, seed: number): void {
  const cols = stripes * 2;
  const pt = (c: number, t: number, lift = 0): V3 => {
    const u = c / cols;
    const dip = Math.sin(u * Math.PI);
    return [back[0] - w / 2 + w * u, back[1] + (front[1] - back[1]) * t - Math.sin(t * Math.PI) * 0.17 - dip * (0.14 - 0.06 * t) + lift, back[2] + (front[2] - back[2]) * t];
  };
  const ts = [0, 0.25, 0.5, 0.75, 1];
  const line = (t: number, lift = 0): V3[] => Array.from({ length: cols + 1 }, (_, c) => pt(c, t, lift));
  sheet(p, ts.map((t) => line(t)), (_r, c) => ((c >> 1) % 2 ? b : a), () => [0, 1, 0.2]);
  sheet(p, ts.map((t) => line(t, -0.05)), SAIL, () => [0, -1, 0]);
  // The hem and its scallops, seen from both sides.
  for (const s of [1, -1] as const) for (let i = 0; i < stripes; i++) {
    const [l, m, r] = [pt(i * 2, 1), pt(i * 2 + 1, 1), pt(i * 2 + 2, 1)];
    const z = front[2] + 0.02 + s * 0.012;
    const [cx, hw] = [m[0], (r[0] - l[0]) / 2];
    const out: V3[] = [[l[0], l[1], z], [l[0], l[1] - 0.14, z], [cx - hw * 0.72, m[1] - 0.27, z], [cx - hw * 0.28, m[1] - 0.33, z], [cx + hw * 0.28, m[1] - 0.33, z], [cx + hw * 0.72, m[1] - 0.27, z], [r[0], r[1] - 0.14, z], [r[0], r[1], z]];
    const c = i % 2 ? b : a;
    sheet(p, [out, out.map(() => [cx, m[1], z + s * 0.02] as V3)], c, () => [0, 0, s]);
  }
  // The side edges of the cloth.
  for (const c of [0, cols]) sheet(p, [ts.map((t) => pt(c, t)), ts.map((t) => pt(c, t, -0.09))], a, () => [c ? 1 : -1, 0, 0]);
  if (!snow) return;
  const cut = (c: number): number => 0.4 + 0.07 * Math.sin(c * 1.3 + seed);
  const rows = ([[-0.09, 0.0], [-0.09, 0.14], [0.05, 0.24], [0.6, 0.2], [0.94, 0.13], [1, 0.0]] as const).map(([t, h]) => Array.from({ length: cols + 1 }, (_, c): V3 => {
    const e = c === 0 || c === cols;
    const v = pt(c, Math.max(-0.05, cut(c) * t), h * (e ? 0.35 : 0.85 + 0.25 * Math.sin(c * 1.1 + seed)));
    return v;
  }));
  sheet(p, rows, (r) => (r === 0 || r === 4 ? SNOW_D : SNOW), away(back[0], back[1] - 1.2, back[2] + 0.2));
}

/** A clinker rowing boat along x (bow to +x), y 0 = its keel, `floor` = its bottom boards (afloat they lie over the water line): a rising pointed bow, a flat stern, a pale rim, benches and oars. */
export function boat(p: T, o: { len?: number; wide?: number; high?: number; floor?: number; hull: Tone; strake?: Tone; over?: boolean; oars?: boolean; snow?: boolean }): void {
  const [L, B, H] = [o.len ?? 2.4, o.wide ?? 1.05, o.high ?? 0.5];
  const ts = [0, 0.12, 0.28, 0.45, 0.62, 0.77, 0.9, 1];
  const half = (t: number): number => (B / 2) * (t < 0.45 ? 0.74 + 0.26 * Math.sin((t / 0.45) * (Math.PI / 2)) : Math.max(0.03, Math.cos(((t - 0.45) / 0.55) * (Math.PI / 2)) ** 0.72));
  const rim = (t: number): number => H * (1 + 0.42 * Math.max(0, t - 0.45) ** 1.5 * 2.4 + 0.12 * (1 - t) ** 3);
  const keel = (t: number): number => H * 0.42 * Math.max(0, (t - 0.72) / 0.28) ** 2;
  const X = (t: number, up: number): number => -L / 2 + L * t - (t > 0.85 ? (1 - up) * 0.2 * ((t - 0.85) / 0.15) : 0);
  // Across: gunwale, three strakes down, the keel, and up the other side.
  const prof = [[1, 1], [0.95, 0.66], [0.8, 0.34], [0.5, 0.1], [0.08, 0], [-0.08, 0], [-0.5, 0.1], [-0.8, 0.34], [-0.95, 0.66], [-1, 1]] as const;
  const skin = (f: number, lift: number): V3[][] => ts.map((t) => prof.map(([w, u]): V3 => [X(t, u), keel(t) + (rim(t) - keel(t)) * u + (u < 1 ? lift : 0), half(t) * w * f]));
  const strake = o.strake ?? o.hull;
  sheet(p, skin(1, 0), (_r, c) => (c === 1 || c === 7 ? strake : o.hull), (m) => [0, (m.y - H * 0.9) * 0.6, m.z], 'planks');
  const stern = skin(1, 0)[0]!;
  sheet(p, [stern, stern.map((): V3 => [X(0, 0.5), H * 0.6, 0])], strake, () => [-1, 0, 0], 'planks');
  {
    // (also when it lies keel up: you look under it from the propped side)
    const inn = skin(0.86, 0.07).map((row) => row.map(([x, y, z]): V3 => [x, Math.max(y, o.floor ?? 0), z]));
    sheet(p, inn, TIMBER, (m) => [0, 1, -m.z * 3], 'planks');
    sheet(p, [inn[0]!, inn[0]!.map((): V3 => [X(0, 0.5) + 0.01, H * 0.6, 0])], TIMBER, () => [1, 0, 0], 'planks');
  }
  // The thick pale rim: a square lath bent along the gunwale.
  for (const s of [1, -1]) {
    const e = (t: number, w: number, y: number): V3 => [X(t, 1) + (t === 1 ? w * 0.5 : 0), rim(t) + y, s * Math.max(0, half(t) + w)];
    const rows = ts.map((t): V3[] => [e(t, 0.035, -0.07), e(t, 0.045, 0.02), e(t, 0.0, 0.05), e(t, -0.075, 0.03), e(t, -0.075, -0.06)]);
    sheet(p, rows, PALE, (m) => [0, 0.35, (Math.abs(m.z) - half((m.x + L / 2) / L) > -0.02 ? 1 : -1) * s]);
  }
  block(p, 0.09, 0.12, B * 0.74 + 0.1, PALE, X(0, 1), rim(0) - 0.05, 0);
  pole(p, [X(1, 0) - 0.02, keel(1) - 0.04, 0], [X(1, 1) + 0.02, rim(1) + 0.12, 0], 0.05, 0.06, PALE, PALE, 0, 1, 6);
  // The keel lath: what you see when it lies upside down.
  for (let i = 0; i + 1 < ts.length; i++) pole(p, [X(ts[i]!, 0), keel(ts[i]!) - 0.02, 0], [X(ts[i + 1]!, 0), keel(ts[i + 1]!) - 0.02, 0], 0.05, 0.05, TIMBER, TIMBER, 0, 1, 4);
  if (o.over) return;
  for (const t of [0.24, 0.56]) block(p, 0.24, 0.06, half(t) * 1.8, TIMBER_L, X(t, 1), rim(t) - 0.16, 0);
  if (o.oars !== false) for (const s of [1, -1]) {
    const [a, b]: [V3, V3] = [[-L * 0.4, H + 0.06, s * 0.1], [L * 0.24, H + 0.06, s * 0.17]];
    pole(p, a, b, 0.032, 0.032, PALE, PALE, 0, 1, 5);
    block(p, 0.42, 0.035, 0.16, PALE, L * 0.3, H + 0.04, s * 0.18);
  }
  if (o.snow) {
    snowPad(p, X(0.24, 1), rim(0.24) - 0.1, 0, 0.34, half(0.24) * 1.7, 0.12, 3);
    snowPad(p, X(0.82, 1), rim(0.82) - 0.18, 0, 0.5, half(0.82) * 1.5, 0.16, 5);
  }
}

/** A sawn stump: bark round it, a pale top. */
export function stump(p: T, x: number, z: number, r: number, h: number, seed: number, snow: boolean): void {
  pole(p, [x, 0, z], [x, h, z], r * 1.1, r * 0.96, BARK, PALE, 0.012, seed, 8, 2);
  if (snow) snowPad(p, x, h, z, r * 1.5, r * 1.5, 0.09, seed);
}
/** A fat log sawn flat on top, on two flat stones. */
export function logSeat(p: T, len: number, seed: number, snow: boolean): void {
  const prof: [number, number][] = [[-0.2, 0.37], [-0.26, 0.25], [-0.2, 0.12], [0, 0.07], [0.2, 0.12], [0.26, 0.25], [0.2, 0.37]];
  const row = (x: number, f = 1): V3[] => prof.map(([z, y]) => [x, 0.25 + (y - 0.25) * f, z * f]);
  for (const k of [-1, 1]) stone(p, k * len * 0.32, 0, 0, 0.36, 0.13, 0.46, seed + k, 0, STONE, 0.85);
  sheet(p, [row(-len / 2), row(0, 1.04), row(len / 2)], BARK, (m) => [0, m.y - 0.3, m.z]);
  sheet(p, [[[-len / 2, 0.37, -0.2], [-len / 2, 0.37, 0.2]], [[len / 2, 0.37, -0.2], [len / 2, 0.37, 0.2]]], PALE, () => [0, 1, 0]);
  for (const s of [-1, 1]) {
    const e = row((s * len) / 2);
    const ring = [...e, e[0]!];
    sheet(p, [ring, ring.map((): V3 => [s * (len / 2 + 0.03), 0.25, 0])], PALE, () => [s, 0, 0]);
    sheet(p, [ring.map(([, y, z]): V3 => [s * (len / 2 + 0.032), 0.25 + (y - 0.25) * 0.5, z * 0.5]), ring.map((): V3 => [s * (len / 2 + 0.034), 0.25, 0])], TIMBER_L, () => [s, 0, 0]);
  }
  if (snow) snowPad(p, len * 0.08, 0.36, 0, len * 0.72, 0.4, 0.13, seed, 0, 0.6);
}
/** A barrel with a belly, iron hoops and a sunk lid. */
export function cask(p: T, x: number, y: number, z: number, s = 1, snow = false): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  p.add(g);
  const ring = (r: number, h: number): V3[] => Array.from({ length: 11 }, (_, k): V3 => [Math.cos((k / 10) * TAU) * r * s, h * s, Math.sin((k / 10) * TAU) * r * s]);
  sheet(g, [ring(0.22, 0), ring(0.27, 0.2), ring(0.285, 0.35), ring(0.27, 0.5), ring(0.225, 0.7), ring(0.19, 0.7)], (r, c) => (r === 4 ? TIMBER_L : c % 2 ? TIMBER : TIMBER_L), (m) => [m.x, m.y > 0.695 * s ? 9 : 0, m.z]);
  lid(g, 0.2 * s, TIMBER, 0, 0.66 * s, 0, 10);
  for (const [h, r] of [[0.1, 0.262], [0.52, 0.278]] as const) sheet(g, [ring(r - 0.012, h - 0.035), ring(r + 0.004, h), ring(r - 0.012, h + 0.04)], IRON, (m) => [m.x, 0, m.z]);
  if (snow) snowPad(g, 0, 0.66 * s, 0, 0.44 * s, 0.44 * s, 0.13 * s, x + z);
}
/** A slatted crate with rounded corner posts. */
export function box3(p: T, x: number, y: number, z: number, s = 0.7, yaw = 0, snow = false): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  p.add(g);
  stick(g, s * 0.92, s * 0.94, s * 0.92, DRIFT_D, 0, 0.02, 0);
  for (let i = 0; i < 3; i++) stick(g, s * 0.97, s * 0.24, s * 0.97, i % 2 ? TIMBER : TIMBER_L, 0, s * (0.05 + i * 0.31), 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) block(g, s * 0.17, s, s * 0.17, TIMBER, (a * s) / 2 - a * s * 0.05, 0, (b * s) / 2 - b * s * 0.05);
  for (let i = 0; i < 3; i++) block(g, s * 0.94, s * 0.06, s * 0.27, i % 2 ? TIMBER : TIMBER_L, 0, s * 0.93, (i - 1) * s * 0.31);
  if (snow) snowPad(g, 0, s * 0.98, 0, s * 0.95, s * 0.95, s * 0.17, x * 3 + z, 0, 0.55);
  return g;
}
/** An iron lantern with milk-white glass, hanging from (x, y, z). */
function ironLamp(p: T, x: number, y: number, z: number): void {
  stick(p, 0.03, 0.1, 0.03, IRON, x, y - 0.1, z);
  tube(p, 0.03, 0.17, 0.13, IRON, x, y - 0.22, z, 7);
  tube(p, 0.17, 0.15, 0.04, IRON, x, y - 0.26, z, 7);
  tube(p, 0.115, 0.105, 0.24, GLASS, x, y - 0.5, z, 7);
  for (let k = 0; k < 4; k++) stick(p, 0.025, 0.25, 0.025, IRON, x + Math.cos(k * 1.571 + 0.4) * 0.12, y - 0.5, z + Math.sin(k * 1.571 + 0.4) * 0.12);
  tube(p, 0.14, 0.15, 0.05, IRON, x, y - 0.54, z, 7);
}
/** A stout leaning lantern post: four stones round its foot (on the pier a wooden block), a bent arm. y = the ground. `yaw` = where the arm points. */
export function lampPost(p: T, x: number, y: number, z: number, h = 2.1, yaw = 0.7, snow = false, deck = false): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  p.add(g);
  const seed = x * 3 + z;
  if (deck) block(g, 0.34, 0.16, 0.34, DRIFT_D, 0, 0, 0);
  else for (let k = 0; k < 4; k++) stone(g, Math.cos(k * 1.571 + 0.8) * 0.17, 0, Math.sin(k * 1.571 + 0.8) * 0.17, 0.3, 0.2 + rnd(seed + k) * 0.06, 0.28, seed + k, k, undefined, 0.85);
  pole(g, [0, 0.05, 0], [0, h, 0], 0.13, 0.085, TIMBER, TIMBER_L, 0.02, seed, 7);
  windings(g, 0, 0.32, 0, 0.125, 2, HEMP);
  windings(g, 0, h - 0.46, 0, 0.1, 2, HEMP);
  pole(g, [0, h - 0.24, 0], [0.24, h - 0.09, 0], 0.06, 0.055, TIMBER, TIMBER_L, 0, 1, 6);
  pole(g, [0.22, h - 0.1, 0], [0.42, h - 0.14, 0], 0.055, 0.05, TIMBER, TIMBER_L, 0, 1, 6);
  ironLamp(g, 0.36, h - 0.16, 0);
  if (snow) {
    snowPad(g, 0, h, 0, 0.22, 0.22, 0.1, seed);
    snowPad(g, 0.36, h - 0.32, 0, 0.2, 0.2, 0.05, seed);
  }
}
/** A flame: a soft drop of fire (it is a light of its own). */
export function flameDrop(p: T, x: number, y: number, z: number, r: number, h: number, c: Tone): void {
  const rows = ([[0.35, 0], [1, 0.26], [0.72, 0.55], [0.25, 0.84], [0, 1]] as const).map(([q, u]) => Array.from({ length: 7 }, (_, k): V3 => [x + Math.cos((k / 6) * TAU) * q * r, y + u * h, z + Math.sin((k / 6) * TAU) * q * r]));
  sheet(p, rows, c, away(x, y + h * 0.3, z));
}
/** A net of big diamonds hung between two points, sagging, with floats along its foot (z = its plane, seen from both sides). */
export function net(p: T, x0: number, x1: number, y: number, z: number, drop: number, c: Tone, floats: readonly Tone[]): void {
  const n = 5;
  const m = 4;
  const w = x1 - x0;
  const pt = (i: number, j: number): V3 => {
    const u = i / n;
    const v = j / m;
    return [x0 + w * (u + (0.5 - u) * v * 0.22), y - Math.sin(u * Math.PI) * 0.12 - v * drop * (0.52 + 0.48 * Math.sin(u * Math.PI)), z + 0.06 * v];
  };
  const rope = (a: V3, b: V3, th: number): void => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy) || 1;
    const [ox, oy] = [(-dy / l) * th, (dx / l) * th];
    const q: V3[] = [[a[0] + ox, a[1] + oy, a[2]], [b[0] + ox, b[1] + oy, b[2]], [b[0] - ox, b[1] - oy, b[2]], [a[0] - ox, a[1] - oy, a[2]]];
    for (const s of [1, -1]) poly(p, c, q.map(([qx, qy, qz]): V3 => [qx, qy, qz + s * 0.008]), [0, 0, s]);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    if ((i + j) % 2) rope(pt(i, j), pt(i + 1, j + 1), 0.02);
    else rope(pt(i + 1, j), pt(i, j + 1), 0.02);
    if (j === 0) rope(pt(i, 0), pt(i + 1, 0), 0.03);
    if (j === m - 1) rope(pt(i, m), pt(i + 1, m), 0.032);
  }
  for (const i of [0, n]) for (let j = 0; j < m; j++) rope(pt(i, j), pt(i, j + 1), 0.026);
  floats.forEach((f, k) => {
    const q = pt(((k + 0.5) / floats.length) * n, m);
    ballish(p, q[0], q[1] - 0.05, q[2] + 0.02, 0.105, f);
  });
}
/** A round thing with soft light on it (36 triangles). */
export function ballish(p: T, x: number, y: number, z: number, r: number, c: Tone, sx = 1, sy = 1, sz = 1): void {
  const rows = [0, 0.25, 0.5, 0.75, 1].map((v) => Array.from({ length: 7 }, (_, k): V3 => [x + Math.cos((k / 6) * TAU) * Math.sin(v * Math.PI) * r * sx, y - Math.cos(v * Math.PI) * r * sy, z + Math.sin((k / 6) * TAU) * Math.sin(v * Math.PI) * r * sz]));
  sheet(p, rows, c, away(x, y, z));
}
export { DARK, IRON, STONE, STONE_D };
