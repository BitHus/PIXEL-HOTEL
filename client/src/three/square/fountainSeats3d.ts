// SQ1 PLAZA DRESS: the plaza's SEATS in the square's taps (square3d.ts): the fountain's sit rim and the plaza benches. The seats are the
// shared seat rule's: four square_rim pieces (2 seats each, facing out, lying on the 6 x 6 fountain and blocking nothing) and six
// square_bench pieces (2 seats each, facing the water) of the data (stalls.json square.items); both are BAKED with the town, so there is
// no mesh to pick: a tap is tested against their boxes here. The public guard plans the walk and the seat (planSit on the square's grid).
// Here only: which piece a tap means (the nearest box along the ray; on the fountain, the rim seat nearest the point where the ray enters)
// and the seat height the doll sits at. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, footprintRect, fountainRect, seatSpots, squareLookup, type CellRect, type Point, type SquareScene } from '@pixel-hotel/shared';
import { FOUNTAIN_RIM, PLAZA_BENCH_SEAT_Y } from './fountain3d.ts';

/** How high a doll sits on the rim (world units): the rim's top and a little more. Play test 28 Dec: a doll in a coat folds its legs under it,
 *  so on the rim's own height, in the snow, it looked sunk into the stone (the seats lie at the outer edge now too, stalls.json). */
export const RIM_SEAT_Y = FOUNTAIN_RIM.top + 0.08;
/** The fountain's tap shape: the low basin box and the middle column box (bowls and statue): a ray past it to a stall is not taken. */
const BASIN_TOP = 0.7;
const MIDDLE_R = 1.4;
const STATUE_R = 1.1;
const FOUNTAIN_TOP = 4.2;
/** A bench's tap box reaches over its back. */
const BENCH_TOP = 0.95;

const box = new THREE.Box3();
const hit = new THREE.Vector3();
/** The fountain's footprint (data: read once; fountainRect builds the square scene). */
let rect: CellRect | null | undefined;

/** Where the ray enters a box (world units) and how far along the ray, or null. */
function enter(ray: THREE.Raycaster, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): { p: THREE.Vector3; d: number } | null {
  box.min.set(x0, y0, z0);
  box.max.set(x1, y1, z1);
  const at = ray.ray.intersectBox(box, hit);
  return at ? { p: at.clone(), d: at.distanceTo(ray.ray.origin) } : null;
}

/** Where the ray enters the fountain (its basin box, else its middle column box), or null. */
function fountainHit(ray: THREE.Raycaster): { p: THREE.Vector3; d: number } | null {
  if (rect === undefined) rect = fountainRect();
  const f = rect;
  if (!f) return null;
  const low = enter(ray, f.c, 0, f.r, f.c + f.w, BASIN_TOP, f.r + f.h);
  if (low) return low;
  const x = f.c + f.w / 2;
  const z = f.r + f.h / 2;
  return enter(ray, x - MIDDLE_R, 0, z - MIDDLE_R, x + MIDDLE_R, FOUNTAIN_TOP, z + MIDDLE_R);
}

/** True when the ray hits the fountain or a plaza bench (a real hit: the square claims the tap). */
export function hitsPlazaSeat(ray: THREE.Raycaster, scene: SquareScene): boolean {
  return seatTap(ray, scene) !== null;
}

/** The seat piece a tap means, the tap point to hand the seat rule (it takes the free seat nearest it) and the doll's seat height, or null. */
export function seatTap(ray: THREE.Raycaster, scene: SquareScene): { uid: number; tap: Point; seatY: number } | null {
  let best: { uid: number; tap: Point; seatY: number; d: number } | null = null;
  for (const item of scene.items) {
    if (item.typeId !== 'square_bench') continue;
    const fp = footprintRect(item, squareLookup(item.typeId));
    const h = enter(ray, fp.x / BUILD_CELL, 0, fp.y / BUILD_CELL, (fp.x + fp.w) / BUILD_CELL, BENCH_TOP, (fp.y + fp.h) / BUILD_CELL);
    if (h && (!best || h.d < best.d)) best = { uid: item.uid, tap: { x: h.p.x * BUILD_CELL, y: h.p.z * BUILD_CELL }, seatY: PLAZA_BENCH_SEAT_Y, d: h.d };
  }
  const fh = fountainHit(ray);
  if (fh && (!best || fh.d < best.d)) {
    const tap = { x: fh.p.x * BUILD_CELL, y: fh.p.z * BUILD_CELL };
    let near: { uid: number; d: number } | null = null;
    for (const item of scene.items) {
      if (item.typeId !== 'square_rim') continue;
      for (const s of seatSpots(item, squareLookup(item.typeId))) {
        const d = Math.hypot(s.x - tap.x, s.y - tap.y);
        if (!near || d < near.d) near = { uid: item.uid, d };
      }
    }
    if (near) best = { uid: near.uid, tap, seatY: RIM_SEAT_Y, d: fh.d };
  }
  return best ? { uid: best.uid, tap: best.tap, seatY: best.seatY } : null;
}

/** JOYS D5 A WISH: the point a tap means on the fountain's WATER or its statue (world units), or null (the rim is for sitting). */
export function wishSpot(ray: THREE.Raycaster): { x: number; y: number; z: number } | null {
  if (rect === undefined) rect = fountainRect();
  const f = rect;
  if (!f) return null;
  const x = f.c + f.w / 2;
  const z = f.r + f.h / 2;
  const statue = enter(ray, x - STATUE_R, BASIN_TOP, z - STATUE_R, x + STATUE_R, FOUNTAIN_TOP, z + STATUE_R);
  if (statue) return { x: statue.p.x, y: statue.p.y, z: statue.p.z };
  const { origin, direction } = ray.ray;
  if (direction.y >= 0) return null;
  const t = (FOUNTAIN_RIM.top - origin.y) / direction.y;
  const px = origin.x + direction.x * t;
  const pz = origin.z + direction.z * t;
  return Math.hypot(px - x, pz - z) < FOUNTAIN_RIM.inner ? { x: px, y: FOUNTAIN_RIM.top, z: pz } : null;
}
