// CEL-2/CEL-4 (docs/PLAN-CELLAR.md): the attached KITCHEN and CELLAR rooms. Pure.
//
// - The kitchen is NOT a room any more (owner 18 Nov): an open annex of the tavern floor (room.ts roomAnnex, kitchen.ts); dissolveKitchenRoom is migration 36 -> 37, moveKitchenToAnnex 38 -> 39, growKitchenAnnex 39 -> 40.
// - Every player has a cellar from the first minute, free (owner 30 Dec; giveCellar: bare, a bit run down, one loose cask). Before SAVE 92 it was bought
//   (300 gems, level 2) or came free with a keg rack (migration 35 -> 36, racks moved in). Racks allowed per level: CELLAR_RACK_MAX_BY_LEVEL (furniture.ts canPlace).
// - Brews, cooks and casks are keyed by furniture uid, so moving a machine between rooms changes nothing about a batch in progress.

import { BUILD_CELL, CELLAR_RACK_MAX_BY_LEVEL, type RoomLevel } from './config.ts';
import { footprintRect, FURNITURE_TYPES, getFurnitureType, nearestValidPlacement, pickUpItem, ridersOf } from './furniture.ts';
import { isBarPiece } from './barExtension.ts';
import { VAULT_ARCHES } from './cellarFixtures.ts';
import { kitchenZone } from './kitchen.ts';
import { blockKey, cellRectOf, rectInsideFloor, roomAnnex, roomAtLevel } from './room.ts';
import type { GameState } from './gameState.ts';
import { clearDoorSpots } from './innDoorClear.ts';
import { applyChange } from './ledger.ts';
import { wearRoom } from './restore.ts';
import { returnOrphanBrews } from './brewing.ts';
import { returnOrphanCasks } from './casks.ts';
import { returnOrphanCooks } from './cooking.ts';
import { returnOrphanWorks } from './stations.ts';
import { createRoom, type Room } from './room.ts';
import type { FurnitureItem, Player, Rect } from './types.ts';

