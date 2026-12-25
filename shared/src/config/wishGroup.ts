// A GROUP WITH A WISH (wishGroup.ts, data wishGroups.json; the owner's own idea, 25 Dec). PROPOSAL numbers.

/** Kill switch: no notes at the door. */
export const WISH_GROUP_ENABLED = true;
/** Guests in a group; they sit at one table. */
export const WISH_GROUP_SIZE = 3;
/** Renown once per visit, when all of them were served, on top of the normal renown per guest. No gems. */
export const WISH_GROUP_RENOWN = 30;
/** Orders served between the end of one group (or 'another time') and the next note. Counted in guests, never in time. */
export const WISH_GROUP_GAP_SERVED = 30;
/** How long a member waits before looking again when what they came for ran out (ms). */
export const WISH_GROUP_RETRY_MS = 2_000;
