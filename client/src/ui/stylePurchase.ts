import { isPublicRoomId, type Room, type StyleKind } from '@pixel-hotel/shared';

/** What confirming a style purchase does in the current room. */
export function stylePurchase(room: Room | null, kind: StyleKind) {
  if (!room || isPublicRoomId(room.id)) {
    return { roomId: null, risky: false, where: 'Use Menu, then Remodel in your own room.' };
  }
  const risky = kind === 'floor' && Object.keys(room.floorCells ?? {}).length > 0;
  return {
    roomId: room.id,
    risky,
    where: risky ? 'Buying this floor erases all painted tiles in this room.' : 'Goes on this room when bought.',
  };
}
