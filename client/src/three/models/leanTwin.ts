// HOTEL 13 DEC: the LEAN twin of a baked model (opt-in, room/mergeStatic.ts MergeOptions.lean; today only the Grand Hotel's public rooms).
// Same picture, fewer triangles:
// 1. HIDDEN INSIDE: a triangle held by the OTHER opaque solid parts of the same model (a bush ball sunk in its pot or in the next ball, a
//    cushion pressed into a seat, a leg end inside a top) can never be seen: it goes (hiddenIn: wholly inside one convex part, or every
//    sample of a fine grid over it inside some part). Solids are the closed convex parametric parts (box, rounded box, closed cylinder,
//    whole sphere, icosahedron) tested against their own FACE PLANES (the faceted mesh, not the ideal round), so nothing visible goes.
// 2. PART SHADOWS: the shadow stand-in is built per PART (a plain box for a box, a 6 / 8-sided cylinder, a 20-face ball, the vertex
//    clustering of room/mergeStatic.ts only for free-form parts) instead of clustering the whole baked model; parts under SHADOW_MIN_PART
//    units, flat parts lying on the floor and stand-ins buried in another solid cast nothing (a texel or less, or inside the model).
// The down-facing cull (never seen at the fixed camera tilt) is done where the pieces are placed (room/mergeStatic.ts), not here.
// Computed lazily, once per baked geometry (clones share it). No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Corners closer than this (local units) to a solid's surface count as outside it. */
const EPS = 0.003;
/** A part whose largest size is under this (units) casts no shadow: about 1.5 texels of the medium shadow map (40 units / 1024), 3 at 2048. */
export const SHADOW_MIN_PART = 0.06;
/** A ball casts through a 20-face icosahedron grown so its faces and corners straddle the ball (0.79 r .. 1 r becomes 0.86 r .. 1.09 r). */
const BALL_SHADOW_GROW = 1.09;
/** A cylinder thinner than this (radius, units) casts through 6 sides (the edge is under a tenth of a texel off), a thicker one through 8. */
const THIN_ROD = 0.1;

/** The parameters of the parametric geometries this file reads. */
interface Shape {
  width: number;
  height: number;
  depth: number;
  radius: number;
  radiusTop: number;
  radiusBottom: number;
  radialSegments: number;
  openEnded: boolean;
  thetaStart: number;
  thetaLength: number;
  phiLength: number;
}

/** A convex opaque part in model space: inside(p) for a point already in the part's own frame. */
export interface Solid {
  inv: THREE.Matrix4;
  inside(p: THREE.Vector3): boolean;
  /** Its box in model space: a point outside that is outside the part (a quick no). */
  box?: THREE.Box3;
}

/** One part of a baked model as bake() saw it: its source geometry, its place in the model and its material. */
export interface LeanPart {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  material: THREE.Material;
}

const opaque = (m: THREE.Material): boolean => {
  const s = m as THREE.MeshStandardMaterial;
  return !s.transparent && s.opacity >= 1 && !(s.alphaTest > 0) && !s.alphaMap && s.visible !== false;
};

/** The face planes of a closed CONVEX mesh (its own frame): normal + offset, pointing out, repeats merged, with its bounding ball. */
interface Planes {
  n: Float64Array;
  centre: THREE.Vector3;
  r2: number;
}
const planesOf = new WeakMap<THREE.BufferGeometry, Planes>();
function planes(g: THREE.BufferGeometry): Planes {
  const had = planesOf.get(g);
  if (had) return had;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const idx = g.index;
  const count = idx ? idx.count : pos.count;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const centre = g.boundingSphere!.center.clone();
  const [a, b, c, ab, ac] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  /** The planes found, rounded to 4 decimals (whole numbers: this runs for every part of every model the first time a room shows it). */
  const seen: number[] = [];
  const out: number[] = [];
  for (let t = 0; t + 2 < count; t += 3) {
    a.fromBufferAttribute(pos, idx ? idx.getX(t) : t);
    b.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1);
    c.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2);
    ab.subVectors(b, a).cross(ac.subVectors(c, a));
    const len = ab.length();
    if (len < 1e-10) continue; // a collapsed pole triangle
    ab.divideScalar(len);
    let d = ab.dot(a);
    // Outward: the centre lies on the inner side.
    if (ab.dot(centre) - d > 0) {
      ab.negate();
      d = -d;
    }
    const [kx, ky, kz, kd] = [Math.round(ab.x * 1e4), Math.round(ab.y * 1e4), Math.round(ab.z * 1e4), Math.round(d * 1e4)];
    let known = false;
    for (let i = 0; i < seen.length && !known; i += 4) known = seen[i] === kx && seen[i + 1] === ky && seen[i + 2] === kz && seen[i + 3] === kd;
    if (known) continue;
    seen.push(kx, ky, kz, kd);
    out.push(ab.x, ab.y, ab.z, d);
  }
  const r = g.boundingSphere!.radius;
  const p: Planes = { n: Float64Array.from(out), centre, r2: r * r };
  planesOf.set(g, p);
  return p;
}

