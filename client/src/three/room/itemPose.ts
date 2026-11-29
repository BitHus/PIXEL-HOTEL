// Where a placed item stands in 3D (pure, no three.js): floor items on their footprint centre, items on a surface on top of it,
// WALL items on the back wall they hang on (docs/PLAN-3D-BUILD.md risk 2: the saved data stays; the 2D wall band height becomes height
// on the wall, 1 band px = 1 world px up from the floor). Also the reverse: a point on a back wall -> the 2D ghost centre for planGhost.
import { footprintRect, wallBands, WALL_BAND, type FurnitureItem, type FurnitureType, type Point, type Rect, type Room } from '@pixel-hotel/shared';

/** World px per unit (one build cell), as kit.ts U. */
const U = 32;
/** The wall's inner face sits this far into the room from the floor edge (units; world.ts wall boxes end there). */
export const WALL_FACE = 0.01;

export interface Pose3d {
  /** Units: x right, y up, z down the room. */
  x: number;
  y: number;
  z: number;
}

/** The back wall band an item at (x, y) hangs on: the band that holds the point, else the nearest one (old items sit at the foot). */
export function bandOf(room: Room, p: Point): Rect | null {
  let best: Rect | null = null;
  let bestD = Infinity;
  for (const b of wallBands(room)) {
    const dx = p.x < b.x ? b.x - p.x : p.x > b.x + b.w ? p.x - (b.x + b.w) : 0;
    const dy = p.y < b.y ? b.y - p.y : p.y > b.y + b.h ? p.y - (b.y + b.h) : 0;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/**
 * The 3D position of an item's model (models are centred on their footprint, floor at y = 0; wall models have their back at z = -d/2).
 * `surfaceY` = the top of the surface it stands on (units), or null on the floor.
 */
export function itemPose3d(room: Room, item: Pick<FurnitureItem, 'x' | 'y' | 'facing'>, type: FurnitureType, surfaceY: number | null): Pose3d {
  if (type.wall) {
    const band = bandOf(room, item);
    const foot = band ? band.y + band.h : item.y;
    return { x: item.x / U, y: Math.max(0, foot - item.y) / U, z: foot / U + WALL_FACE + type.d / U / 2 };
  }
  const r = footprintRect(item, type);
  return { x: (r.x + r.w / 2) / U, y: surfaceY ?? 0, z: (r.y + r.h / 2) / U };
}

/** A hit on a back wall plane: x (units) and the height on the wall (units) -> the ghost centre planGhost wants (world px). */
export function wallCentreFromHit(band: Rect, xUnits: number, heightUnits: number): Point {
  return { x: xUnits * U, y: band.y + band.h - heightUnits * U };
}

/** The height on the wall (units) of an item's middle (for the ghost's grab point). */
export function wallMiddleHeight(item: Pick<FurnitureItem, 'y'>, band: Rect, type: FurnitureType): number {
  return (band.y + band.h - item.y + Math.min(type.height, WALL_BAND) / 2) / U;
}

/** True when the back walls (they face +z into the room) show from a camera on the ground direction (gx, gz); false = they are cut away. */
export function backWallsShow(gz: number, glen = 1): boolean {
  return -gz / (glen || 1) <= 0.18;
}
