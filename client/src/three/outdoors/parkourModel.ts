// D13 PARKOUR: the LOOK of the practice course as plain data + geometry (no textures, so the test can count it). Each pad is a stack of
// real room blocks (the block textures come in parkour3d.ts through blocks3d blockSideMaterial): cobblestone below, a plank top on the
// steps, a stone top on the start, the flags and the finish. One cloth flag per start / flag / finish pad (green start, sky-blue
// checkpoints, gold finish) on its back corner, merged into ONE vertex-coloured mesh. Draw calls on the course: one per block kind (3),
// the flags (1), and while you run the shadow disc (1) and the landing puff (1).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PK_BLOCK, type ParkourCourse, type ParkourPadKind, type PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

export type PadBlockId = 'cobblestone' | 'planks' | 'stone';
export const PAD_BLOCK_IDS: readonly PadBlockId[] = ['cobblestone', 'planks', 'stone'];

export interface PadBlock {
  id: PadBlockId;
  /** The block's middle (units). */
  x: number;
  y: number;
  z: number;
}

const TOP_OF: Record<ParkourPadKind, PadBlockId> = { start: 'stone', step: 'planks', flag: 'stone', finish: 'stone' };
export const FLAG_TONE: Record<Exclude<ParkourPadKind, 'step'>, PaletteName> = { start: 'green', flag: 'sky', finish: 'gold' };
/** Pole height above the pad top (units). */
export const FLAG_POLE = 1.15;

/** Every block of every pad, bottom first. */
export function padBlocks(c: ParkourCourse): PadBlock[] {
  const out: PadBlock[] = [];
  for (const p of c.pads) {
    for (let ix = 0; ix < p.nx; ix++) {
      for (let iz = 0; iz < p.nz; iz++) {
        const x = p.x + (ix - (p.nx - 1) / 2) * PK_BLOCK;
        const z = p.z + (iz - (p.nz - 1) / 2) * PK_BLOCK;
        for (let l = 0; l < p.level; l++) out.push({ id: l === p.level - 1 ? TOP_OF[p.kind] : 'cobblestone', x, y: (l + 0.5) * PK_BLOCK, z });
      }
    }
  }
  return out;
}

/** Where a pad's flag pole stands: its north-east corner, just inside the edge (out of the way of a landing in the middle). */
export function flagSpot(c: ParkourCourse, i: number): { x: number; y: number; z: number } {
  const p = c.pads[i]!;
  return { x: p.x + (p.nx * PK_BLOCK) / 2 - 0.1, y: p.level * PK_BLOCK, z: p.z - (p.nz * PK_BLOCK) / 2 + 0.1 };
}

function tint(g: THREE.BufferGeometry, tone: PaletteName): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  const c = new THREE.Color(hex(tone));
  const cols = new Float32Array(n.getAttribute('position').count * 3);
  for (let i = 0; i < cols.length; i += 3) cols.set([c.r, c.g, c.b], i);
  n.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  n.deleteAttribute('uv');
  return n;
}

/** The flags of the course as ONE vertex-coloured geometry: pole, knob and a cloth flying west (toward the park). */
export function flagsGeometry(c: ParkourCourse): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  c.pads.forEach((p, i) => {
    if (p.kind === 'step') return;
    const s = flagSpot(c, i);
    const tone = FLAG_TONE[p.kind];
    parts.push(tint(new THREE.CylinderGeometry(0.025, 0.03, FLAG_POLE, 6).translate(s.x, s.y + FLAG_POLE / 2, s.z), 'walnut'));
    parts.push(tint(new THREE.SphereGeometry(0.05, 6, 4).translate(s.x, s.y + FLAG_POLE + 0.03, s.z), 'butter'));
    // The cloth: a thin slab from the top of the pole and a small tail.
    parts.push(tint(new THREE.BoxGeometry(0.42, 0.26, 0.02).translate(s.x - 0.23, s.y + FLAG_POLE - 0.16, s.z), tone));
    parts.push(tint(new THREE.BoxGeometry(0.12, 0.14, 0.021).translate(s.x - 0.5, s.y + FLAG_POLE - 0.1, s.z), tone));
  });
  const out = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return out;
}

/** Triangles of a geometry (for the budget test). */
export const triangles = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
