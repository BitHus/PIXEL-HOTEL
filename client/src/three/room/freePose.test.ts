// FP1 (owner 4 Dec): wall pieces on the side and front walls stand on that wall's face and face into the room; they hide with their own wall;
// small decor turns by its `rot`; every top's height in the data matches the model's.
import { describe, expect, it } from 'vitest';
import { createRoom, FURNITURE_TYPES, getFurnitureType, WALL_SIDES } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { SURFACE_Y } from '../models.ts';
import { backWallsShow, freeYaw, itemPose3d, WALL_FACE, WALL_OUT, WALL_YAW, wallShows, wallSideOf } from './itemPose.ts';
import { surfaceY } from './roomView.ts';

const room = createRoom(1, 'hotel', 1, 1); // 576 x 384
const banner = getFurnitureType('kings_banner');

describe('FP1 wall pieces on any wall face', () => {
  it('a piece on the right wall stands just inside that wall, at its place along it, lifted by z', () => {
    const p = itemPose3d(room, { x: 576, y: 200, facing: 'down', wallSide: 'right', z: 4 }, banner, null);
    expect(p.x).toBeCloseTo(576 / 32 - WALL_FACE - banner.d / 32 / 2);
    expect(p.z).toBeCloseTo(200 / 32);
    expect(p.y).toBeCloseTo(4 / 32);
    const l = itemPose3d(room, { x: 0, y: 200, facing: 'down', wallSide: 'left', z: 0 }, banner, null);
    expect(l.x).toBeCloseTo(WALL_FACE + banner.d / 32 / 2);
    const f = itemPose3d(room, { x: 100, y: 384, facing: 'down', wallSide: 'front', z: 0 }, banner, null);
    expect(f.z).toBeCloseTo(384 / 32 - WALL_FACE - banner.d / 32 / 2);
    expect(f.x).toBeCloseTo(100 / 32);
  });

  it('a piece without a side hangs on the back wall as before', () => {
    const p = itemPose3d(room, { x: 300, y: -20, facing: 'down' }, banner, null);
    expect(p.y).toBeCloseTo(20 / 32);
    expect(p.z).toBeGreaterThan(0);
    expect(wallSideOf({})).toBe('back');
    expect(wallSideOf({ wallSide: 'left' })).toBe('left');
  });

  it('every wall model faces into the room: its yaw turns local +z against the way out', () => {
    for (const s of WALL_SIDES) {
      const into = { x: Math.sin(WALL_YAW[s]), z: Math.cos(WALL_YAW[s]) };
      expect(into.x).toBeCloseTo(-WALL_OUT[s].x);
      expect(into.z).toBeCloseTo(-WALL_OUT[s].z);
    }
  });

  it('a wall piece shows exactly while its wall is not cut away (the same test as the walls)', () => {
    for (const [gx, gz] of [[0, 1], [0.7, 0.7], [-0.7, 0.7], [1, 0], [0, -1], [-1, -0.2]] as const) {
      expect(wallShows('back', gx, gz)).toBe(backWallsShow(gz, Math.hypot(gx, gz)));
      for (const s of WALL_SIDES) {
        const facing = (WALL_OUT[s].x * gx + WALL_OUT[s].z * gz) / Math.hypot(gx, gz);
        expect(wallShows(s, gx, gz)).toBe(facing <= 0.18);
      }
    }
    // From the front: back and both sides show, the front wall is cut away.
    expect(WALL_SIDES.map((s) => wallShows(s, 0, 1))).toEqual([true, false, true, true]);
  });
});

describe('FP1 small decor turns and tops', () => {
  it('the turn adds to the facing, the way the facings turn (90 = down to right)', () => {
    expect(freeYaw(YAW.down, undefined)).toBe(0);
    expect(freeYaw(YAW.down, 90)).toBeCloseTo(YAW.right);
    expect(freeYaw(YAW.down, 15)).toBeCloseTo(Math.PI / 12);
  });

  it("every top's height in the data is the model's top (half a pixel at most apart); new tops come from the data", () => {
    const tops = FURNITURE_TYPES.filter((t) => t.top);
    expect(tops.length).toBeGreaterThan(25);
    for (const t of tops) {
      const model = SURFACE_Y[t.id];
      if (model !== undefined) expect(Math.abs(t.top!.h / 32 - model), t.id).toBeLessThanOrEqual(0.5 / 32 + 1e-9);
      expect(surfaceY(t.id), t.id).toBeCloseTo(model ?? t.top!.h / 32);
    }
    expect(surfaceY('bookshelf')).toBeCloseTo(59.5 / 32);
    // Every model surface number belongs to a type that has a top.
    for (const id of Object.keys(SURFACE_Y)) if (FURNITURE_TYPES.some((t) => t.id === id)) expect(getFurnitureType(id).top, id).toBeDefined();
  });
});
