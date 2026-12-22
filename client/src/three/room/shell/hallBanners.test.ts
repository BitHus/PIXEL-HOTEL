import { describe, expect, it } from 'vitest';
import { createRoom, roomAtLevel, type Room } from '@pixel-hotel/shared';
import { bannerSpots } from './hallBanners.ts';
import { wallThings } from './wallClutter.ts';

describe('hall banners', () => {
  const base = createRoom(2, 'shop', 1, 1, 'square_shop');
  for (const planV of [1, 3] as const) for (const level of [1, 2, 3] as const) {
    it(`plan ${planV}, level ${level}: a few, on the side and front walls, never on a window, a door or a lantern`, () => {
      const room: Room = roomAtLevel({ ...base, planV }, level);
      const spots = bannerSpots(room);
      expect(spots.length).toBeGreaterThanOrEqual(3);
      expect(spots.length).toBeLessThanOrEqual(12);
      for (const s of spots) for (const t of wallThings(room)) {
        const sameWall = s.nx ? Math.abs(t.x - s.x) < 0.05 : Math.abs(t.z - s.z) < 0.05;
        if (sameWall) expect(s.nx ? Math.abs(t.z - s.z) : Math.abs(t.x - s.x)).toBeGreaterThanOrEqual(t.half + 0.36);
      }
    });
  }
  it('none in a room that is no apart tavern', () => {
    expect(bannerSpots(createRoom(1, 'hotel', 1, 1, 'square'))).toEqual([]);
  });
});
