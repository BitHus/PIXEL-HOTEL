// LAND GROUND (25/26 Dec): every wild block wears a painted face; where you build, ground and water are plain blocks with straight sides.
import { describe, expect, it } from 'vitest';
import { decodeRealm, kindIndex, newGrid, newRealmTerrain, R_WATER, REALM_BASE_PALETTE_4, REALM_MAX, setCell, type RealmGrid } from '@pixel-hotel/shared';
import { atlasTable } from './realmChunks.ts';
import { groundOf, meshLookOf } from './realmLooks.ts';
import { buildPacked, GROUND_EARTH, LAY_GRASS, MARK_EARTH, MARK_HEM, meshSlab, PAINTED } from './realmMeshCore.ts';
import { chunkSlab } from './realmMesher.ts';
import { roofStandY } from './realmWalker.ts';
import { meshWater } from './water3d.ts';

const tableOf = (g: RealmGrid) => atlasTable(g, meshLookOf(() => g.palette));

/** Ground up to y 4, with the given columns of it dug out one deep and filled with water. */
function pond(kind: string, wet: readonly (readonly [number, number])[]): RealmGrid {
  const g = newGrid(1, 1, REALM_MAX);
  const k = kindIndex(g, kind);
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) for (let y = 0; y < 5; y++) setCell(g, x, y, z, k);
  for (const [x, z] of wet) setCell(g, x, 4, z, R_WATER);
  return g;
}

describe('land ground', () => {
  it('no wild kind is a bare cube: its sides are a painted block or painted earth', () => {
    const g = newGrid(4, 1, 96);
    const t = tableOf(g);
    for (const kind of REALM_BASE_PALETTE_4) {
      if (['air', 'bedrock', 'lava'].includes(kind)) continue;
      const i = kindIndex(g, kind);
      expect(t.atlasRow![i]! > 0 || t.ground![i]! >= GROUND_EARTH, kind).toBe(true);
    }
    expect(t.atlasRow![kindIndex(g, 't:stone')]).toBe(PAINTED.indexOf('stone') + 1);
  });

  it('owner 26 Dec, where you build it stays blocks: no slanted face anywhere on natural ground, and every side of a pond is a full straight wall', () => {
    const g = pond('grass', [[6, 6], [7, 6], [7, 7]]);
    const m = meshSlab(chunkSlab(g, 0, 0), tableOf(g)).solid;
    const walls = new Set<string>();
    for (let v = 0; v * 3 < m.pos.length; v++) {
      const [x, y, z] = m.pos.slice(v * 3, v * 3 + 3), n = m.nrm.slice(v * 3, v * 3 + 3);
      expect([x!, z!].every(Number.isInteger)).toBe(true);
      expect(n.map(Math.abs).sort()).toEqual([0, 0, 1]);
      if (n[1] === 0 && x! >= 6 && x! <= 8 && z! >= 6 && z! <= 8) walls.add(`${n[0]},${n[2]},${y}`);
    }
    expect(walls.size).toBe(8); // four directions, each from the bed (4) to the land (5)
  });

  it('the water lies as flat squares with foam along every wall, also in a ditch one block wide', () => {
    const m = meshWater(pond('grass', [[6, 6], [7, 6]]), 0, 0);
    expect(m.idx.length).toBe(12);
    expect(m.edges.slice(0, 4)).toEqual([0, 1, 1, 1]);
  });

  it('boots leaning over the edge stay level: there is no slope to follow', () => {
    expect(roofStandY(pond('grass', [[6, 7]]), { x: 6.3, y: 5, z: 7.5 })).toBe(5);
  });

  it('water beside placed blocks only is drawn as before (one flat square)', () => {
    const m = meshWater(pond('planks', [[6, 6]]), 0, 0);
    expect(m.idx.length).toBe(6);
  });

  it('budget: the whole island stays under 50k terrain and 22k water triangles (live cap 110k)', () => {
    for (const seed of [1, 7, 42]) {
      const g = decodeRealm(newRealmTerrain(seed, undefined, 2));
      const t = tableOf(g);
      let tris = 0;
      let water = 0;
      for (let cz = 0; cz * 16 < g.d; cz++)
        for (let cx = 0; cx * 16 < g.w; cx++) {
          const m = meshSlab(chunkSlab(g, cx, cz), t);
          tris += (m.solid.idx.length + m.lava.idx.length + m.glass.idx.length) / 3;
          water += meshWater(g, cx, cz).idx.length / 3;
        }
      expect(tris).toBeLessThan(50_000);
      expect(water).toBeLessThan(22_000);
    }
  });
});

describe('ground marks (LAND GROUND 26 DEC)', () => {
  /** The four mark bytes of every vertex of the first chunk whose spot passes. */
  const marksAt = (g: RealmGrid, at: (x: number, y: number, z: number, up: number) => boolean): number[][] => {
    const m = meshSlab(chunkSlab(g, 0, 0), tableOf(g)).solid;
    const by = new Map<number, number[]>();
    for (let i = 0; i < m.mark!.length; i += 5) by.set(m.mark![i]!, m.mark!.slice(i + 1, i + 5));
    const out: number[][] = [];
    for (let v = 0; v * 3 < m.pos.length; v++) if (at(m.pos[v * 3]!, m.pos[v * 3 + 1]!, m.pos[v * 3 + 2]!, m.nrm[v * 3 + 1]!)) out.push(by.get(v) ?? [0, 0, 0, 0]);
    return out;
  };

  it('a grass neighbour lies over a lone earth cell from all eight sides, and nothing lies over grass', () => {
    const g = pond('grass', []);
    setCell(g, 6, 4, 6, kindIndex(g, 't:dirt'));
    const own = marksAt(g, (x, y, z, up) => up === 1 && y === 5 && x >= 6 && x <= 7 && z >= 6 && z <= 7).filter((m) => m[3] === 1);
    expect(own).toHaveLength(4);
    for (const m of own) expect([m[0], m[1]]).toEqual([255, LAY_GRASS]);
    for (const m of marksAt(g, (x, y, _z, up) => up === 1 && y === 5 && x >= 10 && x <= 12)) expect(m[0]).toBe(0);
  });

  it('a dug hole: turf hems on its grass walls, painted earth below, and the marks survive the packing', () => {
    const g = pond('grass', []);
    for (const y of [3, 4]) setCell(g, 6, y, 6, 0);
    const wall = (at: number): Set<number | undefined> => new Set(marksAt(g, (x, y, z, up) => up === 0 && y === at && x >= 6 && x <= 7 && z >= 6 && z <= 7).map((m) => m[0]));
    expect(wall(5)).toEqual(new Set([MARK_HEM]));
    expect(wall(3)).toEqual(new Set([MARK_EARTH]));
    const e = pond('t:dirt', []);
    setCell(e, 6, 4, 6, 0);
    expect(new Set(marksAt(e, (x, _y, z, up) => up === 0 && x >= 6 && x <= 7 && z >= 6 && z <= 7).map((m) => m[0]))).toEqual(new Set([MARK_EARTH]));
    const t = tableOf(g);
    const raw = meshSlab(chunkSlab(g, 0, 0), t).solid;
    const packed = buildPacked(chunkSlab(g, 0, 0), t).solid!;
    for (let i = 0; i < raw.mark!.length; i += 5) expect([...packed.mark!.slice(raw.mark![i]! * 4, raw.mark![i]! * 4 + 4)]).toEqual(raw.mark!.slice(i + 1, i + 5));
  });
});
