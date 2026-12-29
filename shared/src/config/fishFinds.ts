// RARE FINDS OF THE WATER (owner 29 Dec 2026: 'now and then you get rare items, for which you buy fishing clothes or rods'; and one treasure 'you
// really see only 1 in 1000 casts'). Rolled when a catch is landed, in every water, the same for everyone: no counter, no mercy, no paid chance.
// What they buy: shared/data/fishTrades.json. Gate: balanceFishMarket.test.ts, fishFinds.test.ts.
/** The chance that a landed catch brings up a merrow scale with it, by the rank of the catch: a better rod or bait finds more of them. */
export const MERROW_SCALE_CHANCE = { common: 0.025, rare: 0.06, ultra_rare: 0.15, legendary: 1 } as const;
/** The Drowned Star: one landed catch in a thousand, whatever the catch, the rod and the bait. */
export const DROWNED_STAR_CHANCE = 1 / 1000;
