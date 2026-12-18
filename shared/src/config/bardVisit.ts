// A9 THE TRAVELLING BARD (MI-14 BARD'S CORNER; docs/IDEAS-14DEC.md A9). Rule: shared/src/bardVisit.ts. Every number is a PROPOSAL (nobody has played it).
// No money: the bard never pays or costs gems, gold or items; what he leaves is a tune for Bard's Beat (Player.seen 'bardtune:<id>').

/** Kill switch: the bard never comes in. */
export const BARD_VISIT_ENABLED = true;
/** One set: he plays this long (ms), then bows and walks out. */
export const BARD_SET_MS = 120_000;
/** He comes in only after the player has been in the tavern this long (ms), so a short pop-in never meets him. */
export const BARD_SETTLE_MS = 40_000;
/** After a FULL set he is on the road this long (ms). A set cut short (the player left) does not count: he comes back at the next settle. */
export const BARD_GAP_MS = 30 * 60_000;
/** He plays only for an audience: at least this many seated guests. */
export const BARD_MIN_SEATED = 1;
/** Rest between two rounds of his tune (beats). */
export const BARD_LOOP_REST_BEATS = 4;
/** Every this long (ms) a few guests near him tap along (look only). */
export const BARD_TAP_ALONG_MS = 7_000;
