// D6 / A2 (owner 14 Dec): guests see what is NEW in the tavern. "That lamp wasn't here yesterday." One line per newly placed piece,
// once. "New" = a uid above the watermark the caller keeps (the client keeps it on the device, so no SAVE change); the bar, its till
// and taps and anything in the kitchen annex never count (that is work, not decor). The nearest guest at a table or the bar within
// NOTICE_RANGE_PX says it, at most one line per NOTICE_GAP_MS. Look and talk only: nothing in the game changes. Pure.

import { NOTICE_GAP_MS, NOTICE_RANGE_PX } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import { NPC_LINES } from './npcTalk.ts';
import { roomAnnex, type Room } from './room.ts';
import type { Guest } from './tavern.ts';
import type { FurnitureItem } from './types.ts';

export interface PieceNotice {
  guestId: number;
  uid: number;
  typeId: string;
  /** The guest's line with the piece's name in it. */
  text: string;
}

/** Guests who look around: seated at a table, or waiting / drinking at the bar. */
const LOOKING: ReadonlySet<Guest['phase']> = new Set(['settle', 'order', 'eat', 'no_menu', 'bar_wait', 'bar_drink']);

/** True when a placed item is a piece guests would remark on (not the bar, till, taps or a kitchen annex piece). */
export function noticeable(room: Room, item: FurnitureItem): boolean {
  if (item.roomId !== room.id) return false;
  const t = getFurnitureType(item.typeId);
  if (t.autotile === 'bar' || t.servedFromBehind || t.barExtension || t.taps || t.till) return false;
  const a = roomAnnex(room);
  return !(a && item.x >= a.x && item.x < a.x + a.w && item.y > a.y && item.y <= a.y + a.h);
}

/** The highest uid among the room's placed pieces (the first watermark: what stands now is never "new"). */
export function noticeWatermark(room: Room, items: readonly FurnitureItem[]): number {
  let m = 0;
  for (const i of items) if (i.roomId === room.id && i.uid > m) m = i.uid;
  return m;
}

/** The line for a piece (stable: the uid picks it, so the same piece always gets the same words). */
export function noticeLine(name: string, uid: number): string {
  const list = NPC_LINES.notice_new;
  return (list[Math.abs(uid) % list.length] ?? '').replace('{item}', name.toLowerCase());
}

/**
 * The next new-piece line, or null: the oldest noticeable piece above `knownUid` that a looking guest within NOTICE_RANGE_PX can see
 * (the nearest guest says it), and only when NOTICE_GAP_MS passed since `lastAt`. The caller raises its watermark to the returned uid.
 */
export function newPieceNotice(o: {
  room: Room;
  items: readonly FurnitureItem[];
  guests: readonly Guest[];
  knownUid: number;
  nowMs: number;
  lastAt: number;
}): PieceNotice | null {
  if (o.nowMs - o.lastAt < NOTICE_GAP_MS) return null;
  const fresh = o.items.filter((i) => i.uid > o.knownUid && noticeable(o.room, i)).sort((a, b) => a.uid - b.uid);
  const lookers = o.guests.filter((g) => LOOKING.has(g.phase) && g.path.length === 0);
  for (const i of fresh) {
    let best: { g: Guest; d: number } | null = null;
    for (const g of lookers) {
      const d = Math.hypot(g.x - i.x, g.y - i.y);
      if (d <= NOTICE_RANGE_PX && (!best || d < best.d || (d === best.d && g.id < best.g.id))) best = { g, d };
    }
    if (best) return { guestId: best.g.id, uid: i.uid, typeId: i.typeId, text: noticeLine(getFurnitureType(i.typeId).name, i.uid) };
  }
  return null;
}
