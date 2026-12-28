// THE BACKS AND SIDES OF THE HOUSES (28 Dec audit: "bare walls with one little navy window"): what people keep behind their house, a few flat pieces each,
// on a face frame (+z looks out of the wall, x along it, y = 0 the ground) and never further than 0.2 out of the wall, inside the house's own cells.
// Cheap: ivy 6 triangles, a door 10, a log pile 18, a barrel 15. Seeded by the house, so neighbours differ. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { painted } from '../nature/paint3d.ts';
import { boxFaces, plate, poly, tint, tube, type Tone } from './townPieces3d.ts';

type P = THREE.Object3D;

/** Ivy that climbs from the ground: one uneven mass of leaves with a lighter one over it. `s` = the side it leans to. */
function ivy(p: P, x: number, z: number, w: number, h: number, s: 1 | -1, snow: boolean): void {
  const [a, b]: Tone[] = snow ? [tint('forest', 'steel', 0.25), tint('green', 'steel', 0.3)] : [tint('green', 'forest', 0.45), tint('green', 'lime', 0.3)];
  const leaf = (tone: Tone, pts: readonly (readonly [number, number])[], dz: number): void => void painted(poly(p, tone, pts.map(([u, v]) => [x + s * u * w, v * h, z + dz] as const), [0, 0, 1]), 'leaves');
  leaf(a!, [[-0.6, 0], [0.62, 0], [0.66, 0.62], [0.42, 0.94], [0.02, 1], [-0.42, 0.7]], 0.012);
  leaf(b!, [[-0.4, 0.1], [0.3, 0.04], [0.36, 0.5], [-0.2, 0.62]], 0.024);
}

/** A plank back door: a frame, boards, a step as high as the house's stone foot. */
function backDoor(p: P, x: number, z: number, y0: number, wood: Tone, timber: Tone): void {
  plate(p, 0.72, 1.04, timber, x, y0, z + 0.004);
  painted(plate(p, 0.58, 0.97, wood, x, y0, z + 0.014), 'planks');
  // The step: a worn block with a sloping front, closed at both ends.
  const [t, h, a, b]: [Tone, number, number, number] = [tint('steel', 'silver', 0.5), y0 + 0.02, x - 0.43, x + 0.43];
  painted(poly(p, t, [[a, 0, z + 0.3], [b, 0, z + 0.3], [b, h, z + 0.12], [a, h, z + 0.12]], [0, 0.5, 0.86]), 'stone');
  painted(poly(p, t, [[a, h, z + 0.12], [b, h, z + 0.12], [b, h, z], [a, h, z]], [0, 1, 0]), 'stone');
  for (const [u, s] of [[a, -1], [b, 1]] as const) painted(poly(p, t, [[u, 0, z], [u, 0, z + 0.3], [u, h, z + 0.06]], [s, 0, 0]), 'stone');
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
export function backLife(p: P, o: { len: number; z: number; wallH: number; seed: number; foot: number; door: PaletteName; timber: PaletteName; snow: boolean }): void {
  const { len, z, seed } = o;
  const out = z + (o.foot > 0 ? 0.075 : 0); // what stands on the ground stands before the foot
  const s = seed % 2 ? 1 : -1;
  const edge = len / 2 - 0.3;
  backDoor(p, s * len * 0.14, z, Math.max(0.06, o.foot), tint(o.door, 'walnut', 0.45), o.timber);
  if (len > 2.6 && seed % 4 !== 1) logs(p, -s * (edge - 0.42), out, 0.84, o.snow);
  else rainBarrel(p, -s * (edge - 0.06), out, Math.min(o.wallH - 0.2, 2.2), o.snow);
  if (seed % 4 === 0) ivy(p, s * (edge - 0.1), out, 0.62, Math.min(o.wallH * 0.82, 1.7), s > 0 ? -1 : 1, o.snow);
}
