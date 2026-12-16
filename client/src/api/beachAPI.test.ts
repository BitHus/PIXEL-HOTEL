import { expect, it } from 'vitest';
import { BEACH_TIDE_MS, beachTide, createNewPlayer, saveKey, seededRng, stormBottleProgress, toSaveText } from '@pixel-hotel/shared';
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
