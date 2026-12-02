// 2.13 RIDDLE ORDERS + GP2 THE WHOLE ROUND: the economy gates (EC3 style). Both tips are new gem faucets inside guest coins, outside the
// house-bonus cap. Worst case: EVERY riddle is solved and EVERY table group of WHOLE_ROUND_MIN gets its round, at the worst rounding.
import { describe, expect, it } from 'vitest';
import { STAGES, TAVERN_ATTENTION_BY_STAGE, guestGoldPerHour, walletBySource, walletGemsPerHour, type Stage } from './balance.ts';
import { gemsHourCeiling, worstHour, WORST_HOUR_MULT } from './balanceFaucets.ts';
import { BALANCE_TARGETS, GUEST_GROUP_WEIGHTS, HOUSE_BONUS_BEST, REGULAR_FAV_GEMS, RIDDLE_EVERY, TAVERN_START_DRINK, WHOLE_ROUND_MIN } from './config.ts';
import { DRINK_TYPES, FIXED_FOOD_TYPES } from './materials.ts';
import { canRiddle, riddleTip } from './riddle.ts';
import { wholeRoundTip } from './wholeRound.ts';

/** The cheapest menu price the model uses (root ale's base value); the "at least 1" rounding weighs most there. */
const PRICE_MIN = 9;
const maxRatio = (tip: (p: number) => number): number => {
  let m = 0;
  for (let p = PRICE_MIN; p <= 400; p++) m = Math.max(m, tip(p) / p);
  return m;
};
/** Share of guests in table groups big enough for a whole round (GUEST_GROUP_WEIGHTS: groups of 1, 2, 3). */
const roundShare = (): number => {
  const w = GUEST_GROUP_WEIGHTS as readonly number[];
  const guests = w.reduce((a, x, i) => a + x * (i + 1), 0);
  return w.reduce((a, x, i) => a + (i + 1 >= WHOLE_ROUND_MIN ? x * (i + 1) : 0), 0) / guests;
};
/** The balance model's menu per stage (balance.ts guestGoldPerHour): a new tavern pours root ale and roasts turnips, later every plain drink and dish. */
const stageMenu = (stage: Stage): string[] => (stage === 'new' ? [TAVERN_START_DRINK, 'roasted_turnip'] : [...DRINK_TYPES.map((d) => d.id), ...FIXED_FOOD_TYPES.map((f) => f.id)]);
/** The most the two tips add, as a share of guest coins (prices are at most the coins). No riddle while the menu has under RIDDLE_MIN_OFFERS things. */
function riddleRoundExtraShare(stage: Stage): number {
  const riddles = canRiddle(stageMenu(stage)) ? (1 / RIDDLE_EVERY) * maxRatio(riddleTip) : 0;
  return riddles + roundShare() * maxRatio(wholeRoundTip);
}

const guestsWallet = (stage: Stage, houseRaw?: number): { guests: number; total: number } => {
  const by = walletBySource(stage, undefined, houseRaw);
  return { guests: by.get('guests') ?? 0, total: [...by.values()].reduce((a, b) => a + b, 0) };
};

describe('2.13 riddles + the whole round: economy gates', () => {
  it('the worst extra is a small share of guest coins (under 10%); a new tavern (2 things on the menu) gets no riddles', () => {
    expect(riddleRoundExtraShare('new')).toBe(roundShare() * maxRatio(wholeRoundTip));
    for (const stage of STAGES) expect(riddleRoundExtraShare(stage)).toBeLessThan(0.1);
    expect(riddleRoundExtraShare('level3')).toBeGreaterThan(0);
  });
  for (const stage of STAGES) {
    it(`${stage}: the typical mixed hour with every riddle solved and every round made stays under the ceiling`, () => {
      const w = guestsWallet(stage);
      expect(walletGemsPerHour(stage) + w.guests * riddleRoundExtraShare(stage)).toBeLessThanOrEqual(gemsHourCeiling(stage));
    });
    it(`${stage}: the worst hour plus both tips on every focused sale stays under ${WORST_HOUR_MULT}x the ceiling`, () => {
      const best = guestGoldPerHour(stage, 0, 0, HOUSE_BONUS_BEST + REGULAR_FAV_GEMS).gold * TAVERN_ATTENTION_BY_STAGE[stage];
      expect(worstHour(stage).total + best * riddleRoundExtraShare(stage)).toBeLessThanOrEqual(gemsHourCeiling(stage) * WORST_HOUR_MULT);
    });
    it(`${stage}: guests stay under the wallet source gate with both tips at their worst`, () => {
      const w = guestsWallet(stage, HOUSE_BONUS_BEST + REGULAR_FAV_GEMS);
      const extra = w.guests * riddleRoundExtraShare(stage);
      expect((w.guests + extra) / (w.total + extra)).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
    });
  }
});
