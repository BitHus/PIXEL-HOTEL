// FH-S (LF12 part, owner OK 14 Dec): the hotel room shape is no longer asked in the start flow. A new game gets the default
// shape; the player may pick another shape later, free, while the suite is still EMPTY at level 1 (nothing placed, no
// blocks, plants or drops), so nothing can be lost or moved. Pure; the optional fields of the room stay (name, world type,
// styles, privacy). Erasing the painted cells of the old outline needs explicit confirmation.
import type { GameState } from './gameState.ts';
import { createRoom, shapesFor, type Room } from './room.ts';
import type { FurnitureItem } from './types.ts';

/** True when this room is the player's hotel room at level 1 with nothing in it (the client asks with what it drew). */
export function suiteShapeOpen(room: Room, items: readonly Pick<FurnitureItem, 'roomId'>[], hotelRoomId: number): boolean {
  if (room.kind !== 'hotel' || room.id !== hotelRoomId || room.level !== 1) return false;
  if (items.some((i) => i.roomId === room.id)) return false;
  if (Object.keys(room.blocks ?? {}).length > 0 || Object.keys(room.plants ?? {}).length > 0) return false;
  return (room.drops ?? []).length === 0;
}

/** True when this room is the player's hotel room at level 1 with nothing in it (the shape may still change). */
export function canReshapeHotel(state: GameState, roomId: number): boolean {
  const room = state.rooms.find((r) => r.id === roomId);
  return room !== undefined && suiteShapeOpen(room, state.items, state.player.hotelRoomId);
}

/** The suite in another hotel shape (level 1), or null when refused (not empty, unknown or same shape). */
export function reshapeHotel(state: GameState, roomId: number, shapeId: string, confirmedFloor?: Room['floorCells']): GameState | null {
  if (!canReshapeHotel(state, roomId)) return null;
  const room = state.rooms.find((r) => r.id === roomId) as Room;
  if (room.shape === shapeId || !shapesFor('hotel').some((s) => s.id === shapeId)) return null;
  // The floor may have changed since the panel opened. Only erase the exact pattern the player saw.
  const cells = Object.entries(room.floorCells ?? {});
  if (cells.length !== Object.keys(confirmedFloor ?? {}).length || cells.some(([key, style]) => confirmedFloor?.[key] !== style)) return null;
  const fresh = createRoom(room.id, 'hotel', 1, room.ownerId, shapeId);
  const { floorCells: _old, ...rest } = room;
  const next: Room = { ...rest, shape: fresh.shape, w: fresh.w, h: fresh.h };
  return { ...state, rooms: state.rooms.map((r) => (r.id === roomId ? next : r)) };
}
