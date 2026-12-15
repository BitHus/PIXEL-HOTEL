// DB-3 WORLD PART (15 Dec): the D7 tap toys (little door, kick ball, campfire) drawn in rooms as REAL small models, not patterned
// boxes. SAME-MODEL RULE: built from the very parts of their bag charms (fx/keepsakeCharms3d.ts KEEPSAKE_SHAPES ks_toy_door /
// ks_kick_ball / ks_campfire, the iconBakeList ramps) at a low segment count (withCharmDetail; extrusions rebuilt without bevels), the
// plain colours moved into the vertices so ONE instanced mesh with ONE material draws every copy of a toy kind (one draw call, not 6).
// The campfire's flame (and sparks) is a separate unlit geometry, crossed so it reads from every camera turn; blocks3d flickers it.
// Every geometry is normalised to the block's unit box (BLOCK_W on each axis, centred), so blocks3d places it with the toyBox sizes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, withCharmDetail, type Part, type Ramp } from '../fx/charmGeo.ts';
import { KEEPSAKE_SHAPES } from '../fx/keepsakeCharms3d.ts';
import { BLOCK_W } from './blockLayout.ts';

export type ToyKind = 'door' | 'ball' | 'campfire';
/** Triangles of one toy copy (body + flame): a room can hold many, each copy costs this. */
export const TOY_TRI_BUDGET = 640;

/** The bag charm of each toy, its ramp (fx/iconBakeList.ts) and the segment detail of the world copy. */
const TOYS: Record<ToyKind, { shape: string; ramp: Ramp; detail: number }> = {
  door: { shape: 'ks_toy_door', ramp: { d: C.walnut, m: C.oak, l: C.sand, a: C.amber }, detail: 0.2 },
  ball: { shape: 'ks_kick_ball', ramp: { d: C.wine, m: C.red, l: C.rose, a: C.white }, detail: 0.42 },
  campfire: { shape: 'ks_campfire', ramp: { d: C.walnut, m: C.oak, l: C.sand, a: C.orange }, detail: 0.2 },
};

/** The fire colours of the campfire charm: those parts glow (unlit flame mesh), the rest is the lit body. */
const FIRE = new Set<string>([C.orange, C.amber, C.butter]);

export interface ToyModel {
  /** Vertex-coloured body, normalised to the unit block box. */
  body: THREE.BufferGeometry;
  /** Campfire only: the vertex-coloured flame + sparks (same normalisation). */
  flame: THREE.BufferGeometry | null;
  /** Campfire only: the foot of the flame in normalised space (the flicker scales about it). */
  flameBase: THREE.Vector3 | null;
  /** Width : height : depth of the model before normalising (toyBox keeps these proportions). */
  aspect: { x: number; y: number; z: number };
}

/** A charm extrusion rebuilt without its round bevel (5 bevel rings x every outline point = hundreds of triangles; the world copy is a
 *  32 px block). Same outline, same thickness, centred on z like charmGeo ext. */
function lowGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!(geo instanceof THREE.ExtrudeGeometry)) return geo;
  const { shapes, options } = geo.parameters as { shapes: THREE.Shape | THREE.Shape[]; options: THREE.ExtrudeGeometryOptions };
  const depth = options.depth ?? 1;
  const g = new THREE.ExtrudeGeometry(shapes, { ...options, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  geo.dispose();
  return g;
}

/** One part placed (p, r, s as the bake does: scale, then Euler XYZ rotation, then position) and painted, non-indexed. */
function placed(part: Part, extra?: THREE.Matrix4): THREE.BufferGeometry {
  const src = lowGeo(part.geo);
  const g = src.index ? src.toNonIndexed() : src.clone();
  src.dispose();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...(part.p ?? [0, 0, 0])),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(part.r ?? [0, 0, 0]))),
    new THREE.Vector3(...(part.s ?? [1, 1, 1])),
  );
  if (extra) m.premultiply(extra);
  g.applyMatrix4(m);
  const col = new THREE.Color(part.c);
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) (a[i * 3] = col.r, a[i * 3 + 1] = col.g, a[i * 3 + 2] = col.b);
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  return g;
}

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list, false)!;
  for (const x of list) x.dispose();
  return g;
}

