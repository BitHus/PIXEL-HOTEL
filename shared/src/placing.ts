// Placing rules (step 4b). A placing session is the ghost of one item that the player moves
// around until they press Place or Cancel. Nothing in the room changes until Place:
// - startNewPlacing: an item from the list (an inventory item, or a brand new one).
// - startMovePlacing: a placed item; the ghost starts where it is, facing the same way.
// - confirmPlacing returns null (refused) while the ghost is in an invalid spot.
// - cancelPlacing puts a moved item back at its exact previous position and facing.
// - rotateInPlace turns a placed item to its next facing, refused (null) when that does not fit.
// Pure functions on plain data.

import {
  footprintRect,
  footprintSize,
  getFurnitureType,
  moveItem,
  nextFacing,
  planPlacement,
  poseForAnchorCell,
  anchorCell,
  ridersOf,
  snapCoord,
  snapToCells,
  snapToSurface,
  type FurnitureLookup,
  type MoveTo,
  type Placement,
} from './furniture.ts';
import { BUILD_CELL, WALL_BAND } from './config.ts';
import { planSideWall, snapFreeCentre, snapTo, type SideWall, type SnapMode } from './freePlace.ts';
import { nextRot, normRot } from './placeFreeRule.ts';
import { keepsSeatAccess } from './seatAccess.ts';
import { wallHeightOf, wallSpanOf } from './wallFaces.ts';
import type { Room } from './room.ts';
import type { Facing, FurnitureItem, FurnitureType, Point } from './types.ts';

export interface PlacingSession {
  typeId: string;
  /** The item being placed: a placed item (moving), an inventory item, or null for a new one. */
  uid: number | null;
  /** Where a moved item stood before (cancel puts it back there); null when it is not moving. */
  origin: MoveTo | null;
  /** Footprint center the ghost aims at, world px (unsnapped). */
  center: Point;
  facing: Facing;
  /** FP1: the turn of a placeFree piece's ghost (degrees). Absent = 0. */
  rot?: number;
  /** FP1: a wall piece aimed at a side or front wall: then `center` is the point on (or near) that wall's floor edge and `mid` the height of the piece's middle (px). Absent = a back wall, as before. */
  side?: SideWall;
  mid?: number;
}

/** The middle of an item's footprint. */
export function footprintCenter(pose: { x: number; y: number; facing: Facing; wallSide?: SideWall }, typeId: string, types: FurnitureLookup = getFurnitureType): Point {
  const t = types(typeId);
  // FP1: on a side or front wall the ghost's 2D point is the floor-edge point under it.
  if (t.wall && pose.wallSide) return { x: pose.x, y: pose.y };
  // OA-10: a wall item's ghost centre is the middle of its sprite on the wall.
  return { x: pose.x, y: pose.y - (t.wall ? Math.min(t.height, WALL_BAND) : footprintSize(t, pose.facing).d) / 2 };
}

/** A ghost for an item from the list, shown at `center` with the type's first facing. */
export function startNewPlacing(typeId: string, center: Point, inventoryUid: number | null, types: FurnitureLookup = getFurnitureType): PlacingSession {
  return { typeId, uid: inventoryUid, origin: null, center, facing: types(typeId).facings[0] ?? 'down' };
}

/** A ghost for a placed item, starting exactly where it stands. */
export function startMovePlacing(item: FurnitureItem, types: FurnitureLookup = getFurnitureType): PlacingSession {
  const t = types(item.typeId);
  const side = t.wall ? item.wallSide : undefined;
  const origin: MoveTo = {
    x: item.x, y: item.y, facing: item.facing, onItemUid: item.onItemUid, roomId: item.roomId,
    ...(item.rot ? { rot: item.rot } : {}),
    ...(side ? { wallSide: side, z: item.z ?? 0 } : {}),
  };
  return {
    typeId: item.typeId, uid: item.uid, origin, center: footprintCenter(item, item.typeId, types), facing: item.facing,
    ...(t.placeFree && !t.wall && item.rot ? { rot: item.rot } : {}),
    ...(side ? { side, mid: (item.z ?? 0) + wallHeightOf(t) / 2 } : {}),
  };
}

export function moveGhost(s: PlacingSession, center: Point): PlacingSession {
  return { ...s, center };
}

// The sprite height includes the floor. Use the actual top of shelving, plus pieces
// reaching 1.8 cells or more above the floor without a high usable top (18 Dec tavern audit).
const tallSilhouettes = new Set([
  'stall_table', 'bone_throne', 'sunken_throne', 'heartwood_throne', 'bonbon_shelf',
  'lollipop_lamp', 'grand_jelly_throne', 'shard_obelisk', 'folding_screen', 'stone_fireplace',
  'lantern_post', 'glass_cabinet', 'brick_pillar', 'claw_cabinet', 'midwinter_lantern_post',
  'garden_well', 'pumpkin_scarecrow', 'rose_arch', 'pot_belly_stove', 'moonveil_screen',
  'nightpearl_orrery', 'ancestor_shrine', 'royal_bone_harp', 'kings_heart_jar', 'diamond_prism',
  'golden_oak', 'banner_stand', 'coat_rack', 'keg_rack', 'great_hearth', 'stone_dragon', 'fire_dragon', 'parlour_high_seat', 'smithy_forge', 'lamps_post',
]);

