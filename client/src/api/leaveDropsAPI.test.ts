// Owner 24 Dec: "suddenly I do have those blocks in my bag, in the tavern". What still lies on the land comes along the moment you leave,
// and the first drops step after it says so (the gains popup): what you see and what you have agree.
import { expect, it } from 'vitest';
import { createNewPlayer, popRealmBreakDrops, saveKey, seededRng, toSaveText } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

it('leaving the land brings what lies there, shown once; a reload before that keeps it on the ground', async () => {
  let t = 1000;
  const s0 = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const s = popRealmBreakDrops(s0, { x: 2, y: 8, z: 2 }, { rune_stone: 3, rune_stone_seed: 1 }, 'harvest', t);
  const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
  const { api } = LocalGameAPI.open(storage, () => t, seededRng(4));
  expect(api.snapshot().realm.drops).toHaveLength(2);
  expect(await api.enterRealm()).not.toBeNull();
  t += 1000;
  await api.leaveRealm();
  expect(api.snapshot().realm.drops).toEqual([]);
  expect(api.snapshot().player.materials).toMatchObject({ rune_stone: 3, rune_stone_seed: 1 });
  const seen = (await api.stepRoomDrops()).gains;
  expect(seen.find((g) => g.itemId === 'rune_stone')?.count).toBe(3);
  expect((await api.stepRoomDrops()).gains).toEqual([]);
});
