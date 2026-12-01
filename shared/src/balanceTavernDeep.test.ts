// K1 slices 5 + 6 balance gates (docs/PLAN-TAVERN-DEEP.md): the commission board as a DAILY source (worst case: the whole day cap in one
// mixed hour, counted as guest money) and the weekly cravings (a third of sales craved, +15%) must keep the wallet gate.
import { describe, expect, it } from 'vitest';
import { commissionWorstShare, cravingExtraPerSale, firstHourGold, guestGoldPerHour, STAGES, STAGE_LEVEL, walletBiggestShare } from './balance.ts';
import { commissionDayCap, commissionPay, commissionPool } from './commissions.ts';
import { BALANCE_TARGETS, CRAVING_BONUS, CRAVING_SALE_SHARE_ASSUMED, HOUSE_BONUS_ASSUMED, HOUSE_BONUS_BEST } from './config.ts';

describe('K1 slice 6: cravings in the model', () => {
  it('a craved sale pays about 15% more (at least 1 gem); the guests earn a little more at every stage', () => {
    expect(cravingExtraPerSale([9])).toBe(1);
    expect(cravingExtraPerSale([20, 40])).toBe(Math.round(20 * CRAVING_BONUS) / 2 + Math.round(40 * CRAVING_BONUS) / 2);
    for (const stage of STAGES) {
      const without = guestGoldPerHour(stage, 0, 0, HOUSE_BONUS_ASSUMED[stage], 0).gold;
      const add = guestGoldPerHour(stage).gold - without;
      expect(add, stage).toBeGreaterThan(0);
      expect(add / without, stage).toBeLessThanOrEqual(CRAVING_SALE_SHARE_ASSUMED * CRAVING_BONUS * 1.6); // rounding up a 9-gem ale to +1 is the most
    }
  });
  it('the first hour of a new game is unchanged (cravings open at renown rank 2)', () => {
    expect(firstHourGold(60).gold).toBeLessThanOrEqual(BALANCE_TARGETS.firstHourGold.max);
  });
  for (const stage of STAGES) {
    it(`${stage}: with cravings the wallet gate holds (typical and best house bonus)`, () => {
      expect(walletBiggestShare(stage).share).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
      expect(walletBiggestShare(stage, HOUSE_BONUS_BEST).share).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
    });
  }
});

describe('K1 slice 5: the commission board, worst case', () => {
  for (const stage of STAGES) {
    it(`${stage}: the whole day cap (${commissionDayCap(STAGE_LEVEL[stage])}) inside one mixed hour keeps the guests under the wallet gate, also with the best house bonus and cravings`, () => {
      for (const raw of [HOUSE_BONUS_ASSUMED[stage], HOUSE_BONUS_BEST]) {
        const w = commissionWorstShare(stage, raw);
        expect(w.share, `${stage} raw ${raw} ${(w.share * 100).toFixed(1)}%`).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
      }
    });
    it(`${stage}: the cap still lets at least one request through (the cheapest thing fits)`, () => {
      const cap = commissionDayCap(STAGE_LEVEL[stage]);
      expect(Math.min(...commissionPool(STAGE_LEVEL[stage]).map((p) => commissionPay(p.value, 1)))).toBeLessThanOrEqual(cap);
    });
  }
});
