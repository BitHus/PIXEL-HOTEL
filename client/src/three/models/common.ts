// 3D furniture: shared part helpers, the template cache (one build per type, then cheap clones that share
// geometry and materials, merged to one mesh per material) and the fallback that builds from art.boxes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE_NAMES, type FurnitureType, type PaletteName } from '@pixel-hotel/shared';
import type { FlameLook } from '../fx/flame3d.ts';
import { flame, flames, mat, matLook, U } from '../kit.ts';
import { liteLook } from '../room/mergeStatic.ts';
import { finishNeeds, holdFinish, runSteps, type Steps } from './finish.ts';
import { type LeanPart, registerLean } from './leanTwin.ts';

export type C = PaletteName | THREE.Material;
/** Builds a model into g, facing +z, centred on a w x d footprint (cells), floor at y = 0. */
export type Build = (g: THREE.Group, w: number, d: number) => void;

const m = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);
export const brass = (): THREE.Material => matLook('gold', { rough: 0.4, metal: 0.45 });
export const iron = (c: PaletteName = 'slate'): THREE.Material => matLook(c, { rough: 0.55, metal: 0.4 });
export const glass = (c: PaletteName = 'sky', opacity = 0.4): THREE.Material => matLook(c, { rough: 0.15, opacity });
export const glow = (c: PaletteName, g = 1.6): THREE.Material => mat(c, g);

function put(p: THREE.Object3D, geo: THREE.BufferGeometry, c: C, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m(c));
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}

/** A soft box (y = its bottom). Small parts get sharp corners (fewer triangles). */
export function bx(p: THREE.Object3D, w: number, h: number, d: number, c: C, x = 0, y = 0, z = 0, r = 0.03): THREE.Mesh {
  const rr = Math.min(r, w / 2.2, h / 2.2, d / 2.2);
  const geo = rr > 0.012 ? new RoundedBoxGeometry(w, h, d, 1, rr) : new THREE.BoxGeometry(w, h, d);
  return put(p, geo, c, x, y + h / 2, z);
}

/** A cylinder (y = its bottom). */
export function cy(p: THREE.Object3D, rt: number, rb: number, h: number, c: C, x = 0, y = 0, z = 0, sides = 10): THREE.Mesh {
  return put(p, new THREE.CylinderGeometry(rt, rb, h, sides), c, x, y + h / 2, z);
}

/** A ball centred at (x, y, z). */
export function bl(p: THREE.Object3D, r: number, c: C, x = 0, y = 0, z = 0, detail = 1): THREE.Mesh {
  return put(p, new THREE.IcosahedronGeometry(r, detail), c, x, y, z);
}

/** A ring lying flat (torus) centred at (x, y, z). */
export function ring(p: THREE.Object3D, r: number, t: number, c: C, x = 0, y = 0, z = 0, sides = 14): THREE.Mesh {
  const mesh = put(p, new THREE.TorusGeometry(r, t, 4, sides), c, x, y, z);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

/** A round rod from a to b. */
export function rod(p: THREE.Object3D, a: [number, number, number], b: [number, number, number], r: number, c: C, sides = 6): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const mesh = put(p, new THREE.CylinderGeometry(r, r, len, sides), c, 0, 0, 0);
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return mesh;
}

/** Four square legs under a top of w x d, inset by ins. */
export function legs4(p: THREE.Object3D, w: number, d: number, h: number, t: number, c: C, ins = 0.08, y = 0): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(p, t, h, t, c, sx * (w / 2 - ins - t / 2), y, sz * (d / 2 - ins - t / 2), 0.015);
}

/** A plank top with faint seams along x. */
export function planks(p: THREE.Object3D, w: number, d: number, y: number, th: number, c: C, seam: C = 'walnut', n = 3, z = 0): void {
  bx(p, w, th, d, c, 0, y, z, 0.03);
  for (let i = 1; i < n; i++) bx(p, w * 0.96, 0.006, 0.014, seam, 0, y + th - 0.002, z - d / 2 + (d * i) / n);
}

