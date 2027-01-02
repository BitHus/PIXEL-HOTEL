// RB2 JEWEL BLOCKS (docs/RESEARCH-RARE-BLOCKS-19DEC.md, shared/src/jewels.ts): the switch and the measured supply the gate test reads.

/**
 * OWNER OPEN (research 19 Dec, "one owner question"): true = a broken jewel block ALWAYS comes back whole (no gems, no seed); false = it
 * follows the plain LR1 ultra rare break table like every precious block (7% block back in a room). Default false: the owner has not decided.
 */
export const JEWELS_ALWAYS_COME_BACK = false;

/**
 * The supply of ONE keen day, measured by `npm run simulate:jewels` (tools/simulate-jewels.ts, 19 Dec): 30 min of cave mine (the perfect
 * bot, half bare / half steel pickaxe), 20 min of digging wild rock on a gen 2 island by hand, 10 min of felling lakeside trees. Work
 * blocks per FOUND agent seed = the splice harvest + the work seed replanted until it is gone. Re-measure after a supply change.
 */
export const JEWEL_SUPPLY_KEEN_DAY: Readonly<Record<string, number>> = {
  crystal: 19.5,
  gold_nugget: 4.63,
  diamond: 0.792,
  coal: 302,
  resin: 5.07,
  amber: 1.06,
  rime_seed: 7.08,
  gilt_seed: 1.92,
  // Live cinder (CINDER 19 Dec): only the rock under the vent counts (REALM_CINDER_REACH), so random digging finds 0.04 a day; digging that
  // pocket on purpose gives about 2.8 cinder ONCE per island (it never refills). No jewel uses ember blocks.
  cinder_seed: 0.04,
};
/** Work blocks per found agent seed (measured, see above): a rimed block is rare (2-3 a harvest), a gilded one ultra rare (1-2). */
export const JEWEL_WORK_PER_AGENT: Readonly<Record<string, number>> = { rime_seed: 3.9, gilt_seed: 2.38, cinder_seed: 2.38 };
/** The research targets (keen days): the first jewel after 3 to 5, all six after 14 to 21 (2 to 3 weeks). */
export const JEWEL_FIRST_DAYS = { min: 3, max: 5 } as const;
export const JEWEL_ALL_DAYS = { min: 14, max: 21 } as const;
/**
 * RB7 SEVENFOLD: the research target (keen days) for the legendary jewel: 4 to 6 weeks. Measured by `npm run simulate:jewels` (300 players,
 * 20 Dec): keen p10 32 / median 36 / p90 42 days, casual 56 / 62 / 70 (recipe: all six + a Hearthstar or Moonwell + 4 diamond + 80 gold
 * nugget + 40 crystal). The supply estimate (sevenfoldDays) must land inside this range too (jewels.test.ts gate).
 */
export const SEVENFOLD_DAYS = { min: 28, max: 42 } as const;

/**
 * RB10 CHASE ONE THING (docs/RESEARCH-COLLECT-20DEC.md step 1): the chase line ("Crystal 14 of 24") is said at most once in this time;
 * gains inside it wait and are said together with the newest count (a mine trip of crystals = one line, never a toast per crystal).
 */
export const CHASE_LINE_GAP_MS = 60_000;
