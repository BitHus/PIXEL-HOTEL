// B1 (21 Dec, artist): the REAL shapes of the ultra rare and legendary blocks (docs: Blokken uiterlijk, hoofdstuk 5). One merged geometry per
// shape, faces grouped by material index (0..5 as BoxGeometry: +x, -x, +y top, -y, +z, -z) so it draws exactly like a cube (the look's side
// and top materials apply, bevel and gem cut included). Frame = block-centred (y from -h/2 to +h/2), like shapeGeo.ts.
//   bevel   the CHAMFERED cube = 44 triangles. Since 24 Dec only the little drop of a precious block (fx/dropShapes.ts).
//   framed  legendary: the cube with a raised gold frame round every face, the picture sunk behind it = 92 triangles.
//   well    moonwell: the same, with its water sunk in the top = 108 triangles.
// OWN WORLDS (23 Dec): 'padlock' world lock: a stout gold padlock with a keyhole on all four sides under a steel shackle = 94 triangles. Always.
// B5 (22 Dec): three blocks are a small turned MODEL (8 sides, flat colours from fixed texels of their side face, b5Faces.ts TOY_TEXELS):
//   bell     call bell: a brass bell (flared lip, waist, shoulder, knob) on a wooden foot = 118 triangles. Only on the top of a stack.
//   cushion  spring cushion: a plump pillow with one gold button and four tassels over a wooden spring box = 136 triangles. Top of a stack.
//   bollard  rope post: a round mooring post with two rope wraps and a wider head = 182 triangles. Always (things may stand on its head).
// Pure maths + three.js geometry (tested in Node: gemShapes.test.ts). No new material, no new draw call (same six groups).
import * as THREE from 'three';
import { formOf, getBlockType, isBlockId, WORLD_LOCK_ID } from '@pixel-hotel/shared';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';
import { TOY_TEXELS } from './b5Faces.ts';

/** The texture coordinate of the centre of texel (x, y) of a 32 face (y down): toppers take their colour from the top face's design. */
const tx = (p: readonly [number, number]): UV => [(p[0] + 0.5) / 32, 1 - (p[1] + 0.5) / 32];

export type GemShapeKind = 'bevel' | 'framed' | 'well' | 'bell' | 'cushion' | 'bollard' | 'padlock';
export const GEM_SHAPE_KINDS: readonly GemShapeKind[] = ['bevel', 'framed', 'well', 'bell', 'cushion', 'bollard', 'padlock'];
/** B5: the kinds that are a whole small model (no cube under them): no cube-face emblems, their own triangle budget. */
export const TOY_SHAPE_KINDS: ReadonlySet<GemShapeKind> = new Set(['bell', 'cushion', 'bollard', 'padlock']);
/** B5: triangles a toy shape may cost (the guide: a toy model under 300). */
export const TOY_SHAPE_TRI_BUDGET = 300;
export function isGemShapeKind(v: unknown): v is GemShapeKind {
  return typeof v === 'string' && (GEM_SHAPE_KINDS as readonly string[]).includes(v);
}

/** The chamfer of the cut cube (world units, about 2 texels of the 32 texel face). */
export const GEM_CHAMFER = 0.07;
/** Triangle budgets (the guide: a cut stone 44, a legendary at most 120). */
export const GEM_SHAPE_TRIS: Readonly<Record<GemShapeKind, number>> = { bevel: 44, framed: 92, well: 108, bell: 112, cushion: 136, bollard: 182, padlock: 94 };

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

