// GROUND DECALS 3D (ST3-4): draws the decals of groundDecals.ts as ONE merged mesh per land chunk (small leaves, flowers and round stones, vertex colours, no texture),
// so a whole land costs a few draw calls, never one per decal. The material shares the realm's cut-away and season uniforms (withCut), so
// a decal inside the cut tube vanishes with the ground and snow / tint reach it too. Rebuilt per chunk when the terrain there changes.
import * as THREE from 'three';
import type { RealmGrid } from '@pixel-hotel/shared';
import { type CutUniforms, withCut } from './realmChunks.ts';
import { type Decal, decalsForChunk, shoreStonesForChunk } from './groundDecals.ts';

export interface DecalMeshData {
  pos: number[];
  /** Straight up for leaves and flowers (soft even light, never a dark back side); round for stones. */
  nrm: number[];
  col: number[];
  idx: number[];
}

type Rgb3 = readonly [number, number, number];
/** Lift above the top face (no z-fight with the ground). */
const LIFT = 0.012;
const GREENS: readonly Rgb3[] = [
  [0.13, 0.36, 0.06],
  [0.21, 0.46, 0.08],
  [0.09, 0.28, 0.06],
];
/** Petals: white, butter, pink; every one round a butter heart. */
const FLOWERS: readonly Rgb3[] = [
  [0.96, 0.95, 0.92],
  [0.98, 0.72, 0.16],
  [0.92, 0.42, 0.58],
];
const HEARTS: readonly Rgb3[] = [
  [0.98, 0.62, 0.08],
  [0.78, 0.36, 0.05],
  [0.98, 0.76, 0.2],
];
const GREYS: readonly Rgb3[] = [
  [0.36, 0.37, 0.4],
  [0.46, 0.46, 0.48],
  [0.28, 0.29, 0.32],
];
/** The leaves of a tuft: way out, length, half width, lean, tone. */
const LEAVES = [[0.4, 0.3, 0.055, 0.03, 1.2], [1.7, 0.23, 0.05, 0.13, 1], [3.0, 0.24, 0.05, 0.12, 0.85], [4.2, 0.22, 0.05, 0.14, 1.1], [5.4, 0.2, 0.045, 0.13, 0.92]] as const;
const PETALS = 5;

