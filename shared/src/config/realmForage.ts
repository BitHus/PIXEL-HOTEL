// ---------- G6 WILD PATCHES (shared/src/realm/forage.ts, data shared/data/forage.json) ----------
// Calm second collect loop on the gen 2 island: a few fixed forage spots outside the claim that regrow in real time. Items only, never gems
// or gold. The regrow time is held by balanceRealm.test.ts (value per hour under half of mixed play).

/** PROPOSAL: forage spots on one gen 2 island (6..8, the seed picks the count in this range). */
export const FORAGE_SPOTS_MIN = 6;
export const FORAGE_SPOTS_MAX = 8;
/** PROPOSAL: a picked spot is bare for this long (real time, also while the game is closed), then grows its patch again. */
export const FORAGE_REGROW_MS = 180 * 60_000;
/** Spots keep at least this many columns (Chebyshev) between each other; the search relaxes it only when the island is cramped. */
export const FORAGE_SPACING = 8;
/** Spots stay this many columns away from the homestead, pond, shaft, field and every site. */
export const FORAGE_CLEARANCE = 2;
