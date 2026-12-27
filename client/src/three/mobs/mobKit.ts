// The mob modelling kit: BLOCKY WITH ROUNDED EDGES (owner 30 Nov). Parts are added to named JOINTS; bake() merges every joint's
// parts into one mesh per layer with vertex colours, so one mob is only a few draw calls and owns its materials (it can flash alone).
// Layers: lit (matte), jelly (see-through slime), glow (unshaded: eyes, flames), hull (elite outline). Palette colours only.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { CRYSTAL_VIOLET, type PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { finishParts, type FinishMat, type FinishOpts, type FinishPart } from '../models/finish.ts';
import { blobGeo, facing, front, patchGeo, type Lump } from './blob.ts';
import type { P3 } from './facets.ts';
import { mobGlow, type MobGlow } from './mobGlow.ts';

export type Layer = 'lit' | 'jelly' | 'glow' | 'hull';

/** A palette colour, or a shade between two of them (24 Dec: 3D materials may use in-between shades). */
export type Tone = Tint | THREE.Color;

export interface PartOpts {
  /** Corner radius. */
  r?: number;
  /** A softer corner (108 triangles instead of 44): only for the big silhouette parts. */
  soft?: boolean;
  /** Top width and depth as a share of the bottom (1 = straight sides). */
  taper?: number;
  rot?: readonly [number, number, number];
  layer?: Layer;
  /** false = no elite outline around this part. */
  outline?: boolean;
  /** Part of an eye: its middle height; asleep the part folds onto that line (mobGlow.ts). */
  lid?: number;
  /** Glow layer only: bakes light and dark into the part by the way its surface faces; the number = how bright. */
  dim?: number;
  /** The colour at the part's TOP (the part's own colour is at its foot): one soft ramp over its height. Only with kit.grade. */
  to?: Tone;
  /** A baked sheen of this colour where the part faces up and forward (brass, wax: no reflections needed). Only with kit.grade. */
  sheen?: Tone;
  /** What it is made of (only with kit.finish; missing = plain). */
  mat?: FinishMat;
  /** The way of the wood in the part's own frame, before `rot` (missing = its longest edges). */
  grain?: 'x' | 'y' | 'z';
  /** A second colour that ends ragged (paint, wine): how much, 0..1, at a point of the JOINT's space. Only with kit.finish. */
  coat?: FinishPart['coat'];
  /** Cut faces instead of a smooth skin: the carved look of 24 Dec. */
  flat?: boolean;
  /** Baked vertex shading: changes the colour of one point (its place and facing in the joint's space). Runs last. */
  paint?: Paint;
}
export type Paint = (c: THREE.Color, p: P3, n: P3) => void;

/** A palette colour, the one extra 3D crystal colour ('violet', shared palette.ts), or a shade between two tints (share of the second, 0..1). */
export type Tint = PaletteName | 'violet' | readonly [Tint, Tint, number];
export const tint = (c: Tone): THREE.Color => (c instanceof THREE.Color ? c.clone() : typeof c === 'string' ? new THREE.Color(c === 'violet' ? CRYSTAL_VIOLET : hex(c)) : tint(c[0]).lerp(tint(c[1]), c[2]));

/** How far the elite outline stands off a part (units). */
export const HULL = 0.022;
/** Parts smaller than this (largest side) get no outline. */
const HULL_MIN = 0.2;
/** A part whose middle side is smaller than this stays a plain box (12 triangles): at phone size its corners are under a pixel. */
const SHARP_UNDER = 0.095;
const HULL_SHARP_R = 0.06;
/** kit.round: two faces that meet flatter than this shade as one bend (radians). */
const CREASE = 1.15;

/**
 * A box with cut edges whose corner points keep their face's normal: the faces stay flat and the edges shade round. 44 triangles.
 */
