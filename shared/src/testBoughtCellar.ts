// TEST HELP ONLY: a cellar as it was bought before SAVE 92 (300 gems, ledger 'build' 'the cellar', two loose casks, whole and with the working vault).
import { cellarRackSpot, CELLAR_BOUGHT, nextRoomId } from './cellarRooms.ts';
import { BUILD_CELL } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createRoom } from './room.ts';

/** The same save without the cellar every new game starts with. */
export function withoutCellar(state: GameState): GameState {
  const { cellarRoomId: id, ...player } = state.player;
  return id === undefined ? state : { ...state, player, rooms: state.rooms.filter((r) => r.id !== id), items: state.items.filter((i) => i.roomId !== id) };
}

export function boughtCellar(state: GameState, at: number): GameState {
  const from = withoutCellar(state);
  const paid = applyChange({ ...from, player: { ...from.player, wallet: { ...from.player.wallet, gems: from.player.wallet.gems + 300 } } }, { reason: 'build', gems: -300, addFurniture: [...CELLAR_BOUGHT], note: 'the cellar' }, at)!;
  const room = createRoom(nextRoomId(paid.rooms), 'cellar', 1, paid.player.id);
  const first = paid.items.length - CELLAR_BOUGHT.length;
  const items = paid.items.map((i, k) => (k < first ? i : { ...i, roomId: room.id, x: cellarRackSpot(room) + (k - first - 0.5) * BUILD_CELL, y: 32, facing: 'down' as const }));
  return { ...paid, items, rooms: [...paid.rooms, room], player: { ...paid.player, cellarRoomId: room.id } };
}
