// START BEHIND YOUR BAR (trial, owner Q85; docs/NOTES.md "START BEHIND YOUR BAR (trial)"). Numbers for shared/src/startBar.ts.
// A new-game VARIANT next to today's start: a shabby tavern, a first guest at once, a short first evening, then the land note.

/** Bar pieces a shabby tavern keeps (from the register end; a piece something stands on always stays). */
export const BAR_START_PIECES = 3;
/** The first guest of a bar start comes after this many ms (today's start: FIRST_GUEST_DELAY_MS). */
export const BAR_START_FIRST_GUEST_MS = 1_500;
/** The first evening ends (the "first night" card) once this many guests have paid. */
export const FIRST_EVENING_GUESTS = 4;
/** Device storage key of the trial's state (client; not in the save, so no SAVE_VERSION bump). */
export const START_TRIAL_KEY = 'pixel-hotel.start-trial';
/** Device storage key of the debug choice for the NEXT new game ('bar' or nothing). */
export const START_NEXT_KEY = 'pixel-hotel.start-next';
