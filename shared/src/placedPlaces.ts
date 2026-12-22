// R21-HB-E WHERE IS IT: in which of your rooms does a thing stand? Furniture by type, blocks by id, and a thing on show (curio shelf,
// jewel plinth) by its own id: it left the bag too. The land's terrain is not counted (a placed block there is the same as a grown one),
// nor is a fish plaque (it holds nothing). Pure and read only.
import type { GameState } from './gameState.ts';
import type { RoomKind } from './room.ts';
import { holdsBagThings, shownIds, showKindOf } from './showcase.ts';

export interface PlacedPlace {
  roomId: number;
  kind: RoomKind;
  count: number;
}

/** Per id every own room it stands in, in the order of the save's rooms. */
export function placedPlaces(state: Pick<GameState, 'items' | 'rooms' | 'player'>): Record<string, PlacedPlace[]> {
  const out: Record<string, PlacedPlace[]> = {};
  for (const room of state.rooms) {
    const n = new Map<string, number>();
    const add = (id: string): void => void n.set(id, (n.get(id) ?? 0) + 1);
    for (const i of state.items) {
      if (i.roomId !== room.id || i.ownerId !== state.player.id) continue;
      add(i.typeId);
      if (i.shown && holdsBagThings(showKindOf(i.typeId))) for (const id of shownIds(i)) if (id !== null) add(id);
    }
    for (const stack of Object.values(room.blocks ?? {})) for (const b of stack) add(b.id);
    for (const [id, count] of n) (out[id] ??= []).push({ roomId: room.id, kind: room.kind, count });
  }
  return out;
}