/** The part as a convex solid, or null (open, partial, free-form or see-through parts hide nothing). Exported for the tests. */
export function solidOf(geo: THREE.BufferGeometry, matrix: THREE.Matrix4, material: THREE.Material): Solid | null {
  if (!opaque(material) || matrix.determinant() === 0) return null;
  const p = (geo as THREE.BufferGeometry & { parameters?: Shape }).parameters;
  if (!p) return null;
  const full = (len: unknown): boolean => len === undefined || Math.abs((len as number) - Math.PI * 2) < 1e-6;
  // Closed convex shapes only: the faceted mesh itself is the solid (exact, every face plane), so nothing visible is ever taken.
  switch (geo.type) {
    case 'BoxGeometry':
    case 'RoundedBoxGeometry':
    case 'IcosahedronGeometry':
    case 'OctahedronGeometry':
    case 'DodecahedronGeometry':
      break;
    case 'CylinderGeometry':
      if (p.openEnded || !full(p.thetaLength) || p.radiusTop < 0 || p.radiusBottom < 0) return null;
      break;
    case 'SphereGeometry':
      if (!full(p.phiLength) || Math.abs(p.thetaLength - Math.PI) > 1e-6 || p.thetaStart !== 0) return null;
      break;
    default:
      return null;
  }
  const pl = planes(geo);
  if (pl.n.length < 12) return null;
  const n = pl.n;
  if (!geo.boundingBox) geo.computeBoundingBox();
  return {
    inv: matrix.clone().invert(),
    box: geo.boundingBox!.clone().applyMatrix4(matrix),
    inside: (v) => {
      if (v.distanceToSquared(pl.centre) >= pl.r2) return false;
      for (let i = 0; i < n.length; i += 4) if (n[i]! * v.x + n[i + 1]! * v.y + n[i + 2]! * v.z - n[i + 3]! > -EPS) return false;
      return true;
    },
  };
}

/** All opaque convex solids of a model's parts. */
export function solidsOf(parts: readonly LeanPart[]): Solid[] {
  const out: Solid[] = [];
  for (const part of parts) {
    const s = solidOf(part.geo, part.matrix, part.material);
    if (s) out.push(s);
  }
  return out;
}

const tmp = new THREE.Vector3();
const insideOne = (s: Solid, p: THREE.Vector3): boolean => (s.box === undefined || s.box.containsPoint(p)) && s.inside(tmp.copy(p).applyMatrix4(s.inv));
/** True when all three corners lie inside the solid (a convex solid then holds the whole triangle). */
export const insideAll = (s: Solid, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): boolean => insideOne(s, a) && insideOne(s, b) && insideOne(s, c);

/** Sample spacing (units) of the union test: two overlapping balls hide a facet only if every sample of it is inside one of them. */
const SAMPLE_STEP = 0.025;
const sp = new THREE.Vector3();
const inSome = (solids: readonly Solid[], p: THREE.Vector3): boolean => solids.some((s) => insideOne(s, p));

/**
 * True when the triangle can never be seen because solids hold it: all of it inside one convex solid (exact), or every sample of a fine
 * grid over it (SAMPLE_STEP apart, corners included) inside SOME solid (two bush balls sunk into each other). Exported for the tests.
 */
export function hiddenIn(solids: readonly Solid[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): boolean {
  if (!inSome(solids, a) || !inSome(solids, b) || !inSome(solids, c)) return false; // most triangles: a corner in the open
  if (solids.some((s) => insideAll(s, a, b, c))) return true;
  const n = Math.min(40, Math.max(2, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / SAMPLE_STEP)));
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n - i; j++) {
      const k = n - i - j;
      if ((i === n || j === n || k === n)) continue; // the corners: tested above
      sp.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, k / n);
      if (!inSome(solids, sp)) return false;
    }
  return true;
}

/** Keeps only the triangles `keep` says yes to (non-indexed geometry; every attribute follows). Null = nothing dropped. */
export function keepTriangles(g: THREE.BufferGeometry, keep: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => boolean): THREE.BufferGeometry | null {
  const geo = g.index ? g.toNonIndexed() : g;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const tris = pos.count / 3;
  const kept: number[] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < tris; t++) {
    a.fromBufferAttribute(pos, t * 3);
    b.fromBufferAttribute(pos, t * 3 + 1);
    c.fromBufferAttribute(pos, t * 3 + 2);
    if (keep(a, b, c)) kept.push(t);
  }
  if (kept.length === tris) {
    if (geo !== g) geo.dispose();
    return null;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes) as [string, THREE.BufferAttribute][]) {
    const s = attr.itemSize;
    const src = attr.array as Float32Array;
    const arr = new (src.constructor as Float32ArrayConstructor)(kept.length * 3 * s);
    kept.forEach((t, i) => arr.set(src.subarray(t * 3 * s, (t + 1) * 3 * s), i * 3 * s));
    out.setAttribute(name, new THREE.BufferAttribute(arr, s, attr.normalized));
  }
  if (geo !== g) geo.dispose();
  return out;
}

