// WORLD TYPE TAG (R5-1, TW0; docs/PLAN-TRADE-WORLDS.md): a player may tag an own visitable room with ONE type (Trade, Farm, Hang out,
// Collection, Fishing) so later lists (TW1) can show "Trade worlds". Solo for now: the tag is stored on the room and shown in its panel.
// Pure rules. Room.worldType is OPTIONAL: absent = no type, so old saves load unchanged (no SAVE bump, no migration).
// Only the room kinds that can be visited carry a tag (LIVE_ROOM_KINDS: the suite).
import type { GameState } from './gameState.ts';
import { LIVE_ROOM_KINDS } from './net/visitRoom.ts';
import type { Room } from './room.ts';

/** The world types, in picker order (ids never change; names are for the UI). */
export const WORLD_TYPES = ['trade', 'farm', 'hangout', 'collection', 'fishing'] as const;
export type WorldType = (typeof WORLD_TYPES)[number];

export const WORLD_TYPE_NAMES: Readonly<Record<WorldType, string>> = {
  trade: 'Trade', farm: 'Farm', hangout: 'Hang out', collection: 'Collection', fishing: 'Fishing',
};

/** True for a known world type id. */
export function isWorldType(x: unknown): x is WorldType {
  return typeof x === 'string' && (WORLD_TYPES as readonly string[]).includes(x);
}

/** Can this room carry a world type (a visitable kind)? */
export function canTagRoom(room: Pick<Room, 'kind'>): boolean {
  return LIVE_ROOM_KINDS.includes(room.kind);
}

/** The room's world type, or null (none, an unknown value from a hand-edited save, or a kind that cannot carry one). */
export function worldTypeOf(room: Pick<Room, 'kind' | 'worldType'>): WorldType | null {
  return canTagRoom(room) && isWorldType(room.worldType) ? room.worldType : null;
}

/** Sets (or clears with null) the world type of one of the player's rooms. Null = refused (no such room, a kind that cannot carry a
 *  type, an unknown type). Clearing removes the field, so an untagged room is stored exactly as before. */
export function setWorldType(state: GameState, roomId: number, type: WorldType | null): GameState | null {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room || !canTagRoom(room)) return null;
  if (type !== null && !isWorldType(type)) return null;
  const { worldType: _old, ...rest } = room;
  const next: Room = type === null ? rest : { ...rest, worldType: type };
  return { ...state, rooms: state.rooms.map((r) => (r.id === roomId ? next : r)) };
}
