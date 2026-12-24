// THE LOAM BED (R22-KITCHEN-2): the cellar's mushroom beds as ONE bed: dark wet earth with furrows, a low plank kerb only round the outside
// (never between two cells), a little moss in the corners. The cells are shared cellarLoamCells; look only, no rule, cell or nav change.
import * as THREE from 'three';
import { box, cyl } from '../../kit.ts';
import { BEAM, RAIL } from './tones.ts';

/** Damp earth: a shade between the palette's night and walnut. */
const CLOD = new THREE.MeshStandardMaterial({ color: '#3a2a29', roughness: 1 });

export interface BedCell {
  c: number;
  r: number;
}

/** The sides of the bed's cells that get a kerb: outside edges only, and none against a wall (pure). */
export function bedKerbs(cells: readonly BedCell[], w: number, h: number): { c: number; r: number; dx: number; dz: number }[] {
  const has = new Set(cells.map((k) => `${k.c},${k.r}`));
  return cells.flatMap(({ c, r }) =>
    ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const)
      .filter(([dx, dz]) => !has.has(`${c + dx},${r + dz}`) && c + dx >= 0 && c + dx < w && r + dz >= 0 && r + dz < h)
      .map(([dx, dz]) => ({ c, r, dx, dz })));
}

export function buildLoamBed(stat: THREE.Object3D, cells: readonly BedCell[], w: number, h: number): void {
  const flat = (m: THREE.Mesh): void => void (m.castShadow = false);
  for (const { c, r } of cells) {
    flat(box(stat, 1, 0.045, 1, 'outline', c + 0.5, 0, r + 0.5, 0));
    // Low round clods in damp brown (straight furrows read as planks).
    for (let i = 0; i < 7; i++) {
      const k = c * 31 + r * 17 + i * 7;
      const size = 0.13 + ((k % 5) / 5) * 0.09;
      const m = cyl(stat, size * 0.55, size, 0.05, CLOD, c + 0.17 + ((k * 13) % 67) / 100, 0.035, r + 0.15 + ((i * 11 + k) % 70) / 100, 7);
      m.scale.z = 0.75;
      m.rotation.y = k;
      flat(m);
    }
    if ((c + r) % 2 === 0) flat(box(stat, 0.16, 0.05, 0.11, 'pine', c + 0.16, 0.04, r + 0.86, 0.02));
  }
  for (const { c, r, dx, dz } of bedKerbs(cells, w, h)) {
    const along = dz !== 0;
    box(stat, along ? 1.06 : 0.08, 0.12, along ? 0.08 : 1.06, BEAM, c + 0.5 + dx * 0.48, 0, r + 0.5 + dz * 0.48, 0.015);
    // A peg holds each plank.
    box(stat, 0.07, 0.16, 0.07, RAIL, c + 0.5 + dx * 0.44 + (along ? 0.36 : 0), 0, r + 0.5 + dz * 0.44 + (along ? 0 : 0.36), 0.01);
  }
}
