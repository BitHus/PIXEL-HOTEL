// PK1 COURSE ON YOUR LAND (18 Dec, ROADMAP PK1 + F5-3, IDEAS J2 / J9): a parkour course you build from blocks you already have.
// Start = a Banner block, checkpoints = lantern blocks, finish = a Call bell. A pretend delivery: no item is used, nothing is paid.
// Rules: shared/src/realm/landCourse.ts. Numbers are PROPOSALS (feel only, no economy).

/** Kill switch: off = stepping on a banner never starts a course. */
export const LAND_COURSE_ENABLED = true;
/** The blocks that START a course run (stand on one). */
export const COURSE_START_IDS: readonly string[] = ['banner_block'];
/** The blocks that are CHECKPOINTS during a run (stand on one: a miss brings you back to it). */
export const COURSE_CHECK_IDS: readonly string[] = ['lantern_block', 'star_lantern'];
/** The blocks that FINISH a run (stand on one). */
export const COURSE_FINISH_IDS: readonly string[] = ['call_bell'];
/** PROPOSAL: landing this many levels (or more) below the last checkpoint (or the start) is a MISS: back onto that checkpoint. */
export const COURSE_MISS_DROP = 3;
/** PROPOSAL: walking this far (columns, flat distance) from the last checkpoint ends the run quietly. */
export const COURSE_LEAVE_DIST = 40;
/** PROPOSAL: a run longer than this (ms) ends by itself. */
export const COURSE_MAX_MS = 10 * 60_000;
/** The best-run ghost samples the feet this often (ms). */
export const COURSE_GHOST_STEP_MS = 100;
