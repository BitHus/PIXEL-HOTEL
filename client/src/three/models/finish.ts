// FINISH (24 Dec): the ONE last step that makes a code-built model look worked instead of moulded. Any builder can use it.
//
// HOW TO USE
// 1. A creature (mobs/mobKit.ts): `k.finish = { foot: 0.4 }` at the top of its builder, then say what a part is made of:
//    `k.box(j, w, h, d, tone, x, y, z, { mat: 'wood', grain: 'y' })`. The kit does the rest in bake(). Example: mobs/lastPour.ts.
// 2. Anything else that is a group of plain or vertex-coloured meshes (furniture, a statue, a prop): build it, then
//    `finishObject(group, { matOf: (mesh) => 'wood' })`. Merged boards are found again by themselves (loose shells), so one call is enough.
// 3. Own pipeline: `finishParts(parts, opts)` writes the attributes, `finishMaterial()` draws them (or `finishHook(shader)` in your own material).
// 4. A room full of things: `lean: true` with finishMaterialLean() (Craft does this for you): 16 bytes a corner, one draw call for many models.
//    Copy such a material only with cloneFinished(); finishNeeds(material) names the attributes a merge must keep.
// 5. A mob with a small budget: `kit.finish = { byTone: true, key }` reads the materials off the tones and cuts no triangles (createMob.ts WORN).
//
// WHAT YOU GET, and where it is made
// - at build time, in the vertex colours: seam and crevice shadow (AO over a small voxel grid of the WHOLE model, floor included; the net is cut
//   finer only where the shadow needs it, on shared edges, so no cracks), a tone of its own per loose board, a dark foot;
// - per pixel, for one texture read: grain / hammer marks / pores from ONE shared 128 x 128 x 8 pattern, light WORN EDGES of an uneven width
//   (from the distance to the part's own hard edges: no extra triangles), a `coat` (paint, wine, moss) that ends ragged along the grain,
//   and for metal a soft sky and a dark horizon in the reflection;
// - `lights`: small baked lamps (glowing eyes on a nose). They shine in the dark and cost nothing.
// Everything lies in the PART'S OWN space: it can not slide when a creature walks.
//
// GOOD TO KNOW
// - Cloth, glass, flames and skin are 'plain' (or null in matOf): grain on a tablecloth looks like a painted board.
// - The first of a look costs time (about 80 ms on a PC for 6300 triangles, 300 to 430 with the processor 4x slower; 20 ms for a chair): give `key` (mobKit) or build once and share.
// - Sharp boxes and flat shells get worn edges for free; chamferBox gets a worn chamfer. Smooth shapes (balls, tubes) have no edges: fine for wax.
// - grain = the long way of the wood. Not given: the longest straight edges of the shell decide. Say it for chunky blocks.
// - Colours: give the MIDDLE tone, not the dark one. Darks and lights come from here. Do not also model seams as black strips wider than 0.03.
// - `budget` = the most triangles after cutting. Look at the model at phone size too: detail that only sparkles must go (mat 'plain').
// No rules here, no Math.random: the same model always looks the same.
import * as THREE from 'three';
import { SHINE, SHINE_GLSL } from './shineGlsl.ts';

/** What a part is made of = its layer in the pattern (8 and up: the polished ones, models/shine.ts: pearl, gold, silver, glass, gem). */
export const FINISH_MATS = { plain: 0, wood: 1, end: 2, iron: 3, brass: 4, wax: 5, cork: 6, stone: 7, ...SHINE } as const;
export type FinishMat = keyof typeof FINISH_MATS;
type V3 = readonly [number, number, number];

export interface FinishPart {
  /** Positions, normals and colours; an index is taken off. Changed in place. */
  geo: THREE.BufferGeometry;
  mat: FinishMat;
  /** From the geometry to the standing model (missing = the same space). */
  place?: THREE.Matrix4;
  /** The way of the grain, in the geometry's own space. */
  grain?: V3;
  /** A second colour over the first that ends ragged; `at` = how much, 0..1, at a point of the geometry. */
  coat?: { color: THREE.Color; at: (x: number, y: number, z: number) => number };
  /** How far the tone of a loose board may differ (share; default 0.12). */
  vary?: number;
}
export interface FinishLight { at: V3; color: THREE.ColorRepresentation; reach: number; power: number }
export interface FinishOpts {
  /** How high the dirt of the floor climbs (units; 0 = none, for what hangs on a wall). */
  foot?: number;
  /** Strength of the crevice shadow (1 = normal). */
  ao?: number;
  /** How far away something still shades (units). */
  reach?: number;
  /** The most triangles after cutting (default: 1.6 x what came in). */
  budget?: number;
  /** Small baked lamps, in the space of the standing model. */
  lights?: readonly FinishLight[];
  /**
   * For a room full of things (24 Dec: furniture): only the pattern and the edges, packed small (16 bytes a corner), no coat and no lamps, a
   * coarser shadow grid. Draw it with finishMaterialLean(). Many models in one batch cost ONE draw call together.
   */
  lean?: boolean;
}

// ---- the shared pattern ----

const N = 128;
const LAYERS = 8;
/** Units per repeat of a layer: across and along the grain. */
const TILE: readonly (readonly [number, number])[] = [[1, 1], [0.44, 1.1], [0.4, 0.4], [0.62, 0.62], [0.7, 0.7], [0.9, 0.9], [0.4, 0.4], [1, 1]];

