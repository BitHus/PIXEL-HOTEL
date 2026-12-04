import { describe, expect, it } from 'vitest';
import { FISH_FAMILIES, FISH_TYPES } from './fish.ts';
import { FOOD_TYPES } from './cooking.ts';
import { BAIT_FAMILY, baitDishes, baitFamilyOf, baitFitsRanks, baitMinValue, baitOk, baitPool } from './fishBait.ts';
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
