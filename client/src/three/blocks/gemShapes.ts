// B1 (21 Dec, artist): the REAL shapes of the ultra rare and legendary blocks (docs: Blokken uiterlijk, hoofdstuk 5). One merged geometry per
// shape, faces grouped by material index (0..5 as BoxGeometry: +x, -x, +y top, -y, +z, -z) so it draws exactly like a cube (the look's side
// and top materials apply, bevel and gem cut included). Frame = block-centred (y from -h/2 to +h/2), like shapeGeo.ts.
//   bevel   the CHAMFERED cube: 6 faces, 12 edge strips, 8 corner triangles = 44 triangles. The edge strips show the outer band of the
//           face texture, so the painted cut (gemLooks.ts) and the real chamfer line up.
//   crown   hearthstar: the bevel cube + a low FLAME CROWN on top (a plinth, a ring of 8 flames, one tall centre flame) = 92 triangles.
//   bowl    moonwell: the bevel cube + a raised stone rim round a sunk water mirror (the moon shows in the water) = 70 triangles.
//   spires  quartz: the bevel cube + three crystal points that break the top edge = 80 triangles.
//   caps    glowshroom: the bevel cube + three small glowing mushrooms on top = 80 triangles.
// Pure maths + three.js geometry (tested in Node: gemShapes.test.ts). No new material, no new draw call (same six groups).
import * as THREE from 'three';
import { getBlockType, isBlockId } from '@pixel-hotel/shared';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';
import { TOPPER_TEXELS } from './b1Faces.ts';

/** The texture coordinate of the centre of texel (x, y) of a 32 face (y down): toppers take their colour from the top face's design. */
const tx = (p: readonly [number, number]): UV => [(p[0] + 0.5) / 32, 1 - (p[1] + 0.5) / 32];

export type GemShapeKind = 'bevel' | 'crown' | 'bowl' | 'spires' | 'caps';
export const GEM_SHAPE_KINDS: readonly GemShapeKind[] = ['bevel', 'crown', 'bowl', 'spires', 'caps'];
export function isGemShapeKind(v: unknown): v is GemShapeKind {
  return typeof v === 'string' && (GEM_SHAPE_KINDS as readonly string[]).includes(v);
}

/** The chamfer of the cut cube (world units, about 2 texels of the 32 texel face). */
export const GEM_CHAMFER = 0.07;
/** Triangle budgets (the guide: bevel 44, a topper at most 40 extra, a legendary at most 120 in all). */
export const GEM_SHAPE_TRIS: Readonly<Record<GemShapeKind, number>> = { bevel: 44, crown: 92, bowl: 70, spires: 80, caps: 80 };
/** How far a topper rises above the top of the cube (world units): the icon frame needs it. */
export const GEM_TOPPER_H: Readonly<Record<GemShapeKind, number>> = { bevel: 0, crown: 0.36, bowl: 0.1, spires: 0.32, caps: 0.22 };

type V3 = readonly [number, number, number];
type UV = readonly [number, number];