/** Drops every triangle the solids hide (hiddenIn; model space). Null = nothing hidden. Exported for the tests. */
export function cullInside(g: THREE.BufferGeometry, solids: readonly Solid[]): THREE.BufferGeometry | null {
  if (solids.length === 0) return null;
  return keepTriangles(g, (a, b, c) => !hiddenIn(solids, a, b, c));
}

/** The shadow stand-in of one part in model space (position only), or null = it casts nothing. Exported for the tests. */
export function partShadow(part: LeanPart, cluster: (g: THREE.BufferGeometry) => THREE.BufferGeometry): THREE.BufferGeometry | null {
  if (!opaque(part.material) || part.geo.userData.noShadow === true) return null;
  const src = part.geo;
  if (!src.boundingBox) src.computeBoundingBox();
  const box = src.boundingBox!.clone().applyMatrix4(part.matrix);
  const size = box.getSize(new THREE.Vector3());
  if (Math.max(size.x, size.y, size.z) < SHADOW_MIN_PART) return null;
  // A part lying flat on the floor (a rug, a mat) throws its shadow under itself: nothing to see.
  if (box.min.y > -EPS && box.max.y < SHADOW_MIN_PART) return null;
  const p = (src as THREE.BufferGeometry & { parameters?: Shape }).parameters;
  let g: THREE.BufferGeometry;
  if (p && (src.type === 'BoxGeometry' || src.type === 'RoundedBoxGeometry')) g = new THREE.BoxGeometry(p.width, p.height, p.depth);
  else if (p && src.type === 'CylinderGeometry')
    g = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, Math.min(Math.max(p.radiusTop, p.radiusBottom) < THIN_ROD ? 6 : 8, p.radialSegments as number), 1, Boolean(p.openEnded), p.thetaStart, p.thetaLength);
  else if (p && (src.type === 'SphereGeometry' || src.type === 'IcosahedronGeometry') && wholeBall(p, src.type)) g = new THREE.IcosahedronGeometry(p.radius * BALL_SHADOW_GROW, 0);
  else {
    const placed = src.index ? src.toNonIndexed() : src.clone();
    for (const name of Object.keys(placed.attributes)) if (name !== 'position') placed.deleteAttribute(name);
    placed.applyMatrix4(part.matrix);
    const out = cluster(placed);
    placed.dispose();
    return out;
  }
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  flat.applyMatrix4(part.matrix);
  return flat;
}

function wholeBall(p: Shape, type: string): boolean {
  if (type !== 'SphereGeometry') return true;
  return Math.abs((p.phiLength as number) - Math.PI * 2) < 1e-6 && Math.abs((p.thetaLength as number) - Math.PI) < 1e-6;
}

interface Pending {
  /** The baked geometry the lean look starts from (the lite twin when there is one). */
  base: THREE.BufferGeometry;
  /** Every part of the whole model (the solids that hide). */
  all: readonly LeanPart[];
  /** The parts of this material (their shadows). */
  own: readonly LeanPart[];
}
const pending = new WeakMap<THREE.BufferGeometry, Pending>();
const looks = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const shadows = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry | null>();
const solidCache = new WeakMap<readonly LeanPart[], Solid[]>();
const solidsFor = (all: readonly LeanPart[]): Solid[] => {
  let s = solidCache.get(all);
  if (!s) solidCache.set(all, (s = solidsOf(all)));
  return s;
};

/** bake() (models/common.ts) registers each merged geometry with its parts; nothing is computed until a lean merge asks. */
export function registerLean(merged: THREE.BufferGeometry, base: THREE.BufferGeometry, all: readonly LeanPart[], own: readonly LeanPart[]): void {
  pending.set(merged, { base, all, own });
}

/** True for a baked geometry registered with its parts. */
export const hasLean = (geo: THREE.BufferGeometry): boolean => pending.has(geo);

/** The lean look of a baked geometry (hidden triangles gone), or null when it was not baked with parts. */
export function leanLook(geo: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const had = looks.get(geo);
  if (had) return had;
  const p = pending.get(geo);
  if (!p) return null;
  const look = cullInside(p.base, solidsFor(p.all)) ?? p.base;
  looks.set(geo, look);
  return look;
}

/** The part-by-part shadow stand-in of a baked geometry (position only, model space); undefined = not baked with parts, null = casts nothing. */
export function leanShadow(geo: THREE.BufferGeometry, cluster: (g: THREE.BufferGeometry) => THREE.BufferGeometry): THREE.BufferGeometry | null | undefined {
  if (shadows.has(geo)) return shadows.get(geo);
  const p = pending.get(geo);
  if (!p) return undefined;
  const solids = solidsFor(p.all);
  const parts: THREE.BufferGeometry[] = [];
  for (const part of p.own) {
    const s = partShadow(part, cluster);
    if (!s) continue;
    // A stand-in buried in another solid (a cushion in its seat) adds nothing to the shadow.
    const kept = cullInside(s, solids);
    if (kept) s.dispose();
    const g = kept ?? s;
    if ((g.attributes.position as THREE.BufferAttribute).count > 0) parts.push(g);
  }
  const out = parts.length ? mergeGeometries(parts, false) : null;
  for (const g of parts) g.dispose();
  shadows.set(geo, out);
  return out;
}
