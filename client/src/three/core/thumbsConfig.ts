// TWO THUMBS (docs/PLAN-PHONE-CONTROLS-RUNS.md): the NEW numbers of the run touch scheme. Client input feel, like STICK_R in moveMode.ts
// (no rule, so not in shared/config). The numbers it shares with the rest of the input (zone 40% / 55%, stick radius, tap 8 px / 300 ms,
// twist join 180 ms, hold walk 300 ms) are imported from moveMode.ts, mouseFeel.ts, gestures.ts and input.ts, never copied.

/** No stick within this many CSS px of the left / right screen edge (browser back swipe), plus the safe-area inset there. */
export const THUMB_EDGE_PX = 16;
/** No stick within the bottom safe-area inset plus this many CSS px (home bar). */
export const THUMB_EDGE_BOTTOM_PX = 8;
/** In runs, the realm and fishing a still thumb in the move zone shows the stick after this long (rooms keep TAP_MS). */
export const STICK_SHOW_MS_RUN = 120;
/** A contact wider than this (CSS px, PointerEvent.width) is a palm: ignored. */
export const PALM_PX = 60;
/** At most this many fingers count at once; a third is ignored. */
export const THUMB_MAX_FINGERS = 2;
/** A held press on a block repeats its hit this often (blocks 250 ms; a slower tool's own cooldown still gates it). */
export const THUMB_REPEAT_MS = 250;
/** NUDGE: this many floor taps in the act zone within THUMB_NUDGE_WINDOW_MS, without the stick, pulse the hint glyph once. */
export const THUMB_NUDGE_TAPS = 3;
export const THUMB_NUDGE_WINDOW_MS = 10_000;
/** FIRST-TIME HINT (chevrons, no ring): gone for good after the stick was dragged this long in total (ms)... */
export const STICK_HINT_DONE_MS = 2000;
/** ...or after it showed on this many run entries. */
export const STICK_HINT_MAX_RUNS = 3;
/** The hint line ("Left thumb: move. Right thumb: tap or hold.") stays this long (ms). */
export const STICK_HINT_LINE_MS = 4000;
/** The chevron glyph's centre lies this many CSS px in from the left edge (mirrored for the left hand). */
export const STICK_HINT_X = 76;
