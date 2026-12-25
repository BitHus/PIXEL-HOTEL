// A GROUP WITH A WISH (wishGroup.ts, data wishGroups.json; the owner's own idea, 25 Dec). PROPOSAL numbers.

/** Kill switch: no notes at the door. */
export const WISH_GROUP_ENABLED = true;
/** Guests in a group; they sit at one table. */
export const WISH_GROUP_SIZE = 3;
/** Renown once per visit, when all of them were served, on top of the normal renown per guest. No gems. */
export const WISH_GROUP_RENOWN = 30;
/** Orders served between the end of one group (or 'another time') and the next note. Counted in guests, never in time. */
export const WISH_GROUP_GAP_SERVED = 30;
/**
 * The three must all read on screen: seen from any of the eight sides no two of them stand closer than this share of a whole doll
 * (WISH_CLEAR_W beside each other or WISH_CLEAR_H above each other, in cells; the camera looks down at 30 degrees).
 */
export const WISH_CLEAR_MIN = 0.7;
export const WISH_CLEAR_W = 0.9;
export const WISH_CLEAR_H = 1.1;
/** A table at least this wide (px) has room to spread them: the card points at one when the hall has none. */
export const WISH_LONG_TABLE_W = 96;
/** How long a member waits before looking again when what they came for ran out (ms). */
export const WISH_GROUP_RETRY_MS = 2_000;
