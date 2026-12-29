// THE FIRST FIVE MINUTES (29 Dec): the first guest comes, drinks and pays soon; a rename through the GameAPI lasts over a reload and leaves the rest of the save alone.
import { describe, expect, it } from 'vitest';
import { createNewPlayer, DEFAULT_NEW_PLAYER, deliverOrder, FIRST_GUEST_EAT_MS, GUEST_EAT_MIN_MS, MAKER_LOOK, openOrders, pickUpOrder, requestServe, saveKey, shapesFor, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const choice = { name: 'Bramble', innName: '', look: { ...MAKER_LOOK }, hotelShape: shapesFor('hotel')[0]!.id };
const open = (storage = memoryStorage(), clock = { now: 1_000_000 }) => {
  let n = 7;
  return { storage, clock, api: LocalGameAPI.open(storage, () => clock.now, () => ((n = (n * 16807) % 2147483647) / 2147483647)).api };
};

describe('renaming later', () => {
  it('lasts over a reload, takes the tavern along and touches nothing else', async () => {
    const { api, storage, clock } = open();
    await api.createPlayer(choice);
    api.confirmStarted();
    const before = api.snapshot();
    expect(await api.renamePlayer('no!')).toBeNull();
    expect(api.snapshot()).toEqual(before);
    expect((await api.renamePlayer(' Ada '))?.name).toBe('Ada');
    api.save();
    const again = open(storage, clock).api;
    const p = await again.getPlayer();
    expect([p.name, p.innName]).toEqual(['Ada', "Ada's Tavern"]);
    expect(p).toEqual({ ...before.player, name: 'Ada', innName: "Ada's Tavern" });
    expect(again.snapshot().realm).toEqual(before.realm);
  });
  it('an old save opens with its own name and tavern name', async () => {
    const storage = memoryStorage();
    const old = { ...createNewPlayer({ ...DEFAULT_NEW_PLAYER, name: 'Wim', innName: 'The Gilded Goose' }, 5), playerCreated: true };
    storage.set(saveKey(), toSaveText(old, 5));
    const p = await open(storage).api.getPlayer();
    expect([p.name, p.innName]).toEqual(['Wim', 'The Gilded Goose']);
  });
});

describe('the first guest of a new game', () => {
  const served = (s: GameState): GameState => {
    const g = openOrders(s.tavern)[0]!;
    const picked = pickUpOrder(requestServe(s, g.id)!)!;
    return deliverOrder(picked.state, () => 0.5, g.id)!.state;
  };
  it('sits and orders within 15 s, and drinks at most FIRST_GUEST_EAT_MS; a later one takes the usual time', async () => {
    const { api, clock } = open();
    await api.createPlayer(choice);
    await api.enterRoom((await api.getPlayer()).shopRoomId);
    const from = clock.now;
    while (openOrders(api.snapshot().tavern).length === 0 && clock.now < from + 60_000) {
      clock.now += 100;
      api.update();
    }
    expect(clock.now - from).toBeLessThanOrEqual(15_000);
    const s = api.snapshot();
    expect(served(s).tavern.guests.find((g) => g.phase === 'eat')!.waitMs).toBe(FIRST_GUEST_EAT_MS);
    const later = { ...s, tavern: { ...s.tavern, renown: 10 } };
    expect(served(later).tavern.guests.find((g) => g.phase === 'eat')!.waitMs).toBeGreaterThanOrEqual(GUEST_EAT_MIN_MS);
  });
});
