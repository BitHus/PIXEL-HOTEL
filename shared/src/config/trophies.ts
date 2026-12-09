// TP1 TROPHIES (docs/PLAN-TROPHIES-4DEC.md): a trophy decor piece for every full collection set (shared/src/trophies.ts, shared/data/trophies.json).

/** Kill switch: false hides the Book's Trophies tab and refuses claims. ON since the owner's 9 Dec "trophies may go on"; ?trophies=0 turns it off for a page (client/src/api/trophyFlag.ts). Owned pieces keep drawing. A staged save also waits for the 'trophies' ladder step (staging.json). */
export const TROPHIES_ENABLED = true;
/** The trophies taken for the Bronze and Silver Pocket Barrel; the Golden one needs every OPEN set (trophies.json barrels `need: 'all'`). */
export const TROPHY_BARREL_STEPS = [5, 10] as const;
