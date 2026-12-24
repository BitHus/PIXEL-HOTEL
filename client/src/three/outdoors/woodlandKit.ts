// R22-PLACE WOODLAND KIT (22 Dec): cheap forest shapes for a RIM or a whole wood seen as a mass: round and tall leaf trees, firs,
// birches, two rare crooked ones (a leaning oak and a wind-blown pine), apple trees, bushes, berry and flower bushes, ferns and tall grass, up to 200
// triangles each, built from the leaf kit nature/foliage.ts (sheet v3-bomen: painted crowns). Three variants a kind. Two ways to use it:
//   addWood(mesh, kind, ...)  pushes one into a merged mesh (the park's wood, your land's islets), as detailed as it needs to be (WoodDetail);
//   woodGeometry(kind, v)     one geometry for an InstancedMesh (a big wood: one draw call per kind).
// The material needs `map: leafTexture()`. Original shapes. Look only: nothing here blocks a walk or can be chopped.
import * as THREE from 'three';
import { CORE } from '../nature/crownShapes.ts';
import { BARK, type BarkTone, blade, bloom, canopy, type CrownShape, frond, fruit, LEAF, type LeafTone, leafyDome, mixTone, onCanopy, padUv, pineSkirt, soupGeo, trunk } from '../nature/foliage.ts';

export type WoodKind = 'round' | 'tall' | 'spruce' | 'birch' | 'bent' | 'windpine' | 'bush' | 'berry' | 'bloom' | 'fern' | 'grass' | 'apple';
export const WOOD_KINDS: readonly WoodKind[] = ['round', 'tall', 'spruce', 'birch', 'bent', 'windpine', 'bush', 'berry', 'bloom', 'fern', 'grass', 'apple'];
export const WOOD_VARIANTS = 3;
/** Kinds that stay green all year (no autumn leaves). */
export const EVERGREEN: ReadonlySet<WoodKind> = new Set(['spruce', 'windpine']);
export const WOOD_TRIS_MAX = 200;

/** Non-indexed triangles: positions, normals, linear colours, a place in the leaf atlas. */
export interface TriMesh {
  pos: number[];
  nrm: number[];
  col: number[];
  uv?: number[];
}

/** A stable 0..1 hash of whole numbers. */
export function woodHash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const h2 = (v: number, k: number, kind: WoodKind): number => woodHash(v + 1, k, WOOD_KINDS.indexOf(kind));
const BERRY = [mixTone('navy', 'orchid', 0.45), mixTone('navy', 'orchid', 0.75), mixTone('navy', 'night', 0.4)] as const;
const APPLE = [mixTone('red', 'crimson', 0.3), mixTone('red', 'rose', 0.08), mixTone('crimson', 'walnut', 0.3)] as const;
const PINK = [mixTone('rose', 'white', 0.5), mixTone('rose', 'orchid', 0.35), mixTone('gold', 'butter', 0.4)] as const;

/** The leafy berry bush (sheet v3-bomen): two painted domes of pointed leaves on woody stems. The picked one is the same bush without fruit. */
const LEAFY = [{ x: -0.1, y: 0.16, z: 0, r: 0.5, h: 0.56 }, { x: 0.36, y: 0.12, z: 0.16, r: 0.36, h: 0.42 }] as const;
function leafyBush(m: TriMesh, far: boolean): void {
  if (!far) for (const [x, z, a] of [[-0.12, 0.1, 2.6], [0.1, -0.08, 5.2], [0.3, 0.2, 0.7]] as const)
    trunk(m, x, -0.02, z, { line: [[0, 0, 0, 0.055], [Math.cos(a) * 0.14, 0.34, Math.sin(a) * 0.14, 0.04]], n: 3, arm: true }, BARK.fruit);
  LEAFY.forEach((d, i) => leafyDome(m, d.x, d.y, d.z, d.r, d.h, i * 0.9 + 0.3, LEAF.bush, far || i > 0));
}

