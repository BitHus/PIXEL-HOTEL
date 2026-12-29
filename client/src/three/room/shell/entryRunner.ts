import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, floorStyleAt, rectInsideFloor, type Room } from '@pixel-hotel/shared';
import { tone } from './tones.ts';

// 24 DEC (sheets herberg-zaal, herberg-leven): the house rug of the tavern: a stepped border and one pale line.
// 28 DEC (owner: old tavern, less bright): deep madder, a dull blue border, undyed yarn: darker than before, not brown.
// Cells of a tenth by an eighth unit; [colour, from u, from v, wide, long], each patch lies a hair over the one before.
const LONG = 39;
const BORDER = tone('#34486a');
const YARN = tone('#c0ad8a');
const MADDER = tone('#8a2f35');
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

/** The same weave on out of the front door: over the sill, down the two steps (outerDoor.ts buildOuterStep) and a stretch onto the path.
 * cx, z = the doorway's middle on the wall line; +z = outside. */
export function buildDoorRunner(stat: THREE.Object3D, cx: number, z: number): void {
  const lay = (colour: THREE.Material, wide: number, up: number, z0: number, z1: number, y0: number, y1: number): void => {
    const flat = y0 === y1;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, flat ? z1 - z0 : y0 - y1), colour);
    if (flat) m.rotation.x = -Math.PI / 2;
    m.position.set(cx, (y0 + y1) / 2 + (flat ? up : 0), (z0 + z1) / 2 + (flat ? 0 : up));
    m.receiveShadow = true;
    stat.add(m);
  };
  // [from z, to z, from y, to y]: flat pieces and the drops over the nose of each step.
  const way = [[0, 0.205, 0.022, 0.022], [0.205, 0.205, 0.022, -0.018], [0.205, 0.535, -0.018, -0.018], [0.535, 0.535, -0.018, -0.326], [0.535, 0.865, -0.326, -0.326], [0.865, 0.865, -0.326, -0.625], [0.865, 2.15, -0.625, -0.625]] as const;
  for (const [z0, z1, y0, y1] of way) {
    const end = z1 > 2;
    lay(BORDER, 1.3, 0, z + z0, z + z1, y0, y1);
    lay(YARN, 1.08, 0.004, z + z0, z + z1 - (end ? 0.12 : 0), y0, y1);
    lay(MADDER, 0.98, 0.008, z + z0, z + z1 - (end ? 0.17 : 0), y0, y1);
  }
}
