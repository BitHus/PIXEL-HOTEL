// ARRIVAL VIEW outdoors (RUN 3D-1 #11): what the camera frames when the player walks into the farm or the lakeside, so the thing
// you came for is on screen at a readable zoom: the farm frames its soil beds (crops are not a few px), the lakeside frames the whole
// pond (it was mostly off the right edge). Always with a box round the own avatar. Other rooms: null (the camera just jumps to the
// avatar, as before). Pure picking of points; main.ts hands them to cameraRig.frame. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, cellCorners, isSoil, isSquareRoomId, LAKE_CELL, LAKE_COLS, LAKE_ROWS, squareScene, STALLS, stallOpen, stallRect, type Room } from '@pixel-hotel/shared';
import { U } from '../kit.ts';

/** Half the width (units) of the box kept round the own avatar, and its height. */
const AV_PAD = 0.8;
const AV_H = 2;
/** The castle square's first view keeps more room round you (TESTER 4 DEC DAY 3 #2). */
const SQUARE_AV_PAD = 2.4;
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

/** A stall with its awning and sign stands about this tall (units); the fountain's statue about three (TOWN MAP slice 1: the well became the fountain). */
const STALL_TOP = 2.2;
const FOUNTAIN_TOP = 2.9;

/** The castle square: the fountain and the two open stalls nearest the avatar (by their centres). */
function squarePoints(pts: THREE.Vector3[], at: { x: number; y: number }): void {
  const k = BUILD_CELL / U;
  const rects = STALLS.filter(stallOpen)
    .map((s) => stallRect(s.id)!)
    .sort((a, b) => Math.hypot(a.x + a.w / 2 - at.x, a.y + a.h / 2 - at.y) - Math.hypot(b.x + b.w / 2 - at.x, b.y + b.h / 2 - at.y))
    .slice(0, 2);
  for (const r of rects) {
    for (const [x, z] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]] as const) {
      pts.push(new THREE.Vector3(x / U, 0, z / U), new THREE.Vector3(x / U, STALL_TOP, z / U));
    }
  }
  const f = squareScene().items.find((i) => i.typeId === 'square_fountain');
  if (f) corners(pts, f.x / U - 2 * k, f.y / U - 4 * k, 4 * k, FOUNTAIN_TOP);
}

/** True when the arrival frame of `room` is the whole picture: no phone zoom-in to the avatar after it (the square shows its stalls). */
export function arrivalKeepsZoom(room: Room): boolean {
  return isSquareRoomId(room.id);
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
  } else if (isSquareRoomId(room.id)) {
    // TESTER 3 DEC EVENING #7 (ART-ONE-WORLD-LOOK Town): the square's first view shows the fountain and the two open stalls nearest you.
    squarePoints(pts, at);
  } else return null;
  if (pts.length === 0) return null;
  const x = at.x / U;
  const z = at.y / U;
  // TESTER 4 DEC DAY 3 #2: on the square the doll stood at the frame's very edge among the townsfolk (read as "not there"): a wider box keeps it in.
  const pad = isSquareRoomId(room.id) ? SQUARE_AV_PAD : AV_PAD;
  for (const [ox, oz] of [[-pad, -pad], [pad, pad], [-pad, pad], [pad, -pad]] as const) {
    pts.push(new THREE.Vector3(x + ox, 0, z + oz), new THREE.Vector3(x + ox, AV_H, z + oz));
  }
  return pts;
}
