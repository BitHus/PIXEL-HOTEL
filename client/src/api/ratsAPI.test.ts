import { NIGHT_MS, RATS_AFTER_NIGHT_MS, createNewPlayer, nightActive, saveKey, startNight, toSaveText } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { LocalGameAPI } from './localGameAPI.ts';
import { ratsApi } from './ratsApi.ts';
import { memoryStorage } from './saveStorage.ts';

describe('cellar rats API', () => {
  it('hands out no round without a tavern night', async () => {
    const h = { state: { tavern: { night: undefined, casks: [] }, player: { id: 'p', level: 5 } } } as never;
    expect(await ratsApi.getCellarRatsRound(h)).toBeNull();
  });

  it('a night: down the cellar stairs, the round is played out and counts, and the night still runs upstairs', async () => {
    let now = 1_000_000;
    const storage = memoryStorage();
    const base = createNewPlayer(undefined, now);
    storage.set(saveKey(), toSaveText({ ...base, playerCreated: true, player: { ...base.player, level: 5, wallet: { ...base.player.wallet, gems: 5000 } } }, now));
    const api = LocalGameAPI.open(storage, () => now, () => 0.5).api;
    const shop = (await api.getPlayer()).shopRoomId;
    await api.enterRoom(shop);
    expect(await api.buildCellar()).not.toBeNull();
    await api.enterRoom(shop);
    const h = api as unknown as LocalGameAPI;
    const rung = startNight(h.state, now, 3);
    if (!('state' in rung)) throw new Error('night refused');
    const night = { ...rung.state.tavern.night!, leftMs: NIGHT_MS - RATS_AFTER_NIGHT_MS - 1000 };
    h.state = { ...rung.state, tavern: { ...rung.state.tavern, night, casks: [{ rackUid: 9, slot: 0, drink: 'root_ale', mugs: 3, startedAt: now }] } };
    expect((await api.useDoor('tavern_to_cellar'))?.room.kind).toBe('cellar');
    const round = (await api.getCellarRatsRound())!;
    expect(round).not.toBeNull();
    for (let i = 0; i < 100; i++) {
      now += 100;
      h.update();
    }
    expect(nightActive(h.state.tavern)).toBe(true);
    expect(await api.finishCellarRats(round, 10_000)).toContain('nibbled one mug');
    expect(h.state.tavern.casks[0]!.mugs).toBe(2);
    await api.enterRoom(shop);
    now += 100;
    h.update();
    expect(nightActive(h.state.tavern)).toBe(true);
    // Out of the house it ends, as before.
    await api.enterRoom((await api.getPlayer()).hotelRoomId!);
    now += 200;
    h.update();
    expect(h.state.tavern.night?.ended).toBe('left');
  });
});
