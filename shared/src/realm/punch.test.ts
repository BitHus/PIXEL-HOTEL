import { describe, expect, it } from 'vitest';
import { BLOCK_HEAL_MS, BLOCK_HIT_COOLDOWN_MS } from '../config/blocks.ts';
import { ledgerGems, ledgerMaterials } from '../testState.ts';
import { decodeRealm } from './codec.ts';
import { kindOf, R_AIR, R_LAVA, R_STONE, setCell } from './grid.ts';
import { realmHardness } from './kinds.ts';
import { placeRealmBlock } from './place.ts';
import { hitRealmBlock, terrainSpot } from './punch.ts';
import { always, realmKit } from './testKit.ts';

const CD = BLOCK_HIT_COOLDOWN_MS;
const up = [0, 1, 0] as const;

describe('realm punch (S2)', () => {
  it('returns a placed lantern intact after reload and repeated rebuilding, with no loose drops, seeds or gems', () => {
    const { s, ground, body } = realmKit({ lantern_block: 1 }, 2);
    let state = s;
    let at = 1000;
    for (const scatter of [true, false]) {
      const placed = placeRealmBlock(state, decodeRealm(state.realm), { ...ground, n: up }, 'lantern_block', at, body);
      if (!placed.ok) throw new Error(placed.problem);
      const grid = decodeRealm(placed.state.realm);
      state = placed.state;
      for (let hit = 1; hit <= 3; hit++) {
        at += CD;
        const r = hitRealmBlock(state, grid, placed.cell, at, at - CD, always(scatter ? 0.99 : 0), body, { ground: scatter });
        if (!r.ok) throw new Error(r.problem);
        expect(r.kind).toBe(hit === 3 ? 'broken' : 'cracked');
        expect(r.state.player.materials.lantern_block ?? 0).toBe(hit === 3 ? 1 : 0);
        state = r.state;
      }
      expect(state.realm.drops).toEqual([]);
      expect(state.player.materials).toEqual(s.player.materials);
      expect(state.player.wallet).toEqual(s.player.wallet);
      expect(state.ledger.at(-1)).toMatchObject({ reason: 'block_break', materials: { lantern_block: 1 } });
      at += CD;
    }
  });

  it('terrain grass breaks in one hit with Quick break (2 by hand since the WG10 follow-up) as dirt: 0 gems, dirt and its seed by BLOCK_DROPS (rng 0 = both), ledger block_break', () => {
    const { s, g, ground, body } = realmKit();
    const r = hitRealmBlock(s, g, ground, 1000, 0, always(0), body, { ground: false, quick: true });
    if (!r.ok || r.kind !== 'broken') throw new Error('not broken');
    expect(r.block).toBe('dirt');
    expect(r.drops).toEqual({ materials: { dirt: 1, dirt_seed: 1, madder_seed: 1 }, gems: 0 }); // SPLICE TREE S3: wild grass rolls a dye plant (rng 0 = madder)
    expect(r.state.player.materials.dirt).toBe(21);
    expect(r.state.player.materials.madder_seed).toBe(1);
    expect(r.state.player.materials.dirt_seed).toBe(6);
    expect(r.state.player.wallet.gems).toBe(s.player.wallet.gems);
    expect(ledgerGems(r.state)).toBe(r.state.player.wallet.gems);
    expect(ledgerMaterials(r.state).dirt).toBe(21);
    const e = r.state.ledger.at(-1)!;
    expect(e.reason).toBe('block_break');
    expect(e.note).toBe(`grass@realm@${ground.x},${ground.y},${ground.z}`);
    expect(kindOf(g, ground.x, ground.y, ground.z)).toBe('air');
    expect(kindOf(decodeRealm(r.state.realm), ground.x, ground.y, ground.z)).toBe('air');
  });

  it('rng 0.99 drops nothing (each part its own roll)', () => {
    const { s, g, ground, body } = realmKit();
    const r = hitRealmBlock(s, g, ground, 1000, 0, always(0.99), body, { ground: false, quick: true });
    if (!r.ok || r.kind !== 'broken') throw new Error('not broken');
    expect(r.drops.materials).toEqual({});
  });

  it('with ground (default) the items pop out as realm drops on the broken cell level; the bag waits for the pickup', () => {
    const { s, g, ground, body } = realmKit();
    const r = hitRealmBlock(s, g, ground, 1000, 0, always(0), body, { quick: true });
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.player.materials.dirt).toBe(20);
    expect(r.state.realm.drops.map((d) => [d.item, d.qty, d.lvl])).toEqual([
      ['dirt', 1, ground.y],
      ['dirt_seed', 1, ground.y],
      ['madder_seed', 1, ground.y], // S3: the grass dye plant roll
    ]);
  });

  it('placed flips the origin: breaking terrain dirt and putting it back stores "dirt"', () => {
    const { s, g, ground, body } = realmKit();
    const a = hitRealmBlock(s, g, ground, 1000, 0, always(0.99), body, { ground: false, quick: true });
    if (!a.ok) throw new Error(a.problem);
    const dirt = { x: ground.x, y: ground.y - 1, z: ground.z };
    expect(kindOf(g, dirt.x, dirt.y, dirt.z)).toBe('t:dirt');
    const b = hitRealmBlock(a.state, g, dirt, 1000 + CD, 1000, always(0.99), body, { ground: false, quick: true });
    if (!b.ok) throw new Error(b.problem);
    const put = placeRealmBlock(b.state, g, { x: dirt.x, y: dirt.y - 1, z: dirt.z, n: up }, 'dirt', 2000, body);
    if (!put.ok) throw new Error(put.problem);
    expect(kindOf(g, dirt.x, dirt.y, dirt.z)).toBe('dirt');
    expect(kindOf(decodeRealm(put.state.realm), dirt.x, dirt.y, dirt.z)).toBe('dirt');
  });

  it('stone takes its hardness in hits (cracks saved; no reach check: it lies deep), refuses a hit inside the cooldown, heals after BLOCK_HEAL_MS', () => {
    const { s, g, ground } = realmKit();
    const stone = { x: ground.x, y: ground.y - 3, z: ground.z };
    expect(kindOf(g, stone.x, stone.y, stone.z)).toBe('t:stone');
    const hard = realmHardness('t:stone')!;
    expect(hard).toBe(4);
    let st = s;
    let at = 1000;
    for (let i = 1; i < hard; i++) {
      const r = hitRealmBlock(st, g, stone, at, at - CD, always(0.5), null);
      if (!r.ok || r.kind !== 'cracked') throw new Error('not cracked');
      expect(r.hits).toBe(i);
      st = r.state;
      at += CD;
    }
    expect(st.realm.cracks[`${stone.x},${stone.y},${stone.z}`]?.hits).toBe(hard - 1);
    expect(hitRealmBlock(st, g, stone, at, at - 10, always(0.5), null)).toEqual({ ok: false, problem: 'cooldown' });
    // Healed: the next hit starts again.
    const healed = hitRealmBlock(st, g, stone, at + BLOCK_HEAL_MS + 1, 0, always(0.5), null);
    if (!healed.ok || healed.kind !== 'cracked') throw new Error('not cracked');
    expect(healed.hits).toBe(1);
    const last = hitRealmBlock(st, g, stone, at, at - CD, always(0.5), null);
    expect(last.ok && last.kind).toBe('broken');
    if (last.ok) expect(last.state.realm.cracks[`${stone.x},${stone.y},${stone.z}`]).toBeUndefined();
  });

  it('QUICK BREAK: ceil(hardness / 2) hits', () => {
    expect(realmHardness('t:stone', true)).toBe(2);
    expect(realmHardness('grass', true)).toBe(1);
    const { s, g, ground } = realmKit();
    const stone = { x: ground.x, y: ground.y - 3, z: ground.z };
    const a = hitRealmBlock(s, g, stone, 1000, 0, always(0.5), null, { quick: true });
    if (!a.ok) throw new Error(a.problem);
    const b = hitRealmBlock(a.state, g, stone, 1000 + CD, 1000, always(0.5), null, { quick: true });
    expect(b.ok && b.kind).toBe('broken');
  });

  it('refuses: bedrock and the bottom layer, air, lava, a planted host, out of reach', () => {
    const { s, g, ground, body } = realmKit();
    expect(hitRealmBlock(s, g, { ...ground, y: 0 }, 1000, 0, always(0), null)).toEqual({ ok: false, problem: 'no_block' });
    expect(hitRealmBlock(s, g, { ...ground, y: ground.y + 1 }, 1000, 0, always(0), null)).toEqual({ ok: false, problem: 'no_block' });
    setCell(g, ground.x, ground.y - 1, ground.z, R_LAVA);
    expect(hitRealmBlock(s, g, { ...ground, y: ground.y - 1 }, 1000, 0, always(0), null)).toEqual({ ok: false, problem: 'no_block' });
    const planted = { ...s, realm: { ...s.realm, plants: { [`${ground.x},${ground.y},${ground.z}`]: { seed: 'dirt_seed' as const, plantedAt: 0, readyAt: 1 } } } };
    expect(hitRealmBlock(planted, g, ground, 1000, 0, always(0), null)).toEqual({ ok: false, problem: 'planted' });
    expect(hitRealmBlock(s, g, { x: ground.x + 4, y: ground.y, z: ground.z }, 1000, 0, always(0), body)).toEqual({ ok: false, problem: 'reach' });
  });

  it('SH4: stained glass goes in the realm like any bag block and breaking it pays no gems (rng 0: the block comes back)', () => {
    const { s, g, ground, body } = realmKit({ red_glass: 2 });
    const p = placeRealmBlock(s, g, { ...ground, n: up }, 'red_glass', 100, body);
    if (!p.ok) throw new Error(p.problem);
    expect(p.kind).toBe('red_glass');
    let state = p.state;
    let last = 0;
    let r = hitRealmBlock(state, g, p.cell, 1000, last, always(0), body, { ground: false });
    for (let t = 1000; r.ok && r.kind === 'cracked'; ) {
      state = r.state;
      last = t;
      t += CD;
      r = hitRealmBlock(state, g, p.cell, t, last, always(0), body, { ground: false });
    }
    if (!r.ok || r.kind !== 'broken') throw new Error('not broken');
    expect(r.drops).toEqual({ materials: { red_glass: 1 }, gems: 0 });
    expect(r.state.player.wallet.gems).toBe(s.player.wallet.gems);
    expect(r.state.player.materials.red_glass).toBe(2);
  });
});

describe('SPLICE TREE S5: the spot of a broken wild rock (terrainSpot)', () => {
  it('reads open sky above, lava on a side or below, and the height', () => {
    const { g, sp } = realmKit();
    const c = { x: sp.x, y: 3, z: sp.z };
    for (const [dx, dy, dz] of [[0, 0, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]] as const) setCell(g, c.x + dx, c.y + dy, c.z + dz, R_STONE);
    expect(terrainSpot(g, c)).toEqual({ sky: false, lava: false, y: 3 });
    setCell(g, c.x, c.y + 1, c.z, R_AIR);
    expect(terrainSpot(g, c).sky).toBe(true);
    setCell(g, c.x, c.y - 1, c.z, R_LAVA);
    expect(terrainSpot(g, c).lava).toBe(true);
    setCell(g, c.x, c.y - 1, c.z, R_STONE);
    setCell(g, c.x + 1, c.y, c.z, R_LAVA);
    expect(terrainSpot(g, c)).toEqual({ sky: true, lava: true, y: 3 });
  });
});
