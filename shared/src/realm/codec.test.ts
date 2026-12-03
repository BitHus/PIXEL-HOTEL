import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { REALM_CHUNK, REALM_H, REALM_MAX, REALM_START_SIZE } from '../config/realm.ts';
import { chunkKey, chunkOf, decodeChunk, decodeRealm, encodeChunk, layWater, newRealmTerrain, paletteIndex, REALM_CHUNKS_PER_SIDE, storeChunk } from './codec.ts';
import { getCell, isSolid, kindIndex, kindOf, R_AIR, R_DIRT, R_STONE, R_WATER, setCell } from './grid.ts';
import { makeBaseChunk, rngOf } from './terrain.ts';

describe('realm codec', () => {
  it('a fresh realm has no chunk entries and every chunk encodes as untouched', () => {
    const realm = newRealmTerrain(11);
    expect(realm.chunks).toEqual({});
    const g = decodeRealm(realm);
    for (let cz = 0; cz < REALM_CHUNKS_PER_SIDE; cz++) for (let cx = 0; cx < REALM_CHUNKS_PER_SIDE; cx++) expect(encodeChunk(g, cx, cz)).toBeNull();
  });
  it('an untouched chunk has no entry; putting a block back removes the entry again', () => {
    const realm = newRealmTerrain(12);
    const g = decodeRealm(realm);
    const x = g.x0 + 2;
    const z = g.z0 + 3;
    const { cx, cz } = chunkOf(x, z);
    const was = getCell(g, x, 8, z);
    setCell(g, x, 8, z, R_AIR);
    storeChunk(realm, g, cx, cz);
    expect(Object.keys(realm.chunks)).toEqual([chunkKey(cx, cz)]);
    setCell(g, x, 8, z, was);
    storeChunk(realm, g, cx, cz);
    expect(realm.chunks).toEqual({});
  });
  it('round-trips any edit (property): decode(encode) gives the same cells', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.array(fc.tuple(fc.integer({ min: 0, max: REALM_START_SIZE - 1 }), fc.integer({ min: 0, max: REALM_H - 1 }), fc.integer({ min: 0, max: REALM_START_SIZE - 1 }), fc.integer({ min: 0, max: 5 })), { maxLength: 60 }),
        (seed, edits) => {
          const realm = newRealmTerrain(seed);
          const g = decodeRealm(realm);
          const touched = new Set<string>();
          for (const [x, y, z, k] of edits) {
            setCell(g, g.x0 + x, y, g.z0 + z, k);
            const c = chunkOf(g.x0 + x, g.z0 + z);
            touched.add(`${c.cx},${c.cz}`);
          }
          for (const t of touched) {
            const [cx, cz] = t.split(',').map(Number);
            storeChunk(realm, g, cx!, cz!);
          }
          const back = decodeRealm(JSON.parse(JSON.stringify(realm)));
          expect(back.cells).toEqual(g.cells);
        },
      ),
      { numRuns: 25 },
    );
  });
  it('placed kinds append to the palette and survive a round trip, also past the 52 one-letter indexes', () => {
    const realm = newRealmTerrain(13);
    const g = decodeRealm(realm);
    for (let i = 0; i < 70; i++) kindIndex(g, `block_${i}`);
    expect(paletteIndex(realm, 'block_0')).toBe(6);
    expect(realm.palette.length).toBe(76);
    const far = kindIndex(g, 'block_65');
    expect(far).toBeGreaterThan(52);
    setCell(g, g.x0, 9, g.z0, far);
    setCell(g, g.x0 + 1, 9, g.z0, kindIndex(g, 'block_1'));
    expect(isSolid(g, g.x0, 9, g.z0)).toBe(true);
    const { cx, cz } = chunkOf(g.x0, g.z0);
    storeChunk(realm, g, cx, cz);
    const back = decodeRealm(JSON.parse(JSON.stringify(realm)));
    expect(kindOf(back, g.x0, 9, g.z0)).toBe('block_65');
    expect(kindOf(back, g.x0 + 1, 9, g.z0)).toBe('block_1');
    expect(isSolid(back, g.x0, 9, g.z0)).toBe(true);
  });
  it('throws on a damaged chunk string', () => {
    const base = makeBaseChunk(1, 1, 0, 0);
    expect(() => decodeChunk('.5', base)).toThrow();
    expect(() => decodeChunk(`.${base.length + 1}`, base)).toThrow();
    expect(() => decodeChunk('!', base)).toThrow();
    expect(() => decodeChunk(`Z${base.length}`, base, 6)).toThrow();
    expect(decodeChunk(`.${base.length}`, base)).toEqual(base);
  });
  it('layWater lays placed water back only into air, only in the named chunks (WG4 client sync)', () => {
    const realm = newRealmTerrain(7, REALM_START_SIZE, 1);
    const g = decodeRealm(realm);
    const x = g.x0 + 2;
    const z = g.z0 + 2;
    let y = REALM_H - 1;
    while (y > 0 && getCell(g, x, y, z) === R_AIR) y--;
    const air = `${x},${y + 1},${z}`;
    const solid = `${x},${y},${z}`;
    const far = `${x + REALM_CHUNK},${y + 1},${z}`;
    const n = layWater(g, [air, solid, far, 'junk', `${x},0,${z}`], [chunkOf(x, z)]);
    expect(n).toBe(1);
    expect(getCell(g, x, y + 1, z)).toBe(R_WATER);
    expect(getCell(g, x, y, z)).not.toBe(R_WATER);
    expect(getCell(g, x + REALM_CHUNK, y + 1, z)).not.toBe(R_WATER);
    // No chunk filter = every key (decodeRealm's own lay-back).
    expect(layWater(g, [far])).toBe(getCell(g, x + REALM_CHUNK, y + 1, z) === R_WATER ? 1 : 0);
  });
  it('a fully churned 64 x 64 realm encodes under 300 KB', () => {
    const realm = newRealmTerrain(14, REALM_MAX);
    const g = decodeRealm(realm);
    const kinds = Array.from({ length: 12 }, (_, i) => kindIndex(g, `block_${i}`));
    const rnd = rngOf(5);
    // Every cell from y 1 up to the build top is dug out or built over with a random kind (far beyond any real play).
    for (let y = 1; y < REALM_H; y++)
      for (let z = 0; z < REALM_MAX; z++)
        for (let x = 0; x < REALM_MAX; x++) {
          const r = rnd();
          setCell(g, x, y, z, r < 0.4 ? R_AIR : r < 0.5 ? R_DIRT : r < 0.6 ? R_STONE : kinds[Math.floor(rnd() * kinds.length)]!);
        }
    for (let cz = 0; cz < REALM_CHUNKS_PER_SIDE; cz++) for (let cx = 0; cx < REALM_CHUNKS_PER_SIDE; cx++) storeChunk(realm, g, cx, cz);
    const bytes = JSON.stringify(realm).length;
    expect(Object.keys(realm.chunks)).toHaveLength((REALM_MAX / REALM_CHUNK) ** 2);
    expect(bytes).toBeLessThan(300 * 1024);
    expect(decodeRealm(JSON.parse(JSON.stringify(realm))).cells).toEqual(g.cells);
  });
});