export function chamferBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2];
  const rr = Math.max(0, Math.min(r, half[0]! * 0.92, half[1]! * 0.92, half[2]! * 0.92));
  const pos: number[] = [];
  const nor: number[] = [];
  // The point of corner (signs s) that lies on the face across axis `a`.
  const pt = (a: number, s: readonly number[]): { p: number[]; n: number[] } => {
    const p = [0, 1, 2].map((i) => s[i]! * (i === a ? half[i]! : half[i]! - rr));
    const n = [0, 0, 0];
    n[a] = s[a]!;
    return { p, n };
  };
  const tri = (v: { p: number[]; n: number[] }[]): void => {
    const [a, b, c] = v.map((q) => new THREE.Vector3(...(q.p as [number, number, number]))) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const out = new THREE.Vector3().add(a).add(b).add(c);
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    const order = face.dot(out) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const i of order) {
      pos.push(...v[i]!.p);
      nor.push(...v[i]!.n);
    }
  };
  const quad = (a: { p: number[]; n: number[] }, b: typeof a, c: typeof a, e: typeof a): void => {
    tri([a, b, c]);
    tri([a, c, e]);
  };
  const sg = [-1, 1] as const;
  for (let a = 0; a < 3; a++) {
    const [u, v] = [(a + 1) % 3, (a + 2) % 3];
    for (const s of sg) {
      const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
        const sign = [0, 0, 0];
        sign[a] = s;
        sign[u] = i;
        sign[v] = j;
        return pt(a, sign);
      });
      quad(q[0]!, q[1]!, q[2]!, q[3]!);
    }
    // The 4 edges that run along axis a: between the faces across u and v.
    for (const i of sg)
      for (const j of sg) {
        const lo = [0, 0, 0];
        lo[u] = i;
        lo[v] = j;
        lo[a] = -1;
        const hi = [...lo];
        hi[a] = 1;
        quad(pt(u, lo), pt(u, hi), pt(v, hi), pt(v, lo));
      }
  }
  for (const x of sg) for (const y of sg) for (const z of sg) tri([pt(0, [x, y, z]), pt(1, [x, y, z]), pt(2, [x, y, z])]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

function boxGeo(w: number, h: number, d: number, o: PartOpts, grow: number): THREE.BufferGeometry {
  const base = o.r ?? Math.min(w, h, d) * 0.28;
  const r = Math.min(base + grow, (w + grow * 2) / 2.1, (h + grow * 2) / 2.1, (d + grow * 2) / 2.1);
  // The outline of a part with small corners is a plain box too: it can not be told apart and costs a quarter of the triangles.
  const sharp = grow ? base <= HULL_SHARP_R : [w, h, d].sort((a, b) => a - b)[1]! < SHARP_UNDER;
  const geo = sharp ? new THREE.BoxGeometry(w + grow * 2, h + grow * 2, d + grow * 2) : o.soft && !grow ? new RoundedBoxGeometry(w, h, d, 1, r) : chamferBox(w + grow * 2, h + grow * 2, d + grow * 2, r);
  const taper = o.taper ?? 1;
  if (taper !== 1) {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (taper - 1) * Math.min(1, Math.max(0, p.getY(i) / h + 0.5));
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
  }
  return geo;
}

type V3 = readonly [number, number, number];

/**
 * MOBS 22 DEC: a rounded lump (superellipsoid): n 2 = a ball, 3 = a soft pebble, 5 = nearly a box. Smooth normals. `cut` 0..1 = the share of
 * the height kept from the top (0.6 = a dome with an open foot). ws x hs faces: 10 x 7 = 120 triangles.
 */
export function lumpGeo(w: number, h: number, d: number, n = 2.6, ws = 10, hs = 7, cut = 1): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, 0, Math.PI * cut);
  const p = g.attributes.position as THREE.BufferAttribute;
  const nr = g.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = (Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n);
    v.multiplyScalar(r);
    p.setXYZ(i, (v.x * w) / 2, (v.y * h) / 2, (v.z * d) / 2);
    const g1 = (a: number, s: number): number => (Math.sign(a) * Math.abs(a) ** (n - 1)) / s;
    v.set(g1(v.x, w), g1(v.y, h), g1(v.z, d)).normalize();
    nr.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** A tapering tube through points (horns, tails, bones, claws): round joints, a pointed or flat end by its last radius. */
