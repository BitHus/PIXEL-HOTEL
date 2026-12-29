// The cave's grown shapes (28 Dec audit: stalagmites were plain cones, crystals flat blue spikes, mushrooms green half balls). Three small builders
// with the shade in the vertex colours: PRISM (a six-sided crystal with a skew point, dark
// at its foot and pale at its tip, every face its own tone) and TOADSTOOL (a bent stalk with a skirt, gills under the cap, a curled rim, spots).
// In code and not from Blender: they are instanced, take the band's colour, and are a few rings of points each. Draws only.
import * as THREE from 'three';
import { DRIPSTONES } from './dripstoneShapes.ts';
import { cellHash } from './mineLayout.ts';

type V3 = readonly [number, number, number];
export type Shade = THREE.Color;
/** A colour from a hex, with its light times `k`. */
export const tone = (hex: string, k = 1): Shade => new THREE.Color(hex).multiplyScalar(k);
const blend = (a: Shade, b: Shade, t: number): Shade => a.clone().lerp(b, t);

/** Collects coloured triangles. */
class Tris {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  tri(a: V3, b: V3, c: V3, ca: Shade, cb: Shade, cc: Shade): void {
    this.pos.push(...a, ...b, ...c);
    for (const k of [ca, cb, cc]) this.col.push(k.r, k.g, k.b);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** Rings of points one above the other, skinned; `close` = the middle point that shuts the last ring. */
function skin(t: Tris, rings: readonly V3[][], colour: (ring: number, i: number) => Shade, close?: { at: V3; colour: Shade }): void {
  const n = rings[0]!.length;
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b, c, d] = [rings[k]![i]!, rings[k]![j]!, rings[k + 1]![i]!, rings[k + 1]![j]!];
    t.tri(a, d, c, colour(k, i), colour(k + 1, i), colour(k + 1, i));
    t.tri(a, b, d, colour(k, i), colour(k, i), colour(k + 1, i));
  }
  const last = rings[rings.length - 1]!;
  if (close) for (let i = 0; i < n; i++) t.tri(last[i]!, last[(i + 1) % n]!, close.at, colour(rings.length - 1, i), colour(rings.length - 1, i), close.colour);
}
const ring = (x: number, y: number, z: number, r: number, sides: number, turn = 0, wob?: (i: number) => number): V3[] =>
  Array.from({ length: sides }, (_, i) => { const a = -((i / sides) * Math.PI * 2 + turn); const q = r * (wob ? wob(i) : 1); return [x + Math.cos(a) * q, y, z + Math.sin(a) * q] as const; });

const grown = new Map<string, THREE.BufferGeometry>();
/** THE DRIPSTONES (29 Dec, owner: the first ones read as stacked cones): fused columns on a skirt of flowstone, grown and painted in Blender
 * (art-src/blender/build_dripstones.py). Smooth normals: draw them with a wet material, not a flat-shaded one. `cluster` and `mossy` stand on the
 * cave floor, `spire` on the rock. Not indexed, cached: clone before you change it. */
export function dripstone(shape: keyof typeof DRIPSTONES): THREE.BufferGeometry {
  let g = grown.get(shape);
  if (g) return g;
  const [points, colours, triangles] = DRIPSTONES[shape].map((t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)));
  const pos = Float32Array.from(new Int16Array(points!.buffer), (v) => v / 1000);
  const c = new THREE.Color();
  const col = new Float32Array(pos.length);
  // The painted lime is pale: cool it and let it run from a dark foot to a wet light tip.
  let tall = 0;
  for (let i = 1; i < pos.length; i += 3) tall = Math.max(tall, pos[i]!);
  for (let i = 0; i < col.length; i += 3) {
    const k = 0.42 + 0.44 * Math.max(0, pos[i + 1]! / tall);
    c.setRGB(colours![i]! / 255, colours![i + 1]! / 255, colours![i + 2]! / 255, THREE.SRGBColorSpace);
    c.setRGB(c.r * k * 0.9, c.g * k * 0.98, c.b * k * 1.1).toArray(col, i);
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  whole.setAttribute('color', new THREE.BufferAttribute(col, 3));
  whole.setIndex(new THREE.BufferAttribute(new Uint16Array(triangles!.buffer), 1));
  whole.computeVertexNormals();
  g = whole.toNonIndexed();
  whole.dispose();
  g.userData.grown = true;
  grown.set(shape, g);
  return g;
}

