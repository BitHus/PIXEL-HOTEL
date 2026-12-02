// WELCOME BACK CARD (PLAN-BUILD-ORDER 2.4, RESEARCH-DEEP-EVENTS-SOCIAL EE1; shared/src/awaySummary.ts). A warm "while you were away" card.
/** The card shows only after a gap of at least this long since the game was last open (ms). */
export const AWAY_MIN_GAP_MS = 2 * 3_600_000;
/** At most this many lines on the card (the rest are left out; nothing is lost, it all waits where it was). */
export const AWAY_MAX_LINES = 6;
/** Kill switch: false = no card. */
export const AWAY_CARD_ENABLED = true;
