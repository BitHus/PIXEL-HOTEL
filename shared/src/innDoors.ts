// Inn doors (step MB-2, INN-PLAN M-B): one connected Inn. Walking order suite (hotel) - tavern (shop) - garden (farm), and (CEL-2) the tavern's
// back wall also leads to the cellar once it is built; the lakeside, the mine
// and the dungeon stay on the Map. Pure rules on plain data.
//
// A door is a 2-cell wide doorway in the BACK WALL BAND; its SPOT is the 2 x 1 floor cells right in front of it (shared/data/innDoors.json:
// per room kind, shape and level: { id, col, row, w } with the spot's top-left cell). Floor furniture, blocks and plants never stand on a spot,
// wall items never hang over the doorway, guests never walk through it (npcNav) and it never touches the main door zone, the kitchen zone, the
// bar's staff spot or the start items (tests). The spot itself is walkable: walking onto it is how you change rooms.

import innDoorData from '../data/innDoors.json';
import { BUILD_CELL, DOOR_TAP_FRONT_CELLS, DOOR_TAP_SIDE_CELLS, SIDE_BORDER, WALL_BAND } from './config.ts';
import type { GameState } from './gameState.ts';
import { roomApart, type Room } from './room.ts';
import { validPlan } from './roomPlan.ts';
import type { Facing, Point, Rect } from './types.ts';

export type InnDoorId =
  | 'suite_to_tavern'
  | 'tavern_to_suite'
  | 'tavern_to_garden'
  | 'garden_to_tavern'
  | 'tavern_to_cellar'
  | 'cellar_to_tavern';

/** One door as stored: the spot's top-left cell and its width in cells. */
export interface InnDoorData {
  id: InnDoorId;
  col: number;
  row: number;
  w: number;
  /**
   * KITCHEN APART (SAVE 56): 'west' = a doorway in the WEST wall (the spot is the 1 x w column of floor cells right of it, top cell col,row); absent =
   * the back wall (the spot is the w x 1 row of cells below it).
   */
  side?: 'west';
  /**
   * R21-LAYOUT-1a: the cellar STAIRS behind the bar (planV 2). Its spot is the busiest staff cell, so only a tap on the arch itself travels
   * (doorTapAt: no side cells, no front rows, no margin); walking over the stair foot never does.
   */
  stairs?: true;
  /** TAVERN 22 DEC (planV 3): a door between the bar and the cask corner: a tap counts on the doorway and its own spot only (no side cells, front rows or margin). The big cellar stair (planV 4) too: a tap beside its foot is a walk. */
  tight?: true;
}

/** The room fields the doors depend on. */
export type DoorRoom = Pick<Room, 'kind' | 'shape' | 'level' | 'plan'> & { annexAbove?: boolean; backRooms?: 'apart'; planV?: Room['planV'] };

/** A door of a room in world px. */
export interface InnDoorSpot extends InnDoorData {
  /** The 2 x 1 floor cells in front of the doorway (walkable, nothing may stand there). */
  spot: Rect;
  /** The doorway in the back wall band (wall items may not overlap it). */
  doorway: Rect;
}

interface InnDoorFile {
  /** Where each door leads: the room kind and the id of the matching door there. */
  links: Record<InnDoorId, { room: 'hotel' | 'shop' | 'farm' | 'cellar'; arrive: InnDoorId }>;
  /** kind -> shape -> doors per level (index 0 = level 1). */
  rooms: Record<string, Record<string, InnDoorData[][]>>;
}

const FILE = innDoorData as unknown as InnDoorFile;

/** Why a door cannot be used now (the client shows a text). */
export type InnTravelProblem = 'no_door' | 'in_run' | 'no_room';

/**
 * The doors of a room (hotel, shop, farm; the lakeside has none). KITCHEN-ABOVE (19 Nov, SAVE 42): a tavern's rows in innDoors.json `shop` are absolute in the
 * annex-above geometry (the cellar door sits in the kitchen annex's back wall, row 0); `shopLegacy` holds the old doors for a tavern without annexAbove
 * (a save older than 42, only while it migrates).
 */
