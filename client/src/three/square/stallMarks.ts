// Where the smithy's living things are, in the stall's own frame (stallModels3d.ts builds on these numbers): the sparks, the fire, the smoke. No rules here.
import * as THREE from 'three';
import { getStall } from '@pixel-hotel/shared';

/** The smith's anvil in the stall's frame (its top is at 0.79; room/stationWork3d.ts townSparks strikes it). */
export const ANVIL = { x: 2.36, z: 1.82, top: 0.79 } as const;
/** Where a doll with the small hammer in its right hand would stand (the player itself works in the close look, FRONT), from the middle of the anvil (cells): the reach of people/pose3d.ts HAMMER_STRIKE (grip.test.ts). */
export const STAND = [0.65, -0.43] as const;
/** Which way it looks there (the way along the counter): the anvil lies before the hammer's shoulder, not before the face, so on the camera's side
 *  the blow is never behind the head or the arm. */
export const STAND_YAW = -1.25;
/** Where the player walks to for the forge, from the middle of the anvil (cells): before it, so the close look (station/forgeScene3d.ts) is one step on. */
export const FRONT = [-0.3, 0.75] as const;
/** The foot of the forge fire in the stall's frame: on the hearth's floor, inside the mouth (its front: MOUTH). */
export const FIRE = { x: 2.38, y: 0.83, z: 1.17 } as const;
export const MOUTH = 1.395;
/** What counts as a tap on the forge itself (stall's frame): the anvil and the stone body with the fire, not the counter or the smith beside it. */
export const FORGE_BOX = new THREE.Box3(new THREE.Vector3(2.0, 0, 0.45), new THREE.Vector3(2.85, 1.6, 2.1));
/** The top of the smith's chimney in the town: it smokes with the houses (townSmoke3d.ts). */
export function smithChimney(): { x: number; y: number; z: number; s: number }[] {
  const at = getStall('square_anvil')?.cell;
  return at ? [{ x: at.c + 2.38, y: 3.55, z: at.r + 0.88, s: 1.25 }] : [];
}

/** The forge's flames: how high a corner that stands `up` over the coals reaches now (its tips dance, its foot stays). Pure. */
export const flicker = (up: number, x: number, t: number): number => up * (1 + 0.16 * Math.sin(t * 9 + x * 31) + 0.1 * Math.sin(t * 14.3 + x * 53));
/** Is this corner (stall frame) a flame of the forge? */
export const inFire = (x: number, y: number, z: number): boolean => Math.abs(x - FIRE.x) < 0.26 && Math.abs(z - FIRE.z) < 0.06 && y > FIRE.y + 0.02 && y < FIRE.y + 0.4;