/** A tall floor piece against a tavern wall needs a clear strip behind it. */
export function blocksWallHook(type: FurnitureType): boolean {
  return type.blocks && !type.wall && ((type.top?.h ?? 0) >= 1.6 * BUILD_CELL || tallSilhouettes.has(type.id));
}

/** Check only new hooks in the tavern. Loading, cancelling and keeping an old hook stay valid. */
function checkWallHook(room: Room, items: readonly FurnitureItem[], s: PlacingSession, plan: Placement, types: FurnitureLookup): Placement {
  if (!plan.ok || room.kind !== 'shop') return plan;
  const old = s.origin;
  if (s.uid !== null && old?.roomId === room.id && old.x === plan.x && old.y === plan.y && old.wallSide === plan.wallSide && (old.z ?? 0) === (plan.z ?? 0)) return plan;
  return wallHookBlocked(room, items, plan, s.typeId, types) ? { ...plan, ok: false } : plan;
}

/** Use the same footprint for the preview and an existing decoration in an old room. */
export function wallHookBlocked(room: Room, items: readonly FurnitureItem[], hook: Pick<FurnitureItem, 'x' | 'y' | 'wallSide' | 'z'>, typeId: string, types: FurnitureLookup = getFurnitureType): boolean {
  if (room.kind !== 'shop') return false;
  const span = wallSpanOf(room, hook, types(typeId));
  if (!span) return false;
  const across = span.side === 'back' || span.side === 'front';
  for (const item of items) {
    if (item.roomId !== room.id || item.onItemUid !== null) continue;
    const type = types(item.typeId);
    if (!blocksWallHook(type)) continue;
    const r = footprintRect(item, type);
    const edge = span.side === 'back' ? r.y : span.side === 'front' ? r.y + r.h : span.side === 'left' ? r.x : r.x + r.w;
    const from = across ? r.x : r.y;
    if (edge === span.line && from < span.to && from + (across ? r.w : r.h) > span.from) return true;
  }
  return false;
}

/** The ghost turns to the next facing (it may become invalid: then it shows red). FP1: a placeFree piece turns one 15 degree step (a quarter turn with `quarter`: Snap to grid). */
export function rotateGhost(s: PlacingSession, types: FurnitureLookup = getFurnitureType, quarter = false): PlacingSession {
  const t = types(s.typeId);
  if (t.placeFree && !t.wall) return { ...s, rot: nextRot(s.rot, quarter) };
  return { ...s, facing: nextFacing(t, s.facing) };
}

/**
 * Where the ghost would go: floor items snap to the nearest cell footprint (step BG1); wall items
 * keep their free snap (SNAP px, or whole px with snap off) along the back wall band. On a surface
 * or on the floor, and whether it fits. `items` are all items (the one being placed is left out).
 */
export function planGhost(room: Room, items: readonly FurnitureItem[], s: PlacingSession, snap: SnapMode = true, types: FurnitureLookup = getFurnitureType): Placement {
  const type = types(s.typeId);
  const fd = footprintSize(type, s.facing).d;
  const others = items.filter((i) => i.uid !== s.uid);
  // Picking up a hook set with Shift must not move it to the current grid.
  // Preserve pixel precision only while the ghost still targets its original hook.
  const old = s.origin;
  if (type.wall && room.kind === 'shop' && s.uid !== null && old?.roomId === room.id && s.side === old.wallSide) {
    const center = footprintCenter(old, s.typeId, types);
    if (s.center.x === center.x && s.center.y === center.y && (!s.side || s.mid === (old.z ?? 0) + wallHeightOf(type) / 2)) snap = false;
  }
  if (type.wall && s.side) {
    // FP1: a side or front wall.
    const p = planSideWall(room, others, type, s.side, s.center, s.mid ?? wallHeightOf(type) / 2, snap, types);
    return checkWallHook(room, others, s, { ...p, facing: s.facing, onItemUid: null }, types);
  }
  if (type.placeFree && !type.wall) {
    // FP1 small decor: the ghost follows the pointer freely (4 px snap, 1 px with Shift, cell middles with Snap to grid): onto the top under it, else the floor.
    const c = snapFreeCentre(s.center, snap);
    const plan = planPlacement(room, others, type, c.x, c.y + fd / 2, s.facing, false, types, snap !== false);
    const rot = normRot(s.rot ?? 0);
    return rot === 0 ? plan : { ...plan, rot };
  }
  const cell = type.wall ? null : snapToCells(type, s.facing, s.center);
  const x = cell ? cell.x : snapTo(s.center.x, snap);
  // OA-10: a wall item's centre follows the pointer, so its anchor (bottom) is half its height lower.
  const y = cell ? cell.y : snapTo(s.center.y + (type.wall ? Math.min(type.height, WALL_BAND) : fd) / 2, snap);
  const carrying = s.origin !== null && s.uid !== null && ridersOf(items, s.uid).length > 0;
  const plan = planPlacement(room, others, type, x, y, s.facing, carrying, types, snap !== false);
  if (plan.ok && !old && room.kind === 'shop' && type.blocks && type.seats.some(seat => seat.pose === 'sit')
    && !keepsSeatAccess(room, others, footprintRect(plan, type), types)) return { ...plan, ok: false };
  return type.wall ? checkWallHook(room, others, s, plan, types) : plan;
}

