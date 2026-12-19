import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DOWSE_ITEM, DOWSE_LAND_CELLS, DOWSE_MINE_BLOCKS } from './config/dowsing.ts';
import { DUNGEON_BLOCK } from './config/dungeon.ts';
import { RECIPES } from './crafting.ts';
import { DOWSE_DARK, dowseGlow, dowseLine, hasDowsingLantern, landDowse, mineDowse } from './dowsing.ts';
import type { DungeonRun } from './dungeon/run.ts';
import { getMaterialType } from './materials.ts';
import { packPool } from './packs.ts';
import { decodeRealm, newRealmTerrain } from './realm/codec.ts';
import { kindIndex, kindOf, newGrid, R_LAVA, R_STONE, setCell } from './realm/grid.ts';
import { agentFinds, terrainSpot } from './realm/punch.ts';
import { REALM_MAX } from './config/realm.ts';

/** A cave floor run with the given rare cells (cols 10), the player at block (pc, pr). */
function caveRun(kinds: Record<number, string>, rare: number[], pc: number, pr: number): Pick<DungeonRun, 'dig' | 'player' | 'map'> {
  const all: string[] = Array.from({ length: 100 }, (_, i) => kinds[i] ?? '');
  return {
    map: { cols: 10 } as DungeonRun['map'],
    player: { x: (pc + 0.5) * DUNGEON_BLOCK, y: (pr + 0.5) * DUNGEON_BLOCK } as DungeonRun['player'],
    dig: { depth: 3, kinds: all, hits: {}, hazards: [], rare, rev: 0, cave: true } as unknown as DungeonRun['dig'],
  };
}

describe('RB6 dowsing lantern: the item', () => {
  it('one carpentry recipe, 3 crystal + 1 lantern block; a rare bag item in no pack; the bag test', () => {
    const r = RECIPES.filter((x) => x.makes === DOWSE_ITEM);
    expect(r).toHaveLength(1);
    expect(r[0]!.station).toBe('carpentry');
    expect(r[0]!.inputs).toEqual({ crystal: 3, lantern_block: 1 });
    expect(getMaterialType(DOWSE_ITEM).rank).toBe('rare');
    for (const k of ['blocks', 'seeds', 'clothing'] as const) expect(packPool(k).map((e) => e.id)).not.toContain(DOWSE_ITEM);
    expect(hasDowsingLantern({})).toBe(false);
    expect(hasDowsingLantern({ dowsing_lantern: 0 })).toBe(false);
    expect(hasDowsingLantern({ dowsing_lantern: 1 })).toBe(true);
  });
});

