// WELCOME BACK CARD (PLAN-BUILD-ORDER 2.4, RESEARCH-DEEP-EVENTS-SOCIAL EE1; shared/src/awaySummary.ts). A warm "while you were away" card.
/** The card shows only after a gap of at least this long since the game was last open (ms). */
export const AWAY_MIN_GAP_MS = 2 * 3_600_000;
/** At most this many lines on the card (the rest are left out; nothing is lost, it all waits where it was). */
export const AWAY_MAX_LINES = 6;
/** Kill switch: false = no card. */
export const AWAY_CARD_ENABLED = true;
// COMING HOME (23 Dec, homecoming.ts): the frog's greeting on the same card.
/** At most this many pictures of what is ready. */
export const HOMECOMING_MAX_TILES = 3;
/** Away at least this long (a night): the frog greets you also when nothing is ready (ms). */
export const HOMECOMING_NIGHT_MS = 8 * 3_600_000;
/** Away at least this long: he tells in two lines where you were (ms). */
export const HOMECOMING_LONG_MS = 7 * 86_400_000;
