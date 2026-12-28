import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, floorStyleAt, rectInsideFloor, type Room } from '@pixel-hotel/shared';
import { tone } from './tones.ts';

// 24 DEC (sheets herberg-zaal, herberg-leven): the house rug of the tavern: a stepped border and one pale line.
// 28 DEC (owner: old tavern, less bright): walked-out madder, mud-brown border, undyed yarn; the shades of the faded wool in models/craft.ts.
// Cells of a tenth by an eighth unit; [colour, from u, from v, wide, long], each patch lies a hair over the one before.
const LONG = 39;
const BORDER = tone('#5b4a3e');
const YARN = tone('#a4947a');
const MADDER = tone('#73403a');
const WEAVE: readonly (readonly [THREE.Material, number, number, number, number])[] = [
  [BORDER, 1, 0, 17, LONG], [BORDER, 0, 3, 19, LONG - 6],
  [YARN, 2, 3, 15, LONG - 6], [YARN, 4, 1.5, 11, LONG - 3],
  [MADDER, 2.5, 3.5, 14, LONG - 7], [MADDER, 4.5, 2, 10, LONG - 4],
];

/** One flat weave through the threshold. Only use the plain mat when this returns false. */
export function buildEntryRunner(room: Room, stat: THREE.Group): boolean {
  if (room.kind !== 'shop' || room.shape !== 'square_shop' || room.floorStyle !== 'bare') return false;
  const x = doorX(room) / BUILD_CELL - 1;
  const z = doorY(room) / BUILD_CELL - 5;
  if (!rectInsideFloor(room, { x: x * BUILD_CELL, y: z * BUILD_CELL, w: 2 * BUILD_CELL, h: 5 * BUILD_CELL })) return false;
  for (let c = x; c < x + 2; c++) for (let r = z; r < z + 5; r++) {
    if (room.floorCells?.[c + ',' + r] !== undefined || floorStyleAt(room, c, r) !== 'bare') return false;
  }

  const plane = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
  WEAVE.forEach(([colour, u, v, wide, long], k) => {
    const mesh = new THREE.Mesh(plane, colour);
    mesh.scale.set(wide / 10, 1, long / 8);
    mesh.position.set(x + 0.05 + (u + wide / 2) / 10, 0.009 + k * 0.001, z + 0.05 + (v + long / 2) / 8);
    mesh.receiveShadow = true;
    stat.add(mesh);
  });
  return true;
}