export function innDoorSpots(room: DoorRoom): InnDoorSpot[] {
  // KITCHEN APART (SAVE 56): an apart tavern has its own doors (the suite door in the hall's west wall, the cellar door in the brewhouse's).
  // R21-LAYOUT-1a: planV 2 = the cellar stairs behind the bar (shopApartV2); 3 = the cellar door in the wall left of the bar (shopApartV3); 4 = right of the kitchen (shopApartV4).
  const kind = room.kind === 'shop' && roomApart(room) ? (room.planV === 4 ? 'shopApartV4' : room.planV === 3 ? 'shopApartV3' : room.planV === 2 ? 'shopApartV2' : 'shopApart') : room.kind === 'shop' && room.annexAbove !== true ? 'shopLegacy' : room.kind === 'cellar' && room.planV === 4 ? 'cellarV4' : room.kind;
  const shape = FILE.rooms[kind]?.[room.shape];
  // TILE BY TILE (SAVE 77): new floor left of the core shifts the core, and its doors with it.
  const ox = validPlan(room.plan)?.ox ?? 0;
  const list = (shape?.[room.level - 1] ?? []).map((d) => (ox ? { ...d, col: d.col + ox } : d));
  return list.map((d) =>
    d.side === 'west'
      ? {
          ...d,
          spot: { x: d.col * BUILD_CELL, y: d.row * BUILD_CELL, w: BUILD_CELL, h: d.w * BUILD_CELL },
          doorway: { x: d.col * BUILD_CELL - SIDE_BORDER, y: d.row * BUILD_CELL, w: SIDE_BORDER, h: d.w * BUILD_CELL },
        }
      : {
          ...d,
          spot: { x: d.col * BUILD_CELL, y: d.row * BUILD_CELL, w: d.w * BUILD_CELL, h: BUILD_CELL },
          doorway: { x: d.col * BUILD_CELL, y: d.row * BUILD_CELL - WALL_BAND, w: d.w * BUILD_CELL, h: WALL_BAND },
        },
  );
}

/**
 * The spot rectangles of a room: where nothing may be placed. KITCHEN APART: the gates between the hall and the back rooms of an apart tavern stay free
 * the same way (no furniture, block or plant; guests never: they lie in the kitchen zone).
 */
export function innDoorSpotRects(room: DoorRoom): Rect[] {
  return [...innDoorSpots(room).map((d) => d.spot), ...(roomApart(room)?.gates ?? [])];
}

/** Doors that are drawn with a sprite (arch frame and lantern wider than the doorway): all six inn doors (19 Nov redo: stone arch frame and sign wider than the doorway). Same rule as the client's doorSpriteId. */
export function innDoorHasSprite(id: string): boolean {
  return id === 'tavern_to_cellar' || id === 'cellar_to_tavern' || id === 'suite_to_tavern' || id === 'tavern_to_suite' || id === 'tavern_to_garden' || id === 'garden_to_tavern';
}

/** Extra wall clearance per side (px) beside a doorway that has a sprite, so no wall item overlaps the arch frame or lantern. */
export const DOOR_SPRITE_CLEARANCE_PX = 16;

/**
 * The doorways in the wall band: where no wall item may hang. With `clearance` (new placements only) a door that has a sprite
 * gets DOOR_SPRITE_CLEARANCE_PX more on each side; items already placed there stay valid (innDoorClear uses the plain rects).
 */
export function innDoorwayRects(room: DoorRoom, clearance = false): Rect[] {
  if (room.kind === 'cellar' && room.planV === 4) return []; // the big stair: its spot is no opening in a wall (room.ts stairHides keeps the walls behind it free)
  return innDoorSpots(room).map((d) =>
    clearance && innDoorHasSprite(d.id)
      ? d.side === 'west'
        ? { ...d.doorway, y: d.doorway.y - DOOR_SPRITE_CLEARANCE_PX, h: d.doorway.h + 2 * DOOR_SPRITE_CLEARANCE_PX }
        : { ...d.doorway, x: d.doorway.x - DOOR_SPRITE_CLEARANCE_PX, w: d.doorway.w + 2 * DOOR_SPRITE_CLEARANCE_PX }
      : d.doorway,
  );
}

