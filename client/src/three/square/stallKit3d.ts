// THE STALLS' OWN KIT (24 Dec, owner's stall sheets Desktop/Bladen/kraam-*.png): one calm timber, true cream cloth, one way of joining, so
// eleven very different stalls still look like one market. Shapes come from the sheets, the orange cast of the sheets does not: wood is a
// warm honey brown, cloth is off-white, iron is grey, and only a lantern or a fire glows. The camera always looks down at 30 degrees, so
// undersides are left out. Stall frame: x 0..3 along the counter, z 0 = the back edge, y up. Baked into one mesh a stall. No rules here.
import * as THREE from 'three';
import { isPaletteName, paletteColor } from '@pixel-hotel/shared';
import { painted, type Pattern } from '../nature/paint3d.ts';
import { COUNTER_H } from './stallBooths3d.ts';
import { boxFaces, poly, tube, type Tone } from './townPieces3d.ts';

export type T = THREE.Object3D;
export type V3 = [number, number, number];

const shades = new Map<string, THREE.MeshStandardMaterial>();
/** A palette name or an in-between shade (3D materials only: CLAUDE.md 12). `glow` > 0 = a light source: lantern glass and the forge fire, nothing else. */
export function shade(name: string, glow = 0): THREE.Material {
  const color = isPaletteName(name) ? paletteColor(name) : name;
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

export const WOOD = shade('#94704e');
export const WOOD_D = shade('#70503a');
export const WOOD_L = shade('#ad8862');
export const CLOTH = shade('#e6dcc6');
export const CLOTH_D = shade('#cdc0a6');
export const BURLAP = shade('#cdb993');
export const IRON = shade('#555d72');
export const STONE = shade('#9ba3b1');
export const STONE_L = shade('#c2c8d1');
export const STONE_D = shade('#7b8496');
/** The mason's piers: a paler, warmer stone than the blocks he sells. */
const PIER = [shade('#b3aaa0'), shade('#a69d95'), shade('#beb5aa')] as const;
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
  // A fan from its first corner instead of from the middle: two triangles fewer, the same flat face.
  geo.setIndex(Array.from({ length: sides - 2 }, (_, i) => [1, i + 2, i + 3]).flat());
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

/** The four corners of the common frame. */
export const POST = { x0: 0.14, x1: 2.86, z0: 0.12, z1: 1.24 } as const;
export const COUNTER_TOP = COUNTER_H;
/** The low bench at the back: the stock side stands on it. */
export const BENCH_TOP = 0.62;

export interface FrameOpts {
  /** The posts' height (front, back). */
  h?: readonly [number, number];
  /** Stone piers instead of timber posts. */
  stone?: boolean;
  /** The counter: from x0 to x1 (default the whole width). */
  counter?: readonly [number, number];
  braces?: boolean;
}

/** The frame every stall shares: four chunky posts on feet with a joint block at counter height, a planked counter in front, low planked sides,
 * the stock bench at the back, beams on top, knee braces and the seller's step. Finished on all four sides. */
export function frame(t: T, o: FrameOpts = {}): void {
  const [hf, hb] = o.h ?? [2.26, 2.26];
  const { x0, x1, z0, z1 } = POST;
  for (const x of [x0, x1])
    for (const [z, h] of [[z0, hb], [z1, hf]] as const) {
      if (o.stone) {
        // Pale cut stones on a broad foot, each a little smaller and turned a hair.
        chunk(t, 0.4, 0.42, 0.38, PIER[1], x, 0, z, 0.05, 0.02);
        const n = 3;
        const each = (h - 0.42) / n;
        for (let k = 0; k < n; k++) chunk(t, 0.33 + (k === 2 ? 0.05 : 0), each, 0.31 + (k === 2 ? 0.05 : 0), PIER[(k + (x > 1 ? 1 : 0) + (z > 1 ? 1 : 0)) % 3]!, x, 0.42 + each * k, z, 0.035).rotation.y = ((k + (x > 1 ? 1 : 0)) % 2 ? 1 : -1) * 0.05;
        continue;
      }
      chunk(t, 0.34, 0.24, 0.34, WOOD_L, x, 0, z, 0.05, 0.025);
      stick(t, 0.21, h - 0.2, 0.21, WOOD, x, 0.2, z);
      chunk(t, 0.29, 0.2, 0.29, WOOD_L, x, 0.72, z, 0.04);
    }
  // Low sides and the bench: planks, open above.
  for (const x of [x0, x1]) painted(boxFaces(t, 0.09, 0.52, z1 - z0 - 0.12, WOOD, x, 0.1, (z0 + z1) / 2, [0, 1, 2]), 'planks');
  painted(boxFaces(t, x1 - x0 - 0.12, BENCH_TOP - 0.06, 0.34, WOOD, 1.5, 0, 0.16, [4, 5]), 'planks');
  block(t, x1 - x0 - 0.12, 0.06, 0.46, WOOD_L, 1.5, BENCH_TOP - 0.06, 0.16);
  // The counter.
  const [cx0, cx1] = o.counter ?? [0.05, 2.95];
  const cx = (cx0 + cx1) / 2;
  const cw = cx1 - cx0;
  painted(boxFaces(t, cw - 0.16, COUNTER_TOP - 0.1, 0.46, WOOD, cx, 0, 1.55, [0, 1, 4, 5]), 'planks');
  block(t, cw - 0.1, 0.12, 0.54, WOOD_D, cx, 0, 1.55);
  block(t, cw, 0.1, 0.66, WOOD_L, cx, COUNTER_TOP - 0.1, 1.53);
  block(t, 1.0, 0.15, 0.64, WOOD_D, 1.5, 0, 0.8);
  // A plank floor: the roof opens round the player, and grass inside a shop looked unfinished.
  painted(boxFaces(t, x1 - x0, 0.04, z1 - z0, WOOD_D, 1.5, 0, (z0 + z1) / 2, [2]), 'planks');
  // Beams and braces.
  const wood = WOOD_D;
  for (const [z, h] of [[z0, hb], [z1, hf]] as const) {
    block(t, x1 - x0 + 0.34, 0.17, 0.17, wood, 1.5, h - 0.16, z);
    if (o.braces !== false && !o.stone) for (const s of [-1, 1]) beam(t, [1.5 + s * 1.31, h - 0.6, z], [1.5 + s * 0.92, h - 0.1, z], 0.13, WOOD);
  }
  for (const x of [x0, x1]) beam(t, [x, hb - 0.08, z0], [x, hf - 0.08, z1], 0.15, wood);
}

/** A lantern hanging from (x, y, z), y = its hook: iron cap and foot, warm white glass. */
export function lantern(t: T, x: number, y: number, z: number, s = 1, cap: Tone = IRON, rod = 0.1): void {
  stick(t, 0.03, rod, 0.03, IRON, x, y - rod, z);
  round(t, 0.03, 0.13 * s, 0.1 * s, cap, x, y - rod - 0.1 * s, z, 6);
  tube(t, 0.095 * s, 0.08 * s, 0.2 * s, GLASS, x, y - rod - 0.3 * s, z, 6);
  tube(t, 0.1 * s, 0.1 * s, 0.045 * s, cap, x, y - rod - 0.34 * s, z, 6);
}

/** Where the stall's post lantern hangs (stall frame): in front of the right post, past the roof's edge, so it shows from the camera; the
 * night pool on the cobbles lies under it (townNight3d.ts). */
export const POST_LAMP = { x: 2.96, z: 1.86, y: 1.98 } as const;
export function postLantern(t: T): void {
  beam(t, [POST.x1, POST_LAMP.y + 0.04, POST.z1], [POST_LAMP.x, POST_LAMP.y + 0.02, POST_LAMP.z + 0.04], 0.06, WOOD_D);
  lantern(t, POST_LAMP.x, POST_LAMP.y, POST_LAMP.z, 1.15);
}

/** An open crate: four boards and a dark inside; y = its foot. */
export function crate(t: T, w: number, h: number, d: number, x: number, y: number, z: number, inside: Tone = WOOD_D): void {
  stick(t, w, h, d, WOOD, x, y, z);
  for (const k of [0.04, 0.72]) stick(t, w + 0.03, h * 0.22, d + 0.03, WOOD_L, x, y + h * k, z);
  boxFaces(t, w, 0.02, d, inside, x, y + h * 0.86, z, [2]);
}

/** Where the small two-sided emblem sign hangs: from an iron arm on the left front post, square to the counter, clear of the roof's edge and
 * over the heads (stalls3d.ts puts the picture there). */
export const STALL_SIGN = { x: 0.03, w: 0.5, h: 0.56, y: 1.42, z: 1.76 } as const;
export function signArm(t: T): void {
  const y = STALL_SIGN.y + STALL_SIGN.h + 0.03;
  block(t, 0.05, 0.05, 0.86, IRON, STALL_SIGN.x, y, 1.6);
  for (const d of [-0.16, 0.16]) stick(t, 0.02, 0.05, 0.03, IRON, STALL_SIGN.x, y - 0.045, STALL_SIGN.z + d);
}
