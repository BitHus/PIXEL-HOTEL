// M-C PICK FITTINGS: THE TOOL LADDER FED BY THE MINE (docs/RESEARCH-PIXELWORLDS-NETHER-FISH-MINE.md M-C; shared/src/pickUpgrades.ts,
// data shared/data/pickUpgrades.json). A forged pickaxe takes small fittings at the Forge: a bar or two plus a few MINE FINDS (fossil
// bone, crystal, the deep band blocks marble / quartz / obsidian). Each fitting has ONE effect on the special rocks the cave already
// has (crates and cracked walls need fewer hits, geodes fewer timed taps, a wider late beat); still ONE block per hit, never a gem.
// [OWNER OPEN: counts and effect sizes]

/** Kill switch: false = the Forge lists no pick fittings and owned ones do nothing. */
export const PICK_UPGRADES_ENABLED = true;
/** Every fitting asks between these many mine finds in all (never PW's 50). The gate test holds the data to it. */
export const PICK_UPGRADE_FINDS_MIN = 3;
export const PICK_UPGRADE_FINDS_MAX = 10;
/** Caps the gate test holds all fittings together to: hits taken off a crate / cracked wall, geode taps taken off, late beat (ms). */
export const PICK_UPGRADE_HITS_LESS_CAP = 2;
export const PICK_UPGRADE_TAPS_LESS_CAP = 1;
export const PICK_UPGRADE_LATE_CAP_MS = 100;
/** The gate: a perfect-rhythm bot with every fitting digs at most this much more ore per focused hour than with the same pickaxe bare. */
export const PICK_UPGRADE_ORE_GAIN_MAX = 0.05;
