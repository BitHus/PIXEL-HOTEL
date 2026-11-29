// 3D core: its own save key (the 2D save is never touched), the boot into the tavern, the fixed isometric camera maths.
import { describe, expect, it } from 'vitest';
import { SAVE_BACKUP_KEY, saveKey } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { openGame3d } from './boot.ts';
import { cameraOffset, clampZoom, followTarget, ISO_PITCH, snapStep, springAngle, viewYaw } from './isoCamera.ts';
import { prefixedStorage, THREE_SAVE_PREFIX } from './storage3d.ts';

describe('3D save storage', () => {
  it('keeps every key under its prefix and leaves the 2D save alone', async () => {
    const real = memoryStorage({ [saveKey()]: 'THE 2D SAVE', [SAVE_BACKUP_KEY]: 'THE 2D BACKUP' });
    const g = await openGame3d(prefixedStorage(real), () => 1_000_000);
    expect(real.get(saveKey())).toBe('THE 2D SAVE');
    expect(real.get(SAVE_BACKUP_KEY)).toBe('THE 2D BACKUP');
    expect(real.get(THREE_SAVE_PREFIX + saveKey())).not.toBeNull();
    expect(g.room.room.kind).toBe('shop');
    expect(g.room.items.some((i) => i.typeId === 'tap_stand')).toBe(true);
    expect(await g.api.needsNewPlayer()).toBe(false);
  });

  it('opens the same 3D game again from its own save', async () => {
    const real = memoryStorage();
    const a = await openGame3d(prefixedStorage(real), () => 1_000_000);
    const gold = (await a.api.getPlayer()).wallet.gold;
    const b = await openGame3d(prefixedStorage(real), () => 1_000_500);
    expect((await b.api.getPlayer()).wallet.gold).toBe(gold);
    expect(b.room.room.id).toBe(a.room.room.id);
    expect(real.get(saveKey())).toBeNull();
  });
});

describe('isometric camera maths', () => {
  it('looks down 30 degrees at 45 degrees to the grid in every quarter view', () => {
    for (let step = -2; step <= 5; step++) {
      const o = cameraOffset(viewYaw(step), 10);
      expect(Math.atan2(o.y, Math.hypot(o.x, o.z))).toBeCloseTo(ISO_PITCH, 6);
      expect(Math.abs(Math.abs(o.x) - Math.abs(o.z))).toBeLessThan(1e-9);
    }
    expect(ISO_PITCH).toBeCloseTo(Math.PI / 6, 9);
  });

  it('the turn spring starts gently, never overshoots and arrives', () => {
    let s = { yaw: 0, vel: 0 };
    const seen: number[] = [0];
    for (let i = 0; i < 90; i++) {
      s = springAngle(s.yaw, s.vel, Math.PI / 2, 1 / 60);
      seen.push(s.yaw);
    }
    expect(seen[1]!).toBeLessThan(seen[6]! - seen[5]!);
    expect(Math.max(...seen)).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
    expect(s.yaw).toBeCloseTo(Math.PI / 2, 3);
  });

  it('follows the avatar only outside the dead zone', () => {
    expect(followTarget({ x: 0, z: 0 }, { x: 1, z: 0 }, 2)).toEqual({ x: 0, z: 0 });
    const t = followTarget({ x: 0, z: 0 }, { x: 5, z: 0 }, 2);
    expect(t.x).toBeCloseTo(3, 9);
    expect(Math.hypot(5 - t.x, -t.z)).toBeCloseTo(2, 9);
  });

  it('a drag settles on the nearest quarter view, a flick carries on to the next', () => {
    expect(snapStep(viewYaw(0) + 0.5, 0)).toBe(0);
    expect(snapStep(viewYaw(0) + 0.9, 0)).toBe(1);
    expect(snapStep(viewYaw(0) + 0.5, 3)).toBe(1);
    expect(snapStep(viewYaw(2) - 0.5, -3)).toBe(1);
  });
});
