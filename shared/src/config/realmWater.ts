// ---------- WG4 + WG5: water in the realm, the bucket, fishing any water (docs/PLAN-WORLD-GAMEPLAY.md 3.2 + 3.3) ----------
// No fluid sim: water never moves by itself (shared/src/realm/water.ts THE BASIN RULE). The fish tiers are data (shared/data/waterFish.json);
// the fish-per-hour gates are in shared/src/balanceWorld.ts (every tier <= the lakeside's).

/** A water column holds at most this many water cells (pour on water in a deeper hole). */
export const REALM_WATER_DEPTH_MAX = 3;
/** The basin and body flood fills stop here (a basin that needs more cells counts as open: a pour there leaks). */
export const REALM_WATER_FLOOD_CAP = 400;
/** PROPOSAL (plan 3.2): placed water SURFACE columns per land at the start size ... */
export const REALM_WATER_CAP_BASE = 64;
/** ... plus this many per land strip ... */
export const REALM_WATER_CAP_PER_STRIP = 32;
/** ... (a strip = this many more columns of land size) ... */
export const REALM_WATER_STRIP = 8;
/** ... at most this many. */
export const REALM_WATER_CAP_MAX = 256;
/** PROPOSAL (plan 3.2): one MADE body (no natural water in it) holds at most this many surface columns. */
export const REALM_WATER_BODY_MAX = 100;
/** The bucket carries this much water (1; a later barrel cart carries 8). */
export const REALM_BUCKET_CAP = 1;
/** BUCKET 18 DEC: a NATURAL body of at most this many surface columns (under REALM_FISH_MIN_SURFACE: too small for fish) is a PUDDLE: a
 * scoop really takes its top cell (saved as air in the chunk diff). Bigger natural water (the W6 pond, lakes, rivers, the sea), the
 * homestead well and anything on a protected plot never run out. */
export const REALM_PUDDLE_MAX = 5;
/** BIG-LAND-1b WATER FLOWS (owner 18 Dec, shared/src/realm/waterFlow.ts): a poured bucket on open gen 2 ground runs like a spring but is a
 * FINITE volume: it reaches this many blocks sideways (levels drop one per block, thinner at the edge) ... */
export const REALM_POUR_REACH = 4;
/** ... wets at most this many cells per bucket (the source not counted; a fall and its pool count too) ... */
export const REALM_POUR_CELL_CAP = 40;
/** ... and its thin edge dries by itself: every this many ms after the pour the reach drops one step ... */
export const REALM_POUR_DRY_MS = 30_000;
/** ... down to this (1 = the source and one thin ring: a small puddle patch that stays). A pour without a time (older saves) is settled. */
export const REALM_POUR_SETTLED_REACH = 1;
/** A flowing cell looks this many blocks ahead for the nearest drop-off and runs only that way (the Minecraft slope find: slant, not a plus). */
export const REALM_FLOW_SLOPE_FIND = 4;
/** Water pays nothing: no gems for pouring, scooping or fishing in the realm (fish keep their items and xp). */
export const REALM_WATER_GEMS = 0;
/** WG5: a body needs this many surface columns before fish live in it (smaller: "Too small to hold fish"). */
export const REALM_FISH_MIN_SURFACE = 6;
/** WG5: a cast from the body's bank reaches water within this many blocks (the W6 REALM_POND_CAST_REACH). */
export const REALM_WATER_CAST_REACH = 1.3;
/** 25 Dec WHERE YOU TAP: a line flies at most this many blocks; farther = you walk to a nearer bank, or it lands as far that way as it can. */
export const REALM_WATER_CAST_FAR = 6;
/** ... and to reach the tap you walk at most this many blocks when you already stand at the water. */
export const REALM_WATER_CAST_WALK = 14;
/** WG5: a cast cell stands at most this many blocks above the water's surface cell (a bank on a low hill still fishes). */
export const REALM_WATER_BANK_UP = 2;

// ---------- WG8: stocking a pond (shared/src/realm/pondStock.ts) ----------
/** A body holds one stocked KIND per this many surface columns ... */
export const REALM_STOCK_PER_SURFACE = 6;
/** ... at most this many kinds (RESEARCH-NEXT-BUILDS-3DEC Q2). Legendary fish and things never go in. Stock only leans the bite table. */
export const REALM_STOCK_KINDS_MAX = 6;

// ---------- WA4: the surroundings of a water body (shared/src/realm/waterBiome.ts) ----------
/** PROPOSAL: a bank class must hold at least this share of the bank and bed samples to name the water (else 'mixed'). */
export const WATER_BIOME_MIN_SHARE = 0.5;
/** PROPOSAL: this many standing trees within WATER_BIOME_TREE_R columns of the water's surface make it forest water. */
export const WATER_BIOME_FOREST_TREES = 3;
export const WATER_BIOME_TREE_R = 3;
/** PROPOSAL: a surface column with a solid block within this many cells above it is roofed; half the surface roofed = a cave pool (rock). */
export const WATER_BIOME_ROOF_UP = 4;
