// A REAL SAVE 81 (28 Dec, release review 621): save81.fixture.json was written by the code that was LIVE before SAVE 82 (commit a702227e9), by
// playing its own LocalGameAPI: a new player, one stack of EVERY item of that day, clothes, furniture in the bag and placed, a brew and a dish
// under way, farm plants, a plant and a tree on the land, and the dog. Never make it again with newer code.
import { expect, it } from 'vitest';
import { readSave, SAVE_VERSION, saveKey, seededRng, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import file from './save81.fixture.json';
import { memoryStorage } from './saveStorage.ts';

const old = file as unknown as { version: number; savedAt: number; state: GameState };
const text = JSON.stringify(file);

it('is what it says: version 81, with everything in it', () => {
  const s = old.state;
  expect(old.version).toBe(81);
  expect(Object.keys(s.player.materials).length).toBeGreaterThan(900);
  expect(s.items.filter((i) => i.roomId === null).length).toBeGreaterThan(4);
  expect(s.items.filter((i) => i.roomId !== null).length).toBeGreaterThan(10);
  expect([s.tavern.brews.length, s.tavern.cooks.length, s.player.dog?.name]).toEqual([1, 1, 'Bram']);
  expect(Object.keys(s.rooms.find((r) => r.kind === 'farm')!.plants)).toHaveLength(3);
  expect([Object.keys(s.realm.plants).length, Object.keys(s.realm.trees ?? {}).length]).toEqual([1, 1]);
});

it('loads on this version with nothing dropped, moved or changed, and again after saving', () => {
  const r = readSave(text);
  expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0, returnedToBag: 0 });
  if (!r.ok) return;
  expect(r.state).toEqual(old.state);
  const again = readSave(toSaveText(r.state, old.savedAt + 1));
  expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
  expect(again.ok && again.state).toEqual(old.state);
});

it('opens in the game from its own key: bag, furniture, dog and wallet are there, and the brew and the farm go on', async () => {
  const st = memoryStorage({ [saveKey(81)]: text });
  let t = old.savedAt + 1000;
  const api = LocalGameAPI.open(st, () => t, seededRng(1)).api;
  const s = api.snapshot();
  expect(s.player.materials).toEqual(old.state.player.materials);
  expect(s.player.wallet).toEqual(old.state.player.wallet);
  expect(s.player.wardrobe).toEqual(old.state.player.wardrobe);
  expect(s.items).toEqual(old.state.items);
  expect(s.player.dog).toEqual(old.state.player.dog);
  expect(s.tavern.brews).toEqual(old.state.tavern.brews);
  expect(s.rooms).toEqual(old.state.rooms);
  expect(s.realm).toEqual(old.state.realm);
  expect((JSON.parse(st.get(saveKey())!) as { version: number }).version).toBe(SAVE_VERSION);
  t += 60 * 60_000;
  await api.enterRoom(s.player.shopRoomId);
  expect(await api.collectBrew(s.tavern.brews[0]!.barrelUid)).toMatchObject({ drink: 'root_ale' });
  expect(await api.getFarm()).toMatchObject({ ripe: 3, growing: 0 });
});
