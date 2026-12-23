// B1 (21 Dec, artist): the REAL shapes of the ultra rare and legendary blocks (docs: Blokken uiterlijk, hoofdstuk 5). One merged geometry per
// shape, faces grouped by material index (0..5 as BoxGeometry: +x, -x, +y top, -y, +z, -z) so it draws exactly like a cube (the look's side
// and top materials apply, bevel and gem cut included). Frame = block-centred (y from -h/2 to +h/2), like shapeGeo.ts.
//   bevel   the CHAMFERED cube: 6 faces, 12 edge strips, 8 corner triangles = 44 triangles. The edge strips show the outer band of the
//           face texture, so the painted cut (gemLooks.ts) and the real chamfer line up.
//   crown   hearthstar: the bevel cube + a low FLAME CROWN on top (a plinth, a ring of 8 flames, one tall centre flame) = 92 triangles.
//   bowl    moonwell: the bevel cube + a raised stone rim round a sunk water mirror (the moon shows in the water) = 70 triangles.
//   spires  quartz: the bevel cube + three crystal points that break the top edge = 80 triangles.
//   caps    glowshroom: the bevel cube + three small glowing mushrooms on top = 80 triangles.
// B3 (21 Dec): two RARE blocks have a shape of their own as well (small budgets, no cut):
//   bow     gift box: the plain cube + a ribbon bow (two loops, two tails, a knot) = 46 triangles.
//   hood    toadstool: a round-shouldered cap over a narrower stem, the cap hangs over it on all sides = 30 triangles.
// OWN WORLDS (23 Dec): 'padlock' world lock: a stout gold padlock with a keyhole on all four sides under a steel shackle = 94 triangles. Always.
// B5 (22 Dec): three blocks are a small turned MODEL (8 sides, flat colours from fixed texels of their side face, b5Faces.ts TOY_TEXELS):
//   bell     call bell: a brass bell (flared lip, waist, shoulder, knob) on a wooden foot = 118 triangles. Only on the top of a stack.
//   cushion  spring cushion: a plump pillow with one gold button and four tassels over a wooden spring box = 136 triangles. Top of a stack.
//   bollard  rope post: a round mooring post with two rope wraps and a wider head = 182 triangles. Always (things may stand on its head).
// Pure maths + three.js geometry (tested in Node: gemShapes.test.ts). No new material, no new draw call (same six groups).
import * as THREE from 'three';
import { getBlockType, isBlockId, WORLD_LOCK_ID } from '@pixel-hotel/shared';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';
import { TOPPER_TEXELS } from './b1Faces.ts';
import { TOY_TEXELS } from './b5Faces.ts';

/** The texture coordinate of the centre of texel (x, y) of a 32 face (y down): toppers take their colour from the top face's design. */
const tx = (p: readonly [number, number]): UV => [(p[0] + 0.5) / 32, 1 - (p[1] + 0.5) / 32];

export type GemShapeKind = 'bevel' | 'crown' | 'bowl' | 'spires' | 'caps' | 'bow' | 'hood' | 'bell' | 'cushion' | 'bollard' | 'padlock';
export const GEM_SHAPE_KINDS: readonly GemShapeKind[] = ['bevel', 'crown', 'bowl', 'spires', 'caps', 'bow', 'hood', 'bell', 'cushion', 'bollard', 'padlock'];
/** B5: the kinds that are a whole small model (no cube under them): no cube-face emblems, their own triangle budget. */
export const TOY_SHAPE_KINDS: ReadonlySet<GemShapeKind> = new Set(['bell', 'cushion', 'bollard', 'padlock']);
/** B5: triangles a toy shape may cost (the guide: a toy model under 300). */
export const TOY_SHAPE_TRI_BUDGET = 300;
export function isGemShapeKind(v: unknown): v is GemShapeKind {
  return typeof v === 'string' && (GEM_SHAPE_KINDS as readonly string[]).includes(v);
}

/** The chamfer of the cut cube (world units, about 2 texels of the 32 texel face). */
export const GEM_CHAMFER = 0.07;
/** Triangle budgets (the guide: bevel 44, a topper at most 40 extra, a legendary at most 120 in all). */
export const GEM_SHAPE_TRIS: Readonly<Record<GemShapeKind, number>> = { bevel: 44, crown: 92, bowl: 70, spires: 80, caps: 80, bow: 46, hood: 30, bell: 112, cushion: 136, bollard: 182, padlock: 94 };
/** How far a topper rises above the top of the cube (world units): the icon frame needs it. */
export const GEM_TOPPER_H: Readonly<Record<GemShapeKind, number>> = { bevel: 0, crown: 0.36, bowl: 0.1, spires: 0.32, caps: 0.22, bow: 0.2, hood: 0, bell: 0, cushion: 0, bollard: 0, padlock: 0 };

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

  /** `projected` = every face takes projected texture coordinates, the given flat ones are ignored (the crack overlay of a toy shape). */
  constructor(private readonly w: number, private readonly h: number, private readonly projected = false) {}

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
    if (this.projected) ua = ub = uc = undefined;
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

