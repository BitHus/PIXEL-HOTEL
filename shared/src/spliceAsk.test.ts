import { describe, expect, it } from 'vitest';
import { allSeedIds, seedRank } from './seeds.ts';
import { spliceDialogText, spliceGrowText, spliceNeedsAsk, splicePreciousAsk } from './spliceAsk.ts';
import { splicePreview, pairKey } from './splice.ts';
import type { Plant } from './room.ts';

const plant = (seed: string): Plant => ({ seed, plantedAt: 0, readyAt: 1e9 }) as Plant;

describe('spliceNeedsAsk (SG5)', () => {
  it('a new mix always asks; a known mix of common seeds does not', () => {
    const commons = allSeedIds().filter((s) => seedRank(s) === 'common');
    let checked = 0;
    for (const a of commons.slice(0, 8)) {
      for (const b of commons.slice(0, 8)) {
        const fresh = splicePreview(plant(a), b, [], 0);
        if (fresh.status === 'new') {
          expect(spliceNeedsAsk(fresh)).toBe(true);
          const known = splicePreview(plant(a), b, [pairKey(a, b)], 0);
          expect(known.status).toBe('known');
          expect(spliceNeedsAsk(known)).toBe(known.rank !== 'common');
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
  it('a known mix with a rare+ ingredient asks; non-splice statuses never ask', () => {
    const rare = allSeedIds().find((s) => seedRank(s) !== 'common')!;
    const p = splicePreview(plant(rare), 'turnip_seed', [pairKey(rare, 'turnip_seed')], 0);
    if (p.status === 'known') expect(spliceNeedsAsk(p)).toBe(true);
    expect(spliceNeedsAsk({ status: 'ripe', uses: ['a', 'b'] as never })).toBe(false);
    expect(spliceNeedsAsk({ status: 'nothing', uses: ['a', 'b'] as never })).toBe(false);
    expect(spliceNeedsAsk({ status: 'no_plant', uses: null })).toBe(false);
  });
});

describe('spliceDialogText (SG5, no spoilers)', () => {
  it('a new mix hides the result, a known one shows it', () => {
    const a = 'dirt_seed';
    const b = 'turnip_seed';
    const fresh = splicePreview(plant(a), b, [], 0);
    expect(fresh.result).toBeUndefined();
    expect(spliceDialogText(fresh).resultId).toBeNull();
    const known = splicePreview(plant(a), b, [pairKey(a, b)], 0);
    expect(spliceDialogText(known).resultId).toBe(known.result);
  });
  it('grow text', () => {
    expect(spliceGrowText(22 * 60_000)).toBe('about 22 min');
    expect(spliceGrowText(3 * 3_600_000)).toBe('about 3 h');
    expect(spliceGrowText(1000)).toBe('about 1 min');
  });
});

describe('splice clue ladder (GP3-4)', () => {
  it('a new mix gives no clue until one of its seeds is in a found pair; then it says the category, never the seed', () => {
    const ids = allSeedIds().slice(0, 30);
    let seen = 0;
    for (const a of ids) for (const b of ids) {
      const fresh = splicePreview(plant(a), b, [], 0);
      if (fresh.status !== 'new') continue;
      expect(fresh.clue).toBeUndefined();
      expect(spliceDialogText(fresh).clueText).toBeNull();
      const tried = splicePreview(plant(a), b, [pairKey(a, 'zz_other')], 0);
      if (tried.clue) { seen++; expect(spliceDialogText(tried).clueText).toMatch(/^This grows /); expect(tried.result).toBeUndefined(); }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('splicePreciousAsk (splice at once, owner 17 Dec)', () => {
  it('asks only when an ultra rare or legendary seed would be used up', () => {
    const common = allSeedIds().find((s) => seedRank(s) === 'common')!;
    const rare = allSeedIds().find((s) => seedRank(s) === 'rare')!;
    const precious = allSeedIds().find((s) => seedRank(s) === 'ultra_rare' || seedRank(s) === 'legendary')!;
    expect(splicePreciousAsk({ status: 'new', uses: [common, common] } as never)).toBe(false);
    expect(splicePreciousAsk({ status: 'known', uses: [rare, common] } as never)).toBe(false);
    expect(splicePreciousAsk({ status: 'new', uses: [common, precious] } as never)).toBe(true);
    expect(splicePreciousAsk({ status: 'known', uses: [precious, common] } as never)).toBe(true);
    expect(splicePreciousAsk({ status: 'nothing', uses: [precious, common] } as never)).toBe(false);
    expect(splicePreciousAsk({ status: 'no_plant', uses: null })).toBe(false);
  });
});
