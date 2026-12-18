import { describe, expect, it } from 'vitest';
import { REALM_H } from '../config/realm.ts';
import { ledgerMaterials } from '../testState.ts';
import { chunkKey, chunkOf, decodeRealm } from './codec.ts';
import { getCell, kindOf, R_LAVA, setCell } from './grid.ts';
import { changedChunks, placeRealmBlock, realmPlaceProblem } from './place.ts';
import { realmKit } from './testKit.ts';
import { standable } from './walk.ts';

const up = [0, 1, 0] as const;

describe('realm place (S2)', () => {
  it('puts a bag block on a face: ledger block_place, the chunk diff saved, the old realm untouched', () => {
    const { s, g, ground, body } = realmKit();
    const before = JSON.stringify(s.realm);
    const r = placeRealmBlock(s, g, { ...ground, n: up }, 'dirt', 100, body);
    if (!r.ok) throw new Error(r.problem);
    const cell = { x: ground.x, y: ground.y + 1, z: ground.z };
    expect(r.cell).toEqual(cell);
    expect(r.kind).toBe('dirt');
    expect(r.state.player.materials.dirt).toBe(19);
    const e = r.state.ledger.at(-1)!;
    expect(e.reason).toBe('block_place');
    expect(e.note).toBe(`dirt@realm@${cell.x},${cell.y},${cell.z}`);
    expect(ledgerMaterials(r.state).dirt).toBe(19);
    expect(kindOf(g, cell.x, cell.y, cell.z)).toBe('dirt');
    const { cx, cz } = chunkOf(cell.x, cell.z);
    expect(r.state.realm.chunks[chunkKey(cx, cz)]).toBeDefined();
    expect(JSON.stringify(s.realm)).toBe(before);
    // The saved diff decodes to the same block.
    expect(kindOf(decodeRealm(r.state.realm), cell.x, cell.y, cell.z)).toBe('dirt');
  });

  it('a stairs block keeps its facing in the kind', () => {
    const { s, g, ground, body } = realmKit();
    const r = placeRealmBlock(s, g, { ...ground, n: up }, 'oak_stairs', 100, body, 2);
    if (!r.ok) throw new Error(r.problem);
    expect(r.kind).toBe('oak_stairs@2');
    // Nothing goes on a stair's top.
    const on = placeRealmBlock(r.state, g, { ...r.cell, n: up }, 'dirt', 200, null);
    expect(on).toEqual({ ok: false, problem: 'stairs' });
  });

  it('SPLICE TREE S4: a grown slab is stored half high, a post is a pillar; nothing goes on either and nobody stands on a post', () => {
    const { s, g, ground, body } = realmKit({ granite_slab: 2, granite_post: 2, dirt: 5 });
    const slab = placeRealmBlock(s, g, { ...ground, n: up }, 'granite_slab', 100, body);
    if (!slab.ok) throw new Error(slab.problem);
    expect(slab.kind).toBe('granite_slab@h');
    expect(slab.state.player.materials.granite_slab).toBe(1);
    expect(placeRealmBlock(slab.state, g, { ...slab.cell, n: up }, 'dirt', 200, null)).toEqual({ ok: false, problem: 'stairs' });
    const next = { ...ground, x: ground.x + 1 };
    const post = placeRealmBlock(slab.state, g, { ...next, n: up }, 'granite_post', 300, body);
    if (!post.ok) throw new Error(post.problem);
    expect(post.kind).toBe('granite_post');
    expect(placeRealmBlock(post.state, g, { ...post.cell, n: up }, 'dirt', 400, null)).toEqual({ ok: false, problem: 'stairs' });
    expect(standable(g, post.cell.x, post.cell.y + 1, post.cell.z)).toBe(false);
  });

  it('refuses: unknown, empty, outside, too high, taken, avatar, support, reach', () => {
    const { s, g, ground, body, sp } = realmKit();
    expect(placeRealmBlock(s, g, { ...ground, n: up }, 'nope', 1, body)).toEqual({ ok: false, problem: 'unknown' });
    expect(placeRealmBlock(s, g, { ...ground, n: up }, 'brick', 1, body)).toEqual({ ok: false, problem: 'empty' });
    expect(realmPlaceProblem(s.realm, g, { x: g.x0 - 1, y: ground.y + 1, z: ground.z }, null)).toBe('outside');
    expect(realmPlaceProblem(s.realm, g, { x: ground.x, y: REALM_H, z: ground.z }, null)).toBe('too_high');
    expect(realmPlaceProblem(s.realm, g, ground, null)).toBe('taken');
    expect(realmPlaceProblem(s.realm, g, sp, body)).toBe('avatar');
    expect(realmPlaceProblem(s.realm, g, { x: sp.x, y: sp.y + 1, z: sp.z }, body)).toBe('avatar');
    expect(realmPlaceProblem(s.realm, g, { x: ground.x, y: ground.y + 5, z: ground.z }, null)).toBe('support');
    expect(realmPlaceProblem(s.realm, g, { x: ground.x + 4, y: ground.y + 1, z: ground.z }, body)).toBe('reach');
    expect(realmPlaceProblem(s.realm, g, { x: ground.x + 2, y: ground.y + 1, z: ground.z }, body)).toBeNull();
  });

  it('the cell over a planted host is taken', () => {
    const { s, g, ground } = realmKit();
    const realm = { ...s.realm, plants: { [`${ground.x},${ground.y},${ground.z}`]: { seed: 'dirt_seed' as const, plantedAt: 0, readyAt: 1 } } };
    expect(realmPlaceProblem(realm, g, { x: ground.x, y: ground.y + 1, z: ground.z }, null)).toBe('taken');
  });

  it('lava can be filled', () => {
    const { s, g, ground, body } = realmKit();
    setCell(g, ground.x, ground.y + 1, ground.z, R_LAVA);
    const r = placeRealmBlock(s, g, { ...ground, n: up }, 'stone', 1, body);
    expect(r.ok).toBe(true);
    expect(getCell(g, ground.x, ground.y + 1, ground.z)).not.toBe(R_LAVA);
  });

  it('changedChunks lists the neighbour on a chunk edge', () => {
    expect(changedChunks({ x: 20, y: 9, z: 20 })).toEqual([{ cx: 1, cz: 1 }]);
    expect(changedChunks({ x: 16, y: 9, z: 31 })).toEqual([
      { cx: 1, cz: 1 },
      { cx: 0, cz: 1 },
      { cx: 1, cz: 2 },
    ]);
  });
});
