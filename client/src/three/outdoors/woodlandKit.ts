// R22-PLACE WOODLAND KIT (22 Dec): cheap forest shapes for a RIM or a whole wood seen as a mass: round and tall leaf trees, spruces,
// birches, bushes, berry and flower bushes, ferns and tall grass, each 40 to 200 triangles, built from the leaf kit nature/foliage.ts (24 Dec
// sheets). Vertex colours only (Endesga mixes), three variants a kind, closed on every side. Two ways to use it:
//   addWood(mesh, kind, ...)  pushes one into a merged mesh (your land's islets, realm/openSea3d.ts);
//   woodGeometry(kind, v)     one geometry for an InstancedMesh (a big wood: one draw call per kind).
// Original shapes. Look only: nothing here blocks a walk or can be chopped.
import * as THREE from 'three';
import { BARK, birchMarks, blade, bloom, frond, fruit, LEAF, leafDome, mixTone, pineSkirt, trunk } from '../nature/foliage.ts';

export type WoodKind = 'round' | 'tall' | 'spruce' | 'birch' | 'bush' | 'berry' | 'bloom' | 'fern' | 'grass';
export const WOOD_KINDS: readonly WoodKind[] = ['round', 'tall', 'spruce', 'birch', 'bush', 'berry', 'bloom', 'fern', 'grass'];
export const WOOD_VARIANTS = 3;
export const WOOD_TRIS_MAX = 200;

/** Non-indexed triangles: positions, normals, linear colours. */
export interface TriMesh {
  pos: number[];
  nrm: number[];
  col: number[];
}

/** A stable 0..1 hash of whole numbers. */
export function woodHash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const h2 = (v: number, k: number, kind: WoodKind): number => woodHash(v + 1, k, WOOD_KINDS.indexOf(kind));
const BERRY = [mixTone('navy', 'plum', 0.35), mixTone('navy', 'sky', 0.4), mixTone('navy', 'night', 0.4)] as const;
const PINK = [mixTone('rose', 'white', 0.5), mixTone('rose', 'orchid', 0.35), mixTone('gold', 'butter', 0.4)] as const;

/** The leaves of a low bush: one wide crown and one or two smaller domes against it. The berry and flower bush share them, so a picked bush keeps every leaf. */
function bushLeaves(m: TriMesh, v: number): void {
  const h = (k: number): number => h2(v, k, 'bush');
  leafDome(m, 0, 0.3, 0, { rx: 0.5, ry: 0.38, rz: 0.47, n: 7, rows: 2, yaw: h(1) * 6, seed: v + 3 }, LEAF.bush);
  leafDome(m, 0.36, 0.115, 0.16 + 0.12 * h(2), { rx: 0.31, ry: 0.27, n: 6, yaw: h(3) * 6, seed: v + 5, droop: 0.35 }, LEAF.bush);
  if (v % 3 !== 1) leafDome(m, -0.32, 0.105, 0.22 - 0.4 * h(4), { rx: 0.29, ry: 0.24, n: 5, yaw: h(5) * 6, seed: v + 8, droop: 0.35 }, LEAF.bush);
}

