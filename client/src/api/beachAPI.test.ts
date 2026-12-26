import { expect, it } from 'vitest';
import { BEACH_TIDE_MS, beachTide, createNewPlayer, giveBasicTools, saveKey, seededRng, stormBottleProgress, toSaveText, weeklyBeachOffer, weekStartMs } from '@pixel-hotel/shared';
import { registerBeachGate } from './beachGate.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

it('allows a storm stop only at its scene gate and commits one exchange across reopen and double tap', async () => {
  let at = 100;
  const first = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const storage = memoryStorage({ [saveKey()]: toSaveText(first, 0) });
  const open = () => LocalGameAPI.open(storage, () => at, seededRng(7)).api;
  const shore = 'beach:storm:shore';
  const light = 'beach:storm:lighthouse';
  const trade = 'beach:swap:beacon_bottle';
  const api = open();
  expect(await api.craft(shore)).toBeNull();
  const leave = registerBeachGate(api, action => action === shore);
  expect(await api.craft(shore)).toEqual([]);
  expect(await api.craft(light)).toBeNull();
  leave();
  expect(await api.craft(light)).toBeNull();
  api.flushSave();

  at += BEACH_TIDE_MS;
  const returned = open();
  expect(stormBottleProgress((await returned.getPlayer()).seen)).toBe('lighthouse');
  const exit = registerBeachGate(returned, () => true);
  expect(await returned.craft(light)).toEqual([]);
  expect(await returned.craft(trade)).toBeNull();
  const tide = beachTide((await returned.getPlayer()).seen, at);
  for (const id of ['driftwood', 'shell'] as const) {
    expect(await returned.craft(`beach:take:${tide.id}:${tide.items.indexOf(id)}`)).toMatchObject([{ itemId: id }]);
  }
  const results = await Promise.all([returned.craft(trade), returned.craft(trade)]);
  expect(results).toMatchObject([[{ itemId: 'beacon_bottle', count: 1 }], null]);
  exit();
  returned.flushSave();
  const saved = open().snapshot();
  expect(stormBottleProgress(saved.player.seen)).toBe('done');
  expect(saved.items.filter(i => i.typeId === 'beacon_bottle')).toMatchObject([{ roomId: null }]);
  expect(saved.player.materials.shell).toBeUndefined();
  expect(saved.player.materials.driftwood).toBeUndefined();
  expect(saved.player.wallet).toEqual(first.player.wallet);
});

it('keeps weekly counter claims through a restart and rejects a stale exchange at Monday rollover', async () => {
  let at = weekStartMs(2972) - 1000;
  const first = { ...createNewPlayer(undefined, at), playerCreated: true };
  first.player.seen['beach:storm'] = { count: 3, firstSeenAt: at };
  Object.assign(first.player.materials, { shell: 3, driftwood: 4, cork_float: 6 });
  const storage = memoryStorage({ [saveKey()]: toSaveText(first, at) });
  const open = () => LocalGameAPI.open(storage, () => at, seededRng(7)).api;
  const api = open();
  const offer = weeklyBeachOffer(first.player.seen, at)!;
  expect(await api.craft(offer.action)).toBeNull();
  const leave = registerBeachGate(api, id => id.startsWith('beach:swap:'));
  expect(await Promise.all([api.craft(offer.action), api.craft(offer.action)]))
    .toMatchObject([[{ itemId: offer.result, count: 1 }], null]);
  api.flushSave();
  leave();
  const returned = open();
  const close = registerBeachGate(returned, () => true);
  expect(weeklyBeachOffer(returned.snapshot().player.seen, at)?.claimed).toBe(true);
  expect(await returned.craft(offer.action)).toBeNull();
  const bag = { ...returned.snapshot().player.materials };
  at = offer.resetAt;
  expect(await returned.craft(offer.action)).toBeNull();
  expect(returned.snapshot().player.materials).toEqual(bag);
  const next = weeklyBeachOffer(returned.snapshot().player.seen, at)!;
  expect(next.claimed).toBe(false);
  expect(await returned.craft(next.action)).toMatchObject([{ itemId: next.result, count: 1 }]);
  expect(returned.snapshot().player.wallet).toEqual(first.player.wallet);
  close();
});

it('fishes the sea only on the beach, for no gems', async () => {
  let at = 1_000;
  const first = giveBasicTools({ ...createNewPlayer(undefined, 0), playerCreated: true }, 'rod');
  const storage = memoryStorage({ [saveKey()]: toSaveText(first, 0) });
  const api = LocalGameAPI.open(storage, () => at, seededRng(7)).api;
  const from = { x: 11.5 * 32, y: 34.5 * 32 };
  const sea = { x: 14.5 * 32, y: 34.5 * 32 };
  expect(await api.beachFish(sea, from)).toBeNull();
  await api.beachVisit(true);
  expect(await api.beachFish({ x: 40 * 32, y: 14 * 32 }, from)).toBeNull();
  expect(await api.beachFish({ x: 40 * 32, y: 40 * 32 }, from)).toBeNull();
  expect(await api.beachFish(sea, from)).not.toBeNull();
  await api.beachVisit(false);
  at += 60_000;
  expect(await api.beachFish(sea, from)).toBeNull();
  expect((await api.getPlayer()).wallet).toEqual(first.player.wallet);
});
