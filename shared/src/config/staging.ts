// STAGED DISCOVERY (owner 8 Dec "fewer things but more fun", docs/PLAN-NEXT-8DEC.md job 2): a NEW player sees the tavern, the castle square,
// their hotel room and going online; every other place and side feature arrives one at a time as a "New" card (shared/src/staging.ts, the
// ladder in shared/data/staging.json). Nothing is deleted: a locked thing is only hidden from the Menu, the Travel map and the guide.

/** Kill switch: false = everything open for everyone (the old game). The client also turns it off with ?stage=0 (e2e, testers). */
export const STAGING_ENABLED = true;

/** A3 (docs/PLAN-FIRST-HOUR-13DEC.md): at most ONE New card per this many ms (counted from the last card's Got it), so cards never flood
 * (it was up to 4 in 5 minutes). Device clock; staging.ts stageCardNow. OWNER OPEN: the length ("every few minutes"). */
export const STAGE_CARD_GAP_MS = 3 * 60_000;
/** A3: the first-steps guide holds New cards back only until this many orders were served (the first pour); after that they never starve. */
export const STAGE_CARD_AFTER_SERVED = 1;
