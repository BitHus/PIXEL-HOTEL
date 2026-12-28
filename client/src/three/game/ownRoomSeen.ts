// 27 DEC: did the player ever stand in the own hotel room? A device mark (no save change); Try next stops offering the room then.
import type { SaveStorage } from '../../api/saveStorage.ts';

export const OWN_ROOM_SEEN_KEY = 'pixel-hotel.own-room-seen'; // accountReset.ts FIRST_HOUR_KEYS

/** Call it often with the room shown now; it writes once. */
export function ownRoomMark(store: Pick<SaveStorage, 'get' | 'set'>): (roomId: number, ownRoomId: number | undefined) => void {
  let seen = store.get(OWN_ROOM_SEEN_KEY) !== null;
  return (roomId, ownRoomId) => {
    if (seen || roomId !== ownRoomId) return;
    seen = true;
    store.set(OWN_ROOM_SEEN_KEY, '1');
  };
}
