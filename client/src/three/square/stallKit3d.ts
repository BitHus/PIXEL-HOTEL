// THE STALLS' OWN KIT (24 Dec, owner's stall sheets Desktop/Bladen/kraam-*.png): one calm timber, true cream cloth, one way of joining, so
// twelve very different places still look like one market. Shapes come from the sheets, the orange cast of the sheets does not: wood is a
// warm honey brown, cloth is off-white, iron is grey, and only a lantern or a fire glows. The camera always looks down at 30 degrees, so
// undersides are left out. Stall frame: x 0..w to the east, z 0..d to the south (its cells on the map), y up. Baked into one mesh a stall. No rules here.
import * as THREE from 'three';
import { painted, type Pattern } from '../nature/paint3d.ts';
import { boxFaces, plate, poly, tube, type Tone } from './townPieces3d.ts';

export type T = THREE.Object3D;
export type V3 = [number, number, number];

const shades = new Map<string, THREE.MeshStandardMaterial>();
/** An in-between shade (3D materials only: CLAUDE.md 12). `glow` > 0 = a light source: lantern glass and the forge fire, nothing else. */
export function shade(color: string, glow = 0): THREE.Material {
  const key = `${color}:${glow}`;
  let m = shades.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    if (glow > 0) {
      m.emissive = new THREE.Color(color);
      m.emissiveIntensity = glow;
    }
    shades.set(key, m);
  }
  return m;
}

export const WOOD = shade('#a67a4e');
export const WOOD_D = shade('#815a3d');
export const WOOD_L = shade('#be9367');
export const CLOTH = shade('#f4f0e6');
export const CLOTH_D = shade('#ddd5c6');
export const BURLAP = shade('#cdb993');
export const IRON = shade('#555d72');
export const STONE = shade('#9ba3b1');
export const STONE_L = shade('#c2c8d1');
export const STONE_D = shade('#7b8496');
export const BRASS = shade('#c79a45');
export const LEAF = shade('#69a84a');
export const LEAF_D = shade('#3f7a41');
export const CLAY = shade('#b56a4c');
export const CLAY_D = shade('#8e4c3a');
export const PAPER = shade('#c6a67e');
/** Lantern glass: a warm white, never yellow. */
export const GLASS = shade('#ffe6b8', 0.6);
export const DARK = shade('#3b2f35');

/** ROUNDED TIMBER FOR NOTHING: a box whose normals lean out to its corners takes the light like a thing with worn, round edges; no triangle more.
 * Only across a side shorter than half a cell: a long board stays flat along its length. */
