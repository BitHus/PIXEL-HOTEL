// D21 BUILD COMFORT (IDEAS E3 + E14). Pure helpers on top of the placing rules (placing.ts planGhost): they only TRY spots with those rules,
// so a slid or copied ghost can never land where a plain placement could not (door zone, blockers, off the floor, wrong wall).
// - slideGhost (E14): a ghost that does not fit slides to the nearest spot within PLACE_SLIDE_MAX_CELLS cells that does.
// - nextCopySpot (E3 'Another one'): where the next copy of a just placed piece goes: right beside it, same facing and turn.
import { BUILD_CELL, PLACE_SLIDE_MAX_CELLS } from './config.ts';
import { footprintSize, getFurnitureType, type FurnitureLookup, type Placement } from './furniture.ts';
import type { SnapMode } from './freePlace.ts';
import { footprintCenter, planGhost, type PlacingSession } from './placing.ts';
import type { Room } from './room.ts';
import { wallHeightOf } from './wallFaces.ts';
import type { FurnitureItem, Point } from './types.ts';

export interface SlidPlan {
  /** The plan at the spot that fits (ok is always true). */
  plan: Placement;
  /** The ghost centre that gives that plan (commit a session with this centre). */
  center: Point;
  /** True when the ghost moved away from where it was aimed. */
  slid: boolean;
}

/** The offsets (px) tried around an aim, nearest first (ties: same row first, then left before right, up before down). */
function offsets(maxCells: number, alongX: boolean, alongY: boolean): Point[] {
  const out: Point[] = [];
  const nx = alongX ? maxCells : 0;
  const ny = alongY ? maxCells : 0;
  for (let dy = -ny; dy <= ny; dy++) for (let dx = -nx; dx <= nx; dx++) if (dx !== 0 || dy !== 0) out.push({ x: dx * BUILD_CELL, y: dy * BUILD_CELL });
  return out.sort((a, b) => a.x * a.x + a.y * a.y - (b.x * b.x + b.y * b.y) || Math.abs(a.y) - Math.abs(b.y) || a.x - b.x || a.y - b.y);
}

/**
 * E14: where the ghost goes. Fits as aimed = that plan (slid false). Else the nearest spot within `maxCells` cells (BUILD_CELL steps) that
 * fits by planGhost; a back-wall piece slides only along the wall, a side-wall piece only along its wall. Null = nothing fits near: the ghost stays red.
 */
export function slideGhost(
  room: Room,
  items: readonly FurnitureItem[],
  s: PlacingSession,
  snap: SnapMode = true,
  maxCells = PLACE_SLIDE_MAX_CELLS,
  types: FurnitureLookup = getFurnitureType,
): SlidPlan | null {
  const plan = planGhost(room, items, s, snap, types);
  if (plan.ok) return { plan, center: s.center, slid: false };
  if (maxCells <= 0) return null;
  const type = types(s.typeId);
  // A wall piece stays on its wall: back and front walls run along x, the left and right walls along y.
  const alongX = !type.wall || s.side === undefined || s.side === 'front';
  const alongY = !type.wall || s.side === 'left' || s.side === 'right';
  for (const o of offsets(maxCells, alongX, alongY)) {
    const center = { x: s.center.x + o.x, y: s.center.y + o.y };
    const p = planGhost(room, items, { ...s, center }, snap, types);
    if (p.ok) return { plan: p, center, slid: true };
  }
  return null;
}

/**
 * E3 'Another one': a new ghost for the next copy of `last` (a piece just placed): same type, facing, turn and wall, right beside it (right,
 * left, below, above; along its wall for a wall piece). None of those fits = the nearest spot that does (slideGhost from the right side).
 * Null = nothing fits near it. `items` = every item (the placed `last` among them). uid is null: the caller picks the bag copy.
 */
export function nextCopySpot(room: Room, items: readonly FurnitureItem[], last: FurnitureItem, snap: SnapMode = true, types: FurnitureLookup = getFurnitureType): PlacingSession | null {
  const type = types(last.typeId);
  const size = type.wall ? { w: type.w, d: 0 } : footprintSize(type, last.facing);
  const side = type.wall ? last.wallSide : undefined;
  const base: PlacingSession = {
    typeId: last.typeId,
    uid: null,
    origin: null,
    center: footprintCenter(last, last.typeId, types),
    facing: last.facing,
    ...(type.placeFree && !type.wall && last.rot ? { rot: last.rot } : {}),
    ...(side ? { side, mid: (last.z ?? 0) + wallHeightOf(type) / 2 } : {}),
  };
  const w = Math.max(BUILD_CELL, size.w);
  const d = Math.max(BUILD_CELL, size.d);
  const tries: Point[] =
    side === 'left' || side === 'right' ? [{ x: 0, y: w }, { x: 0, y: -w }] : type.wall ? [{ x: w, y: 0 }, { x: -w, y: 0 }] : [{ x: w, y: 0 }, { x: -w, y: 0 }, { x: 0, y: d }, { x: 0, y: -d }];
  const at = (o: Point): PlacingSession => ({ ...base, center: { x: base.center.x + o.x, y: base.center.y + o.y } });
  for (const o of tries) {
    const s = at(o);
    if (planGhost(room, items, s, snap, types).ok) return s;
  }
  const slid = slideGhost(room, items, at(tries[0]!), snap, PLACE_SLIDE_MAX_CELLS, types);
  return slid ? { ...base, center: slid.center } : null;
}