describe('RB6 dowsing lantern: the glow', () => {
  it('1 on the spot, 0 at the reach and past it, never rising with distance', () => {
    expect(dowseGlow(0, 9)).toBe(1);
    expect(dowseGlow(9, 9)).toBe(0);
    expect(dowseGlow(20, 9)).toBe(0);
    expect(dowseGlow(Number.NaN, 9)).toBe(0);
    fc.assert(
      fc.property(fc.double({ min: 0, max: 12, noNaN: true }), fc.double({ min: 0, max: 12, noNaN: true }), fc.double({ min: 1, max: 12, noNaN: true }), (a, b, reach) => {
        const [near, far] = a <= b ? [a, b] : [b, a];
        const g = dowseGlow(near, reach);
        expect(g).toBeGreaterThanOrEqual(dowseGlow(far, reach));
        expect(g).toBeGreaterThanOrEqual(0);
        expect(g).toBeLessThanOrEqual(1);
      }),
    );
  });

  it('the mine: the nearest UNBROKEN rare node within reach; broken or plain nodes never glow', () => {
    // crystal at block (5, 5) = cell 55, a diamond at (9, 0) = cell 9, a broken rare cell 22 (open floor), plain iron at cell 44
    const run = caveRun({ 55: 'crystal', 9: 'diamond', 44: 'iron' }, [55, 9, 22], 5, 3);
    const d = mineDowse(run);
    expect(d.what).toBe('crystal');
    expect(d.dist).toBeCloseTo(2, 5);
    expect(d.glow).toBeCloseTo(dowseGlow(2, DOWSE_MINE_BLOCKS), 6);
    expect(mineDowse(caveRun({ 55: 'crystal' }, [55], 5, 5)).glow).toBe(1);
    expect(mineDowse(caveRun({}, [22], 5, 5))).toEqual(DOWSE_DARK);
    expect(mineDowse(caveRun({ 99: 'diamond' }, [99], 0, 0), 9)).toEqual(DOWSE_DARK); // 12.7 blocks away
    expect(mineDowse({ ...run, dig: undefined })).toEqual(DOWSE_DARK);
  });

  it('the land: wild rock beside lava (cinder) and in the deep vein (gilt) glow; open-sky rock (rime) and placed stone never do', () => {
    const g = newGrid(1, 1, REALM_MAX);
    // a plain wild rock high up under the open sky: rime only, so dark
    setCell(g, 30, 10, 30, R_STONE);
    expect(landDowse(g, { x: 30, y: 11, z: 30 })).toEqual(DOWSE_DARK);
    // a wild rock with lava two columns off at its height: cinder
    setCell(g, 32, 10, 30, R_LAVA);
    const c = landDowse(g, { x: 30, y: 11, z: 30 });
    expect(c.what).toBe('cinder_seed');
    expect(c.dist).toBeCloseTo(1, 5);
    // a deep rock (y 2): gilt
    setCell(g, 10, 2, 10, R_STONE);
    const d = landDowse(g, { x: 10, y: 4, z: 10 });
    expect(d.what).toBe('gilt_seed');
    expect(d.glow).toBeCloseTo(dowseGlow(2, DOWSE_LAND_CELLS), 6);
    // a PLACED stone block in the deep vein is not wild rock
    const g2 = newGrid(1, 1, REALM_MAX);
    setCell(g2, 10, 2, 10, kindIndex(g2, 'stone'));
    expect(landDowse(g2, { x: 10, y: 4, z: 10 })).toEqual(DOWSE_DARK);
    expect(dowseLine(c)).toMatch(/cinder/);
    expect(dowseLine(d)).toMatch(/gilt/);
    expect(dowseLine(DOWSE_DARK)).toBeNull();
  });

  it('on real gen 2 islands it marks exactly the rock the live rule (punch.ts agentFinds, without rime) can pay out', () => {
    for (const seed of [7, 1238]) {
      const g = decodeRealm(newRealmTerrain(seed, undefined, 2));
      let vent: { x: number; y: number; z: number } | null = null;
      for (let y = 0; y < g.h && !vent; y++) for (let z = g.z0; z < g.z0 + g.size && !vent; z++) for (let x = g.x0; x < g.x0 + g.size && !vent; x++) if (kindOf(g, x, y, z) === 'lava') vent = { x, y, z };
      expect(vent, `island ${seed} has a vent`).not.toBeNull();
      let marked = 0;
      for (let y = 0; y <= vent!.y + 1; y++)
        for (let z = vent!.z - 4; z <= vent!.z + 4; z++)
          for (let x = vent!.x - 4; x <= vent!.x + 4; x++) {
            const k = kindOf(g, x, y, z);
            if (k !== 't:stone' && k !== 't:granite') continue;
            const live = agentFinds(k, terrainSpot(g, { x, y, z })).filter((f) => f.seed !== 'rime_seed');
            const here = landDowse(g, { x, y, z }, 0.5);
            expect(here.glow > 0, `${seed} ${x},${y},${z}`).toBe(live.length > 0);
            if (live.length) {
              expect(here.what).toBe(live[0]!.seed);
              marked++;
            }
          }
      expect(marked, `island ${seed}: rock round the vent`).toBeGreaterThan(20);
    }
  });
});