function soften(m: THREE.Mesh, size: V3, k = 0.42): THREE.Mesh {
  const p = m.geometry.getAttribute('position');
  const n = m.geometry.getAttribute('normal');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(n, i);
    for (let a = 0; a < 3; a++) if (size[a]! < 0.5 && Math.abs(v.getComponent(a)) < 0.01) v.setComponent(a, Math.sign(p.getComponent(i, a)) * k);
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return m;
}
/** A box without its underside; y = its bottom. */
export const block = (t: T, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number): THREE.Mesh => soften(boxFaces(t, w, h, d, c, x, y, z, [0, 1, 2, 4, 5]), [w, h, d]);
/** An upright: its four sides only. */
export const stick = (t: T, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number): THREE.Mesh => soften(boxFaces(t, w, h, d, c, x, y, z, [0, 1, 4, 5]), [w, h, d]);
/** A chunky block with a bevelled top edge (18 triangles): the feet and joints of the posts, a cap stone; y = its bottom. `foot` = how much wider it stands. */
export function chunk(t: T, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number, bevel = 0.05, foot = 0): THREE.Mesh {
  const ring4 = (hw: number, hd: number, yy: number): V3[] => [[-hw, yy, hd], [hw, yy, hd], [hw, yy, -hd], [-hw, yy, -hd]];
  const rows = [ring4(w / 2 + foot, d / 2 + foot, 0), ring4(w / 2, d / 2, h - bevel), ring4(w / 2 - bevel, d / 2 - bevel, h)];
  const pos: number[] = [];
  const nor: number[] = [];
  const quad = (q: readonly V3[], lift: readonly number[]): void => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const v = q[i]!;
      const n = new THREE.Vector3(v[0] / w, 0, v[2] / d);
      const flat = new THREE.Vector3(...q[1]!).sub(new THREE.Vector3(...q[0]!)).cross(new THREE.Vector3(...q[3]!).sub(new THREE.Vector3(...q[0]!))).normalize();
      n.multiplyScalar(0.7).add(flat).setY(flat.y + lift[i]!).normalize();
      pos.push(...v);
      nor.push(n.x, n.y, n.z);
    }
  };
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) quad([rows[r]![k]!, rows[r]![(k + 1) % 4]!, rows[r + 1]![(k + 1) % 4]!, rows[r + 1]![k]!], r ? [0, 0, 0.4, 0.4] : [0, 0, 0.25, 0.25]);
  quad(rows[2]!, [0, 0, 0, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, typeof c === 'string' ? shade(c) : c);
  m.position.set(x, y, z);
  m.castShadow = true;
  t.add(m);
  return m;
}
/** A round thing standing up, with a lid and no underside; y = its bottom. */
export function round(t: T, rTop: number, rBottom: number, h: number, c: Tone, x: number, y: number, z: number, sides = 8): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  tube(g, rTop, rBottom, h, c, 0, 0, 0, sides);
  if (rTop > 0.012) lid(g, rTop, c, 0, h, 0, sides);
  t.add(g);
  return g;
}
/** A flat round top at height y. */
export function lid(t: T, r: number, c: Tone, x: number, y: number, z: number, sides = 8): THREE.Mesh {
  const geo = new THREE.CircleGeometry(r, sides, Math.PI / 4).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, typeof c === 'string' ? shade(c) : c);
  m.position.set(x, y, z);
  t.add(m);
  return m;
}
/** A cylinder lying along x or z (its middle at x, y, z), both ends closed in `end`. */
export function lying(t: T, r: number, len: number, c: Tone, x: number, y: number, z: number, along: 'x' | 'z', sides = 8, end: Tone = c): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (along === 'x') g.rotation.z = Math.PI / 2;
  else g.rotation.x = Math.PI / 2;
  tube(g, r, r, len, c, 0, -len / 2, 0, sides);
  lid(g, r, end, 0, len / 2, 0, sides);
  lid(g, r, end, 0, -len / 2, 0, sides).rotation.x = Math.PI;
  t.add(g);
  return g;
}
/** A soft lump (a head, a fruit): 20 faces. */
export function lump(t: T, r: number, c: Tone, x: number, y: number, z: number, sy = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), typeof c === 'string' ? shade(c) : c);
  m.position.set(x, y, z);
  m.scale.y = sy;
  t.add(m);
  return m;
}
/** An iron hoop seen from inside and outside, its middle at (x, y, z), leaning back by `lean`. */
export function hoop(t: T, r: number, c: Tone, x: number, y: number, z: number, lean: number, wide = 0.07, n = 10): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.x = -lean;
  const p = (k: number, f: number, d: number): V3 => [Math.sin((k / n) * Math.PI * 2) * r * f, Math.cos((k / n) * Math.PI * 2) * r * f, d];
  for (let k = 0; k < n; k++) {
    const m = p(k + 0.5, 1, 0);
    poly(g, c, [p(k, 1, wide / 2), p(k + 1, 1, wide / 2), p(k + 1, 1, -wide / 2), p(k, 1, -wide / 2)], m);
    poly(g, c, [p(k, 0.93, wide / 2), p(k + 1, 0.93, wide / 2), p(k + 1, 0.93, -wide / 2), p(k, 0.93, -wide / 2)], [-m[0], -m[1], 0]);
    for (const s of [1, -1]) poly(g, c, [p(k, 1, (s * wide) / 2), p(k + 1, 1, (s * wide) / 2), p(k + 1, 0.93, (s * wide) / 2), p(k, 0.93, (s * wide) / 2)], [0, 0, s]);
  }
  t.add(g);
}
/** A straight timber from a to b. */
export function beam(t: T, a: V3, b: V3, thick: number, c: Tone, wide = thick): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const m = soften(boxFaces(t, wide, va.distanceTo(vb), thick, c, 0, 0, 0, [0, 1, 4, 5]), [wide, 9, thick]);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

/**
 * A bent sheet (a cloth, a tent, a hat, a barrel): rows of points, all the same length; one colour per patch, soft normals over the whole
 * sheet, seen from the side that looks away from `core` (one point, or one per row for a thing that bends). Closed rings: repeat the first point at the end.
 */