const rnd = (a: number, b: number, c = 0): number => {
  let h = Math.imul(a + 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 77, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};
const lattices = new Map<number, Float32Array>();
/** Soft noise 0..1 that tiles: `fx` x `fy` cells over the picture (a cell's value is drawn once and kept). */
function soft(x: number, y: number, fx: number, fy: number, s: number): number {
  const key = (s * 128 + fx) * 128 + fy;
  let at = lattices.get(key);
  if (!at) {
    at = new Float32Array(fx * fy);
    for (let j = 0; j < fy; j++) for (let i = 0; i < fx; i++) at[j * fx + i] = rnd(i, j, s);
    lattices.set(key, at);
  }
  const u = (x / N) * fx + fx * 4;
  const v = (y / N) * fy + fy * 4;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const a = u - i;
  const b = v - j;
  const p = a * a * (3 - 2 * a);
  const q = b * b * (3 - 2 * b);
  const [i0, i1] = [i % fx, (i + 1) % fx];
  const [j0, j1] = [(j % fy) * fx, ((j + 1) % fy) * fx];
  return (at[j0 + i0]! * (1 - p) + at[j0 + i1]! * p) * (1 - q) + (at[j1 + i0]! * (1 - p) + at[j1 + i1]! * p) * q;
}
const step = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** One texel: [tone (1 = the plain colour), ragged 0..1 (how far wear and coat reach here)]. Tiles. Pure. */
export function finishTexel(layer: number, x: number, y: number): readonly [number, number] {
  switch (layer) {
    case FINISH_MATS.wood: {
      // Grain lines that run the long way and bend round two knots; a few deep splits with a lit lip.
      let u = x + (soft(x, y, 3, 3, 1) - 0.5) * 15;
      let knot = 1;
      for (const [kx, ky, r] of [[34, 30, 5], [96, 92, 4]] as const) {
        const dx = ((x - kx + 192) % N) - 64;
        const dy = (((y - ky + 192) % N) - 64) * 0.42;
        const d = Math.hypot(dx, dy);
        u += Math.sign(dx) * r * 1.6 * Math.exp(-((d / (r * 1.7)) ** 2));
        knot *= 1 - 0.5 * (1 - step(r * 0.35, r * 0.8, d));
      }
      const wave = 0.5 + 0.5 * Math.sin((u / N) * Math.PI * 2 * 11 + soft(x, y, 5, 2, 2) * 5);
      const fine = soft(x, y, 64, 5, 3);
      const broad = soft(x, y, 7, 2, 4);
      let t = 0.86 + 0.2 * wave ** 0.7 + (fine - 0.5) * 0.46 + (broad - 0.5) * 0.26;
      for (let i = 0; i < 5; i++) {
        const cx = 9 + i * 26 + (soft(0, y, 1, 6, 20 + i) - 0.5) * 7;
        const run = step(0.5, 0.62, soft(0, (y + i * 37) % N, 1, 3, 30 + i));
        const d = ((x - cx + 192) % N) - 64;
        if (Math.abs(d) < 1.6) t *= 1 - 0.74 * run * (1 - Math.abs(d) / 1.6);
        else if (d > 0 && d < 4) t *= 1 + 0.28 * run;
      }
      return [t * knot, 0.55 * soft(x, y, 18, 3, 6) + 0.3 * soft(x, y, 40, 7, 7) + 0.15 * soft(x, y, 6, 9, 8)];
    }
    case FINISH_MATS.end: {
      const ring = 0.5 + 0.5 * Math.sin(Math.hypot(((x + 20) % N) - 64, ((y + 9) % N) - 64) * 0.75 + soft(x, y, 4, 4, 41) * 5);
      return [0.84 + 0.2 * ring + (soft(x, y, 30, 30, 42) - 0.5) * 0.3, soft(x, y, 16, 16, 43)];
    }
    case FINISH_MATS.iron: {
      // Hammered: big soft dents, dark pits, thin bright scratches.
      const dent = soft(x, y, 9, 9, 51) - soft(x, y + 3, 9, 9, 51);
      const blot = soft(x, y, 4, 4, 52);
      const pit = step(0.76, 0.88, soft(x, y, 26, 26, 53));
      const scr = step(0.9, 0.97, soft(x + y * 2, y - x, 64, 4, 54));
      return [(0.84 + blot * 0.3 + dent * 0.7 + (soft(x, y, 40, 40, 55) - 0.5) * 0.3) * (1 - 0.3 * pit) + scr * 0.26, 0.6 * soft(x, y, 13, 13, 56) + 0.4 * soft(x, y, 32, 32, 57)];
    }
    case FINISH_MATS.brass: {
      const stain = step(0.52, 0.8, soft(x, y, 5, 5, 61) * 0.65 + soft(x, y, 14, 14, 62) * 0.35);
      const pit = step(0.8, 0.9, soft(x, y, 30, 30, 63));
      return [(1.08 + (soft(x, y, 18, 18, 64) - 0.5) * 0.2) * (1 - 0.32 * stain) * (1 - 0.28 * pit), 0.5 * soft(x, y, 12, 12, 65) + 0.5 * soft(x, y, 28, 28, 66)];
    }
    case FINISH_MATS.wax:
      return [0.95 + 0.1 * soft(x, y, 4, 4, 71) + 0.05 * (soft(x, y, 14, 14, 72) - 0.5), soft(x, y, 8, 8, 73)];
    case FINISH_MATS.cork: {
      const pore = step(0.7, 0.8, soft(x, y, 22, 17, 81));
      return [(0.93 + 0.16 * soft(x, y, 10, 10, 82)) * (1 - 0.3 * pore), soft(x, y, 18, 18, 83)];
    }
    case FINISH_MATS.stone:
      return [(0.8 + 0.4 * soft(x, y, 6, 6, 91) + (soft(x, y, 34, 34, 92) - 0.5) * 0.24) * (1 - 0.3 * step(0.78, 0.86, soft(x, y, 19, 19, 93))), 0.6 * soft(x, y, 12, 12, 94) + 0.4 * soft(x, y, 30, 30, 95)];
    default:
      return [1, 0.5];
  }
}

let tex: THREE.DataArrayTexture | null = null;
/** The one pattern of every finished model (128 KB x 2 on the card, with its smaller copies). Drawn once, never freed. */
export function finishTexture(): THREE.DataArrayTexture {
  if (tex) return tex;
  const data = new Uint8Array(N * N * LAYERS * 2);
  let i = 0;
  for (let l = 0; l < LAYERS; l++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const v of finishTexel(l, x, y)) data[i++] = Math.max(0, Math.min(255, Math.round(v * (i % 2 ? 127.5 : 255))));
  tex = new THREE.DataArrayTexture(data, N, N, LAYERS);
  tex.format = THREE.RGFormat;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

// ---- shells: which triangles belong together, where the hard edges are ----

const WELD = 4000;
const vertexKey = (x: number, y: number, z: number): number => ((Math.round(x * WELD) + 65536) * 131072 + (Math.round(y * WELD) + 65536)) * 131072 + (Math.round(z * WELD) + 65536);
/** Edge distances: below FAR = a worn (outer) edge, FAR and up = a hollow one, 2 x FAR = no edge. */
const FAR = 10;
/** The lean form keeps the pattern's place as a share of this (a part longer than this many repeats does not exist). */
const FIN_MAX = 16;
const HARD = Math.cos(0.4);

interface Shells { shell: Int32Array; count: number; edges: Float32Array; along: THREE.Vector3[]; mid: THREE.Vector3[] }

function shellsOf(pos: ArrayLike<number>, nor: ArrayLike<number>): Shells {
  // Plain numbers instead of vectors: this runs for every triangle of every model the first time it is seen.
  const tris = pos.length / 9;
  const ids = new Map<number, number>();
  const vid = new Int32Array(tris * 3);
  for (let i = 0; i < vid.length; i++) {
    const k = vertexKey(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
    let id = ids.get(k);
    if (id === undefined) ids.set(k, (id = ids.size));
    vid[i] = id;
  }
  const fn = new Float64Array(tris * 3);
  const flat = new Uint8Array(tris);
  for (let t = 0; t < tris; t++) {
    const o = t * 9;
    const ux = pos[o + 3]! - pos[o]!;
    const uy = pos[o + 4]! - pos[o + 1]!;
    const uz = pos[o + 5]! - pos[o + 2]!;
    const vx = pos[o + 6]! - pos[o]!;
    const vy = pos[o + 7]! - pos[o + 1]!;
    const vz = pos[o + 8]! - pos[o + 2]!;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    fn[t * 3] = x / l;
    fn[t * 3 + 1] = y / l;
    fn[t * 3 + 2] = z / l;
    let f = 1;
    for (let k = o; k < o + 9; k += 3) if ((nor[k]! * x + nor[k + 1]! * y + nor[k + 2]! * z) / l < 0.992) f = 0;
    flat[t] = f;
  }
  const facing = (t: number, o: number): number => fn[t * 3]! * fn[o * 3]! + fn[t * 3 + 1]! * fn[o * 3 + 1]! + fn[t * 3 + 2]! * fn[o * 3 + 2]!;
  // Side e of triangle t runs from corner e to corner e + 1.
  const next = (s: number): number => (s % 3 === 2 ? s - 2 : s + 1);
  const sides = new Map<number, number>(); // the first side here; `twin` = the second (a third or more is let be)
  const twin = new Int32Array(tris * 3).fill(-1);
  const size = ids.size;
  for (let s = 0; s < tris * 3; s++) {
    const a = vid[s]!;
    const b = vid[next(s)]!;
    const k = a < b ? a * size + b : b * size + a;
    const l = sides.get(k);
    if (l === undefined) sides.set(k, s);
    else if (twin[l]! < 0) twin[l] = s;
  }
  const near = new Int32Array(tris * 3).fill(-1); // the triangle over a side
  /** 0 = runs on, 1 = an outer edge, 2 = a hollow. */
  const kind = new Uint8Array(tris * 3);
  const bevel = new Uint8Array(tris);
  /** Where the normal of triangle t at point id is written. */
  const nAt = (t: number, id: number): number => (vid[t * 3] === id ? t * 9 : vid[t * 3 + 1] === id ? t * 9 + 3 : t * 9 + 6);
  for (const s of sides.values()) {
    const r = twin[s]!;
    if (r < 0) {
      kind[s] = 1;
      continue;
    }
    const t = Math.floor(s / 3);
    const o = Math.floor(r / 3);
    near[s] = o;
    near[r] = t;
    if (facing(t, o) > HARD) continue;
    const n1 = nAt(t, vid[s]!);
    const n2 = nAt(o, vid[s]!);
    const split = nor[n1]! * nor[n2]! + nor[n1 + 1]! * nor[n2 + 1]! + nor[n1 + 2]! * nor[n2 + 2]! < 0.94;
    if (!split && flat[t] === flat[o]) continue;
    const third = next(next(r)) * 3;
    const hollow = (pos[third]! - pos[s * 3]!) * fn[t * 3]! + (pos[third + 1]! - pos[s * 3 + 1]!) * fn[t * 3 + 1]! + (pos[third + 2]! - pos[s * 3 + 2]!) * fn[t * 3 + 2]! > 1e-5;
    kind[s] = kind[r] = hollow ? 2 : 1;
    if (!split) bevel[flat[t] ? o : t] = 1;
  }
  const shell = new Int32Array(tris).fill(-1);
  const along: THREE.Vector3[] = [];
  const mid: THREE.Vector3[] = [];
  let count = 0;
  for (let first = 0; first < tris; first++) {
    if (shell[first]! >= 0) continue;
    const list = [first];
    shell[first] = count;
    const ways: { x: number; y: number; z: number; w: number }[] = [];
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < list.length; i++) {
      const t = list[i]!;
      for (let e = 0; e < 3; e++) {
        const s = t * 3 + e;
        for (let c = 0; c < 3; c++) {
          const v = pos[s * 3 + c]!;
          if (v < lo[c]!) lo[c] = v;
          if (v > hi[c]!) hi[c] = v;
        }
        const o = near[s]!;
        if (o >= 0 && shell[o]! < 0) {
          shell[o] = count;
          list.push(o);
        }
        if (!kind[s]) continue;
        const q = next(s) * 3;
        let x = pos[q]! - pos[s * 3]!;
        let y = pos[q + 1]! - pos[s * 3 + 1]!;
        let z = pos[q + 2]! - pos[s * 3 + 2]!;
        const len = Math.sqrt(x * x + y * y + z * z);
        if (len < 1e-5) continue;
        x /= len;
        y /= len;
        z /= len;
        const w = ways.find((d) => Math.abs(d.x * x + d.y * y + d.z * z) > 0.97);
        if (w) w.w += len * len;
        else if (ways.length < 40) ways.push({ x, y, z, w: len * len });
      }
    }
    const sx = hi[0]! - lo[0]!;
    const sy = hi[1]! - lo[1]!;
    const sz = hi[2]! - lo[2]!;
    const best = ways.sort((a, b) => b.w - a.w)[0];
    along.push(best ? new THREE.Vector3(best.x, best.y, best.z) : sy >= sx && sy >= sz ? new THREE.Vector3(0, 1, 0) : sx >= sz ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1));
    mid.push(new THREE.Vector3((lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2, (lo[2]! + hi[2]!) / 2));
    count++;
  }
  // How far each corner lies from (at most four of) the edges of the flat face its triangle is part of.
  const edges = new Float32Array(tris * 12).fill(FAR * 2);
  /** How far corner c lies inside the line through a with the inward way (mx, my, mz). */
  const off = (c: number, a: number, mx: number, my: number, mz: number): number => (pos[c * 3]! - pos[a * 3]!) * mx + (pos[c * 3 + 1]! - pos[a * 3 + 1]!) * my + (pos[c * 3 + 2]! - pos[a * 3 + 2]!) * mz;
  const face: number[] = [];
  for (let t = 0; t < tris; t++) {
    if (bevel[t]) {
      for (let c = 0; c < 3; c++) edges[(t * 3 + c) * 4] = 0;
      continue;
    }
    face.length = 0;
    face.push(t);
    for (let i = 0; i < face.length && face.length < 9; i++) {
      for (let e = 0; e < 3; e++) {
        const s = face[i]! * 3 + e;
        const o = near[s]!;
        if (!kind[s] && o >= 0 && !bevel[o] && facing(o, t) > 0.97 && !face.includes(o)) face.push(o);
      }
    }
    const lines: { a: number; b: number; c: number; far: number; low: number }[] = [];
    for (const o of face)
      for (let e = 0; e < 3; e++) {
        const s = o * 3 + e;
        if (!kind[s]) continue;
        const q = next(s) * 3;
        const ex = pos[q]! - pos[s * 3]!;
        const ey = pos[q + 1]! - pos[s * 3 + 1]!;
        const ez = pos[q + 2]! - pos[s * 3 + 2]!;
        const nx = fn[o * 3]!;
        const ny = fn[o * 3 + 1]!;
        const nz = fn[o * 3 + 2]!;
        let mx = ny * ez - nz * ey;
        let my = nz * ex - nx * ez;
        let mz = nx * ey - ny * ex;
        const l = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
        mx /= l;
        my /= l;
        mz /= l;
        if (o !== t && face.some((f) => off(f * 3, s, mx, my, mz) < -0.004 || off(f * 3 + 1, s, mx, my, mz) < -0.004 || off(f * 3 + 2, s, mx, my, mz) < -0.004)) continue;
        const a = Math.max(0, off(t * 3, s, mx, my, mz));
        const b = Math.max(0, off(t * 3 + 1, s, mx, my, mz));
        const c = Math.max(0, off(t * 3 + 2, s, mx, my, mz));
        if (lines.some((d) => Math.abs(d.a - a) < 1e-3 && Math.abs(d.b - b) < 1e-3 && Math.abs(d.c - c) < 1e-3)) continue;
        lines.push({ a: Math.min(a, FAR - 1), b: Math.min(b, FAR - 1), c: Math.min(c, FAR - 1), far: kind[s] === 2 ? FAR : 0, low: Math.min(a, b, c) - (o === t ? 1 : 0) });
      }
    if (lines.length > 4) lines.sort((a, b) => a.low - b.low);
    for (let i = 0; i < Math.min(4, lines.length); i++) {
      const l = lines[i]!;
      edges[t * 12 + i] = l.a + l.far;
      edges[t * 12 + 4 + i] = l.b + l.far;
      edges[t * 12 + 8 + i] = l.c + l.far;
    }
  }
  return { shell, count, edges, along, mid };
}

// ---- crevice shadow over a voxel grid ----

/** Directions spread evenly over a ball. */
const DIRS = Array.from({ length: 22 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 22;
  const r = Math.sqrt(1 - y * y);
  return new THREE.Vector3(Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r);
});

class Grid {
  private readonly min: THREE.Vector3;
  private readonly nx: number;
  private readonly ny: number;
  private readonly nz: number;
  private readonly cells: Uint8Array;
  constructor(box: THREE.Box3, readonly cell: number, private readonly floor: boolean) {
    this.min = box.min.clone().addScalar(-cell * 2);
    const s = box.max.clone().addScalar(cell * 2).sub(this.min).divideScalar(cell);
    this.nx = Math.ceil(s.x) + 1;
    this.ny = Math.ceil(s.y) + 1;
    this.nz = Math.ceil(s.z) + 1;
    this.cells = new Uint8Array(this.nx * this.ny * this.nz);
  }
  /** Marks the cells a triangle runs through: rows along its two sides from the corner opposite the shortest side, so a sliver costs few points. */
  fill(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void {
    const ab = a.distanceToSquared(b);
    const bc = b.distanceToSquared(c);
    const ca = c.distanceToSquared(a);
    if (bc < ab && bc <= ca) this.rows(a, b, c, Math.max(ab, ca), bc);
    else if (ca < ab) this.rows(b, c, a, Math.max(ab, bc), ca);
    else this.rows(c, a, b, Math.max(bc, ca), ab);
  }
  private rows(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, long: number, short: number): void {
    const step = this.cell * 0.7;
    const n = Math.max(1, Math.ceil(Math.sqrt(long) / step));
    const wide = Math.sqrt(short) / step;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const m = Math.ceil(wide * k);
      for (let j = 0; j <= m; j++) {
        const v = m ? (k * j) / m : 0;
        const u = k - v;
        const x = Math.round((a.x + (b.x - a.x) * u + (c.x - a.x) * v - this.min.x) / this.cell);
        const y = Math.round((a.y + (b.y - a.y) * u + (c.y - a.y) * v - this.min.y) / this.cell);
        const z = Math.round((a.z + (b.z - a.z) * u + (c.z - a.z) * v - this.min.z) / this.cell);
        this.cells[(y * this.nz + z) * this.nx + x] = 1;
      }
    }
  }
  /** How full it is round a point, 0..1. */
  at(px: number, py: number, pz: number): number {
    if (this.floor && py < 0) return 0.6;
    const nx = this.nx;
    const nz = this.nz;
    const x = (px - this.min.x) / this.cell;
    const y = (py - this.min.y) / this.cell;
    const z = (pz - this.min.z) / this.cell;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const k = Math.floor(z);
    if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > this.ny - 2 || k > nz - 2) return 0;
    const o = (j * nz + k) * nx + i;
    const q = this.cells;
    const up = o + nx * nz;
    const all = q[o]! + q[o + 1]! + q[o + nx]! + q[o + nx + 1]! + q[up]! + q[up + 1]! + q[up + nx]! + q[up + nx + 1]!;
    if (all === 0 || all === 8) return all / 8;
    const a = x - i;
    const b = y - j;
    const c = z - k;
    const low = (q[o]! * (1 - a) + q[o + 1]! * a) * (1 - c) + (q[o + nx]! * (1 - a) + q[o + nx + 1]! * a) * c;
    const high = (q[up]! * (1 - a) + q[up + 1]! * a) * (1 - c) + (q[up + nx]! * (1 - a) + q[up + nx + 1]! * a) * c;
    return low * (1 - b) + high * b;
  }
}

/** The open share (0..1) of the half ball over a point, near things counting most. */
function open(g: Grid, p: THREE.Vector3, n: THREE.Vector3, reach: number): number {
  let all = 0;
  let hit = 0;
  const off = g.cell * 1.25;
  const x = p.x + n.x * off;
  const y = p.y + n.y * off;
  const z = p.z + n.z * off;
  for (let i = 0; i < DIRS.length; i++) {
    const d = DIRS[i]!;
    const f = d.x * n.x + d.y * n.y + d.z * n.z;
    if (f < 0.12) continue;
    all += f;
    let left = 1;
    for (let s = g.cell * 1.3; s < reach; s += Math.max(g.cell, s * 0.35)) {
      left *= 1 - g.at(x + d.x * s, y + d.y * s, z + d.z * s) * (1 - (s / reach) * 0.75);
      if (left < 0.05) break;
    }
    hit += f * (1 - left);
  }
  return 1 - hit / all;
}

// ---- the step itself ----

const lift = new THREE.Vector3();

/** Work cut in small steps: whoever runs it may stop at every yield and go on in a later frame (models/prebuild.ts). */
export type Steps<T = void> = Generator<void, T>;
/** Runs all of it now. */
export function runSteps<T>(steps: Steps<T>): T {
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

/** The lean finishes asked for while a model is built ahead of time (null = done at once, as always). */
let held: Steps[] | null = null;
/** Runs `build`; the lean finishing it asks for comes back as steps to run later, in this order. */
export function holdFinish(build: () => void): Steps[] {
  const before = held;
  const mine: Steps[] = (held = []);
  try {
    build();
  } finally {
    held = before;
  }
  return mine;
}
/** For a builder that reads or changes what finishParts wrote: does what is held now. */
export function settleFinish(): void {
  for (const s of held?.splice(0) ?? []) runSteps(s);
}

/** Whole numbers for the graphics card. A plain loop: TypedArray.from with a function walks an iterator, much slower in a first build. */
function packed<T extends Int16Array | Uint16Array>(from: ArrayLike<number>, to: T, k: number): T {
  for (let i = 0; i < to.length; i++) to[i] = Math.round(from[i]! * k);
  return to;
}

/** Writes the finish into the parts (see the top of this file). Every geometry leaves without an index. */
export function finishParts(parts: readonly FinishPart[], o: FinishOpts = {}): void {
  if (held && o.lean) held.push(finishSteps(parts, o));
  else runSteps(finishSteps(parts, o));
}

/** How many triangles are looked at between two yields. */
const STEP_TRIS = 48;
function* finishSteps(parts: readonly FinishPart[], o: FinishOpts): Steps {
  const reach = o.reach ?? 0.42;
  const foot = o.foot ?? 0.3;
  const id = new THREE.Matrix4();
  const box = new THREE.Box3();
  const work: { part: FinishPart; place: THREE.Matrix4; turn: THREE.Matrix3 }[] = [];
  for (const p of parts) {
    if (p.geo.index) {
      const flat = p.geo.toNonIndexed();
      p.geo.setIndex(null);
      for (const k of Object.keys(flat.attributes)) p.geo.setAttribute(k, flat.attributes[k]!);
    }
    const pos = p.geo.attributes.position!.array;
    const s = shellsOf(pos, p.geo.attributes.normal!.array);
    const count = pos.length / 3;
    const fin = new Float32Array(count * 4);
    const coat = o.lean ? null : new Float32Array(count * 4);
    const col = new Float32Array(p.geo.attributes.color!.array);
    const place = p.place ?? id;
    const [a, b, c, n, g, u, v] = Array.from({ length: 7 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const q = new THREE.Vector3();
    const long = p.mat === 'wood';
    for (let t = 0; t < count / 3; t++) {
      const sh = s.shell[t]!;
      const m = s.mid[sh]!;
      // A steady number per loose board, from where it stands.
      const at = q.copy(m).applyMatrix4(place);
      const seed = Math.round(at.x * 97) * 31 + Math.round(at.y * 89) * 7 + Math.round(at.z * 101) * 131;
      a.fromArray(pos, t * 9);
      b.fromArray(pos, t * 9 + 3);
      c.fromArray(pos, t * 9 + 6);
      n.copy(b).sub(a).cross(v.copy(c).sub(a)).normalize();
      g.copy(p.grain ? lift.set(...p.grain).normalize() : s.along[sh]!);
      const cut = long && Math.abs(n.dot(g)) > 0.8;
      const layer = cut ? FINISH_MATS.end : FINISH_MATS[p.mat];
      if (long && !cut) {
        u.copy(n).cross(g).normalize();
        v.copy(g);
      } else {
        // No grain: laid on from the side the face looks at most, so a round thing has few seams.
        const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
        if (y >= x && y >= z) { u.set(1, 0, 0); v.set(0, 0, 1); }
        else if (x >= z) { u.set(0, 0, 1); v.set(0, 1, 0); }
        else { u.set(1, 0, 0); v.set(0, 1, 0); }
      }
      const [tu, tv] = TILE[layer] ?? TILE[FINISH_MATS.brass]!;
      const [su, sv] = [rnd(seed, 1), rnd(seed, 2)];
      const own = 1 + (rnd(seed, 3) - 0.5) * 2 * (p.vary ?? 0.12);
      const warm = 1 + (rnd(seed, 4) - 0.5) * 0.6 * (p.vary ?? 0.12);
      for (let k = 0; k < 3; k++) {
        const i = t * 3 + k;
        q.fromArray(pos, i * 3);
        if (coat && p.coat) {
          p.coat.color.toArray(coat, i * 4);
          coat[i * 4 + 3] = p.coat.at(q.x, q.y, q.z);
        }
        q.sub(m);
        fin[i * 4] = q.dot(u) / tu + su;
        fin[i * 4 + 1] = q.dot(v) / tv + sv;
        fin[i * 4 + 2] = layer;
        col[i * 3]! *= own * warm;
        col[i * 3 + 1]! *= own;
        col[i * 3 + 2]! *= own / warm;
      }
    }
    p.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    p.geo.setAttribute('aFin', new THREE.BufferAttribute(fin, 4));
    p.geo.setAttribute('aEdge', new THREE.BufferAttribute(s.edges, 4));
    if (coat) p.geo.setAttribute('aCoat', new THREE.BufferAttribute(coat, 4));
    for (let i = 0; i < count; i++) box.expandByPoint(q.fromArray(pos, i * 3).applyMatrix4(place));
    work.push({ part: p, place, turn: new THREE.Matrix3().getNormalMatrix(place) });
    yield;
  }
  if (!work.length) return;
  const size = box.getSize(new THREE.Vector3());
  const strength = o.ao ?? 1;
  let total = 0;
  for (const w of work) total += w.part.geo.attributes.position!.array.length / 9;
  let spare = (o.budget ?? total * 1.6) - total;
  /** Without a shadow to draw or to cut by, nobody asks how open a point is. */
  const shaded = strength !== 0 || spare > 0;
  const grid = new Grid(box, Math.max(o.lean ? 0.03 : 0.02, Math.max(size.x, size.y, size.z) / (o.lean ? 44 : 64)), foot > 0);
  const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  if (shaded) for (const w of work) {
    const p = w.part.geo.attributes.position!.array;
    for (let i = 0; i < p.length; i += 9) grid.fill(A.fromArray(p, i).applyMatrix4(w.place), B.fromArray(p, i + 3).applyMatrix4(w.place), C.fromArray(p, i + 6).applyMatrix4(w.place));
    yield;
  }
  const lights = (o.lights ?? []).map((l) => ({ ...l, at: new THREE.Vector3(...l.at), color: new THREE.Color(l.color) }));
  const glow = new THREE.Vector3();
  for (const w of work) {
    const geo = w.part.geo;
    const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
    const pos0 = geo.attributes.position!.array;
    const nor0 = geo.attributes.normal!.array;
    // Points are shared by place and direction: each is looked at once.
    const P: number[] = [];
    const M: number[] = [];
    const ao: number[] = [];
    const seat: number[] = [];
    const known = new Map<number, number>();
    const places = new Map<number, number>();
    const point = (x: number, y: number, z: number, a: number, b: number, c: number): number => {
      const k0 = vertexKey(x, y, z);
      let place = places.get(k0);
      if (place === undefined) places.set(k0, (place = places.size));
      const l = Math.hypot(a, b, c) || 1;
      const k = ((place * 64 + Math.round((a / l) * 20) + 24) * 64 + Math.round((b / l) * 20) + 24) * 64 + Math.round((c / l) * 20) + 24;
      let v = known.get(k);
      if (v === undefined) {
        known.set(k, (v = ao.length));
        P.push(x, y, z);
        M.push(a / l, b / l, c / l);
        seat.push(place);
        ao.push(!shaded ? 1 : open(grid, p.set(x, y, z).applyMatrix4(w.place), n.set(a, b, c).applyMatrix3(w.turn).normalize(), reach));
      }
      return v;
    };
    // A corner = its point, the triangle it was cut from, and its share of that triangle's three corners.
    let at: number[] = [];
    let from: number[] = [];
    let share: number[] = [];
    const cuts = spare > 0;
    for (let i = 0; i < pos0.length; i += 3) {
      if (i % (STEP_TRIS * 9) === 0) yield;
      at.push(point(pos0[i]!, pos0[i + 1]!, pos0[i + 2]!, nor0[i]!, nor0[i + 1]!, nor0[i + 2]!));
      if (!cuts) continue;
      from.push(Math.floor(i / 9));
      const c = (i / 3) % 3;
      share.push(+(c === 0), +(c === 1), +(c === 2));
    }
    // Cut an edge in two where the shadow in its middle is not the mean of its ends. Both triangles on it are cut, so nothing cracks.
    for (let round = 0; round < 3 && spare > 0; round++) {
      const off = new Map<number, number>();
      const mids = new Int32Array(at.length);
      const size = places.size + at.length;
      const edge = (i: number, j: number): number => Math.min(seat[at[i]!]!, seat[at[j]!]!) * size + Math.max(seat[at[i]!]!, seat[at[j]!]!);
      const after = (i: number): number => (i % 3 === 2 ? i - 2 : i + 1);
      for (let i = 0; i < at.length; i++) {
        const [a, b] = [at[i]! * 3, at[after(i)]! * 3];
        const len = Math.hypot(P[a]! - P[b]!, P[a + 1]! - P[b + 1]!, P[a + 2]! - P[b + 2]!);
        mids[i] = -1;
        if (len < 0.1) continue;
        const m = point((P[a]! + P[b]!) / 2, (P[a + 1]! + P[b + 1]!) / 2, (P[a + 2]! + P[b + 2]!) / 2, M[a]! + M[b]!, M[a + 1]! + M[b + 1]!, M[a + 2]! + M[b + 2]!);
        mids[i] = m;
        const d = Math.abs(ao[m]! - (ao[at[i]!]! + ao[at[after(i)]!]!) / 2) * Math.min(1, len * 3);
        const k = edge(i, after(i));
        if (d > 0.04) off.set(k, Math.max(d, off.get(k) ?? 0));
      }
      const list = [...off].sort((a, b) => b[1] - a[1]).slice(0, Math.floor(spare / 2));
      if (!list.length) break;
      const keep = new Set(list.map((c) => c[0]));
      const [at2, from2, share2]: [number[], number[], number[]] = [[], [], []];
      /** A corner as it was, or the middle of the side that starts there. */
      const put = (i: number, half: boolean): void => {
        const j = after(i);
        at2.push(half ? mids[i]! : at[i]!);
        from2.push(from[i]!);
        for (let c = 0; c < 3; c++) share2.push(half ? (share[i * 3 + c]! + share[j * 3 + c]!) / 2 : share[i * 3 + c]!);
      };
      for (let t = 0; t < at.length; t += 3) {
        const cut = [0, 1, 2].map((e) => mids[t + e]! >= 0 && keep.has(edge(t + e, t + ((e + 1) % 3))));
        const num = +cut[0]! + +cut[1]! + +cut[2]!;
        // Turned so that side 0 is cut (one cut), or side 2 is the whole one (two cuts).
        const r = num === 1 ? cut.indexOf(true) : num === 2 ? (cut.indexOf(false) + 1) % 3 : 0;
        const [a, b, c] = [t + r, t + ((r + 1) % 3), t + ((r + 2) % 3)];
        const tris: readonly (readonly [number, boolean])[] = num === 0 ? [[a, false], [b, false], [c, false]]
          : num === 1 ? [[a, false], [a, true], [c, false], [a, true], [b, false], [c, false]]
          : num === 2 ? [[a, true], [b, false], [b, true], [a, false], [a, true], [b, true], [a, false], [b, true], [c, false]]
          : [[a, false], [a, true], [c, true], [a, true], [b, false], [b, true], [c, true], [b, true], [c, false], [a, true], [b, true], [c, true]];
        for (const [i, half] of tris) put(i, half);
        spare -= num;
      }
      [at, from, share] = [at2, from2, share2];
    }
    yield;
    const total2 = at.length;
    for (const k of Object.keys(geo.attributes)) {
      const old = geo.attributes[k]!;
      const d = old.itemSize;
      const out = new Float32Array(total2 * d);
      if (!cuts) for (let i = 0; i < out.length; i++) out[i] = old.array[i]! + 0;
      else for (let i = 0; i < total2; i++) {
        const o = from[i]! * 3 * d;
        for (let q = 0; q < d; q++) out[i * d + q] = old.array[o + q]! * share[i * 3]! + old.array[o + d + q]! * share[i * 3 + 1]! + old.array[o + 2 * d + q]! * share[i * 3 + 2]!;
      }
      geo.setAttribute(k, new THREE.BufferAttribute(out, d));
    }
    const col = geo.attributes.color!.array;
    const fin = geo.attributes.aFin!.array;
    const coat = geo.attributes.aCoat?.array;
    const nor = geo.attributes.normal!.array;
    const lit = o.lean ? null : new Float32Array(total2 * 3);
    // Wax lets light through: its cracks turn amber instead of black.
    const wax = w.part.mat === 'wax';
    // The shadow's tint of each point. 0.86 open is a plain outer wall over a floor: that stays the given colour; a crack goes nearly black, and a little warm.
    const tint = new Float64Array(ao.length * 3);
    for (let i = 0; i < ao.length; i++) {
      const k = Math.min(1.12, Math.max(0.22, (Math.max(0, ao[i]!) / 0.86) ** (1.5 * strength)));
      tint[i * 3] = wax ? 0.3 + 0.7 * k : 0.08 + 0.92 * k;
      tint[i * 3 + 1] = wax ? 0.15 + 0.85 * k : 0.05 + 0.95 * k ** 1.1;
      tint[i * 3 + 2] = wax ? 0.04 + 0.96 * k : 0.06 + 0.94 * k ** 1.08;
    }
    for (let i = 0; i < total2; i++) {
      const o = at[i]!;
      p.set(P[o * 3]!, P[o * 3 + 1]!, P[o * 3 + 2]!).applyMatrix4(w.place);
      n.set(M[o * 3]!, M[o * 3 + 1]!, M[o * 3 + 2]!);
      n.toArray(nor, i * 3);
      for (let c = 0; c < 3; c++) {
        col[i * 3 + c]! *= tint[o * 3 + c]!;
        if (coat) coat[i * 4 + c]! *= tint[o * 3 + c]!;
      }
      fin[i * 4 + 2]! += foot > 0 ? 0.9 * (1 - step(foot * 0.12, foot, p.y)) : 0;
      if (!lit) continue;
      n.applyMatrix3(w.turn).normalize();
      for (const l of lights) {
        glow.copy(l.at).sub(p);
        const d = glow.length();
        const f = Math.max(0, 1 - d / l.reach) ** 2 * Math.max(0, 0.25 + 0.75 * (glow.dot(n) / Math.max(d, 1e-4))) * l.power;
        lit[i * 3]! += l.color.r * f;
        lit[i * 3 + 1]! += l.color.g * f;
        lit[i * 3 + 2]! += l.color.b * f;
      }
    }
    if (!lit) {
      geo.setAttribute('aFin', new THREE.BufferAttribute(packed(fin, new Int16Array(fin.length), 32767 / FIN_MAX), 4, true));
      geo.setAttribute('aEdge', new THREE.BufferAttribute(packed(geo.attributes.aEdge!.array, new Uint16Array(total2 * 4), 65535 / (FAR * 2)), 4, true));
    } else geo.setAttribute('aLamp', new THREE.BufferAttribute(lit, 3));
    geo.boundingBox = null;
    geo.boundingSphere = null;
  }
}

/** Puts the drawing side into a standard material's shader (call from onBeforeCompile; give the material a customProgramCacheKey). */
export function finishHook(sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }, lamp: { value: number } = { value: 1 }, lean = false): void {
  sh.uniforms.uFin = { value: finishTexture() };
  if (lean) {
    hookLean(sh);
    return;
  }
  sh.uniforms.uFinLamp = lamp;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aFin;\nattribute vec4 aEdge;\nattribute vec4 aCoat;\nattribute vec3 aLamp;\nvarying vec4 vFin;\nvarying vec4 vEdge;\nvarying vec4 vCoat;\nvarying vec3 vLamp;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFin = aFin;\n  vEdge = aEdge;\n  vCoat = aCoat;\n  vLamp = aLamp;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      uniform sampler2DArray uFin;
      uniform float uFinLamp;
      varying vec4 vFin;
      varying vec4 vEdge;
      varying vec4 vCoat;
      varying vec3 vLamp;
      float finL;
      float finWorn;
${SHINE_GLSL}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        finL = floor(vFin.z + 0.03);
        vec2 finT = texture(uFin, vec3(vFin.xy, finL < 7.5 ? finL : (finL == 9.0 || finL == 10.0) ? 4.0 : 0.0)).rg;
        if (finL > 7.5) finT.r = mix(0.5, finT.r, 0.3); // polished: only a breath of the brass pattern
        float finMetal = (finL == 3.0 || finL == 4.0) ? 1.0 : 0.0;
        vec3 finC = mix(diffuseColor.rgb, vCoat.rgb, smoothstep(0.44, 0.56, vCoat.a + (finT.g - 0.5) * 1.1 * step(0.001, vCoat.a)));
        finC *= finT.r * 2.0;
        // Dirt that climbed up from the floor, in patches.
        float finD = clamp((vFin.z - finL) / 0.9, 0.0, 1.0);
        finD = smoothstep(0.1, 0.95, finD + (finT.g - 0.5) * 0.7 * step(0.02, finD));
        finC = mix(finC, finC * vec3(0.62, 0.53, 0.47), finD);
        // Worn edges: d = how far the nearest outer edge is, dh = the nearest hollow.
        vec4 finO = vEdge + step(${FAR.toFixed(1)}, vEdge) * 50.0;
        vec4 finH = vEdge - ${FAR.toFixed(1)} + (1.0 - step(${FAR.toFixed(1)}, vEdge)) * 50.0;
        float finDo = min(min(finO.x, finO.y), min(finO.z, finO.w));
        float finDh = min(min(finH.x, finH.y), min(finH.z, finH.w));
        float finPx = max(1e-4, 0.5 * (length(dFdx(vViewPosition)) + length(dFdy(vViewPosition))));
        float finW = finL == 5.0 || finL == 0.0 || finL == 8.0 || finL > 10.5 ? 0.0 : 0.005 + 0.03 * max(0.0, finT.g * 3.0 - 1.75);
        finWorn = clamp((finW - finDo) / finPx + 0.5, 0.0, 1.0) * min(1.0, finW * 1.6 / finPx) * (1.0 - 0.6 * finD) * mix(0.3, 1.0, smoothstep(0.36, 0.6, finT.g));
        float finIn = (1.0 - smoothstep(0.0, 0.075, finDo)) * (1.0 - finWorn);
        finC *= 1.0 - 0.3 * finIn * step(0.001, finW);
        finC *= 1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.05, finDh));
        finC = mix(finC, finC * (finL == 3.0 ? 2.1 : 1.85) + vec3(0.035, 0.026, 0.019), finWorn * 0.62);
        diffuseColor.rgb = finC;
      }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      roughnessFactor = finL == 3.0 ? 0.5 : finL == 4.0 ? 0.34 : finL == 5.0 ? 0.32 : finL > 7.5 ? 0.6 : max(roughnessFactor, 0.82);')
    .replace('#include <opaque_fragment>', `if (finL == 3.0 || finL == 4.0) {
        // Metal: a soft sky above and a dark band at the horizon of what it mirrors.
        vec3 finR = reflect(-normalize(vViewPosition), normalize(vNormal));
        float finY = dot(finR, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        float finS = smoothstep(0.35, 0.95, finY);
        float finB = smoothstep(-0.75, -0.1, finY) * (1.0 - smoothstep(-0.1, 0.4, finY));
        float finK = finL == 4.0 ? 1.0 : 0.45;
        outgoingLight *= 1.0 + finK * (1.5 * finS * finS - 0.6 * finB);
        outgoingLight += finK * 0.1 * finS * finS * vec3(1.0, 0.84, 0.6) * diffuseColor.rgb;
      }
      if (finL > 7.5) outgoingLight = finShine(finL, outgoingLight, diffuseColor.rgb, normalize(vNormal), normalize(vViewPosition), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
      if (finL == 5.0) {
        // Wax: light goes through it, so it is amber where you look along its side, and shines in a soft streak.
        float finV = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight *= mix(vec3(0.4, 0.23, 0.1), vec3(1.08), smoothstep(0.0, 0.92, finV));
      }
      outgoingLight += (diffuseColor.rgb * 0.85 + 0.02) * vLamp * uFinLamp;
      #include <opaque_fragment>`);
}

