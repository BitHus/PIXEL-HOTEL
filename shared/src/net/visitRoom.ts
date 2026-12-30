// ONLINE S2 VISITED ROOM AS A LIVE SPACE (docs/PLAN-ONLINE-TEST-2ACC.md S2 = O5): the read-only RoomView a visitor gets (built by the
// server from the host's stored cloud save, a whitelist) becomes a plain Room + items, and that becomes the live space `room:<key>`.
// The server walks members on it, the visitor's client draws and walks on the SAME room, so both grids agree. Pure; unknown room
// shapes give null, unknown furniture types, blocks and seeds are skipped (an old or newer save still shows what this build knows).
import { isBlockId, type BlockCell } from '../blockTypes.ts';
import { WALL_BAND } from '../config/world.ts';
import { stairFacing } from '../stairs.ts';
import { getFurnitureType, type FurnitureLookup } from '../furniture.ts';
import { isSeedId } from '../materials.ts';
import type { RoomLevel } from '../config/world.ts';
import { createRoom, doorZoneRect, getRoomShape, type Plant, type Room } from '../room.ts';
import type { FurnitureItem, Point } from '../types.ts';
import { parseSpaceId, type LiveSpaceId } from './live.ts';
import { liveRoomSpace, type LiveSpaceDef } from './liveSpace.ts';
import type { RoomView, RoomViewItem } from './protocol.ts';
import { FISH_TYPES } from '../fish.ts';
import { FIRST_FISH, sizeShare, type TankFish } from '../fishShow.ts';
import { isShowableId, showKindOf, showSlotsOf, visitShowcaseView, type ShowcaseView } from '../showcase.ts';

/** The room id a visited room gets on the visitor's screen (a data room: negative, never saved; the square is -100, the carnival -101). */
export const VISIT_ROOM_ID = -200;
/** People in one visited room at most (host + visitors; owner 4 Dec S2). The square and the hotel keep LIVE_SPACE_MAX. */
export const LIVE_ROOM_MAX = 12;
/** The room kinds that can be a live room (the same rule as the server's VISITABLE_KINDS: owner 19 Nov, the suite only). */
export const LIVE_ROOM_KINDS: readonly string[] = ['hotel'];

/** The key of a public name as the server stores it (public_name_key): trimmed, spaces collapsed, lower case. */
export const liveRoomKey = (publicName: string): string => publicName.trim().replace(/\s+/g, ' ').toLowerCase();

/** The live space id of a player's room by their public name, or null when the name cannot be a room key. */
export const liveRoomId = (publicName: string): LiveSpaceId | null => parseSpaceId(`room:${liveRoomKey(publicName)}`);

/** The public name key inside a `room:<key>` id (null for the square and the hotel). */
export const liveRoomKeyOf = (id: LiveSpaceId): string | null => (id.startsWith('room:') ? id.slice(5) : null);

const knownType = (lookup: FurnitureLookup) => (typeId: string): boolean => {
  try {
    return lookup(typeId) !== undefined;
  } catch {
    return false;
  }
};

/** A room level out of a save or view: 1, 2 or 3. */
export const viewLevel = (n: number): RoomLevel => Math.min(3, Math.max(1, Math.round(n) || 1)) as RoomLevel;

/** The Room and placed items of a view, ready for the room view and the nav grid; null = a kind or shape this build cannot show. */
/**
 * SHOWCASES FOR VISITORS (19 Dec): the shown ids of a view item, checked (a showcase type of this build, at most its slots, each id a thing
 * that kind may show, else an empty slot); undefined when nothing is shown or the piece is no showcase.
 */
export function viewShown(i: Pick<RoomViewItem, 'typeId' | 'shown'>): { ids: (string | null)[] } | undefined {
  if (!Array.isArray(i.shown)) return undefined;
  let kind: ReturnType<typeof showKindOf> = null;
  try {
    kind = showKindOf(i.typeId);
  } catch {
    return undefined;
  }
  if (!kind || kind === 'tank' || kind === 'trophy') return undefined; // these travel as `swim` and `rec`
  const ids = Array.from({ length: showSlotsOf(i.typeId) }, (_, n) => {
    const s = i.shown?.[n];
    return typeof s === 'string' && isShowableId(kind, s) ? s : null;
  });
  return ids.some((s) => s !== null) ? { ids } : undefined;
}

/** The plaque record of a view item when it is a sane one (positive, finite); else null. */
const viewRecord = (r: RoomViewItem['rec']): { cm: number; g: number } | null =>
  r && Number.isFinite(r.cm) && r.cm > 0 ? { cm: r.cm, g: Number.isFinite(r.g) && r.g > 0 ? r.g : 0 } : null;

