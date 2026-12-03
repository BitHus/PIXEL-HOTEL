// TWO THUMBS FIRST-TIME HINT (docs/PLAN-PHONE-CONTROLS-RUNS.md "Ghost"): pure decisions for core/stickHint3d.ts. At rest NOTHING shows
// (HUD OWNER RULES: no stick ring); only the first run entries show 4 small chevrons + one line, until the stick has been dragged
// STICK_HINT_DONE_MS in total or STICK_HINT_MAX_RUNS entries showed it. NUDGE: THUMB_NUDGE_TAPS floor taps in the act zone within
// THUMB_NUDGE_WINDOW_MS, without stick use, pulse the glyph once per run entry.
import { STICK_HINT_DONE_MS, STICK_HINT_MAX_RUNS, THUMB_NUDGE_TAPS, THUMB_NUDGE_WINDOW_MS } from './thumbsConfig.ts';

export interface StickHintState {
  /** Stored: the hint is done for good. */
  done: boolean;
  /** Stored: run entries that showed it. */
  runs: number;
  /** This session: stick drag time so far (ms). */
  draggedMs: number;
  /** This run entry: floor tap times since the last stick use; the nudge pulsed already. */
  taps: readonly number[];
  nudged: boolean;
}

export const initStickHint = (done: boolean, runs: number): StickHintState => ({ done, runs, draggedMs: 0, taps: [], nudged: false });

/** A run entry: show = the chevrons and the line show now (runs counts up). */
export function hintEnter(s: StickHintState): { state: StickHintState; show: boolean } {
  if (s.done || s.runs >= STICK_HINT_MAX_RUNS) return { state: { ...s, taps: [], nudged: false }, show: false };
  return { state: { ...s, runs: s.runs + 1, taps: [], nudged: false }, show: true };
}

/** The stick was pushed for ms: the drag time adds up; done once it reaches STICK_HINT_DONE_MS. The floor tap count resets. */
export function hintDragged(s: StickHintState, ms: number): StickHintState {
  const draggedMs = s.draggedMs + Math.max(0, ms);
  return { ...s, draggedMs, done: s.done || draggedMs >= STICK_HINT_DONE_MS, taps: [] };
}

/** A floor ping in the act zone at time t: pulse = the glyph pulses once (the nudge). */
export function hintFloorTap(s: StickHintState, t: number): { state: StickHintState; pulse: boolean } {
  if (s.nudged) return { state: s, pulse: false };
  const taps = [...s.taps.filter((x) => t - x <= THUMB_NUDGE_WINDOW_MS), t];
  if (taps.length >= THUMB_NUDGE_TAPS) return { state: { ...s, taps: [], nudged: true }, pulse: true };
  return { state: { ...s, taps }, pulse: false };
}
