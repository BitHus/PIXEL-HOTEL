// OWN WORLDS through the GameAPI: every realm action in another world leaves the home land the very same object, a foreign land is refused,
// replacing is one change, and the lock, the name and the stall answer.
import { describe, expect, it, vi } from 'vitest';
import {
  WORLD_LOCK_GEMS, WORLD_LOCK_ID, applyChange, createNewPlayer, decodeRealm, giveBasicTools, groundAt, kindOf, newRealm, readSave, saveKey, seededRng, standable, toSaveText,
  type Face, type GameState, type RealmCell, type RealmResult, type SeedId,
} from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = 1_000;
const clock = (): number => t;

function open(gen = 2) {
  const n = giveBasicTools({ ...createNewPlayer(undefined, 0), playerCreated: true });
  const s0: GameState = { ...n, realm: newRealm(41425, undefined, gen), player: { ...n.player, wallet: { ...n.player.wallet, gems: 20_000 }, gear: [...n.player.gear, 'bucket', 'watering_can'] as never } };
  const s = applyChange(s0, { reason: 'debug', materials: { planks: 40, dirt: 40, turnip_seed: 20, clay_seed: 5, dirt_seed: 20, oak_sapling: 5, pebble_perch: 3 } }, 0)!;
  const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
  const { api } = LocalGameAPI.open(storage, clock, seededRng(7));
  api.worlds = true;
  api.watering = true;
  return { api, storage };
}

/** Home visited once (its first landing written), then a wild world entered. */
async function inWild(gen = 2) {
  t = 1_000;
  const o = open(gen);
  await o.api.enterRealm();
  const offer = (await o.api.getWorlds()).offers[0]!;
  const found = await o.api.seekWorld(offer.id);
  if (found.kind !== 'found') throw new Error(found.problem);
  const v = (await o.api.enterRealm(found.world.id))!;
  const sp = v.realm.spawn!;
  /** The top block of the column (dx, dz) from the spawn. */
  const ground = (dx: number, dz: number): RealmCell => {
    const g = decodeRealm(o.api.land.realm);
    let y = groundAt(4, v.realm.seed, sp.x + dx, sp.z + dz);
    while (kindOf(g, sp.x + dx, y + 1, sp.z + dz) !== 'air') y++;
    return { x: sp.x + dx, y, z: sp.z + dz };
  };
  const top = (c: RealmCell): Face => ({ ...c, n: [0, 1, 0] }) as Face;
  return { ...o, id: found.world.id, view: v, ground, top };
}

