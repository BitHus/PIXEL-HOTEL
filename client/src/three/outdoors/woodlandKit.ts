// R22-PLACE WOODLAND KIT (22 Dec): cheap forest shapes for a RIM or a whole wood seen as a mass: round and tall leaf trees, spruces,
// birches, two rare crooked ones (a leaning oak and a wind-blown pine), bushes, berry and flower bushes, ferns and tall grass, each 40 to 200 triangles, built from the leaf kit nature/foliage.ts (24 Dec
// sheets). Vertex colours only (Endesga mixes), three variants a kind, closed on every side. Two ways to use it:
//   addWood(mesh, kind, ...)  pushes one into a merged mesh (your land's islets, realm/openSea3d.ts);
//   woodGeometry(kind, v)     one geometry for an InstancedMesh (a big wood: one draw call per kind).
// Original shapes. Look only: nothing here blocks a walk or can be chopped.
import * as THREE from 'three';
import { BARK, birchMarks, blade, bloom, type Bunch, bunchOut, crown, frond, fruit, LEAF, leafDome, mixTone, onBunch, pineSkirt, tier, trunk } from '../nature/foliage.ts';

export type WoodKind = 'round' | 'tall' | 'spruce' | 'birch' | 'bent' | 'windpine' | 'bush' | 'berry' | 'bloom' | 'fern' | 'grass' | 'apple';
export const WOOD_KINDS: readonly WoodKind[] = ['round', 'tall', 'spruce', 'birch', 'bent', 'windpine', 'bush', 'berry', 'bloom', 'fern', 'grass', 'apple'];
export const WOOD_VARIANTS = 3;
/** Kinds that stay green all year (no autumn leaves). */
export const EVERGREEN: ReadonlySet<WoodKind> = new Set(['spruce', 'windpine']);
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
const BERRY = [mixTone('navy', 'orchid', 0.4), mixTone('orchid', 'sky', 0.5), mixTone('navy', 'night', 0.4)] as const;
const APPLE = [mixTone('red', 'crimson', 0.4), mixTone('red', 'rose', 0.35), mixTone('crimson', 'walnut', 0.3)] as const;
const PINK = [mixTone('rose', 'white', 0.5), mixTone('rose', 'orchid', 0.35), mixTone('gold', 'butter', 0.4)] as const;

/** A low bush: a heap of round bunches on the ground. The berry and flower bush share it, so a picked bush keeps every leaf. */
function bushBunches(v: number): Bunch[] {
  const h = (k: number): number => h2(v, k, 'bush');
  return [
    { x: 0, y: 0.3, z: 0, r: 0.43, h: 0.3 },
    ...tier(4, 0.34, 0.05, 0.31, 0.29, h(1) * 6, 1),
    ...(v % 3 === 1 ? [] : [{ x: 0.12 - 0.3 * h(2), y: 0.46, z: 0.14, r: 0.24, h: 0.2, rows: 1 as const }]),
  ];
}

/** The leafy berry bush (sheet v3-bomen): a kidney of two domes of pointed leaves on woody stems. The picked one is the same bush without fruit. */
const LEAFY = [{ x: -0.1, y: 0.2, z: 0, rx: 0.52, ry: 0.5, n: 8, rows: 2 }, { x: 0.36, y: 0.16, z: 0.16, rx: 0.36, ry: 0.4, n: 6, rows: 1 }] as const;
function leafyBush(m: TriMesh): void {
  for (const [x, z, a] of [[-0.12, 0.1, 2.6], [0.1, -0.08, 5.2], [0.3, 0.2, 0.7]] as const)
    trunk(m, x, -0.02, z, { line: [[0, 0, 0, 0.055], [Math.cos(a) * 0.14, 0.34, Math.sin(a) * 0.14, 0.04]], n: 3 }, BARK.fruit);
  LEAFY.forEach((d, i) => leafDome(m, d.x, d.y, d.z, { rx: d.rx, ry: d.ry, n: d.n, rows: d.rows, seed: 4 + i, yaw: i * 0.6, open: true, droop: 0.1, cut: 0.6 }, LEAF.bush));
}

