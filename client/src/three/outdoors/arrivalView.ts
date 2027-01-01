// ARRIVAL VIEW outdoors (RUN 3D-1 #11): what the camera frames when the player walks into the farm or the lakeside, so the thing
// you came for is on screen at a readable zoom: the farm frames its soil beds (crops are not a few px), the lakeside frames the whole
// pond (it was mostly off the right edge). Always with a box round the own avatar. Other rooms: null (the camera just jumps to the
// avatar, as before). Pure picking of points; main.ts hands them to cameraRig.frame. No rules here.
import * as THREE from 'three';
import {
  BUILD_CELL, buildingCols, cellCorners, isCarnivalRoomId, isSoil, isSquareRoomId, LAKE_CELL, LAKE_COLS, LAKE_ROWS, SQUARE_H, SQUARE_W, SQUARE_ZOOM_RING_CELLS, squareArrival, squareArrivalSpots, squareScene, squareTavernArrival, squareTavernDoorSpot, TOWN,
  type Room,
} from '@pixel-hotel/shared';
import type { CameraRig } from '../core/cameraRig.ts';
import { FREE_BOTTOM, freeArea, type FreeArea } from '../core/freeArea.ts';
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

/** The fountain's statue stands about three units (TOWN MAP slice 1: the well became the fountain; SQ1: two tiers). */
const FOUNTAIN_TOP = 2.9;
/** SQ2: the castle front at the north wall: this many cells either side of the north exit, this tall (units). SQ4: 9 = the
 * gatehouse and drum towers stand about 8.8 tall and the keep rises behind them: the taller frame pushes the view north (on a phone at the zoom
 * floor you go to the bottom of the free area and the gate with its portcullis shows at the top; 6 and 12 both showed less of it). */
const CASTLE_HALF_CELLS = 3;
const CASTLE_TOP = 9;

/**
 * SQ2 FIRST VIEW (owner question SQ-Q1 open: the plan's recommendation, look north): arriving by the arch the camera looks straight up
 * Gate street (yaw 0: the camera south of the avatar), the fountain in the middle and the castle front at the top. The compass goes back
 * to this view while on the square (cameraRig setHomeYaw).
 */
export const SQUARE_ARRIVAL_YAW = 0;

/**
 * FIRST MINUTE 23 DEC (comparison with other games: the first view of the day did not show your tavern): on an upright phone the arch view
 * turns toward YOUR TAVERN'S DOOR, a little less than all the way, so you stand in the middle, the lit door is up the street and the castle
 * front still closes the picture. A wide screen shows both with the plain north view.
 */
const DOOR_LEAN = 0.12;
export const SQUARE_PHONE_YAW = ((): number => {
  const a = squareArrival();
  const d = squareTavernDoorSpot();
  return -Math.atan2(d.x - a.x / BUILD_CELL, a.y / BUILD_CELL - d.z) + DOOR_LEAN;
})();
/** The square's own first view on this screen (the compass goes back to it). */
export const squareHomeYaw = (portrait: boolean): number => (portrait ? SQUARE_PHONE_YAW : SQUARE_ARRIVAL_YAW);

/** SQ2 MIN ZOOM (S-21): on the square the screen spans at most the town's longer side + SQUARE_ZOOM_RING_CELLS on each side (units). */
export function squareZoomSpan(): number {
  return ((Math.max(SQUARE_W, SQUARE_H) + 2 * SQUARE_ZOOM_RING_CELLS) * BUILD_CELL) / U;
}

/** You stand where your tavern's door lets you out. */
export const outOfTavern = (at: { x: number; y: number }): boolean => Math.hypot(squareTavernArrival().x - at.x, squareTavernArrival().y - at.y) < BUILD_CELL / 2;

/** SQ2: the yaw for this arrival: the square's first view when the avatar came in by the arch (on one of the arrival spots), else null (keep the yaw).
 *  26 DEC: on an upright phone also out of your tavern: the tavern's own turned view came along and the barrel stall hid Maud's dog corner. */