/** A keg / barrel body: axis 'y' upright, 'x' lying sideways, 'z' lying with its end to the front. */
export function keg(p: THREE.Object3D, x: number, y: number, z: number, r: number, len: number, c: C, hoop: C = 'dusk', axis: 'x' | 'y' | 'z' = 'y', end: C = 'clay'): THREE.Group {
  const k = new THREE.Group();
  cy(k, r * 0.86, r, len * 0.22, c, 0, 0, 0, 12);
  cy(k, r, r, len * 0.56, c, 0, len * 0.22, 0, 12);
  cy(k, r, r * 0.86, len * 0.22, c, 0, len * 0.78, 0, 12);
  for (const hy of [0.12, 0.84]) cy(k, r * 1.03, r * 1.03, len * 0.06, hoop, 0, len * hy - len * 0.03, 0, 12);
  cy(k, r * 0.78, r * 0.78, 0.012, end, 0, len - 0.005, 0, 12);
  cy(k, r * 0.78, r * 0.78, 0.012, end, 0, -0.007, 0, 12);
  if (axis === 'x') { k.rotation.z = -Math.PI / 2; k.position.set(x - len / 2, y + r, z); }
  else if (axis === 'z') { k.rotation.x = Math.PI / 2; k.position.set(x, y + r, z - len / 2); }
  else k.position.set(x, y, z);
  p.add(k);
  return k;
}

/** A tankard with handle; y = bottom. */
export function mug(p: THREE.Object3D, x: number, y: number, z: number, s = 1, c: C = 'oak', foam = true): void {
  cy(p, 0.07 * s, 0.08 * s, 0.17 * s, c, x, y, z, 8);
  cy(p, 0.082 * s, 0.082 * s, 0.025 * s, 'slate', x, y + 0.03 * s, z, 8);
  bx(p, 0.03 * s, 0.1 * s, 0.03 * s, c, x + 0.1 * s, y + 0.04 * s, z, 0);
  if (foam) cy(p, 0.068 * s, 0.068 * s, 0.03 * s, 'cream', x, y + 0.165 * s, z, 8);
}

/** A row of books from x0 to x1 on a shelf at y. */
export function books(p: THREE.Object3D, x0: number, x1: number, y: number, z: number, d: number, hMax: number, seed = 1): void {
  const cols: PaletteName[] = ['crimson', 'forest', 'navy', 'sand', 'plum', 'rust', 'pine', 'cream'];
  let x = x0;
  let s = seed;
  while (x < x1 - 0.06) {
    s = (s * 16807) % 2147483647;
    const bw = 0.06 + (s % 5) * 0.012;
    const bh = hMax * (0.7 + ((s >> 3) % 4) * 0.1);
    bx(p, Math.min(bw, x1 - x), bh, d, cols[s % cols.length]!, x + bw / 2, y, z, 0);
    x += bw + 0.008;
  }
}

/** A candle with a flame (light 0 = only the glowing flame). */
export function candle(p: THREE.Object3D, x: number, y: number, z: number, h = 0.16, light = 0, r = 0.035): void {
  cy(p, r, r, h, 'cream', x, y, z, 6);
  fire(p, x, y + h, z, 0.055, light, 3);
}

/** A flame placeholder: each placed model gets a real kit flame() here (light 0 = no point light; tilt = leaning forward, radians). */
export function fire(p: THREE.Object3D, x: number, y: number, z: number, size: number, light = 0, range = 3.5, look?: FlameLook, tilt = 0): void {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  o.userData.fire = { size, light, range, ...(look ? { look } : {}), ...(tilt ? { tilt } : {}) };
  p.add(o);
}

interface Fire { x: number; y: number; z: number; size: number; light: number; range: number; look?: FlameLook; tilt?: number }

/** True when `a` is `o` or one of its parents. */
function under(o: THREE.Object3D, a: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === a) return true;
  return false;
}

/**
 * RF LIVE PARTS (rare finds, models/rareFinds.ts): a subtree marked userData.live (a floating pearl, a turning diamond, a beating
 * heart) is baked on its own (one mesh per material, in its own frame, so it turns round its own origin) and kept as a CHILD of the
 * model with userData.dynamic = true: every clone shares its buffers, the room batch never merges it (mergeStatic.ts), and
 * room/rareFindLife3d.ts moves it. Its userData (the motion recipe) is kept. Flames never go inside a live part.
 */