export function skin(t: T, rows: readonly (readonly V3[])[], tone: (row: number, col: number) => Tone, core: V3 | ((row: number) => V3), pattern?: Pattern): void {
  const nc = rows[0]!.length;
  const pts = rows.flat();
  const at = (r: number, c: number): number => r * nc + c;
  const v = (i: number): THREE.Vector3 => new THREE.Vector3(...pts[i]!);
  const nor = pts.map(() => new THREE.Vector3());
  const tris: { k: Tone; i: [number, number, number] }[] = [];
  for (let r = 0; r + 1 < rows.length; r++) {
    const mid = new THREE.Vector3(...(typeof core === 'function' ? core(r) : core));
    for (let c = 0; c + 1 < nc; c++)
      for (const q of [[at(r, c), at(r, c + 1), at(r + 1, c + 1)], [at(r, c), at(r + 1, c + 1), at(r + 1, c)]] as [number, number, number][]) {
        const [a, b, d] = [v(q[0]), v(q[1]), v(q[2])];
        const n = b.clone().sub(a).cross(d.clone().sub(a));
        if (n.lengthSq() < 1e-9) continue;
        const flip = n.dot(a.clone().add(b).add(d).divideScalar(3).sub(mid)) < 0;
        if (flip) n.negate();
        for (const i of q) nor[i]!.add(n);
        tris.push({ k: tone(r, c), i: flip ? [q[0], q[2], q[1]] : q });
      }
  }
  // Points on the same spot (a ring's seam, a tip) share one normal.
  const same = new Map<string, THREE.Vector3>();
  pts.forEach((p, i) => {
    const key = p.map((x) => x.toFixed(3)).join();
    const s = same.get(key);
    if (s) s.add(nor[i]!);
    else same.set(key, nor[i]!.clone());
  });
  const soft = pts.map((p) => same.get(p.map((x) => x.toFixed(3)).join())!.clone().normalize());
  for (const k of new Set(tris.map((x) => x.k))) {
    const mine = tris.filter((x) => x.k === k).flatMap((x) => x.i);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(mine.flatMap((i) => pts[i]!), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(mine.flatMap((i) => soft[i]!.toArray()), 3));
    const m = new THREE.Mesh(g, typeof k === 'string' ? shade(k) : k);
    m.castShadow = true;
    if (pattern) painted(m, pattern);
    t.add(m);
  }
}
/** Round lobes along an edge (a cloth's scallops): one lobe per piece of the edge, `drop` long. */
export function lobes(t: T, edge: readonly V3[], drop: number, tone: (i: number) => Tone, core: V3, square = false): void {
  for (let i = 0; i + 1 < edge.length; i++) {
    const [a, b] = [edge[i]!, edge[i + 1]!];
    const q = (u: number, d: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - d, a[2] + (b[2] - a[2]) * u];
    const out: V3 = [b[2] - a[2], 0, a[0] - b[0]];
    const s = out[0] * ((a[0] + b[0]) / 2 - core[0]) + out[2] * ((a[2] + b[2]) / 2 - core[2]) < 0 ? -1 : 1;
    const o: V3 = [out[0] * s, 0, out[2] * s];
    poly(t, tone(i), [q(0, 0), q(1, 0), q(1, drop * (square ? 1 : 0.55)), q(0, drop * (square ? 1 : 0.55))], o);
    if (!square) poly(t, tone(i), [q(0, drop * 0.55), q(1, drop * 0.55), q(0.74, drop), q(0.26, drop)], o);
  }
}

/** A lantern hanging from (x, y, z), y = its hook: iron cap and foot, warm white glass. */
export function lantern(t: T, x: number, y: number, z: number, s = 1, cap: Tone = IRON, rod = 0.1): void {
  stick(t, 0.03, rod, 0.03, IRON, x, y - rod, z);
  round(t, 0.03, 0.13 * s, 0.1 * s, cap, x, y - rod - 0.1 * s, z, 6);
  tube(t, 0.095 * s, 0.08 * s, 0.2 * s, GLASS, x, y - rod - 0.3 * s, z, 6);
  tube(t, 0.1 * s, 0.1 * s, 0.045 * s, cap, x, y - rod - 0.34 * s, z, 6);
}

/** An open crate: four boards and a dark inside; y = its foot. */
export function crate(t: T, w: number, h: number, d: number, x: number, y: number, z: number, inside: Tone = WOOD_D): void {
  stick(t, w, h, d, WOOD, x, y, z);
  for (const k of [0.04, 0.72]) stick(t, w + 0.03, h * 0.22, d + 0.03, WOOD_L, x, y + h * k, z);
  boxFaces(t, w, 0.02, d, inside, x, y + h * 0.86, z, [2]);
}

/** ONE KIND OF HOUSE for the smith, the carpenter and the weaver (27 Dec): a roof of two slopes with thick edges over the box x0..x1, z0..z1 (roof edge),
 * its ridge along x or z; `gable` = what closes the two ends (null = open to the rafters). */