export function tubeGeo(points: readonly V3[], radii: readonly number[], sides = 6): THREE.BufferGeometry {
  const pts = points.map((q) => new THREE.Vector3(...q));
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let side = new THREE.Vector3(1, 0, 0);
  pts.forEach((q, i) => {
    const dir = pts[Math.min(pts.length - 1, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize();
    if (Math.abs(dir.dot(side)) > 0.95) side = new THREE.Vector3(0, 0, 1);
    const b = dir.clone().cross(side).normalize();
    side = b.clone().cross(dir).normalize();
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
      const c = q.clone().addScaledVector(n, radii[i]!);
      pos.push(c.x, c.y, c.z);
      nor.push(n.x, n.y, n.z);
      if (i === 0) continue;
      const k2 = (k + 1) % sides;
      const [r0, r1] = [(i - 1) * sides, i * sides];
      idx.push(r0 + k, r0 + k2, r1 + k, r1 + k, r0 + k2, r1 + k2);
    }
  });
  // The two ends closed with a point just past them.
  for (const [i, j, ring] of [[0, 1, 0], [pts.length - 1, pts.length - 2, (pts.length - 1) * sides]] as const) {
    const out = pts[i]!.clone().sub(pts[j]!).normalize();
    const tip = pts[i]!.clone().addScaledVector(out, radii[i]! * 0.55);
    const t = pos.length / 3;
    pos.push(tip.x, tip.y, tip.z);
    nor.push(out.x, out.y, out.z);
    for (let k = 0; k < sides; k++) idx.push(...(i === 0 ? [t, ring + ((k + 1) % sides), ring + k] : [t, ring + k, ring + ((k + 1) % sides)]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** One storey of a loft: its height, width and depth, and how far its middle stands off the axis. */
export type Ring = readonly [y: number, w: number, d: number, x?: number, z?: number];

/**
 * MOBS 24 DEC: a chunky carved shape, storey on storey (from the foot up), every face flat. 8 sides = a rectangle with cut corners (`cut` = the
 * share of its short side), 6 = a hexagon with a flat front, 4 = a plain block. A storey of width 0 is a point. (storeys - 1) x sides x 2 + the two ends.
 */
export function loftGeo(rings: readonly Ring[], sides: 4 | 6 | 8 = 8, cut = 0.28): THREE.BufferGeometry {
  const loop = ([y, w, d, x = 0, z = 0]: Ring): V3[] => {
    const [a, b] = [w / 2, d / 2];
    if (sides === 6) return [-30, 30, 90, 150, 210, 270].map((g): V3 => [x + Math.sin((g * Math.PI) / 180) * a, y, z + (Math.cos((g * Math.PI) / 180) * b) / 0.866]);
    const c = sides === 4 ? 0 : cut * Math.min(w, d);
    const all: V3[] = [[x + a - c, y, z + b], [x + a, y, z + b - c], [x + a, y, z - b + c], [x + a - c, y, z - b], [x - a + c, y, z - b], [x - a, y, z - b + c], [x - a, y, z + b - c], [x - a + c, y, z + b]];
    return sides === 4 ? [all[0]!, all[2]!, all[4]!, all[6]!] : all;
  };
  const pos: number[] = [];
  const tri = (a: V3, b: V3, c: V3): void => {
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    if (Math.hypot(n[0]!, n[1]!, n[2]!) > 1e-8) pos.push(...a, ...b, ...c);
  };
  const loops = rings.map(loop);
  loops.slice(1).forEach((up, i) => {
    const low = loops[i]!;
    for (let k = 0; k < sides; k++) {
      const m = (k + 1) % sides;
      tri(low[k]!, low[m]!, up[m]!);
      tri(low[k]!, up[m]!, up[k]!);
    }
  });
  const [first, last] = [loops[0]!, loops[loops.length - 1]!];
  for (let k = 1; k < sides - 1; k++) {
    tri(first[0]!, first[k + 1]!, first[k]!);
    tri(last[0]!, last[k]!, last[k + 1]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export interface Cloth {
  /** Width at the top and at the foot, and the length without its rags. */
  w: number;
  foot: number;
  h: number;
  /** How far each point of the foot hangs lower: as many as the cloth has points, so columns + 1. */
  rags: readonly number[];
  /** How far the sides come forward (a cape bends round a back; negative = an apron round a belly). */
  bow?: number;
  /** Depth of the pleats at the foot. */
  fold?: number;
  thick?: number;
}
/** A hanging cloth with real thickness: its top edge at y 0, folds that run down and a ragged foot; it hangs in the plane z = 0. */
export function clothGeo({ w, foot, h, rags, bow = 0, fold = 0, thick = 0.03 }: Cloth): THREE.BufferGeometry {
  const n = rags.length - 1;
  const at = (i: number, low: boolean, back: boolean): V3 => {
    const u = (i / n) * 2 - 1;
    return [(u * (low ? foot : w)) / 2, low ? -h - rags[i]! : 0, bow * u * u + (low ? (i % 2 ? fold : -fold) : 0) + (back ? -thick : thick) / 2];
  };
  const pos: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3): void => void pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) {
    quad(at(i, true, false), at(i + 1, true, false), at(i + 1, false, false), at(i, false, false));
    quad(at(i + 1, true, true), at(i, true, true), at(i, false, true), at(i + 1, false, true));
    quad(at(i, true, true), at(i + 1, true, true), at(i + 1, true, false), at(i, true, false));
    quad(at(i, false, false), at(i + 1, false, false), at(i + 1, false, true), at(i, false, true));
  }
  quad(at(0, true, true), at(0, true, false), at(0, false, false), at(0, false, true));
  quad(at(n, true, false), at(n, true, true), at(n, false, true), at(n, false, false));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A turned shape: [radius, height] from the foot up. */
function turnGeo(profile: readonly (readonly [number, number])[], sides: number): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
}

/** The same with every sharp bend of the profile kept as an edge (kit.finish: the edges wear). */
function turnHard(profile: readonly (readonly [number, number])[], sides: number): THREE.BufferGeometry {
  const way = profile.slice(1).map(([r, y], i) => new THREE.Vector2(y - profile[i]![1], profile[i]![0] - r).normalize());
  const soft = (i: number, j: number): THREE.Vector2 => (way[j] && way[i]!.dot(way[j]!) > 0.8 ? way[i]!.clone().add(way[j]!).normalize() : way[i]!);
  const pos: number[] = [];
  const nor: number[] = [];
  way.forEach((_, s) => {
    const ends = [[profile[s]!, soft(s, s - 1)], [profile[s + 1]!, soft(s, s + 1)]] as const;
    for (let i = 0; i < sides; i++)
      for (const t of [[[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 1], [1, 0]]] as const satisfies readonly (readonly (readonly [0 | 1, 0 | 1])[])[]) {
        const two = t[1][0]; // the end of the piece this triangle has two corners on
        if (ends[two]![0][0] === 0) continue;
        for (const [e, k] of t) {
          const a = ((i + k) / sides) * Math.PI * 2;
          const [[r, y], n] = ends[e]!;
          pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
          nor.push(Math.sin(a) * n.x, n.y, Math.cos(a) * n.x);
        }
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** A flat sheet seen from both sides (wings, cloth, ears): the outline in x, y, lying in the plane z = 0. */
function sheetGeo(outline: readonly (readonly [number, number])[]): THREE.BufferGeometry {
  const tri = THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []);
  const pos: number[] = [];
  const nor: number[] = [];
  for (const f of tri) {
    const [a, b, c] = f.map((i) => outline[i]!) as [readonly [number, number], readonly [number, number], readonly [number, number]];
    const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    for (const s of [1, -1]) {
      for (const q of (s > 0) === ccw ? [a, b, c] : [a, c, b]) pos.push(q[0], q[1], s * 0.0005); // nearly one plane: no slit to look into from the side
      for (let i = 0; i < 3; i++) nor.push(0, 0, s);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Half a barrel lying along x (a chest's lid): `w` long, `d` deep, `h` high, its flat side at y 0. */
export function archGeo(w: number, h: number, d: number, n = 8): THREE.BufferGeometry {
  const at = (i: number): [y: number, z: number] => [Math.sin((i / n) * Math.PI) * h, (Math.cos((i / n) * Math.PI) * d) / 2];
  const pos: number[] = [];
  const quad = (a: V3, b: V3, c: V3, e: V3): void => void pos.push(...a, ...b, ...c, ...a, ...c, ...e);
  const [l, r] = [-w / 2, w / 2];
  for (let i = 0; i < n; i++) {
    const [[y0, z0], [y1, z1]] = [at(i), at(i + 1)];
    quad([l, y0, z0], [r, y0, z0], [r, y1, z1], [l, y1, z1]);
    pos.push(r, 0, 0, r, y1, z1, r, y0, z0, l, 0, 0, l, y0, z0, l, y1, z1);
  }
  quad([l, 0, -d / 2], [r, 0, -d / 2], [r, 0, d / 2], [l, 0, d / 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return toCreasedNormals(g, 0.6);
}

interface Piece {
  joint: THREE.Group;
  layer: Layer;
  geo: THREE.BufferGeometry;
  opts: PartOpts;
  /** The tone's name ('' = a mix, or part of an eye). */
  tone: string;
  /** The way of the wood in the joint's space. */
  grain?: THREE.Vector3;
}

export interface Rest {
  o: THREE.Object3D;
  p: THREE.Vector3;
  r: THREE.Euler;
  s: THREE.Vector3;
}

export interface Mats {
  lit: THREE.MeshStandardMaterial;
  jelly: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  hull: THREE.MeshBasicMaterial;
}

/** Finished meshes per look and joint. Disposing one only frees the card's copy: it is sent again when the look comes back. */
const finishedMeshes = new Map<string, Map<string, THREE.BufferGeometry>>();

/** What a tone is made of on a mob (finish.byTone). Bone = the soft wax pattern; cloth, eyes and jelly stay plain. */
const STUFF: Readonly<Record<string, FinishMat>> = {
  cream: 'stone', sand: 'stone', tan: 'stone', slate: 'stone', steel: 'iron', silver: 'iron', dusk: 'iron', gold: 'brass', amber: 'brass', oak: 'wood', walnut: 'wood', rust: 'iron',
};

export class MobKit {
  readonly root = new THREE.Group();
  /** Everything of the body hangs under `pose` (hurt and death move it as a whole). */
  readonly pose: THREE.Group;
  readonly mats: Mats;
  /** The mob's own light and its closed eyes (all 0 = the plain look). */
  readonly glow: MobGlow;
  /** MOBS 22 DEC: baked form shading (undersides and feet of parts darker, tops lighter) and two-colour ramps (PartOpts.to). */
  grade = false;
  /** MOBS 24 DEC: every part gets cut faces, also the round ones (PartOpts.flat switches one part). */
  carved = false;
  /** CRYPT 24 DEC (sheet crypte.png): the storeys of a loft run into each other instead of showing cut faces: soft, round toys. No extra triangles. */
  round = false;
  /** The shared last step (models/finish.ts): grain, worn edges, crevice shadow, dirt. Set it before the first part; bake() runs it. */
  finish: (FinishOpts & { /** A name for this exact look: the finished meshes are kept, so the next one of its kind costs nothing. */ key?: string; /** Parts without a `mat` get one by their tone (STUFF), and the net is not cut finer: for the everyday mobs with a small budget. */ byTone?: boolean }) | null = null;
  private readonly pieces: Piece[] = [];
  private readonly joints: THREE.Object3D[] = [];

  constructor(readonly elite: boolean) {
    this.mats = {
      lit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }),
      jelly: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0, transparent: true, opacity: 0.86 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      hull: new THREE.MeshBasicMaterial({ color: hex('orange'), side: THREE.BackSide, transparent: true, opacity: 0.95 }),
    };
    this.glow = mobGlow([this.mats.lit, this.mats.jelly], this.mats.glow);
    this.pose = this.joint(this.root, 'pose');
  }

  /** A moving part: a group at (x, y, z) in its parent. */
  joint(parent: THREE.Object3D, name: string, x = 0, y = 0, z = 0): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    this.joints.push(g);
    return g;
  }

  private put(joint: THREE.Group, geo: THREE.BufferGeometry, color: Tone, layer: Layer, at: readonly [number, number, number], rot?: readonly [number, number, number] | THREE.Quaternion, o: PartOpts = {}): void {
    const { lid, to, sheen } = o;
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    if (o.flat ?? (this.carved && layer !== 'hull')) flat.computeVertexNormals();
    for (const name of Object.keys(flat.attributes)) if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name);
    const q = rot instanceof THREE.Quaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0])));
    flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), q, new THREE.Vector3(1, 1, 1)));
    const col = tint(color);
    const n = (flat.attributes.position as THREE.BufferAttribute).count;
    const colors = new Float32Array(n * 3);
    if (this.grade && layer !== 'hull') {
      const p = flat.attributes.position as THREE.BufferAttribute;
      const nr = flat.attributes.normal as THREE.BufferAttribute;
      flat.computeBoundingBox();
      const { min, max } = flat.boundingBox!;
      const high = Math.max(1e-4, max.y - min.y);
      const top = to ? tint(to) : col;
      const mix = new THREE.Color();
      const glint = sheen ? tint(sheen) : null;
      for (let i = 0; i < n; i++) {
        const k = (p.getY(i) - min.y) / high;
        mix.copy(col).lerp(top, ease(k));
        if (layer !== 'glow') mix.multiplyScalar(this.finish ? 0.92 + 0.12 * nr.getY(i) + 0.06 * k : 0.8 + 0.2 * nr.getY(i) + 0.14 * k);
        if (glint) mix.lerp(glint, 0.75 * Math.max(0, nr.getX(i) * -0.3 + nr.getY(i) * 0.7 + nr.getZ(i) * 0.65) ** 5);
        mix.toArray(colors, i * 3);
      }
    } else for (let i = 0; i < n; i++) col.toArray(colors, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const lids = new Float32Array(n * 2);
    if (lid !== undefined) for (let i = 0; i < n; i++) lids.set([lid, 1], i * 2);
    flat.setAttribute('aLid', new THREE.BufferAttribute(lids, 2));
    this.pieces.push({ joint, layer, geo: flat, opts: o, tone: typeof color === 'string' && lid === undefined ? color : '', grain: o.grain && new THREE.Vector3(+(o.grain === 'x'), +(o.grain === 'y'), +(o.grain === 'z')).applyQuaternion(q) });
  }

  private outlined(o: PartOpts, size: number): boolean {
    return this.elite && o.outline !== false && (o.layer ?? 'lit') !== 'glow' && size >= HULL_MIN;
  }

  /** A rounded box centred at (x, y, z). */
  box(j: THREE.Group, w: number, h: number, d: number, color: Tone, x = 0, y = 0, z = 0, o: PartOpts = {}): void {
    this.put(j, boxGeo(w, h, d, o, 0), color, o.layer ?? 'lit', [x, y, z], o.rot, o);
    if (this.outlined(o, Math.max(w, h, d))) this.put(j, boxGeo(w, h, d, o, HULL), 'orange', 'hull', [x, y, z], o.rot);
  }

  /** A rounded bar from a to b, `t` thick. */
  bar(j: THREE.Group, a: readonly [number, number, number], b: readonly [number, number, number], t: number, color: Tone, o: PartOpts = {}): void {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const mid = va.clone().add(vb).multiplyScalar(0.5);
    const dir = vb.sub(va);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const at: [number, number, number] = [mid.x, mid.y, mid.z];
    this.put(j, boxGeo(t, len, t, o, 0), color, o.layer ?? 'lit', at, q, o);
    if (this.outlined(o, len)) this.put(j, boxGeo(t, len, t, o, HULL), 'orange', 'hull', at, q);
  }

  /** A cone or spike: base centred at (x, y, z), pointing along +y before `rot`. */
  spike(j: THREE.Group, r: number, h: number, color: Tone, x: number, y: number, z: number, o: PartOpts & { sides?: number } = {}): void {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0])));
    const mid = new THREE.Vector3(0, h / 2, 0).applyQuaternion(q).add(new THREE.Vector3(x, y, z));
    const sides = o.sides ?? 5;
    this.put(j, new THREE.ConeGeometry(r, h, sides), color, o.layer ?? 'lit', [mid.x, mid.y, mid.z], q, o);
    if (this.outlined(o, h)) this.put(j, new THREE.ConeGeometry(r + HULL, h + HULL * 2.4, sides), 'orange', 'hull', [mid.x, mid.y, mid.z], q);
  }

  /** A rounded lump centred at (x, y, z) (lumpGeo: n = how square, seg = faces round and up). */
  lump(j: THREE.Group, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number, o: PartOpts & { n?: number; seg?: readonly [number, number]; cut?: number } = {}): void {
    const [ws, hs] = o.seg ?? [10, 7];
    this.put(j, lumpGeo(w, h, d, o.n, ws, hs, o.cut), color, o.layer ?? 'lit', [x, y, z], o.rot, o);
    if (this.outlined(o, Math.max(w, h, d))) this.put(j, lumpGeo(w + HULL * 2, h + HULL * 2, d + HULL * 2, o.n, 8, 5), 'orange', 'hull', [x, y, z], o.rot);
  }

  /** Balls melted into one skin (blob.ts), `seg` = faces round and up. */
  blob(j: THREE.Group, l: Lump, color: Tone, o: PartOpts & { seg?: readonly [number, number] } = {}): void {
    const [ws, hs] = o.seg ?? [18, 12];
    this.put(j, blobGeo(l, ws, hs), color, o.layer ?? 'lit', [0, 0, 0], undefined, o);
    if (this.outlined(o, 1)) this.put(j, blobGeo(l, 12, 8, HULL), 'orange', 'hull', [0, 0, 0]);
  }

  /** Half a barrel lying along x (archGeo), its flat side at (x, y, z). */
  arch(j: THREE.Group, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number, o: PartOpts = {}): void {
    this.put(j, archGeo(w, h, d), color, o.layer ?? 'lit', [x, y, z], o.rot, o);
    if (this.outlined(o, w)) this.put(j, archGeo(w + HULL * 2, h + HULL, d + HULL * 2), 'orange', 'hull', [x, y, z], o.rot);
  }

  /** A patch that lies on such a skin (blob.ts patchGeo). */
  patch(j: THREE.Group, l: Lump, dir: V3, size: readonly [number, number], color: Tone, o: PartOpts & { turn?: number; lift?: number; n?: number; ragged?: number } = {}): void {
    this.put(j, patchGeo(l, dir, size, o), color, o.layer ?? 'lit', [0, 0, 0], undefined, o);
  }

  /**
   * The eyes of the crypt (sheet crypte.png): two plain black ovals, a small fleck of white in the upper corner. Dull, never a light. `on` = the skin
   * they lie on: they follow it. 52 triangles an eye; without the fleck they are the sockets of a skull.
   */
  ovals(j: THREE.Group, y: number, z: number, gap: number, w: number, h: number, on?: Lump, fleck = true): void {
    for (const s of [-1, 1]) {
      const p = on ? front(on, s * gap, y) : new THREE.Vector3(s * gap, y, z);
      const n = on ? facing(on, p) : new THREE.Vector3(s * 0.15, 0, 1).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      const tip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      const at = p.clone().addScaledVector(n, w * -0.08);
      this.put(j, lumpGeo(w, w * 0.76, h, 2.2, 8, 3, 0.5), 'ink', 'lit', [at.x, at.y, at.z], q.clone().multiply(tip), { lid: p.y });
      if (!fleck) continue;
      const f = new THREE.Vector3(-w * 0.16, h * 0.2, w * 0.27).applyQuaternion(q).add(p);
      this.put(j, new THREE.BoxGeometry(w * 0.26, w * 0.3, w * 0.1), 'white', 'lit', [f.x, f.y, f.z], q, { lid: p.y });
    }
  }

  /** A carved shape of storeys (loftGeo), standing at `at`. It gets an elite outline only when asked (`outline: true`). */
  loft(j: THREE.Group, rings: readonly Ring[], color: Tone, o: PartOpts & { sides?: 4 | 6 | 8; cut?: number; at?: V3 } = {}): void {
    const at = o.at ?? [0, 0, 0];
    const geo = loftGeo(rings, o.sides, o.cut);
    this.put(j, this.round && !o.flat ? toCreasedNormals(geo, CREASE) : geo, color, o.layer ?? 'lit', at, o.rot, o);
    if (!this.elite || !o.outline) return;
    const grown = rings.map(([y, w, d, x, z], i): Ring => [y + (i === 0 ? -HULL : i === rings.length - 1 ? HULL : 0), w + HULL * 2, d + HULL * 2, x, z]);
    this.put(j, loftGeo(grown, o.sides, o.cut), 'orange', 'hull', at, o.rot);
  }

  /** A hanging cloth (clothGeo), its top edge at `at`. */
  cloth(j: THREE.Group, c: Cloth, color: Tone, x: number, y: number, z: number, o: PartOpts = {}): void {
    this.put(j, clothGeo(c), color, o.layer ?? 'lit', [x, y, z], o.rot, o);
  }

  /** A tapering tube through points in the joint's space. */
  tube(j: THREE.Group, points: readonly V3[], radii: readonly number[], color: Tone, o: PartOpts & { sides?: number } = {}): void {
    this.put(j, tubeGeo(points, radii, o.sides ?? 6), color, o.layer ?? 'lit', [0, 0, 0], undefined, o);
    if (this.outlined(o, 1)) this.put(j, tubeGeo(points, radii.map((r) => r + HULL), 5), 'orange', 'hull', [0, 0, 0]);
  }

  /** A turned shape round y: [radius, height] points from the foot up. */
  turn(j: THREE.Group, profile: readonly (readonly [number, number])[], color: Tone, x: number, y: number, z: number, o: PartOpts & { sides?: number } = {}): void {
    this.put(j, (this.finish ? turnHard : turnGeo)(profile, o.sides ?? 12), color, o.layer ?? 'lit', [x, y, z], o.rot, o);
    if (this.outlined(o, 1)) this.put(j, turnGeo(profile.map(([r, h]) => [r + HULL, h] as const), 8), 'orange', 'hull', [x, y, z], o.rot);
  }

  /** A thin two-sided sheet (outline in x, y). */
  sheet(j: THREE.Group, outline: readonly (readonly [number, number])[], color: Tone, x: number, y: number, z: number, o: PartOpts = {}): void {
    this.put(j, sheetGeo(outline), color, o.layer ?? 'lit', [x, y, z], o.rot, o);
  }

  /** The last part put in: its light and dark baked into its colours (nothing lights the glow layer). */
  private bakeLight(dim: number): void {
    const { normal: n, color: c } = this.pieces[this.pieces.length - 1]!.geo.attributes as Record<string, THREE.BufferAttribute>;
    for (let i = 0; i < c!.count; i++) {
      const k = (0.8 + 0.2 * n!.getY(i) - 0.06 * n!.getX(i)) * dim;
      c!.setXYZ(i, c!.getX(i) * k, c!.getY(i) * k, c!.getZ(i) * k);
    }
  }

  private paintLast(paint: Paint): void {
    const { position: p, normal: n, color } = this.pieces[this.pieces.length - 1]!.geo.attributes as Record<string, THREE.BufferAttribute>;
    const c = new THREE.Color();
    for (let i = 0; i < color!.count; i++) {
      paint(c.fromBufferAttribute(color!, i), [p!.getX(i), p!.getY(i), p!.getZ(i)], [n!.getX(i), n!.getY(i), n!.getZ(i)]);
      c.toArray(color!.array, i * 3);
    }
  }

  /** A soft light spot round a glowing thing: one additive disc that always faces the camera and fades out to its edge. */
  halo(j: THREE.Group, radius: number, color: Tint, strength: number, x = 0, y = 0, z = 0): THREE.Mesh {
    const g = new THREE.CircleGeometry(radius, 16);
    const c = tint(color).multiplyScalar(strength);
    // Vertex 0 is the middle, the rest is the rim: bright to black = to nothing.
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position!.count }, (_, i) => (i ? [0, 0, 0] : c.toArray())).flat(), 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.name = 'halo';
    m.position.set(x, y, z);
    m.raycast = () => {};
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    const q = new THREE.Quaternion();
    m.onBeforeRender = (_r, _s, camera) => {
      m.matrixWorld.decompose(at, q, size);
      m.matrixWorld.compose(at, camera.getWorldQuaternion(q), size);
    };
    j.add(m);
    return m;
  }

  /** Flat faces (facets.ts), each a polygon counter-clockwise from outside. `dim`: see PartOpts. `hull` = the same shape a little bigger, for the elite outline. */
  facets(j: THREE.Group, faces: readonly (readonly P3[])[], color: Tint, x = 0, y = 0, z = 0, o: { layer?: Layer; dim?: number; paint?: Paint; hull?: readonly (readonly P3[])[] } = {}): void {
    const geo = (list: readonly (readonly P3[])[]): THREE.BufferGeometry => {
      const pos = list.flatMap((f) => f.slice(2).flatMap((p, i) => [...f[0]!, ...f[i + 1]!, ...p]));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    };
    this.put(j, geo(faces), color, o.layer ?? 'lit', [x, y, z]);
    if (o.dim !== undefined) this.bakeLight(o.dim);
    if (o.paint) this.paintLast(o.paint);
    if (this.elite && o.hull) this.put(j, geo(o.hull), 'orange', 'hull', [x, y, z]);
  }

  /** A gem or pebble (8 triangles) centred at (x, y, z). */
  gem(j: THREE.Group, r: number, color: Tone, x: number, y: number, z: number, o: PartOpts = {}): void {
    this.put(j, new THREE.OctahedronGeometry(r, 0), color, o.layer ?? 'lit', [x, y, z], o.rot, o);
  }

  /** A ready grown shape (models/skull.ts: positions, normals and colours, no index) on a joint; `hull` = the lump its elite outline follows. */
  grown(j: THREE.Group, geo: THREE.BufferGeometry, o: PartOpts = {}, hull?: Lump): void {
    const [p, n, c] = ['position', 'normal', 'color'].map((k) => geo.attributes[k]!.array) as unknown as [number[], number[], number[]];
    this.raw(j, p, c, o, n);
    geo.dispose();
    if (this.elite && hull) this.put(j, blobGeo(hull, 12, 8, HULL), 'orange', 'hull', [0, 0, 0]);
  }

  /** Loose triangles with their own colours (positions and rgb, three corners each): flat faces (or the `normals` given), the same form shade as the other parts. */
  raw(j: THREE.Group, pos: ArrayLike<number>, rgb: ArrayLike<number>, o: PartOpts = {}, normals?: ArrayLike<number>): void {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(pos), 3));
    if (normals) geo.setAttribute('normal', new THREE.Float32BufferAttribute(Float32Array.from(normals), 3));
    else geo.computeVertexNormals();
    const nr = geo.attributes.normal as THREE.BufferAttribute;
    const col = Float32Array.from(rgb);
    if (this.grade) for (let i = 0; i < col.length; i++) col[i]! *= 0.88 + 0.18 * nr.getY(Math.floor(i / 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aLid', new THREE.BufferAttribute(new Float32Array(nr.count * 2), 2));
    this.pieces.push({ joint: j, layer: 'lit', geo, opts: o, tone: '', grain: o.grain && new THREE.Vector3(+(o.grain === 'x'), +(o.grain === 'y'), +(o.grain === 'z')) });
  }

  /** A flat disc on the floor (soft shadows of fliers, holes). */
  shade(radius: number, opacity = 0.34): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex('ink'), transparent: true, opacity, depthWrite: false }));
    m.position.y = 0.015;
    m.name = 'shade';
    this.root.add(m);
    this.joints.push(m);
    return m;
  }

  /** A pair of eyes on a face at depth z: chunky rounded squares. `look`: white with a dark pupil, or a glowing colour. */
  eyes(j: THREE.Group, y: number, z: number, gap: number, size: number, look: 'white' | PaletteName, o: { x?: number; tall?: number; angry?: number } = {}): void {
    const tall = o.tall ?? 1;
    for (const s of [-1, 1]) {
      const x = (o.x ?? 0) + s * gap;
      const rot: [number, number, number] = [0, 0, s * (o.angry ?? 0)];
      if (look === 'white') {
        this.box(j, size, size * tall, 0.04, 'white', x, y, z, { r: size * 0.3, rot, outline: false, lid: y });
        this.box(j, size * 0.52, size * tall * 0.6, 0.03, 'ink', x - s * size * 0.1, y - size * 0.1, z + 0.022, { r: size * 0.16, outline: false, lid: y });
        this.box(j, size * 0.18, size * 0.18, 0.012, 'white', x - s * size * 0.1 - size * 0.1, y + size * 0.06, z + 0.04, { layer: 'glow', r: 0, lid: y });
      } else this.box(j, size, size * tall, 0.035, look, x, y, z, { r: size * 0.3, rot, layer: 'glow', lid: y });
    }
  }

  /** Merges every joint's pieces into one mesh per layer. Returns the rest transforms of all joints. */
  bake(): Rest[] {
    const kept = this.finish?.key ? finishedMeshes.get(this.finish.key) : undefined;
    const fresh = new Map<string, THREE.BufferGeometry>();
    if (this.finish) this.glow.finished = true;
    if (this.finish && !kept) {
      const { byTone } = this.finish;
      if (byTone) this.finish.budget = 0;
      this.root.updateMatrixWorld(true);
      finishParts(this.pieces.filter((p) => p.layer === 'lit').map((p) => ({ geo: p.geo, mat: p.opts.mat ?? (byTone ? STUFF[p.tone] : undefined) ?? 'plain', place: p.joint.matrixWorld, grain: p.grain && [p.grain.x, p.grain.y, p.grain.z], coat: p.opts.coat })), this.finish);
    }
    const by = new Map<THREE.Group, Map<Layer, THREE.BufferGeometry[]>>();
    for (const p of this.pieces) {
      let layers = by.get(p.joint);
      if (!layers) by.set(p.joint, (layers = new Map()));
      const list = layers.get(p.layer) ?? [];
      list.push(p.geo);
      layers.set(p.layer, list);
    }
    for (const [joint, layers] of by)
      for (const [layer, geos] of layers) {
        const old = layer === 'lit' ? kept?.get(joint.name) : undefined;
        const merged = old ?? mergeGeometries(geos, false)!;
        if (layer === 'lit') fresh.set(joint.name, merged);
        for (const g of geos) g.dispose();
        const mesh = new THREE.Mesh(merged, this.mats[layer]);
        mesh.name = `${joint.name}:${layer}`;
        mesh.userData.layer = layer;
        mesh.castShadow = false;
        if (layer === 'hull') mesh.raycast = () => {};
        joint.add(mesh);
      }
    if (this.finish?.key && !kept) finishedMeshes.set(this.finish.key, fresh);
    this.pieces.length = 0;
    return this.joints.map((o) => ({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }));
  }
}

