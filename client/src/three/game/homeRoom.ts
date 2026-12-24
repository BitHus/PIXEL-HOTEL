// P24-6 (24 Dec): what a bought piece may do in the room you stand in. The rule (which room takes it) is shared fitsRoomKind; this is
// only when placing starts by itself and the words on the buy card, so the two never disagree.
import { fitsRoomKind, isPublicRoomId, type FurnitureType, type Room } from '@pixel-hotel/shared';
import { WHERE } from '../../ui/catalogPanel.ts';

/** The first piece you buy goes straight into placing only in its own home: the tavern or the hotel room. */
export function placesAtOnce(t: FurnitureType, room: Room): boolean {
  return (room.kind === 'shop' || room.kind === 'hotel') && !isPublicRoomId(room.id) && fitsRoomKind(t, room);
}

/** Where a piece may stand, for the buy card. In the cellar it names the cellar too when the piece may stand there. */
export function whereFor(t: FurnitureType, room: Room): string {
  return room.kind === 'cellar' && t.placeIn === 'both' ? 'the hotel room, the tavern or this cellar' : WHERE[t.placeIn];
}