export function squareArrivalYaw(room: Room, at: { x: number; y: number }, portrait = false): number | null {
  if (!isSquareRoomId(room.id)) return null;
  return (portrait && outOfTavern(at)) || squareArrivalSpots().some((p) => Math.hypot(p.x - at.x, p.y - at.y) < BUILD_CELL / 2) ? squareHomeYaw(portrait) : null;
}

/** The castle square: the fountain (whole footprint, statue height) and, unless `essential`, the castle front at the north exit. */
function squarePoints(pts: THREE.Vector3[], essential: boolean): void {
  const k = BUILD_CELL / U;
  const f = squareScene().items.find((i) => i.typeId === 'square_fountain');
  if (f) {
    // A square footprint (6 x 6 since SQ1); the anchor is the bottom centre.
    const fw = buildingCols(f.typeId) || 4;
    corners(pts, f.x / U - (fw / 2) * k, f.y / U - fw * k, fw * k, FOUNTAIN_TOP);
  }
  if (essential) return;
  const north = TOWN.exits.find((e) => e.id === 'north');
  if (!north) return;
  for (const dc of [-CASTLE_HALF_CELLS, CASTLE_HALF_CELLS + 1]) {
    const x = (north.col + dc) * k;
    pts.push(new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, CASTLE_TOP, 0));
  }
}

/** KERMIS 25 DEC: onto the fair the camera looks up the main path (east, a little north): you in front, the big striped tent at its end. */
export const CARNIVAL_ARRIVAL_YAW = -1.47;
/** The part of the big tent the arrival frames (units): its middle, half its width, its height (carnival/carnivalTents3d.ts BIG_TENT). */
const FAIR_TENT = { x: 25.5, z: 7, half: 2, top: 4.3 } as const;

/** L2e: an arrival within this many cells of the west or east town edge is a side-road arrival (the park's road, the carnival's). */
export const SQUARE_SIDE_ARRIVAL_CELLS = 5;
/** L2e: how far into town (cells) the side-road frame looks. */
const SIDE_AHEAD_CELLS = 5;

/** L2e: the point (units) SIDE_AHEAD_CELLS into town from a side-road arrival, or null for every other arrival. */
export function sideRoadAhead(at: { x: number; y: number }): { x: number; z: number } | null {
  const c = at.x / BUILD_CELL;
  const z = at.y / U;
  if (c < SQUARE_SIDE_ARRIVAL_CELLS) return { x: (at.x + SIDE_AHEAD_CELLS * BUILD_CELL) / U, z };
  if (c > SQUARE_W - SQUARE_SIDE_ARRIVAL_CELLS) return { x: (at.x - SIDE_AHEAD_CELLS * BUILD_CELL) / U, z };
  return null;
}

/** THE PARK: how near the camera stands (the path, the next clearing and the trees round you). */
export const WOODS_ZOOM = 0.92;
/** 1 JAN (360x780): in from the town on an upright phone you look down the path to the pond. With the view you came with, the back of the mine's rock or
 *  the crowns behind you could fill the lower half. */
export const PARK_ARRIVAL_YAW = -Math.PI / 4;
/** The park's arrival frame: you in the middle of the free area at WOODS_ZOOM. */
export function frameWoods(rig: CameraRig, at: { x: number; y: number }, free: FreeArea): void {
  const me: THREE.Vector3[] = [];
  corners(me, at.x / U - AV_PAD, at.y / U - AV_PAD, 2 * AV_PAD, AV_H);
  rig.frame(me, free, WOODS_ZOOM);
}

