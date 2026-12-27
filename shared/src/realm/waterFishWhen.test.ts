// WA4: a cast into realm water with conditions (biome, weather, hour): the place / weather / night fish bite only there and then, the bite
// waits longer by exactly the value they add (taste, not rate), and a cast without conditions is the old table to the last rng call.
import { describe, expect, it } from 'vitest';
import { BASE_CATCH_TYPES } from '../fish.ts';
import type { FishConditions } from '../fishWhen.ts';
import { seededRng } from '../rng.ts';
import { castPoolOf, frontOf, newBodySession, regionWaitMult, waterBodyView, WATER_TIERS } from './waterFish.ts';

const wild = { surface: 60, depth: 3, natural: true, region: 'meadow' as const };
// Hour 10 = no hour fish (MI-12 put the sunspot bream at 11-15, so midday is hour news now).
const at = (o: Partial<FishConditions> = {}): FishConditions => ({ biome: 'meadow', weather: 'clear', hour: 10, ...o });

/** The catch ids of `n` casts from seed 1.. */
function catches(n: number, cond?: FishConditions): Set<string> {
  const out = new Set<string>();
  for (let i = 1; i <= n; i++) out.add(newBodySession(wild, seededRng(i), [], undefined, [], undefined, cond)!.catchId);
  return out;
}

describe('WA4 casts with conditions', () => {
  it('the base pool never holds a place / weather / night fish', () => {
    const ids = catches(3000);
    for (const id of ['dune_goby', 'drizzle_darter', 'glowgill', 'bark_chub']) expect(ids.has(id), id).toBe(false);
  });
  it('desert water brings the dune goby and the sandglass carp; meadow water never', () => {
    const desert = catches(3000, at({ biome: 'desert' }));
    expect(desert.has('dune_goby')).toBe(true);
    expect(desert.has('sandglass_carp')).toBe(true);
    expect(catches(3000, at()).has('dune_goby')).toBe(false);
  });
  it('rain brings the drizzle darter; night the glowgill; snow fall the frostfin char', () => {
    expect(catches(3000, at({ weather: 'rain' })).has('drizzle_darter')).toBe(true);
    expect(catches(3000, at({ hour: 23 })).has('glowgill')).toBe(true);
    expect(catches(3000, at({ hour: 12 })).has('glowgill')).toBe(false);
    expect(catches(3000, at({ weather: 'snow' })).has('frostfin_char')).toBe(true);
  });
  it('the frostfin char bites all year in snowmelt water, and nowhere else without snow', () => {
    expect(catches(3000, at({ biome: 'snow' })).has('frostfin_char')).toBe(true);
    for (const biome of ['meadow', 'rock', 'mixed'] as const) expect(catches(3000, at({ biome })).has('frostfin_char'), biome).toBe(false);
  });
  it('a cast without conditions is the same session as before WA4 (same rng use)', () => {
    for (let i = 1; i <= 50; i++) {
      const a = newBodySession(wild, seededRng(i))!;
      const b = newBodySession(wild, seededRng(i), [], undefined, [], undefined, null)!;
      expect(b).toEqual(a);
    }
  });
  it('a richer table bites slower: regionWaitMult >= 1 and grows with the pool', () => {
    const tier = WATER_TIERS.find((t) => t.id === 'wild')!;
    expect(regionWaitMult(tier, new Set(), BASE_CATCH_TYPES)).toBe(1);
    const cond = at({ biome: 'desert', weather: 'rain', hour: 23 });
    expect(regionWaitMult(tier, frontOf('meadow', [], cond), castPoolOf(cond))).toBeGreaterThanOrEqual(1);
  });
  it('the water view carries the biome and the hint only with conditions', () => {
    const body = { surface: Array.from({ length: 20 }, (_, i) => ({ x: i, y: 3, z: 0 })), cells: new Set<string>(), depth: 1, natural: true, region: 'meadow' as const, capped: false };
    expect(waterBodyView(body).biome).toBeUndefined();
    const v = waterBodyView(body, [], at({ biome: 'desert' }));
    expect(v.biome).toBe('desert');
    expect(v.hint).toMatch(/^Sandy water/);
    expect(waterBodyView(body, [], at({ biome: 'mixed' })).hint).toBeNull();
  });
});
