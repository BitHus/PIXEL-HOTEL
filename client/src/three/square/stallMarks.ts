// Where the market's living things are, each in its own stall's frame (stallModels3d.ts builds on these numbers): the smith's sparks, fire and smoke,
// and the lantern that throws a pool of light on the cobbles at night. No rules here.
import * as THREE from 'three';
import { getStall, type StallId } from '@pixel-hotel/shared';

/** The smith's anvil in the stall's frame (its top is at 0.79; room/stationWork3d.ts townSparks strikes it): the right front corner of the smithy. */
export const ANVIL = { x: 4.36, z: 3.82, top: 0.79 } as const;
/** Where the player's doll stands to hammer, from the middle of the anvil (cells): the reach of people/pose3d.ts HAMMER_STRIKE (grip.test.ts). */
export const STAND = [0.65, -0.43] as const;
/** Which way it looks there (the way along the counter): the anvil lies before the hammer's shoulder, not before the face, so on the camera's side
 *  the blow is never behind the head or the arm. */
export const STAND_YAW = -1.25;
/** The foot of the forge fire in the stall's frame: the front of the coals on the open hearth. */
export const FIRE = { x: 3.95, y: 0.86, z: 2.16 } as const;
/** What counts as a tap on the forge itself (stall's frame): the anvil and the hearth with the fire, not the tools or the smith beside it. */
export const FORGE_BOX = new THREE.Box3(new THREE.Vector3(3.4, 0, 1.6), new THREE.Vector3(4.95, 1.6, 4.1));
/** The top of the smith's chimney (stall's frame). */
export const CHIMNEY = { x: 3.95, y: 4.15, z: 1.3 } as const;
/** It smokes with the houses (townSmoke3d.ts). */
export function smithChimney(): { x: number; y: number; z: number; s: number }[] {
  const at = getStall('square_anvil')?.cell;
  return at ? [{ x: at.c + CHIMNEY.x, y: CHIMNEY.y + 0.1, z: at.r + CHIMNEY.z, s: 1.25 }] : [];
}

/** The forge's flames: how high a corner that stands `up` over the coals reaches now (its tips dance, its foot stays). Pure. */
export const flicker = (up: number, x: number, t: number): number => up * (1 + 0.16 * Math.sin(t * 9 + x * 31) + 0.1 * Math.sin(t * 14.3 + x * 53));
/** Is this corner (stall frame) a flame of the forge? */
export const inFire = (x: number, y: number, z: number): boolean => Math.abs(x - FIRE.x) < 0.34 && Math.abs(z - FIRE.z) < 0.06 && y > FIRE.y + 0.02 && y < FIRE.y + 0.5;

/** The hook of the lantern of a stall that has one (stall's frame). */
export const STALL_LAMPS: Readonly<Partial<Record<StallId, { x: number; y: number; z: number }>>> = {
  hoop_stave: { x: 1.02, y: 2.02, z: 0.5 },
  hook_kettle: { x: 3.8, y: 2.2, z: 1.72 },
  odd_shelf: { x: 0.02, y: 1.96, z: 1.66 },
  plank_peg: { x: 1.6, y: 1.84, z: 1.86 },
  loose_thread: { x: 4.3, y: 2.0, z: 3.06 },
  square_anvil: { x: 2.4, y: 1.95, z: 2.78 },
  tinker_rack: { x: 1.15, y: 1.6, z: 0.8 },
};