/** A leaf tree that stands by the hundred: which painted crown, how big, on what trunk (its line), where the boughs fork off and to where. */
interface Stand {
  shape: CrownShape; tone: LeafTone; bark: BarkTone; s: number;
  /** The crown sits this much off its own place. */
  at?: readonly [number, number, number];
  line: readonly (readonly [number, number, number, number])[];
  roots: number;
  /** From the trunk's line [x, y, z] into the crown [x, y, z], radius. */
  arms: readonly (readonly [number, number, number, number, number, number, number])[];
}
const STANDS: Readonly<Record<'round' | 'tall' | 'birch' | 'bent' | 'apple', Stand>> = {
  // The broad oak: a wide dome on a thick trunk that forks in three.
  round: { shape: 'oak', tone: LEAF.oak, bark: BARK.oak, s: 0.95, at: [0, 0.06, 0], line: [[0, 0, 0, 0.36], [0.03, 0.26, 0, 0.26], [0, 1.0, 0, 0.2], [0, 1.4, 0, 0.17]], roots: 0.9, arms: [[0, 0.82, 0, 0.72, 1.5, 0.16, 0.12], [0, 0.88, 0, -0.62, 1.52, 0.4, 0.11], [0, 0.85, 0, -0.1, 1.5, -0.7, 0.11]] },
  // The elm: an upright egg.
  tall: { shape: 'elm', tone: LEAF.elm, bark: BARK.oak, s: 0.92, at: [0, 0.02, 0], line: [[0, 0, 0, 0.3], [-0.04, 0.26, 0, 0.21], [0.03, 1.4, 0, 0.16]], roots: 0.85, arms: [[0, 0.8, 0, 0.42, 1.36, 0.16, 0.09], [0, 0.86, 0, -0.38, 1.4, -0.16, 0.09]] },
  // The birch: slim and white, forked low.
  birch: { shape: 'birch', tone: LEAF.birch, bark: BARK.birch, s: 0.98, line: [[0, 0, 0, 0.2], [0.03, 0.2, 0, 0.135], [0.05, 0.85, 0, 0.12], [-0.12, 1.6, 0.04, 0.085]], roots: 0.5, arms: [[0.05, 0.8, 0, 0.34, 1.5, -0.06, 0.08]] },
  // Leans out over one side under a flat table of leaves.
  bent: { shape: 'parasol', tone: LEAF.rowan, bark: BARK.oak, s: 0.84, at: [0.34, 0.44, 0.03], line: [[-0.1, 0, 0, 0.36], [-0.2, 0.32, 0, 0.24], [0.0, 1.1, 0, 0.18], [0.46, 1.75, 0.04, 0.12]], roots: 0.85, arms: [[-0.08, 0.85, 0, -0.42, 1.66, 0, 0.1]] },
  // Low and lopsided over a crooked trunk.
  apple: { shape: 'apple', tone: LEAF.apple, bark: BARK.fruit, s: 0.86, line: [[0, 0, 0, 0.27], [0.12, 0.34, 0, 0.19], [-0.08, 0.8, 0, 0.16], [0.12, 1.3, 0.04, 0.13]], roots: 0.7, arms: [[-0.04, 0.78, 0, 0.6, 1.24, 0.24, 0.08]] },
};
/** Where the apples hang on the painted crown: round it, how high. */
const FRUITS = [[0.25, -0.05], [1.3, 0.4], [2.3, 0], [3.3, 0.45], [4.3, 0.02], [5.4, 0.42]] as const;

