// DOORS D5 (docs/PLAN-DOORS-14DEC.md 3 nr 4-5, 5): the door language on your land. The same light mat as every room door lies in front of
// the garden gate (sun-warm gold back to the tavern). The mine and the crypt have theirs in the wood (woods/parkWays3d.ts). Pure maths
// (tested); doorMats3d.matsMesh draws it.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { DOOR_GLOW, type DoorPlace } from '../room/doorLanguage.ts';
import type { DoorMat, MatSpec } from '../room/doorMats3d.ts';
import type { GatePlan } from './gardenGatePlan.ts';

const spec = (place: DoorPlace, w: number, depth: number, start: number, gap: number): MatSpec => ({
  w,
  depth,
  chevronStart: start,
  chevronGap: gap,
  color: new THREE.Color(hex(DOOR_GLOW[place])),
});

/** The light mat in front of the garden gate, on the doorstep, its chevrons pointing at the gate. */
export function gateMat(plan: GatePlan): DoorMat {
  const s = plan.side === 'south' ? 1 : -1;
  return { key: 'town', spec: spec('tavern', 1.1, 1.3, 0.25, 0.3), x: plan.door.x + 0.5, z: plan.door.z + 0.5 + s * 0.55, yaw: plan.awayYaw, ground: plan.doorstep.y };
}
