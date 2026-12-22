// GROUND DECALS 3D (ST3-4): draws the decals of groundDecals.ts as ONE merged mesh per land chunk (tiny quads, vertex colours, no texture),
// so a whole land costs a few draw calls, never one per decal. The material shares the realm's cut-away and season uniforms (withCut), so
// a decal inside the cut tube vanishes with the ground and snow / tint reach it too. Rebuilt per chunk when the terrain there changes.
import * as THREE from 'three';
import type { RealmGrid } from '@pixel-hotel/shared';
import { type CutUniforms, withCut } from './realmChunks.ts';
import { type Decal, decalsForChunk } from './groundDecals.ts';

export interface DecalMeshData {
  pos: number[];
  col: number[];
  idx: number[];
}

/** Lift above the top face (no z-fight with the ground). */
const LIFT = 0.012;
const GREENS: readonly (readonly [number, number, number])[] = [
  [0.11, 0.3, 0.07],
  [0.17, 0.38, 0.08],
  [0.07, 0.22, 0.06],
];
const FLOWERS: readonly (readonly [number, number, number])[] = [
  [0.96, 0.94, 0.86],
  [0.98, 0.8, 0.22],
  [0.92, 0.45, 0.6],
];
const GREYS: readonly (readonly [number, number, number])[] = [
  [0.52, 0.5, 0.48],
  [0.62, 0.6, 0.56],
  [0.42, 0.41, 0.4],
];

/** Vertex data of a list of decals (pure: no three.js objects). Positions are world coordinates. */
export function decalMeshData(decals: readonly Decal[]): DecalMeshData {
  const m: DecalMeshData = { pos: [], col: [], idx: [] };
  const quad = (c: readonly [number, number, number][], rgb: readonly [number, number, number], tone: number): void => {
    const b = m.pos.length / 3;
    for (const p of c) {
      m.pos.push(p[0], p[1], p[2]);
      m.col.push(rgb[0] * tone, rgb[1] * tone, rgb[2] * tone);
    }
    m.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const d of decals) {
    const s = d.scale;
    const cos = Math.cos(d.rot);
    const sin = Math.sin(d.rot);
    /** A point in the decal's own frame (u, v on the ground, h up) to world. */
    const at = (u: number, h: number, v: number): [number, number, number] => [d.x + (u * cos - v * sin) * s, d.y + LIFT + h * s, d.z + (u * sin + v * cos) * s];
    if (d.kind === 'pebble') {
      const r = 0.07;
      quad([at(-r, 0, -r * 0.8), at(r, 0, -r * 0.8), at(r * 0.9, 0, r * 0.8), at(-r * 0.9, 0, r * 0.8)], GREYS[d.variant]!, d.tone);
    } else if (d.kind === 'tuft') {
      // R22-PLACE: three pointed blades leaning apart (two pale crossed trapezoids read as little cones).
      const g = GREENS[d.variant]!;
      for (const [a, h, k] of [[0.3, 0.24, 1], [2.4, 0.2, 1.25], [4.5, 0.17, 0.85]] as const) {
        const c = Math.cos(a);
        const s1 = Math.sin(a);
        const w = 0.045;
        quad([at(c * 0.03 - s1 * w, 0, s1 * 0.03 + c * w), at(c * 0.03 + s1 * w, 0, s1 * 0.03 - c * w), at(c * 0.12 + s1 * 0.008, h, s1 * 0.12 - c * 0.008), at(c * 0.12 - s1 * 0.008, h, s1 * 0.12 + c * 0.008)], g, d.tone * k);
      }
    } else {
      // A flower speck: a thin stem and a small flat head.
      quad([at(-0.012, 0, 0), at(0.012, 0, 0), at(0.012, 0.13, 0), at(-0.012, 0.13, 0)], GREENS[2]!, d.tone);
      const r = 0.055;
      quad([at(-r, 0.135, -r), at(r, 0.135, -r), at(r, 0.135, r), at(-r, 0.135, r)], FLOWERS[d.variant]!, d.tone);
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
  withCut(mat, cut);
  // The quads are seen from either side and their normals all point up: a back face must NOT flip the normal down (that lit them from below, near black).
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
    const data = decalMeshData(decalsForChunk(grid, cx, cz, hosts));
    if (!data.idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
    // Straight up for every face: soft even light on the tiny pieces, never a dark back side.
    g.setAttribute('normal', new THREE.Float32BufferAttribute(data.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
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