/** Loose stones round a foot: low four-sided lumps, [x, z, radius]. 12 triangles each. */
export function rubble(list: readonly V3[], colour: Shade, seed = 1): THREE.BufferGeometry {
  const t = new Tris();
  list.forEach(([x, z, r], n) => {
    const w = (i: number): number => 0.8 + cellHash(seed * 9 + n * 4 + i, 96) * 0.4;
    skin(t, [ring(x, -0.02, z, r, 4, n, w), ring(x, r * 0.62, z, r * 0.78, 4, n + 0.2, w)], (k, i) => colour.clone().multiplyScalar(k ? 1 + (i % 2) * 0.12 : 0.55), { at: [x, r * 0.78, z], colour: colour.clone().multiplyScalar(1.2) });
  });
  return t.geo();
}

/** A crystal: six faces, thicker at the shoulder than at the foot, the shoulder cut at a slant, a point off the middle. 18 triangles. */
export function prism(o: { x: number; y?: number; z: number; h: number; r: number; lean: number; way: number; deep: string; mid: string; tip: string; seed: number }): THREE.BufferGeometry {
  const t = new Tris();
  const [deep, mid, tip] = [o.deep, o.mid, o.tip].map((c) => new THREE.Color(c)) as [Shade, Shade, Shade];
  const face = [1.12, 0.74, 0.96, 0.62, 0.88, 1.28];
  const wob = (i: number): number => 1 + (cellHash(o.seed * 7 + i, 97) - 0.5) * 0.3;
  const low = ring(0, 0, 0, o.r * 0.74, 6, o.seed, wob);
  const high = ring(0, o.h * 0.68, 0, o.r, 6, o.seed, wob).map(([x, y, z], i): V3 => [x, y + Math.sin(i * 1.05 + o.seed) * o.r * 0.42, z]);
  const top: V3 = [Math.cos(o.seed * 2) * o.r * 0.24, o.h, Math.sin(o.seed * 2) * o.r * 0.24];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    const k = face[(i + o.seed) % 6]!;
    const [a, b, c] = [deep.clone().multiplyScalar(k), mid.clone().multiplyScalar(k), blend(mid, tip, k > 0.9 ? 1 : 0.5)];
    t.tri(low[i]!, high[j]!, high[i]!, a, b, b);
    t.tri(low[i]!, low[j]!, high[j]!, a, a, b);
    // The facets of the point are a step lighter than the face under them.
    t.tri(high[i]!, high[j]!, top, blend(b, c, 0.45), blend(b, c, 0.45), c);
  }
  return t.geo().rotateZ(-o.lean).rotateY(-o.way).translate(o.x, o.y ?? 0, o.z);
}

