// WG8 POND STOCKING: lossless in and out, caps, rank gate, the bite table leans, and value per hour never rises.
import { describe, expect, it } from 'vitest';
import { REALM_STOCK_KINDS_MAX } from '../config/realmWater.ts';
import { seededRng } from '../rng.ts';
import { realmKit } from './testKit.ts';
import { adriftStock, isStockable, stockCap, stockedIn, stockFish, stockProblem, STOCKABLE_FISH, unstockFish } from './pondStock.ts';
import type { WaterBody } from './water.ts';
import { factsOf, frontOf, newBodySession, waterCatchTable, waterTierOf } from './waterFish.ts';

const body = (n: number, depth = 1, x0 = 0): WaterBody => {
  const surface = Array.from({ length: n }, (_, i) => ({ x: x0 + i, y: 3, z: 0 }));
  return { surface, cells: new Set(surface.map((c) => `${c.x},${c.y},${c.z}`)), depth, natural: false, region: 'meadow', capped: false };
};
const fishBag = { mudfin: 2, reed_minnow: 1, lantern_carp: 1, moonscale_eel: 1, old_king_barbel: 1, shell: 1 } as const;

describe('pondStock (WG8)', () => {
  it('stockable = caught fish below legendary', () => {
    expect(isStockable('mudfin')).toBe(true);
    expect(isStockable('old_king_barbel')).toBe(false);
    expect(isStockable('shell')).toBe(false);
    expect(isStockable('dirt')).toBe(false);
    expect(STOCKABLE_FISH.length).toBe(11);
  });
  it('the cap is one kind per 6 columns, at most 6', () => {
    expect([6, 11, 12, 35, 36, 200].map(stockCap)).toEqual([1, 1, 2, 5, 6, REALM_STOCK_KINDS_MAX]);
  });
  it('refuses things, legendary, a rank the tier cannot bite, a puddle, an empty bag, a full or repeated pond', () => {
    const { s } = realmKit({ ...fishBag });
    const small = body(6);
    expect(stockProblem(s, small, 'shell')).toBe('not_fish');
    expect(stockProblem(s, small, 'old_king_barbel')).toBe('not_fish');
    expect(stockProblem(s, small, 'lantern_carp')).toBe('wrong_water');
    expect(stockProblem(s, body(5), 'mudfin')).toBe('too_small');
    expect(stockProblem(s, small, 'pond_loach')).toBe('empty');
    expect(stockProblem(s, body(16), 'lantern_carp')).toBeNull();
    expect(stockProblem(s, body(40, 2), 'moonscale_eel')).toBeNull();
    const one = stockFish(s, small, 'mudfin', 1);
    expect(one.ok).toBe(true);
    if (!one.ok) return;
    expect(stockProblem(one.state, small, 'mudfin')).toBe('already_stocked');
    expect(stockProblem(one.state, small, 'reed_minnow')).toBe('pond_full');
  });
  it('is lossless: the bag count, the ledger and the stock go out and come back, no find, no gems', () => {
    const { s } = realmKit({ ...fishBag });
    const b = body(16);
    const gemsBefore = s.player.wallet.gems;
    const seenBefore = JSON.stringify(s.player.seen);
    const a = stockFish(s, b, 'mudfin', 5);
    if (!a.ok) throw new Error(a.problem);
    expect(a.state.player.materials.mudfin).toBe(1);
    expect(a.kinds).toEqual(['mudfin']);
    expect(a.state.ledger.at(-1)).toMatchObject({ reason: 'stock', materials: { mudfin: -1 } });
    const c = unstockFish(a.state, b, 'mudfin', 6);
    if (!c.ok) throw new Error(c.problem);
    expect(c.state.player.materials.mudfin).toBe(2);
    expect(c.state.realm.pondStock).toEqual({});
    expect(c.state.player.wallet.gems).toBe(gemsBefore);
    expect(JSON.stringify(c.state.player.seen)).toBe(seenBefore);
    expect(unstockFish(c.state, b, 'mudfin', 7)).toMatchObject({ ok: false, problem: 'not_stocked' });
  });
  it('a drained pond leaves adrift fish that come back to the bag; a joined pond keeps its stock', () => {
    const { s } = realmKit({ ...fishBag });
    const b = body(16);
    const a = stockFish(s, b, 'mudfin', 1);
    if (!a.ok) throw new Error(a.problem);
    expect(stockedIn(a.state.realm, body(30))).toEqual(['mudfin']);
    expect(stockedIn(a.state.realm, body(16, 1, 100))).toEqual([]);
    expect(adriftStock(a.state.realm, () => false)).toEqual(['mudfin']);
    const back = unstockFish(a.state, null, 'mudfin', 2, () => false);
    expect(back.ok && back.state.player.materials.mudfin).toBe(2);
  });
  it('stocked kinds bite more inside their rank, and the rank odds do not move', () => {
    const tier = waterTierOf(factsOf(body(16)))!;
    const plain = waterCatchTable(tier, frontOf('meadow'));
    const leaned = waterCatchTable(tier, frontOf('meadow', ['pond_loach']));
    const pc = (t: typeof plain) => t.find((l) => l.type.id === 'pond_loach')!.chance;
    expect(pc(leaned)).toBeGreaterThan(pc(plain));
    const rankSum = (t: typeof plain, r: string) => t.filter((l) => l.rank === r).reduce((a, l) => a + l.chance, 0);
    expect(rankSum(leaned, 'common')).toBeCloseTo(rankSum(plain, 'common'), 9);
    expect(rankSum(leaned, 'rare')).toBeCloseTo(rankSum(plain, 'rare'), 9);
    const draw = (stocked: string[]) => {
      let n = 0;
      const rng = seededRng(7);
      for (let i = 0; i < 4000; i++) if (newBodySession({ ...factsOf(body(6)), region: 'meadow' }, rng, [], undefined, stocked)?.catchId === 'pond_loach') n++;
      return n;
    };
    expect(draw(['pond_loach'])).toBeGreaterThan(draw([]) * 1.3);
  });
});
