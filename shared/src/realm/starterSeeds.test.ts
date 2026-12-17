import { describe, expect, it } from 'vitest';
import { applyChange } from '../ledger.ts';
import { readSave, toSaveText } from '../save.ts';
import { decodeRealm } from './codec.ts';
import { writeRealmCell } from './place.ts';
import { hitRealmBlock } from './punch.ts';
import { always, realmKit } from './testKit.ts';

function hunt(gen = 2) {
  const { s, ground } = realmKit({}, gen);
  let state = s;
  let grid = decodeRealm(s.realm);
  let at = 0;
  function dig(kind: string, roll = 0.99, scatter = false) {
    state = { ...state, realm: writeRealmCell(state.realm, grid, ground, kind) };
    for (let i = 0; i < 16; i++) {
      at += 500;
      const r = hitRealmBlock(state, grid, ground, at, at - 500, always(roll), null, { ground: scatter });
      if (!r.ok) throw Error(r.problem);
      state = r.state;
      if (r.kind === 'broken') return r.drops.materials;
    }
    throw Error('Block still intact');
  }
  function reload() {
    const read = readSave(toSaveText(state, at));
    if (!read.ok) throw Error(read.problem);
    state = read.state;
    grid = decodeRealm(state.realm);
  }
  return {
    dig, reload, get state() { return state; },
    spend() { state = applyChange(state, { reason: 'debug', materials: { stone_seed: -1 } }, at)!; },
  };
}

describe('first wild soil and stone seeds', () => {
  it('counts completed wild breaks independently, survives reload and pays only through the usual drop', () => {
    const h = hunt();
    for (const kind of ['grass', 't:dirt', 't:dirt', 'grass']) {
      expect(h.dig(kind)).toEqual({});
      expect(h.dig('t:stone')).toEqual({});
    }
    h.reload();
    expect(h.dig('grass', 0.99, true)).toEqual({ dirt_seed: 1 });
    expect(h.state.player.materials.dirt_seed).toBeUndefined();
    expect(h.state.player.seen.dirt_seed).toBeUndefined();
    expect(h.state.realm.drops.filter(d => d.item === 'dirt_seed')).toHaveLength(1);
    expect(h.dig('t:stone')).toEqual({ stone_seed: 1 });
    h.spend();
    h.reload();
    for (let i = 0; i < 6; i++) expect(h.dig('t:stone')).toEqual({});
  });

  it('does not double a lucky fifth roll or replace a first find lying on the ground', () => {
    const h = hunt();
    expect(h.dig('grass', 0, true).dirt_seed).toBe(1);
    for (let i = 0; i < 6; i++) expect(h.dig('grass')).toEqual({});
    for (let i = 0; i < 4; i++) h.dig('t:stone');
    expect(h.dig('t:stone', 0)).toEqual({ stone: 1, stone_seed: 1, chalk_seed: 1 }); // a 0 roll also wins the splice tree's chalk find (REALM_TERRAIN_SEEDS)
    h.spend();
    expect(h.dig('t:stone')).toEqual({});
  });

  it('ignores placed blocks, terrain aliases and old worlds', () => {
    const h = hunt();
    const old = hunt(1);
    for (let i = 0; i < 6; i++) {
      expect(h.dig('stone')).toEqual({});
      expect(h.dig('dirt')).toEqual({});
      expect(h.dig('t:sand')).toEqual({});
      expect(old.dig('t:stone')).toEqual({});
    }
    expect(h.dig('t:stone')).toEqual({});
    expect(h.dig('grass')).toEqual({});
  });
});