// ---- small maths for the poses (pure) ----

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Smooth start and end. */
export const ease = (k: number): number => {
  const c = clamp01(k);
  return c * c * (3 - 2 * c);
};
/** The share of k between a and b, eased: staging one value into steps. */
export const span = (k: number, a: number, b: number): number => ease((k - a) / (b - a));
/** The wind-up as a pose: moves out fast, then HOLDS (a readable tell). */
export const anticipate = (w: number): number => 1 - (1 - clamp01(w)) ** 2.6;
/** A shake that grows near the end of the wind-up (the "about to hit" tremble). */
export const tremble = (w: number, t: number, amp = 0.025): number => Math.sin(t * 55) * amp * span(w, 0.45, 1);

/** Moves a joint from where it is now to a resting place on the floor as d goes 0..1 (it falls: slow, then fast). */
export function fall(o: THREE.Object3D, d: number, to: { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number }): void {
  if (d <= 0) return;
  const side = ease(d / 0.7);
  const down = clamp01(d / 0.6) ** 2;
  if (to.x !== undefined) o.position.x = lerp(o.position.x, to.x, side);
  if (to.z !== undefined) o.position.z = lerp(o.position.z, to.z, side);
  if (to.y !== undefined) o.position.y = lerp(o.position.y, to.y, down);
  if (to.rx !== undefined) o.rotation.x = lerp(o.rotation.x, to.rx, side);
  if (to.ry !== undefined) o.rotation.y = lerp(o.rotation.y, to.ry, side);
  if (to.rz !== undefined) o.rotation.z = lerp(o.rotation.z, to.rz, side);
}