// face tables: material index, outward normal, texture u and v axes (BoxGeometry's orientation)
const FACES: readonly { mat: number; n: V3; u: V3; v: V3 }[] = [
  { mat: 0, n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { mat: 1, n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { mat: 2, n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { mat: 3, n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { mat: 4, n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { mat: 5, n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

class Builder {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly uv: number[] = [];
  readonly byMat: number[][] = [[], [], [], [], [], []];
  tris = 0;

  constructor(private readonly w: number, private readonly h: number) {}

  /** The texture coordinates of a point as seen on face `mat` (projected along the face normal). */
  project(mat: number, p: V3): UV {
    const f = FACES[mat]!;
    return [0.5 + dot(p, f.u) / this.w, 0.5 + dot(p, f.v) / (f.v[1] !== 0 ? this.h : this.w)];
  }

  /** One triangle on material `mat`, wound to face `out`; uvs given or projected. */
  tri(mat: number, out: V3, a: V3, b: V3, c: V3, ua?: UV, ub?: UV, uc?: UV): void {
    const e1: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    let pts: V3[] = [a, b, c];
    let uvs: UV[] = [ua ?? this.project(mat, a), ub ?? this.project(mat, b), uc ?? this.project(mat, c)];
    if (dot(n, out) < 0) {
      pts = [a, c, b];
      uvs = [uvs[0]!, uvs[2]!, uvs[1]!];
      n = [-n[0], -n[1], -n[2]];
    }
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    const base = this.pos.length / 3;
    pts.forEach((p, i) => {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0] / len, n[1] / len, n[2] / len);
      this.uv.push(uvs[i]![0], uvs[i]![1]);
      this.byMat[mat]!.push(base + i);
    });
    this.tris++;
  }

  quad(mat: number, out: V3, a: V3, b: V3, c: V3, d: V3, uvs?: readonly [UV, UV, UV, UV]): void {
    this.tri(mat, out, a, b, c, uvs?.[0], uvs?.[1], uvs?.[2]);
    this.tri(mat, out, a, c, d, uvs?.[0], uvs?.[2], uvs?.[3]);
  }

  geometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const index: number[] = [];
    this.byMat.forEach((list, mat) => {
      if (!list.length) return;
      geo.addGroup(index.length, list.length, mat);
      index.push(...list);
    });
    geo.setIndex(index);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }
}

/** The chamfered cube: 6 + 12 x 2 + 8 = 44 triangles. */
function addBevel(m: Builder, w: number, h: number, c: number): void {
  const H: V3 = [w / 2, h / 2, w / 2];
  const at = (axes: readonly [number, number, number], vals: readonly [number, number, number]): V3 => {
    const p: [number, number, number] = [0, 0, 0];
    axes.forEach((a, i) => (p[a] = vals[i]!));
    return p;
  };
  // faces, inset by the chamfer on both tangent axes
  for (const f of FACES) {
    const a = f.n.findIndex((x) => x !== 0);
    const s = f.n[a]!;
    const [b, d] = [0, 1, 2].filter((i) => i !== a) as [number, number];
    const ib = H[b]! - c;
    const id = H[d]! - c;
    m.quad(f.mat, f.n, at([a, b, d], [s * H[a]!, -ib, -id]), at([a, b, d], [s * H[a]!, ib, -id]), at([a, b, d], [s * H[a]!, ib, id]), at([a, b, d], [s * H[a]!, -ib, id]));
  }
  // edges: one strip per pair of axes and sign pair, on the material of the more important face (top, then bottom, then the z faces)
  const matOf = (sx: number, sy: number, sz: number, axes: readonly number[]): number => {
    if (axes.includes(1)) return sy > 0 ? 2 : 3;
    return sz > 0 ? 4 : 5; // a vertical edge (x and z)
    void sx;
  };
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) {
    const e = 3 - a - b;
    for (const sa of [-1, 1]) {
      for (const sb of [-1, 1]) {
        const s: [number, number, number] = [0, 0, 0];
        s[a] = sa;
        s[b] = sb;
        const mat = matOf(s[0], s[1], s[2], [a, b]);
        const ie = H[e]! - c;
        const out: V3 = [s[0], s[1], s[2]];
        const p1 = (t: number): V3 => at([a, b, e], [sa * H[a]!, sb * (H[b]! - c), t]);
        const p2 = (t: number): V3 => at([a, b, e], [sa * (H[a]! - c), sb * H[b]!, t]);
        m.quad(mat, out, p1(-ie), p1(ie), p2(ie), p2(-ie));
      }
    }
  }
  // corners
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const mat = sy > 0 ? 2 : 3;
        m.tri(mat, [sx, sy, sz], [sx * H[0], sy * (H[1] - c), sz * (H[2] - c)], [sx * (H[0] - c), sy * H[1], sz * (H[2] - c)], [sx * (H[0] - c), sy * (H[1] - c), sz * H[2]]);
      }
    }
  }
}

/** A pyramid with an n-sided base (round: a cone-ish crown flame), the base centre at (cx, y0, cz), no bottom (never seen). */
function addPyramid(m: Builder, mat: number, cx: number, y0: number, cz: number, r: number, hh: number, sides: number, uvBase: UV, uvTip: UV, spin = 0): void {
  const rim = (i: number): V3 => [cx + Math.cos(spin + (i / sides) * Math.PI * 2) * r, y0, cz + Math.sin(spin + (i / sides) * Math.PI * 2) * r];
  const tip: V3 = [cx, y0 + hh, cz];
  for (let i = 0; i < sides; i++) {
    const a = rim(i);
    const b = rim(i + 1);
    const mid: V3 = [(a[0] + b[0]) / 2 - cx, 0.35 * hh, (a[2] + b[2]) / 2 - cz];
    m.tri(mat, mid, a, b, tip, uvBase, uvBase, uvTip);
  }
}

