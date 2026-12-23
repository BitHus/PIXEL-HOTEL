// DOORS D5 (docs/PLAN-DOORS-14DEC.md 3 nr 4-5, 5): the door language on your land. The same light mat as every room door lies in front of
// the garden gate (sun-warm gold back to the tavern) and of the mine mouth (ember orange); the crypt steps get the RUNE RING: a round
// ice-blue plate whose seven runes light in turn (doorMats3d ringTriangles). They lie on the cell you stand on to go through. Pure maths
// (tested); doorMats3d.matsMesh draws them as one mesh.
import * as THREE from 'three';
import type { ShaftEntrance } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { DOOR_GLOW, type DoorPlace } from '../room/doorLanguage.ts';
import type { DoorMat, MatSpec } from '../room/doorMats3d.ts';
import type { GatePlan } from './gardenGatePlan.ts';

/** The rune ring's plate (cells): it fits the stand cell. */
export const RING_D = 1;

const spec = (place: DoorPlace, w: number, depth: number, start: number, gap: number): MatSpec => ({
  w,
  depth,
  chevronStart: start,
  chevronGap: gap,
  color: new THREE.Color(hex(DOOR_GLOW[place])),
});

/** The mine mouth's light mat and the crypt steps' rune ring, each on its stand cell. */
export function shaftMats(e: ShaftEntrance): DoorMat[] {
  const { dx, dz } = e.face;
  return [
    // The mat starts at the opening's side of the cell and fans outward.
    { key: 'town', spec: spec('mine', 0.9, 1.2, 0.25, 0.28), x: e.mine.x + 0.5 - dx * 0.45, z: e.mine.z + 0.5 - dz * 0.45, yaw: Math.atan2(dx, dz), ground: e.mine.y },
    { key: 'town', shape: 'ring', spec: spec('crypt', RING_D, RING_D, 0, 0), x: e.crypt.x + 0.5 + dx * 0.08, z: e.crypt.z + 0.5 + dz * 0.08, yaw: 0, ground: e.crypt.y },
  ];
}

/** The light mat in front of the garden gate, on the doorstep, its chevrons pointing at the gate. */
export function gateMat(plan: GatePlan): DoorMat {
  const s = plan.side === 'south' ? 1 : -1;
  return { key: 'town', spec: spec('tavern', 1.1, 1.3, 0.25, 0.3), x: plan.door.x + 0.5, z: plan.door.z + 0.5 + s * 0.55, yaw: plan.awayYaw, ground: plan.doorstep.y };
}
