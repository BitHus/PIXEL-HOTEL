// Where a placed item stands in 3D (pure, no three.js): floor items on their footprint centre, items on a surface on top of it,
// WALL items on the back wall they hang on (docs/PLAN-3D-BUILD.md risk 2: the saved data stays; the 2D wall band height becomes height
// on the wall, 1 band px = 1 world px up from the floor). Also the reverse: a point on a back wall -> the 2D ghost centre for planGhost.
import { footprintRect, VAULT_ARCHES, wallBands, WALL_BAND, type FurnitureItem, type FurnitureType, type Point, type Rect, type Room, type WallSide } from '@pixel-hotel/shared';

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

/** The open arches of the big cellar (art-src/blender/build_cellar.py ARCHES, SPRING, DEEP, rise): half as wide, straight up to, then an arch this much higher, this deep. */
const NICHE = { half: 1.15, spring: 1.5, rise: 1.035 };
export const NICHE_DEEP = 0.5;
/** SAVE 93: a piece on the back wall of the big cellar that fits inside an arch hangs on the niche's own back wall, not in the air before it. */
function inNiche(room: Room, x: number, w: number, top: number): boolean {
  if (room.kind !== 'cellar' || room.planV !== 4) return false;
  return VAULT_ARCHES.some((mid) => {
    const out = Math.abs(x - mid) + w / 2;
    return out <= NICHE.half && top <= NICHE.spring + NICHE.rise * Math.sqrt(1 - (out / NICHE.half) ** 2);
  });
}

/**
 * The 3D position of an item's model (models are centred on their footprint, floor at y = 0; wall models have their back at z = -d/2).
 * `surfaceY` = the top of the surface it stands on (units), or null on the floor.
 */
export function itemPose3d(room: Room, item: Pick<FurnitureItem, 'x' | 'y' | 'facing' | 'wallSide' | 'z'>, type: FurnitureType, surfaceY: number | null): Pose3d {
  if (type.wall && item.wallSide) {
    // FP1: a side or front wall: (x, y) is the point on the floor edge, z the lift above the model's own hanging height.
    const out = WALL_FACE + type.d / U / 2;
    const y = Math.max(0, item.z ?? 0) / U;
    if (item.wallSide === 'left') return { x: item.x / U + out, y, z: item.y / U };
    if (item.wallSide === 'right') return { x: item.x / U - out, y, z: item.y / U };
    return { x: item.x / U, y, z: item.y / U - out };
  }
  if (type.wall) {
    const band = bandOf(room, item);
    const foot = band ? band.y + band.h : item.y;
    return { x: item.x / U, y: Math.max(0, foot - item.y) / U, z: foot / U + WALL_FACE + type.d / U / 2 - (inNiche(room, item.x / U, type.w / U, Math.max(0, foot - item.y) / U + Math.min(type.height, WALL_BAND) / U) ? NICHE_DEEP : 0) };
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

/** FP1: the wall a placed wall piece hangs on ('back' when the item names none). */
export function wallSideOf(item: Pick<FurnitureItem, 'wallSide'>): WallSide {
  return item.wallSide ?? 'back';
}

/** FP1: the yaw (radians) that turns a wall model (its back at local -z) to face into the room from this wall. */
export const WALL_YAW: Record<WallSide, number> = { back: 0, left: Math.PI / 2, right: -Math.PI / 2, front: Math.PI };

/** FP1: the outward direction (from the floor to the wall) of each wall side on the ground, as world.ts names its wall groups. */
export const WALL_OUT: Record<WallSide, { x: number; z: number }> = { back: { x: 0, z: -1 }, front: { x: 0, z: 1 }, left: { x: -1, z: 0 }, right: { x: 1, z: 0 } };

/** FP1: true when the wall of this side shows (it is not cut away) from a camera on the ground direction (gx, gz). The same test as world.ts cutaway and backWallsShow. */
export function wallShows(side: WallSide, gx: number, gz: number): boolean {
  const len = Math.hypot(gx, gz) || 1;
  const o = WALL_OUT[side];
  return (o.x * gx + o.z * gz) / len <= 0.18;
}

/** FP1: the yaw (radians) of a placed piece: its facing plus the free turn of small decor (degrees, the way the facings turn: 90 = from 'down' to 'right'). */
export function freeYaw(facingYaw: number, rot: number | undefined): number {
  return facingYaw + ((rot ?? 0) * Math.PI) / 180;
}
