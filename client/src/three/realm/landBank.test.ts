// LAND BANK 25 DEC: every wild block wears a painted face, and ground, slope and waterline join without a gap.
import { describe, expect, it } from 'vitest';
import { decodeRealm, kindIndex, newGrid, newRealmTerrain, R_WATER, REALM_BASE_PALETTE_4, REALM_MAX, REALM_POND_WATER_TOP, setCell, type RealmGrid } from '@pixel-hotel/shared';
import { atlasTable } from './realmChunks.ts';
import { groundOf, meshLookOf } from './realmLooks.ts';
import { BANK_WATER, buildPacked, GROUND_EARTH, LAY_GRASS, MARK_BANK, MARK_EARTH, MARK_HEM, meshSlab, PAINTED } from './realmMeshCore.ts';
import { chunkSlab } from './realmMesher.ts';
import { BANK_AROUND, BANK_LINES, bankAt } from './landBank.ts';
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

describe('land bank', () => {
  it('no wild kind is a bare cube: its sides are a painted block or painted earth', () => {
    const g = newGrid(4, 1, 96);
    const t = tableOf(g);
    for (const kind of REALM_BASE_PALETTE_4) {
      if (['air', 'bedrock', 'lava'].includes(kind)) continue;
      const i = kindIndex(g, kind);
      expect(t.atlasRow![i]! > 0 || t.ground![i]! >= GROUND_EARTH, kind).toBe(true);
    }
    expect(t.atlasRow![kindIndex(g, 't:stone')]).toBe(PAINTED.indexOf('stone') + 1);
    expect(BANK_WATER).toBe(REALM_POND_WATER_TOP);
  });

  it('two water cells side by side agree on the edge they share, whatever ground lies round them', () => {
    for (let seed = 0; seed < 400; seed++) {
      // 4 x 3 columns, the middle two (1,1) and (2,1) are water
      const dry = (x: number, z: number): boolean => (z === 1 && (x === 1 || x === 2) ? false : ((seed * 2654435761 + (z * 4 + x) * 40503 * (seed + 1)) >>> 7) % 2 === 0);
      const a = BANK_AROUND.map(([dx, dz]) => dry(1 + dx, 1 + dz));
      const b = BANK_AROUND.map(([dx, dz]) => dry(2 + dx, 1 + dz));
      for (const v of BANK_LINES)
        for (const water of [REALM_POND_WATER_TOP, 1]) expect(bankAt(a, 1, 1, 1, v, water).h).toBeCloseTo(bankAt(b, 2, 1, 0, v, water).h, 6);
    }
  });

  it('the slope starts level with the land, and even a one-block pond keeps open water in its middle', () => {
    const all = BANK_AROUND.map(() => true);
    for (let x = 0; x < 40; x++)
      for (let z = 0; z < 40; z++) {
        for (const v of BANK_LINES) expect(bankAt(all, x, z, 0, v, 0.8).h).toBe(1);
        const mid = bankAt(all, x, z, 0.5, 0.5, 0.8);
        expect(mid.out).toBeGreaterThan(0.2); // more than the foam's width: blue water shows
        expect(mid.h).toBeLessThan(0.8);
      }
  });

  it('the hidden cube side is left out, the slope takes its place, and a placed block keeps its straight wall', () => {
    const g = pond('grass', [[6, 6]]);
    const sideFaces = (): number => {
      const m = meshSlab(chunkSlab(g, 0, 0), tableOf(g)).solid;
      let n = 0;
      for (let i = 0; i < m.pos.length / 3; i++) if (m.nrm[i * 3 + 1] === 0) n++;
      return n / 4;
    };
    // the grass block (32 wide) shows only its outer rim on x = 0 and z = 0
    const rim = sideFaces();
    setCell(g, 6, 4, 5, kindIndex(g, 'planks'));
    expect(sideFaces()).toBe(rim + 1);
    const line = meshWater(g, 0, 0);
    expect(Math.min(...line.line)).toBeLessThan(0);
    expect(line.edges.slice(0, 4)).toEqual([0, 0, 0, 1]); // foam along the planks' straight wall; the grass has its own line
  });

  it('boots leaning over the edge follow the slope to just under the surface; over a placed wall they stay level', () => {
    const at = (g: RealmGrid, x: number): number => roofStandY(g, { x, y: 5, z: 7.5 });
    const wide = pond('grass', [6, 7, 8].flatMap((x) => [6, 7, 8].map((z) => [x, z] as const)));
    expect(at(wide, 5.9)).toBe(5);
    expect(at(wide, 6)).toBeCloseTo(5, 6);
    expect(at(wide, 6.15)).toBeLessThan(5);
    expect(at(wide, 6.3)).toBeLessThan(4.85);
    expect(at(wide, 6.3)).toBeGreaterThanOrEqual(4.7);
    expect(at(pond('planks', [[6, 7]]), 6.3)).toBe(5);
  });

  it('water beside placed blocks only is drawn as before (one flat square)', () => {
    const m = meshWater(pond('planks', [[6, 6]]), 0, 0);
    expect(m.idx.length).toBe(6);
    expect(m.line).toEqual([9, 9, 9, 9]);
  });

  it('budget: the whole island with its banks stays under 50k terrain and 22k water triangles (25 Dec: 47k and 20k; live 38k to 70k in view, cap 110k)', () => {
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

  it('a bank tells how far it is to the waterline, from the land edge on', () => {
    const bank = marksAt(pond('grass', [[6, 6], [7, 6]]), () => true).filter((m) => m[3]! >= MARK_BANK && m[3] !== 255);
    expect(bank.length).toBeGreaterThan(8);
    expect(Math.min(...bank.map((m) => m[3]!))).toBe(MARK_BANK);
    expect(Math.max(...bank.map((m) => m[3]!))).toBeGreaterThan(MARK_BANK + 100);
  });
});