/** The plain cube (12 triangles), the gift box under its bow. */
function addCube(m: Builder, w: number, h: number): void {
  for (const f of FACES) {
    const at = (a: number, b: number): V3 => [0, 1, 2].map((i) => (f.n[i]! + f.u[i]! * a + f.v[i]! * b) * (i === 1 ? h : w) / 2) as unknown as V3;
    m.quad(f.mat, f.n, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
  }
}

/** Gift box: two upright loops (a fat wedge with a dark mouth) and two flat tails round a knot, along the two diagonals of the top. */
function addBow(m: Builder, top: number): void {
  const lit = tx([15, 3]); // ribbon butter
  const dark = tx([18, 3]); // its gold shaded edge
  const at = (dir: number, along: number, side: number, y: number): V3 => {
    const c = Math.SQRT1_2;
    // loops lie across the screen (the view looks along x = z), so both show from the front
    return [(along * dir + side) * c, top + y, (-along * dir + side) * c];
  };
  for (const dir of [-1, 1]) {
    // a loop: narrow and low at the knot, wide and high at its outer end (4 sides + the end = 10 triangles)
    const n = [at(dir, 0.03, -0.05, 0.02), at(dir, 0.03, 0.05, 0.02), at(dir, 0.03, 0.05, 0.12), at(dir, 0.03, -0.05, 0.12)];
    const f = [at(dir, 0.32, -0.12, 0.01), at(dir, 0.32, 0.12, 0.01), at(dir, 0.27, 0.11, 0.19), at(dir, 0.27, -0.11, 0.19)];
    const mid = at(dir, 0.17, 0, 0.08);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const out: V3 = [(n[i]![0] + n[j]![0] + f[i]![0] + f[j]![0]) / 4 - mid[0], (n[i]![1] + n[j]![1] + f[i]![1] + f[j]![1]) / 4 - mid[1], (n[i]![2] + n[j]![2] + f[i]![2] + f[j]![2]) / 4 - mid[2]];
      const c = i === 2 ? lit : dark;
      m.quad(2, out, n[i]!, n[j]!, f[j]!, f[i]!, [c, c, c, c]);
    }
    m.quad(2, at(dir, 1, 0, -top), f[0]!, f[1]!, f[2]!, f[3]!, [dark, dark, dark, dark]);
    // a tail toward the viewer (one flat strip, 2 triangles, a hair above the top)
    const t: V3[] = [at(dir, 0, 0.04, 0.03), at(dir, 0.1, 0.02, 0.03), at(dir, 0.22, 0.3, 0.012), at(dir, 0.08, 0.34, 0.012)];
    m.quad(2, [0, 1, 0], t[0]!, t[1]!, t[2]!, t[3]!, [lit, lit, lit, lit]);
  }
  // the knot
  addPlinth(m, 2, top, top + 0.16, 0.075, lit);
}

/** Toadstool: the cap (sloped shoulders, a full-width rim) over a narrower stem. The side texture's cap half and stem half fall on them. */
function addHood(m: Builder, w: number, h: number): void {
  const r = w / 2;
  const inTop = r - 0.13;
  const stem = r - 0.15;
  const y = [-h / 2, h / 2 - (15 / 32) * h, h / 2 - 0.13, h / 2] as const;
  const ring = (s: number, yy: number): V3[] => [[-s, yy, -s], [s, yy, -s], [s, yy, s], [-s, yy, s]];
  const mats = [5, 0, 4, 1]; // the sides between ring corners: -z, +x, +z, -x
  const [s0, s1, u, c0, c1, t] = [ring(stem, y[0]), ring(stem, y[1]), ring(r, y[1]), ring(r, y[1]), ring(r, y[2]), ring(inTop, y[3])];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const n = FACES[mats[i]!]!.n;
    m.quad(mats[i]!, n, s0[i]!, s0[j]!, s1[j]!, s1[i]!); // stem
    m.quad(mats[i]!, n, c0[i]!, c0[j]!, c1[j]!, c1[i]!); // rim
    m.quad(2, [n[0], 1, n[2]], c1[i]!, c1[j]!, t[j]!, t[i]!); // shoulder
  }
  m.quad(2, [0, 1, 0], t[0]!, t[1]!, t[2]!, t[3]!);
  m.quad(3, [0, -1, 0], u[0]!, u[1]!, u[2]!, u[3]!); // the gills
  m.quad(3, [0, -1, 0], s0[0]!, s0[1]!, s0[2]!, s0[3]!);
}

