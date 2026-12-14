import { describe, expect, it } from 'vitest';
import { NOTICE_GAP_MS, NOTICE_RANGE_PX } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import { newPieceNotice, noticeable, noticeLine, noticeWatermark } from './guestNotice.ts';
import { NPC_LINES } from './npcTalk.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { Guest } from './tavern.ts';
import type { FurnitureItem } from './types.ts';

const s = createNewPlayer();
const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
const placed = s.items.filter((i) => i.roomId === room.id);
const table = placed.find((i) => getFurnitureType(i.typeId).seats.length === 0 && noticeable(room, i))!;
const guest = (id: number, x: number, y: number, phase: Guest['phase'] = 'order'): Guest => ({ id, x, y, phase, path: [] }) as unknown as Guest;

describe('D6 A2 guests notice a new piece', () => {
  it('lines: every one names the piece once and is short', () => {
    expect(NPC_LINES.notice_new.length).toBeGreaterThanOrEqual(6);
    for (const l of NPC_LINES.notice_new) {
      expect(l.split('{item}').length, l).toBe(2);
      expect(l.length, l).toBeLessThanOrEqual(48);
    }
    expect(noticeLine('Oak Lamp', 3)).toContain('oak lamp');
    expect(noticeLine('Oak Lamp', 3)).toBe(noticeLine('Oak Lamp', 3));
  });

  it('the bar, till and taps never count; the watermark covers what stands now', () => {
    for (const i of placed) {
      const t = getFurnitureType(i.typeId);
      if (t.autotile === 'bar' || t.taps || t.till) expect(noticeable(room, i), i.typeId).toBe(false);
    }
    const known = noticeWatermark(room, s.items);
    expect(newPieceNotice({ room, items: s.items, guests: [guest(-1, table.x, table.y)], knownUid: known, nowMs: 1e6, lastAt: 0 })).toBeNull();
  });

  it('a new piece: the nearest looking guest in range says it, once per gap', () => {
    const known = noticeWatermark(room, s.items);
    const fresh: FurnitureItem = { ...table, uid: known + 5 };
    const items = [...s.items, fresh];
    const near = guest(-2, fresh.x + 40, fresh.y);
    const nearer = guest(-3, fresh.x + 10, fresh.y);
    const walking = { ...guest(-4, fresh.x, fresh.y), path: [{ x: 0, y: 0 }] } as Guest;
    const r = newPieceNotice({ room, items, guests: [near, nearer, walking], knownUid: known, nowMs: 50_000, lastAt: 0 });
    expect(r).toEqual({ guestId: -3, uid: fresh.uid, typeId: fresh.typeId, text: noticeLine(getFurnitureType(fresh.typeId).name, fresh.uid) });
    // Too soon after the last line, nobody in range, or already known: nothing.
    expect(newPieceNotice({ room, items, guests: [nearer], knownUid: known, nowMs: 50_000, lastAt: 50_000 - NOTICE_GAP_MS + 1 })).toBeNull();
    expect(newPieceNotice({ room, items, guests: [guest(-5, fresh.x + NOTICE_RANGE_PX + 1, fresh.y)], knownUid: known, nowMs: 50_000, lastAt: 0 })).toBeNull();
    expect(newPieceNotice({ room, items, guests: [nearer], knownUid: fresh.uid, nowMs: 50_000, lastAt: 0 })).toBeNull();
    // A guest walking in or leaving does not look around.
    expect(newPieceNotice({ room, items, guests: [guest(-6, fresh.x, fresh.y, 'leave')], knownUid: known, nowMs: 50_000, lastAt: 0 })).toBeNull();
  });

  it('the oldest new piece goes first', () => {
    const known = noticeWatermark(room, s.items);
    const a: FurnitureItem = { ...table, uid: known + 1 };
    const b: FurnitureItem = { ...table, uid: known + 2 };
    expect(newPieceNotice({ room, items: [...s.items, b, a], guests: [guest(-1, a.x, a.y)], knownUid: known, nowMs: 1e5, lastAt: 0 })?.uid).toBe(a.uid);
  });
});