/** How much of the pattern a lean model shows (1 = all). */
const LEAN_GRAIN = 0.72;
/** The same drawing without coat and lamps; the two attributes are unpacked. Made from finishHook's own text, so both always look alike. */
function hookLean(sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }): void {
  const full = { uniforms: {}, vertexShader: sh.vertexShader, fragmentShader: sh.fragmentShader };
  finishHook(full);
  const swap = (s: string, pairs: readonly (readonly [string, string])[]): string => pairs.reduce((t, [a, b]) => {
    if (!t.includes(a)) throw new Error(`finish: ${a} is gone`);
    return t.replace(a, b);
  }, s);
  sh.vertexShader = swap(full.vertexShader, [
    ['attribute vec4 aCoat;\nattribute vec3 aLamp;', ''],
    ['varying vec4 vCoat;\nvarying vec3 vLamp;', ''],
    ['vFin = aFin;', `vFin = aFin * ${FIN_MAX.toFixed(1)};`],
    ['vEdge = aEdge;', `vEdge = aEdge * ${(FAR * 2).toFixed(1)};`],
    ['vCoat = aCoat;\n  vLamp = aLamp;', ''],
  ]);
  sh.fragmentShader = swap(full.fragmentShader, [
    ['uniform float uFinLamp;', ''],
    ['varying vec4 vCoat;', ''],
    ['varying vec3 vLamp;', ''],
    ['mix(diffuseColor.rgb, vCoat.rgb, smoothstep(0.44, 0.56, vCoat.a + (finT.g - 0.5) * 1.1 * step(0.001, vCoat.a)))', 'diffuseColor.rgb'],
    ['finC *= finT.r * 2.0;', `finC *= mix(1.0, finT.r * 2.0, ${LEAN_GRAIN.toFixed(2)});`],
    // No warm cast from the finish itself (24 Dec): dirt and worn edges in grey; the candles bring the glow.
    ['finC * vec3(0.62, 0.53, 0.47)', 'finC * vec3(0.55, 0.53, 0.52)'],
    ['+ vec3(0.035, 0.026, 0.019), finWorn * 0.62)', '+ vec3(0.027), finWorn * 0.48)'],
    ['outgoingLight += (diffuseColor.rgb * 0.85 + 0.02) * vLamp * uFinLamp;', ''],
  ]);
}

