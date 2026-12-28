import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SPLICE_CLUE_TRIES, SPLICE_SILHOUETTE_TRIES } from './config.ts';
import type { Plant } from './room.ts';
import { allSeedIds } from './seeds.ts';
import { pairKey, splicePreview, SPLICE_RECIPES } from './splice.ts';
import { spliceDialogText } from './spliceAsk.ts';
import { bookRecipeSilhouette, clueRung, couldTryPairs, couldTryPartners, glowingSeeds, markGlowed, nextMix, seedTries } from './spliceClue.ts';
import { isSpecialPair, spliceResult } from './spliceRule.ts';
import type { SeedId } from './types.ts';

const plant = (seed: string): Plant => ({ seed, plantedAt: 0, readyAt: 1e9 }) as Plant;
const tries = (seed: string, n: number): string[] => Array.from({ length: n }, (_, i) => pairKey(seed, `zz_other_${i}`));

describe('GP3-4 clue ladder rungs', () => {
  it('the ladder numbers climb: clue first, silhouette later', () => {
    expect(SPLICE_CLUE_TRIES).toBeGreaterThanOrEqual(1);
    expect(SPLICE_SILHOUETTE_TRIES).toBeGreaterThan(SPLICE_CLUE_TRIES);
  });
  it('seedTries counts found pairs holding the seed, either side', () => {
    expect(seedTries('a_seed', [])).toBe(0);
    expect(seedTries('a_seed', ['a_seed+b_seed', 'b_seed+c_seed', 'a_seed+z_seed'])).toBe(2);
    expect(seedTries('a', ['ab+b'])).toBe(0); // whole ids only
  });
  it('the rung goes by the more tried seed', () => {
    expect(clueRung('x', 'y', [])).toBe(0);
    expect(clueRung('x', 'y', tries('y', SPLICE_CLUE_TRIES))).toBe(1);
    expect(clueRung('x', 'y', tries('x', SPLICE_SILHOUETTE_TRIES))).toBe(2);
  });
  it('rung 2 in the preview gives the silhouette but never the result or its name; a known pair still shows the result', () => {
    const ids = allSeedIds().slice(0, 30);
    let checked = 0;
    for (const a of ids) for (const b of ids) {
      const fresh = splicePreview(plant(a), b, tries(a, SPLICE_SILHOUETTE_TRIES), 0);
      if (fresh.status !== 'new') continue;
      expect(fresh.result).toBeUndefined();
      const t = spliceDialogText(fresh);
      expect(t.resultId).toBeNull();
      if (isSpecialPair(a, b)) {
        expect(fresh.silhouette).toBeUndefined();
        expect(fresh.clue).toBeUndefined();
        continue;
      }
      expect(fresh.silhouette).toBe(spliceResult(a, b));
      expect(t.silhouetteId).toBe(fresh.silhouette);
      expect(t.clueText).toMatch(/^This grows /);
      const one = splicePreview(plant(a), b, tries(a, SPLICE_CLUE_TRIES), 0);
      if (SPLICE_CLUE_TRIES < SPLICE_SILHOUETTE_TRIES) expect(one.silhouette).toBeUndefined();
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
    const [a, b] = [ids[0]!, ids[1]!];
    const known = splicePreview(plant(a), b, [pairKey(a, b), ...tries(a, 3)], 0);
    if (known.status === 'known') expect(spliceDialogText(known).silhouetteId).toBeNull();
  });
  it('the Book recipe card shows a silhouette only at rung 2 and while not found', () => {
    const r = SPLICE_RECIPES[0]!;
    expect(bookRecipeSilhouette(r, [])).toBe(false);
    expect(bookRecipeSilhouette(r, tries(r.a, SPLICE_SILHOUETTE_TRIES - 1))).toBe(false);
    expect(bookRecipeSilhouette(r, tries(r.b, SPLICE_SILHOUETTE_TRIES))).toBe(true);
    expect(bookRecipeSilhouette(r, [pairKey(r.a, r.b), ...tries(r.a, SPLICE_SILHOUETTE_TRIES)])).toBe(false);
  });
});

describe('GP3-4 could-try glow', () => {
  const seeds = allSeedIds();
  it('pairs are untried pairs that make something, listed on both seeds', () => {
    const bag = seeds.slice(0, 12);
    const pairs = couldTryPairs(bag, []);
    for (const [s, keys] of pairs) {
      for (const k of keys) {
        const [a, b] = k.split('+') as [SeedId, SeedId];
        expect([a, b]).toContain(s);
        expect(spliceResult(a, b)).not.toBeNull();
        expect(pairs.get(a === s ? b : a)).toContain(k);
      }
    }
    const firstKey = [...pairs.values()][0]?.[0];
    if (firstKey) {
      const after = couldTryPairs(bag, [firstKey]);
      for (const keys of after.values()) expect(keys).not.toContain(firstKey);
    }
  });
  it('one seed (or the same seed twice) never glows', () => {
    expect(couldTryPairs([seeds[0]!], []).size).toBe(0);
    expect(couldTryPairs([seeds[0]!, seeds[0]!], []).size).toBe(0);
  });
  it('glows once: a looked-at seed stops glowing until a new partner arrives (property)', () => {
    fc.assert(
      fc.property(fc.subarray(seeds.slice(0, 20), { minLength: 2, maxLength: 8 }), fc.constantFrom(...seeds.slice(20, 40)), (bag, extra) => {
        const pairs = couldTryPairs(bag, []);
        let glowed: string[] = [];
        for (const s of glowingSeeds(pairs, glowed)) glowed = markGlowed(glowed, pairs.get(s)!);
        expect(glowingSeeds(pairs, glowed)).toEqual([]);
        expect(new Set(glowed).size).toBe(glowed.length);
        const more = couldTryPairs([...bag, extra], []);
        const now = glowingSeeds(more, glowed);
        if ((more.get(extra) ?? []).length > 0) expect(now).toContain(extra);
        for (const s of now) expect(more.get(s)!.some((k) => !glowed.includes(k))).toBe(true);
      }),
      { numRuns: 60 },
    );
  });
});

describe('couldTryPartners', () => {
  it('names the other seed of each could-try pair, sorted, never the seed itself', () => {
    expect(couldTryPartners('turnip_seed' as never, ['potato_seed+turnip_seed', 'carrot_seed+turnip_seed'])).toEqual(['carrot_seed', 'potato_seed']);
    expect(couldTryPartners('turnip_seed' as never, [])).toEqual([]);
  });
});

describe('NEXT MIX: a discovery always points at one pair to try', () => {
  const none = { found: [], hand: [], seen: {} };
  it('the new seed with a seed from the bag comes first, and can be tried now', () => {
    const n = nextMix('beet_seed', { ...none, hand: ['beet_seed', 'potato_seed', 'carrot_seed'] })!;
    expect([n.a, n.b]).toContain('beet_seed');
    expect(n.missing).toEqual([]);
    expect(n.result).toBe(spliceResult(n.a, n.b));
  });
  it('without the new seed in the bag (only its blocks came): two seeds you do have', () => {
    const n = nextMix('beet_seed', { ...none, hand: ['potato_seed', 'dirt_seed', 'clay_seed'] })!;
    expect(n.missing).toEqual([]);
    expect([n.a, n.b]).not.toContain('beet_seed');
  });
  it('an empty bag still gets an idea and names both missing seeds; a held seed is not missing', () => {
    const n = nextMix('beet_seed', none)!;
    expect(n.a).toBe('beet_seed');
    expect(n.missing).toEqual([n.a, n.b]);
    const one = nextMix('beet_seed', { ...none, hand: ['beet_seed'] })!;
    expect(one.missing).toEqual([one.a, one.b].filter((s) => s !== 'beet_seed'));
    expect(one.missing).toHaveLength(1);
  });
  it('for every seed a mix can make: a pair never found, never a special recipe, always the same answer', () => {
    for (const r of new Set(SPLICE_RECIPES.map((q) => q.result))) {
      const hand: SeedId[] = [r, 'turnip_seed', 'dirt_seed', 'potato_seed'];
      const p = { ...none, hand };
      const n = nextMix(r, p);
      expect(n, r).not.toBeNull();
      expect(isSpecialPair(n!.a, n!.b), r).toBe(false);
      expect(nextMix(r, { ...p, hand: [...hand].reverse() })).toEqual(n);
      const later = nextMix(r, { ...p, found: [pairKey(n!.a, n!.b)] });
      expect(later && pairKey(later.a, later.b)).not.toBe(pairKey(n!.a, n!.b));
    }
  });
});