/** An upright box with its top face (4 sides + top = 10 triangles), UVs one flat point. */
function addPlinth(m: Builder, mat: number, y0: number, y1: number, half: number, uv: UV): void {
  const p = (x: number, y: number, z: number): V3 => [x, y, z];
  const c = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = c[i]!;
    const [x1, z1] = c[(i + 1) % 4]!;
    const out: V3 = [(x0 + x1) / 2, 0, (z0 + z1) / 2];
    m.quad(mat, out, p(x0, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z0), [uv, uv, uv, uv]);
  }
  m.quad(mat, [0, 1, 0], p(-half, y1, -half), p(half, y1, -half), p(half, y1, half), p(-half, y1, half), [uv, uv, uv, uv]);
}

function addCrown(m: Builder, top: number): void {
  // the flames are coloured from the hearth star's left arm (b1Faces TOPPER_TEXELS.crown): walnut band, orange flames with butter tips,
  // the tall centre flame running orange -> butter -> white
  const T = TOPPER_TEXELS.crown;
  addPlinth(m, 2, top, top + 0.04, 0.3, tx(T.plinth)); // 10
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const tall = i % 2 === 0;
    addPyramid(m, 2, Math.cos(a) * 0.23, top + 0.04, Math.sin(a) * 0.23, 0.062, tall ? 0.2 : 0.13, 4, tx(T.base), tx(tall ? T.mid : T.base), a); // 4 each
  }
  addPyramid(m, 2, 0, top + 0.04, 0, 0.12, 0.32, 6, tx(T.base), tx(T.tip)); // 6
}

function addBowl(m: Builder, w: number, top: number): void {
  const out = w / 2 - GEM_CHAMFER - 0.02;
  const inn = out - 0.12;
  const rimH = 0.09;
  const y1 = top + rimH;
  const P = (x: number, y: number, z: number): V3 => [x, y, z];
  // the rim: outer walls, inner walls, top ring (four trapezoids): 8 + 8 + 8 = 24 triangles
  const sq = (r: number, y: number): V3[] => [P(-r, y, -r), P(r, y, -r), P(r, y, r), P(-r, y, r)];
  const oLo = sq(out, top), oHi = sq(out, y1), iLo = sq(inn, top), iHi = sq(inn, y1);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const mid: V3 = [(oLo[i]![0] + oLo[j]![0]) / 2, 0, (oLo[i]![2] + oLo[j]![2]) / 2];
    m.quad(2, mid, oLo[i]!, oLo[j]!, oHi[j]!, oHi[i]!);
    m.quad(2, [-mid[0], 0, -mid[2]], iLo[i]!, iLo[j]!, iHi[j]!, iHi[i]!);
    m.quad(2, [0, 1, 0], oHi[i]!, oHi[j]!, iHi[j]!, iHi[i]!);
  }
  // the water mirror (2 triangles), a hair above the cube's top; the moon of the top texture shows in it
  const wy = top + 0.035;
  m.quad(2, [0, 1, 0], P(-inn, wy, -inn), P(inn, wy, -inn), P(inn, wy, inn), P(-inn, wy, inn));
}

