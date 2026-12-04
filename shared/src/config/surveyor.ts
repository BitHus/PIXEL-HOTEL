// DC2 SURVEYOR'S TASKS (docs/ROADMAP.md DC2; NOTES SURVEYOR'S TASKS): a one-time chain of 6 land jobs that teach building with blocks.
// Rules shared/src/realm/surveyChecks.ts (the six pure checkers) + realm/surveyor.ts (chain, board, claim); texts, rewards and diagrams
// are data (shared/data/surveyor.json). All sizes are PROPOSALS (owner may change).

/** Kill switch: false = no Surveyor tab, no claim (surveyOnOf: `?survey=1` turns it on for one page, `?survey=0` off). */
export const SURVEYOR_ENABLED = false;
/** The floor job: a square of this many placed blocks per side, level, with open air above every block. */
export const SURVEY_FLOOR_SIDE = 3;
/** The wall job: this many columns in a straight line ... */
export const SURVEY_WALL_LEN = 3;
/** ... each this many placed blocks high, with one face in the open. */
export const SURVEY_WALL_HIGH = 2;
/** The stair job: this many placed steps in a straight line, each one block higher than the one before. */
export const SURVEY_STAIR_STEPS = 3;
/** Open air cells over a stair step (the body's head room). */
export const SURVEY_HEADROOM = 2;
/** The planting job: this many plants side by side in a straight line, on one level. */
export const SURVEY_PLANT_ROW = 3;
/** The bridge job: this many placed blocks in a straight line with nothing solid under them, both ends meeting solid ground. */
export const SURVEY_BRIDGE_LEN = 3;
