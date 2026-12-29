// Taps through the GameAPI (step T1): loading, the pour step in the serving chain, an empty tap, the menu, a save.

import { describe, expect, it } from 'vitest';
import { POUR_FULL_MS, pourTip, supplyHint, TAP_CAP, applyChange, createNewPlayer, OPENING_BEFORE_22DEC, saveKey, toSaveText, type GameState, type Rng, type TavernClientEvent } from '@pixel-hotel/shared';
import { ledgerMaterials } from '../../../shared/src/testState.ts';
import { withStartTap } from '../../../shared/src/tavernTest.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A storage holding a new game with these materials in the bag. */
function storageWith(materials: Record<string, number>) {
  const storage = memoryStorage();
  const state = applyChange(withStartTap(createNewPlayer(OPENING_BEFORE_22DEC, 1_000_000)), { reason: 'debug', materials }, 1_000_000)!;
  storage.set(saveKey(), toSaveText({ ...state, playerCreated: true }, 1_000_000));
  return storage;
}

async function openTavern(seed = 7, storage = storageWith({}), start = 1_000_000) {
  let now = start;
  const { api } = LocalGameAPI.open(storage, () => now, seeded(seed));
  api.barGuests = false;
  api.guestRamp = false; // these tests are about taps and carrying, not the guest ramp (guestRamp.test.ts)
  const p = await api.getPlayer();
  await api.enterRoom(p.shopRoomId);
  const events: { e: TavernClientEvent; at: number }[] = [];
  api.onTavern((e) => events.push({ e, at: now }));
  const until = async (done: () => Promise<boolean> | boolean, maxMs = 400_000): Promise<boolean> => {
    for (let ms = 0; ms < maxMs; ms += 100) {
      if (await done()) return true;
      now += 100;
      api.update();
    }
    return false;
  };
  const tavern = () => api.getTavern();
  const stand = () => api.snapshot().items.find((i) => i.typeId === 'tap_stand')!;
  const mugs = async (drink = 'root_ale') => (await tavern()).taps.filter((t) => t.drink === drink).reduce((n, t) => n + t.mugs, 0);
  const firstOrder = async () => {
    expect(await until(async () => (await tavern()).guests.some((g) => g.phase === 'order'))).toBe(true);
    return (await tavern()).guests.find((g) => g.phase === 'order')!;
  };
  return { api, events, until, tavern, stand, mugs, firstOrder, now: () => now, storage };
}

