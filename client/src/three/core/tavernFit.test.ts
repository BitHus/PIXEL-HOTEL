import { describe, expect, it } from 'vitest';
import { FREE_BOTTOM, FREE_TOP } from './freeArea.ts';
import { keepArea, TAVERN_KEEP_PAD, TAVERN_SIDE_PAD, tavernArea, tavernShift, tavernZoom, WHOLE_ROOM_SHARE } from './tavernFit.ts';

describe('T19-2 tavern area on a phone', () => {
  it('uses the full width minus a small side margin, from under the top HUD to above the hotbar', () => {
    for (const [w, h] of [[412, 915], [360, 780]] as const) {
      const a = tavernArea(w, h);
      expect(a.x).toBe(TAVERN_SIDE_PAD);
      expect(a.x + a.w).toBe(w - TAVERN_SIDE_PAD);
      expect(a.y).toBe(FREE_TOP);
      expect(a.y + a.h).toBe(h - FREE_BOTTOM);
      const k = keepArea(a);
      expect(k.x).toBe(a.x + TAVERN_KEEP_PAD);
      expect(k.x + k.w).toBe(a.x + a.w - TAVERN_KEEP_PAD);
    }
  });
});

describe('T19-2 tavern zoom', () => {
  it('measured 412x915: the must-see part (0.46) wins over the stove side (0.31) and the whole room (0.24)', () => {
    expect(tavernZoom([0.46, 0.31, 0.24], 1.05, 0.4)).toBeCloseTo(0.46);
  });
  it('a wider set that costs little zoom is taken (the kitchen side / whole room when it nearly fits)', () => {
    expect(tavernZoom([0.6, 0.6 * WHOLE_ROOM_SHARE, 0.3], 1.05, 0.4)).toBeCloseTo(0.6 * WHOLE_ROOM_SHARE);
    expect(tavernZoom([0.6, 0.59, 0.58], 1.05, 0.4)).toBeCloseTo(0.58);
  });
  it('never above the cap, never below the floor', () => {
    expect(tavernZoom([2, 1.9], 1.05, 0.4)).toBe(1.05);
    expect(tavernZoom([0.2, 0.1], 1.05, 0.4)).toBe(0.4);
    expect(tavernZoom([], 1.05, 0.4)).toBe(1.05);
  });
});

describe('T19-2 tavern shift', () => {
  const area = { x: 20, y: 100, w: 380, h: 700 };
  it('a room that fits is centred on both axes (no empty sky band above)', () => {
    const room = { x0: 50, y0: 500, x1: 350, y1: 700 };
    const s = tavernShift(area, room, { x0: 100, y0: 550, x1: 300, y1: 650 });
    expect((room.x0 + room.x1) / 2 + s.dx).toBeCloseTo(area.x + area.w / 2);
    expect((room.y0 + room.y1) / 2 + s.dy).toBeCloseTo(area.y + area.h / 2);
  });
  it('a room wider than the screen slides only as far as keeps the must-see part inside', () => {
    const room = { x0: -150, y0: 260, x1: 570, y1: 680 };
    const need = { x0: -110, y0: 300, x1: 270, y1: 590 };
    const s = tavernShift(area, room, need);
    expect(need.x0 + s.dx).toBeGreaterThanOrEqual(area.x - 1e-9);
    expect(need.x1 + s.dx).toBeLessThanOrEqual(area.x + area.w + 1e-9);
    expect((room.y0 + room.y1) / 2 + s.dy).toBeCloseTo(area.y + area.h / 2);
  });
  it('TAVERN VIEW 22 DEC: an avatar far from the bar still comes wholly in when both do not fit', () => {
    const avatar = { x0: 0, y0: 340, x1: 50, y1: 400 };
    const s = tavernShift(area, { x0: -100, y0: 300, x1: 600, y1: 400 }, { x0: 0, y0: 300, x1: 500, y1: 400 }, avatar);
    expect(avatar.x0 + s.dx).toBeGreaterThanOrEqual(area.x);
  });
  it('a must-see part wider than the area is centred on it', () => {
    const need = { x0: 0, y0: 300, x1: 500, y1: 400 };
    const s = tavernShift(area, { x0: -100, y0: 300, x1: 600, y1: 400 }, need);
    expect((need.x0 + need.x1) / 2 + s.dx).toBeCloseTo(area.x + area.w / 2);
  });
});
