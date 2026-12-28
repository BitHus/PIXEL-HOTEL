// LEVEL GIFTS: a one-off per level, never a faucet. No money, no things that stand for money, and the gems a player could make by breaking
// every gift block in a room stay small beside what the same levels earn.
import { describe, expect, it } from 'vitest';
import { benchmarkGemsPerHour, mixedGemsPerHour } from './balance.ts';
import { hoursToLevel } from './balanceXp.ts';
import { BLOCK_DROPS } from './config.ts';
import { isBlockId } from './blockTypes.ts';
import { getClothing } from './clothing.ts';
import { getFurnitureType } from './furniture.ts';
import { LEVEL_GIFTS, type LevelGift } from './levelGifts.ts';
import { LEVEL_TOTAL_XP, MAX_LEVEL } from './levels.ts';
import { getMaterialType } from './materials.ts';
import type { MaterialId } from './types.ts';

const mats = LEVEL_GIFTS.flatMap((g) => Object.entries(g.materials ?? {}).map(([id, n]) => ({ level: g.level, id: id as MaterialId, n: n! })));

describe('level gifts stay one-offs', () => {
  it('no gems, gold, tickets, tokens or legendary seeds hide among the things', () => {
    for (const m of mats) {
      expect(m.id).not.toMatch(/gem|ticket|token|coin|hearthstar|moonwell/);
      expect(getMaterialType(m.id).rank).not.toBe('legendary');
    }
  });
  const worth = (g: LevelGift): number =>
    Object.entries(g.materials ?? {}).reduce((v, [id, n]) => v + n! * getMaterialType(id as MaterialId).baseValue, 0)
    + (g.furniture ?? []).reduce((v, id) => v + getFurnitureType(id).baseValue, 0)
    + Math.max(0, ...(g.pick ?? []).map((id) => getFurnitureType(id).baseValue));
  const hours = (level: number): number => hoursToLevel(level, LEVEL_TOTAL_XP);
  // The ceiling is the benchmark hour (balance.ts), not the measured one: a better measured mine must not make room for bigger gifts.
  // Base values, as in balanceSurveyor.test.ts: nothing here can be sold for them, so this is a ceiling on size, not income.
  it('a gift is worth at most half an hour of mixed play, or a tenth of what its own (long) level earns', () => {
    for (const g of LEVEL_GIFTS) {
      const hour = benchmarkGemsPerHour(g.level < 10 ? 'new' : 'level8');
      expect(worth(g), `level ${g.level}`).toBeLessThanOrEqual(Math.max(hour / 2, 0.1 * hour * (hours(g.level) - hours(g.level - 1))));
    }
  });
  it('the gifts of levels 2 to 9 together stay under one new hour; all hundred under 5% of the way there', () => {
    const sum = (upTo: number): number => LEVEL_GIFTS.filter((g) => g.level <= upTo).reduce((v, g) => v + worth(g), 0);
    expect(sum(9)).toBeLessThanOrEqual(mixedGemsPerHour('new'));
    expect(sum(MAX_LEVEL)).toBeLessThanOrEqual(0.05 * hours(MAX_LEVEL) * benchmarkGemsPerHour('level8'));
  });
  // Not in `worth`: a garment is looks only and never turns into gems. What keeps it a gift: one copy, given once, and to be had nowhere else.
  it('gift clothes come from their level alone: one copy each, in no pack', () => {
    const ids = LEVEL_GIFTS.flatMap((g) => g.clothing ?? []);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(getClothing(id), id).toMatchObject({ source: 'level', pack: false, free: false });
  });
  it('breaking every gift block in a room pays under one hour of play, over all hundred levels', () => {
    const gems = mats.filter((m) => isBlockId(m.id)).reduce((v, m) => {
      const d = BLOCK_DROPS[getMaterialType(m.id).rank];
      return v + (m.n / (1 - d.block)) * d.gem * ((d.gemMin + d.gemMax) / 2);
    }, 0);
    expect(gems).toBeGreaterThan(0);
    expect(gems).toBeLessThan(mixedGemsPerHour('new'));
  });
});
