// ROD UPGRADES FROM YOUR CATCHES (F-A, docs/RESEARCH-PIXELWORLDS-NETHER-FISH-MINE.md; shared/src/rodUpgrades.ts, data shared/data/rodUpgrades.json).
// A forged rod takes small fittings at the Forge: a bar, 3 to 5 caught fish of one kind and one fished-up thing. Each fitting has ONE
// effect the reel already knows (a longer strike window, a wider catch box, a slower-falling box); NONE changes the rank odds, so the
// gems of one catch never grow (the balance gate stays as it is). [OWNER OPEN: counts and effect sizes]

/** Kill switch: false = the Forge lists no fittings and owned fittings do nothing. */
export const ROD_UPGRADES_ENABLED = true;
/** Every fitting asks between these many fish (never PW's 50). The gate test holds the data to it. */
export const ROD_UPGRADE_FISH_MIN = 3;
export const ROD_UPGRADE_FISH_MAX = 5;
/** Caps the gate test holds all fittings of ONE rod to, together: strike window (ms), catch box (bar units), fall speed (factor floor). */
export const ROD_UPGRADE_STRIKE_CAP_MS = 250;
export const ROD_UPGRADE_BOX_CAP = 6;
export const ROD_UPGRADE_GRAVITY_FLOOR = 0.85;
