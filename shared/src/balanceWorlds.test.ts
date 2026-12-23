// OWN WORLDS balance gate (owner 23 Dec): the lock is a goal of an evening or two, and worlds are never a gem faucet.
import { describe, expect, it } from 'vitest';
import { hoursToAfford } from './balance.ts';
import { REALM_TERRAIN_GEMS } from './config/realm.ts';
import { REALM_TREE_GEMS } from './config/realmTrees.ts';
import { WORLD_LOCK_GEMS } from './config/worlds.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { decodeRealm } from './realm/codec.ts';
import { hitRealmBlock } from './realm/punch.ts';
import { groundAt } from './realm/terrain.ts';
import { foldWorld, lensWorld } from './realm/worldState.ts';
import { seededRng } from './rng.ts';
import { offerSeeds, seekWorld } from './worlds.ts';

describe('balance of own worlds', () => {
  it('the lock costs 3 to 6 hours of mixed play at level 8', () => {
    const h = hoursToAfford(WORLD_LOCK_GEMS, 'level8');
    expect(h).toBeGreaterThanOrEqual(3);
    expect(h).toBeLessThanOrEqual(6);
  });

  it('seeking, digging and replacing world after world pays no gems and seeking no xp', () => {
    expect(REALM_TREE_GEMS).toBe(0);
    expect(REALM_TERRAIN_GEMS).toBe(0);
    let s: GameState = createNewPlayer(undefined, 0);
    const { wallet } = s.player;
    const rng = seededRng(3);
    let at = 0;
    for (let n = 0; n < 12; n++) {
      const { xp } = s.player;
      const r = seekWorld(s, offerSeeds(s)[n % 3]!.id, true, at, true);
      if (!r.ok) throw new Error(r.problem);
      expect(r.state.player.xp).toBe(xp);
      let l = lensWorld(r.state, r.world.id)!;
      const g = decodeRealm(l.realm);
      for (let i = 0; i < 60; i++) {
        at += 5_000;
        const x = 20 + (i % 20);
        const hit = hitRealmBlock(l, g, { x, y: groundAt(4, l.realm.seed, x, 24), z: 24 }, at, -Infinity, rng, null);
        if (hit.ok) l = hit.state;
      }
      s = foldWorld(l)!;
    }
    expect(s.player.wallet).toEqual(wallet);
    expect(s.ledger.every((e) => !e.gemsDelta || e.reason === 'start')).toBe(true);
  });
});
