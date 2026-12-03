// D-TR2 HOUSE CHEER + D-TR15 PACKED HOUSE MARKS + FULL-HOUSE PARTY (docs/ROADMAP.md WAVE D; research docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR2,
// docs/RESEARCH-MEDIA-GROWTOPIA.md 3). houseCheer.ts + packedHouse.ts. Every number a PROPOSAL (owner open). NO gems, gold or items from any of it:
// the gauge only shows and joins the night card, the marks give quest-like xp, the party is confetti (balanceFaucets.ts cheerAndPartyGems gate = 0).

/** Kill switch: the house cheer gauge (marks are still noted; the view and the night line hide). */
export const HOUSE_CHEER_ENABLED = true;
/** The gauge reads the last this many guests who left (a ring). */
export const CHEER_RING = 12;
/** The gauge never shows less than this (an empty or sad house rests at neutral; it never hurts). */
export const CHEER_FLOOR = 30;
/** The gauge's top (the capped upside). */
export const CHEER_MAX = 100;
/** From this value the house is 'warm' ... */
export const CHEER_WARM = 50;
/** ... and from this value 'roaring' (the OPEN sign glows). */
export const CHEER_ROARING = 80;

/** Kill switch: packed house marks and the full-house party. */
export const PACKED_HOUSE_ENABLED = true;
/** A full house only counts with at least this many table seats (a 1-stool tavern is not a party). */
export const PARTY_MIN_SEATS = 3;
/** Every table seat taken by a seated guest for this long (player in the tavern) = a full-house party. */
export const PARTY_HOLD_MS = 15_000;
/** After a party the next one waits at least this long. */
export const PARTY_REST_MS = 600_000;
/** A 'clean night' mark needs at least this many guests served in a night that ran to its end with nobody leaving unhappy. */
export const CLEAN_NIGHT_MIN_SERVED = 5;