function addSpires(m: Builder, top: number): void {
  const T = TOPPER_TEXELS.spires;
  const light = tx(T.body);
  const tipc = tx(T.upper);
  // three crystal points, each a 4-sided prism with a pointed tip (12 triangles)
  const pts: readonly [number, number, number, number, number][] = [[-0.2, 0.06, 0.07, 0.2, 0.12], [0.1, -0.14, 0.06, 0.15, 0.1], [0.19, 0.16, 0.05, 0.1, 0.08]];
  for (const [x, z, s, body, tip] of pts) {
    const lo = (i: number): V3 => [x + (i === 0 || i === 3 ? -s : s), top, z + (i < 2 ? -s : s)];
    const hi = (i: number): V3 => [lo(i)[0] * 0.82 + x * 0.18, top + body, lo(i)[2] * 0.82 + z * 0.18];
    const order = [0, 1, 2, 3];
    for (let k = 0; k < 4; k++) {
      const i = order[k]!;
      const j = order[(k + 1) % 4]!;
      const outv: V3 = [(lo(i)[0] + lo(j)[0]) / 2 - x, 0, (lo(i)[2] + lo(j)[2]) / 2 - z];
      m.quad(2, outv, lo(i), lo(j), hi(j), hi(i), [light, light, tipc, tipc]);
      m.tri(2, outv, hi(i), hi(j), [x, top + body + tip, z], tipc, tipc, tx(T.tip));
    }
  }
}

function addCaps(m: Builder, top: number): void {
  // three glowing mushrooms: a 3-sided stem and a 6-sided flat cap (12 triangles each); colours from the top face (TOPPER_TEXELS.caps)
  const cyan = tx(TOPPER_TEXELS.caps.cap);
  const cream = tx(TOPPER_TEXELS.caps.stem);
  const caps: readonly [number, number, number, number][] = [[-0.2, 0.08, 0.13, 0.1], [0.14, -0.14, 0.1, 0.14], [0.17, 0.17, 0.08, 0.08]];
  for (const [x, z, r, stem] of caps) {
    const sr = r * 0.28;
    // the stem: a triangular prism (3 sides = 6 triangles)
    const lo = (i: number): V3 => [x + Math.cos((i / 3) * Math.PI * 2) * sr, top, z + Math.sin((i / 3) * Math.PI * 2) * sr];
    const hi = (i: number): V3 => [lo(i)[0], top + stem, lo(i)[2]];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      m.quad(2, [lo(i)[0] + lo(j)[0] - 2 * x, 0, lo(i)[2] + lo(j)[2] - 2 * z], lo(i), lo(j), hi(j), hi(i), [cream, cream, cream, cream]);
    }
    addPyramid(m, 2, x, top + stem, z, r, r * 0.55, 6, cyan, cyan);
  }
}

/** The geometry of a gem shape (block-centred, `grow` widens the cube like shapeGeo's crack overlay). */
export function gemShapeGeometry(kind: GemShapeKind, grow = 0): THREE.BufferGeometry {
  const w = BLOCK_W + grow;
  const h = BLOCK_H + grow;
  const m = new Builder(w, h);
  addBevel(m, w, h, GEM_CHAMFER);
  const top = h / 2;
  if (kind === 'crown') addCrown(m, top);
  else if (kind === 'bowl') addBowl(m, w, top);
  else if (kind === 'spires') addSpires(m, top);
  else if (kind === 'caps') addCaps(m, top);
  return m.geometry();
}

/** Triangles of a gem shape, counted from the real geometry (tests, the report). */
export function gemShapeTriangles(kind: GemShapeKind): number {
  const g = gemShapeGeometry(kind);
  const n = (g.getIndex()?.count ?? 0) / 3;
  g.dispose();
  return n;
}

/** Which blocks wear a gem shape: every ULTRA RARE and LEGENDARY cube (the chamfered cut); four of them a topper, but only while
 *  nothing stands on them (a block on top hides the topper: then the plain chamfered cube). Stairs, slabs and other shapes keep theirs. */
const TOPPERS: Readonly<Record<string, GemShapeKind>> = { hearthstar: 'crown', moonwell: 'bowl', quartz: 'spires', glowshroom: 'caps' };
export function gemShapeOf(id: string, open = true): GemShapeKind | null {
  if (!isBlockId(id)) return null;
  const rank = getBlockType(id).rank;
  if (rank !== 'ultra_rare' && rank !== 'legendary') return null;
  const topper = TOPPERS[id];
  return topper && open ? topper : 'bevel';
}

const shapeCache = new Map<string, THREE.BufferGeometry>();
/** The shared geometry of a gem shape (cached per kind and grow). */
export function gemShapeCached(kind: GemShapeKind, grow = 0): THREE.BufferGeometry {
  const key = `${kind}:${grow}`;
  let g = shapeCache.get(key);
  if (!g) shapeCache.set(key, (g = gemShapeGeometry(kind, grow)));
  return g;
}