/** B5: one ring of a turned shape: 8 corners round the y axis at height y, flat sides facing the four axes. `sq` 0 = a regular octagon,
 *  toward 1 = a square with small cut corners (the pillow). */
function ring8(r: number, y: number, sq = 0): V3[] {
  const k = r * (Math.SQRT2 - 1 + sq * (2 - Math.SQRT2));
  return [[r, y, -k], [r, y, k], [k, y, r], [-k, y, r], [-r, y, k], [-r, y, -k], [-k, y, -r], [k, y, -r]];
}
/** B5: a turned shape from a profile (bottom to top): between two rings 8 quads in the flat colour `c` of the lower ring (a function
 *  gives a colour per side: the rope's twist). Rings at the same height make a flat shelf. All on the +z side material (the side face). */
function addTurned(m: Builder, profile: readonly { r: number; y: number; sq?: number; c: UV | ((side: number) => UV) }[]): void {
  for (let s = 0; s + 1 < profile.length; s++) {
    const [lo, hi] = [profile[s]!, profile[s + 1]!];
    const [a, b] = [ring8(lo.r, lo.y, lo.sq), ring8(hi.r, hi.y, hi.sq)];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const rad: V3 = [a[i]![0] + a[j]![0], 0, a[i]![2] + a[j]![2]];
      const len = Math.hypot(rad[0], rad[2]) || 1;
      const dy = hi.y - lo.y;
      const out: V3 = [(rad[0] / len) * dy, lo.r - hi.r, (rad[2] / len) * dy];
      const c = typeof lo.c === 'function' ? lo.c(i) : lo.c;
      m.quad(4, out, a[i]!, a[j]!, b[j]!, b[i]!, [c, c, c, c]);
    }
  }
}
/** B5: the flat lid of a ring (6 triangles), in a flat colour of the side face, or (no colour) showing the middle of the TOP face. */
function addLid(m: Builder, r: number, y: number, sq: number, c?: UV): void {
  const p = ring8(r, y, sq);
  for (let i = 1; i + 1 < 8; i++) {
    if (c) m.tri(4, [0, 1, 0], p[0]!, p[i]!, p[i + 1]!, c, c, c);
    else m.tri(2, [0, 1, 0], p[0]!, p[i]!, p[i + 1]!);
  }
}
/** A box from y0 to y1 with its top (10 triangles) in two flat colours of the side face. */
function addSlab(m: Builder, y0: number, y1: number, half: number, side: UV, top: UV): void {
  const c = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = c[i]!;
    const [x1, z1] = c[(i + 1) % 4]!;
    m.quad(4, [(x0 + x1) / 2, 0, (z0 + z1) / 2], [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [side, side, side, side]);
  }
  m.quad(4, [0, 1, 0], [-half, y1, -half], [half, y1, -half], [half, y1, half], [-half, y1, half], [top, top, top, top]);
}

/** Call bell: a wooden foot, the brass bell on it (lip, waist, shoulder), a knob. The lit and shaded brass tones fall on its west and east. */
function addBell(m: Builder, h: number): void {
  const T = TOY_TEXELS.bell;
  const y = (t: number): number => -h / 2 + t * h;
  addSlab(m, y(0), y(0.17), 0.4, tx(T.wood), tx(T.edge)); // 10
  const brass = (side: number): UV => tx(side === 4 || side === 5 ? T.lit : side === 0 || side === 1 ? T.shade : T.brass);
  addTurned(m, [
    { r: 0.37, y: y(0.17), c: tx(T.lip) },
    { r: 0.37, y: y(0.24), c: brass },
    { r: 0.27, y: y(0.42), c: brass },
    { r: 0.25, y: y(0.68), c: brass },
    { r: 0.15, y: y(0.84), c: tx(T.lit) },
    { r: 0.06, y: y(0.87), c: tx(T.knob) },
  ]); // 80
  addTurned(m, [{ r: 0.075, y: y(0.87), c: tx(T.shade) }, { r: 0.075, y: y(1), c: tx(T.shade) }]); // 16
  addLid(m, 0.075, y(1), 0, tx(T.lit)); // 6
}

