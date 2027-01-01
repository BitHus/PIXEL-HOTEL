// THE FISHMONGER through the GameAPI (29 Dec): sell for gems, buy bait, and one bait goes with a cast in the pond, the river and on your own land.
import { describe, expect, it } from 'vitest';
import {
  applyChange, fishRows, createNewPlayer, decodeRealm, getCatchType, giveBasicTools, kindOf, newRealm, saveKey, seededRng, toSaveText, treeStand, woodsWaterAt, type FishBait, type Point, type RealmCell,
} from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = 1000;
const BAIT: FishBait = { dish: 'bait_grub', family: 'any' };

function open(realm = false) {
  t = 1000;
  const n = giveBasicTools({ ...createNewPlayer(undefined, 0), playerCreated: true }, 'rod');
  const s = applyChange(realm ? { ...n, realm: newRealm(41425, undefined, 2) } : n, { reason: 'debug', gems: 50, materials: { pebble_perch: 3, moonscale_eel: 1 } }, 0)!;
  const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
  return { storage, api: LocalGameAPI.open(storage, () => t, seededRng(4)).api };
}
const gems = async (api: LocalGameAPI): Promise<number> => (await api.getPlayer()).wallet.gems;
const have = async (api: LocalGameAPI): Promise<number> => (await api.getPlayer()).materials.bait_grub ?? 0;

describe('the fishmonger through the GameAPI', () => {
  it('sells fish for gems, refuses a kept one without a word, sells bait, and all of it is in the save', async () => {
    const { api, storage } = open();
    const start = await gems(api);
    const sale = (await api.sellFish([{ id: 'pebble_perch', size: 'medium', qty: 2 }]))!;
    expect(sale.gems).toBeGreaterThan(0);
    expect(await gems(api)).toBe(start + sale.gems);
    expect(await api.sellFish([{ id: 'moonscale_eel', size: 'medium', qty: 1 }])).toBeNull();
    const checked = [{ id: 'moonscale_eel', size: 'medium' as const, qty: 1 }];
    expect((await api.sellFish(checked, { stock: fishRows(await api.getPlayer()), checked }))!.gems).toBeGreaterThan(sale.gems);
    expect(await api.sellFish([{ id: 'pebble_perch', size: 'medium', qty: 2 }])).toBeNull(); // only one left
    expect(await api.buyBait('bait_grub', 10)).toEqual([expect.objectContaining({ itemId: 'bait_grub', count: 10 })]);
    const again = LocalGameAPI.open(storage, () => t, seededRng(4)).api;
    expect([await have(again), await gems(again)]).toEqual([10, await gems(api)]);
  });

  it('one bait goes with a cast in the pond, and only a fish comes', async () => {
    const { api } = open();
    await api.buyBait('bait_grub', 3);
    await api.enterRoom((await api.getPlayer()).lakesideRoomId);
    await api.walk(treeStand(0));
    t += 30_000;
    const spot = (await api.getLakeside()).fishSpots!.spots[0]!;
    expect(await api.castAt({ x: spot.x, y: spot.y })).not.toBeNull();
    t += 30_000;
    const line = (await api.fishStart(BAIT))!;
    expect(line.bait).toBe('bait_grub');
    expect(getCatchType(line.catchId).kind).toBe('fish');
    expect(await have(api)).toBe(2);
  });

  it('and in the river of the park', async () => {
    const { api } = open();
    api.parkWide = true;
    await api.buyBait('bait_grub', 3);
    await api.enterRoom((await api.getPlayer()).lakesideRoomId);
    await api.woodsVisit(true);
    let at: { target: Point; from: Point } | null = null;
    for (let y = 16; y < 1700 && !at; y += 16) for (let x = 16; x < 1580 && !at; x += 16) if (woodsWaterAt({ x, y }) && !woodsWaterAt({ x, y: y - 48 })) at = { target: { x, y }, from: { x, y: y - 48 } };
    const line = (await api.woodsFish(at!.target, at!.from, BAIT))!;
    expect([line.bait, getCatchType(line.catchId).kind, await have(api)]).toEqual(['bait_grub', 'fish', 2]);
  });

  it('and on your own land', async () => {
    const { api } = open(true);
    api.worlds = true;
    await api.buyBait('bait_grub', 3);
    await api.enterRealm();
    const found = await api.seekWorld((await api.getWorlds()).offers[0]!.id);
    if (found.kind !== 'found') throw new Error(found.problem);
    await api.enterRealm(found.world.id);
    const g = decodeRealm(api.land.realm);
    const start = api.realmBody!;
    const water: RealmCell[] = [];
    for (let x = g.x0; x < g.x0 + g.w; x += 3) for (let z = g.z0; z < g.z0 + g.d; z += 3) for (let y = 1; y < 20; y++) if (kindOf(g, x, y, z) === 'water' && kindOf(g, x, y + 1, z) === 'air') water.push({ x, y, z });
    for (const w of water.slice(0, 60)) {
      t += 60_000;
      api.realmBody = { ...start };
      let r = await api.realmFish(w, BAIT);
      if (r.kind === 'walk') {
        t += 60_000;
        r = await api.realmFish(w, BAIT);
      }
      if (r.kind !== 'cast') continue;
      expect(await have(api)).toBe(2);
      return;
    }
    throw new Error('no cast');
  });
});