describe('own worlds through the GameAPI', () => {
  it('enter, views and leaving: worldId tells whose land it is; the switch off or an unknown world is null', async () => {
    const { api, id, view } = await inWild();
    expect(view).toMatchObject({ worldId: id, realm: { gen: 4 } });
    expect((await api.getRealm()).worldId).toBe(id);
    expect(await api.getRealm(0)).toMatchObject({ worldId: 0, realm: { gen: 2 } });
    expect((await api.getWorlds()).wild).toMatchObject({ id, here: true, status: 'wild' });
    await api.leaveRealm();
    expect((await api.getRealm()).realm).toBe(api.state.realm);
    expect((await api.getRealm(id)).body).toEqual(view.body);
    expect((await api.getWorlds()).home.here).toBe(false);
    expect(await api.enterRealm(99)).toBeNull();
    api.worlds = false;
    expect(await api.enterRealm(id)).toBeNull();
    expect((await api.enterRealm())!.worldId).toBe(0);
    expect((await api.getWorlds()).offers).toEqual([]);
  });

  it.each([1, 2])('HOME SAFETY: every realm action in a world leaves a gen %i home land untouched', async (gen) => {
    const { api, ground, top, id } = await inWild(gen);
    const home = api.state.realm;
    const copy = structuredClone(home);
    const kinds: string[] = [];
    const act = async (name: string, run: () => Promise<unknown>): Promise<unknown> => {
      t += 2_000;
      const r = await run();
      kinds.push(`${name}:${(r as RealmResult | null)?.kind ?? (r === null ? 'null' : 'ok')}`);
      expect(api.state.realm, name).toBe(home);
      expect(api.state, name).not.toHaveProperty('lens');
      return r;
    };
    const block = { x: ground(1, 0).x, y: ground(1, 0).y + 1, z: ground(1, 0).z };
    await act('place', () => api.realmPlace(top(ground(1, 0)), 'planks'));
    await act('undo', () => api.realmUndoLine([block as never], 'planks'));
    await act('place2', () => api.realmPlace(top(ground(1, 0)), 'planks'));
    for (let i = 0; i < 9; i++) await act('hit', () => api.realmHit(block));
    await act('soil', () => api.realmPlace(top(ground(0, 1)), 'dirt'));
    await act('plant', () => api.realmPlant(ground(0, 1), 'dirt_seed'));
    await act('splice', () => api.realmPlant(ground(0, 1), 'clay_seed'));
    await act('water', () => api.realmWater(ground(0, 1)));
    await act('soil2', () => api.realmPlace(top(ground(-2, 0)), 'dirt'));
    await act('tree', () => api.realmPlantTree(ground(-2, 0), 'oak_sapling' as SeedId));
    await act('trees', () => api.getRealmTrees());
    t += 9 * 86_400_000;
    await act('harvest', () => api.realmHit(ground(0, 1)));
    await api.holdTool('axe');
    for (let i = 0; i < 12; i++) await act('chop', () => api.realmChop(ground(-2, 0)));
    await act('drops', () => api.realmDropsStep(100));
    // Water: dig a pit beside the bank, fill the bucket at the shore, pour it in the pit.
    const pit = ground(3, 0);
    while (kindOf(decodeRealm(api.land.realm), pit.x, pit.y, pit.z) !== 'air') await act('dig', () => api.realmHit(pit));
    const g = decodeRealm(api.land.realm);
    let shore: RealmCell | null = null;
    let stand = 0;
    for (let x = 0; x < 63 && !shore; x++) for (let z = 1; z < 63 && !shore; z++) for (let y = 1; y < 20; y++) if (kindOf(g, x, y, z) === 'water' && kindOf(g, x, y + 1, z) === 'air' && !shore) for (const up of [1, 2]) if (standable(g, x + 1, y + up, z)) [shore, stand] = [{ x, y, z }, y + up];
    const back = api.realmBody!;
    api.realmBody = { x: shore!.x + 1.5, y: stand, z: shore!.z + 0.5 };
    await act('fill', () => api.realmFill(shore!));
    await api.holdTool('rod');
    await act('fish', () => api.realmFish(shore!));
    await act('fishStop', () => api.fishStop());
    await act('stock', () => api.realmStock('pebble_perch'));
    await act('unstock', () => api.realmUnstock('pebble_perch'));
    api.realmBody = back;
    await act('bucket', () => api.realmBucket(top({ ...pit, y: pit.y - 1 })));
    await act('pond', () => api.getPondStock());
    await act('ponds', () => api.getStockedPonds());
    await act('fishStart', () => api.fishStart());
    api.weatherForce = 'rain';
    await act('rain', () => api.realmRain());
    await act('forages', () => api.getRealmForage());
    await act('forage', () => api.realmForage(ground(1, 1)));
    await act('finds', () => api.getRealmFinds());
    await act('find', () => api.realmDailyFind(ground(1, 1)));
    await act('wilds', () => api.getRealmWild());
    await act('wild', () => api.realmWildFind(ground(1, 1)));
    await act('lantern', () => api.lightMidwinterLantern(0));
    await act('walk', () => api.realmWalk({ ...ground(2, 2), y: ground(2, 2).y + 1 }));
    await act('stand', () => api.realmStand(api.realmBody!));
    await act('survey', () => api.getSurveyBoard(true));
    api.update();
    api.save();
    expect(home).toEqual(copy);
    // The actions really did something in the world.
    for (const k of ['place:placed', 'hit:broken', 'plant:planted', 'splice:spliced', 'tree:tree_planted', 'harvest:harvested', 'chop:felled', 'fill:filled', 'bucket:poured', 'fish:cast', 'stock:ok', 'unstock:ok']) expect(kinds).toContain(k);
    await api.leaveRealm();
    expect((await api.enterRealm())!.realm).toBe(home);
    expect(api.state.worlds.wild!.id).toBe(id);
  });

  it('a land that is not the world the player is in is refused and logged; nothing changes', async () => {
    const { api } = await inWild();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = api.state;
    api.commit({ ...before, realm: before.worlds.wild!.realm }); // a world's land in the home place
    api.commitSoon({ ...api.land, realm: newRealm(5, undefined, 4) });
    api.adopt({ ...api.land, worlds: { ...before.worlds, wild: null } });
    expect(api.state).toBe(before);
    expect(log).toHaveBeenCalledTimes(3);
    log.mockRestore();
  });

  it('survives a reload: the world keeps the block, the player starts at home', async () => {
    const { api, storage, ground, top, id } = await inWild();
    const at = ground(1, 0);
    await api.realmPlace(top(at), 'planks');
    api.flushSave();
    const again = LocalGameAPI.open(storage, clock, seededRng(7)).api;
    again.worlds = true;
    expect(again.state.realm).toEqual(api.state.realm);
    expect((await again.getRealm()).worldId).toBe(0);
    expect(kindOf(decodeRealm((await again.enterRealm(id))!.realm), at.x, at.y + 1, at.z)).toBe('planks');
  });

  it('replacing the wild world is ONE commit with everything back; the player in it stands outside every land', async () => {
    const { api, ground, top, id } = await inWild();
    const planks = api.state.player.materials.planks!;
    await api.realmPlace(top(ground(1, 0)), 'planks');
    const offer = (await api.getWorlds()).offers[1]!.id;
    expect(await api.seekWorld(offer)).toEqual({ kind: 'refused', problem: 'replace' });
    expect((await api.getWorlds()).returns).toEqual({ planks: 1 });
    const commit = vi.spyOn(api, 'commit');
    const r = await api.seekWorld(offer, true);
    expect(r).toMatchObject({ kind: 'found', returned: { planks: 1 }, world: { here: false } });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(api.state.player.materials.planks).toBe(planks);
    expect(api.inRealm).toBe(false);
    expect(await api.enterRealm(id)).toBeNull();
    expect(await api.realmHit(ground(1, 0))).toEqual({ kind: 'refused', problem: 'outside' });
  });

  it('buys one lock at the stall, refuses it at home, locks the world, names it; the lock never breaks', async () => {
    const { api, storage, ground, top, id } = await inWild();
    const gems = api.state.player.wallet.gems;
    expect(await api.buyAtStall('chip_chisel', 'blocks', WORLD_LOCK_ID, 5)).not.toBeNull();
    expect(api.state.player.materials[WORLD_LOCK_ID]).toBe(1);
    expect(api.state.player.wallet.gems).toBe(gems - WORLD_LOCK_GEMS);
    expect(await api.buyAtStall('chip_chisel', 'blocks', WORLD_LOCK_ID)).toBeNull();
    const at = ground(1, 0);
    await api.enterRealm();
    const homeTop = { x: api.state.realm.spawn!.x + 1, y: api.state.realm.spawn!.y - 1, z: api.state.realm.spawn!.z };
    expect(await api.realmPlace(top(homeTop), WORLD_LOCK_ID)).toEqual({ kind: 'refused', problem: 'lock_home' });
    await api.enterRealm(id);
    const r = await api.lockWorld(top(at));
    expect(r).toMatchObject({ kind: 'locked', world: { id, status: 'kept', here: true }, cell: { x: at.x, y: at.y + 1, z: at.z }, gains: [] });
    expect(readSave(storage.get(saveKey())!)).toMatchObject({ ok: true, dropped: 0, state: { worlds: { wild: null, kept: [{ id }] } } }); // written at once
    t += 5_000;
    expect(await api.realmHit({ x: at.x, y: at.y + 1, z: at.z })).toEqual({ kind: 'refused', problem: 'lock_there' });
    expect(await api.nameWorld(id, 'Reed Home')).toMatchObject({ ok: true, world: { title: 'Reed Home', here: true } });
    expect(await api.realmPlace(top(ground(2, 0)), 'planks')).toMatchObject({ kind: 'placed' }); // still the player's to build on
    expect((await api.getWorlds()).lock).toMatchObject({ spare: 0, problem: null });
  });
});
