import { describe, expect, it } from 'vitest';
import { createRoom, roomAtLevel, type Room } from '@pixel-hotel/shared';
import { backBarBays } from './backBar.ts';
import { CALENDAR_W, CALENDAR_Y, calendarBox, calendarSpot } from './wallCalendar.ts';
import { wallThings } from './wallClutter.ts';

describe('the wall calendar', () => {
  const base = createRoom(2, 'shop', 1, 1, 'square_shop');
  for (const planV of [1, 2, 3] as const) for (const level of [1, 2, 3] as const) {
    it(`plan ${planV}, level ${level}: hangs in the hall, clear of windows, doors, lanterns and the bar shelves`, () => {
      const room: Room = roomAtLevel({ ...base, planV }, level);
      const s = calendarSpot(room)!;
      expect(s).not.toBeNull();
      const near = (t: { x: number; z: number; half: number }): void => {
        const same = s.nx ? Math.abs(t.x - s.x) < 0.05 : Math.abs(t.z - s.z) < 0.05;
        if (same) expect(s.nx ? Math.abs(t.z - s.z) : Math.abs(t.x - s.x)).toBeGreaterThanOrEqual(t.half + CALENDAR_W / 2);
      };
      wallThings(room).forEach(near);
      for (const b of backBarBays(room)) near({ x: b.x, z: b.z, half: b.wide ? 1 : 0.5 });
    });
  }
  it('the tavern of today: between the cellar door and the bar shelves', () => {
    expect(calendarSpot(roomAtLevel({ ...base, planV: 3 }, 1))).toMatchObject({ x: 4.5, nz: -1 });
  });
  it('steps aside for a piece the player hangs there, and only there', () => {
    const s = calendarSpot(roomAtLevel({ ...base, planV: 3 }, 1))!;
    const at = (x: number) => ({ minX: x - 0.3, maxX: x + 0.3, minY: CALENDAR_Y, maxY: CALENDAR_Y + 0.6, minZ: s.z, maxZ: s.z + 0.15 });
    expect(calendarBox(s, [])).not.toBeNull();
    expect(calendarBox(s, [at(s.x)])).toBeNull();
    expect(calendarBox(s, [at(s.x + 2)])).not.toBeNull();
  });
  it('no calendar in a room that is no tavern hall', () => {
    expect(calendarSpot(createRoom(1, 'hotel', 1, 1, 'square'))).toBeNull();
  });
});