/** near = close to where you walk, far = behind other trees (a third of the cost), shade = only its shadow (a tenth; a little smaller, so it never shows). */
export type WoodDetail = 'near' | 'far' | 'shade';
const SHRINK = 0.9;
/** The plain body that throws a tree's shadow: a wedge of a trunk and the coarsest crown. Null = this kind throws its own. */
function shade(kind: WoodKind, v: number): TriMesh | null {
  const m: TriMesh = { pos: [], nrm: [], col: [], uv: [] };
  if (kind === 'spruce') {
    trunk(m, 0, 0, 0, { line: [[0, 0, 0, 0.18], [0, 0.9, 0, 0.14]], n: 3 }, BARK.pine);
    trunk(m, 0, 0, 0, { line: [[0, 0.8, 0, 0.86], [0, 2.75, 0, 0]], n: 7 }, BARK.pine);
    return m;
  }
  if (kind === 'bush' || kind === 'berry' || kind === 'bloom') canopy(m, 'bush', 3, LEAF.bush, { s: 0.95 });
  else if (kind === 'round' || kind === 'tall' || kind === 'birch' || kind === 'bent' || kind === 'apple') {
    const t = STANDS[kind];
    trunk(m, 0, 0, 0, { line: [t.line[0]!, t.line[t.line.length - 1]!].map(([x, y, z, r]) => [x, y, z, r * 0.8] as const), n: 3 }, t.bark);
    const core = CORE[t.shape];
    const [ax, ay, az] = t.at ?? [0, 0, 0];
    const k = t.s * (1 - SHRINK);
    canopy(m, t.shape, 3, t.tone, { x: ax + core[0] * k, y: ay + core[1] * k, z: az + core[2] * k, s: t.s * SHRINK, yaw: kind === 'apple' ? 0 : v * 2.2 });
  } else return null;
  return m;
}

