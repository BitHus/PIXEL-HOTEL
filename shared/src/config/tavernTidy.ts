// D-TR4 + CL-1 WIPE-DOWN and D-TR6 HOUSE SIGNATURE (docs/ROADMAP.md WAVE D; docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR4, D-TR6).
// tableTidy.ts + signature.ts. Every number a PROPOSAL (owner open). Both pay RENOWN only: no gems, gold or items (balanceFaucets.ts
// tidyAndSignatureGems gate = 0). Crumbs are NEVER required: a seat with crumbs works as always, skipped crumbs fade and never pile up.

/** Kill switch: crumbs after a table guest leaves (and the wipe bonus). */
export const TIDY_ENABLED = true;
/** Crumbs fade by themselves after this long (ms): nothing ever piles up. */
export const TIDY_CRUMB_LIFE_MS = 5 * 60_000;
/** A wiped seat keeps its fresh mark this long (ms) for the next guest served there. */
export const TIDY_FRESH_LIFE_MS = 10 * 60_000;
/** At most this many crumb marks and fresh marks are kept (the oldest drop). */
export const TIDY_MAX_MARKS = 16;
/** Renown for the next guest served at a freshly wiped seat. */
export const TIDY_FRESH_RENOWN = 1;
/** One fresh-seat bonus per seat per this long (ms). */
export const TIDY_BONUS_GAP_MS = 20_000;
/** A tap within this many world px of crumbs wipes them (the avatar walks over first when farther than TIDY_REACH_PX). */
export const TIDY_TAP_PX = 28;
/** The avatar wipes crumbs within this many world px; walking past with a loaded tray wipes them too (a busy night is never a chore). */
export const TIDY_REACH_PX = 48;

/** Kill switch: the house signature dish. */
export const SIGNATURE_ENABLED = true;
/** A dish needs this many served (Player.seen 'served:<item>') before it can be the house signature. */
export const SIGNATURE_MIN_SERVED = 5;
/** Renown for every sale of the house signature (renown only). */
export const SIGNATURE_RENOWN = 1;
