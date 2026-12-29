// THE BACKS AND SIDES OF THE HOUSES (28 Dec audit: "bare walls with one little navy window"): what people keep behind their house, a few flat pieces each,
// on a face frame (+z looks out of the wall, x along it, y = 0 the ground) and never further than 0.6 out of the wall, inside the house's own cells.
// Cheap: ivy 7 triangles, a door with its step 28, a log pile 18, its lean-to 20, a barrel 15. Seeded by the house, so neighbours differ. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { painted } from '../nature/paint3d.ts';
import { pictureDoor, pictureIvy, pictureOf } from './townPictures3d.ts';
import { boxFaces, plate, poly, tint, tube, type Tone } from './townPieces3d.ts';

type P = THREE.Object3D;

/** The step before a back door: a worn block with a sloping front, closed at both ends. */
function step(p: P, x: number, z: number): void {
  const [t, h, a, b]: [Tone, number, number, number] = [tint('steel', 'silver', 0.5), 0.1, x - 0.4, x + 0.4];
  painted(poly(p, t, [[a, 0, z + 0.3], [b, 0, z + 0.3], [b, h, z + 0.2], [a, h, z + 0.2]], [0, 0.6, 0.8]), 'stone');
  painted(poly(p, t, [[a, h, z + 0.2], [b, h, z + 0.2], [b, h, z], [a, h, z]], [0, 1, 0]), 'stone');
  for (const [u, s] of [[a, -1], [b, 1]] as const) painted(poly(p, t, [[u, 0, z], [u, 0, z + 0.3], [u, h, z + 0.2], [u, h, z]], [s, 0, 0]), 'stone');
}

/** A lean-to against the wall over the logs: two posts, a board roof with a dark edge (snow on it in winter). */
function leanTo(p: P, x: number, z: number, w: number, snow: boolean): void {
  const [hi, lo, out] = [1.12, 0.86, 0.5];
  const [a, b] = [x - w / 2, x + w / 2];
  const wood = tint('walnut', 'oak', 0.5);
  for (const u of [a + 0.06, b - 0.06]) painted(boxFaces(p, 0.07, lo, 0.07, wood, u, 0, z + out - 0.08, [0, 1, 4]), 'planks');
  painted(poly(p, snow ? 'white' : tint('oak', 'steel', 0.3), [[a, lo, z + out], [b, lo, z + out], [b, hi, z], [a, hi, z]], [0, 1, 0.5]), snow ? 'snow' : 'planks');
  painted(poly(p, wood, [[a, lo - 0.07, z + out], [b, lo - 0.07, z + out], [b, lo, z + out], [a, lo, z + out]], [0, 0, 1]), 'planks');
  for (const [u, s] of [[a, -1], [b, 1]] as const) painted(poly(p, wood, [[u, lo - 0.07, z + out], [u, lo, z + out], [u, hi, z], [u, hi - 0.07, z]], [s, 0, 0]), 'planks');
}

/** Split logs under a board, their pale cut ends to the lane. */
function logs(p: P, x: number, z: number, w: number, snow: boolean): void {
  painted(boxFaces(p, w, 0.44, 0.17, tint('walnut', 'oak', 0.4), x, 0, z + 0.085, [0, 1, 4]), 'planks');
  const n = 3;
  for (let r = 0; r < 2; r++) for (let i = 0; i < n - r; i++) {
    const [cx, cy, q] = [x - w / 2 + 0.15 + ((i + r / 2) * w) / n, 0.13 + r * 0.2, i * 1.3 + r];
    const at = (k: number): readonly [number, number, number] => [cx + Math.sin(q + k * 1.571) * 0.12, cy + Math.cos(q + k * 1.571) * 0.12, z + 0.178];
    painted(poly(p, (i + r) % 3 === 1 ? tint('tan', 'oak', 0.3) : tint('sand', 'tan', 0.55), [at(0), at(1), at(2), at(3)], [0, 0, 1]), 'none');
  }
  const top = painted(plate(p, w + 0.14, 0.26, snow ? 'white' : tint('oak', 'steel', 0.35), x, 0.49, z + 0.1, 'y'), snow ? 'snow' : 'planks');
  top.rotation.x = 0.16;
}

/** A rain barrel with two hoops under a spout that comes down the wall. */
function rainBarrel(p: P, x: number, z: number, top: number, snow: boolean): void {
  painted(tube(p, 0.135, 0.135, 0.5, 'oak', x, 0, z + 0.06, 5), 'planks');
  const lid = new THREE.Mesh(new THREE.CircleGeometry(0.13, 5).rotateX(-Math.PI / 2), tint(snow ? 'white' : 'navy', snow ? null : 'steel', 0.3));
  lid.position.set(x, 0.47, z + 0.06);
  p.add(painted(lid, 'none'));
  plate(p, 0.07, top - 0.56, tint('slate', 'steel', 0.4), x, 0.56, z + 0.03);
}

/** What stands against the back wall `len` long: the back door, the logs or the rain barrel, ivy up a corner. `foot` = the height of the stone foot that
 * stands out of the wall (0 = none). */
export function backLife(p: P, o: { len: number; z: number; wallH: number; seed: number; foot: number; door: PaletteName; snow: boolean }): void {
  const { len, z, seed } = o;
  const out = z + (o.foot > 0 ? 0.075 : 0); // what stands on the ground stands before the foot
  const s = seed % 2 ? 1 : -1;
  const edge = len / 2 - 0.3;
  pictureDoor(p, s * len * 0.12, z, pictureOf(o.door), o.foot > 0 ? 0.11 : 0.05);
  step(p, s * len * 0.12, z + (o.foot > 0 ? 0.11 : 0.05));
  const x = -s * (edge - 0.42);
  if (len > 2.6 && seed % 4 !== 1) {
    logs(p, x, out, 0.84, o.snow);
    if (seed % 2 === 0 && o.wallH > 1.25 && o.wallH < 3 && len < 5) leanTo(p, x, z, 1.12, o.snow);
  } else rainBarrel(p, -s * (edge - 0.06), out, Math.min(o.wallH - 0.2, 2.2), o.snow);
  if (seed % 3 !== 0 && len < 5) pictureIvy(p, s * (edge + 0.02), out + 0.01, 0.66, Math.min(o.wallH * 0.86, 1.9), s > 0 ? -1 : 1, o.snow);
}
