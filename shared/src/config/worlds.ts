// ---------- OWN WORLDS WITH A LOCK BLOCK (owner 23 Dec; vault spec 'Eigen werelden en wereldslot'; rules shared/src/worlds.ts) ----------

/** KILL SWITCH. Off = no world can be sought, entered, locked or named and the stall does not sell the lock; worlds already in a save stay in
 *  it untouched. OFF until the screens (package C) are in: a lock nobody can place must not be for sale. */
export const WORLDS_ENABLED = false;
/** The terrain generator of every own world that is not the home land (shared/src/realm/gen4/). A home land is never gen 4. */
export const REALM_GEN_WORLD = 4;
/** Columns per side of an own world (its footprint and its window). */
export const REALM_WORLD_SIZE = 64;
/** Locked worlds a player keeps at most (the home land and the one wild world not counted). */
export const WORLDS_KEPT_MAX = 3;
/** Spare world locks in the bag at most. */
export const WORLD_LOCK_SPARE_MAX = 1;
/** The block that locks a world, and its price in gems at the Chip & Chisel (= blocks.json baseValue x CATALOG_PRICE_MULT). */
export const WORLD_LOCK_ID = 'world_lock';
export const WORLD_LOCK_GEMS = 3000;
/** Wild worlds shown to choose from. */
export const WORLD_OFFERS = 3;
/** The most characters one own world may take in the save (JSON). A change that would grow past it is refused ('world_full'). */
export const WORLD_CHARS_MAX = 100_000;
/** The world's name: as long as a display name. */
export const WORLD_NAME_MAX = 16;