/** Spring cushion: a wooden spring box, a plump pillow (square with cut corners) that bulges over it, one gold button, four tassels. */
function addCushion(m: Builder, w: number, h: number): void {
  const T = TOY_TEXELS.cushion;
  const y = (t: number): number => -h / 2 + t * h;
  const r = w / 2;
  addSlab(m, y(0), y(0.3), r - 0.06, tx(T.wood), tx(T.seam)); // 10
  addTurned(m, [
    { r: r - 0.05, y: y(0.3), sq: 0.7, c: tx(T.seam) },
    { r, y: y(0.48), sq: 0.55, c: tx(T.red) },
    { r, y: y(0.72), sq: 0.55, c: tx(T.red) },
    { r: r - 0.1, y: y(0.93), sq: 0.5, c: tx(T.lit) },
    { r: 0.1, y: y(0.88), sq: 0, c: tx(T.gold) },
  ]); // 64: the last band is the top, sinking to the button
  addTurned(m, [{ r: 0.085, y: y(0.88), c: tx(T.gold) }, { r: 0.085, y: y(0.93), c: tx(T.gold) }]); // 16
  addLid(m, 0.085, y(0.93), 0, tx(T.gold)); // 6
  // a gold tassel hanging at each cut corner (a slim box)
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const cx = sx * (r - 0.07);
    const cz = sz * (r - 0.07);
    const q = 0.045;
    const [y0, y1] = [y(0.36), y(0.58)];
    const c: V3[] = [[cx - q, 0, cz - q], [cx + q, 0, cz - q], [cx + q, 0, cz + q], [cx - q, 0, cz + q]];
    const g = tx(T.gold);
    for (let i = 0; i < 4; i++) {
      const [a, b] = [c[i]!, c[(i + 1) % 4]!];
      m.quad(4, [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz], [a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]], [g, g, g, g]);
    }
    m.quad(4, [0, 1, 0], [c[0]![0], y1, c[0]![2]], [c[1]![0], y1, c[1]![2]], [c[2]![0], y1, c[2]![2]], [c[3]![0], y1, c[3]![2]], [g, g, g, g]);
  } // 40
}

/** Rope post: a round post with two rope wraps that stand proud of it and a wider head; the head shows the end grain of the top face. */
function addBollard(m: Builder, h: number): void {
  const T = TOY_TEXELS.bollard;
  const y = (t: number): number => -h / 2 + t * h;
  const post = (side: number): UV => tx(side === 4 || side === 5 ? T.lit : side % 2 === 0 ? T.wood : T.seam);
  const rope = (side: number): UV => tx(side % 2 === 0 ? T.rope : T.twist);
  const [P, R, H] = [0.27, 0.34, 0.33];
  addTurned(m, [
    { r: P, y: y(0), c: post },
    { r: P, y: y(0.22), c: tx(T.seam) },
    { r: R, y: y(0.22), c: rope },
    { r: R, y: y(0.38), c: tx(T.rope) },
    { r: P, y: y(0.38), c: post },
    { r: P, y: y(0.58), c: tx(T.seam) },
    { r: R, y: y(0.58), c: rope },
    { r: R, y: y(0.74), c: tx(T.rope) },
    { r: P, y: y(0.74), c: post },
    { r: P, y: y(0.86), c: tx(T.head) },
    { r: H, y: y(0.86), c: tx(T.head) },
    { r: H, y: y(1), c: tx(T.head) },
  ]); // 176
  addLid(m, H, y(1), 0); // 6
}

/** World lock: the gold body (a box with cut edges, the picture of the side face with its keyhole on every side) and the steel shackle: a
 *  square bar bent over it along x, so from each of the four camera turns it is seen at the same slant. */
