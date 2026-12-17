// ---------- CRYPT COUNTED CACHES + MINE FLOOR TALLY (RESEARCH-PIXELWORLDS-NETHER-FISH-MINE C-A / M-A, RESEARCH-PW-NETHERWORLD NW1) ----------
// Rules: shared/src/dungeon/caches.ts (crypt) and shared/src/dungeon/mineTally.ts (mine caves). Optional run fields only (no SAVE bump):
// a run or floor started with the switch off, an older saved run, the dig mine and the simulation's 'before' columns play as before.
// Every number below is a PROPOSAL (OWNER OPEN).

/** Kill switch: false = new crypt life runs count no caches and keep nothing of them on death. */
export const CACHES_ENABLED = true;

/** Kill switch: false = new cave floors count no veins and pay no tally bonus. */
export const MINE_TALLY_ENABLED = true;

/**
 * The sure bonus of a cave floor whose veins were all cleared, paid once when the player goes on through the ladder (deeper or out).
 * NEVER gems, never ore (the mine's ore gate stays what it measures): a bar by depth (first matching row, `upTo` inclusive).
 */
export const MINE_TALLY_BONUS: readonly { readonly upTo: number; readonly item: string; readonly qty: number }[] = [
  { upTo: 3, item: 'copper_bar', qty: 1 },
  { upTo: 10, item: 'iron_bar', qty: 1 },
];