function* takeLive(raw: THREE.Group): Steps<THREE.Group[]> {
  const lives: THREE.Object3D[] = [];
  raw.traverse((o) => {
    if (o !== raw && o.userData.live && !lives.some((l) => under(o, l))) lives.push(o);
  });
  const out: THREE.Group[] = [];
  for (const l of lives) {
    const m = l.matrixWorld.clone();
    l.removeFromParent();
    l.position.set(0, 0, 0);
    l.quaternion.identity();
    l.scale.set(1, 1, 1);
    const data = l.userData;
    l.userData = {}; // (the inner bake must not take it again)
    const inner = new THREE.Group();
    inner.add(l);
    const b = yield* bakeSteps(inner);
    b.userData = { ...data, dynamic: true };
    m.decompose(b.position, b.quaternion, b.scale);
    b.visible = l.visible; // a part that only shows while the piece works (models/stations.ts)
    out.push(b);
  }
  return out;
}

/** Merges a built group into one mesh per material and lists its flames. */
function* bakeSteps(raw: THREE.Group): Steps<THREE.Group> {
  raw.updateMatrixWorld(true);
  const live = yield* takeLive(raw);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  // HOTEL 10 DEC: the same parts with one-segment rounding (room/mergeStatic.ts liteLook), kept on the merged geometry as
  // userData.lite so a lite room batch draws the light look of a BAKED model too (before, only loose rounded boxes got it).
  // Made only for a material where a part really has a lighter look.
  const liteByMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const liteDiffers = new Set<THREE.Material>();
  const parts: LeanPart[] = [];
  const partsByMat = new Map<THREE.Material, LeanPart[]>();
  const fires: Fire[] = [];
  const v = new THREE.Vector3();
  const all: THREE.Object3D[] = [];
  raw.traverse((o) => void all.push(o));
  for (const [i, o] of all.entries()) {
    if (i % 6 === 5) yield;
    if (o.userData.fire) {
      o.getWorldPosition(v);
      fires.push({ x: v.x, y: v.y, z: v.z, ...o.userData.fire });
      continue;
    }
    if (!(o instanceof THREE.Mesh)) continue;
    const src = o.geometry as THREE.BufferGeometry;
    const keepColor = (o.material as THREE.MeshStandardMaterial).vertexColors === true; // softBake parts (trophies) carry their tones as vertex colours
    const needs = finishNeeds(o.material as THREE.Material);
    const prep = (from: THREE.BufferGeometry): THREE.BufferGeometry => {
      const geo = from.index ? from.toNonIndexed() : from.clone();
      for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv' && !(keepColor && name === 'color') && !needs?.includes(name)) geo.deleteAttribute(name);
      geo.applyMatrix4(o.matrixWorld);
      return geo;
    };
    const geo = prep(src);
    const liteSrc = liteLook(src);
    if (liteSrc !== src) liteDiffers.add(o.material as THREE.Material);
    const liteGeo = liteSrc !== src ? prep(liteSrc) : geo; // the same one: merging only reads it
    src.dispose();
    const list = byMat.get(o.material as THREE.Material) ?? [];
    list.push(geo);
    byMat.set(o.material as THREE.Material, list);
    const liteList = liteByMat.get(o.material as THREE.Material) ?? [];
    liteList.push(liteGeo);
    liteByMat.set(o.material as THREE.Material, liteList);
    // HOTEL 13 DEC: the part as it was (its parameters and place) for the LEAN twin (leanTwin.ts), computed only if a lean merge asks.
    const part: LeanPart = { geo: src, matrix: o.matrixWorld.clone(), material: o.material as THREE.Material };
    parts.push(part);
    const own = partsByMat.get(o.material as THREE.Material) ?? [];
    own.push(part);
    partsByMat.set(o.material as THREE.Material, own);
  }
  const out = new THREE.Group();
  for (const [material, geos] of byMat) {
    yield;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    const liteGeos = liteByMat.get(material) ?? [];
    if (merged && liteDiffers.has(material)) {
      yield;
      const liteMerged = mergeGeometries(liteGeos, false);
      if (liteMerged && liteMerged.attributes.position!.count < merged.attributes.position!.count) merged.userData.lite = liteMerged;
    }
    for (const g of liteGeos) g.dispose();
    if (!merged) continue;
    registerLean(merged, (merged.userData.lite as THREE.BufferGeometry | undefined) ?? merged, parts, partsByMat.get(material) ?? []);
    const mesh = new THREE.Mesh(merged, material);
    const see = !(material as THREE.MeshStandardMaterial).transparent;
    mesh.castShadow = see;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  for (const l of live) out.add(l);
  out.userData.fires = fires;
  return out;
}

const templates = new Map<string, THREE.Group>();
/** BUILT AHEAD (models/prebuild.ts): the models half built now, and the finished ones nobody has used yet. */
const underWay = new Map<string, Steps<THREE.Group>>();
const unused = new Set<string>();

function* templateSteps(key: string, build: (g: THREE.Group) => void): Steps<THREE.Group> {
  try {
    const raw = new THREE.Group();
    const finishing = holdFinish(() => build(raw));
    yield;
    for (const f of finishing) yield* f;
    const t = yield* bakeSteps(raw);
    templates.set(key, t);
    unused.add(key);
    return t;
  } finally {
    underWay.delete(key); // also when it threw: the first real use then builds it the plain way
  }
}
/** The steps that build a model ahead of its first use (null = it is there). Asked for halfway, instance() does the rest at once. */
export function instanceAhead(key: string, build: (g: THREE.Group) => void): Steps<unknown> | null {
  if (templates.has(key)) return null;
  let s = underWay.get(key);
  if (!s) underWay.set(key, (s = templateSteps(key, build)));
  return s;
}
/** Lets go of every model built (or half built) ahead whose key is not in `keep`. One that was used stays, as always. It was never drawn, so the card holds nothing of it. */
export function dropUnused(keep: ReadonlySet<string>): void {
  for (const key of [...underWay.keys()]) if (!keep.has(key)) underWay.delete(key);
  for (const key of [...unused]) if (!keep.has(key)) unused.delete(key), templates.delete(key);
}

/** One model instance: the first call per key builds and bakes, later calls clone (shared buffers). */
export function instance(key: string, build: (g: THREE.Group) => void): THREE.Group {
  let t = templates.get(key);
  if (!t) {
    const half = underWay.get(key);
    if (half) t = runSteps(half);
    else {
      const raw = new THREE.Group();
      build(raw);
      templates.set(key, (t = runSteps(bakeSteps(raw))));
    }
  }
  unused.delete(key);
  const g = t.clone();
  for (const f of t.userData.fires as Fire[]) {
    flame(g, f.x, f.y, f.z, f.size, f.light, f.range, f.look);
    if (f.tilt) flames[flames.length - 1]!.mesh.rotation.x = f.tilt;
  }
  return g;
}

/** Triangles and draw calls of one baked model (for the gallery). */
export function modelStats(g: THREE.Object3D): { tris: number; calls: number } {
  let tris = 0;
  let calls = 0;
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    calls++;
    const geo = o.geometry as THREE.BufferGeometry;
    tris += (geo.index ? geo.index.count : geo.attributes.position!.count) / 3;
  });
  return { tris, calls };
}

