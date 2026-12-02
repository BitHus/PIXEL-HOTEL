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
/** Grip radius by prize rank (research: 0.55 / 0.45 / 0.35 / 0.28 cell): the claw centre inside it grabs, and a grab ALWAYS holds. */
export const CLAW_GRIP_R = { common: 0.55, rare: 0.45, ultra_rare: 0.35, legendary: 0.28 } as const;
/** After CLAW_HELP_AFTER misses on the same prize its grip radius grows by CLAW_HELP_R (said in the panel). */
export const CLAW_HELP_AFTER = 2;
export const CLAW_HELP_R = 0.05;
/** A neighbour whose centre is within this of the claw centre touches a prong: the grab is "blocked" (a near miss). */
export const CLAW_BLOCK_R = 0.35;
/** Near miss: the claw centre within CLAW_NEAR_MULT x the grip radius closes on the edge and slides the prize CLAW_NUDGE toward the chute. */
export const CLAW_NEAR_MULT = 1.5;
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
