// THE TOWN'S PAINTED DOORS AND WINDOWS (29 Dec, owner: the house backs are bare). Pictures in the leaf atlas (art-src/blender/town_decals.py; lower right,
// under the bark): four doors in a stone arch and four windows with shutters, from the owner's own Meshy gate rack. The bake keeps the place in the atlas
// (userData.leafUv), so a painted window is 2 triangles and no draw call. The colours are the picture's own. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { plate } from './townPieces3d.ts';

type P = THREE.Object3D;
type V2 = readonly [number, number];
const WHITE = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
/** The atlas, in texels. */
const [AW, AH] = [1024, 1536];

/** The picture that goes with a shutter colour: oak, green, blue, red. */
const RED: readonly PaletteName[] = ['red', 'crimson', 'rust', 'rose', 'plum', 'orchid', 'clay'];
const GREEN: readonly PaletteName[] = ['green', 'forest', 'pine', 'lime'];
const BLUE: readonly PaletteName[] = ['navy', 'sky', 'cyan', 'slate', 'steel', 'dusk', 'night'];
export const pictureOf = (c: PaletteName): number => (GREEN.includes(c) ? 1 : BLUE.includes(c) ? 2 : RED.includes(c) ? 3 : 0);

/** A flat piece on the plane z with a part of the atlas on it: `pts` from the lower left, round against the clock, `at` = their texels. */
export function pictureFace(p: P, pts: readonly V2[], z: number, at: readonly V2[], tone?: THREE.Color): THREE.Mesh {
  const order = pts.slice(2).flatMap((_q, i) => [0, i + 1, i + 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => [pts[i]![0], pts[i]![1], z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(order.flatMap(() => [0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((i) => [at[i]![0] / AW, at[i]![1] / AH]), 2));
  const c = tone ?? new THREE.Color(1, 1, 1);
  g.setAttribute('color', new THREE.Float32BufferAttribute(order.flatMap(() => [c.r, c.g, c.b]), 3));
  const m = painted(new THREE.Mesh(g, WHITE), 'none');
  m.userData.leafUv = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A leaded window in a beam frame, a shutter hooked back on each side; (x, y) = the middle of its lower edge. 2 triangles, 6 when a lamp burns inside. */
export function pictureWindow(p: P, x: number, y: number, z: number, kind: number, lit: boolean, w = 0.92): void {
  const h = w * 0.75;
  const [u, v] = [512 + kind * 128, 1440];
  pictureFace(p, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], z, [[u + 0.5, v + 95.5], [u + 127.5, v + 95.5], [u + 127.5, v + 0.5], [u + 0.5, v + 0.5]]);
  // The lamp shines through the panes left and right of the painted bar.
  if (lit) for (const [a, b] of [[186, 249], [263, 326]] as const) plate(p, ((b - a) / 512) * w, (244 / 384) * h, mat('orange', 1.05), x + ((a + b) / 1024 - 0.5) * w, y + (60 / 384) * h, z + 0.008);
}

/** The outline of the arch in its picture (share of the width from the left, share of the height from the TOP). */
const ARCH: readonly V2[] = [[0, 1], [1, 1], [1, 0.4], [0.9, 0.18], [0.68, 0.035], [0.32, 0.035], [0.1, 0.18], [0, 0.4]];
/** A plank door in an arch of loose stones that stands `deep` out of the wall. 20 triangles. */
export function pictureDoor(p: P, x: number, z: number, kind: number, deep: number, w = 0.96): void {
  const h = w * 1.25;
  const [u, v] = [512 + kind * 128, 1280];
  const pts = ARCH.map(([a, b]): V2 => [x + (a - 0.5) * w, (1 - b) * h]);
  pictureFace(p, pts, z + deep, ARCH.map(([a, b]): V2 => [u + 0.5 + a * 127, v + 0.5 + b * 159]));
  // The side of the stones, all the way round.
  const pos: number[] = [];
  const nrm: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i]!, pts[(i + 1) % pts.length]!];
    const [nx, ny] = [b[1] - a[1], a[0] - b[0]];
    const l = Math.hypot(nx, ny);
    for (const [q, zz] of [[a, z + deep], [a, z], [b, z], [a, z + deep], [b, z], [b, z + deep]] as const) {
      pos.push(q[0], q[1], zz);
      nrm.push(nx / l, ny / l, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  const m = painted(new THREE.Mesh(g, STONE), 'stone');
  m.castShadow = true;
  p.add(m);
}
const STONE = new THREE.MeshStandardMaterial({ color: '#b9ac98', roughness: 0.95 });

/** Ivy: an uneven mass of pointed leaves (the leaf atlas' own), `w` wide and `h` high, climbing from the ground and leaning to `s`. 7 triangles. */
export function pictureIvy(p: P, x: number, z: number, w: number, h: number, s: 1 | -1, snow: boolean): void {
  const shape: readonly V2[] = [[-0.5, 0], [0.46, 0], [0.6, 0.34], [0.4, 0.62], [0.52, 0.86], [0.2, 1], [-0.16, 0.84], [-0.3, 0.5], [-0.58, 0.26]];
  const pts = shape.map(([a, b]): V2 => [x + s * a * w, b * h]);
  // The mirrored one runs the other way round.
  const list = s > 0 ? pts : [...pts].reverse();
  const at = shape.map(([a, b]): V2 => [384 + a * 128, 640 + 74 - b * 148]);
  pictureFace(p, list, z, s > 0 ? at : [...at].reverse(), snow ? new THREE.Color('#5f8f6a') : new THREE.Color('#63a344'));
}
