// 3D item poses: wall items hang on their back wall at the 2D band height, and the reverse mapping finds the same spot; the camera
// turns to a view where the back walls show; the first view zoom fits a span into the free area.
import { describe, expect, it } from 'vitest';
import { createRoom, FURNITURE_TYPES, getFurnitureType, wallBands, type FurnitureItem, type Room } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { openGame3d } from '../core/boot.ts';
import { backWallStep, frameZoom, ISO_VIEW_H, viewYaw } from '../core/isoCamera.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { backWallsShow, bandOf, itemPose3d, NICHE_DEEP, wallCentreFromHit } from './itemPose.ts';

describe('3D item poses', () => {
  it('a wall item hangs on its band at the band height, and a wall hit maps back to the same centre', async () => {
    const g = await openGame3d(prefixedStorage(memoryStorage()), () => 1_000_000);
    const room = g.room.room;
    const band = wallBands(room)[0]!;
    const type = FURNITURE_TYPES.find((t) => t.wall)!;
    const item = { x: band.x + band.w / 2, y: band.y + band.h - 20, facing: type.facings[0]! } as Pick<FurnitureItem, 'x' | 'y' | 'facing'>;
    expect(bandOf(room, item)).toEqual(band);
    const p = itemPose3d(room, item, type, null);
    expect(p.y).toBeCloseTo(20 / 32);
    expect(p.z).toBeGreaterThan((band.y + band.h) / 32);
    const c = wallCentreFromHit(band, p.x, 1);
    expect(c.x).toBeCloseTo(item.x);
    expect(c.y).toBeCloseTo(band.y + band.h - 32);
  });

  it('big cellar: a piece that fits an open arch hangs on the back of the niche, a wide or high one on the wall', () => {
    const vault = { ...createRoom(5, 'cellar', 1, 1), planV: 4 as const };
    const torch = getFurnitureType('wall_torch');
    const z = (x: number, y: number, room: Room = vault): number => itemPose3d(room, { x, y, facing: 'down' }, torch, null).z;
    const onWall = z(6 * 32, -8);
    expect(z(7.5 * 32, -8)).toBeCloseTo(onWall - NICHE_DEEP);
    expect(z(8.5 * 32, -8)).toBeCloseTo(onWall); // partly on the pier
    expect(z(7.5 * 32, -8, createRoom(5, 'cellar', 1, 1))).toBeCloseTo(onWall);
  });

  it('floor items stand on their footprint centre, surface items on the surface', async () => {
    const g = await openGame3d(prefixedStorage(memoryStorage()), () => 1_000_000);
    const item = g.room.items.find((i) => i.onItemUid !== null)!;
    const type = getFurnitureType(item.typeId);
    expect(itemPose3d(g.room.room, item, type, 0.9).y).toBe(0.9);
    expect(itemPose3d(g.room.room, item, type, null).y).toBe(0);
  });

  it('turns to a view where the back walls show, and those views pass backWallsShow', () => {
    for (let s = -4; s < 8; s++) {
      const n = backWallStep(s);
      expect(Math.abs(n - s)).toBeLessThanOrEqual(1);
      expect(backWallsShow(Math.cos(viewYaw(n)))).toBe(true);
    }
    expect(backWallsShow(Math.cos(viewYaw(1)))).toBe(false);
  });

  it('the first-view zoom fits the span into the free area', () => {
    const z = frameZoom(20, 6, 300, 600, 780);
    expect(20 * (780 / ISO_VIEW_H) * z).toBeLessThanOrEqual(300 + 1e-6);
    expect(6 * (780 / ISO_VIEW_H) * z).toBeLessThanOrEqual(600 + 1e-6);
  });
});
