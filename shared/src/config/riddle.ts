// 2.13 RIDDLE ORDERS and THE WHOLE ROUND (GP2, docs/PLAN-NEXT-SLICES.md 5, owner Q30: about 1 in 8 guests, a miss is served at the
// normal price, a hit pays +25%). riddle.ts + wholeRound.ts, data shared/data/riddleTags.json. Numbers not set by Q30 are PROPOSALS (OWNER OPEN).

/** Kill switch: guests sometimes order with a riddle (TavernWorld.riddles overrides it per step; older seeded rules tests run without them). */
export const RIDDLES_ENABLED = true;
/** Q30: about 1 guest in this many orders with a riddle (picked by the guest id, no rng). */
export const RIDDLE_EVERY = 8;
/** Q30: a guess that fits every clue pays this share of the price on top (rounded, at least 1), outside the house-bonus cap. */
export const RIDDLE_TIP_RATE = 0.25;
/** A riddle needs at least this many different things guests can order now. */
export const RIDDLE_MIN_OFFERS = 3;
/** A riddle never has more clues than this (an answer that needs more is not riddled). */
export const RIDDLE_MAX_CLUES = 3;
/** PROPOSAL: a riddle solved adds this much renown (on top of the order's own). */
export const RIDDLE_RENOWN = 2;

/** Kill switch: a table group served all at once raises a toast. */
export const WHOLE_ROUND_ENABLED = true;
/** PROPOSAL: a whole round needs a table group of at least this many guests (TRAY_MAX 3 can carry it in one trip). */
export const WHOLE_ROUND_MIN = 3;
/**
 * PROPOSAL: each member of a whole round adds this share of their price (rounded, at least 1), outside the house-bonus cap. 0 = renown only:
 * the EC3 gate (balanceRiddle.test) leaves the new-stage mixed hour 1.5 gems under its ceiling, so the round pays no gems until the owner says so.
 */
export const WHOLE_ROUND_TIP_RATE = 0;
/** PROPOSAL: each member of a whole round adds this much renown. */
export const WHOLE_ROUND_RENOWN = 3;
