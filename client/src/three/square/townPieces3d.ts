// HOUSE LOOK v2 (owner 4 Dec): the cheap building pieces of the town's houses (townHouses3d.ts, townRoofs3d.ts, townLandmarks3d.ts).
// Every piece is a plain mesh with a palette material (or a mix of two palette colours); the town bakes them into one vertex-coloured
// mesh per block (squareBake.ts), so only the TRIANGLE count matters: plates and quads are 2, a triangle 1, a shell 10, an open box 8.
// No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex, mat } from '../kit.ts';

export type Tone = PaletteName | THREE.Material;
export const material = (c: Tone): THREE.Material => (typeof c === 'string' ? mat(c) : c);

/** Which way a plate faces: 'z' = the front (+z, south), 'x+' / 'x-' = a side, 'y' = up. */
export type PlateFace = 'z' | 'x+' | 'x-' | 'y';

/** A flat quad (2 triangles). 'z': w along x, h up, (x, y, z) = bottom middle. 'x+' / 'x-': w along z. 'y': w along x, h along z, y = its height. */
export function plate(p: THREE.Object3D, w: number, h: number, color: Tone, x: number, y: number, z: number, face: PlateFace = 'z'): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h);
  if (face === 'x+') g.rotateY(Math.PI / 2);
  else if (face === 'x-') g.rotateY(-Math.PI / 2);
  else if (face === 'y') g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, material(color));
  m.position.set(x, face === 'y' ? y : y + h / 2, z);
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A box with only some of its faces (BoxGeometry order: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z), 2 triangles a face. y = its BOTTOM. */
export function boxFaces(p: THREE.Object3D, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number, keep: readonly number[]): THREE.Mesh {
  const full = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'] as const) {
    const a = full.getAttribute(name);
    const out = new Float32Array(keep.length * 18);
    keep.forEach((f, k) => out.set((a.array as Float32Array).subarray(f * 18, f * 18 + 18), k * 18));
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  full.dispose();
  const m = new THREE.Mesh(g, material(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A box without its back (-z) and its underside (8 triangles): for pieces that sit against a south-facing wall. y = its BOTTOM. */
export const openBox = (p: THREE.Object3D, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number): THREE.Mesh =>
  boxFaces(p, w, h, d, color, x, y, z, [0, 1, 2, 4]);

/** A box without its underside (10 triangles): a body, a stack, a tower that stands on something. y = its BOTTOM. */
export const shell = (p: THREE.Object3D, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number): THREE.Mesh =>
  boxFaces(p, w, h, d, color, x, y, z, [0, 1, 2, 4, 5]);

export type V3 = readonly [number, number, number];

/** A flat polygon of 3 or 4 points (1 or 2 triangles), turned so its face looks toward `out` (any vector on the seen side). */
export function poly(p: THREE.Object3D, color: Tone, pts: readonly V3[], out: V3): THREE.Mesh {
  const [a, b, c] = pts as [V3, V3, V3];
  const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const v = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const n = u.cross(v).normalize();
  const flip = n.x * out[0] + n.y * out[1] + n.z * out[2] < 0;
  if (flip) n.negate();
  const order = pts.length === 4 ? (flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) : flip ? [0, 2, 1] : [0, 1, 2];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => [...pts[i]!]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(order.flatMap(() => [n.x, n.y, n.z]), 3));
  const m = new THREE.Mesh(g, material(color));
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A cone (a spire, a finial, a pyramid roof): `sides` triangles round it and its base (2 * sides in all). y = its BOTTOM. */
export function cone(p: THREE.Object3D, r: number, h: number, color: Tone, x: number, y: number, z: number, sides = 4): THREE.Mesh {
  const g = new THREE.ConeGeometry(r, h, sides, 1, false, Math.PI / 4);
  const m = new THREE.Mesh(g, material(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  p.add(m);
  return m;
}

/** An open tube (no ends: 2 * sides triangles): a chimney pot, a bell. y = its BOTTOM. */
export function tube(p: THREE.Object3D, rTop: number, rBottom: number, h: number, color: Tone, x: number, y: number, z: number, sides = 4): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, sides, 1, true, Math.PI / 4), material(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  p.add(m);
  return m;
}

/** A flat disc on the plane z (a clock face, a crest): `sides` triangles. (x, y) = its middle. */
export function disc(p: THREE.Object3D, r: number, color: Tone, x: number, y: number, z: number, sides = 6): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, sides), material(color));
  m.position.set(x, y, z);
  p.add(m);
  return m;
}

/** A LEAF folded along its midrib (2 triangles, a light and a shaded half): from `base` to `tip`, `w` wide, its middle lifted by `up`. */
export function leaf(p: THREE.Object3D, light: Tone, shade: Tone, base: V3, tip: V3, w: V3, out: V3, up = 0.05): void {
  const mid = (s: number): V3 => [0, 1, 2].map((i) => base[i]! + (tip[i]! - base[i]!) * 0.42 + w[i]! * s - out[i]! * up) as unknown as V3;
  poly(p, light, [base, tip, mid(0.5)], out);
  poly(p, shade, [base, tip, mid(-0.5)], out);
}

/** A cloth SCALLOP hanging from the edge (x0, y0) to (x1, y1) in the plane z: straight sides `side` long, the middle `drop` long. One side only
 * (3 triangles); `s` = 1 faces +z, -1 faces -z. */
export function scallop(p: THREE.Object3D, color: Tone, x0: number, y0: number, x1: number, y1: number, z: number, side: number, drop: number, s: 1 | -1): void {
  const q = (u: number, d: number): V3 => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - d, z];
  poly(p, color, [q(0, 0), q(1, 0), q(1, side), q(0, side)], [0, 0, s]);
  poly(p, color, [q(0, side), q(1, side), q(0.5, drop)], [0, 0, s]);
}

/** One wall lantern: an iron arm, a little cage with warm glass and a pointed cap (lit by the bake's glow mesh at dusk; `glass` false = the cage
 * alone, someone else puts the light in). */
export function wallLantern(p: THREE.Object3D, x: number, y: number, z: number, glass = true): void {
  openBox(p, 0.05, 0.05, 0.26, 'night', x, y + 0.36, z + 0.13);
  openBox(p, 0.18, 0.05, 0.18, 'night', x, y - 0.02, z + 0.24);
  if (glass) openBox(p, 0.14, 0.24, 0.14, mat('gold', 1.6), x, y + 0.03, z + 0.24);
  cone(p, 0.15, 0.16, 'night', x, y + 0.27, z + 0.24, 4);
}

const mixes = new Map<string, THREE.MeshStandardMaterial>();
/** A colour `t` of the way from palette colour a to palette colour b (the bake only reads the colour). */
export function tint(a: PaletteName, b: PaletteName | null, t: number): THREE.Material {
  if (!b || t <= 0) return mat(a);
  const key = `${a}>${b}:${t}`;
  let m = mixes.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t), roughness: 0.9 });
    mixes.set(key, m);
  }
  return m;
}
/** Dry straw: a pale beige-brown (27 Dec, owner: the hay was bright yellow). */
export const STRAW = new THREE.MeshStandardMaterial({ color: '#dccb9f', roughness: 0.95 });
