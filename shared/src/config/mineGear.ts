// M-E MINE GEAR (docs/RESEARCH-PIXELWORLDS-NETHER-FISH-MINE.md M-E; shared/src/mineGear.ts, data shared/data/mineGear.json). Three
// pieces of CLOTHING made at the Forge from a bar and a few MINE FINDS (bone, crystal, the deep band blocks). Worn in the mine, each
// has ONE small safety or sight effect: rare blocks glint farther, cave-ins and gas hurt less, a cracking floor holds longer. Crafted
// only: never in a pack, never at the tailor; never a gem, gold or a multiplier on any amount. [OWNER OPEN: counts and effect sizes]

/** Kill switch: false = the Forge lists no mine gear and worn pieces do nothing (they stay clothes). */
export const MINE_GEAR_ENABLED = true;
/** Every piece asks between these many mine finds in all (like the pick fittings). The data test holds the data to it. */
export const MINE_GEAR_FINDS_MIN = 3;
export const MINE_GEAR_FINDS_MAX = 10;
/** Caps the data test holds all pieces together to: extra glint blocks, cave-in / gas damage taken off, extra crack tell (ms). */
export const MINE_GEAR_GLINT_CAP = 1;
export const MINE_GEAR_HAZARD_LESS_CAP = 1;
export const MINE_GEAR_TELL_CAP_MS = 300;
/** The gate: a bot wearing every piece digs at most this much more ore per focused hour than bare (the pick fittings' gate). */
export const MINE_GEAR_ORE_GAIN_MAX = 0.05;
