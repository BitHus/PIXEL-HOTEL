// WG1 TREES through the GameAPI: getRealmTrees, realmChop (walks closer, swings, fells, stump), a punch on a tree host chops, saplings plant.
import { describe, expect, it } from 'vitest';
import { AXE_COOLDOWN_MS, applyChange, createNewPlayer, giveBasicTools, saveKey, seededRng, toSaveText, type GameState, type RealmResult } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = 1000;
const clock = (): number => t;

function open() {
  const s0 = createNewPlayer(undefined, 0);
  const s: GameState = { ...applyChange(s0, { reason: 'debug', materials: { oak_sapling: 3 } }, 0)!, playerCreated: true };
  return LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(giveBasicTools(s, 'axe'), 0) }), clock, seededRng(7)).api;
}

describe('realm trees through the GameAPI', () => {
  it('lists the wild trees, walks closer, chops to a fell (wood as drops, no gems), then the stump waits', async () => {
    t = 1000;
    const api = open();
    expect(await api.realmChop({ x: 0, y: 0, z: 0 })).toEqual({ kind: 'refused', problem: 'outside' });
    await api.enterRealm();
    const trees = await api.getRealmTrees();
    expect(trees.length).toBeGreaterThan(0);
    const tree = trees[0]!;
    const host = { x: tree.x, y: tree.y, z: tree.z };
    const gems = api.snapshot().player.wallet.gems;
    let res: RealmResult = await api.realmChop(host);
    for (let i = 0; i < 12 && res.kind !== 'felled'; i++) {
      t += AXE_COOLDOWN_MS;
      res = await api.realmChop(host);
    }
    expect(res.kind).toBe('felled');
    expect(api.snapshot().player.wallet.gems).toBe(gems);
    expect(api.snapshot().realm.drops.some((d) => d.item === 'wood')).toBe(true);
    t += AXE_COOLDOWN_MS;
    const wait = await api.realmChop(host);
    expect(wait.kind).toBe('tree_wait');
    // A punch on the host chops (here: the stump answer), it never breaks the block.
    expect((await api.realmHit(host)).kind).toBe('tree_wait');
    expect((await api.getRealmTrees()).find((v) => v.key === tree.key)?.stage).toBe('stump');
  });

  it('realmPlant with a sapling plants a tree (sprout), not a block plant', async () => {
    t = 1000;
    const api = open();
    const v = (await api.enterRealm())!;
    const sp = v.realm.spawn!;
    const host = { x: sp.x + 2, y: sp.y - 1, z: sp.z };
    const res = await api.realmPlant(host, 'oak_sapling');
    expect(res.kind).toBe('tree_planted');
    if (res.kind === 'tree_planted') expect(res.tree.stage).toBe('sprout');
    expect(api.snapshot().realm.plants[`${host.x},${host.y},${host.z}`]).toBeUndefined();
    expect(api.snapshot().player.materials.oak_sapling).toBe(2);
  });
});