function build(kind: WoodKind, v: number): TriMesh {
  const m: TriMesh = { pos: [], nrm: [], col: [] };
  const h = (k: number): number => h2(v, k, kind);
  switch (kind) {
    case 'round': {
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.24], [0.02, 0.36, 0, 0.15], [0, 1.5, 0, 0.13]], n: 6, roots: 0.8, seed: v }, BARK.oak);
      leafDome(m, 0, 1.82, 0, { rx: 0.92 + 0.1 * h(1), ry: 0.76, n: 7, rows: 2, yaw: h(2) * 6, seed: v }, LEAF.oak);
      leafDome(m, 0.55, 1.5, 0.35 - 0.3 * h(3), { rx: 0.5, ry: 0.42, n: 5, yaw: h(4) * 6, seed: v + 4 }, LEAF.oak);
      leafDome(m, 0.2 * (h(5) - 0.5), 2.3, 0.2 * (h(6) - 0.5), { rx: 0.62, ry: 0.52, n: 6, yaw: h(7) * 6, seed: v + 7 }, LEAF.oak);
      break;
    }
    case 'tall': {
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.24], [-0.02, 0.4, 0, 0.16], [0.03, 1.6, 0, 0.13]], n: 6, roots: 0.7, seed: v }, BARK.oak);
      leafDome(m, 0, 1.85, 0, { rx: 0.84, ry: 0.72, n: 6, rows: 2, yaw: h(2) * 6, seed: v }, LEAF.elm);
      leafDome(m, 0.05, 2.45, 0.05, { rx: 0.7, ry: 0.62, n: 6, yaw: h(3) * 6, seed: v + 5 }, LEAF.elm);
      leafDome(m, -0.04, 2.8 + 0.1 * h(1), 0, { rx: 0.46, ry: 0.5, n: 5, yaw: h(4) * 6, seed: v + 9 }, LEAF.elm);
      break;
    }
    case 'spruce': {
      const s = 0.95 + 0.2 * h(1);
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.2], [0, 0.8, 0, 0.12]], n: 6, roots: 0.6 }, BARK.pine);
      for (const [i, [y, r, t]] of ([[0.55, 0.96, 1.15], [1.15, 0.74, 1.05], [1.75, 0.52, 1.0]] as const).entries()) pineSkirt(m, 0, y * s, 0, r, t * s, 7 - i, y * 2 + v, LEAF.pine, v + i, i > 0);
      break;
    }
    case 'birch': {
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.14], [0.02, 0.3, 0, 0.1], [0.06, 1.85, 0, 0.075]], n: 6, roots: 0.4 }, BARK.birch);
      birchMarks(m, 0, 0.2, 0, 1.35, 0.103, 0.085, 5, v + 1, 0.05);
      leafDome(m, 0.08, 1.95, 0, { rx: 0.6, ry: 0.54, n: 6, rows: 2, yaw: h(2) * 6, seed: v }, LEAF.birch);
      leafDome(m, -0.12 + 0.2 * h(1), 2.42, 0.04, { rx: 0.45, ry: 0.46, n: 6, yaw: h(3) * 6, seed: v + 6 }, LEAF.birch);
      break;
    }
    case 'bush':
      bushLeaves(m, v);
      break;
    case 'berry': {
      bushLeaves(m, 1); // two domes: room for the berries
      for (let k = 0; k < 3; k++) {
        const a = k * 2.09 + 1.6 + 0.4 * h(k);
        // Three together against the leaves: two beside each other, one on top.
        for (const [da, y, r] of [[-0.18, 0.41, 0.425], [0.18, 0.42, 0.425], [0, 0.52, 0.375]] as const) fruit(m, Math.cos(a + da) * r, y, Math.sin(a + da) * r * 0.95, 0.085, 4, ...BERRY);
      }
      break;
    }
    case 'bloom': {
      bushLeaves(m, 1);
      for (let k = 0; k < 5; k++) {
        const a = k * 1.26 + 0.5 * h(k);
        const up = k % 2;
        const r = 0.43 - up * 0.15;
        bloom(m, Math.cos(a) * r, 0.42 + up * 0.15, Math.sin(a) * r * 0.95, 0.13, [Math.cos(a), 0.9 + up * 1.4, Math.sin(a)], ...PINK, 4);
      }
      break;
    }
    case 'fern': {
      // Long fronds that arch out and down, a shorter crown of them inside.
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + h(1);
        const inner = k % 3 === 0;
        frond(m, 0, 0, 0, a, (inner ? 0.4 : 0.58) + 0.12 * h(k + 2), 0.17, inner ? 1.15 : 0.72, LEAF.fern);
      }
      break;
    }
    case 'grass': {
      const [lo, hi] = [LEAF.bush.lo, mixTone('green', 'lime', 0.5)];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + h(1);
        const r = 0.05 + 0.1 * woodHash(v, k, 6);
        blade(m, Math.cos(a) * r, 0, Math.sin(a) * r, a, 0.36 + 0.26 * woodHash(v, k, 7), 0.12, 0.16 + 0.12 * woodHash(v, k, 8), lo, k % 2 ? hi : LEAF.bush.mid);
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

/** Reeds: broad bent leaves and two or three stems with a brown cigar and a thin tip. */
export function addReed(out: TriMesh, x: number, y: number, z: number, k: number): void {
  const [lo, hi, pale] = [LEAF.bush.lo, mixTone('green', 'lime', 0.45), mixTone('green', 'lime', 0.2)];
  const seed = Math.round(k * 99);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + k * 6;
    blade(out, x + Math.cos(a) * 0.07, y, z + Math.sin(a) * 0.07, a, 0.7 + 0.45 * woodHash(i, seed, 4), 0.14, 0.24 + 0.14 * woodHash(i, seed, 5), lo, i % 2 ? hi : pale);
  }
  const brown = { lo: mixTone('walnut', 'outline', 0.2), hi: mixTone('walnut', 'oak', 0.55), cut: mixTone('walnut', 'oak', 0.7), ring: mixTone('walnut', 'oak', 0.7) };
  const stem = { ...brown, lo, hi: pale };
  for (let i = 0; i < 2; i++) {
    const a = i * 2.6 + k * 9;
    const h = 1.05 + 0.3 * woodHash(i, seed, 6);
    const [tx, tz] = [Math.cos(a) * 0.16, Math.sin(a) * 0.16];
    trunk(out, x, y, z, { line: [[tx * 0.3, 0, tz * 0.3, 0.02], [tx, h, tz, 0.016]], n: 3 }, stem);
    trunk(out, x + tx, y + h, z + tz, { line: [[0, -0.02, 0, 0.035], [0, 0.05, 0, 0.058], [0, 0.2, 0, 0.05], [0, 0.32, 0, 0]], n: 5 }, brown);
  }
}