export interface CapTones { rim: string; mid: string; top: string; gill: string; gillDark: string; stalk: string; spot: string }
export interface CapSize { x: number; z: number; h: number; r: number; lean?: number; way?: number; sides?: number; dome?: number; spots?: number; skirt?: boolean; seed?: number }
/** A mushroom in two parts: [stalk with its skirt and the gills, the cap with its spots]. */
export function toadstool(o: CapSize, c: CapTones): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const [stalk, cap] = [new Tris(), new Tris()];
  const n = o.sides ?? 9;
  const dome = (o.dome ?? 0.72) * o.r;
  const seed = o.seed ?? 1;
  const lean = o.lean ?? 0;
  const at = (f: number): readonly [number, number] => [f * f * lean * o.h, f * o.h]; // the stalk bends as it rises
  const [hx, hy] = at(1);
  const pale = tone(c.stalk);
  const foot = [0.4, 0.34, 0.23, 0.2, 0.24];
  const rings = foot.map((w, k) => { const [x, y] = at(k / 4); return ring(x, k ? y : -0.02, 0, o.r * w, 6, 0.3); });
  const lit = [0.52, 0.8, 1, 0.9, 0.6];
  skin(stalk, rings, (k, i) => pale.clone().multiplyScalar(lit[k]! * (i % 2 ? 0.9 : 1.05)));
  if (o.skirt) {
    const [x, y] = at(0.7);
    skin(stalk, [ring(x, y, 0, o.r * 0.2, 6, 0.3), ring(x, y - o.r * 0.16, 0, o.r * 0.42, 6, 0.3)].reverse(), (k) => pale.clone().multiplyScalar(k ? 1.1 : 0.72));
  }
  // Under the cap: gills, light and dark in turn, up to the stalk.
  const wavy = (i: number): number => 1 + (cellHash(seed * 11 + i, 98) - 0.5) * 0.12;
  const rim = ring(hx, hy, 0, o.r, n, 0, wavy);
  const neck = ring(hx, hy + o.r * 0.12, 0, o.r * 0.2, n);
  const [g1, g2] = [tone(c.gill), tone(c.gillDark)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const m: V3 = [(rim[i]![0] + rim[j]![0]) / 2, hy - o.r * 0.015, (rim[i]![2] + rim[j]![2]) / 2];
    stalk.tri(rim[i]!, neck[i]!, m, g1, g2, g1);
    stalk.tri(m, neck[i]!, neck[j]!, g2, g2, g2);
    stalk.tri(m, neck[j]!, rim[j]!, g2, g2, g2);
  }
  // The cap: a rim that curls in, a round shoulder, a crown with a small dent of light.
  const prof: readonly (readonly [number, number])[] = [[1, 0], [1.05, 0.2], [0.88, 0.58], [0.5, 0.9]];
  const [rimC, midC, topC] = [tone(c.rim), tone(c.mid), tone(c.top)];
  const shade = [rimC.clone().multiplyScalar(0.72), rimC, midC, blend(midC, topC, 0.75)];
  const skinRings = prof.map(([w, y]) => ring(hx + lean * y * dome * 0.3, hy + y * dome, 0, o.r * w, n, 0, wavy));
  skin(cap, skinRings, (k, i) => shade[k]!.clone().multiplyScalar(1 + (cellHash(seed * 5 + i, 99) - 0.5) * 0.2), { at: [hx + lean * dome * 0.3, hy + dome, 0], colour: topC });
  // Spots: flat warts that lie on the shoulder.
  const dot = tone(c.spot);
  for (let i = 0; i < (o.spots ?? 0); i++) {
    const a = (i * 2.4 + seed) % (Math.PI * 2);
    const f = i === 0 ? 0.16 : i % 2 ? 0.62 : 0.86;
    const y = i === 0 ? 0.99 : f < 0.7 ? 0.84 : 0.61;
    const r = o.r * (i % 2 ? 0.17 : 0.125);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * f, 1.1 - f * 0.55, Math.sin(a) * f).normalize()));
    m.setPosition(hx + lean * y * dome * 0.3 + Math.cos(a) * o.r * f, hy + y * dome, Math.sin(a) * o.r * f);
    const put = (q: V3): V3 => { const v = new THREE.Vector3(...q).applyMatrix4(m); return [v.x, v.y, v.z]; };
    const [lo, hi] = [ring(0, -0.02 * o.r, 0, r, 5, i).map(put), ring(0, 0.055 * o.r, 0, r * 0.72, 5, i).map(put)];
    skin(cap, [lo, hi], (k) => dot.clone().multiplyScalar(k ? 1 : 0.7), { at: put([0, 0.07 * o.r, 0]), colour: dot });
  }
  const move = (t: Tris): THREE.BufferGeometry => t.geo().rotateY(-(o.way ?? 0)).translate(o.x, 0, o.z);
  return [move(stalk), move(cap)];
}
