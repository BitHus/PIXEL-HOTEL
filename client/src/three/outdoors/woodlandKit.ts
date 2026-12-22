// R22-PLACE WOODLAND KIT (22 Dec): cheap forest shapes for a RIM or a whole wood seen as a mass: round and tall leaf trees, spruces,
// birches, bushes, berry bushes and tall grass, each 30 to 190 triangles (the choppable trees of models/trees.ts cost 400 to 600). Vertex
// colours only (Endesga mixes), smooth pillow normals, three variants a kind, closed on every side. Two ways to use it:
//   addWood(mesh, kind, ...)  pushes one into a merged mesh (your land's islets, realm/openSea3d.ts);
//   woodGeometry(kind, v)     one geometry for an InstancedMesh (a big wood: one draw call per kind).
// Original shapes. Look only: nothing here blocks a walk or can be chopped.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

export type WoodKind = 'round' | 'tall' | 'spruce' | 'birch' | 'bush' | 'berry' | 'grass';
export const WOOD_KINDS: readonly WoodKind[] = ['round', 'tall', 'spruce', 'birch', 'bush', 'berry', 'grass'];
export const WOOD_VARIANTS = 3;
export const WOOD_TRIS_MAX = 200;

/** Non-indexed triangles: positions, normals, linear colours. */
export interface TriMesh {
  pos: number[];
  nrm: number[];
  col: number[];
}
type C3 = readonly [number, number, number];

/** A stable 0..1 hash of whole numbers. */
export function woodHash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const mixC = (a: PaletteName, b: PaletteName, t: number): C3 => {
  const c = new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t);
  return [c.r, c.g, c.b];
};
/** Under, side, top. */
type Leaf = readonly [C3, C3, C3];
const LEAVES: Readonly<Record<'oak' | 'elm' | 'spruce' | 'birch' | 'bush', Leaf>> = {
  oak: [mixC('pine', 'forest', 0.4), mixC('forest', 'green', 0.35), mixC('green', 'lime', 0.12)],
  elm: [mixC('pine', 'navy', 0.12), mixC('forest', 'green', 0.12), mixC('forest', 'green', 0.72)],
  spruce: [mixC('pine', 'night', 0.3), mixC('pine', 'forest', 0.45), mixC('forest', 'green', 0.4)],
  birch: [mixC('forest', 'green', 0.5), mixC('green', 'lime', 0.3), mixC('lime', 'butter', 0.12)],
  bush: [mixC('pine', 'forest', 0.3), mixC('forest', 'green', 0.2), mixC('green', 'forest', 0.25)],
};
const BARK = mixC('walnut', 'oak', 0.4);
const BIRCH_BARK = mixC('cream', 'silver', 0.45);
const BERRY = mixC('red', 'crimson', 0.2);

function tri(m: TriMesh, p: readonly THREE.Vector3[], n: readonly THREE.Vector3[], c: readonly C3[]): void {
  for (let i = 0; i < 3; i++) {
    m.pos.push(p[i]!.x, p[i]!.y, p[i]!.z);
    m.nrm.push(n[i]!.x, n[i]!.y, n[i]!.z);
    m.col.push(...c[i]!);
  }
}

const SPHERE = new THREE.IcosahedronGeometry(1, 1).getAttribute('position');

/** A leaf pillow (80 triangles): a dented ball, dark under, light on top. */
function pillow(m: TriMesh, x: number, y: number, z: number, rx: number, ry: number, rz: number, leaf: Leaf, seed: number): void {
  for (let i = 0; i < SPHERE.count; i += 3) {
    const p: THREE.Vector3[] = [];
    const n: THREE.Vector3[] = [];
    const c: C3[] = [];
    for (let k = i; k < i + 3; k++) {
      const v = new THREE.Vector3(SPHERE.getX(k), SPHERE.getY(k), SPHERE.getZ(k));
      // the same corner gets the same dent in every triangle: the ball stays closed
      const dent = 0.9 + 0.2 * woodHash(Math.round(v.x * 40), Math.round(v.y * 40) * 97 + Math.round(v.z * 40), seed);
      p.push(new THREE.Vector3(x + v.x * rx * dent, y + v.y * ry * dent, z + v.z * rz * dent));
      n.push(new THREE.Vector3(v.x / rx, v.y / ry, v.z / rz).normalize());
      c.push(v.y > 0.5 ? leaf[2] : v.y < -0.35 ? leaf[0] : leaf[1]);
    }
    tri(m, p, n, c);
  }
}

