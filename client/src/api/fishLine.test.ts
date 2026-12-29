// SURPRISE LADDER V5: a line taken in with a chest on it keeps the chest for the next casts of that water.
import { describe, expect, it } from 'vitest';
import { createNewPlayer, FISH_CHEST, giveBasicTools, saveKey, seededRng, toSaveText, withFishChest, type FishChestMemo, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const lakeId = (api: LocalGameAPI): Promise<number> => api.getPlayer().then((p) => p.lakesideRoomId);

/** At the park lake with a line in the water; `chest` = a chest of that tier on it. */
async function fishing(chest: 'gold' | null, memo: FishChestMemo | null = null, first = false): Promise<LocalGameAPI> {
  const state: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(giveBasicTools(state, 'rod'), 0) }), () => 1000, seededRng(4)).api;
  await api.enterRoom(await lakeId(api));
  const s = (await api.fishStart())!;
  const { chest: _c, chestFirst: _f, ...plain } = s;
  api.fish = chest ? withFishChest(plain, chest, first) : plain;
  api.fishChestMemo.lake = memo;
  return api;
}
const fresh: FishChestMemo = { tier: 'gold', left: FISH_CHEST.memoryCasts, place: 'lake' };

it('738 remembers missed chests independently in both waters', async () => {
  const api = await fishing('gold');
  const line = api.fish!;
  api.fish = { ...line, phase: 'bite', biteMs: 1 };
  expect((await api.fishStep([], 100))?.chestLeft).toBe(FISH_CHEST.memoryCasts);
  await api.enterRealm();
  api.fish = { ...withFishChest(line, 'bronze'), phase: 'bite', biteMs: 1 };
  expect((await api.fishStep([], 100))?.chestLeft).toBe(FISH_CHEST.memoryCasts);
  await api.leaveRealm();
  await api.enterRoom(await lakeId(api));
  expect((await api.fishStart())?.chest).toBe('gold');
});

describe('a chest on a line that is taken in', () => {
  it('fishStop remembers it and the next cast brings it back; a first chest stays first', async () => {
    const api = await fishing('gold');
    await api.fishStop();
    expect(api.fish).toBeNull();
    expect(api.fishChestMemo.lake).toEqual(fresh);
    expect((await api.fishStart())!.chest).toBe('gold');
    const one = await fishing('gold', null, true);
    await one.fishStop();
    expect(one.fishChestMemo.lake).toEqual({ ...fresh, first: true });
  });

  it('a remembered chest uses up no cast; a second stop or a line without a chest changes nothing', async () => {
    const memo: FishChestMemo = { tier: 'gold', left: 2, place: 'lake' };
    const api = await fishing('gold', memo);
    await api.fishStop();
    await api.fishStop();
    expect(api.fishChestMemo.lake).toEqual(memo);
    const plain = await fishing(null, memo);
    await plain.fishStop();
    expect(plain.fishChestMemo.lake).toEqual(memo);
    const none = await fishing(null);
    await none.fishStop();
    expect(none.fishChestMemo.lake).toBeNull();
  });

  it('leaving the park mid-line keeps it too (the client opens the next room before it stops the line), in the right water', async () => {
    const room = await fishing('gold');
    await room.enterRoom((await room.getPlayer()).shopRoomId);
    await room.fishStop();
    expect(room.fishChestMemo.lake).toEqual(fresh);
    const land = await fishing('gold');
    await land.enterRealm();
    expect(land.fish).toBeNull();
    expect(land.fishChestMemo.lake).toEqual(fresh);
    land.fish = withFishChest((await (await fishing(null)).fishStart())!, 'gold');
    expect(land.fishChestMemo.realm).toBeNull();
    await land.leaveRealm();
    expect(land.fishChestMemo.realm).toEqual({ ...fresh, place: 'realm' });
    expect(land.fishChestMemo.lake).toEqual(fresh);
  });
});
