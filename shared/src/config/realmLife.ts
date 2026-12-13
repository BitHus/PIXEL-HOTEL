// ---------- LIVELY WORLDS first slice (docs/PLAN-LIVELY-WORLDS-4DEC.md 3; owner YES 4 Dec, LW-Q1..Q5) ----------
// Five kill switches, ON since 8 Dec (owner YES; tester SO2: safe). `?life=1` in the address turns all of them on for that page
// (realm/lifeFlags.ts lifeFlagsOf, read by client/src/api/lifeFlags.ts); `?life=0` forces them off.

/** LW1 MEADOW LIFE (butterflies, fireflies, dragonflies; later LW6 critters, LW9 road folk, LW10 looks). Draw only. */
export const REALM_LIFE_ENABLED = true;
/** LW3 DAILY WILD FINDS (realm/dailyFinds.ts): 3 seeded finds a UTC day, items only. */
export const DAILY_FINDS_ENABLED = true;
/** LW2 LAND JOBS: the daily quests with area 'land' (quests.json) join the pool on a gen 2 island. Inside dailyGemsMax, no new money. */
export const LAND_JOBS_ENABLED = true;
/** LW4 AREA SOUND (sound beds by where you stand). Sound only. */
export const AREA_SOUND_ENABLED = true;
/** LW7 SKY CLOCK + WEATHER (realm/sky.ts skyAt): the land sky follows the real local hour (owner YES 4 Dec; the night toggle overrides). Looks only. */
export const SKY_CLOCK_ENABLED = true;
/** A6 LAND CALM (owner 13 Dec "YOUR LAND without NPCs, much more attention", docs/PLAN-FIRST-HOUR-13DEC.md): the land's PEOPLE (LW9 road
 * folk: the carter, the angler and the tavern guests walking the road; realm/realmRoadFolk3d.ts). false = nobody on your land; the animals,
 * fireflies and fish stay (REALM_LIFE_ENABLED). `?life=1` still shows them for that page. Draw only: no quest, find, guide step or Book row reads them. */
export const REALM_FOLK_ENABLED = false;

// ---------- LW7 SKY CLOCK + WEATHER (realm/sky.ts; outdoors only, the indoor light rig never reads it; weather never hurts) ----------

/** The sky key points over the local day (hour 0..24, ascending): the colour key blends linearly from one point to the next and wraps
 * from the last point to the first one + 24 h. `light` = the daylight amount 0..1 at that key (night 0, noon 1). */
export const SKY_KEYS: readonly { h: number; key: 'night' | 'dawn' | 'day' | 'golden' | 'dusk'; light: number }[] = [
  { h: 4.5, key: 'night', light: 0 },
  { h: 6, key: 'dawn', light: 0.45 },
  { h: 8, key: 'day', light: 1 },
  { h: 16.5, key: 'day', light: 1 },
  { h: 18, key: 'golden', light: 0.75 },
  { h: 19.75, key: 'dusk', light: 0.3 },
  { h: 21.25, key: 'night', light: 0 },
];
/** The sun crosses the horizon at these local hours (elevation 0); it peaks halfway at SKY_SUN_MAX_DEG. */
export const SKY_SUNRISE_H = 6;
export const SKY_SUNSET_H = 20;
export const SKY_SUN_MAX_DEG = 60;
/** Weather changes per block of this many hours (24 must divide by it: blocks never straddle a day). */
export const WEATHER_BLOCK_H = 3;
/** OWNER OPEN (range 0.10 to 0.15): the seeded share of hour blocks that are wet (drizzle or rain) outside Midwinter. */
export const WEATHER_WET_SHARE = 0.12;
/** Of the wet blocks, this share is full rain (the rest drizzle). */
export const WEATHER_RAIN_OF_WET = 0.35;
/** OWNER OPEN: in the Midwinter season the share of hour blocks with snowfall (no rain then). */
export const WEATHER_SNOW_SHARE = 0.4;
/** Weather fades in / out over this many hours at a block edge where the next (or last) block differs. */
export const WEATHER_FADE_H = 0.25;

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
/** LW5 FIRST FIND: on a realm's first find day one find lies within this many columns (Chebyshev) of the home door, path-side if it can. */
export const DAILY_FINDS_FIRST_R = 10;
/** When no free column lies within DAILY_FINDS_FIRST_R, the first find may lie this many columns beyond the nearest free one (path-side room). */
export const DAILY_FINDS_FIRST_SLACK = 2;

// ---------- WA2 TODAY ON THE LAND + WA3 RARE CRITTER (docs/RESEARCH-WORLD-ACTIVITIES-4DEC.md F1 / A3; WA1 today's corner dropped by the owner 4 Dec) ----------

/** WA2: the 'Today on the land' card stays at least this long (ms; longer texts get readingMs); a tap keeps it, a swipe or a second tap closes it. */
export const LAND_TODAY_CARD_MS = 4000;
/** WA3: a rare critter lets the avatar stand near it this long (ms) before it leaves (time to look, or take a photo). */
export const RARE_CRITTER_STAY_MS = 2000;
/** OWNER OPEN: the share of 3 h weather blocks (per land) in which the rare critter of the sky is out at all; it shows near the avatar then. */
export const RARE_CRITTER_BLOCK_CHANCE = 0.5;
