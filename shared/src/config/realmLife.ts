// ---------- LIVELY WORLDS first slice (docs/PLAN-LIVELY-WORLDS-4DEC.md 3; owner YES 4 Dec, LW-Q1..Q5) ----------
// Four kill switches, all OFF until the tester pass and the owner's look. `?life=1` in the address turns all four on for that page
// (realm/lifeFlags.ts lifeFlagsOf, read by client/src/api/lifeFlags.ts); `?life=0` forces them off.

/** LW1 MEADOW LIFE (butterflies, fireflies, dragonflies; later LW6 critters, LW9 road folk, LW10 looks). Draw only. */
export const REALM_LIFE_ENABLED = false;
/** LW3 DAILY WILD FINDS (realm/dailyFinds.ts): 3 seeded finds a UTC day, items only. Flips only after the finds art passes the critic. */
export const DAILY_FINDS_ENABLED = false;
/** LW2 LAND JOBS: the daily quests with area 'land' (quests.json) join the pool on a gen 2 island. Inside dailyGemsMax, no new money. */
export const LAND_JOBS_ENABLED = false;
/** LW4 AREA SOUND (sound beds by where you stand). Sound only. */
export const AREA_SOUND_ENABLED = false;

// ---------- LW3 DAILY WILD FINDS (all OWNER OPEN, plan section 4) ----------

/** OWNER OPEN: finds a UTC day (of the island's fixed spot list). */
export const DAILY_FINDS_PER_DAY = 3;
/** Target size of an island's spot list (the seed places up to this many; a cramped island gets fewer, never under DAILY_FINDS_SPOTS_MIN). */
export const DAILY_FINDS_SPOTS = 24;
export const DAILY_FINDS_SPOTS_MIN = 12;
/** Spots in the list keep at least this many columns (Chebyshev) apart; the search relaxes it only on a cramped island. */
export const DAILY_FINDS_SPOT_SPACING = 8;
/** The finds of ONE day keep at least this many columns (Chebyshev) apart, so a day sends you to three places. */
export const DAILY_FINDS_DAY_SPACING = 12;
/** Spots stay this many columns away from the homestead, pond, shaft, field, claim and every site. */
export const DAILY_FINDS_CLEARANCE = 3;
/** OWNER OPEN: every Nth find ever taken (count 1-based) also gives a decor piece from the shuffled list (no repeats until it ends). */
export const DAILY_FINDS_DECOR_EVERY = 4;
/** A column within this many (Chebyshev) of a wild tree is a grove spot (a nest); next to sea or lake water, a beach spot (a crate). */
export const DAILY_FINDS_GROVE_RADIUS = 3;