function build(kind: ToyKind): ToyModel {
  const t = TOYS[kind];
  const parts = (): Part[] => withCharmDetail(t.detail, () => KEEPSAKE_SHAPES[t.shape]!.parts(t.ramp));
  let all = parts();
  // The door's stone step stays in the bag picture only: in a room the door stands on the floor (and turns when it opens).
  if (kind === 'door') {
    all[0]?.geo.dispose();
    all = all.slice(1);
  }
  const isFire = (p: Part): boolean => kind === 'campfire' && FIRE.has(p.c);
  const body = merge(all.filter((p) => !isFire(p)).map((p) => placed(p)));
  let flame: THREE.BufferGeometry | null = null;
  if (kind === 'campfire') {
    // The charm's flame faces the bake camera: a second copy turned a quarter makes a crossed flame that reads from every yaw
    // (a fresh set of parts: placed() disposes what it reads).
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    // Only the big outer tongue is crossed (the amber and butter layers and the sparks sit in front of it): the budget.
    const again = parts();
    const outer = (p: Part): boolean => p.c === C.orange && p.geo instanceof THREE.ExtrudeGeometry;
    for (const p of again) if (!outer(p)) p.geo.dispose();
    flame = merge([...all.filter(isFire).map((p) => placed(p)), ...again.filter(outer).map((p) => placed(p, turn))]);
  }
  // Normalise body + flame together to the unit block box.
  const box = new THREE.Box3().setFromBufferAttribute(body.attributes.position as THREE.BufferAttribute);
  if (flame) box.union(new THREE.Box3().setFromBufferAttribute(flame.attributes.position as THREE.BufferAttribute));
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  const norm = new THREE.Matrix4().makeScale(BLOCK_W / size.x, BLOCK_W / size.y, BLOCK_W / size.z).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z));
  body.applyMatrix4(norm);
  body.computeBoundingSphere();
  let flameBase: THREE.Vector3 | null = null;
  if (flame) {
    flame.applyMatrix4(norm);
    flame.computeBoundingBox();
    const fb = flame.boundingBox!;
    flameBase = new THREE.Vector3(0, fb.min.y, 0);
    flame.computeBoundingSphere();
  }
  return { body, flame, flameBase, aspect: { x: size.x, y: size.y, z: size.z } };
}

const cache = new Map<ToyKind, ToyModel>();
/** The world model of a toy kind (built once, shared by every copy). */
export function toyModel(kind: ToyKind): ToyModel {
  let m = cache.get(kind);
  if (!m) cache.set(kind, (m = build(kind)));
  return m;
}

/** Triangles of a toy copy (body + flame). Tests and the budget. */
export function toyTriangles(kind: ToyKind): number {
  const m = toyModel(kind);
  return (m.body.attributes.position!.count + (m.flame?.attributes.position!.count ?? 0)) / 3;
}

let bodyMat: THREE.MeshStandardMaterial | null = null;
/** The one lit vertex-colour material of every toy body (matte like the blocks). */
export function toyBodyMaterial(): THREE.MeshStandardMaterial {
  bodyMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  return bodyMat;
}
let flameMat: THREE.MeshBasicMaterial | null = null;
/** The unlit flame material (it glows in the dark room; the campfire's point light lights the room round it). */
export function toyFlameMaterial(): THREE.MeshBasicMaterial {
  flameMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  return flameMat;
}

/** The flicker of one flame at time t (s): a scale per axis about the flame's foot, each fire at its own phase. Pure. */
export function flameFlicker(t: number, phase: number): { sx: number; sy: number; sz: number } {
  const a = Math.sin(t * 9.1 + phase) * 0.5 + Math.sin(t * 13.7 + phase * 2.3) * 0.5;
  const b = Math.sin(t * 7.3 + phase * 1.7);
  return { sx: 1 + a * 0.06, sy: 1 + b * 0.12 + a * 0.04, sz: 1 - a * 0.06 };
}

/**
 * The door's hinge swing (u = 0 shut .. 1 open): the yaw (a quarter turn, the front turning east) and the offset of its middle from the
 * cell middle in block units. Shut = the middle, yaw 0; open = against the west side (openX), yaw +90 degrees. Between the two it turns
 * about the ONE point both poses share, so it swings like a hinged door. Pure.
 */
export function doorSwing(u: number, openX: number): { yaw: number; x: number; z: number } {
  const k = Math.min(1, Math.max(0, u));
  const yaw = (Math.PI / 2) * k;
  // The pivot P with R(90)(0 - P) = (openX, 0) - P: P = (openX / 2, -openX / 2) (Ry maps (x, z) to (x cos + z sin, -x sin + z cos)).
  const px = openX / 2;
  const pz = -openX / 2;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { yaw, x: px + (-px * c + -pz * s), z: pz + (px * s + -pz * c) };
}
