// D6 / A2 (owner 14 Dec): a guest sees a newly placed tavern piece and says so, once per piece ("That lamp wasn't here yesterday").
// The rule is shared guestNotice.ts; here only the watermark (the highest uid already seen) is kept ON THE DEVICE (storage key
// NOTICE_KEY, not the save: no SAVE change), the guest turns toward the piece and talks, and the line goes to the chat log like any
// guest line. First run: everything standing now counts as seen, so an old tavern is never announced piece by piece.
import { newPieceNotice, noticeWatermark, type FurnitureItem, type Guest, type Room } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';

export const NOTICE_KEY = 'pb_tavern_noticed_uid';

export interface GuestNoticeDeps {
  storage?: SaveStorage | undefined;
  room: () => Room;
  items: () => readonly FurnitureItem[];
  guests: () => readonly Guest[];
  /** True while the player is in the tavern (the guests are drawn). */
  here: () => boolean;
  /** The guest turns toward the piece and talks. */
  turn: (guestId: number, at: { x: number; y: number }) => void;
  said: (text: string) => void;
}

/** Call tick() now and then (the tavern's 1 s clock). */
export function setupGuestNotice3d(d: GuestNoticeDeps): { tick(nowMs: number): void } {
  const stored = Number(d.storage?.get(NOTICE_KEY) ?? NaN);
  let known: number | null = Number.isFinite(stored) ? stored : null;
  let lastAt = -Infinity;
  const keep = (uid: number): void => {
    known = uid;
    d.storage?.set(NOTICE_KEY, String(uid));
  };
  return {
    tick(nowMs) {
      const room = d.room();
      if (room.kind !== 'shop') return;
      if (known === null) {
        keep(noticeWatermark(room, d.items()));
        return;
      }
      if (!d.here()) return;
      const r = newPieceNotice({ room, items: d.items(), guests: d.guests(), knownUid: known, nowMs, lastAt });
      if (!r) return;
      lastAt = nowMs;
      keep(r.uid);
      const item = d.items().find((i) => i.uid === r.uid);
      if (item) d.turn(r.guestId, item);
      d.said(r.text);
    },
  };
}