/** 27 DEC (play test: you came to the beach and saw a shed and the town wall): onto South Beach you look at the sea (south). */
export const BEACH_ARRIVAL_YAW = Math.PI;
/** How far out (units past you) the beach's first view reaches, and the least it zooms out for it. */
const BEACH_AHEAD = 17;
const BEACH_ZOOM = 0.8;
/** Where that view's middle lies (units past you): the first look along the beach starts and ends there too (beach/beach3d.ts). */
export const BEACH_LOOK_AHEAD = 7;
/** You low in the picture, the sand and the water above you. */
export function frameBeach(rig: CameraRig, at: { x: number; y: number }, free: FreeArea): void {
  const pts: THREE.Vector3[] = [];
  const x = at.x / U;
  const z = at.y / U;
  corners(pts, x - AV_PAD, z - AV_PAD, 2 * AV_PAD, AV_H);
  pts.push(new THREE.Vector3(x, 0, z + BEACH_AHEAD));
  rig.frame(pts, free, BEACH_ZOOM);
}

/** True when the arrival frame of `room` is the whole picture: no phone zoom-in to the avatar after it (the square shows its stalls,
 *  the park frames you in its middle, frameWoods). */
export function arrivalKeepsZoom(room: Room): boolean {
  return isSquareRoomId(room.id) || isCarnivalRoomId(room.id) || room.kind === 'lakeside';
}

/**
 * SQ2: the screen rectangle the arrival frame may fill. On the square the hotbar is hidden (hudForSquare) and the corner stack only
 * holds the bottom-right, so the phone frame runs down to the hotbar band (the free area keeps the stack's whole height on a phone).
 */
export function arrivalFree(room: Room, width: number, height: number): FreeArea {
  const a = freeArea(width, height);
  if (!isSquareRoomId(room.id)) return a;
  return { ...a, h: Math.max(a.h, height - a.y - FREE_BOTTOM) };
}

/** R3-7: the own avatar's middle stays at least this far (CSS px) inside the free area's sides on an arrival frame that does not fit. */
export const ARRIVAL_SIDE_PAD = 48;

/** The sideways pan (CSS px, like a finger drag) that brings screen x `x` inside [free.x + pad, free.x + free.w - pad]; 0 = already in. */
export function sideKeep(x: number, free: { x: number; w: number }, pad: number): number {
  const lo = free.x + Math.min(pad, free.w / 2);
  const hi = free.x + free.w - Math.min(pad, free.w / 2);
  if (x < lo) return lo - x;
  if (x > hi) return hi - x;
  return 0;
}

/** FIRST MINUTE 23 DEC: the phone's arch view (yaw SQUARE_PHONE_YAW): you in the middle, your tavern's door and its front above you. */
export function frameTavernDoor(rig: CameraRig, at: { x: number; y: number }, free: FreeArea): void {
  const x = at.x / U;
  const z = at.y / U;
  const pts: THREE.Vector3[] = [];
  corners(pts, x - AV_PAD, z - AV_PAD, 2 * AV_PAD, AV_H);
  const door = squareTavernDoorSpot();
  const k = BUILD_CELL / U;
  corners(pts, door.x * k - 1, door.z * k - 1, 2, 4);
  rig.frame(pts, free, ARRIVAL_MAX_ZOOM);
  // You stay in the middle; the door may stand a little to the side.
  const me = rig.toScreen(new THREE.Vector3(x, 1, z));
  const d = rig.toScreen(new THREE.Vector3(door.x * k, 1, door.z * k));
  const room = Math.max(0, free.x + free.w - ARRIVAL_SIDE_PAD - d.x);
  rig.pan(Math.min(room, Math.max(0, free.x + free.w / 2 - me.x)), 0, true);
}

/** S27-5: on a phone the doll's feet stay above this share of the height on the square: clear of the action button and the hotbar. */
export const SQUARE_FEET_MAX = 0.8;
/** The upright phone's free area on the square, ending at SQUARE_FEET_MAX. */
export const squarePhoneFree = (free: FreeArea, height: number, feet = SQUARE_FEET_MAX): FreeArea => ({ ...free, h: Math.min(free.h, height * feet - free.y) });
/** 28 DEC: with your tavern's door in the picture you stood on the very edge of that area, just above the bar, until you walked: a little
 *  further out and higher up. */
