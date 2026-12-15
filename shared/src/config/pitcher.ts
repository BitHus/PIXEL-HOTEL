// D22 BUSY NIGHT SERVING (ROADMAP D22, IDEAS TCH14 + F-TR6): the pitcher round and the big tray. pitcher.ts holds the rules.
// Neither pays anything extra: every mug keeps its own price and tips; they only save the waiter time on a busy night.

/** Kill switch: one pour fills a pitcher for a whole table that ordered the same drink. */
export const PITCHER_ENABLED = true;
/** A pitcher needs a table group of at least this many guests who all ordered the same drink (groups are at most 3 now). */
export const PITCHER_MIN = 3;
/** The tavern renown rank that unlocks the pitcher (rank 2 'Warm stop', 600 renown: well past the first hour and the guide). */
export const PITCHER_RANK = 2;
/** The tavern renown rank that unlocks the big tray (rank 3 'Busy house', 1,500 renown). */
export const BIG_TRAY_RANK = 3;
/** The big tray holds this many mugs or dishes (TRAY_MAX 3 before; the Steady hands skill still gives +1 before the rank, never past this). */
export const BIG_TRAY_MAX = 5;
