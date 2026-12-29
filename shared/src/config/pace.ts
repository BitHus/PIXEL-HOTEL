// PACE (blind playtest 23 Dec: "the tavern is mostly waiting"): a NEW tavern always has something small to do. Every number of it lives here; the
// rules are firstBrew.ts (the first brews are short), secondTable.ts (the first goal), guestRamp.ts (guests) and quietJobs.ts (jobs between guests).

/** How long the first root ales of a new save take at most (ms): 1, 2, 4, 6 min, then their normal 8 (28 Dec: it was 1, 4 and at once 8). */
export const FIRST_BREW_MS: readonly number[] = [60_000, 120_000, 240_000, 360_000];
/** Player.seen key that counts them. */
export const FIRST_BREW_KEY = 'pace:first_brew';
/** A new player's first turnip can be picked before the first brew finishes. */
export const FIRST_TURNIP_MS = 45_000;
/** The mugs on the first tap of a new game (was a full brew of 7): the short first brew brings the next ones within minutes. */
export const TAVERN_START_MUGS = 4;

/** The arrival interval while the tavern is still learning (ms, before appeal). */
export const GUEST_LEARN_INTERVAL_MS = 25_000;
/** An EMPTY tavern at rank 0 with something to serve never waits longer than this for the next guest (ms, the walk-up comes on top). */
export const GUEST_EMPTY_WAIT_MS = 8_000;

/** The second-table goal opens after this many guests served. */
export const SECOND_TABLE_AFTER_SERVED = 3;
/** Renown for the second table, once per save (renown only: no gems, gold or items). */
export const SECOND_TABLE_RENOWN = 10;
/** Player.seen key: count 0 = the goal is open, 1 = reached. */
export const SECOND_TABLE_KEY = 'pace:second_table';

/** The hall fire burns down from full to low in this time (ms); feeding it makes it full again. Looks only: it never goes out. */
export const HEARTH_BURN_MS = 210_000;
/** The lowest the fire burns by itself (0..1). */
export const HEARTH_LOW = 0.4;
/** Under this the fire asks for a log (the quiet job). */
export const HEARTH_ASK = 0.6;
/** How full the fire is when a session starts (it wants a log after about a minute). */
export const HEARTH_START = 0.8;
/** Coming home this long after the last log (ms): the fire has sunk to embers and you light it again. Never while you play. */
export const HEARTH_EMBER_AFTER_MS = 30 * 60_000;
/** How high the embers burn (0..1), and how long they take to wake by themselves to HEARTH_LOW when nobody lights them (never a penalty). */
export const HEARTH_EMBER = 0.12;
export const HEARTH_EMBER_WAKE_MS = 120_000;

/** Renown panel prompts for existing activities. Neither action needs to wait for the prompt. */
export const SIGNATURE_GOAL_RENOWN = 760;
export const PARTY_GOAL_RENOWN = 1000;