/** LEGENDARY (24 Dec): the width of the raised gold frame round a face and how deep its panel lies behind it (of the cube's edge). */
export const FRAME_W = 0.07;
const FRAME_DEEP = 0.05;
/** One face with a raised frame: a flat rail, a slope and the sunk panel (18 triangles). The painted frame (art-src facePatterns) lies on it. */
function addFramedFace(m: Builder, f: (typeof FACES)[number], w: number, h: number): void {
  const at = (a: number, b: number, inset: number, deep: number): V3 => {
    const k = 1 - 2 * inset;
    return [0, 1, 2].map((i) => ((f.n[i]! * (1 - 2 * deep) + (f.u[i]! * a + f.v[i]! * b) * k) * (i === 1 ? h : w)) / 2) as unknown as V3;
  };
  const ring = (inset: number, deep: number): V3[] => [at(-1, -1, inset, deep), at(1, -1, inset, deep), at(1, 1, inset, deep), at(-1, 1, inset, deep)];
  const [o, r, p] = [ring(0, 0), ring(FRAME_W, 0), ring(FRAME_W + 0.03, FRAME_DEEP)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quad(f.mat, f.n, o[i]!, o[j]!, r[j]!, r[i]!);
    m.quad(f.mat, f.n, r[i]!, r[j]!, p[j]!, p[i]!);
  }
  m.quad(f.mat, f.n, p[0]!, p[1]!, p[2]!, p[3]!);
}
function addPlainFace(m: Builder, f: (typeof FACES)[number], w: number, h: number): void {
  const at = (a: number, b: number): V3 => [0, 1, 2].map((i) => ((f.n[i]! + f.u[i]! * a + f.v[i]! * b) * (i === 1 ? h : w)) / 2) as unknown as V3;
  m.quad(f.mat, f.n, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
}
function addFramed(m: Builder, w: number, h: number): void {
  for (const f of FACES) if (f.mat === 3) addPlainFace(m, f, w, h); else addFramedFace(m, f, w, h);
}

/** Moonwell (24 Dec): the cube with its water sunk in the top: a stone coping round an eight-sided shaft, the water deep in it. */
export const WELL_DEPTH = 0.16;
function addWell(m: Builder, w: number, h: number): void {
  const [r, top, inner] = [w / 2, h / 2, w * 0.335];
  for (const f of FACES) if (f.mat === 3) addPlainFace(m, f, w, h); else if (f.mat !== 2) addFramedFace(m, f, w, h); // 74
  const [a, b] = [ring8(inner, top), ring8(inner, top - WELL_DEPTH * h)];
  const up: V3 = [0, 1, 0];
  const corner = (x: number, z: number): V3 => [Math.sign(x) * r, top, Math.sign(z) * r];
  for (let i = 0; i < 8; i++) {
    const [p, q] = [a[i]!, a[(i + 1) % 8]!];
    if (i % 2 === 0) m.quad(2, up, p, q, corner(q[0], q[2]), corner(p[0], p[2]));
    else m.tri(2, up, p, q, corner(p[0], p[2]));
    m.quad(2, [-(p[0] + q[0]), 0, -(p[2] + q[2])], p, q, b[(i + 1) % 8]!, b[i]!);
  } // 28
  for (let i = 1; i + 1 < 8; i++) m.tri(2, up, b[0]!, b[i]!, b[i + 1]!); // 6: the water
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
  if (kind === 'bell') addBell(m, h);
  else if (kind === 'cushion') addCushion(m, w, h);
  else if (kind === 'bollard') addBollard(m, h);
  else if (kind === 'padlock') addPadlock(m, h);
  else if (kind === 'well') addWell(m, w, h);
  else if (kind === 'framed') addFramed(m, w, h);
  else addBevel(m, w, h, GEM_CHAMFER);
  return m.geometry();
}

/** Triangles of a gem shape, counted from the real geometry (tests, the report). */
export function gemShapeTriangles(kind: GemShapeKind): number {
  const g = gemShapeGeometry(kind);
  const n = (g.getIndex()?.count ?? 0) / 3;
  g.dispose();
  return n;
}

/** Which blocks have a shape of their own. 24 Dec (owner): a block is a TRUE CUBE, also the precious ones (their cut is modelled in the
 *  face); a legendary one has a raised frame round every face; only the moonwell opens its top, and the toys and the lock are small models. A toy with a block on it is the plain cube (null). */
const SHAPES: Readonly<Record<string, GemShapeKind>> = { moonwell: 'well', call_bell: 'bell', spring_cushion: 'cushion' };
export function gemShapeOf(id: string, open = true): GemShapeKind | null {
  if (!isBlockId(id)) return null;
  if (id === 'rope_post') return 'bollard'; // B5: a post is a post, also with something standing on its head
  if (id === WORLD_LOCK_ID) return 'padlock'; // OWN WORLDS: a lock is a lock, also with something standing on it
  if (open && SHAPES[id]) return SHAPES[id]!;
  return getBlockType(id).rank === 'legendary' && !formOf(id) ? 'framed' : null;
}
/** An ultra rare or legendary cube: its little drop on the ground is a cut stone. */
export function isCutStone(id: string): boolean {
  if (!isBlockId(id) || id === WORLD_LOCK_ID) return false;
  const rank = getBlockType(id).rank;
  return rank === 'ultra_rare' || rank === 'legendary';
}

const shapeCache = new Map<string, THREE.BufferGeometry>();
/** The shared geometry of a gem shape (cached per kind and grow). */
export function gemShapeCached(kind: GemShapeKind, grow = 0, projected = false): THREE.BufferGeometry {
  const key = `${kind}:${grow}:${projected}`;
  let g = shapeCache.get(key);
  if (!g) shapeCache.set(key, (g = gemShapeGeometry(kind, grow, projected)));
  return g;
}