function addPadlock(m: Builder, h: number): void {
  const T = TOY_TEXELS.padlock;
  const y = (t: number): number => -h / 2 + t * h;
  const [B, c, top] = [0.42, 0.06, 0.55];
  const [lit, shade] = [tx(T.lit), tx(T.shade)];
  for (let i = 0; i < 4; i++) {
    const [nx, nz] = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const)[i]!;
    const at = (out: number, along: number, yy: number): V3 => [nx * out + nz * along, yy, nz * out - nx * along];
    const v = 1 - T.bodyTop / 32;
    m.quad(4, [nx, 0, nz], at(B, -B + c, y(0)), at(B, B - c, y(0)), at(B, B - c, y(top) - c), at(B, -B + c, y(top) - c), [[0, 0], [1, 0], [1, v], [0, v]]);
    m.quad(4, [nx, 1, nz], at(B, -B + c, y(top) - c), at(B, B - c, y(top) - c), at(B - c, B - c, y(top)), at(B - c, -B + c, y(top)), [lit, lit, lit, lit]);
    // the upright cut edge to the next side and its corner
    const n2: V3 = [nx + nz, 0, nz - nx];
    const e = [at(B, B - c, y(0)), at(B - c, B, y(0)), at(B - c, B, y(top) - c), at(B, B - c, y(top) - c)] as const;
    m.quad(4, n2, e[0], e[1], e[2], e[3], [shade, shade, shade, shade]);
    m.tri(4, [n2[0], 1, n2[2]], e[3], e[2], at(B - c, B - c, y(top)), lit, lit, lit);
  }
  m.quad(2, [0, 1, 0], [-B + c, y(top), -B + c], [B - c, y(top), -B + c], [B - c, y(top), B - c], [-B + c, y(top), B - c]);
  // the shackle: the middle line of the bar in the x-y plane, two legs and an arch of six steps
  const [R, bar] = [0.24, 0.085];
  const spring = y(1) - bar - R;
  const line: [number, number][] = [[R, y(top) - 0.02]];
  for (let k = 0; k <= 6; k++) line.push([Math.cos((k / 6) * Math.PI) * R, spring + Math.sin((k / 6) * Math.PI) * R]);
  line.push([-R, y(top) - 0.02]);
  const dir = (k: number): [number, number] => {
    const [a, b] = [line[Math.max(0, k - 1)]!, line[Math.min(line.length - 1, k + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; // the outward side of the bend
  };
  const ring = (k: number): V3[] => {
    const [px, py] = line[k]!;
    const [ox, oy] = dir(k);
    return ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([o, z]) => [px + ox * o * bar, Math.min(y(1), py + oy * o * bar), z * bar] as V3);
  };
  const tones = [tx(T.steelLit), tx(T.steel), tx(T.steelShade), tx(T.steel)];
  for (let k = 0; k + 1 < line.length; k++) {
    const [a, b] = [ring(k), ring(k + 1)];
    const mid: V3 = [(line[k]![0] + line[k + 1]![0]) / 2, (line[k]![1] + line[k + 1]![1]) / 2, 0];
    for (let s = 0; s < 4; s++) {
      const j = (s + 1) % 4;
      const q = [a[s]!, a[j]!, b[j]!, b[s]!] as const;
      const out: V3 = [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4 - mid[0], (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4 - mid[1], (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4];
      const t = tones[s]!;
      m.quad(4, out, q[0], q[1], q[2], q[3], [t, t, t, t]);
    }
  }
}

/** The geometry of a gem shape (block-centred, `grow` widens the cube like shapeGeo's crack overlay). */
export function gemShapeGeometry(kind: GemShapeKind, grow = 0, projected = false): THREE.BufferGeometry {
  const w = BLOCK_W + grow;
  const h = BLOCK_H + grow;
  const m = new Builder(w, h, projected);
  const top = h / 2;
  if (kind === 'bell') addBell(m, h);
  else if (kind === 'cushion') addCushion(m, w, h);
  else if (kind === 'bollard') addBollard(m, h);
  else if (kind === 'padlock') addPadlock(m, h);
  else if (kind === 'hood') addHood(m, w, h);
  else if (kind === 'bow') {
    addCube(m, w, h);
    addBow(m, top);
  } else addBevel(m, w, h, GEM_CHAMFER);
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
/** B3: the two rare blocks with a shape of their own; with a block on top they are the plain cube (null). */
const RARE_SHAPES: Readonly<Record<string, GemShapeKind>> = { gift_box: 'bow', toadstool: 'hood', call_bell: 'bell', spring_cushion: 'cushion' };
export function gemShapeOf(id: string, open = true): GemShapeKind | null {
  if (!isBlockId(id)) return null;
  if (id === 'rope_post') return 'bollard'; // B5: a post is a post, also with something standing on its head
  if (id === WORLD_LOCK_ID) return 'padlock'; // OWN WORLDS: a lock is a lock, also with something standing on it
  if (RARE_SHAPES[id]) return open ? RARE_SHAPES[id]! : null;
  const rank = getBlockType(id).rank;
  if (rank !== 'ultra_rare' && rank !== 'legendary') return null;
  const topper = TOPPERS[id];
  return topper && open ? topper : 'bevel';
}

const shapeCache = new Map<string, THREE.BufferGeometry>();
/** The shared geometry of a gem shape (cached per kind and grow). */
export function gemShapeCached(kind: GemShapeKind, grow = 0, projected = false): THREE.BufferGeometry {
  const key = `${kind}:${grow}:${projected}`;
  let g = shapeCache.get(key);
  if (!g) shapeCache.set(key, (g = gemShapeGeometry(kind, grow, projected)));
  return g;
}
