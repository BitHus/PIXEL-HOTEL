// THE FLOWER BEDS before the castle gate (29 Dec 2026; the owner: the old plank squares with green cones "look extremely old"). A low wall of cut
// stone, dark soil, and leafy bushes shoulder to shoulder: tall ones along the middle, low ones round them, so it is full from every side. Each
// bush carries flowers of one colour, as somebody planted them. Out of the town's own leaf kit (nature/), baked with the town: no draw call more.
// About 330 triangles for a bed of 3 x 2 cells (the pickets and cones it replaces: about 310).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { leafTone, leafyDome, type Soup } from '../nature/foliage.ts';
import { addSoup, openFlowers, shade, type Flower } from '../nature/plants3d.ts';
import { painted } from '../nature/paint3d.ts';
import { natureLook } from './townNature3d.ts';
import { plate, poly, type V3 } from './townPieces3d.ts';
import { seasonTint, townSeason } from './townSeason3d.ts';

/** Summer's planting: cool colours and red beside each other, one yellow among them. */
const SUMMER: readonly PaletteName[] = ['red', 'white', 'orchid', 'rose', 'magenta', 'butter'];
const WALL = 0.2;
const HIGH = 0.26;

/** The wall round the bed: outside, a worn slanting rim and the top (the soil comes up to it); mitred at the corners. */
function stoneRim(p: THREE.Object3D, w: number, d: number): void {
  const ring = (grow: number, y: number): V3[] => ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([sx, sz]) => [sx * (w / 2 + grow), y, sz * (d / 2 + grow)]);
  const rows = [ring(0, 0), ring(0, HIGH - 0.05), ring(-0.05, HIGH), ring(-WALL, HIGH)];
  const outward = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]] as const;
  for (let r = 0; r < rows.length - 1; r++)
    outward.forEach(([ox, , oz], i) => {
      const k = (i + 1) % 4;
      const [a, b] = [rows[r]!, rows[r + 1]!];
      painted(poly(p, 'steel', [a[i]!, a[k]!, b[k]!, b[i]!], [ox, r, oz]), 'stone');
    });
}

/** A bed of cw x cd cells with its middle on (x, z). Under snow: the wall, a white blanket and a few snowed-in bushes. */
export function flowerBed(to: THREE.Object3D, x: number, z: number, cw: number, cd: number, seed: number, snow = false): void {
  const p = new THREE.Group();
  p.position.set(x, 0, z);
  to.add(p);
  const [w, d] = [cw - 0.12, cd - 0.12];
  stoneRim(p, w, d);
  const [iw, id] = [w - WALL * 2, d - WALL * 2];
  const soil = HIGH - 0.02;
  painted(plate(p, iw, id, snow ? 'white' : new THREE.MeshStandardMaterial({ color: shade('walnut', 'outline', 0.35) }), 0, soil, 0, 'y'), 'none');
  const look = natureLook(snow);
  const leaf = look.leaf ?? ((k: PaletteName): PaletteName => k);
  const tones = [leafTone(leaf('green'), leaf('lime'), leaf('lime')), leafTone(leaf('forest'), leaf('green'), leaf('lime'))] as const;
  const blooms = townSeason() === 'summer' ? SUMMER : seasonTint().blooms;
  const leaves: Soup = { pos: [], nrm: [], col: [] };
  const flowers: Flower[] = [];
  const plant = (px: number, pz: number, r: number, h: number, k: number, n: number): void => {
    const yaw = hash2(k, seed, 3) * 6;
    leafyDome(leaves, px, soil, pz, r, h, yaw, tones[k % 2]!, true, snow, true);
    if (snow) return;
    const colour = blooms[(seed + k) % blooms.length]!;
    // The first in the middle of the crown, the others in a ring down its sides.
    for (let i = 0; i < n; i++) {
      const a = yaw + (i * Math.PI * 2) / Math.max(1, n - 1);
      const s = i === 0 ? 0.12 : 0.78 + hash2(i, k, seed) * 0.12;
      flowers.push({ x: px + Math.cos(a) * r * s, y: soil + h * Math.sqrt(1 - s * s) + 0.035, z: pz + Math.sin(a) * r * s, r: 0.12 + hash2(k, i, seed) * 0.025, colour, away: a });
    }
  };
  // Narrow bed: one row. Wide bed: tall bushes along the middle, low ones along both long sides between them.
  const cols = Math.max(2, Math.round(iw / 0.85));
  const wide = id > 1;
  let k = 0;
  for (let i = 0; i < cols; i++) {
    const px = ((i + 0.5) / cols - 0.5) * iw;
    if (snow && i % 2) continue;
    plant(px, wide ? (hash2(i, seed, 7) - 0.5) * 0.12 : 0, Math.min(0.44, id * 0.52), wide ? 0.5 : 0.36, k++, 6);
  }
  if (wide)
    for (const s of [1, -1])
      for (let i = 0; i < cols - 1; i++) plant(((i + 1) / cols - 0.5) * iw * 1.12, s * (id / 2 - 0.31), 0.36, 0.3, k++, s > 0 ? 4 : 2); // fewer on the castle's side
  addSoup(p, leaves);
  if (flowers.length) openFlowers(p, flowers);
}
