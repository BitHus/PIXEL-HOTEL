// F1 THE FIGHT IN THE WATER (22 Dec): the fishing view, pure numbers (no three.js, no DOM): which points the camera keeps in the picture
// while a line is out (the angler, the bobber and the water it is pulled over) or a catch is held up (the angler and the fish), which part
// of the screen the calm HUD leaves for them, and which trees stand between the camera and that picture (they fade). Used by
// game/lakePlay3d.ts and core/cameraRig.ts setShot.
import { ISO_VIEW_H } from '../core/isoCamera.ts';
import { REEL_SIDE } from './fishLook.ts';

export interface V3 {
  x: number;
  y: number;
  z: number;
}
/** Pan only. The angler takes priority when the line spans more than the screen. */
export interface FishShot {
  angler: V3;
  points: readonly V3[];
  free: { x: number; y: number; w: number; h: number };
  cut: boolean;
}

/** The top bar (player chip, gems, Menu) stays. */
export const SHOT_TOP = 68;
/** The fishing panel at the bottom edge (fishTouch3d.css) with its bars out, and its gap: kept free from the cast on, so the view never
 *  jumps when the panel comes in at the bite. */
export const STRIP_H = 262;
/** A phone on its side: the lane lies beside the reel (fishTouch3d.css max-height 480px). */
export const stripH = (h: number): number => (h <= 480 ? 168 : STRIP_H);
/** The catch card at the bottom edge, with its gap. */
export const CARD_H = 262;
const SIDE = 8;

export function shotFree(w: number, h: number, bottom: number): FishShot['free'] {
  const top = Math.min(SHOT_TOP, h * 0.2);
  return { x: SIDE, y: top, w: Math.max(80, w - 2 * SIDE), h: Math.max(80, h - top - bottom) };
}

/** Use the existing float icon when the 3D float is tiny or outside the unobstructed area. */
export function floatMarker(p: { x: number; y: number }, w: number, h: number, zoom: number, reeling: boolean): { x: number; y: number } | null {
  // Only the reel has a meter and a line of advice above it. Don't duplicate a visible float while waiting.
  const free = shotFree(w, h, reeling ? stripH(h) + 36 : 8);
  const pad = 20;
  const x = Math.max(free.x + pad, Math.min(p.x, free.x + free.w - pad));
  const y = Math.max(free.y + pad, Math.min(p.y, free.y + free.h - pad));
  const diameter = 0.3 * h * zoom / ISO_VIEW_H;
  return x !== p.x || y !== p.y || diameter < 12 ? { x, y } : null;
}

/** The angler from feet to hat, and the bobber with the water the fish drags it over. */
export function linePoints(angler: V3, bobber: V3): V3[] {
  const s = REEL_SIDE * 0.75;
  // Round the doll on every side (the view may stand anywhere), up to a tall hat: tight, so the doll is big in the picture.
  const body = [0, 1.6].flatMap((y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => ({ x: angler.x + dx! * 0.48, y: angler.y + y, z: angler.z + dz! * 0.48 })));
  const water = [[s, 0], [-s, 0], [0, s], [0, -s]].map(([dx, dz]) => ({ x: bobber.x + dx!, y: bobber.y, z: bobber.z + dz! }));
  return [...body, ...water, { x: bobber.x, y: bobber.y + 0.4, z: bobber.z }];
}

/** The angler with the fish held over the head, or (`over` false) beside it in one hand. `long` = the length of the fish (cells):
 *  centre even a giant at the current zoom. */
export function catchPoints(angler: V3, over = true, long = 0): V3[] {
  const wide = Math.max(1.1, over ? long / 2 + 0.2 : 0);
  return [0, over ? 2.7 : 1.8].flatMap((y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => ({ x: angler.x + dx! * wide, y: angler.y + y, z: angler.z + dz! * wide })));
}

/** Does a round tree crown at `crown` (radius r) stand between the camera and `p`? `yaw` = the camera's side on the ground (sin, cos),
 *  `pitch` = its tilt (radians above the ground). A slightly bigger radius keeps the edge of the crown off the picture too. */
export function crownHides(crown: V3, r: number, p: V3, yaw: number, pitch: number): boolean {
  const d = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
  const v = { x: crown.x - p.x, y: crown.y - p.y, z: crown.z - p.z };
  const along = v.x * d.x + v.y * d.y + v.z * d.z;
  if (along <= 0) return false;
  const off = Math.hypot(v.x - d.x * along, v.y - d.y * along, v.z - d.z * along);
  return off < r + 0.3;
}