/**
 * Places the ghost. Returns the new items, or null (refused) when the ghost does not fit.
 * A brand new item gets the uid from newUid (only called when one is needed).
 */
export function confirmPlacing(
  room: Room,
  items: readonly FurnitureItem[],
  s: PlacingSession,
  owner: { ownerId: number; newUid: () => number },
  snap: SnapMode = true,
  types: FurnitureLookup = getFurnitureType,
): FurnitureItem[] | null {
  const plan = planGhost(room, items, s, snap, types);
  if (!plan.ok) return null;
  const t = types(s.typeId);
  const to: MoveTo = {
    x: plan.x, y: plan.y, facing: plan.facing, onItemUid: plan.onItemUid, roomId: room.id,
    ...(t.placeFree && !t.wall ? { rot: plan.rot ?? 0 } : {}),
    ...(plan.wallSide ? { wallSide: plan.wallSide, z: plan.z ?? 0 } : {}),
  };
  if (s.uid !== null) return moveItem(items, s.uid, to, types);
  const { rot, ...rest } = to;
  return [...items, { uid: owner.newUid(), typeId: s.typeId, ownerId: owner.ownerId, ...rest, ...(rot ? { rot } : {}) }];
}

/**
 * Ends the session without placing: a moved item stands exactly where it stood before (same
 * position, facing and surface); a new or inventory item stays where it was (not in the room).
 */
export function cancelPlacing(items: readonly FurnitureItem[], s: PlacingSession): FurnitureItem[] {
  const origin = s.origin;
  if (s.uid === null || !origin) return [...items];
  return items.map((i) => {
    if (i.uid !== s.uid) return i;
    const { rot: _rot, wallSide: _side, z: _z, ...rest } = i;
    return { ...rest, ...origin };
  });
}

/**
 * Turns a placed item to its next facing, keeping its anchor cell. Returns the new items, or
 * null when the type has only one facing, the turned item does not fit there, or something
 * standing on it would fall off.
 */
export function rotateInPlace(room: Room, items: readonly FurnitureItem[], uid: number, types: FurnitureLookup = getFurnitureType, quarter = false): FurnitureItem[] | null {
  const item = items.find((i) => i.uid === uid && i.roomId === room.id);
  if (!item) return null;
  const type = types(item.typeId);
  if (type.placeFree && !type.wall) {
    // FP1: small decor turns where it stands, one 15 degree step (a quarter turn with `quarter`); a point never stops fitting.
    const rot = nextRot(item.rot, quarter);
    return items.map((i) => {
      if (i.uid !== uid) return i;
      const { rot: _old, ...rest } = i;
      return rot === 0 ? rest : { ...rest, rot };
    });
  }
  const facing = nextFacing(type, item.facing);
  if (facing === item.facing) return null;
  const others = items.filter((i) => i.uid !== uid);
  const carrying = ridersOf(items, uid).length > 0;
  // Rotating keeps the anchor cell (step BG1: the bottom-centre cell); wall items and riders turn where they are.
  let at = { x: item.x, y: item.y };
  if (!type.wall && item.onItemUid === null) {
    const a = anchorCell(item, type);
    const p = poseForAnchorCell(type, facing, a.col, a.row);
    at = { x: p.x, y: p.y };
  }
  const plan = planPlacement(room, others, type, at.x, at.y, facing, carrying, types);
  if (!plan.ok || plan.onItemUid !== item.onItemUid) return null;
  const next = moveItem(items, uid, { x: plan.x, y: plan.y, facing, onItemUid: plan.onItemUid, roomId: room.id }, types);
  const fellOff = ridersOf(items, uid).some((r) => next.find((n) => n.uid === r.uid)?.roomId !== room.id);
  return fellOff ? null : next;
}
