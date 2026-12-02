// WG2 TRUNK HOOK through the GameAPI: realmWalk never paths through a tree's trunk cells (walkGrid sets them on the walk grid).
import { describe, expect, it } from 'vitest';
import { createNewPlayer, saveKey, seededRng, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const t = 1000;

describe('realm walk round tree trunks (API)', () => {
  it('a walk to the far side of a tree goes round its trunk', async () => {
    const s: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
    const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), () => t, seededRng(3)).api;
    await api.enterRealm();
    const trees = await api.getRealmTrees();
    expect(trees.length).toBeGreaterThan(0);
    let checked = 0;
    for (const tr of trees) {
      const walk = await api.realmWalk({ x: tr.x, y: tr.y + 1, z: tr.z });
      // The trunk cell itself is never a stand spot: the walk ends next to it (or nowhere).
      if (walk) expect(walk.path.some((c) => c.x === tr.x && c.z === tr.z && c.y === tr.y + 1)).toBe(false);
      checked++;
    }
    expect(checked).toBe(trees.length);
  });
});