/** The next free room id. */
export function nextRoomId(rooms: readonly Room[]): number {
  return rooms.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

/** What stands in a cellar that was just given: one loose cask, in the first niche (the player buys or makes the rest). */
export const CELLAR_START = ['cellar_cask'] as const;
/** What a cellar bought before SAVE 92 came with. */
export const CELLAR_BOUGHT = ['cellar_cask', 'cellar_cask'] as const;

/** x of the middle of the free casks of a new cellar (each stands half a cell beside it): just right of the stair door, under the ledger board (stores and stations fill the rest). */
export function cellarRackSpot(room: Pick<Room, 'w'>): number {
  return Math.min(160, room.w / 2);
}

/** How many keg racks a cellar of this level takes. */
export function cellarRackCap(level: RoomLevel): number {
  return CELLAR_RACK_MAX_BY_LEVEL[level - 1] ?? 0;
}

/** Floor pieces of the tavern for which `want` is true, in uid order (what rides on them comes along). */
function movable(state: GameState, want: (typeId: string) => boolean): FurnitureItem[] {
  return state.items.filter((i) => i.roomId === state.tavern.roomId && i.onItemUid === null && want(i.typeId)).sort((a, b) => a.uid - b.uid);
}

/** Moves items to the nearest free cells. Legacy rack migrations keep their original starting point. */
function moveInto(state: GameState, room: Room, list: readonly FurnitureItem[], want = { x: room.w / 2, y: Math.min(room.h - 96, 96) }): GameState {
  let items = state.items;
  for (const it of list) {
    const type = getFurnitureType(it.typeId);
    const riders = ridersOf(items, it.uid);
    const rest = items.filter((i) => i.uid !== it.uid && !riders.some((r) => r.uid === i.uid));
    const pose = nearestValidPlacement(room, rest, type, it.facing, want);
    if (!pose) {
      items = pickUpItem(items, it.uid);
      continue;
    }
    const dx = pose.x - it.x;
    const dy = pose.y - it.y;
    items = items.map((i) => (i.uid === it.uid ? { ...i, roomId: room.id, x: pose.x, y: pose.y, facing: pose.facing } : riders.some((r) => r.uid === i.uid) ? { ...i, roomId: room.id, x: i.x + dx, y: i.y + dy } : i));
  }
  return { ...state, items };
}

/** A batch whose machine went to the bag gives its crops back (the same rule as picking a machine up). */
export function settleOrphans(state: GameState): GameState {
  const at = state.tavern.updatedAt;
  return returnOrphanWorks(returnOrphanCasks(returnOrphanCooks(returnOrphanBrews(state, at), at), at), at);
}

/**
 * Migration 36 -> 37 (owner 18 Nov): the kitchen is no longer a room but a walled area of the tavern (since changed again, see moveKitchenToAnnex). A save with a kitchen
 * room gets it dissolved: its pieces move into the tavern's kitchen zone (nearest free cells), the room goes, Player.kitchenRoomId goes.
 * Brews, cooks and casks are keyed by furniture uid, so batches in progress stay exact. The player standing in the kitchen
 * room is put in the tavern.
 */
export function dissolveKitchenRoom(state: GameState): GameState {
  const legacy = state.player as Player & { kitchenRoomId?: number };
  const kid = legacy.kitchenRoomId;
  const { kitchenRoomId: _k, ...playerRest } = legacy;
  let next: GameState = { ...state, player: playerRest as Player };
  const tavern = next.rooms.find((r) => r.id === next.tavern.roomId);
  if (!tavern) return next;
  // move the kitchen room's items into the tavern's kitchen zone
  if (kid !== undefined) {
    const zone = kitchenZone(tavern);
    const want = zone ? { x: zone.x + zone.w / 2, y: zone.y + zone.h - BUILD_CELL } : { x: tavern.w / 2, y: 96 };
    let its = next.items;
    const floor = its.filter((i) => i.roomId === kid && i.onItemUid === null).sort((a, b) => a.uid - b.uid);
    for (const it of floor) {
      const type = getFurnitureType(it.typeId);
      const riders = ridersOf(its, it.uid);
      const rest = its.filter((i) => i.uid !== it.uid && !riders.some((r) => r.uid === i.uid));
      const pose = type.wall ? null : nearestValidPlacement(tavern, rest, type, it.facing, want);
      if (!pose) {
        its = pickUpItem(its, it.uid);
        continue;
      }
      const dx = pose.x - it.x;
      const dy = pose.y - it.y;
      its = its.map((i) => (i.uid === it.uid ? { ...i, roomId: tavern.id, x: pose.x, y: pose.y, facing: pose.facing } : riders.some((r) => r.uid === i.uid) ? { ...i, roomId: tavern.id, x: i.x + dx, y: i.y + dy } : i));
    }
    // anything left in the room (wall items) goes to the bag
    its = its.map((i) => (i.roomId === kid ? { ...i, roomId: null, onItemUid: null } : i));
    next = { ...next, items: its, rooms: next.rooms.filter((r) => r.id !== kid), currentRoomId: next.currentRoomId === kid ? tavern.id : next.currentRoomId };
  }
  return settleOrphans(next);
}

/** Migration 35 -> 36: the cellar for a save that owns keg racks (free); the racks in the tavern move in, the level follows their number. */
export function addCellarForRacks(state: GameState): GameState {
  if (state.player.cellarRoomId !== undefined && state.rooms.some((r) => r.id === state.player.cellarRoomId)) return state;
  if (!state.items.some((i) => getFurnitureType(i.typeId).casks === true)) return state;
  const racks = movable(state, (t) => getFurnitureType(t).casks === true);
  const owned = state.items.filter((i) => getFurnitureType(i.typeId).casks === true).length;
  const level: RoomLevel = owned <= CELLAR_RACK_MAX_BY_LEVEL[0] ? 1 : owned <= CELLAR_RACK_MAX_BY_LEVEL[1] ? 2 : 3;
  const room = createRoom(nextRoomId(state.rooms), 'cellar', level, state.player.id);
  let next: GameState = { ...state, rooms: [...state.rooms, room], player: { ...state.player, cellarRoomId: room.id } };
  next = moveInto(next, room, racks);
  next = clearDoorSpots(next, state.tavern.roomId, state.tavern.updatedAt).state;
  return settleOrphans(next);
}

/**
 * The cellar every player has (SAVE 92, owner 30 Dec: at once and free). A save without one gets it: level 1, bare, a bit run down, with one loose cask
 * (ledger 'start'). A save that has a cellar comes back unchanged. For a new game, the migration 91 -> 92 and a save that somehow lost the room.
 */
export function giveCellar(state: GameState, at: number): GameState {
  if (state.rooms.some((r) => r.id === state.player.cellarRoomId && r.kind === 'cellar') || !state.rooms.some((r) => r.id === state.tavern.roomId)) return state;
  // The cellar is there, only the save lost its number: that one again (the fullest, should there be two), never a second.
  const held = (r: Room): number => state.items.filter((i) => i.roomId === r.id).length;
  const own = state.rooms.filter((r) => r.kind === 'cellar').sort((a, b) => held(b) - held(a))[0];
  if (own) return { ...state, player: { ...state.player, cellarRoomId: own.id } };
  // A piece this build does not know waits aside: the repair after the migrations decides about it (it must never stop a save from loading).
  const known = new Set(FURNITURE_TYPES.map((t) => t.id));
  const odd = state.items.filter((i) => !known.has(i.typeId));
  const gift = applyChange({ ...state, items: state.items.filter((i) => known.has(i.typeId)) }, { reason: 'start', addFurniture: [...CELLAR_START], note: 'your cellar' }, at);
  if (!gift) return state;
  const room = wearRoom({ ...createRoom(nextRoomId(gift.rooms), 'cellar', 1, gift.player.id), planV: 4 });
  const next: GameState = { ...gift, rooms: [...gift.rooms, room], player: { ...gift.player, cellarRoomId: room.id } };
  const placed = moveInto(next, room, gift.items.slice(-CELLAR_START.length), { x: VAULT_ARCHES[1] * BUILD_CELL, y: BUILD_CELL / 2 });
  const clear = clearDoorSpots(placed, state.tavern.roomId, at).state;
  return odd.length ? { ...clear, items: [...clear.items, ...odd] } : clear;
}

/**
 * Migration 91 -> 92: the 300 gems of a cellar that was bought come back, once. The ledger shows the purchase; a long ledger
 * folds its oldest lines into a count per reason, and 'build' was only ever used for buying a cellar: that count is the proof then.
 * Before SAVE 45 it was paid in gold, which became gems one for one. A save that already shows the refund gets nothing. */
export function refundCellar(state: GameState, at: number): GameState {
  const ledger = Array.isArray(state.ledger) ? state.ledger : [];
  if (ledger.some((e) => e?.note === CELLAR_REFUND_NOTE)) return state;
  const price = (e: GameState['ledger'][number]): number => -(e.gemsDelta || e.goldDelta || 0);
  const paid = ledger.find((e) => e?.reason === 'build' && e.note === 'the cellar' && Number.isInteger(price(e)) && price(e) > 0);
  const folded = (state.quests?.folded?.build?.n ?? 0) > 0;
  if (!paid && !folded) return state;
  return applyChange(state, { reason: 'build', gems: paid ? Math.min(CELLAR_WAS_COST, price(paid)) : CELLAR_WAS_COST, note: CELLAR_REFUND_NOTE }, at) ?? state;
}
/** The price of the cellar before SAVE 92. */
const CELLAR_WAS_COST = 300;
export const CELLAR_REFUND_NOTE = 'the cellar is free now';

/** The old kitchen zones (cells, per tavern shape and level) from before the annex (save 37 and 38): only the migration 38 -> 39 reads them. */
const LEGACY_KITCHEN_ZONES: Record<string, { x: number; y: number; w: number; h: number }[]> = {
  square_shop: [{ x: 7, y: 0, w: 3, h: 3 }, { x: 7, y: 0, w: 4, h: 4 }, { x: 7, y: 0, w: 5, h: 4 }],
  long: [{ x: 8, y: 0, w: 3, h: 3 }, { x: 8, y: 0, w: 4, h: 4 }, { x: 8, y: 0, w: 5, h: 4 }],
  l_shape: [{ x: 7, y: 2, w: 3, h: 3 }, { x: 7, y: 2, w: 4, h: 4 }, { x: 7, y: 2, w: 5, h: 4 }],
  plus: [{ x: 12, y: 0, w: 2, h: 3 }, { x: 12, y: 0, w: 4, h: 3 }, { x: 12, y: 0, w: 6, h: 4 }],
  wide_hall: [{ x: 9, y: 0, w: 3, h: 3 }, { x: 9, y: 0, w: 4, h: 3 }, { x: 9, y: 0, w: 5, h: 4 }],
};

/**
 * Migration 38 -> 39 (owner 18 Nov): the kitchen is an ATTACHED ANNEX of the tavern (room.ts roomAnnex), not a walled ring inside it. The tavern's size grows by the
 * annex (room.w and h follow); every floor piece that stood inside the old kitchen zone moves into the annex's inside (nearest free cell; riders come along; what
 * does not fit goes to the bag). Brews, cooks and casks are keyed by furniture uid, so batches in progress stay exact. The old ring simply no longer exists.
 */
export function moveKitchenToAnnex(state: GameState): GameState {
  const old = state.rooms.find((r) => r.id === state.tavern.roomId);
  if (!old || old.kind !== 'shop') return state;
  const tavern = roomAtLevel(old, old.level);
  let next: GameState = { ...state, rooms: state.rooms.map((r) => (r.id === tavern.id ? tavern : r)) };
  const zone = kitchenZone(tavern);
  const legacy = LEGACY_KITCHEN_ZONES[tavern.shape]?.[tavern.level - 1];
  if (!zone || !legacy) return next;
  const was: Rect = { x: legacy.x * BUILD_CELL, y: legacy.y * BUILD_CELL, w: legacy.w * BUILD_CELL, h: legacy.h * BUILD_CELL };
  let items = next.items;
  const stood = (i: FurnitureItem): boolean => {
    const t = getFurnitureType(i.typeId);
    if (i.roomId !== tavern.id || i.onItemUid !== null || t.wall || isBarPiece(t)) return false;
    // The stove was ONE cell in those saves (it is 2 x 1 since save 41): judge it by its old footprint.
    const fp = i.typeId === 'stove' ? { x: i.x - BUILD_CELL / 2, y: i.y - BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL } : footprintRect(i, t);
    return fp.x >= was.x && fp.y >= was.y && fp.x + fp.w <= was.x + was.w && fp.y + fp.h <= was.y + was.h;
  };
  const want = { x: zone.x + zone.w / 2, y: zone.y + zone.h / 2 };
  for (const it of next.items.filter(stood).sort((a, b) => a.uid - b.uid)) {
    const type = getFurnitureType(it.typeId);
    const riders = ridersOf(items, it.uid);
    const rest = items.filter((i) => i.uid !== it.uid && !riders.some((r) => r.uid === i.uid));
    const pose = nearestValidPlacement(tavern, rest, type, it.facing, want);
    if (!pose) {
      items = pickUpItem(items, it.uid);
      continue;
    }
    const dx = pose.x - it.x;
    const dy = pose.y - it.y;
    items = items.map((i) => (i.uid === it.uid ? { ...i, x: pose.x, y: pose.y, facing: pose.facing } : riders.some((r) => r.uid === i.uid) ? { ...i, x: i.x + dx, y: i.y + dy } : i));
  }
  return settleOrphans({ ...next, items });
}

/**
 * Migration 39 -> 40 (owner 18 Nov, the kitchen is OPEN and bigger): the annex rectangle of every tavern shape and level grew (same top-left corner, so the old annex is inside the new
 * one) and its partition wall and doorway are gone. A tavern's saved size (room.w, h) follows the new floor. Floor pieces keep their place; one that no longer stands on the floor (it
 * cannot happen with the shipped data, but a save may hold anything) goes to the nearest free cell, else the bag; riders come along. Brews, cooks and casks are keyed by uid and stay exact.
 */
export function growKitchenAnnex(state: GameState): GameState {
  let next: GameState = { ...state, rooms: state.rooms.map((r) => (r.kind === 'shop' ? roomAtLevel(r, r.level) : r)) };
  for (const tavern of next.rooms.filter((r) => r.kind === 'shop')) {
    let items = next.items;
    const off = (i: FurnitureItem): boolean => {
      const t = getFurnitureType(i.typeId);
      return i.roomId === tavern.id && i.onItemUid === null && !t.wall && !rectInsideFloor(tavern, footprintRect(i, t));
    };
    for (const it of next.items.filter(off).sort((a, b) => a.uid - b.uid)) {
      const type = getFurnitureType(it.typeId);
      if (isBarPiece(type)) continue;
      const riders = ridersOf(items, it.uid);
      const rest = items.filter((i) => i.uid !== it.uid && !riders.some((r) => r.uid === i.uid));
      const pose = nearestValidPlacement(tavern, rest, type, it.facing, { x: it.x, y: it.y });
      if (!pose) {
        items = pickUpItem(items, it.uid);
        continue;
      }
      const dx = pose.x - it.x;
      const dy = pose.y - it.y;
      items = items.map((i) => (i.uid === it.uid ? { ...i, x: pose.x, y: pose.y, facing: pose.facing } : riders.some((r) => r.uid === i.uid) ? { ...i, x: i.x + dx, y: i.y + dy } : i));
    }
    next = { ...next, items };
  }
  return settleOrphans(next);
}

/**
 * A room that grew from `from` to `to` (upgradeRoom): whatever stood in the old kitchen annex (floor pieces with their riders, blocks, plants) moves with the annex, which
 * hangs under the main floor and so moves down when the room grows. Items on the new annex partition or doorway cells cannot occur (the annex is new floor).
 */
export function shiftAnnexContents(state: GameState, from: Room, to: Room): GameState {
  const a = roomAnnex(from);
  const b = roomAnnex(to);
  if (!a || !b || (a.x === b.x && a.y === b.y)) return state;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const inA = (r: Rect): boolean => r.x >= a.x && r.y >= a.y && r.x + r.w <= a.x + a.w && r.y + r.h <= a.y + a.h;
  const moved = new Set<number>();
  for (const i of state.items) {
    const t = getFurnitureType(i.typeId);
    if (i.roomId === from.id && i.onItemUid === null && !t.wall && inA(footprintRect(i, t))) moved.add(i.uid);
  }
  const items = state.items.map((i) => (moved.has(i.uid) || (i.onItemUid !== null && moved.has(i.onItemUid)) ? { ...i, x: i.x + dx, y: i.y + dy } : i));
  const shiftKey = (key: string): string => {
    const [c, r] = key.split(',').map(Number) as [number, number];
    return inA(cellRectOf(c, r)) ? blockKey(c + dx / BUILD_CELL, r + dy / BUILD_CELL) : key;
  };
  const remap = <T>(m: Record<string, T> | undefined): Record<string, T> => {
    const out: Record<string, T> = {};
    for (const [k, v] of Object.entries(m ?? {})) out[shiftKey(k)] = v;
    return out;
  };
  return { ...state, items, rooms: state.rooms.map((r) => (r.id === to.id ? { ...r, blocks: remap(r.blocks), plants: remap(r.plants) } : r)) };
}
