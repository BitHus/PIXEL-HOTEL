// ST3-4: ground decals are seeded (same land = same decals), at the asked rates, never on paths, plants, plots or covered tops.
import { describe, expect, it } from 'vitest';
import { decodeRealm, getCell, newRealmTerrain, R_WATER, REALM_BASE_PALETTE, REALM_CHUNK, REALM_GEN2_KINDS, setCell, tavernPlot, topSolid } from '@pixel-hotel/shared';
import { decalGround, decalHash, decalsForCell, decalsForChunk, type Decal, type DecalGround } from './groundDecals.ts';
import { decalMeshData } from './groundDecals3d.ts';

const land = (seed: number, gen = 1) => decodeRealm(newRealmTerrain(seed, undefined, gen));

describe('decal placement', () => {
  it('hash is stable and in 0..1', () => {
    expect(decalHash(7, 3, 4, 1)).toBe(decalHash(7, 3, 4, 1));
    expect(decalHash(7, 3, 4, 1)).not.toBe(decalHash(7, 3, 4, 2));
    for (let i = 0; i < 200; i++) {
      const h = decalHash(i, i * 3, -i, i % 9);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });

  it('grounds: only grass, dirt, sand and stone families', () => {
    expect(decalGround('grass')).toBe('grass');
    expect(decalGround('t:dirt')).toBe('dirt');
    expect(decalGround('t:sand')).toBe('sand');
    expect(decalGround('t:cobble')).toBe('stone');
    expect(decalGround('t:moss')).toBe('grass');
    expect(decalGround('t:heath')).toBe('grass');
    for (const k of ['grass', 't:dirt', 't:stone', 't:sand', 't:cobble', 't:moss', 't:heath']) expect([...REALM_BASE_PALETTE, ...REALM_GEN2_KINDS], k).toContain(k); // the names the land really uses
    for (const k of ['sand', 'cobble', 'moss', 'heath']) expect(decalGround(k), `placed ${k}`).toBeNull();
    for (const k of ['path', 'tilled', 'lava', 'bedrock', 'air', 'planks', 'stone@2', '']) expect(decalGround(k)).toBeNull();
  });

  it('rates are about 1 in 6 on grass, 1 in 10 dirt, 1 in 12 stone', () => {
    const rate = (g: DecalGround): number => {
      let n = 0;
      const N = 12000;
      for (let i = 0; i < N; i++) n += decalsForCell(5, i % 120, Math.floor(i / 120), 3, g).length;
      return n / N;
    };
    expect(rate('grass')).toBeGreaterThan(1 / 6 - 0.02);
    expect(rate('grass')).toBeLessThan(1 / 6 + 0.02);
    expect(rate('dirt')).toBeGreaterThan(0.08);
    expect(rate('dirt')).toBeLessThan(0.12);
    expect(rate('stone')).toBeGreaterThan(0.06);
    expect(rate('stone')).toBeLessThan(0.1);
  });

  it('a decal sits inside its own cell, on the top face, with sane size and tone', () => {
    for (let x = 0; x < 60; x++)
      for (const d of decalsForCell(9, x, 2, 6, 'grass')) {
        expect(d.x).toBeGreaterThanOrEqual(x + 0.2);
        expect(d.x).toBeLessThanOrEqual(x + 0.8);
        expect(d.z).toBeGreaterThanOrEqual(2.2);
        expect(d.y).toBe(6);
        expect(d.scale).toBeGreaterThanOrEqual(0.8);
        expect(d.tone).toBeLessThanOrEqual(1.1);
        expect(d.variant).toBeLessThan(3);
      }
  });

  it('stone only gets pebbles; flowers only on grass', () => {
    for (let x = 0; x < 300; x++) {
      for (const d of decalsForCell(2, x, 1, 1, 'stone')) expect(d.kind).toBe('pebble');
      for (const d of decalsForCell(2, x, 1, 1, 'dirt')) expect(d.kind).not.toBe('flower');
    }
  });
});

describe('decals on a land', () => {
  const g = land(31);
  const all = (hosts: ReadonlySet<string> = new Set()): Decal[] => {
    const out: Decal[] = [];
    for (let cz = 0; cz * REALM_CHUNK < g.d; cz++) for (let cx = 0; cx * REALM_CHUNK < g.w; cx++) out.push(...decalsForChunk(g, cx, cz, hosts));
    return out;
  };

  it('is deterministic (twice the same list) and not empty', () => {
    const a = all();
    expect(a.length).toBeGreaterThan(20);
    expect(all()).toEqual(a);
  });

  it('never leaves the playable window and always rests on a top face', () => {
    for (const d of all()) {
      const x = Math.floor(d.x);
      const z = Math.floor(d.z);
      expect(x).toBeGreaterThanOrEqual(g.x0);
      expect(x).toBeLessThan(g.x0 + g.size);
      expect(topSolid(g, x, z) + 1).toBe(d.y);
      expect(decalGround(g.palette[getCell(g, x, d.y - 1, z)]!)).not.toBeNull();
    }
  });

  it('keeps off the plots and the doorstep', () => {
    const p = tavernPlot({ gen: g.gen, seed: g.seed, size: g.size });
    for (const d of all()) {
      const x = Math.floor(d.x);
      const z = Math.floor(d.z);
      for (const r of [p.tavern, p.shaft, p.pond]) expect(x >= r.x0 && x < r.x0 + r.w && z >= r.z0 && z < r.z0 + r.d).toBe(false);
      expect(Math.abs(x - p.door.x) <= 2 && Math.abs(z - p.door.z) <= 2).toBe(false);
    }
  });

  it('skips a planted cell and a covered cell, others stay put', () => {
    const base = all();
    const d = base[0]!;
    const x = Math.floor(d.x);
    const z = Math.floor(d.z);
    const planted = all(new Set([`${x},${d.y - 1},${z}`]));
    expect(planted.some((o) => Math.floor(o.x) === x && Math.floor(o.z) === z)).toBe(false);
    expect(planted.length).toBe(base.length - 1);
    setCell(g, x, d.y, z, 2);
    expect(all().some((o) => Math.floor(o.x) === x && Math.floor(o.z) === z && o.y === d.y)).toBe(false);
  });

  it('works on the gen 2 island too', () => {
    const g2 = land(77, 2);
    let n = 0;
    for (let cz = 0; cz * REALM_CHUNK < g2.d; cz++) for (let cx = 0; cx * REALM_CHUNK < g2.w; cx++) n += decalsForChunk(g2, cx, cz, new Set()).length;
    expect(n).toBeGreaterThan(20);
  });
});

describe('decal mesh data', () => {
  it('builds valid indexed quads just above the top face with matching colours', () => {
    const decals: Decal[] = [];
    for (let x = 0; x < 80; x++) decals.push(...decalsForCell(4, x, 0, 2, 'grass'));
    const m = decalMeshData(decals);
    expect(m.pos.length % 12).toBe(0);
    expect(m.col.length).toBe(m.pos.length);
    expect(m.idx.length).toBe((m.pos.length / 12) * 6);
    expect(Math.max(...m.idx)).toBeLessThan(m.pos.length / 3);
    for (let i = 1; i < m.pos.length; i += 3) {
      expect(m.pos[i]).toBeGreaterThan(2);
      expect(m.pos[i]).toBeLessThan(2.4);
    }
  });
});

it('owner 26 Dec: no pebble lies beside water', () => {
  let pebbles = 0;
  for (const seed of [7, 11, 23]) {
    const g = land(seed, 2);
    for (let cx = 0; cx * REALM_CHUNK < g.w; cx++) for (let cz = 0; cz * REALM_CHUNK < g.d; cz++) for (const d of decalsForChunk(g, cx, cz, new Set())) {
      if (d.kind !== 'pebble') continue;
      pebbles++;
      const [x, y, z] = [Math.floor(d.x), Math.floor(d.y) - 1, Math.floor(d.z)];
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(getCell(g, x + a, y, z + b)).not.toBe(R_WATER);
    }
  }
  expect(pebbles).toBeGreaterThan(20);
});
