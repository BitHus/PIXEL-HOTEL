// F1 THE TAVERN CLAW (owner 1 Dec, OWNER-DECISIONS Q49-50 + 60-63; numbers from docs/RESEARCH-FUN-MINIGAMES.md, PROPOSALS to try).
// Every length is in CELLS of the claw case (1 cell = 32 px in the research), not world px.

/** Kill switch: false hides the claw panel and refuses tries (like ROOM_DROPS_ENABLED). */
export const CLAW_ENABLED = true;
/** The case floor: CLAW_CASE_W cells wide (x, left to right) and CLAW_CASE_D cells deep (z, back 0 to front). */
export const CLAW_CASE_W = 5;
export const CLAW_CASE_D = 3;
/** The prize chute: a round hole in the front-left corner; a prize nudged inside CLAW_CHUTE_R of its centre falls in (won). */
export const CLAW_CHUTE = { x: 0.6, z: 2.4 } as const;
export const CLAW_CHUTE_R = 0.5;
// F1b SKILL TRY (owner 4 Dec "much too easy, no game element"): a try is 3 timed presses on a MOVING claw (claw.ts clawLanding). OWNER OPEN: every
// number below; tuned so a decent player (timing spread 70 ms) wins about 1 in 3 and a sharp one (15 ms) most tries (claw.test.ts skill gate).
/** Stage 1: the claw runs left to right and back along the rail at this speed (cells per second) until you press STOP. */
export const CLAW_SWEEP_X = 3.0;
/** Stage 2: then it runs back to front and back at this speed until you press STOP. */
export const CLAW_SWEEP_Z = 2.2;
/** Stage 3: the stop sets the claw head SWINGING front-back: amplitude (cells), period (ms) and a slow decay (ms); press DROP when it hangs straight. */
export const CLAW_SWING_A = 0.35;
export const CLAW_SWING_MS = 1000;
export const CLAW_SWING_TAU_MS = 6000;
/** A stage that waits this long stops (or drops) by itself. */
export const CLAW_STAGE_MAX_MS = 9000;
/** Prong reach by rank (cells): the landing point within it closes ON the prize; the grip = 1 - distance / reach (0..1, the grip meter). */
export const CLAW_REACH_R = { common: 0.55, rare: 0.5, ultra_rare: 0.45, legendary: 0.42 } as const;
/** Prize weight by rank: the grip needed to HOLD it all the way to the chute (below = it slips on the way up). Win radius = reach x (1 - hold). */
export const CLAW_HOLD = { common: 0.55, rare: 0.65, ultra_rare: 0.74, legendary: 0.8 } as const;
/** A neighbour whose centre is within this of the landing point is under a prong: the grip is multiplied by CLAW_BLOCK_GRIP. */
export const CLAW_BLOCK_R = 0.35;
export const CLAW_BLOCK_GRIP = 0.6;
/** After CLAW_HELP_AFTER misses on the same prize the claw grips it CLAW_HELP_GRIP better (its win ring grows; said in the panel). */
export const CLAW_HELP_AFTER = 2;
export const CLAW_HELP_GRIP = 0.08;
/** A prize that slips (or a prong edge within CLAW_NEAR_MULT x the reach) slides CLAW_NUDGE toward the chute; into the chute = won. */
export const CLAW_NEAR_MULT = 1.4;
export const CLAW_NUDGE = 0.25;
/** The daily pile: how many prizes of each rank (research: 3 / 2 / 1); the SPECIAL pile adds legendary prizes. */
export const CLAW_PILE_MIX = { common: 3, rare: 2, ultra_rare: 1, legendary: 0 } as const;
export const CLAW_SPECIAL_LEGENDARY = 1;
/** The Book milestone that opens the special pile: this many DIFFERENT claw prizes in the Book. */
export const CLAW_SPECIAL_AFTER_FINDS = 8;
/** Prizes lie at least this far apart (centre to centre) and this far from the walls when the pile is laid out. */
export const CLAW_PILE_GAP = 0.8;
export const CLAW_PILE_MARGIN = 0.4;
/** Free tries a day (owner Q49), then EXTRA free tries (Q87: no token wallet; the saved field stays named tokens = bonus tries). */
export const CLAW_FREE_PER_DAY = 3;
/** Tavern tokens never expire; at most this many are kept (research, owner Q63). */
export const CLAW_TOKEN_CAP = 20;
/** Tokens earned: per night card (a night that served at least one guest), per commission handed in, per renown rank collected. */
export const CLAW_TOKENS_NIGHT = 1;
export const CLAW_TOKENS_COMMISSION = 1;
export const CLAW_TOKENS_RANK = 1;
