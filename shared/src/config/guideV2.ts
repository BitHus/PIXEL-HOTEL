// GUIDE V2 (C1, PLAN-HUD-TUTORIAL-REDO part C, PLAN-ONE-WORLD 3): the pinned 0-100 tutorial. Numbers for shared/src/guideV2.ts.

/** The first this many steps are forced (one at a time, in order) but skippable; after them the path is free order.
 *  W8 (4 Dec): 1 = only the walk. The old forced block steps (punch, pick up, first seed) are now the free "Your land" chapter:
 *  forcing a trip to the land would hold the first pour hostage. */
export const GUIDE_V2_FORCED_STEPS = 1;
/** The card line of a step has at most this many words (phone card). */
export const GUIDE_V2_TEXT_MAX_WORDS = 8;
/** nextSteps() returns at most this many steps (doable ones first). */
export const GUIDE_V2_NEXT_MAX = 3;
/** A press this long on the Skip button skips the whole forced phase (the client reads it; a short tap skips one step). */
export const GUIDE_V2_SKIP_HOLD_MS = 700;
/** FIXLIST tester 3 Dec evening #4: the hold-open (I2d) shows the card unfolded this long per new step, then it folds itself
 *  (also at once when the player acts in the world); the next step unfolds it again until the first pour (client reads it). */
export const GUIDE_V2_AUTO_FOLD_MS = 5000;
/** TURN STEP (owner 13 Dec: "you can tap to walk, but also turn with the screen"): 27 Dec: after the first brew, before the garden door in the back wall. */
export const GUIDE_TURN_STEP = 'turn';
/** The view must turn this far in all (radians, about 30 degrees) to tick the turn step. */
export const GUIDE_TURN_RAD = Math.PI / 6;
/** The turn step never blocks: it gives way (skipped, no gift) after this long on the card, or at once when a guest waits. */
export const GUIDE_TURN_LAPSE_MS = 20_000;
/** T13B-2 (tester 13 Dec B): a waiting guest lapses the turn step only after it was on the card this long (the first guest came about 15 s
 *  in, before a slow reader's first walk, and the step went at once; guests are never unhappy before the first serves). OWNER OPEN. */
export const GUIDE_TURN_FAIR_MS = 8_000;
/** STORY 23 DEC: the step that lights the hall hearth (chapter 1 of the frog's story); the hearth is cold until it is done or skipped. */
export const GUIDE_HEARTH_STEP = 'light_hearth';
/** FIRST HOUR A2 (13 Dec): the steps after the brew: collect the finished brew at the barrel, then load the mugs on a tap. */
export const GUIDE_COLLECT_STEP = 'collect_brew';
export const GUIDE_LOAD_STEP = 'load_tap';
/** Give the player time to grow the next batch before the last mug goes. */
export const GUIDE_LOW_MUGS = 2;
/** FH-B LAND CHAPTER (15 Dec, docs/PLAN-FIRST-HOUR-13DEC.md B2): the steps that fill the brew wait on your land, in path order: out the
 *  garden door, plant the turnip seeds, punch a dirt block, punch the grown turnips. They wait for the brew step (guideV2.json needs). */
export const GUIDE_LAND_STEPS: readonly string[] = ['land_walk', 'plant_turnip', 'punch', 'harvest_land'];
/** FIRST HOUR A5: this long after the guide ends (27 Dec: a look round the square first), the Try next panel opens by itself once nothing else is open (client). */
export const GUIDE_END_TRYNEXT_MS = 6000;
/** Never a quiet moment for the panel: after this long a toast offers it instead. */
export const GUIDE_END_GIVE_UP_MS = 45_000;
/** The bar's top value. */
export const GUIDE_V2_PERCENT_MAX = 100;
/** RUN 3D-5 #18: a player at this level or above whose guide has not moved at all (no step done or skipped: the device had no guide
 *  key, e.g. a save loaded on a new device) has played before: the guide counts as done instead of forcing the tutorial from 0%. */
export const GUIDE_V2_VETERAN_LEVEL = 2;
/** W8 "YOUR LAND": the step whose skip gives the starter seeds (guideV2.json starterSeeds; dormant while it cannot be skipped). */
export const GUIDE_V2_SEED_STEP = 'first_seed';
/** FCC2 DEED MOMENT: device storage key of "the deed card was shown" (client; not in the save, like the guide state). */
export const LAND_DEED_KEY = 'pixel-hotel.land-deed';
/** Device storage key of the guide v2 state (client; not in the save). */
export const GUIDE_V2_KEY = 'pixel-hotel.guide-v2';
/** FIRST SEED PITY (shared/src/guideFirstSeed.ts): during the guide's first_seed step the seed is certain by this many broken dirt
 *  blocks on the land (each break still rolls its normal 5%). OWNER OPEN number. One seed, once per device; never outside that step. */
export const GUIDE_FIRST_SEED_PITY = 8;
/** The seed the pity gives (the seed a dirt block drops). */
export const GUIDE_FIRST_SEED_PITY_SEED = 'dirt_seed';
/** The block id (blocks.json) whose breaks count for the pity: terrain dirt, grass and the dirt-like gen 2 kinds all break as it. */
export const GUIDE_FIRST_SEED_PITY_BLOCK = 'dirt';
/** Device storage key of the first-seed pity counter (client; not in the save, like the guide state). */
export const GUIDE_FIRST_SEED_KEY = 'pixel-hotel.guide-first-seed';
/** STUCK (owner 8 Dec): no guide progress for this long = a stronger mark on the target and the card unfolds once (client progress3d.ts). */
export const GUIDE_STUCK_MS = 10_000;
/** U15 THE GUIDE FROG (owner 18 Dec: a frog, not the tavern cat): after this long without guide progress a little frog hops to the thing to tap (client game/guideFrog3d.ts). */
export const GUIDE_FROG_MS = 20_000;
/** FRAWG'S TOUR (2 Jan, shared/src/frogTour.ts): device storage key of its state (client; not in the save, like the guide state). */
export const FROG_TOUR_KEY = 'pixel-hotel.frog-tour';
/** After this many lines in the water without a fish Frawg says it is fine to go on. */
export const FROG_TOUR_FISH_TRIES = 2;