/** The door whose spot contains this cell, or null. */
export function doorAt(room: DoorRoom, cell: { c: number; r: number }): InnDoorSpot | null {
  return innDoorSpots(room).find((d) => (d.side === 'west' ? cell.c === d.col && cell.r >= d.row && cell.r < d.row + d.w : cell.r === d.row && cell.c >= d.col && cell.c < d.col + d.w)) ?? null;
}

/**
 * The door a tap or walk goal means (owner bug 19 Nov: the player taps the door PICTURE, which stands in the wall band, and the old cell rule only knew
 * the 2 x 1 spot, so nothing happened). The door's area: its arch (doorway, widened by DOOR_TAP_SIDE_CELLS cells on each side: owner 'when you almost walk against the wall there, you take the door'), its spot, and DOOR_TAP_FRONT_CELLS rows in front
 * of the spot; `margin` (world px, the client's tap tolerance / zoom) grows it on every side. Null = no door there.
 */
export function doorTapAt(room: DoorRoom, p: Point, margin = 0): InnDoorSpot | null {
  let best: InnDoorSpot | null = null;
  let bestD = Infinity;
  for (const d of innDoorSpots(room)) {
    const side = Math.max(innDoorHasSprite(d.id) ? DOOR_SPRITE_CLEARANCE_PX : 0, DOOR_TAP_SIDE_CELLS * BUILD_CELL);
    if (d.side === 'west') {
      // KITCHEN APART: a west-wall door: the same area turned a quarter (the wall to the left, the front rows to the right).
      const wx0 = d.doorway.x - margin;
      const wx1 = d.spot.x + d.spot.w + DOOR_TAP_FRONT_CELLS * BUILD_CELL + margin;
      const wy0 = d.doorway.y - side - margin;
      const wy1 = d.doorway.y + d.doorway.h + side + margin;
      if (p.x < wx0 || p.x >= wx1 || p.y < wy0 || p.y >= wy1) continue;
      const wd = Math.abs(p.y - (d.spot.y + d.spot.h / 2));
      if (wd < bestD) {
        best = d;
        bestD = wd;
      }
      continue;
    }
    // R21-LAYOUT-1a: the stairs behind the bar answer only on the arch itself (the tap stand stands right beside it).
    const s = d.stairs === true;
    const t = s || d.tight === true;
    const x0 = d.doorway.x - (t ? 0 : side + margin);
    const x1 = d.doorway.x + d.doorway.w + (t ? 0 : side + margin);
    const y0 = d.doorway.y - (t ? 0 : margin);
    const y1 = s ? d.doorway.y + d.doorway.h : d.tight ? d.spot.y + d.spot.h : d.spot.y + d.spot.h + DOOR_TAP_FRONT_CELLS * BUILD_CELL + margin;
    if (p.x < x0 || p.x >= x1 || p.y < y0 || p.y >= y1) continue;
    const dist = Math.abs(p.x - (d.spot.x + d.spot.w / 2));
    if (dist < bestD) {
      best = d;
      bestD = dist;
    }
  }
  return best;
}

/** Where a tap on a door walks to: the centre of the spot cell under the tap (clamped to the spot); any point that is not on a door is returned as it is. */
export function doorWalkPoint(room: DoorRoom, p: Point, margin = 0): Point {
  const d = doorTapAt(room, p, margin);
  if (!d) return p;
  if (d.side === 'west') {
    const r = Math.min(d.row + d.w - 1, Math.max(d.row, Math.floor(p.y / BUILD_CELL)));
    return { x: d.spot.x + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 };
  }
  const c = Math.min(d.col + d.w - 1, Math.max(d.col, Math.floor(p.x / BUILD_CELL)));
  return { x: c * BUILD_CELL + BUILD_CELL / 2, y: d.spot.y + BUILD_CELL / 2 };
}