/** The fish of a view's aquarium, checked: kinds this build knows, at most as many as fit, a length that kind can have. */
export function viewSwim(i: Pick<RoomViewItem, 'typeId' | 'swim'>): TankFish[] {
  if (!Array.isArray(i.swim)) return FIRST_FISH.slice(0, showSlotsOf(i.typeId)); // an older server: water without a fish looks broken
  return i.swim.slice(0, showSlotsOf(i.typeId)).flatMap((f) => {
    const type = FISH_TYPES.find((t) => t.id === f?.id);
    if (!type || !Number.isFinite(f.cm) || f.cm <= 0) return [];
    const cm = Math.min(f.cm, type.maxCm ?? f.cm);
    return [{ id: type.id, cm, rank: type.rank, size: sizeShare(type, cm) }];
  });
}

/** The read-only showcase views of a visited room's pieces, by uid (what the visitor's panel and the room's shelves show). */
export function visitShowcases(view: RoomView, items: readonly FurnitureItem[]): Map<number, ShowcaseView> {
  const seen = new Map(view.items.map((i) => [i.uid, i] as const));
  const out = new Map<number, ShowcaseView>();
  for (const item of items) {
    let v: ShowcaseView | null = null;
    try {
      const from = seen.get(item.uid);
      v = visitShowcaseView(item, viewRecord(from?.rec), from && showKindOf(item.typeId) === 'tank' ? viewSwim(from) : []);
    } catch {
      v = null;
    }
    if (v) out.set(item.uid, v);
  }
  return out;
}

/** Only the public hanging position, validated both on export and on receipt. */
export function viewHanging(i: Pick<RoomViewItem, 'wallSide' | 'z'>): Pick<RoomViewItem, 'wallSide' | 'z'> {
  const { wallSide, z } = i;
  if (wallSide !== 'left' && wallSide !== 'right' && wallSide !== 'front') return {};
  return { wallSide, z: typeof z === 'number' && z >= 0 && z <= WALL_BAND ? z : 0 };
}

export function roomFromView(view: RoomView, id = VISIT_ROOM_ID, lookup: FurnitureLookup = getFurnitureType): { room: Room; items: FurnitureItem[] } | null {
  const v = view.room;
  if (!LIVE_ROOM_KINDS.includes(v.kind)) return null;
  try {
    getRoomShape(v.shape);
  } catch {
    return null;
  }
  const level = viewLevel(v.level);
  const size = createRoom(id, v.kind, level, 0, v.shape); // S2: the size of the shape, never what a save or view says
  const blocks: Record<string, BlockCell[]> = {};
  for (const [k, ids] of Object.entries(v.blocks ?? {})) {
    const stack: BlockCell[] = [];
    for (const [level, id] of ids.entries()) {
      if (!isBlockId(id)) continue;
      const facing = stairFacing(v.blockFacings?.[k]?.[level]);
      stack.push({ id, hits: 0, hitAt: 0, ...(facing ? { facing } : {}) });
    }
    if (stack.length) blocks[k] = stack;
  }
  const plants: Record<string, Plant> = {};
  for (const [k, p] of Object.entries(v.plants ?? {})) {
    if (!isSeedId(p.seed)) continue;
    const plant: Plant = { seed: p.seed, plantedAt: p.plantedAt, readyAt: p.readyAt };
    if (p.with && isSeedId(p.with)) plant.with = p.with;
    plants[k] = plant;
  }
  const room: Room = {
    id, kind: v.kind, level, shape: v.shape, w: size.w, h: size.h, floorStyle: v.floorStyle, floorCells: { ...v.floorCells }, wallStyle: v.wallStyle,
    blocks, plants, ownerId: 0, private: false,
  };
  const known = knownType(lookup);
  const items: FurnitureItem[] = [];
  const uids = new Set<number>();
  for (const i of view.items) {
    if (!known(i.typeId) || uids.has(i.uid)) continue;
    uids.add(i.uid);
    const item: FurnitureItem = { uid: i.uid, typeId: i.typeId, ownerId: 0, roomId: id, x: i.x, y: i.y, facing: i.facing, onItemUid: i.onItemUid };
    Object.assign(item, viewHanging(i));
    if (i.on === false) item.on = false;
    const shown = viewShown(i);
    if (shown) item.shown = shown;
    items.push(item);
  }
  // A piece on a surface that did not come along goes too (it would float).
  return { room, items: items.filter((i) => i.onItemUid === null || uids.has(i.onItemUid)) };
}

/** Where a visitor (and the host) appears in a visited room: the middle of its door zone (always free, CLAUDE.md 5). */
export function roomArrival(room: Room): Point {
  const z = doorZoneRect(room);
  return { x: z.x + z.w / 2, y: z.y + z.h / 2 };
}

/** The live space of a visited room, or null (a kind or shape this build cannot show). */
export function roomViewSpace(id: LiveSpaceId, view: RoomView, lookup: FurnitureLookup = getFurnitureType): LiveSpaceDef | null {
  const made = roomFromView(view, VISIT_ROOM_ID, lookup);
  if (!made) return null;
  return liveRoomSpace(id, made.room, made.items, roomArrival(made.room), lookup);
}
