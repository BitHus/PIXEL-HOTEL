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

/**
 * What SAVE 92 may do to a save, and nothing else: the tavern grows (its lower half moves two rows down as one piece), and a cellar with one cask is there.
 */
function onlyGrew(now: GameState, evening = false): void {
  const was = old.state;
  const id = was.player.shopRoomId;
  const cellar = now.rooms.find((r) => r.id === now.player.cellarRoomId)!;
  const added = now.items.filter((i) => i.roomId === cellar.id);
  expect(added.map((i) => i.typeId)).toEqual(['cellar_cask']);
  const down = now.items.find((i) => i.uid === was.items.find((x) => x.typeId === 'table' && x.roomId === id)!.uid)!.y - was.items.find((i) => i.typeId === 'table' && i.roomId === id)!.y;
  expect(down).toBe(64);
  expect(now.items.filter((i) => i !== added[0]).map((i) => ({ ...i, y: 0 }))).toEqual(was.items.map((i) => ({ ...i, y: 0 })));
  for (const i of was.items) expect([0, i.roomId === id ? down : 0], i.typeId).toContain(now.items.find((x) => x.uid === i.uid)!.y - i.y);
  const shop = (s: GameState) => s.rooms.find((r) => r.id === id)!;
  expect(shop(now)).toEqual({ ...shop(was), shape: 'tavern_hall', w: shop(now).w, h: shop(now).h });
  expect(now.rooms.filter((r) => r.id !== id && r !== cellar)).toEqual(was.rooms.filter((r) => r.id !== id));
  const { cellarRoomId: _c, seen, ...player } = now.player;
  const { cellar_cask: _s, ...seenRest } = seen;
  expect({ ...player, seen: seenRest }).toEqual(was.player);
  expect(now.ledger.slice(0, -1)).toEqual(was.ledger);
  expect(now.ledger.at(-1)).toMatchObject({ reason: 'start', note: 'your cellar', furnitureUids: [added[0]!.uid] });
  const rest = (x: GameState) => ({ ...x, rooms: 0, items: 0, player: 0, ledger: 0, nextUid: 0, ...(evening ? { tavern: 0 } : {}) });
  expect(rest(now)).toEqual(rest(was));
}

it('loads on this version with nothing dropped or lost, only the tavern grown and the cellar added, and again after saving', () => {
  const r = readSave(text);
  expect(r).toMatchObject({ ok: true, migrated: true, dropped: 0, returnedToBag: 0 });
  if (!r.ok) return;
  onlyGrew(r.state);
  const again = readSave(toSaveText(r.state, old.savedAt + 1));
  expect(again).toMatchObject({ ok: true, migrated: false, dropped: 0 });
  expect(again.ok && again.state).toEqual(r.state);
});

it('opens in the game from its own key: bag, furniture, dog and wallet are there, and the brew and the farm go on', async () => {
  const st = memoryStorage({ [saveKey(81)]: text });
  let t = old.savedAt + 1000;
  const api = LocalGameAPI.open(st, () => t, seededRng(1)).api;
  const s = api.snapshot();
  expect(s.player.materials).toEqual(old.state.player.materials);
  expect(s.player.wallet).toEqual(old.state.player.wallet);
  expect(s.player.wardrobe).toEqual(old.state.player.wardrobe);
  onlyGrew(s, true); // the evening goes on: guests walk in
  expect(s.player.dog).toEqual(old.state.player.dog);
  expect(s.tavern.brews).toEqual(old.state.tavern.brews);
  expect(s.realm).toEqual(old.state.realm);
  expect((JSON.parse(st.get(saveKey())!) as { version: number }).version).toBe(SAVE_VERSION);
  t += 60 * 60_000;
  await api.enterRoom(s.player.shopRoomId);
  expect(await api.collectBrew(s.tavern.brews[0]!.barrelUid)).toMatchObject({ drink: 'root_ale' });
  expect(await api.getFarm()).toMatchObject({ ripe: 3, growing: 0 });
});
