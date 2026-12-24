// MORE MONSTERS (24 Dec, Bouwlijst 68; design sheets 'Crypt 4' and 'Mijn 3'): five kinds, each asking its own answer.
// Rules: dungeon/moreMobs.ts. Only a run STARTED with the switch has them (run.mobs2 in the crypt, run.critters in the mine), so an older
// saved run plays on as it was. In the crypt enemies are converted, never added. Their hp, hit, speed and xp stand in config/dungeon.ts.

/** Kill switches: false = no new run gets the crypt's / the mine's new kinds. */
export const MORE_MOBS_CRYPT_ENABLED = true;
export const MORE_MOBS_MINE_ENABLED = true;

// ---- LID WARDEN (crypt): a grave lid as a shield. A blow from the front glances off; go round it (a roll), or hit while it strikes.
/** The arc in front of it the lid covers (degrees), and how fast it turns after you (degrees per second): a roll past it gets behind. */
export const LID_GUARD_ARC_DEG = 150;
export const LID_TURN_DEG_S = 120;
/** A finisher knocks the lid aside this long (ms), so holding the button still wins, only slower. */
export const LID_BROKEN_MS = 1500;
export const LID_WARDENS_PER_FLOOR: readonly number[] = [0, 1, 1];

// ---- BELL KEEPER (crypt): weak by itself; it rings and one sleeping room comes for you. Reach it before the bell sounds.
/** Its ring takes this long: a finisher breaks it off, felling it ends it. After a broken ring it waits BELL_RETRY_MS. */
export const BELL_RING_MS = 1800;
export const BELL_RETRY_MS = 2500;
/** It rings when it sees you this near (px); the nearest sleeping pack within BELL_HEAR_PX wakes. Once per keeper. */
export const BELL_SEE_PX = 192;
export const BELL_HEAR_PX = 480;
export const BELL_KEEPERS_PER_FLOOR: readonly number[] = [0, 1, 1];

// ---- PEBBLE MITE (mine): a rock like any other until you come close; then it runs off with a piece of ore.
export const MITE_WAKE_PX = 44;
/** It runs this long (ms), then digs itself in and is gone. */
export const MITE_RUN_MS = 6000;
/** What it carries: iron from this depth on, copper above it. Always one. */
export const MITE_IRON_FROM_DEPTH = 5;

// ---- ROCK WORM (mine): under the floor nothing can hit it. The earth bulges where you stood: step off, then strike while it is up.
export const WORM_STRIKE_PX = 80;
export const WORM_HIT_PX = 28;
/** The last part of its wind-up the bulge stands still on the spot (ms). */
export const WORM_SETTLE_MS = 500;
export const WORM_UP_MS = 2200;
/** It bit into nothing: it is stuck longer. */
export const WORM_UP_MISS_MS = 3200;

// ---- GLINT BEETLE (mine): harmless. Follow it: it walks to the nearest rich vein and sits there.
/** It walks on only while you are this near (px), else it waits for you. */
export const BEETLE_LEAD_PX = 128;
export const BEETLE_CHANCE = 0.4;
export const BEETLE_FROM_DEPTH = 2;

/** The mine's mites and worms take the place of slimes and bats: from these depths, and at most this share of a floor's mobs. */
export const MITE_FROM_DEPTH = 2;
export const WORM_FROM_DEPTH = 3;
export const MINE_MORE_MOBS_SHARE = 0.5;
