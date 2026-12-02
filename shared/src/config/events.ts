// EVENTS (EV3-1 MIDWINTER LIGHTS, owner L4 + L5 3 Dec; docs/RESEARCH-EVENTS-3DEC.md, docs/OWNER-DECISIONS.md L5). All numbers PROPOSALS.
// Time is always passed in (UTC ms); nothing here reads a clock.

/** Kill switch: false = no Midwinter Lights at all (no season look, no card, no tasks, no festive recipe), whatever the date or a debug override. */
export const MIDWINTER_ENABLED = true;
/** The 2026 window: 15 Dec 2026 00:00 UTC (inclusive) to 5 Jan 2027 23:59 UTC (MIDWINTER_END_MS is the first ms AFTER it). */
export const MIDWINTER_START_MS = Date.UTC(2026, 11, 15, 0, 0, 0);
export const MIDWINTER_END_MS = Date.UTC(2027, 0, 6, 0, 0, 0);
/** The year printed on the limited pieces and in the Book ("Midwinter Lights 2026"). */
export const MIDWINTER_YEAR = 2026;
/** Task 1: guests served something warm (riddle tag 'warm': warm drinks and hot dishes). */
export const MIDWINTER_SERVE_GOAL = 5;
/** Task 2: lanterns lit in the realm near the doorstep. */
export const MIDWINTER_LANTERNS = 3;
/** How near (blocks, side reach on x and z) the feet must be to light a lantern. */
export const MIDWINTER_LANTERN_REACH = 2;
/** Task 3: pine boughs fetched (one per realm tree felled while the event runs; they also brew the festive drink). */
export const MIDWINTER_BOUGH_GOAL = 1;
/** Boughs a felled realm tree gives while the event runs. */
export const MIDWINTER_BOUGHS_PER_TREE = 1;
