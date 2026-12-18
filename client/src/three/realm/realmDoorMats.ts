// DOORS D5 (docs/PLAN-DOORS-14DEC.md 3 nr 4-5, 5): the door language on your land. The same light mat as every room door lies in front of
// the tavern front's door (sun-warm gold back to the tavern) and over the rails out of the shaft house's mine door (ember orange); the crypt
// door gets the RUNE RING: a round ice-blue plate whose seven runes light in turn (doorMats3d ringTriangles), framed by seven standing stones
// (shaftHouse3d). Where they lie is pure maths here (tested); doorMats3d.matsMesh draws them as one mesh.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { DOOR_GLOW, type DoorPlace } from '../room/doorLanguage.ts';
import type { DoorMat, MatSpec } from '../room/doorMats3d.ts';
import type { FrontPlan } from './tavernFrontPlan.ts';
import { FACES, type ShaftPlan } from './shaftHousePlan.ts';

/** The rune ring: its plate's diameter and how far its middle stands out from the hut wall (cells). */
export const RING_D = 1.15;
export const RING_OUT = 0.72;
/** The standing stones round the plate: how many and on what radius (cells). */
export const RING_STONES = 7;
export const RING_STONE_R = 0.66;
/** The mine mat lies just over the rail sleepers (their tops stand 0.05 over the ground). */
export const MINE_MAT_LIFT = 0.015;
/** The tavern front's stone step slab reaches this far out from the plot edge (tavernFront3d: hd + 0.3 +- 0.35). */
export const FRONT_STEP = 0.65;

const spec = (place: DoorPlace, w: number, depth: number, start: number, gap: number): MatSpec => ({
  w,
  depth,
  chevronStart: start,
  chevronGap: gap,
  color: new THREE.Color(hex(DOOR_GLOW[place])),
});

/** Turns a point of the hut's own frame (mine door facing +z, centred on the plot) into world cells. */
export function hutToWorld(plan: ShaftPlan, x: number, z: number): { x: number; z: number } {
  const yaw = FACES[plan.mineFace].yaw;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const cx = plan.plot.x0 + plan.plot.w / 2;
  const cz = plan.plot.z0 + plan.plot.d / 2;
  return { x: cx + x * c + z * s, z: cz - x * s + z * c };
}

/** The crypt side's frame inside the hut frame: built facing +z, turned by cryptSide * PI / 2 (as shaftHouse3d turns the crypt door). */
export function cryptToHut(plan: ShaftPlan, x: number, z: number): { x: number; z: number } {
  const a = (plan.cryptSide * Math.PI) / 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: x * c + z * s, z: -x * s + z * c };
}

/** The middle of the rune ring (world cells). */
export function ringMiddle(plan: ShaftPlan): { x: number; z: number } {
  const h = cryptToHut(plan, 0, plan.plot.d / 2 + RING_OUT);
  return hutToWorld(plan, h.x, h.z);
}

/** The mine door's light mat and the crypt door's rune ring on the hut's ground. */
export function shaftMats(plan: ShaftPlan): DoorMat[] {
  const hd = plan.plot.d / 2;
  const yaw = FACES[plan.mineFace].yaw;
  const mine = hutToWorld(plan, 0, hd);
  const ring = ringMiddle(plan);
  return [
    { key: 'town', spec: spec('mine', 1.1, 1.35, 0.25, 0.3), x: mine.x, z: mine.z, yaw, ground: plan.baseY + MINE_MAT_LIFT },
    { key: 'town', shape: 'ring', spec: spec('crypt', RING_D, RING_D, 0, 0), x: ring.x, z: ring.z, yaw: 0, ground: plan.baseY },
  ];
}

/** The light mat in front of the tavern front's lit door (the land's door back to the tavern), its chevrons pointing at the door. */
export function frontMat(plan: FrontPlan): DoorMat {
  // Where tavernFront3d DRAWS the door: built facing +z at local x doorLocalX, turned PI for a north front, on the plot centre. The mat
  // starts at the outer edge of the stone step slab (FRONT_STEP out from the plot edge) and lies on the doorstep beyond it.
  const s = plan.side === 'south' ? 1 : -1;
  const cx = plan.plot.x0 + plan.plot.w / 2;
  const cz = plan.plot.z0 + plan.plot.d / 2;
  return {
    key: 'town',
    spec: spec('tavern', 1.2, 1.35, 0.25, 0.3),
    x: cx + s * plan.doorLocalX,
    z: cz + s * (plan.plot.d / 2 + FRONT_STEP),
    yaw: s > 0 ? 0 : Math.PI,
    ground: plan.baseY,
  };
}
