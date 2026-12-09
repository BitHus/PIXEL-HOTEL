// LAND PLATE S2 LOOK PLAN (docs/PLAN-LAND-PLATE.md, docs/ART-ONE-WORLD-LOOK.md BASEPLATE): the pure numbers of the studded plate under a gen 3
// land, no three.js here (plate3d.ts builds it). One stud lattice over the whole footprint (pitch 0.5: 2 x 2 studs a cell, centres at k * 0.5
// + 0.25), so the field texture, the rim studs and every later ring line up. The field texture holds SEAM_EVERY x SEAM_EVERY cells and its
// edges are the tile seams: every ring edge (REALM_PLATE_RING / 2 = 4 columns from the last) falls on one. The rim is RIM cells beyond the window.
import { REALM_PLATE_RING } from '@pixel-hotel/shared';

export const PLATE_LOOK = {
  /** Stud lattice pitch (units = blocks). */
  pitch: 0.5,
  /** Stud diameter and height. */
  studD: 0.3,
  studH: 0.06,
  /** Plate body thickness under the y 0 top (top at y = 1) and its edge bevel. */
  thick: 0.5,
  bevel: 0.06,
  /** Rim columns beyond the playable window on each side. */
  rim: 2,
  /** Seam every this many columns (a ring grows 4 a side). */
  seamEvery: REALM_PLATE_RING / 2,
  /** Real 3D studs on the rim (one InstancedMesh); beyond this the pitch doubles (ART-ONE-WORLD-LOOK: <= 400). */
  rimStudMax: 400,
  /** Field texture size (px) for one seam tile. */
  texPx: 256,
} as const;

export interface PlateWindow {
  x0: number;
  z0: number;
  size: number;
}

/** The plate's outer rectangle (window + rim), x1 / z1 exclusive. */
export function plateRect(w: PlateWindow): { x0: number; z0: number; x1: number; z1: number } {
  const r = PLATE_LOOK.rim;
  return { x0: w.x0 - r, z0: w.z0 - r, x1: w.x0 + w.size + r, z1: w.z0 + w.size + r };
}

/** Texture coordinates of a world point: one texture tile per seam square, its edges on multiples of seamEvery. */
export const plateUv = (x: number, z: number): [number, number] => [x / PLATE_LOOK.seamEvery, z / PLATE_LOOK.seamEvery];

/** The real rim studs: the outermost row of the stud lattice round the plate (pitch doubled while the count would pass rimStudMax). */
export function rimStudSpots(w: PlateWindow): { x: number; z: number }[] {
  const R = plateRect(w);
  const P = PLATE_LOOK.pitch;
  const m = Math.round((R.x1 - R.x0) / P); // lattice studs along one edge
  let k = 1;
  const keep = (i: number, kk: number): boolean => i % kk === 0 || i === m - 1;
  const count = (kk: number): number => {
    let n = 0;
    for (let i = 0; i < m; i++) if (keep(i, kk)) n++;
    return 4 * n - 4;
  };
  while (count(k) > PLATE_LOOK.rimStudMax) k *= 2;
  const at = (i: number): number => i * P + P / 2;
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < m; i++) {
    if (!keep(i, k)) continue;
    out.push({ x: R.x0 + at(i), z: R.z0 + P / 2 }, { x: R.x0 + at(i), z: R.z1 - P / 2 });
    if (i > 0 && i < m - 1) out.push({ x: R.x0 + P / 2, z: R.z0 + at(i) }, { x: R.x1 - P / 2, z: R.z0 + at(i) });
  }
  return out;
}

/** The top's quads: the window (field) and the eight rim pieces round it, inset by the bevel at the outer edge. */
export function topQuads(w: PlateWindow): { x0: number; z0: number; x1: number; z1: number; field: boolean }[] {
  const R = plateRect(w);
  const e = PLATE_LOOK.bevel;
  const xs = [R.x0 + e, w.x0, w.x0 + w.size, R.x1 - e];
  const zs = [R.z0 + e, w.z0, w.z0 + w.size, R.z1 - e];
  const out: { x0: number; z0: number; x1: number; z1: number; field: boolean }[] = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) out.push({ x0: xs[i]!, z0: zs[j]!, x1: xs[i + 1]!, z1: zs[j + 1]!, field: i === 1 && j === 1 });
  return out;
}

/** Soft cloud puffs under and round the plate (floating in the sky): `n` clouds of 3 puffs each, deterministic, below y 0. */
export function cloudSpots(w: PlateWindow, n = 9): { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] {
  const R = plateRect(w);
  const cx = (R.x0 + R.x1) / 2;
  const cz = (R.z0 + R.z1) / 2;
  const half = (R.x1 - R.x0) / 2;
  const out: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
  for (let i = 0; i < n; i++) {
    const h = (k: number): number => {
      const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const a = (i / n) * Math.PI * 2 + h(1) * 0.4;
    const r = half * (0.75 + h(2) * 0.55);
    const s = 2.4 + h(3) * 2.2;
    const x = cx + Math.cos(a) * r;
    const y = -2.5 - h(4) * 5;
    const z = cz + Math.sin(a) * r;
    // One cloud = a big middle puff and two smaller ones beside it (along the ring), flattened.
    out.push({ x, y, z, sx: s * 1.3, sy: s * 0.5, sz: s });
    for (const k of [-1, 1]) out.push({ x: x - Math.sin(a) * s * 0.9 * k, y: y - 0.3 + h(5 + k) * 0.6, z: z + Math.cos(a) * s * 0.9 * k, sx: s * 0.8, sy: s * 0.36, sz: s * 0.7 });
  }
  return out;
}