/**
 * The fallback for a type without a hand-made model: its 2D art boxes as soft 3D blocks. A box spans
 * x dx..dx+w and y dy-d..dy from the anchor (bottom centre of the footprint), z..z+h up, in px.
 */
export function fromBoxes(g: THREE.Group, type: FurnitureType): void {
  const boxes = 'boxes' in type.art ? type.art.boxes : [];
  const D = type.d / U;
  let top = 0.3;
  for (const b of boxes) {
    const w = Math.max(b.w, 1.2) / U;
    const d = Math.max(b.d, 1.2) / U;
    const h = Math.max(b.h, 1) / U;
    const x = (b.dx + b.w / 2) / U;
    const z = D / 2 + (b.dy - b.d / 2) / U + (b.d === 0 ? 0.02 : 0);
    const name = PALETTE_NAMES[b.color] ?? 'oak';
    bx(g, w, h, d, name, x, b.z / U, z, b.d === 0 || b.w === 0 ? 0 : 0.03);
    top = Math.max(top, (b.z + b.h) / U);
  }
  if (!boxes.length) bx(g, (type.w / U) * 0.8, 0.7, (type.d / U) * 0.8, 'oak');
  if (type.light) fire(g, 0, top, type.wall ? 0.1 : 0, 0.08, 1.6, 3.5);
}
