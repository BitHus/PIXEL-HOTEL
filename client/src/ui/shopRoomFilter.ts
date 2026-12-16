import { fitsRoomKind, getFurnitureType, isPublicRoomId, type HubGood, type Room } from '@pixel-hotel/shared';

/** Scope the filter to Furniture. The catalog root, search and featured shortcut always use the full stock. */
export function shopRoomFilter(goods: readonly HubGood[], room: Room | null, path: readonly string[], onlyHere: boolean) {
  if (!room || isPublicRoomId(room.id) || room.kind === 'lakeside' || path[0] !== 'furniture') {
    return { available: false, goods };
  }
  return {
    available: true,
    goods: onlyHere ? goods.filter(g => g.kind !== 'furniture' || fitsRoomKind(getFurnitureType(g.id), room)) : goods,
  };
}