/** Vertex data of a list of decals (pure: no three.js objects). Positions are world coordinates. */
export function decalMeshData(decals: readonly Decal[]): DecalMeshData {
  const m: DecalMeshData = { pos: [], nrm: [], col: [], idx: [] };
  const vertex = (p: Rgb3, rgb: Rgb3, tone: number, n: Rgb3 = [0, 1, 0]): number => {
    m.pos.push(p[0], p[1], p[2]);
    m.nrm.push(n[0], n[1], n[2]);
    m.col.push(rgb[0] * tone, rgb[1] * tone, rgb[2] * tone);
    return m.pos.length / 3 - 1;
  };
  /** Four points going round; `tones` per point (a leaf is dark at its foot and light at its tip). */
  const quad = (c: readonly Rgb3[], rgb: Rgb3, tones: readonly number[]): void => {
    const b = m.pos.length / 3;
    c.forEach((p, i) => vertex(p, rgb, tones[i]!));
    m.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const d of decals) {
    const s = d.scale;
    const cos = Math.cos(d.rot);
    const sin = Math.sin(d.rot);
    if (d.kind === 'pebble' || d.kind === 'stone') {
      // a round low stone: a foot in the ground, a belly and a flat crown
      const shore = d.kind === 'stone';
      const r = shore ? s : 0.085 * s;
      const h = r * (shore ? 0.95 : 0.7);
      const n = shore ? 6 : 5;
      const ring = (k: number, y: number, up: number, tone: number): number[] =>
        Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2;
          const u = Math.cos(a) * r * k * 1.18, v = Math.sin(a) * r * k * 0.88;
          const [nx, nz] = [(Math.cos(a) * cos - Math.sin(a) * sin) * Math.sqrt(1 - up * up), (Math.cos(a) * sin + Math.sin(a) * cos) * Math.sqrt(1 - up * up)];
          return vertex([d.x + u * cos - v * sin, d.y + y, d.z + u * sin + v * cos], GREYS[d.variant]!, d.tone * tone, [nx, up, nz]);
        });
      const foot = ring(1, shore ? -0.12 : 0, 0.15, 0.7);
      const crown = ring(0.55, h * 0.95, 0.88, 1.12);
      const top = vertex([d.x, d.y + h * 1.04, d.z], GREYS[d.variant]!, d.tone * 1.15);
      const belly = shore ? ring(0.94, h * 0.5, 0.45, 1) : null; // a pebble is too small for one
      const rings = belly ? [[foot, belly], [belly, crown]] : [[foot, crown]];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        for (const [lo, hi] of rings) m.idx.push(lo![i]!, hi![i]!, hi![j]!, lo![i]!, hi![j]!, lo![j]!);
        m.idx.push(crown[i]!, top, crown[j]!);
      }
      continue;
    }
    /** A point in the decal's own frame (u, v on the ground, h up) to world. */
    const at = (u: number, h: number, v: number): Rgb3 => [d.x + (u * cos - v * sin) * s, d.y + LIFT + h * s, d.z + (u * sin + v * cos) * s];
    /** One broad pointed leaf (a kite), leaning out by `lean`. */
    const leaf = (a: number, h: number, w: number, lean: number, rgb: Rgb3, tone: number): void => {
      const c = Math.cos(a), s1 = Math.sin(a);
      const p = (out: number, side: number, y: number): Rgb3 => at(c * out - s1 * side, y, s1 * out + c * side);
      quad([p(0.015, 0, 0), p(lean * 0.55, w, h * 0.5), p(lean * 1.3, 0, h), p(lean * 0.55, -w, h * 0.5)], rgb, [0.6 * tone, 0.95 * tone, 1.25 * tone, 0.95 * tone]);
    };
    if (d.kind === 'tuft') for (const [a, h, w, lean, k] of LEAVES) leaf(a, h, w, lean, GREENS[d.variant]!, d.tone * k);
    else {
      // five round petals on a short stem, tipped a little to one side, and two leaves at the foot
      const y = 0.15;
      leaf(0.6, 0.15, 0.05, 0.13, GREENS[0]!, d.tone);
      leaf(3.6, 0.13, 0.05, 0.13, GREENS[2]!, d.tone);
      quad([at(-0.014, 0, 0), at(0.014, 0, 0), at(0.014, y, 0), at(-0.014, y, 0)], GREENS[2]!, [1, 1, 1, 1].map((k) => k * d.tone));
      const R = 0.125;
      for (let i = 0; i < PETALS; i++) {
        const a = (i / PETALS) * Math.PI * 2;
        const p = (out: number, turn: number): Rgb3 => { const u = Math.cos(a + turn) * out * R, v = Math.sin(a + turn) * out * R; return at(u, y + 0.012 + v * 0.35 + (out > 0.5 ? 0.012 : 0), v); };
        quad([p(0.12, 0), p(0.82, 0.52), p(1.06, 0), p(0.82, -0.52)], FLOWERS[d.variant]!, [0.78, 1, 1.02, 0.94].map((k) => k * d.tone));
      }
      const q = R * 0.3;
      quad([at(-q, y + 0.022, 0), at(0, y + 0.03 + q * 0.35, q), at(q, y + 0.022, 0), at(0, y + 0.03 - q * 0.35, -q)], HEARTS[d.variant]!, [1, 1, 1, 1]);
    }
  }
  return m;
}

export interface GroundDecals {
  group: THREE.Group;
  /** Rebuilds the decals of one chunk (call when a block changed there; cheap, 16 x 16 columns). */
  dirtyChunk(cx: number, cz: number): void;
  /** Rebuilds every chunk (a new land). `plantHosts` = the realm's plant keys. */
  rebuildAll(plantHosts: ReadonlySet<string>): void;
  /** Merged meshes drawn now (one draw call each). */
  readonly meshCount: number;
  dispose(): void;
}

export function createGroundDecals(grid: RealmGrid, cut: CutUniforms, chunk: number): GroundDecals {
  const group = new THREE.Group();
  group.name = 'groundDecals';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  withCut(mat, cut, 'small');
  // The quads are seen from either side and their normals point up (stones: out): a back face must NOT flip the normal down (that lit them from below, near black).
  const cutCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    cutCompile.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  const meshes = new Map<number, THREE.Mesh>();
  const nx = Math.ceil(grid.w / chunk);
  let hosts: ReadonlySet<string> = new Set();
  const build = (cx: number, cz: number): void => {
    const k = cz * nx + cx;
    const old = meshes.get(k);
    if (old) {
      old.geometry.dispose();
      group.remove(old);
      meshes.delete(k);
    }
    const data = decalMeshData([...decalsForChunk(grid, cx, cz, hosts), ...shoreStonesForChunk(grid, cx, cz)]);
    if (!data.idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(data.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(data.col, 3));
    g.setIndex(data.idx);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    meshes.set(k, mesh);
  };
  return {
    group,
    dirtyChunk: build,
    rebuildAll(plantHosts) {
      hosts = plantHosts;
      const nz = Math.ceil(grid.d / chunk);
      for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) build(cx, cz);
    },
    get meshCount() {
      return meshes.size;
    },
    dispose() {
      for (const m of meshes.values()) m.geometry.dispose();
      meshes.clear();
      mat.dispose();
    },
  };
}
