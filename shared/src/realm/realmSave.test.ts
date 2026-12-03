// REALM S2: the save. SAVE 52 adds GameState.realm (MIGRATIONS[51]); saveRepair resets a damaged realm with the same seed.
import { describe, expect, it } from 'vitest';
import { REALM_GEN, SAVE_VERSION } from '../config.ts';
import { applyChange } from '../ledger.ts';
import { createNewPlayer, DEFAULT_NEW_PLAYER } from '../newPlayer.ts';
import { MIGRATIONS, readSave, toSaveText } from '../save.ts';
import { newRealm, realmSeedFrom } from './state.ts';
import { placeRealmBlock } from './place.ts';
import { realmKit } from './testKit.ts';

/** A save text of `version` without a realm (as written before SAVE 52). */
function oldText(version: number): string {
  const s = createNewPlayer(undefined, 5);
  const { realm: _r, ...old } = s;
  return JSON.stringify({ version, savedAt: 5, state: old });
}

describe('SAVE 52 (51 -> 52, the block realm)', () => {
  it('is the current version', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(52);
    expect(MIGRATIONS[51]).toBeTypeOf('function');
  });

  it('fresh: a new game has a realm with the seed from the player (or the given one), nothing changed, no spawn yet', () => {
    const s = createNewPlayer(undefined, 0);
    // A new game gets the generator new realms use (REALM_GEN: the gen 2 island once REALM_GEN2_ENABLED is on).
    expect(s.realm).toEqual(newRealm(realmSeedFrom(s.player.id, s.player.name), undefined, REALM_GEN));
    expect(s.realm).toMatchObject({ gen: REALM_GEN, chunks: {}, plants: {}, cracks: {}, drops: [], spawn: null });
    expect(createNewPlayer({ ...DEFAULT_NEW_PLAYER, realmSeed: 77 }, 0).realm.seed).toBe(77);
  });

  it('late (51) and mid (45) saves get the same seeded realm; rooms, bag and wallet stay', () => {
    for (const v of [51, 45]) {
      const r = readSave(oldText(v));
      if (!r.ok) throw new Error(r.problem);
      expect(r.migrated).toBe(true);
      expect(r.dropped).toBe(0);
      expect(r.state.realm.seed).toBe(realmSeedFrom(r.state.player.id, r.state.player.name));
      expect(r.state.realm.chunks).toEqual({});
      expect(r.state.realm.spawn).toBeNull();
      const fresh = createNewPlayer(undefined, 5);
      expect(r.state.rooms.length).toBe(fresh.rooms.length);
      expect(r.state.player.materials).toEqual(fresh.player.materials);
    }
  });

  it('a realm edit survives the save round trip', () => {
    const { s, g, ground, body } = realmKit();
    const put = placeRealmBlock(s, g, { ...ground, n: [0, 1, 0] }, 'dirt', 10, body);
    if (!put.ok) throw new Error(put.problem);
    const r = readSave(toSaveText(put.state, 10));
    if (!r.ok) throw new Error(r.problem);
    expect(r.dropped).toBe(0);
    expect(r.state.realm).toEqual(put.state.realm);
  });

  it('saveRepair: a damaged chunk resets the realm with the same seed (counted); unknown plants and broken drops are dropped one by one', () => {
    const s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', gems: 5 }, 0)!;
    const bad = { ...s, realm: { ...s.realm, seed: 1234, chunks: { '0,0': '%%%' } } };
    const r = readSave(toSaveText(bad, 1));
    if (!r.ok) throw new Error(r.problem);
    expect(r.dropped).toBe(1);
    expect(r.state.realm.seed).toBe(1234);
    expect(r.state.realm.chunks).toEqual({});
    const plants = { ...s, realm: { ...s.realm, plants: { '1,2,3': { seed: 'no_such_seed', plantedAt: 0, readyAt: 1 }, '1,2,4': { seed: 'dirt_seed', plantedAt: 0, readyAt: 1 } }, drops: [null] } };
    const p = readSave(toSaveText(plants as unknown as typeof s, 1));
    if (!p.ok) throw new Error(p.problem);
    expect(p.dropped).toBe(2);
    expect(Object.keys(p.state.realm.plants)).toEqual(['1,2,4']);
    expect(p.state.realm.drops).toEqual([]);
    const { realm: _gone, ...noRealm } = s;
    const m = readSave(JSON.stringify({ version: SAVE_VERSION, savedAt: 1, state: noRealm }));
    if (!m.ok) throw new Error(m.problem);
    expect(m.dropped).toBe(1);
    expect(m.state.realm.seed).toBe(realmSeedFrom(s.player.id, s.player.name));
  });
});
