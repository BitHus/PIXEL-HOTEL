// 3D tavern: the whole serve loop on the 3D page's own save, driven the way the 3D client drives it (GameAPI calls only),
// and the guest pose the 3D view draws.
import { describe, expect, it } from 'vitest';
import type { Guest, Rng, TavernClientEvent } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { openGame3d } from '../core/boot.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { guestPose, gestureOf, servedItem, wantedItem, YAW } from './guestPose.ts';

function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('3D tavern on the GameAPI', () => {
  it('a guest comes, orders, is poured for, served from the tray and pays (gold goes up)', async () => {
    let now = 1_000_000;
    const g = await openGame3d(prefixedStorage(memoryStorage()), () => now, seeded(5));
    const { api } = g;
    const events: TavernClientEvent[] = [];
    api.onTavern((e) => events.push(e));
    const until = async (done: () => Promise<boolean> | boolean, maxMs = 600_000): Promise<boolean> => {
      for (let ms = 0; ms < maxMs; ms += 100) {
        if (await done()) return true;
        now += 100;
        api.update();
      }
      return false;
    };
    const gold0 = (await api.getPlayer()).wallet.gems;
    expect(await until(async () => (await api.getTavern()).guests.some((x) => x.phase === 'order'))).toBe(true);
    const guest = (await api.getTavern()).guests.find((x) => x.phase === 'order')!;
    expect(await api.serveGuest(guest.id)).toBe(true);
    expect(await until(() => events.some((e) => e.t === 'pour_ready'))).toBe(true);
    expect(await api.pourHeld(1000)).toBe(true);
    expect(events.some((e) => e.t === 'poured')).toBe(true);
    expect((await api.getTavern()).tray.length).toBe(1);
    expect(await api.carryHeld(guest.id)).toBe(true);
    expect(await until(() => events.some((e) => e.t === 'served'))).toBe(true);
    expect(await until(() => events.some((e) => e.t === 'collected'))).toBe(true);
    expect((await api.getPlayer()).wallet.gems).toBeGreaterThan(gold0);
  });
});

describe('guest pose for the 3D view', () => {
  const base = { x: 100, y: 200, facing: 'left', path: [], seated: false, phase: 'order', order: { item: 'root_ale', price: 5, coins: 5 } } as unknown as Guest;
  it('walks a path, sits at the seat spot, or stands facing its way', () => {
    expect(guestPose({ ...base, path: [{ x: 1, y: 2 }] })).toEqual({ kind: 'walk', path: [{ x: 1, y: 2 }] });
    expect(guestPose({ ...base, seated: true })).toEqual({ kind: 'sit', at: { x: 100, y: 200 }, yaw: YAW.left });
    expect(guestPose(base)).toEqual({ kind: 'stand', at: { x: 100, y: 200 }, yaw: YAW.left });
  });
  it('guests sip cellar drinks at a table', () => {
    expect(gestureOf({ ...base, phase: 'eat', order: { ...base.order!, item: 'root_ale_vintage' } })).toBe('drink');
  });
  it('shows what is wanted while ordering and what was served while eating', () => {
    expect(wantedItem(base)).toBe('root_ale');
    expect(servedItem(base)).toBeNull();
    expect(servedItem({ ...base, phase: 'eat' })).toBe('root_ale');
    expect(wantedItem({ ...base, phase: 'eat' })).toBeNull();
  });
});