describe('taps through the GameAPI (step T1)', () => {
  it('keeps the last mug available for supply hints after pouring the first order', async () => {
    const { api, events, until, firstOrder, tavern } = await openTavern();
    const guest = await firstOrder();
    api.state.tavern.taps[0]!.mugs = 2;
    await api.serveGuest(guest.id);
    expect(await until(() => events.some(({ e }) => e.t === 'pour_ready'))).toBe(true);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    const view = await tavern();
    expect(view.taps[0]?.mugs).toBe(1);
    expect(supplyHint({ tavern: view, materials: {}, landOpen: true })).toBeNull();
  });

  it('the hands-on pour (G2): walk to the taps and wait, hold to pour, the tap drops by one, the guest is tapped, the mug is carried; a perfect pour tips', async () => {
    const { api, events, until, mugs, firstOrder, stand } = await openTavern();
    expect(await mugs()).toBe(7);
    const guest = await firstOrder();
    expect(await api.serveGuest(guest.id)).toBe(true);
    expect(await until(() => events.some((x) => x.e.t === 'pour_ready'))).toBe(true);
    expect(events.find((x) => x.e.t === 'pour_ready')!.e).toMatchObject({ t: 'pour_ready', guestId: guest.id, item: 'root_ale', standUid: stand().uid });
    // Waiting: nothing is taken and nothing is carried until the player holds the pour.
    expect(await mugs()).toBe(7);
    expect(events.some((x) => x.e.t === 'tray')).toBe(false);
    expect(await api.carryHeld(guest.id)).toBe(false);
    const coins = (await api.getTavern()).guests.find((g) => g.id === guest.id)!.order!.coins;
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    expect(await mugs()).toBe(6);
    expect((await api.getTavern()).tray).toMatchObject([{ item: 'root_ale', perfect: true }]);
    // Not automatic: the avatar stays until the guest is tapped.
    await new Promise((r) => setTimeout(r, 400));
    expect(events.some((x) => x.e.t === 'served')).toBe(false);
    expect(await api.carryHeld(guest.id)).toBe(true);
    expect(await until(() => events.some((x) => x.e.t === 'served' && x.e.guestId === guest.id))).toBe(true);
    const g = (await api.getTavern()).guests.find((x) => x.id === guest.id)!;
    expect(g.phase).toBe('eat');
    expect(g.order!.coins).toBe(coins + pourTip(true, g.order!.price));
    const kinds = events.map((x) => x.e.t).filter((t) => ['walk', 'pour_ready', 'poured', 'tray', 'served'].includes(t));
    expect(kinds.slice(0, 6)).toEqual(['walk', 'pour_ready', 'poured', 'tray', 'walk', 'served']);
    const end = api.snapshot();
    expect(end.player.materials).toEqual(ledgerMaterials(end));
  });

  it('SKIP (level 40): the waiting pour is done at once, a full mug and no tip; below 40 it is refused', async () => {
    const { api, events, until, mugs, firstOrder } = await openTavern();
    const guest = await firstOrder();
    expect(await api.serveGuest(guest.id)).toBe(true);
    expect(await until(() => events.some((x) => x.e.t === 'pour_ready'))).toBe(true);
    const inside = api as unknown as { state: GameState };
    const level = (n: number) => { inside.state = { ...inside.state, player: { ...inside.state.player, level: n } }; };
    level(39);
    expect(await api.skipPour()).toBe(false);
    expect(await mugs()).toBe(7);
    level(40);
    expect(await api.skipPour()).toBe(true);
    expect(await mugs()).toBe(6);
    expect(events.find((x) => x.e.t === 'poured')!.e).toEqual({ t: 'poured', grade: 'under', skipped: true });
    const tray = (await api.getTavern()).tray;
    expect(tray).toHaveLength(1);
    expect(tray[0]!.perfect).not.toBe(true);
    expect(await api.skipPour()).toBe(false); // nothing waits any more
  });

  it('COD-1: two guests, two pours, ONE mug each: the avatar stays at the taps between pours, then each tap on a guest carries exactly one mug', async () => {
    const { api, events, until, tavern, mugs } = await openTavern(7, storageWith({ root_ale: 4 }));
    expect(await until(async () => (await tavern()).guests.filter((g) => g.phase === 'order').length >= 2)).toBe(true);
    const [a, b] = (await tavern()).guests.filter((g) => g.phase === 'order');
    const before = await mugs();
    expect(await api.serveGuest(a!.id)).toBe(true);
    expect(await api.serveGuest(b!.id)).toBe(true);
    expect(await until(() => events.filter((x) => x.e.t === 'pour_ready').length >= 1)).toBe(true);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    // The second pour is armed at once (no walk): one mug is on the tray, one tap mug is gone.
    expect(await until(() => events.filter((x) => x.e.t === 'pour_ready').length >= 2, 2000)).toBe(true);
    expect((await tavern()).tray).toHaveLength(1);
    expect(await mugs()).toBe(before - 1);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    expect((await tavern()).tray).toHaveLength(2);
    expect(await mugs()).toBe(before - 2);
    // Tapping guest b carries ONE mug to b only; a still waits and one mug stays on the tray.
    expect(await api.carryHeld(b!.id)).toBe(true);
    expect(await until(() => events.some((x) => x.e.t === 'served' && x.e.guestId === b!.id))).toBe(true);
    expect((await tavern()).tray).toHaveLength(1);
    expect((await tavern()).guests.find((g) => g.id === a!.id)?.phase).toBe('order');
    // The put-back button: the last mug goes back to the bag, not lost.
    expect(await api.returnTray()).toBe(true);
    expect((await tavern()).tray).toEqual([]);
    expect(await api.returnTray()).toBe(false);
    const end = api.snapshot();
    expect(ledgerMaterials(end)).toEqual(end.player.materials);
  });

  it('an under-poured mug pays no tip but the drink is served the same', async () => {
    const { api, events, until, firstOrder } = await openTavern();
    const guest = await firstOrder();
    await api.serveGuest(guest.id);
    expect(await until(() => events.some((x) => x.e.t === 'pour_ready'))).toBe(true);
    const coins = (await api.getTavern()).guests.find((g) => g.id === guest.id)!.order!.coins;
    expect(await api.pourHeld(100)).toBe(true);
    expect((await api.getTavern()).tray[0]?.perfect).toBe(false);
    expect(await api.carryHeld(guest.id)).toBe(true);
    expect(await until(() => events.some((x) => x.e.t === 'served'))).toBe(true);
    expect((await api.getTavern()).guests.find((g) => g.id === guest.id)!.order!.coins).toBe(coins);
  });

  it('an empty tap: "the order stays open": serving is refused with a tap_empty event and nothing is queued', async () => {
    const { api, events, tavern, stand, firstOrder } = await openTavern();
    const guest = await firstOrder();
    expect(await api.unloadTap(stand().uid, 0, 'all')).toBe(true);
    expect((await api.getPlayer()).materials.root_ale).toBe(7);
    expect(await api.serveGuest(guest.id)).toBe(false);
    expect(events.find((x) => x.e.t === 'tap_empty')?.e).toMatchObject({ guestId: guest.id, item: 'root_ale' });
    expect((await tavern()).serveQueue).toEqual([]);
    expect((await tavern()).guests.find((g) => g.id === guest.id)?.phase).toBe('order'); // still open
    // Load a mug again and the same order is served.
    expect(await api.loadTap(stand().uid, 0, 'root_ale', 1)).toBe(true);
    expect(await api.serveGuest(guest.id)).toBe(true);
  });

  it('the tap runs empty while the avatar is on the way: it arrives, finds no mug, the order stays open', async () => {
    const { api, events, until, tavern, stand, firstOrder, mugs } = await openTavern();
    const guest = await firstOrder();
    expect(await api.serveGuest(guest.id)).toBe(true);
    expect(await api.unloadTap(stand().uid, 0, 'all')).toBe(true); // right after the tap on the guest
    expect(await until(() => events.some((x) => x.e.t === 'tap_empty'))).toBe(true);
    await until(() => false, 600);
    expect(events.some((x) => x.e.t === 'tray' && x.e.mugs.length > 0)).toBe(false);
    expect(await mugs()).toBe(0);
    expect((await tavern()).guests.find((g) => g.id === guest.id)?.phase).toBe('order');
    expect((await tavern()).tray).toEqual([]);
    expect((await tavern()).serveQueue).toEqual([]);
  });

  it('the stand is picked up while the order is in flight: its mugs go back to the bag, the order stays open, no softlock', async () => {
    const { api, until, tavern, stand, firstOrder, mugs } = await openTavern();
    const guest = await firstOrder();
    expect(await api.serveGuest(guest.id)).toBe(true);
    await api.pickUpItem(stand().uid);
    await until(() => false, 12000);
    expect(await mugs()).toBe(0);
    const g = (await tavern()).guests.find((x) => x.id === guest.id);
    expect(g?.phase).toBe('order');
    expect((await tavern()).tray).toEqual([]);
    expect((await tavern()).serveQueue).toEqual([]);
    expect(JSON.stringify((await api.getInventory()).bag)).toContain('root_ale');
  });

  it('a tap on the floor while pouring ends the errand: no mug is taken, the order stays open', async () => {
    const { api, events, until, tavern, firstOrder, mugs } = await openTavern();
    const guest = await firstOrder();
    await api.serveGuest(guest.id);
    expect(await until(() => events.some((x) => x.e.t === 'pour_ready'))).toBe(true);
    await api.walk({ x: 300, y: 300 });
    await until(() => false, 1500);
    expect(await mugs()).toBe(7);
    expect((await tavern()).tray).toEqual([]);
    expect((await tavern()).guests.find((g) => g.id === guest.id)?.phase).toBe('order');
  });

  it('load and unload: the bag and the tap move together, one drink per tap, 12 mugs at most; only in the tavern', async () => {
    const { api, stand, tavern } = await openTavern(7, storageWith({ carrot_cider: 20, root_ale: 10 }));
    const uid = stand().uid;
    expect(await api.loadTap(uid, 1, 'carrot_cider', TAP_CAP)).toBe(true);
    expect(await api.loadTap(uid, 1, 'carrot_cider', 1)).toBe(false); // full
    expect(await api.loadTap(uid, 1, 'root_ale', 1)).toBe(false); // another drink on that tap
    expect(await api.loadTap(uid, 0, 'root_ale', 6)).toBe(false); // 7 + 6 > 12
    expect(await api.loadTap(uid, 0, 'root_ale', 5)).toBe(true);
    expect((await api.getPlayer()).materials.carrot_cider).toBe(8);
    expect((await api.getPlayer()).materials.root_ale).toBe(5);
    expect((await tavern()).taps).toEqual([
      { standUid: uid, slot: 0, drink: 'root_ale', mugs: 12 },
      { standUid: uid, slot: 1, drink: 'carrot_cider', mugs: 12 },
    ]);
    expect(await api.unloadTap(uid, 1, 5)).toBe(true);
    expect((await api.getPlayer()).materials.carrot_cider).toBe(13);
    expect(await api.unloadTap(uid, 1, 99)).toBe(false);
    const end = api.snapshot();
    expect(ledgerMaterials(end)).toEqual(end.player.materials);
    // In another room nothing moves.
    await api.enterRoom((await api.getPlayer()).hotelRoomId);
    expect(await api.unloadTap(uid, 0, 'all')).toBe(false);
    expect(await api.loadTap(uid, 1, 'carrot_cider', 1)).toBe(false);
  });

  it('the Menu panel lists a drink only while it is on a tap; its stock is the mugs on the taps', async () => {
    const { api, stand } = await openTavern(7, storageWith({ carrot_cider: 4 }));
    expect((await api.getMenu()).map((r) => r.id)).not.toContain('carrot_cider');
    expect((await api.getMenu()).find((r) => r.id === 'root_ale')).toMatchObject({ stock: 7, on: true });
    expect(await api.loadTap(stand().uid, 1, 'carrot_cider', 4)).toBe(true);
    expect((await api.getMenu()).find((r) => r.id === 'carrot_cider')).toMatchObject({ stock: 4, on: true });
    expect(await api.unloadTap(stand().uid, 1, 'all')).toBe(true);
    expect((await api.getMenu()).map((r) => r.id)).not.toContain('carrot_cider');
  });

  it('taps and their mugs survive a save and a reload', async () => {
    const storage = storageWith({ carrot_cider: 3 });
    const a = await openTavern(7, storage);
    await a.api.loadTap(a.stand().uid, 1, 'carrot_cider', 3);
    await a.api.unloadTap(a.stand().uid, 0, 2);
    const b = await openTavern(7, storage, a.now());
    expect((await b.tavern()).taps).toEqual([
      { standUid: b.stand().uid, slot: 0, drink: 'root_ale', mugs: 5 },
      { standUid: b.stand().uid, slot: 1, drink: 'carrot_cider', mugs: 3 },
    ]);
  });
});
