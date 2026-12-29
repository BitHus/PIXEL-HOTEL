// STAGED DISCOVERY (owner 8 Dec "fewer things but more fun", docs/PLAN-NEXT-8DEC.md job 2): a NEW player sees the tavern, the castle square,
// their hotel room and going online; every other place and side feature arrives one at a time as a "New" card (shared/src/staging.ts, the
// ladder in shared/data/staging.json). Nothing is deleted: a locked thing is only hidden from the Menu, the Travel map and the guide.

/** Kill switch: false = everything open for everyone (the old game). The client also turns it off with ?stage=0 (e2e, testers). */
export const STAGING_ENABLED = true;

/** A3 (docs/PLAN-FIRST-HOUR-13DEC.md): at most ONE New card per this many ms (counted from the last card's Got it), so cards never flood
 * (it was up to 4 in 5 minutes). Device clock; staging.ts stageCardNow. OWNER OPEN: the length ("every few minutes"). */
export const STAGE_CARD_GAP_MS = 3 * 60_000;
/** Introductions only. Visiting the mine early and building a cellar have their own rules. */
export const MINE_CARD_RENOWN = 90;
export const CELLAR_SAVING_GEMS = 200;
/** A3: the first-steps guide holds New cards back (also while one of its steps is active, tester 22 Dec) until the first shift is done: this many orders served (= FIRST_GUESTS_PATIENT, the
 *  learning guests; tester 21 Dec: 'Town park' came in the middle of the first session at 1) and nobody at a table; after that they never starve. */
export const STAGE_CARD_AFTER_SERVED = 3;
/** T13B-8 (tester 13 Dec B): while the guide runs, a New card waits until the guide's current step has been on the card this long (played
 *  time), so a card never lands on the moment a step asks for a tap ("Your land" came with "Tap the barrel"). OWNER OPEN. */
export const STAGE_CARD_GUIDE_QUIET_MS = 20_000;
/** FH-B LAND CHAPTER (docs/PLAN-FIRST-HOUR-13DEC.md B1, owner 14 Dec "land via the garden door"): the tavern's garden door (in the kitchen's
 *  north wall) opens YOUR LAND for everyone, from the first hour; the guide fills the brew wait there. Kill switch: false = the door goes
 *  to the farm room again (only the ?world=one trial keeps the land door). The land's staged step still opens when the land is first
 *  entered (staging.ts 'used'), so its extras (finds, forage) stay hidden until then. */
export const LAND_DOOR_ENABLED = true;

/** Count harvest actions just as the harvest quests do, including folded history. */
export const MILL_HARVESTS = 10;
