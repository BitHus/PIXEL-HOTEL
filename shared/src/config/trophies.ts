// TP1 TROPHIES (docs/PLAN-TROPHIES-4DEC.md): a trophy decor piece for every full collection set (shared/src/trophies.ts, shared/data/trophies.json).

/** Kill switch: false hides the Book's Trophies tab and refuses claims (owner has not seen it yet). The page URL ?trophies=1 turns it on (client/src/api/trophyFlag.ts). Owned pieces keep drawing. */
export const TROPHIES_ENABLED = false;
/** The trophies taken for the Bronze and Silver Pocket Barrel; the Golden one needs every OPEN set (trophies.json barrels `need: 'all'`). */
export const TROPHY_BARREL_STEPS = [5, 10] as const;
