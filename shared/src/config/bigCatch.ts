// L2e S3 THE BIG CATCH (owner L20, PLAN-NEXT-8DEC job 7; rules in shared/src/bigCatch.ts). Every number here is OWNER OPEN.

/** Kill switch: false = no meter, no event, no keepsake (the client also reads ?bigcatch=1 / 0). The server has its own flag PB_BIGCATCH. */
export const BIG_CATCH_ENABLED = false;
/** Fish landed in one UTC day (players + NPC anglers) that fill the meter. OWNER OPEN. */
export const BIG_CATCH_GOAL = 40;
/** The NPC anglers land one fish this often (a quiet day still fills: 40 x 30 min = 20 h after the day's offset). OWNER OPEN. */
export const BIG_CATCH_NPC_EVERY_MS = 30 * 60_000;
/** How long the Old One stays up once the meter is full (ms). Owner: 10 minutes. */
export const BIG_CATCH_EVENT_MS = 10 * 60_000;
/** The shared reel bar: full = landed. */
export const BIG_CATCH_BAR_FULL = 100;
/** Where the bar starts when the Old One rises. */
export const BIG_CATCH_BAR_START = 20;
/** One pull adds this much to the shared bar. OWNER OPEN. */
export const BIG_CATCH_PULL = 2;
/** The Old One pulls the bar back this much per second. OWNER OPEN. */
export const BIG_CATCH_DRAIN_PER_S = 5;
/** The NPC anglers reel this much per second (less than the drain: they never land it alone). OWNER OPEN. */
export const BIG_CATCH_NPC_REEL_PER_S = 1;
/** Pulls one player may add per second (the rest of a batch is dropped: abuse cap, server and solo alike). */
export const BIG_CATCH_PULLS_PER_S = 5;
/** Pulls in one event that count as taking part (the keepsake goes to everyone with at least this many once it is landed). OWNER OPEN. */
export const BIG_CATCH_MIN_PULLS = 5;
/** Fish one account may add to the shared meter per day (server abuse cap; the solo meter counts only the own fish anyway). OWNER OPEN. */
export const BIG_CATCH_FISH_PER_PLAYER_DAY = 12;
/** The keepsake (materials.json): the FIRST landing a player took part in gives it once; later landings only count (card line). OWNER OPEN. */
export const BIG_CATCH_KEEPSAKE = 'old_one_scale';
/** Event days remembered as claimed per save. */
export const BIG_CATCH_CLAIMED_KEEP = 14;