/** The crowns of the leaf trees that stand by the hundred: a few big clumps each, every kind its own outline (heights: about three dolls). */
function woodCrown(kind: 'round' | 'tall' | 'birch' | 'bent' | 'apple', h: (k: number) => number): Bunch[] {
  const turn = h(2) * 6;
  switch (kind) {
    // The broad oak: a wide low dome of three heavy clumps and a cap.
    case 'round': return [...tier(5, 0.72, 1.86, 0.6, 0.5, turn, 1, 6), { x: 0.12 * h(3), y: 2.34, z: 0.12 * h(4), r: 0.82, h: 0.6, rows: 1, n: 7 }];
    // An upright egg of three storeys.
    case 'tall': return [...tier(4, 0.38, 1.66, 0.52, 0.52, turn, 1, 6), { x: 0.1, y: 2.36, z: 0.06, r: 0.62, h: 0.52, rows: 1, n: 6 }, { x: 0, y: 2.92 + 0.1 * h(3), z: 0, r: 0.42, h: 0.42, rows: 1, n: 6 }];
    // The birch: a slim tall oval on a fork.
    case 'birch': return [...tier(3, 0.32, 1.84, 0.46, 0.48, turn, 1, 6), { x: 0.1, y: 2.36, z: 0.06, r: 0.52, h: 0.46, rows: 1, n: 6 }, { x: -0.04, y: 2.84, z: -0.04, r: 0.38, h: 0.4, rows: 1, n: 6 }];
    // Leans out over one side, a small bunch keeps the balance.
    case 'bent': return [{ x: 0.62, y: 1.9, z: 0.05, r: 0.72, h: 0.5, n: 8 }, { x: 0.12, y: 2.3, z: 0.05, r: 0.62, h: 0.46, rows: 1, n: 8 }, { x: -0.62, y: 1.72, z: 0, r: 0.48, h: 0.38, n: 6, rows: 1 }];
    // Broad and lopsided over a crooked trunk.
    case 'apple': return [{ x: 0.52, y: 1.6, z: 0.16, r: 0.6, h: 0.44, n: 6 }, { x: -0.4, y: 1.72, z: 0.26, r: 0.56, h: 0.42, n: 6 }, { x: 0.02, y: 1.7, z: -0.44, r: 0.56, h: 0.42, n: 6 }, { x: 0.08, y: 2.08, z: 0, r: 0.62, h: 0.44, rows: 1, n: 8 }];
  }
}
/** A bough from the fork up into a clump. */
const arm = (m: TriMesh, y: number, b: Bunch, r: number, bark: (typeof BARK)[keyof typeof BARK]): void =>
  trunk(m, 0, 0, 0, { line: [[b.x * 0.06, y, b.z * 0.06, r], [b.x * 0.75, b.y - b.h * 0.3, b.z * 0.75, r * 0.6]], n: 3 }, bark);

