// GUIDE V2 (C1, PLAN-HUD-TUTORIAL-REDO part C, PLAN-ONE-WORLD 3): the pinned 0-100 tutorial. Numbers for shared/src/guideV2.ts.

/** The first this many steps are forced (one at a time, in order) but skippable; after them the path is free order. */
export const GUIDE_V2_FORCED_STEPS = 4;
/** The card line of a step has at most this many words (phone card). */
export const GUIDE_V2_TEXT_MAX_WORDS = 8;
/** nextSteps() returns at most this many steps (doable ones first). */
export const GUIDE_V2_NEXT_MAX = 3;
/** A press this long on the Skip button skips the whole forced phase (the client reads it; a short tap skips one step). */
export const GUIDE_V2_SKIP_HOLD_MS = 700;
/** FIXLIST tester 3 Dec evening #4: the hold-open (I2d) shows the card unfolded this long per new step, then it folds itself
 *  (also at once when the player acts in the world); the next step unfolds it again until the first pour (client reads it). */
export const GUIDE_V2_AUTO_FOLD_MS = 5000;
/** The bar's top value. */
export const GUIDE_V2_PERCENT_MAX = 100;
/** RUN 3D-5 #18: a player at this level or above whose guide has not moved at all (no step done or skipped: the device had no guide
 *  key, e.g. a save loaded on a new device) has played before: the guide counts as done instead of forcing the tutorial from 0%. */
export const GUIDE_V2_VETERAN_LEVEL = 2;
/** Device storage key of the guide v2 state (client; not in the save). */
export const GUIDE_V2_KEY = 'pixel-hotel.guide-v2';
