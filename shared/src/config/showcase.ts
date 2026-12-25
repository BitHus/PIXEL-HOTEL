// C5 SHOWCASE PIECES (docs/PLAN-WAVE-C.md C5): the curio shelf and the best-catch plaque (shared/src/showcase.ts).

/** Extra tavern appeal of one showcase piece while it shows at least one thing (PROPOSAL, OWNER OPEN: it moves the guest rate). */
export const SHOWCASE_FILLED_APPEAL = 1;
/** At most this much appeal comes from filled showcase pieces in one room together (PROPOSAL, OWNER OPEN). */
export const SHOWCASE_APPEAL_MAX = 3;
/** A seated guest this many cells (BUILD_CELL) from a filled showcase piece may talk about it (npcLines.json `showcase`). */
export const SHOWCASE_TALK_CELLS = 4;
/** Of the table lines of such a guest, this share is about the showcase (PROPOSAL; words only, nothing pays). */
export const SHOWCASE_TALK_SHARE = 0.35;
/** CATCH WALL (25 Dec, sheet vangstwand): the mounted fish is `min` cells long at `minCm` and `max` cells (tail past the rim) at `maxCm`. The root of
 *  the length is used, so a mudfin of 8 or 18 cm already looks different while a sturgeon stays the biggest thing on the wall. */
export const TROPHY_LENGTH = { min: 0.45, max: 1.4, minCm: 5, maxCm: 200 } as const;