/** A round stick or skirt from (r0 at y0) to (r1 at y1), `sides` corners; `cap` closes the bottom. */
function cone(m: TriMesh, y0: number, r0: number, y1: number, r1: number, sides: number, lo: C3, hi: C3, turn = 0, cap: C3 | null = null): void {
  const slope = (r0 - r1) / Math.max(0.01, y1 - y0);
  const at = (i: number, r: number, y: number): THREE.Vector3 => new THREE.Vector3(Math.cos(turn + (i / sides) * Math.PI * 2) * r, y, Math.sin(turn + (i / sides) * Math.PI * 2) * r);
  const nr = (i: number): THREE.Vector3 => at(i, 1, slope).normalize();
  const down = new THREE.Vector3(0, -1, 0);
  for (let i = 0; i < sides; i++) {
    const a = at(i, r0, y0);
    const b = at(i + 1, r0, y0);
    const c = at(i + 1, r1, y1);
    const d = at(i, r1, y1);
    tri(m, [a, c, b], [nr(i), nr(i + 1), nr(i + 1)], [lo, hi, lo]);
    if (r1 > 0.02) tri(m, [a, d, c], [nr(i), nr(i), nr(i + 1)], [lo, hi, hi]);
    if (cap) tri(m, [a, b, new THREE.Vector3(0, y0 + r0 * 0.25, 0)], [down, down, down], [cap, cap, cap]);
  }
}