/**
 * Where the client walks to use a door, and where the guide's ring stands (T15D-1): the first cell of the door's spot, centred (a quarter in
 * along a 2-cell spot). Null = this room has no such door.
 */
export function innDoorWalkSpot(room: DoorRoom, id: string): Point | null {
  const d = innDoorSpots(room).find((s) => s.id === id);
  return d ? { x: d.spot.x + d.spot.w / 4, y: d.spot.y + d.spot.h / 2 } : null;
}

/** The point where a door leads to: the matching door's spot (its first cell, centred), facing down (the avatar then steps one cell down). */
export interface InnArrival {
  roomId: number;
  cell: { c: number; r: number };
  /** The centre of the arrival cell in world px. */
  point: Point;
  /** The centre of the cell below it, where the avatar steps to. */
  stepTo: Point;
  facing: Facing;
}

/**
 * Where a door leads. Null while a dungeon or mine run is in progress, when the door is not in the room, or when the other room is missing.
 * Pure: it changes nothing (the avatar's own state stays with the caller).
 */
export function innTravel(state: Pick<GameState, 'run' | 'rooms' | 'player'>, fromRoomId: number, doorId: string): InnArrival | null {
  if (state.run !== null) return null;
  const from = state.rooms.find((r) => r.id === fromRoomId);
  if (!from) return null;
  const door = innDoorSpots(from).find((d) => d.id === doorId);
  const link = door ? FILE.links[door.id] : undefined;
  if (!door || !link) return null;
  const to = state.rooms.find((r) => r.kind === link.room && r.ownerId === state.player.id);
  if (!to) return null;
  const arrive = innDoorSpots(to).find((d) => d.id === link.arrive);
  if (!arrive) return null;
  const point = { x: arrive.spot.x + BUILD_CELL / 2, y: arrive.spot.y + BUILD_CELL / 2 };
  // KITCHEN APART: through a west-wall door the avatar steps right, into the room.
  const west = arrive.side === 'west';
  return {
    roomId: to.id,
    cell: { c: arrive.col, r: arrive.row },
    point,
    // R21-LAYOUT-1a: up the cellar stairs the avatar steps LEFT along the staff strip, beside the taps (the bar stands right below the stair foot).
    stepTo: arrive.stairs === true ? { x: point.x - BUILD_CELL, y: point.y } : west ? { x: point.x + BUILD_CELL, y: point.y } : { x: point.x, y: point.y + BUILD_CELL },
    facing: west ? 'right' : 'down',
  };
}

/** The reason text key for a refused door (the client picks the words). */
export function innTravelProblem(state: Pick<GameState, 'run' | 'rooms' | 'player'>, fromRoomId: number, doorId: string): InnTravelProblem | null {
  if (state.run !== null) return 'in_run';
  const from = state.rooms.find((r) => r.id === fromRoomId);
  if (!from || !innDoorSpots(from).some((d) => d.id === doorId)) return 'no_door';
  return innTravel(state, fromRoomId, doorId) ? null : 'no_room';
}

/** All door data (tests, tools). */
export function innDoorFile(): InnDoorFile {
  return FILE;
}

/** RUN 6 bug 2: the one-time door hint names only the places this room's doors lead to ("the tavern and the garden", "the tavern"). */
export function innDoorHint(room: Room): string {
  if (room.kind === 'cellar' && room.planV === 4) return 'Climb the big stair to return to the tavern.';
  if (room.kind === 'cellar' && innDoorSpots(room).length === 1) return 'Walk through the red arch to return to the tavern.';
  const names = innDoorSpots(room).map((d) => d.id.split('_to_')[1] ?? '').filter((n) => n.length > 0);
  const list = [...new Set(names)];
  if (list.length === 0) return '';
  const text = list.length === 1 ? list[0]! : `${list.slice(0, -1).join(', ')} and the ${list[list.length - 1]}`;
  return `Doors lead to the ${text}. Walk onto the doorway to step through.`;
}
