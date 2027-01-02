import { describe, expect, it } from 'vitest';
import { FISH_FAMILIES, FISH_TYPES } from './fish.ts';
import { FOOD_TYPES } from './cooking.ts';
import { RANK_WEIGHTS } from './config.ts';
import { BAIT_FAMILY, baitDishes, baitFamilyOf, baitFitsRanks, baitMinValue, baitMult, baitOk, baitPool, baitPull } from './fishBait.ts';
import { FISH_MARKET_RODS } from './balanceFishMarket.ts';
import { ownedRod } from './gear.ts';
import { RANKS } from './ranks.ts';
import type { GearId, Rank } from './types.ts';
import { newFishSession, rollCatch } from './fishing.ts';
import { seededRng } from './rng.ts';
import { newBodySession } from './realm/waterFish.ts';

describe('bait from the kitchen (GP3-9)', () => {
  it('every fish has a family tag and every family has bait-able fish', () => {
    for (const f of FISH_TYPES) expect(f.family?.length ?? 0).toBeGreaterThan(0);
    for (const fam of FISH_FAMILIES) expect(baitPool(fam).length).toBeGreaterThan(0);
  });

  it('a baited cast only ever rolls fish of that family, rare or better', () => {
    for (const fam of FISH_FAMILIES) {
      const pool = baitPool(fam);
      const rng = seededRng(5);
      for (let i = 0; i < 300; i++) {
        const s = newFishSession(rng, [], undefined, pool);
        const t = FISH_TYPES.find((f) => f.id === s.catchId)!;
        expect(t.family).toContain(fam);
        expect(t.rank).not.toBe('common');
        expect(s.cm).not.toBeNull();
      }
    }
  });

  it('without bait the roll is unchanged (junk and commons still come)', () => {
    const rng = seededRng(1);
    const ids = new Set<string>();
    for (let i = 0; i < 500; i++) ids.add(rollCatch(rng).type.id);
    expect(ids.has('mudfin')).toBe(true);
    expect(ids.has('old_boot')).toBe(true);
  });

  it('BALANCE GATE: valid bait costs less than the cheapest fish it can bring; the early dish always works', () => {
    for (const fam of FISH_FAMILIES) {
      const min = baitMinValue(fam);
      expect(min).toBeGreaterThan(0);
      for (const id of baitDishes(fam)) expect(FOOD_TYPES.find((f) => f.id === id)!.baseValue).toBeLessThan(min);
      expect(baitDishes(fam).length).toBeGreaterThan(0); // BAIT 4 DEC: every family has a bait dish
    }
    expect(baitOk('roasted_turnip', 'pond')).toBe(true); // the first dish of every game is pond bait
    expect(baitOk('not_a_dish', 'river')).toBe(false);
  });

  it('BAIT 4 DEC: one dish = one bait kind with one family; every mapped dish is a real dish that passes the gate', () => {
    for (const [dish, fam] of Object.entries(BAIT_FAMILY)) {
      expect(FOOD_TYPES.some((f) => f.id === dish)).toBe(true);
      expect(baitFamilyOf(dish)).toBe(fam);
      for (const other of FISH_FAMILIES) expect(baitOk(dish, other)).toBe(other === fam);
    }
    expect(baitFamilyOf('potato_stew')).toBeNull();
    expect(baitOk('potato_stew', 'pond')).toBe(false);
  });

  it('BAIT 4 DEC: commons-only water holds no bait fish (the API then casts without bait)', () => {
    for (const fam of FISH_FAMILIES) {
      expect(baitFitsRanks(fam, ['common'])).toBe(false);
      expect(baitFitsRanks(fam, ['common', 'rare', 'ultra_rare', 'legendary'])).toBe(true);
    }
  });

  it('a realm body session with bait rolls only the family at rare or better', () => {
    for (const fam of FISH_FAMILIES) {
      const pool = baitPool(fam).map((c) => c.id);
      const rng = seededRng(7);
      for (let i = 0; i < 60; i++) {
        const s = newBodySession({ surface: 40, depth: 3, natural: true, region: 'meadow' }, rng, [], undefined, [], baitPool(fam));
        expect(s && (pool as string[]).includes(s.catchId as string)).toBe(true);
      }
    }
  });
});

describe('the fishmonger\'s bait is worth its gems', () => {
  /** The chance of every rank for one cast. */
  const chances = (gear: readonly GearId[], bait?: string): Record<Rank, number> => {
    const mult = baitMult(ownedRod(gear)?.rankMultiplier ?? {}, baitPull(bait));
    const w = RANKS.map((r) => RANK_WEIGHTS[r] * (mult[r] ?? 1));
    const sum = w.reduce((a, b) => a + b, 0);
    return Object.fromEntries(RANKS.map((r, i) => [r, w[i]! / sum])) as Record<Rank, number>;
  };
  const rarer = (gear: readonly GearId[], bait?: string): number => 1 - chances(gear, bait).common;

  it('with the first rod a grub brings about 1.5 times and a shrimp about 2 times the rare or better fish of a bare hook', () => {
    const bare = rarer(['basic_rod']);
    expect(bare).toBeCloseTo(0.25, 5);
    expect(rarer(['basic_rod'], 'bait_grub') / bare).toBeCloseTo(1.5, 1);
    expect(rarer(['basic_rod'], 'bait_shrimp') / bare).toBeCloseTo(2, 1);
  });

  it('with every rod: no bait makes rare fish rarer, grub and shrimp bring more of them, and a rare fish is never commoner than a common one', () => {
    for (const { name, gear } of FISH_MARKET_RODS) {
      const bare = chances(gear);
      expect(rarer(gear, 'bait_crumbs'), name).toBeGreaterThanOrEqual(rarer(gear) - 1e-9);
      expect(rarer(gear, 'bait_grub'), name).toBeGreaterThan(rarer(gear) * 1.05);
      expect(rarer(gear, 'bait_shrimp'), name).toBeGreaterThan(rarer(gear, 'bait_grub'));
      expect(chances(gear, 'bait_shrimp').ultra_rare, name).toBeGreaterThan(bare.ultra_rare * 1.25);
      for (const b of ['bait_crumbs', 'bait_grub', 'bait_shrimp']) expect(chances(gear, b).legendary, `${name} ${b}`).toBeGreaterThanOrEqual(bare.legendary - 1e-9);
      for (const b of ['bait_crumbs', 'bait_grub', 'bait_shrimp']) expect(chances(gear, b).rare, `${name} ${b}`).toBeLessThanOrEqual(chances(gear, b).common + 1e-9);
    }
  });

  it('the real casts, in the pond and in your own water, follow those chances', () => {
    const n = 8000;
    const pull = baitPull('bait_shrimp')!;
    const body = { surface: 400, depth: 6, natural: true, region: 'meadow' } as const;
    const share = (cast: (rng: () => number) => Rank): number => {
      const rng = seededRng(11);
      let hits = 0;
      for (let i = 0; i < n; i++) if (cast(rng) !== 'common') hits++;
      return hits / n;
    };
    expect(share((rng) => newFishSession(rng, ['basic_rod'], undefined, baitPool('any'), pull).rank)).toBeCloseTo(rarer(['basic_rod'], 'bait_shrimp'), 1);
    const own = (p?: typeof pull) => share((rng) => newBodySession(body, rng, ['basic_rod'], undefined, [], undefined, null, p)!.rank);
    expect(own(pull) / own()).toBeGreaterThan(1.6);
  });
});
