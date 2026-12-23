// GUEST RAMP (spec 21 Dec, vault 'Spelbalans en economie' Gasten-aanloop): the tavern grows in visible steps (renown rank, level, seats) and never
// holds more open orders than the player can handle in that phase. All numbers here; shared/src/guestRamp.ts holds the rules.

/** Kill switch: false = the rules of before (limit by level, one interval, groups 1-3, no breather). */
export const GUEST_RAMP_ENABLED = true;
/** Guest limit once three guests were served (before that: GUEST_RAMP_FIRST). */
export const GUEST_RAMP_START = 2;
/** Guest limit while the tavern is still learning (fewer than FIRST_GUESTS_PATIENT served). PACE 23 Dec: 1 -> 2, the second walks in while the first drinks
 *  (the breather GUEST_OPEN_MAX still allows ONE open order at a time). */
export const GUEST_RAMP_FIRST = 2;
/** Levels that each add one guest to the limit. */
export const GUEST_RAMP_LEVELS: readonly number[] = [4, 7, 10];
/** PACE 23 Dec: rank 0 60 -> 45 s (one guest at a time; rank 1 brings pairs, so it still brings more guests per hour).
 * The base arrival interval by renown rank 0 / 1 / 2+ (ms, divided by the appeal factor like GUEST_BASE_INTERVAL_MS). */
export const GUEST_RAMP_INTERVAL_MS: readonly number[] = [45_000, 50_000, 45_000];
/** The biggest group (alone / pair / three) by renown rank 0 / 1 / 2+. The roll stays ONE roll; the result is clamped. */
export const GUEST_RAMP_GROUP_MAX: readonly number[] = [1, 2, 3];
/** The breather: no new group while this many guests have not started eating yet, by rank 0 / 1 / 2 (rank 3+: no limit). */
export const GUEST_OPEN_MAX: readonly number[] = [1, 2, 3];
/** During a tavern night the breather is this much wider. */
export const NIGHT_OPEN_PLUS = 1;
/** The bell rings only from this renown rank. */
export const NIGHT_MIN_RANK = 1;
/** A dawdler (a guest who used to refuse the price) orders this much later than others: min and max extra ms (deterministic by guest id). */
export const GUEST_DAWDLE_MS: readonly [number, number] = [6_000, 10_000];
/** What a dawdler says on sitting down. */
export const GUEST_DAWDLE_LINE = 'Hm, what shall I have...';
/** A dawdler is a guest with a price tolerance under this. */
export const GUEST_DAWDLE_BELOW = 1.0;
/** After the clock waited at 0 (no menu, breather) it restarts at this, so a new guest is seen walking up (ms). */
export const GUEST_LEAD_MS = 8_000;
/** New guests start walking this far below the door (px) and come in without ever standing in a column outside. */
export const GUEST_APPROACH_PX = 96;
