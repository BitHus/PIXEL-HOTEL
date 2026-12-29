import { describe, expect, it } from 'vitest';
import { baitIncome, castsPerHour, FISH_MARKET_RODS, landRates, meanPrice, meanSaleOfRank } from './balanceFishMarket.ts';
import { focusedGems, activities, gemsPerEvent } from './balance.ts';
import { baitPull } from './fishBait.ts';
import { fishPrice, fishSizeOf, SHOP_BAITS } from './fishMarket.ts';
import { getCatchType } from './fish.ts';
import { newFishSession, rollCm } from './fishing.ts';
import { baitPool } from './fishBait.ts';
import { seededRng } from './rng.ts';

// THE LOOP (owner 29 Dec): the sales pay for the next bait and leave a modest profit.
const RODS = FISH_MARKET_RODS.map((r) => ({ ...r, win: landRates(r.gear) }));

describe('the fishmonger: bait, fish, profit', () => {
  it('every bait pays for itself on average with every rod, and a cast can still lose a little', () => {
    for (const r of RODS) for (const b of SHOP_BAITS) {
      const x = baitIncome(b.id, r.gear, r.win);
      expect(x.profit, `${r.name} ${b.name}`).toBeGreaterThan(0);
      expect(x.lossShare, `${r.name} ${b.name}`).toBeLessThan(0.5);
    }
  });

  it('a bare hook always earns: nobody can run dry', () => {
    for (const r of RODS) expect(baitIncome(null, r.gear, r.win).profit).toBeGreaterThan(2);
  });

  it('some bait beats a bare hook with every rod, by a modest step (never double)', () => {
    for (const r of RODS) {
      const bare = baitIncome(null, r.gear, r.win).profit;
      const best = Math.max(...SHOP_BAITS.map((b) => baitIncome(b.id, r.gear, r.win).profit));
      expect(best, r.name).toBeGreaterThan(bare * 1.05);
      expect(best, r.name).toBeLessThan(bare * 2);
    }
  });

  it('a catch without bait pays what it paid before the counter opened (4.77 gems), within 5%', () => {
    const now = ([['common', 75], ['rare', 20], ['ultra_rare', 4.5], ['legendary', 0.5]] as const).reduce((a, [r, w]) => a + (w / 100) * gemsPerEvent('fish', r), 0);
    expect(now).toBeGreaterThan(4.77 * 0.95);
    expect(now).toBeLessThan(4.77 * 1.05);
    expect(meanSaleOfRank('rare')).toBeGreaterThan(meanSaleOfRank('common') * 2);
  });

  it('an hour of nothing but fishing with the best rod and bait stays under an hour in the mine', () => {
    const r = RODS.at(-1)!;
    const best = Math.max(...SHOP_BAITS.map((b) => baitIncome(b.id, r.gear, r.win).profit)) * castsPerHour();
    const mine = focusedGems(activities('level8').find((a) => a.id === 'mine')!);
    expect(best).toBeLessThan(mine);
  });

  it('the sums match the real rolls', () => {
    const rng = seededRng(77);
    const pull = baitPull('bait_grub')!;
    let sum = 0;
    const n = 30_000;
    for (let i = 0; i < n; i++) {
      const s = newFishSession(rng, ['basic_rod'], undefined, baitPool('any'), pull);
      expect(getCatchType(s.catchId).kind).toBe('fish');
      sum += fishPrice(s.catchId, fishSizeOf(getCatchType(s.catchId), s.cm!));
    }
    const all = baitIncome('bait_grub', ['basic_rod'], { common: 1, rare: 1, ultra_rare: 1, legendary: 1 }).sale;
    expect(sum / n / all).toBeGreaterThan(0.95);
    expect(sum / n / all).toBeLessThan(1.05);
    const perch = getCatchType('pebble_perch');
    let p = 0;
    for (let i = 0; i < 20_000; i++) p += fishPrice(perch.id, fishSizeOf(perch, rollCm(perch, rng)!));
    expect(p / 20_000).toBeCloseTo(meanPrice(perch), 1);
  });
});
