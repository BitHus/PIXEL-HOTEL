// 2.27 ON THE HOUSE on the real GameAPI (the way the 3D client drives it) + the toast line.
import { describe, expect, it } from 'vitest';
import { canTreat, createNewPlayer, guestLook, OPENING_BEFORE_22DEC, saveKey, toSaveText, type Rng, type TavernClientEvent } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { openGame3d } from '../core/boot.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { JUST_SERVED_MS, setupOnTheHouse3d, treatLine } from './onTheHouse3d.ts';

function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('on the house in the 3D tavern', () => {
  it('a spare mug on the tray goes free to a guest without an order: cheer event, no gems, the waiting guest keeps their mug', async () => {
    let now = 1_000_000;
    const storage = prefixedStorage(memoryStorage());
    storage.set(saveKey(), toSaveText({ ...createNewPlayer(OPENING_BEFORE_22DEC, now), playerCreated: true }, now));
    const g = await openGame3d(storage, () => now, seeded(5));
    const { api } = g;
    api.guestRamp = false; // about the treat, not the guest ramp
    const events: TavernClientEvent[] = [];
    api.onTavern((e) => events.push(e));
    const until = async (done: () => Promise<boolean> | boolean, maxMs = 900_000): Promise<boolean> => {
      for (let ms = 0; ms < maxMs; ms += 100) {
        if (await done()) return true;
        now += 100;
        api.update();
      }
      return false;
    };
    // Pour one mug for the first guest who orders, then give it to a seated guest who has not ordered yet.
    expect(await until(async () => (await api.getTavern()).guests.some((x) => x.phase === 'order'))).toBe(true);
    const first = (await api.getTavern()).guests.find((x) => x.phase === 'order')!;
    expect(await api.serveGuest(first.id)).toBe(true);
    expect(await until(() => events.some((e) => e.t === 'pour_ready'))).toBe(true);
    expect(await api.pourHeld(1000)).toBe(true);
    // That mug is for the first guest; a second one from the same tap is spare.
    const tap = (await api.getTavern()).taps.find((x) => x.mugs > 0)!;
    expect(await api.pourAt(tap.standUid, tap.slot)).toBe(true);
    expect(await until(() => events.filter((e) => e.t === 'pour_ready').length === 2)).toBe(true);
    expect(await api.pourHeld(1000)).toBe(true);
    const gems0 = (await api.getPlayer()).wallet.gems;
    expect(await api.giveOnTheHouse(first.id)).toBe(false); // an open order is served, not treated
    let found: number | null = null;
    await until(async () => {
      const t = await api.getTavern();
      const c = t.guests.find((x) => x.id !== first.id && canTreat(t, x.id));
      found = c?.id ?? null;
      return found !== null;
    });
    expect(found).not.toBeNull();
    const id = found as unknown as number;
    expect(await api.giveOnTheHouse(id)).toBe(true);
    expect(events.some((e) => e.t === 'treat')).toBe(true);
    expect((await api.getTavern()).tray.length).toBe(1); // the first guest's mug stays
    expect((await api.getPlayer()).wallet.gems).toBe(gems0);
    expect(await api.giveOnTheHouse(id)).toBe(false); // nothing left / already treated
  });

  it('a tap right after the guest was served gives nothing away, a later one does', async () => {
    let at = 5000;
    let given = 0;
    const guest = { id: -1, look: guestLook(1), phase: 'eat', seated: true, order: { item: 'root_ale' } };
    const h = setupOnTheHouse3d({
      api: { giveOnTheHouse: async () => (given++, true) }, store: { view: { guests: [guest], tray: [{ item: 'root_ale' }] }, refresh: async () => undefined },
      toast: () => undefined, guests: {}, clock: () => at,
    } as unknown as Parameters<typeof setupOnTheHouse3d>[0]);
    h.onEvent({ t: 'served', guestId: -1, item: 'root_ale', spot: { x: 0, y: 0 } });
    at += JUST_SERVED_MS - 1;
    expect(await h.tap(-1)).toBe(false);
    at += 1;
    expect(await h.tap(-1)).toBe(true);
    expect(given).toBe(1);
  });

  it('the toast line names the item and the renown', () => {
    expect(treatLine('root_ale', 1)).toContain('+1 renown');
    expect(treatLine('root_ale', 0)).not.toContain('renown');
  });
});
