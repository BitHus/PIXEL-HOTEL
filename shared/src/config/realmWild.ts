// ---------- BIG-LAND-4 SLICE 1 WILD FINDS (shared/src/realm/wildFinds.ts, data shared/data/wildFinds.json) ----------
// Natural build pieces by biome on the gen 2 land: punch one and it pops as a block item. Items only, never gems or gold, no counter.

/** Wild find spots on one gen 2 island at most (the seed places them; a cramped island has fewer). */
export const WILD_FINDS_MAX = 90;
/** Spots keep at least this many columns (Chebyshev) between each other. */
export const WILD_FINDS_SPACING = 3;
/** No spot within this many columns (Euclid) of the home door: the yard stays the player's. */
export const WILD_FINDS_DOOR_GAP = 11;
/** Spots stay this many columns away from the homestead, pond, shaft, field, the claim and every site. */
export const WILD_FINDS_CLEARANCE = 2;
/** A taken find grows back after this long (real time, also while the game is closed). */
export const WILD_FINDS_REGROW_MS = 6 * 60 * 60_000;
/** THE MUSHROOM RING: its radius in columns (the mushrooms stand on the circle, the middle is free to stand in). */
export const WILD_RING_R = 2;
/** The ring keeps this far (Euclid) from the home door. */
export const WILD_RING_DOOR_GAP = 14;