let shared: THREE.MeshStandardMaterial | null = null;
/** The one shared material for finished things that stand still or need no uniforms of their own. */
export function finishMaterial(): THREE.MeshStandardMaterial {
  if (shared) return shared;
  shared = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  shared.onBeforeCompile = (sh) => finishHook(sh);
  shared.customProgramCacheKey = () => 'finish2';
  return shared;
}

let small: THREE.MeshStandardMaterial | null = null;
/** The attributes a material of this file reads besides position and normal (null = not one of ours): whoever merges or copies geometry keeps them. */
export const finishNeeds = (m: THREE.Material): readonly string[] | null => (m.userData.finishNeeds as string[] | undefined) ?? null;
/** The one material of everything finished with `lean` (rooms full of furniture). Its grain is calmer: it fills the picture. */
export function finishMaterialLean(): THREE.MeshStandardMaterial {
  if (small) return small;
  small = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  small.name = 'finishLean';
  small.userData.finishNeeds = ['color', 'aFin', 'aEdge'];
  hookOf(small);
  return small;
}
const hookOf = (m: THREE.Material): void => {
  m.onBeforeCompile = (sh) => finishHook(sh, undefined, true);
  m.customProgramCacheKey = () => 'finishLean2';
};
/** A copy of a material (a see-through one, say) that keeps the finish: three's clone() forgets the shader hook. */
export function cloneFinished(m: THREE.Material): THREE.Material {
  const c = m.clone();
  if (finishNeeds(m)) hookOf(c);
  return c;
}

export interface FinishObjectOpts extends FinishOpts {
  /** What a mesh is made of; null = leave it alone (glass, flames). */
  matOf?: (mesh: THREE.Mesh) => FinishMat | null;
}
/** Finishes a built model in place: every opaque standard mesh in it, plain or vertex-coloured. Its geometry must be its own (it is changed). */
export function finishObject<T extends THREE.Object3D>(root: T, o: FinishObjectOpts = {}): T {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const parts: FinishPart[] = [];
  root.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || !(m.material instanceof THREE.MeshStandardMaterial) || m.material.transparent) return;
    const mat = o.matOf ? o.matOf(m) : 'wood';
    if (!mat) return;
    const geo = m.geometry as THREE.BufferGeometry;
    const n = geo.attributes.position!.count;
    const c = m.material.color;
    const old = m.material.vertexColors ? geo.attributes.color : undefined;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set(old ? [old.getX(i) * c.r, old.getY(i) * c.g, old.getZ(i) * c.b] : [c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k);
    m.material = finishMaterial();
    parts.push({ geo, mat, place: back.clone().multiply(m.matrixWorld) });
  });
  finishParts(parts, o);
  return root;
}