export interface RoofBox { x0: number; x1: number; z0: number; z1: number; eave: number; ridge: number; along: 'x' | 'z' }
/** A point of the roof's top: `u` 0..1 along the ridge, `s` -1..1 from one eave over the ridge (0) to the other, `up` above it. */
export function onRoof(r: RoofBox, u: number, s: number, up = 0): V3 {
  const y = r.ridge - Math.abs(s) * (r.ridge - r.eave) + up;
  return r.along === 'x' ? [r.x0 + (r.x1 - r.x0) * u, y, (r.z0 + r.z1) / 2 + (s * (r.z1 - r.z0)) / 2] : [(r.x0 + r.x1) / 2 + (s * (r.x1 - r.x0)) / 2, y, r.z0 + (r.z1 - r.z0) * u];
}
export function saddleRoof(t: T, r: RoofBox, tone: Tone, edge: Tone, pattern: Pattern, inset = 0.24, gable: Tone | null = null): void {
  const low: V3 = [(r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2];
  for (const s of [-1, 1]) {
    skin(t, [[onRoof(r, 0, 0), onRoof(r, 1, 0)], [onRoof(r, 0, s), onRoof(r, 1, s)]], () => tone, low, pattern);
    // The thick lower edge and the two sloping ones.
    beam(t, onRoof(r, 0, s, -0.05), onRoof(r, 1, s, -0.05), 0.12, edge);
    for (const u of [0, 1]) beam(t, onRoof(r, u, s, -0.03), onRoof(r, u, 0, -0.03), 0.13, edge);
  }
  if (!gable) return;
  const k = 1 - (2 * inset) / (r.along === 'x' ? r.z1 - r.z0 : r.x1 - r.x0);
  for (const [u, o] of [[0, -1], [1, 1]] as const) {
    const back = ((o * inset) / (r.along === 'x' ? r.x1 - r.x0 : r.z1 - r.z0)) * -1;
    const out: V3 = r.along === 'x' ? [o, 0, 0] : [0, 0, o];
    const [a, b, c] = [onRoof(r, u + back, -k, -0.03), onRoof(r, u + back, k, -0.03), onRoof(r, u + back, 0, -0.03)];
    painted(poly(t, gable, [a, b, c], out), 'plaster');
    // Down behind the wall's top rail, so no light shows between them.
    painted(poly(t, gable, [[a[0], a[1] - 0.3, a[2]], [b[0], b[1] - 0.3, b[2]], b, a], out), 'plaster');
  }
}
/** Thick clean snow over both slopes, its lower edge uneven; the roof still shows under it. */
export function roofSnow(t: T, r: RoofBox, reach = 0.8, n = 5): void {
  const uneven = [0.92, 1.06, 0.88, 1.1, 0.96, 1.04];
  const low: V3 = [(r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2];
  for (const s of [-1, 1]) {
    const us = Array.from({ length: n + 1 }, (_, i) => 0.02 + (0.96 * i) / n);
    skin(t, [us.map((u) => onRoof(r, u, 0, 0.13)), us.map((u, i) => onRoof(r, u, s * reach * uneven[(i + (s > 0 ? 2 : 0)) % 6]!, 0.09))], () => SNOW, low);
  }
}
export const SNOW = shade('#ffffff');
/** A small heap of snow against something. */
export function heap(t: T, x: number, y: number, z: number, r: number, h = 0.12): void {
  tube(t, r * 0.45, r, h, SNOW, x, y, z, 6);
  lid(t, r * 0.45, SNOW, x, y + h, z, 6);
}

/** A timbered plaster wall on a stone foot, flat on the plane its face looks from: `at` = its left foot corner seen from outside. */
export function timberWall(t: T, x: number, z: number, len: number, h: number, yaw: number, posts = 3): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  t.add(g);
  painted(boxFaces(g, len, 0.36, 0.1, STONE, len / 2, 0, 0, [2, 4]), 'stone');
  painted(boxFaces(g, len, h - 0.36, 0.02, CLOTH, len / 2, 0.36, 0, [4]), 'plaster');
  for (const y of [0.36, h - 0.14]) boxFaces(g, len, 0.13, 0.07, WOOD_D, len / 2, y, 0.02, [2, 3, 4]);
  for (let i = 0; i < posts; i++) boxFaces(g, 0.15, h - 0.4, 0.09, WOOD_D, 0.08 + ((len - 0.16) * i) / (posts - 1), 0.38, 0.03, [0, 1, 4]);
}
/** A small lit window in a wall's face at (x, y, z), looking along `yaw`. */
export function litWindow(t: T, x: number, y: number, z: number, yaw: number, w = 0.46, h = 0.5): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  t.add(g);
  boxFaces(g, w + 0.16, h + 0.16, 0.08, WOOD_D, 0, -0.08, 0, [0, 1, 2, 4]);
  plate(g, w, h, GLASS, 0, 0, 0.045);
  plate(g, 0.05, h, WOOD_D, 0, 0, 0.05);
  plate(g, w, 0.05, WOOD_D, 0, h / 2 - 0.025, 0.05);
  boxFaces(g, w + 0.24, 0.07, 0.16, WOOD_L, 0, -0.13, 0.04, [0, 1, 2, 4]);
}