function build(kind: WoodKind, v: number, detail: WoodDetail): TriMesh {
  const plain = detail === 'shade' ? shade(kind, v) : null;
  if (plain) return plain;
  const far = detail !== 'near';
  const m: TriMesh = { pos: [], nrm: [], col: [], uv: [] };
  const h = (k: number): number => h2(v, k, kind);
  switch (kind) {
    case 'round': case 'tall': case 'birch': case 'bent': case 'apple': {
      const t = STANDS[kind];
      const line = far ? [t.line[0]!, t.line[t.line.length - 1]!] : t.line;
      trunk(m, 0, -0.05, 0, { line, n: far ? 4 : kind === 'apple' ? 5 : 6, roots: far ? 0 : t.roots, seed: v * 2.1 }, t.bark);
      if (!far) for (const [x, y, z, x1, y1, z1, r] of t.arms) trunk(m, 0, 0, 0, { line: [[x, y, z, r], [x1, y1, z1, r * 0.72]], n: 3, arm: true }, t.bark);
      const [ax, ay, az] = t.at ?? [0, 0, 0];
      // The lopsided ones keep their lean; the others show another side per variant.
      const size = t.s * (0.97 + 0.06 * h(1));
      canopy(m, t.shape, far ? 2 : 1, t.tone, { x: ax, y: ay, z: az, s: size, yaw: kind === 'apple' ? 0 : v * 2.2 });
      if (kind === 'apple' && !far) for (const [a, up] of FRUITS.slice(0, 5)) {
        const p = onCanopy('apple', 1, a, up);
        fruit(m, p[0] * size, p[1] * size, p[2] * size, 0.125, 4, ...APPLE);
      }
      break;
    }
    case 'spruce': {
      // Five scalloped shelves over a trunk you can see.
      const s = 0.96 + 0.1 * h(1);
      trunk(m, 0, -0.05, 0, { line: [[0, 0, 0, 0.25], [0, 0.85, 0, 0.17]], n: far ? 4 : 6, roots: far ? 0 : 0.6, arm: true }, BARK.pine);
      const list = far ? FAR_FIR : FIR;
      list.forEach(([y, r, t], i) => pineSkirt(m, 0, y * s, 0, r, t * s, i * 0.45 + v * 1.3, LEAF.pine, { open: far || i > 0, coarse: far, tip: i === list.length - 1 }));
      break;
    }
    case 'windpine': {
      trunk(m, 0, -0.05, 0, { line: [[-0.08, 0, 0, 0.28], [-0.17, 0.3, 0, 0.18], [0.02, 1.15, 0, 0.13], [0.18, 1.95, 0, 0.08]], n: far ? 4 : 6, roots: far ? 0 : 0.8, seed: v }, BARK.pine);
      for (const [i, [x, y, z, r, t]] of ([[0.34, 1.0, 0.08, 0.68, 0.44], [-0.26, 1.36, -0.06, 0.6, 0.44], [0.34, 1.72, 0, 0.56, 0.48], [0.16, 2.1, 0, 0.44, 0.6]] as const).entries()) pineSkirt(m, x, y, z, r, t, y * 2 + v, LEAF.pine, { open: far || i > 1, coarse: true });
      break;
    }
    case 'bush':
      if (v === 1) leafyBush(m, far);
      else canopy(m, 'bush', far ? 2 : 1, LEAF.bush, { s: 1.12, yaw: v });
      break;
    case 'berry': {
      leafyBush(m, far);
      // Trios of berries on the leaves, all the way round.
      if (!far) for (const [i, a] of [0.5, 2.6, 4.6].entries()) {
        const d = LEAFY[i === 0 ? 1 : 0];
        for (const [da, up] of [[-0.17, 0.5], [0.17, 0.54], [0, 0.72]] as const) {
          const k = Math.sqrt(1 - up * up) * 1.03;
          fruit(m, d.x + Math.cos(a + da) * k * d.r, d.y + up * d.h * 1.03, d.z + Math.sin(a + da) * k * d.r, 0.08, 3, ...BERRY);
        }
      }
      break;
    }
    case 'bloom': {
      canopy(m, 'bush', far ? 2 : 1, LEAF.bush, { s: 1.12 });
      // Open flowers on the leaves, all the way round.
      if (!far) for (const [a, up] of [[0.2, 0.35], [1.4, 0.55], [2.5, 0.3], [3.6, 0.6], [4.7, 0.35], [5.6, 0.8]] as const) {
        const p = onCanopy('bush', 1, a + 0.4 * h(3), up, 1.02);
        const k = Math.sqrt(1 - up * up);
        bloom(m, p[0] * 1.12, p[1] * 1.12, p[2] * 1.12, 0.13, [Math.cos(a) * k, up + 0.3, Math.sin(a) * k], ...PINK, 4);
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
  padUv(m);
  return m;
}
/** The fir's shelves: height of the rim, how wide, how tall. */
const FIR = [[0.72, 1.0, 0.72], [1.14, 0.86, 0.68], [1.54, 0.7, 0.64], [1.92, 0.53, 0.6], [2.27, 0.36, 0.62]] as const;
const FAR_FIR = [[0.74, 1.0, 0.9], [1.3, 0.78, 0.84], [1.84, 0.54, 1.02]] as const;

const cache = new Map<string, TriMesh>();
/** The triangles of a kind and variant (cached: do not change them). */
export function woodMesh(kind: WoodKind, variant = 0, detail: WoodDetail = 'near'): TriMesh {
  const v = ((variant % WOOD_VARIANTS) + WOOD_VARIANTS) % WOOD_VARIANTS;
  const k = `${kind}:${v}:${detail}`;
  let m = cache.get(k);
  if (!m) cache.set(k, (m = build(kind, v, detail)));
  return m;
}

/** Adds one to a merged mesh at (x, y, z) (y = the ground). */
export function addWood(out: TriMesh, kind: WoodKind, variant: number, x: number, y: number, z: number, yaw = 0, scale = 1, tone = 1, detail: WoodDetail = 'near'): void {
  const m = woodMesh(kind, variant, detail);
  const uv = padUv(out);
  for (const n of m.uv!) uv.push(n);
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
  const g = soupGeo(m);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** One geometry for an InstancedMesh (the caller disposes it). Material: MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.88 }). */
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
