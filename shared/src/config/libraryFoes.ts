// LIBRARY FOES (28 Dec; the owner approved the models): two kinds out of the crypt's library. Rules: dungeon/libraryFoes.ts (who becomes one,
// how they move) and dungeon/foeMoves.ts (their blows, as variants of the bat's dive and the slime's leap). Only a run STARTED with the switch
// has them (run.library, with fight2 and foeMoves), so an older saved run plays on as it was. Enemies are converted, never added.
// Their hp, hit, speed and xp stand in config/dungeon.ts.

/** Kill switch: false = no new run gets them. */
export const LIBRARY_FOES_ENABLED = true;

// ---- BITING BOOK: it flutters round you and snaps along a short line, twice when the first one missed. It stops where it bites (a bat flies
//      on). Safe place: a step across its line, and again; after the second miss it lies open.
/** The ring it circles you on while it rests (px, to your middle). Never nearer than the strike reach, so you still have to walk up to it. */
export const BOOK_RING_PX = 60;
/** It snaps from this near with a free line, this far past where you stood, this fast (px per s), and hurts this near its line. */
export const BOOK_BITE_RANGE_PX = 84;
export const BOOK_BITE_PAST_PX = 14;
export const BOOK_BITE_SPEED_PX_S = 260;
export const BOOK_BITE_HIT_PX = 15;
/** The wind-up of the second snap (ms). */
export const BOOK_BITES_MS: readonly number[] = [800];
export const BITE_BOOKS_PER_FLOOR: readonly number[] = [1, 1, 1];

// ---- INK SPIRIT: it keeps its distance and flicks a blot of ink in an arc onto the spot where you stood. Safe place: anywhere else.
//      Weak from nearby: it backs off slower than you walk.
/** It flicks from this near with a free line; the landing circle (px). */
export const INK_LOB_RANGE_PX = 144;
export const INK_LOB_RADIUS_PX = 34;
/** It backs off when you are nearer than the first and comes no nearer than the second (px). */
export const INK_KEEP_MIN_PX = 72;
export const INK_KEEP_MAX_PX = 116;
export const INK_SPIRITS_PER_FLOOR: readonly number[] = [0, 1, 1];
