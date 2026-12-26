// POUR AT THE TAP (26 Dec): GameAPI.pourAt walks to the tap you tapped and pours there, with or without a guest who asked.
import { describe, expect, it } from 'vitest';
import { NO_GUEST, POUR_FULL_MS, applyChange, createNewPlayer, OPENING_BEFORE_22DEC, pourAhead, pourStop, saveKey, toSaveText, trayMaxFor, type TavernClientEvent } from '@pixel-hotel/shared';
import { withStartTap } from '../../../shared/src/tavernTest.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

async function open() {
  let now = 1_000_000;
  const storage = memoryStorage();
  const state = applyChange(withStartTap(createNewPlayer(OPENING_BEFORE_22DEC, now)), { reason: 'debug', materials: { sweetmead: 5 } }, now)!;
  storage.set(saveKey(), toSaveText({ ...state, playerCreated: true }, now));
  let n = 7;
  const { api } = LocalGameAPI.open(storage, () => now, () => ((n = (n * 16807) % 2147483647) / 2147483647));
  api.barGuests = false;
  api.guestRamp = false;
  await api.enterRoom((await api.getPlayer()).shopRoomId);
  const events: TavernClientEvent[] = [];
  api.onTavern((e) => events.push(e));
  const until = async (done: () => Promise<boolean> | boolean, max = 400_000): Promise<boolean> => {
    for (let ms = 0; ms < max; ms += 100) {
      if (await done()) return true;
      now += 100;
      api.update();
    }
    return false;
  };
  const t = () => api.getTavern();
  const tap = (await t()).taps.find((x) => x.mugs > 0)!;
  const readies = () => events.filter((e) => e.t === 'pour_ready');
  const left = async () => (await t()).taps.find((x) => x.slot === tap.slot && x.standUid === tap.standUid)?.mugs ?? 0;
  return { api, events, until, t, tap, readies, left };
}

describe('pourAt', () => {
  it('with nobody asking: one mug per pour onto the tray, the next at once, until the tray is full', async () => {
    const { api, until, t, tap, readies, left } = await open();
    const max = trayMaxFor(api.snapshot());
    const before = await left();
    for (let i = 1; i <= max; i++) {
      expect(await api.pourAt(tap.standUid, tap.slot)).toBe(true);
      if (i === 1) expect(await until(() => readies().length === 1)).toBe(true);
      // Standing there already: no walk and no wait.
      expect(readies()).toHaveLength(i);
      expect(readies().at(-1)).toMatchObject({ guestId: NO_GUEST, slot: tap.slot, standUid: tap.standUid, item: tap.drink });
      expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
      expect((await t()).tray).toHaveLength(i);
      expect(await left()).toBe(before - i);
    }
    expect(await api.pourAt(tap.standUid, tap.slot)).toBe(false);
  });

  it('a waiting guest who asked for this drink gets the mug', async () => {
    const { api, until, t, tap, readies } = await open();
    expect(await until(async () => (await t()).guests.some((g) => g.phase === 'order' && g.order?.item === tap.drink))).toBe(true);
    const guest = (await t()).guests.find((g) => g.phase === 'order' && g.order?.item === tap.drink)!;
    expect(await api.pourAt(tap.standUid, tap.slot)).toBe(true);
    expect((await t()).serveQueue).toContain(guest.id);
    expect(await until(() => readies().length > 0)).toBe(true);
    expect(readies()[0]).toMatchObject({ guestId: guest.id, slot: tap.slot });
  });

  it('an order card takes over from a mug for nobody, and nothing is lost', async () => {
    const { api, events, until, t, tap, readies, left } = await open();
    const before = await left();
    await api.pourAt(tap.standUid, tap.slot);
    expect(await until(() => readies().length === 1)).toBe(true);
    expect(await until(async () => (await t()).guests.some((g) => g.phase === 'order' && g.order?.item === tap.drink))).toBe(true);
    const guest = (await t()).guests.find((g) => g.phase === 'order' && g.order?.item === tap.drink)!;
    expect(await api.serveGuest(guest.id)).toBe(true);
    expect(events.some((e) => e.t === 'pour_cancel')).toBe(true);
    expect(await until(() => readies().some((e) => e.t === 'pour_ready' && e.guestId === guest.id))).toBe(true);
    expect(await left()).toBe(before);
  });

  it('an empty tap is refused; the rule takes from the chosen tap', async () => {
    const { api, tap } = await open();
    expect(await api.pourAt(tap.standUid, 1 - tap.slot)).toBe(false);
    const s = api.snapshot();
    const two = { ...s, tavern: { ...s.tavern, taps: [tap, { ...tap, slot: 1 - tap.slot, mugs: 2 }] } };
    expect(pourStop(two, tap.drink, { standUid: tap.standUid, slot: 1 - tap.slot })?.tap.slot).toBe(1 - tap.slot);
    expect(pourAhead(two, tap.standUid, 1 - tap.slot)?.state.tavern.taps.map((x) => x.mugs)).toEqual([tap.mugs, 1]);
  });
});
