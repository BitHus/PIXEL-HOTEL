// D-TR11 + PW10 BOOK COUNTS + FIELD NOTES and D-TR7 TAVERN CALENDAR WALL (3 Dec). Display only: no gems, gold, xp or items. PROPOSALS.

/** A Book entry earns a cosmetic stamp when its headline count (killed / caught / served / found) reaches a step: bronze, silver, gold. */
export const BOOK_STAMP_STEPS: readonly [number, number, number] = [10, 50, 200];
/** The tavern calendar wall shows this many weeks (this week first). */
export const CALENDAR_WEEKS = 2;

// LW13 BOOK OF THE LAND (shared/src/bookLand.ts).
/** A weather counts as SEEN on the land only when it is at least this strong (0..1; the fade at a block edge is not a sighting). Clear sky is seen at once. */
export const LAND_WEATHER_SEEN_MIN = 0.25;
/** The device's sightings list never holds more entries than this (the list is the fixed critter + weather kinds; a guard against junk). */
export const LAND_SIGHTINGS_MAX = 32;
/** The client looks for new sightings (critters in view, the weather) this often. */
export const LAND_SIGHTINGS_CHECK_MS = 2000;
