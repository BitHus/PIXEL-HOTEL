import { canPlace, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { CELLAR_BOUGHT, cellarRackSpot } from './cellarRooms.ts';
import { BUILD_CELL } from './config.ts';
import { createRoom } from './room.ts';
import { addSeen, isSeen } from './seen.ts';
import type { FurnitureItem } from './types.ts';

const MARK = 'cellar:furnished';

// Two stores against opposite walls leave the middle aisle and the second rack bay open.
const STORES = [
  { typeId: 'barrel', x: 16, y: 32, facing: 'down' },
  { typeId: 'crate', x: 16, y: 64, facing: 'right' },
  { typeId: 'barrel', x: 496, y: 352, facing: 'down' },
  { typeId: 'crate', x: 496, y: 384, facing: 'down' },
  { typeId: 'barrel', x: 464, y: 384, facing: 'down' },
] as const;

/** Furnish the original level-one layout once. Never move a rack or cask or touch its ageing batches. */
export function furnishCellar(state: GameState, at: number): GameState {
  const { player } = state;
  if (player.cellarRoomId === undefined || isSeen(player.seen, MARK)) return state;
  const room = state.rooms.find(r => r.id === player.cellarRoomId);
  if (!room || room.kind !== 'cellar' || room.level !== 1 || room.ownerId !== player.id) return state;
  const original = createRoom(room.id, 'cellar', 1, player.id);
  if (room.shape !== original.shape || room.w !== original.w || room.h !== original.h ||
      room.floorStyle !== original.floorStyle || room.wallStyle !== original.wallStyle ||
      room.private || room.worldType || room.drops?.length || Object.keys(room.floorCells ?? {}).length ||
      Object.keys(room.blocks).length || Object.keys(room.plants).length) return state;
  const here = state.items.filter(i => i.roomId === room.id);
  // Untouched: the two loose casks of a new cellar, or the one rack of a cellar built before SAVE 78.
  const mid = cellarRackSpot(room);
  const stands = (i: FurnitureItem | undefined, typeId: string, xs: readonly number[]): boolean => i !== undefined && i.typeId === typeId && i.ownerId === player.id && xs.includes(i.x) && i.y === 32 && i.facing === 'down' && !i.rot && i.onItemUid === null;
  const asBuilt = here.length === 1 ? stands(here[0], 'keg_rack', [128, mid])
    : here.length === CELLAR_BOUGHT.length && CELLAR_BOUGHT.every((id, k) => stands(here[k], id, [128 + (k - 0.5) * BUILD_CELL, mid + (k - 0.5) * BUILD_CELL]));
  if (!asBuilt) return state;
  // If the original build has aged out of the ledger, a replacement rack could look identical.
  const build = state.ledger.find(e => e.reason === 'build' && e.note === 'the cellar');
  if (!here.every(i => build?.furnitureUids?.includes(i.uid))) return state;

  const gift = applyChange(state, { reason: 'start', addFurniture: STORES.map(p => p.typeId), note: 'cellar stores' }, at);
  if (!gift) return state;
  const items = [...state.items];
  for (const [i, pose] of STORES.entries()) {
    if (!canPlace(room, items, getFurnitureType(pose.typeId), pose.x, pose.y, pose.facing)) return state;
    items.push({ ...gift.items[state.items.length + i]!, roomId: room.id, ...pose });
  }
  const seen = addSeen(gift.player.seen, MARK, 1, at);
  return { ...gift, items, player: { ...gift.player, seen } };
}
