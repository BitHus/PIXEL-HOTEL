// THE BLOCK REALM through the GameAPI (B1 S2): enter, punch (a drop pops), pick it up, place, plant, harvest, reload keeps it.
import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS, SEED_GROW_MS, applyChange, createNewPlayer, decodeRealm, kindOf, landmarksAt, naturalLand, newRealm, realmLandmarks, saveKey, standable, topSolid, seededRng, toSaveText, type GameState, type RealmCell } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = 1000;
const clock = (): number => t;
const key = (c: RealmCell): string => `${c.x},${c.y},${c.z}`;

function open() {
  // Written on the gen 1 start land (a grass ground beside the spawn): the realm of a save made before the gen 2 switch.
  const n0 = createNewPlayer(undefined, 0);
  const s0: GameState = { ...n0, realm: newRealm(n0.realm.seed, undefined, 1) };
  const s: GameState = { ...applyChange(s0, { reason: 'debug', materials: { dirt: 10, dirt_seed: 3 } }, 0)!, playerCreated: true };
  const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
  return { storage, api: LocalGameAPI.open(storage, clock, seededRng(7)).api };
}

describe('the realm through the GameAPI', () => {
  it('leaves loading alone and catches up exposed dirt once per interval on entry or while playing', async () => {
    t = 1000;
    const { api } = open();
    const sp = (await api.enterRealm())!.realm.spawn!;
    const p = { x: sp.x + 1, y: sp.y - 1, z: sp.z };
    const face = { ...p, n: [0, 1, 0] as [number, number, number] };
    const placed = await api.realmPlace(face, 'dirt');
    if (placed.kind !== 'placed') throw Error(placed.kind);
    const soil = (a: LocalGameAPI) => kindOf(decodeRealm(a.snapshot().realm), p.x, p.y, p.z);
    expect(soil(api)).toBe('t:dirt');
    await api.realmUndoLine([placed.cell], 'dirt');
    const text = toSaveText(api.snapshot(), t);
    t += 180_000;
    const reopened = LocalGameAPI.open(memoryStorage({ [saveKey()]: text }), clock, seededRng(7)).api;
    expect(soil(reopened)).toBe('t:dirt');
    await reopened.enterRealm();
    expect(soil(reopened)).toBe('grass');
    expect((await api.realmDropsStep(100)).grass?.changed.length).toBeGreaterThan(0);
    expect(soil(api)).toBe('grass');
    expect((await api.realmDropsStep(100)).grass).toBeUndefined();
  });

  it('previews the same natural land and spawn as first entry without changing the save', async () => {
    t = 1000;
    const state = { ...createNewPlayer(undefined, 0), playerCreated: true, realm: newRealm(41425, undefined, 2) };
    const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
    const { api } = LocalGameAPI.open(storage, clock, seededRng(7));
    const saved = new Map(storage.data);
    const before = structuredClone(api.snapshot());
    const preview = await api.getRealm();
    expect(preview.realm.chunks).not.toEqual(before.realm.chunks);
    expect(preview.realm.spawn).not.toBeNull();
    t += 250;
    const repeated = await api.getRealm();
    expect(repeated.realm).toBe(preview.realm);
    expect(repeated.at).toBe(t);
    expect(api.snapshot()).toEqual(before);
    expect(storage.data).toEqual(saved);

    const entered = (await api.enterRealm())!;
    expect(entered.realm).toEqual(preview.realm);
    expect(entered.body).toEqual(preview.body);
    expect(api.snapshot().player.seen['land:open-coast']?.firstSeenAt).toBe(t);
    expect((await api.getRealm()).realm).toEqual(entered.realm);
  });

  it('owner 2 Jan 2027: standing at an old landmark gives nothing, and what was found before stays saved', async () => {
    t = 1000;
    const land = { ...naturalLand(newRealm(3, undefined, 2)), landmarks: { old_well: 5 } };
    const g = decodeRealm(land);
    const spot = realmLandmarks(2, 3).filter((l) => l.def.id !== 'old_well' && l.def.spot !== 'path')
      .flatMap(({ plot }) => [-1, 0, 1, 2].flatMap((dx) => [-1, 0, 1, 2].map((dz) => ({ x: plot.x0 + dx, z: plot.z0 + dz }))))
      .map((c) => ({ ...c, y: topSolid(g, c.x, c.z) + 1 }))
      .find((c) => standable(g, c.x, c.y, c.z) && landmarksAt(g, {}, c.x, c.z).length > 0)!;
    const state = { ...createNewPlayer(undefined, 0), playerCreated: true, realm: { ...land, spawn: spot } };
    const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, 0) }), clock, seededRng(7));
    const at = (await api.enterRealm())!.body;
    expect(landmarksAt(g, {}, Math.floor(at.x), Math.floor(at.z)).length).toBeGreaterThan(0);
    const { xp } = api.snapshot().player;
    expect((await api.realmDropsStep(100)).landmarks).toBeUndefined();
    expect(api.snapshot().player.xp).toBe(xp);
    expect(api.snapshot().items).toEqual(state.items);
    expect(api.snapshot().realm.landmarks).toEqual({ old_well: 5 });
  });

  it('refuses actions before entering; enter puts the body on the saved spawn', async () => {
    t = 1000;
    const { api } = open();
    expect(await api.realmHit({ x: 30, y: 8, z: 30 })).toEqual({ kind: 'refused', problem: 'outside' });
    expect((await api.getRealm()).realm.spawn).toBeNull();
    const v = (await api.enterRealm())!;
    expect(v.realm.spawn).not.toBeNull();
    expect(v.body).toEqual({ x: v.realm.spawn!.x + 0.5, y: v.realm.spawn!.y, z: v.realm.spawn!.z + 0.5 });
    expect(api.snapshot().realm.spawn).toEqual(v.realm.spawn);
  });

  it('place -> hit -> pickup -> plant -> harvest with a fixed clock and rng, and a reload keeps the realm', async () => {
    t = 1000;
    const { api, storage } = open();
    const v = (await api.enterRealm())!;
    const sp = v.realm.spawn!;
    const ground = { x: sp.x + 1, y: sp.y - 1, z: sp.z };
    // Place a dirt block on the ground next to the avatar, then punch it out again (dirt: one hit with Quick break; 2 by hand since the WG10 follow-up).
    const put = await api.realmPlace({ ...ground, n: [0, 1, 0] }, 'dirt');
    expect(put.kind).toBe('placed');
    const placed = { x: ground.x, y: ground.y + 1, z: ground.z };
    expect(api.snapshot().player.materials.dirt).toBe(9);
    t += BLOCK_HIT_COOLDOWN_MS;
    const hit = await api.realmHit(placed, true);
    expect(hit.kind).toBe('broken');
    if (hit.kind === 'broken') expect(hit.changed.length).toBeGreaterThan(0);
    // Punch the grass too, so at least the block or seed drops (each its own roll).
    t += BLOCK_HIT_COOLDOWN_MS;
    expect((await api.realmHit(ground, true)).kind).toBe('broken');
    const lying = api.snapshot().realm.drops.length;
    // Drops step: the avatar stands right there, so everything flies in.
    let picked = 0;
    for (let k = 0; k < 30; k++) {
      t += 100;
      picked += (await api.realmDropsStep(100)).picked.length;
    }
    expect(picked).toBe(lying);
    expect(api.snapshot().realm.drops).toEqual([]);
    // Plant a dirt seed on the dirt below the dug grass and harvest it when grown.
    const host = { x: ground.x, y: ground.y - 1, z: ground.z };
    const seedsBefore = api.snapshot().player.materials.dirt_seed ?? 0;
    expect((await api.realmPlant(host, 'dirt_seed')).kind).toBe('planted');
    expect(api.snapshot().realm.plants[key(host)]).toBeDefined();
    t += 1000;
    expect((await api.realmHit(host)).kind).toBe('unripe');
    t += SEED_GROW_MS.common;
    const h = await api.realmHit(host);
    expect(h.kind).toBe('harvested');
    expect(api.snapshot().realm.plants[key(host)]).toBeUndefined();
    for (let k = 0; k < 30; k++) {
      t += 100;
      await api.realmDropsStep(100);
    }
    expect(api.snapshot().player.materials.dirt_seed ?? 0).toBeGreaterThanOrEqual(seedsBefore); // a basic seed comes back at least once
    // Reload: the dug cells are still dug.
    api.flushSave(); // PERF 17 DEC: the page hides first (the pagehide flush)
    const again = LocalGameAPI.open(storage, clock, seededRng(1)).api;
    const g = decodeRealm((await again.getRealm()).realm);
    expect(kindOf(g, ground.x, ground.y, ground.z)).toBe('air');
    expect(kindOf(g, placed.x, placed.y, placed.z)).toBe('air');
    expect(again.snapshot().realm.spawn).toEqual(sp);
  });

  it('out of reach answers a walk toward a stand cell in reach; realmStand refuses a teleport', async () => {
    t = 1000;
    const { api } = open();
    const v = (await api.enterRealm())!;
    const sp = v.realm.spawn!;
    // A grass block 5 or 6 columns away (the surface lava pool lies somewhere out there: skip it).
    const g = decodeRealm(v.realm);
    const trees = new Set((await api.getRealmTrees()).map((tr) => tr.key)); // WG1: a tree host chops instead
    const far = [
      { x: sp.x + 6, y: sp.y - 1, z: sp.z },
      { x: sp.x - 6, y: sp.y - 1, z: sp.z },
      { x: sp.x, y: sp.y - 1, z: sp.z + 6 },
      { x: sp.x, y: sp.y - 1, z: sp.z - 6 },
    ].find((c) => kindOf(g, c.x, c.y, c.z) === 'grass' && kindOf(g, c.x, c.y + 1, c.z) === 'air' && !trees.has(key(c)))!;
    const r = await api.realmHit(far);
    expect(r.kind === 'refused' ? r.problem : r.kind).toBe('walk');
    t += 5000;
    expect((await api.realmHit(far, true)).kind).toBe('broken');
    const body = (await api.getRealm()).body;
    t += 100;
    const step = await api.realmStand({ x: body.x - 0.3, y: body.y, z: body.z });
    expect(step.x).toBeCloseTo(body.x - 0.3);
    // 100 ms later 10 blocks away: refused, the accepted body stays.
    t += 100;
    expect(await api.realmStand({ x: step.x + 10, y: step.y, z: step.z })).toEqual(step);
  });

  // W-B7 DC16 UNDO LINE: a placed block goes back to the bag; a second undo finds nothing.
  it('realmUndoLine takes a placed block back and a second undo does nothing', async () => {
    t = 1000;
    const { api } = open();
    const v = (await api.enterRealm())!;
    const sp = v.realm.spawn!;
    const ground = { x: sp.x + 1, y: sp.y - 1, z: sp.z };
    const bag = api.snapshot().player.materials.dirt ?? 0;
    const put = await api.realmPlace({ ...ground, n: [0, 1, 0] }, 'dirt');
    if (put.kind !== 'placed') throw new Error(put.kind);
    expect(api.snapshot().player.materials.dirt).toBe(bag - 1);
    const undone = await api.realmUndoLine([put.cell], 'dirt');
    expect(undone?.returned).toBe(1);
    expect(api.snapshot().player.materials.dirt).toBe(bag);
    expect(await api.realmUndoLine([put.cell], 'dirt')).toBeNull();
  });
});
