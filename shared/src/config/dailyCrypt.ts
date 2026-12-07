// RT2 TODAY'S CRYPT (owner YES 7 Dec, docs/OWNER-DECISIONS.md L14; rules shared/src/dungeon/dailyRun.ts, twists shared/data/dailyTwists.json).
// One daily crypt run per UTC day: the same seed for every player, one twist shown at the door; the first clear of the day gives
// crypt shards toward fixed crypt decor (recipes.json). No streaks, nothing expires, no gems and no gold as the reward.

/** Kill switch: false = no Today's crypt choice at the door (getDailyCrypt says off, dungeonStart ignores the daily option). */
export const DAILY_CRYPT_ENABLED = true;
/** Crypt shards for the first clear of a UTC day (OWNER OPEN: placeholder). Later clears that day give none. */
export const DAILY_CRYPT_SHARDS = 1;
/** Mixed into the day number so the daily seed is not just the day (the same for every player; never secret, only stable). */
export const DAILY_CRYPT_SALT = 0x5eed_c7;
/** BALANCE GATE: a twist's enemy threat (sum of hp x damage per second) may be at most this times the same floor without it. */
export const DAILY_TWIST_THREAT_MAX = 1.4;
/** BALANCE GATE: extra loot rolls a twist may add per chest (items only; a twist never multiplies gold or gems). */
export const DAILY_TWIST_EXTRA_ROLLS_MAX = 1;