function build(kind: WoodKind, v: number): TriMesh {
  const m: TriMesh = { pos: [], nrm: [], col: [] };
  const h = (k: number): number => woodHash(v + 1, k, WOOD_KINDS.indexOf(kind));
  switch (kind) {
    case 'round': {
      cone(m, -0.05, 0.2, 1.35, 0.13, 6, BARK, BARK);
      pillow(m, 0, 1.85, 0, 1.05 + 0.12 * h(1), 0.85, 1.0, LEAVES.oak, v);
      pillow(m, 0.3 * (h(2) - 0.5), 2.45, 0.3 * (h(3) - 0.5), 0.72, 0.6, 0.7, LEAVES.oak, v + 9);
      break;
    }
    case 'tall': {
      cone(m, -0.05, 0.22, 1.5, 0.14, 6, BARK, BARK);
      pillow(m, 0, 2.3, 0, 0.92, 1.2 + 0.2 * h(1), 0.9, LEAVES.elm, v);
      pillow(m, 0.55, 1.65, 0.25 * (h(2) - 0.5), 0.5, 0.42, 0.5, LEAVES.elm, v + 9);
      break;
    }
    case 'spruce': {
      cone(m, -0.05, 0.16, 0.6, 0.13, 5, BARK, BARK);
      const s = 0.95 + 0.2 * h(1);
      for (const [y, r, t] of [[0.45, 0.98, 1.15], [1.05, 0.78, 1.05], [1.65, 0.56, 1.05]] as const)
        cone(m, y * s, r, (y + t) * s, 0, 9, LEAVES.spruce[1], LEAVES.spruce[2], y * 2 + v, LEAVES.spruce[0]);
      break;
    }
    case 'birch': {
      cone(m, -0.05, 0.12, 1.7, 0.08, 6, BIRCH_BARK, BIRCH_BARK);
      pillow(m, 0.08, 1.95, 0, 0.62, 0.62, 0.6, LEAVES.birch, v);
      pillow(m, -0.18 + 0.3 * h(1), 2.55, 0.05, 0.44, 0.46, 0.44, LEAVES.birch, v + 9);
      break;
    }
    case 'bush':
    case 'berry': {
      pillow(m, 0, 0.3, 0, 0.55, 0.45, 0.5, LEAVES.bush, v);
      pillow(m, 0.42, 0.2, 0.12 + 0.2 * h(1), 0.34, 0.3, 0.34, LEAVES.bush, v + 9);
      if (kind === 'berry')
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + h(2);
          const y = 0.35 + 0.28 * woodHash(v, k, 5);
          const r = 0.53 * Math.sqrt(Math.max(0, 1 - ((y - 0.3) / 0.45) ** 2)) + 0.03;
          const c = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.93);
          const q = [new THREE.Vector3(0, 0.08, 0), new THREE.Vector3(0.07, -0.04, 0.04), new THREE.Vector3(-0.07, -0.04, 0.04), new THREE.Vector3(0, -0.04, -0.08)];
          for (const [i, j, l] of [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]] as const) tri(m, [q[i]!, q[j]!, q[l]!].map((e) => e.clone().add(c)), [q[i]!, q[j]!, q[l]!].map((e) => e.clone().normalize()), [BERRY, BERRY, BERRY]);
        }
      break;
    }
    case 'grass': {
      const up = new THREE.Vector3(0, 1, 0);
      const lo = LEAVES.bush[0];
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + h(1);
        const r = 0.1 + 0.2 * woodHash(v, k, 6);
        const t = 0.45 + 0.3 * woodHash(v, k, 7);
        const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.07);
        const foot = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
        const tip = new THREE.Vector3(Math.cos(a) * (r + 0.2), t, Math.sin(a) * (r + 0.2));
        const p = [foot.clone().add(side), foot.clone().sub(side), tip];
        const hi = k % 2 ? LEAVES.oak[1] : LEAVES.oak[2];
        tri(m, p, [up, up, up], [lo, lo, hi]);
        tri(m, [p[1]!, p[0]!, p[2]!], [up, up, up], [lo, lo, hi]); // seen from both sides
      }
      break;
    }
  }
  return m;
}

const cache = new Map<string, TriMesh>();
/** The triangles of a kind and variant (cached: do not change them). */
export function woodMesh(kind: WoodKind, variant = 0): TriMesh {
  const v = ((variant % WOOD_VARIANTS) + WOOD_VARIANTS) % WOOD_VARIANTS;
  const k = `${kind}:${v}`;
  let m = cache.get(k);
  if (!m) cache.set(k, (m = build(kind, v)));
  return m;
}

/** Adds one to a merged mesh at (x, y, z) (y = the ground). */
export function addWood(out: TriMesh, kind: WoodKind, variant: number, x: number, y: number, z: number, yaw = 0, scale = 1, tone = 1): void {
  const m = woodMesh(kind, variant);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let i = 0; i < m.pos.length; i += 3) {
    const px = m.pos[i]!;
    const pz = m.pos[i + 2]!;
    out.pos.push(x + (px * c + pz * s) * scale, y + m.pos[i + 1]! * scale, z + (pz * c - px * s) * scale);
    const nx = m.nrm[i]!;
    const nz = m.nrm[i + 2]!;
    out.nrm.push(nx * c + nz * s, m.nrm[i + 1]!, nz * c - nx * s);
    out.col.push(m.col[i]! * tone, m.col[i + 1]! * tone, m.col[i + 2]! * tone);
  }
}

export function triGeometry(m: TriMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** One geometry for an InstancedMesh (the caller disposes it). Material: MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }). */
export const woodGeometry = (kind: WoodKind, variant = 0): THREE.BufferGeometry => triGeometry(woodMesh(kind, variant));