function build(kind: WoodKind, v: number): TriMesh {
  const m: TriMesh = { pos: [], nrm: [], col: [] };
  const h = (k: number): number => h2(v, k, kind);
  switch (kind) {
    case 'round': {
      const list = woodCrown(kind, h);
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.4], [0.04, 0.3, 0, 0.27], [0, 1.1, 0, 0.23]], n: 6, roots: 0.8, seed: v }, BARK.oak);
      for (const b of [list[0]!, list[2]!, list[3]!]) arm(m, 0.9, b, 0.16, BARK.oak);
      crown(m, list, LEAF.oak, { seed: v + 1 });
      break;
    }
    case 'tall': {
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.32], [-0.06, 0.26, 0, 0.2], [0.03, 1.6, 0, 0.15]], n: 6, roots: 0.8, seed: v }, BARK.oak);
      crown(m, woodCrown(kind, h), LEAF.elm, { seed: v + 1 });
      break;
    }
    case 'spruce': {
      // Four scalloped tiers over a trunk you can see, a blunt tip.
      const s = 0.96 + 0.1 * h(1);
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.27], [0, 1.0, 0, 0.16]], n: 6, roots: 0.5 }, BARK.pine);
      for (const [i, [y, r, t]] of ([[0.78, 1.0, 0.86], [1.28, 0.82, 0.78], [1.76, 0.62, 0.72], [2.2, 0.42, 0.86]] as const).entries()) pineSkirt(m, 0, y * s, 0, r, t * s, i < 2 ? 12 : 10, y * 2 + v, LEAF.pine, v + i, i > 0);
      break;
    }
    case 'birch': {
      const list = woodCrown(kind, h);
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.2], [0.05, 0.26, 0, 0.14], [0.02, 1.15, 0, 0.12]], n: 6, roots: 0.5 }, BARK.birch);
      for (const b of list.slice(0, 2)) arm(m, 1.0, b, 0.09, BARK.birch);
      birchMarks(m, 0.05, 0.2, 0, 0.9, 0.14, 0.12, 5, v + 1, -0.02);
      crown(m, list, LEAF.birch, { seed: v + 1 });
      break;
    }
    case 'bent': {
      trunk(m, 0, -0.05, 0, { line: [[-0.1, 0, 0, 0.38], [-0.2, 0.32, 0, 0.25], [0.04, 1.2, 0, 0.19], [0.6, 1.66, 0.04, 0.13]], n: 6, roots: 0.8, seed: v }, BARK.oak);
      trunk(m, 0, -0.05, 0, { line: [[-0.14, 0.85, 0, 0.12], [-0.56, 1.6, 0, 0.08]], n: 4 }, BARK.oak);
      crown(m, woodCrown(kind, h), LEAF.rowan, { seed: v + 1 });
      break;
    }
    case 'apple': {
      const list = woodCrown(kind, h);
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.29], [0.14, 0.4, 0, 0.19], [-0.06, 0.9, 0, 0.16], [0.1, 1.45, 0, 0.12]], n: 5, roots: 0.7, seed: v }, BARK.fruit);
      crown(m, list, LEAF.apple, { seed: v + 1, open: true });
      for (const [i, b] of list.slice(0, 3).entries()) for (const da of i < 2 ? [-0.5, 0.5] : [0.2]) fruit(m, ...onBunch(b, Math.atan2(b.z, b.x) + da, 0.05 + 0.25 * h(i + 6), 1, 0.97), 0.12, 3, ...APPLE);
      break;
    }
    case 'windpine': {
      trunk(m, 0, -0.05, 0, { line: [[-0.08, 0, 0, 0.3], [-0.17, 0.3, 0, 0.19], [0.02, 1.15, 0, 0.14], [0.2, 2.1, 0, 0.08]], n: 6, roots: 0.8, seed: v }, BARK.pine);
      for (const [i, [x, y, z, r, t]] of ([[0.34, 1.0, 0.08, 0.68, 0.42], [-0.26, 1.36, -0.06, 0.6, 0.42], [0.34, 1.72, 0, 0.56, 0.46], [0.16, 2.1, 0, 0.42, 0.56]] as const).entries()) pineSkirt(m, x, y, z, r, t, 8, y * 2 + v, LEAF.pine, v + i);
      break;
    }
    case 'bush':
      if (v === 1) leafyBush(m);
      else crown(m, bushBunches(v), LEAF.bush, { seed: v + 3, open: true });
      break;
    case 'berry': {
      leafyBush(m);
      // Trios of berries between the leaf tips, all the way round.
      for (const [i, a] of [0.5, 2.1, 3.6, 5.0].entries()) {
        const d = LEAFY[i === 0 ? 1 : 0];
        for (const [da, up] of [[-0.16, 0.5], [0.16, 0.54], [0, 0.74]] as const) {
          const k = Math.sqrt(1 - up * up) * 1.0;
          fruit(m, d.x + Math.cos(a + da) * k * d.rx, d.y + up * d.ry, d.z + Math.sin(a + da) * k * d.rx, 0.085, 3, ...BERRY);
        }
      }
      break;
    }
    case 'bloom': {
      const list = bushBunches(0);
      crown(m, list, LEAF.bush, { seed: 4, open: true });
      // An open flower on the outside of the bunches, all the way round.
      for (const [i, b] of list.entries()) {
        const a = i ? Math.atan2(b.z, b.x) + 0.3 * (h(i) - 0.5) : 0.7;
        for (const [da, up] of i ? ([[0, 0.45]] as const) : ([[0, 0.75], [2.6, 0.75]] as const)) {
          const p = onBunch(b, a + da, up, 1, 0.97);
          bloom(m, p[0], p[1], p[2], 0.13, bunchOut(b, a + da, up), ...PINK, 4);
        }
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
