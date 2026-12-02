// ---------- WG1: trees in the realm (docs/PLAN-WORLD-GAMEPLAY.md 3.1; shared/src/realm/trees.ts, data shared/data/trees.json) ----------
// Chopping reuses the lakeside's woodcut numbers (config/lakeside.ts TREE_HITS, AXE_COOLDOWN_MS, TREE_WOOD_MIN/MAX; woodcut.ts fellRoll).
// The caps and the regrow time are held by the gates in shared/src/balanceWorld.ts (wood per hour <= the lakeside's, x1.5 with the cap full).

/** PROPOSAL (plan 3.1, owner may change): a felled WILD tree is a stump for this long, then stands again (only felledAt is saved). */
export const REALM_TREE_REGROW_MS = 20 * 60_000;
/** PROPOSAL: wild trees on one land at most (any land size): with REALM_TREE_REGROW_MS this keeps wild wood per hour under the lakeside's. */
export const REALM_WILD_TREE_MAX = 30;
/** PROPOSAL (plan said 40; the x1.5 gate holds it at 30): planted trees on one land at most. */
export const REALM_TREE_CAP = 30;
/** PROPOSAL (plan 2): the chance a felled WILD tree drops its sapling. */
export const REALM_SAPLING_WILD_CHANCE = 0.35;
/** A felled PLANTED tree is gone (the host is free again) and always gives this many saplings back ... */
export const REALM_SAPLING_BACK = 1;
/** ... plus one more by this chance (lineage = back + chance, gate <= 1.5, like the basic blocks). */
export const REALM_SAPLING_EXTRA_CHANCE = 0.1;
/** A planted tree is a SPROUT for this share of its kind's growMs, then YOUNG until grown (it is chopped only when grown). */
export const REALM_TREE_SPROUT_SHARE = 1 / 3;
/** A standing (young or grown) tree blocks its column this many cells above its host (a sprout or a stump: 1). */
export const REALM_TREE_HEIGHT = 2;
/** Two trunks are at least this far apart (Chebyshev, columns): never side by side, room for the canopies. */
export const REALM_TREE_SPACING = 2;
/** No wild tree this close (Chebyshev, columns) to the doorstep / spawn column. */
export const REALM_TREE_DOOR_CLEAR = 3;
/** No wild tree this close (blocks, from the pool's edge) to the surface lava pool. */
export const REALM_TREE_POOL_GAP = 2;
/** The home grove (inside the start land): centre this far from the doorstep, this many trees within `r`. */
export const REALM_HOME_GROVE = { dist: { min: 6, max: 8 }, trees: { min: 7, max: 9 }, r: 3 } as const;
/** The other groves (further out, show up as the land grows). */
export const REALM_OUTER_GROVES = { count: 3, dist: { min: 11, max: 24 }, trees: { min: 4, max: 6 }, r: 3 } as const;
/** Lone trees anywhere on the footprint (an accent, never an even scatter). */
export const REALM_LONE_TREES = 3;
/** Realm trees pay no gems (items only; plan 3.1 Money). A later gem source changes this and the balanceWorld gate. */
export const REALM_TREE_GEMS = 0;