/** A piece that flies off and lands: d 0..1 of the death, `s` its length in seconds; from where it is now, with one small bounce. */
export function fling(o: THREE.Object3D, d: number, s: number, v: { x?: number; y?: number; z?: number }, floor: number, spin: { x?: number; y?: number; z?: number } = {}): void {
  if (d <= 0) return;
  const g = 11;
  const vy = v.y ?? 1.6;
  const y0 = o.position.y;
  const land = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * Math.max(0, y0 - floor)))) / g;
  const t = d * s;
  const run = Math.min(t, land) + Math.min(0.16, Math.max(0, t - land)) * 0.5;
  o.position.x += (v.x ?? 0) * run;
  o.position.z += (v.z ?? 0) * run;
  const b = t - land;
  o.position.y = b < 0 ? y0 + vy * t - (g / 2) * t * t : Math.max(floor, floor + 1.1 * b - (g / 2) * b * b);
  o.rotation.x += (spin.x ?? 0) * run;
  o.rotation.y += (spin.y ?? 0) * run;
  o.rotation.z += (spin.z ?? 0) * run;
}

/** The share of `strike` at which the blow lands: before it the body still swings (mobs/wire.ts Beat starts that before the rule's moment). */
export const HIT = 0.3;

/** The three parts of an attack as weights of poses. They run into each other: at no moment does the body stand in its rest pose in between. */
export interface Blow {
  /** Drawn back. */
  w: number;
  /** Struck out: 1 at the hit, held a moment, back to 0. */
  hit: number;
  /** The jolt right after the hit: 1 at the hit, gone soon after. */
  jar: number;
}
/** Out of a held wind-up it swings FASTER AND FASTER into the hit, stays there with a jolt, and comes back slowly. */
export function blow(p: { windup: number; strike: number }): Blow {
  const s = p.strike;
  if (s <= 0 || s >= 1) return { w: anticipate(p.windup), hit: 0, jar: 0 };
  if (s < HIT) {
    const k = (s / HIT) ** 1.9;
    return { w: 1 - k, hit: k, jar: 0 };
  }
  const after = (s - HIT) / (1 - HIT);
  return { w: 0, hit: 1 - span(after, 0.3, 1), jar: Math.exp(-after * 9) * (1 - after) };
}

/** The blow itself as a pose: out fast (0..0.3), held, back to rest by 1. */
export const lash = (s: number): number => (s <= 0 || s >= 1 ? 0 : s < 0.3 ? 1 - (1 - s / 0.3) ** 2 : 1 - span(s, 0.5, 1));

/** What a kind's builder hands back. `animate` gets every pose value filled in (t already carries the seed). */
export interface MobModel {
  height: number;
  radius: number;
  /** The colour the body flashes toward during the wind-up. */
  tell: PaletteName;
  /** Its SLEEPING shape as a share of its own fall (0..0.7): bones lie in a heap, a slime lies flat. Missing = it nods where it stands. */
  nap?: number;
  /** How long its death runs in the crypt (s). */
  deathS?: number;
  /** How long it takes from the hit back to rest (s). Missing = STRIKE_S (mobs/wire.ts). */
  strikeS?: number;
  /** It plays its own flinch (animate reads p.hurt): the shared squash and jolt are only half as strong. */
  flinch?: boolean;
  animate(p: Required<import('./mobTypes.ts').MobPose>): void;
}
export type MobBuilder = (kit: MobKit, opts: import('./mobTypes.ts').MobOpts) => MobModel;
