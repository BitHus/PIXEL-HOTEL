// ARRIVAL VIEW outdoors (RUN 3D-1 #11): what the camera frames when the player walks into the farm or the lakeside, so the thing
// you came for is on screen at a readable zoom: the farm frames its soil beds (crops are not a few px), the lakeside frames the whole
// pond (it was mostly off the right edge). Always with a box round the own avatar. Other rooms: null (the camera just jumps to the
// avatar, as before). Pure picking of points; main.ts hands them to cameraRig.frame. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, cellCorners, isSoil, LAKE_CELL, LAKE_COLS, LAKE_ROWS, type Room } from '@pixel-hotel/shared';
import { U } from '../kit.ts';

/** Half the width (units) of the box kept round the own avatar, and its height. */
const AV_PAD = 0.8;
const AV_H = 2;
/** The farm view never zooms out further than needed for the beds; its zoom cap is a bit closer than the tavern's. */
export const ARRIVAL_MAX_ZOOM = 1.3;
/** Terrain level from which a lake cell counts as part of the pond picture (1 = the sandy shore; lakeScene terrainColour). */
const POND_LEVEL = 1.2;

/** All four corners of a cell (units), on the ground and at height top (the view is turned: any corner can be the outermost). */
function corners(pts: THREE.Vector3[], x: number, z: number, k: number, top: number): void {
  for (const [a, b] of [[0, 0], [k, 0], [0, k], [k, k]] as const) {
    pts.push(new THREE.Vector3(x + a, 0, z + b));
    if (top > 0) pts.push(new THREE.Vector3(x + a, top, z + b));
  }
}

/** World points (units) to frame on arrival in `room`, or null to keep the plain jump to the avatar. `at` = the avatar (world px). */
export function arrivalPoints(room: Room, at: { x: number; y: number }): THREE.Vector3[] | null {
  const pts: THREE.Vector3[] = [];
  if (room.kind === 'farm') {
    const cols = Math.ceil(room.w / BUILD_CELL);
    const rows = Math.ceil(room.h / BUILD_CELL);
    const k = BUILD_CELL / U;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!isSoil(room, c, r)) continue;
        // A crop stands about one unit tall on its bed.
        corners(pts, c * k, r * k, k, 1);
      }
    }
  } else if (room.kind === 'lakeside') {
    const k = LAKE_CELL / U;
    for (let r = 0; r < LAKE_ROWS; r++) {
      for (let c = 0; c < LAKE_COLS; c++) {
        // Every cell the drawn pond touches (a corner at shore level or deeper: sand, shallow, deep), not only the strict water cells.
        if (Math.max(...cellCorners(c, r)) >= POND_LEVEL) corners(pts, c * k, r * k, k, 0);
      }
    }
  } else return null;
  if (pts.length === 0) return null;
  const x = at.x / U;
  const z = at.y / U;
  for (const [ox, oz] of [[-AV_PAD, -AV_PAD], [AV_PAD, AV_PAD], [-AV_PAD, AV_PAD], [AV_PAD, -AV_PAD]] as const) {
    pts.push(new THREE.Vector3(x + ox, 0, z + oz), new THREE.Vector3(x + ox, AV_H, z + oz));
  }
  return pts;
}