export const SQUARE_DOOR_FEET_MAX = 0.7;

/** S27-5: how near the camera stands when the square opens on you alone (about the first view's own zoom on a phone). */
export const SQUARE_SELF_ZOOM = 0.6;
/**
 * S27-5 (tester 27 Dec): with a turned camera, or out of a door, the fountain took the middle of a phone and you stood bottom right behind
 * the action button until you walked. There you are the middle of the picture, where the camera keeps you when you walk.
 */
export function frameSquareSelf(rig: CameraRig, at: { x: number; y: number }, free: FreeArea): void {
  const pts: THREE.Vector3[] = [];
  corners(pts, at.x / U - AV_PAD, at.y / U - AV_PAD, 2 * AV_PAD, AV_H);
  rig.frame(pts, free, SQUARE_SELF_ZOOM);
}

/**
 * Frames the arrival in `room` (the avatar at `at`, world px) on `rig` inside `free`; false = this room has no arrival frame. SQ2: when the
 * whole set does not fit at the zoom floor (a short phone on the square), the essential points (you + the fountain) are moved back into
 * the free area, bottom first: you stay in, and the view shows as far up Gate street as the screen allows.
 */
export function frameArrival(rig: CameraRig, room: Room, at: { x: number; y: number }, free: FreeArea): boolean {
  const pts = arrivalPoints(room, at);
  if (!pts) return false;
  const fit = rig.frame(pts, free, ARRIVAL_MAX_ZOOM);
  const must = fit < rig.camera.zoom - 1e-6 ? arrivalPoints(room, at, true) : null;
  if (!must) return true;
  // R3-7: out of the tavern door (east, col 35) you and the fountain do not fit side by side at the zoom floor: you stay in sideways too.
  const me = rig.toScreen(new THREE.Vector3(at.x / U, 0.8, at.y / U));
  const side = sideKeep(me.x, free, ARRIVAL_SIDE_PAD);
  if (side !== 0) rig.pan(side, 0, true);
  let top = Infinity;
  let bottom = -Infinity;
  const s = { x: 0, y: 0 };
  for (const p of must) {
    rig.toScreen(p, s);
    top = Math.min(top, s.y);
    bottom = Math.max(bottom, s.y);
  }
  // Content up by the overflow at the bottom (never past the top edge of the free area); a pan moves the floor with the "finger".
  const up = Math.min(Math.max(0, bottom - (free.y + free.h)), Math.max(0, top - free.y));
  if (up > 0) rig.pan(0, -up, true);
  return true;
}

/**
 * World points (units) to frame on arrival in `room`, or null to keep the plain jump to the avatar. `at` = the avatar (world px).
 * `essential` (the square only): the points that must stay in when the whole set does not fit at the zoom floor (the avatar + fountain).
 */
export function arrivalPoints(room: Room, at: { x: number; y: number }, essential = false): THREE.Vector3[] | null {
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
  } else if (isSquareRoomId(room.id)) {
    // SQ2 (was TESTER 3 DEC EVENING #7: fountain + two stalls): the square's first view shows the fountain and the castle front with you.
    // L2e: coming back by a side road (the park's west road, the carnival's east road) the fountain is too far for a phone frame: the
    // view frames a stretch of the road ahead of you, into town, instead (you were framed off-screen at the zoom floor).
    const ahead = sideRoadAhead(at);
    if (ahead) corners(pts, ahead.x, ahead.z, 1, 1);
    else squarePoints(pts, essential);
  } else if (isCarnivalRoomId(room.id)) {
    corners(pts, FAIR_TENT.x - FAIR_TENT.half, FAIR_TENT.z - FAIR_TENT.half, 2 * FAIR_TENT.half, FAIR_TENT.top);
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
