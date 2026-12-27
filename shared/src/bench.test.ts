import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { benchFits, benchFoundRecipes, benchSilhouettes, benchSlotsFor, benchTotals, readBench, recordBench } from './bench.ts';
import { BENCH_SILHOUETTE_TRIES, BENCH_SLOT_MAX, BENCH_SLOTS } from './config.ts';
import { RECIPES, getRecipe } from './crafting.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { MaterialId, Player } from './types.ts';

const player = (): Player => createNewPlayer().player;
const read = (m: Partial<Record<MaterialId, number>>) => readBench(m);

describe('SH7 bench: totals and fit', () => {
  it('merges slots of the same material and refuses bad slots', () => {
    expect(benchTotals([{ id: 'bone', n: 2 }, { id: 'bone', n: 4 }, { id: 'wood', n: 2 }])).toEqual({ bone: 6, wood: 2 });
    expect(benchTotals([{ id: 'not_a_thing' as MaterialId, n: 1 }])).toBeNull();
    expect(benchTotals([{ id: 'bone', n: 0 }])).toBeNull();
    expect(benchTotals([{ id: 'bone', n: 1.5 }])).toBeNull();
    expect(benchTotals([{ id: 'bone', n: BENCH_SLOT_MAX + 1 }])).toBeNull();
    const five = (['bone', 'wood', 'cloth', 'crystal', 'stone'] as MaterialId[]).map((id) => ({ id, n: 1 }));
    expect(benchTotals(five.slice(0, BENCH_SLOTS))).not.toBeNull();
    expect(benchTotals(five)).toBeNull();
  });

  it('fits only what the bag holds', () => {
    expect(benchFits({ bone: 6, wood: 2 }, { bone: 6, wood: 3 })).toBe(true);
    expect(benchFits({ bone: 6, wood: 2 }, { bone: 5, wood: 3 })).toBe(false);
  });
});

describe('SH7 bench: every recipe can be found', () => {
  it('every recipe fits on the bench and its exact inputs read as a match that names it', () => {
    for (const r of RECIPES) {
      const slots = benchSlotsFor(r);
      expect(slots.length, r.id).toBeLessThanOrEqual(BENCH_SLOTS);
      const totals = benchTotals(slots);
      expect(totals, r.id).not.toBeNull();
      const out = readBench(totals ?? {});
      expect(out.hint, r.id).toBe('match');
      expect(out.matches, r.id).toContain(r.id);
    }
  });

  it('two recipes with the same set are both found', () => {
    expect(read({ copper_bar: 2, planks: 1 }).matches.sort()).toEqual(['applause_bell', 'copper_kettle', 'warming_pan']);
  });
});

describe('GP3-3 near-miss words', () => {
  it('right things, wrong count', () => {
    expect(read({ bone: 5, wood: 2 })).toMatchObject({ hint: 'count', words: 'Right things, wrong count.', near: 'antler_mount' });
  });
  it('something is missing / not alone', () => {
    expect(read({ sunken_crown: 1, pearl: 1 })).toMatchObject({ hint: 'missing', near: 'sunken_throne' });
    // the same kinds as a recipe always beat a closer recipe with another kind: right things, wrong count
    expect(read({ bone: 12, wood: 4 })).toMatchObject({ hint: 'count', near: 'antler_mount' });
    expect(read({ pearl: 1 }).hint).toBe('missing');
    expect(read({ pearl: 1 }).words).toBe('This goes into something, but not alone.');
  });
  it('something does not belong', () => {
    expect(read({ bone: 6, wood: 2, pearl: 1 })).toMatchObject({ hint: 'extra', near: 'antler_mount' });
  });
  it('two of these belong together / one is used', () => {
    expect(read({ royal_jelly: 1, cloth: 4, pearl: 1 }).hint).toBe('pair');
    expect(read({ pearl: 1, bone: 1 }).hint).toBe('one'); // MI-11: stone alone makes the bird bath, so pearl + stone now reads 'extra'
  });
  it('nothing comes of it', () => {
    expect(read({})).toMatchObject({ hint: 'none', near: null });
    expect(read({ pine_bough: 3 })).toMatchObject({ hint: 'none', near: null }); // MI-5: ore is a workshop input now; pine_bough is in no recipe
  });
  it('the words never name a recipe or a material', () => {
    fc.assert(
      fc.property(fc.subarray(['bone', 'wood', 'cloth', 'crystal', 'pearl', 'slime_gel', 'planks', 'glass'] as MaterialId[], { maxLength: BENCH_SLOTS }), fc.integer({ min: 1, max: 12 }), (ids, n) => {
        const out = read(Object.fromEntries(ids.map((id) => [id, n])));
        for (const id of ids) expect(out.words.toLowerCase()).not.toContain(id.replace('_', ' '));
        for (const r of RECIPES) expect(out.words).not.toContain(r.id);
      }),
    );
  });
});

describe('SH7 + GP3-3 records', () => {
  it('a right set is found once and clears its misses', () => {
    let p = recordBench(player(), read({ bone: 5, wood: 2 }));
    expect(p.benchMisses).toEqual({ antler_mount: 1 });
    p = recordBench(p, read({ bone: 6, wood: 2 }));
    expect(p.benchFound).toEqual(['antler_mount']);
    expect(p.benchMisses).toEqual({});
    expect(recordBench(p, read({ bone: 6, wood: 2 }))).toBe(p);
    expect(benchFoundRecipes(p).map((r) => r.id)).toEqual(['antler_mount']);
  });

  it('a miss toward a found recipe and a nothing read change nothing', () => {
    const p = { ...player(), benchFound: ['antler_mount'] };
    const q = recordBench(p, read({ bone: 5, wood: 2 }));
    expect(q.benchMisses?.antler_mount).toBeUndefined();
    expect(recordBench(p, read({ pine_bough: 3 }))).toBe(p);
  });

  it(`the silhouette shows after ${BENCH_SILHOUETTE_TRIES} misses toward one recipe, never after a find`, () => {
    let p = player();
    for (let i = 0; i < BENCH_SILHOUETTE_TRIES - 1; i++) p = recordBench(p, read({ sunken_crown: 1, pearl: 1 }));
    expect(benchSilhouettes(p)).toEqual([]);
    p = recordBench(p, read({ sunken_crown: 1, pearl: 1 }));
    expect(benchSilhouettes(p).map((r) => r.id)).toEqual(['sunken_throne']);
    p = recordBench(p, read(getRecipe('sunken_throne').inputs));
    expect(benchSilhouettes(p)).toEqual([]);
  });

  it('an old save without the fields reads as nothing found', () => {
    const p = player();
    delete p.benchFound;
    delete p.benchMisses;
    expect(benchFoundRecipes(p)).toEqual([]);
    expect(benchSilhouettes(p)).toEqual([]);
  });
});
