// GESTURE DECISIONS (pure, no DOM; REVIEW 2 DEC camera M1, M4, M5, L4): the small choices input.ts, stick3d.ts and inputRouter3d.ts make
// about a finger, kept here so each one has a unit test.
import { TAP_MOVE_PX } from './mouseFeel.ts';

/**
 * TWO-THUMB TWIST (M4): a second finger that lands within this long (ms) of a finger the stick took (or of a plain press), while that
 * first finger has not moved TAP_MOVE_PX, joins it in a pinch / twist: the stick lets go, nobody walks. Later than this, the second
 * finger acts on its own (a tap while the stick is held still serves, uses, punches).
 */
export const TWIST_JOIN_MS = 180;

/** True when a second finger turns the first one (age ms since it went down, moved px since then) into half of a pinch / twist. */
export function joinsTwist(ageMs: number, movedPx: number): boolean {
  return ageMs <= TWIST_JOIN_MS && movedPx < TAP_MOVE_PX;
}

/**
 * A short tap by the stick finger (it never moved; M1). In the crypt and the mine it ACTS like a tap anywhere else (hit, open, dig: the
 * run's press + release), whatever the controls: a run's stick zone is never dead for acting. AUDIT 2 DEC (owner: the stick stole taps on
 * guests): in the ROOMS it is a normal room tap too (serve, use, sit; empty floor walks only with Tap or Both, the room tap's own rule).
 * In the realm it walks to the floor there only when tap-walking is on (Tap or Both); with Joystick it does nothing.
 */
export function stickTapRoute(place: 'run' | 'realm' | 'room', tapWalk: boolean): 'act' | 'walk' | 'none' {
  if (place === 'run' || place === 'room') return 'act';
  return tapWalk ? 'walk' : 'none';
}

/**
 * A second finger came down while the first press is CLAIMED (M5). 'keep' = the claim goes on and the second finger is ignored (a build
 * drag must never be placed at the half-way cell, a held pour must not end early; the rotate buttons and Z / C still turn). 'release' =
 * the claimed press ends as a non-tap and the two fingers pinch / twist (blocks, paint, the lake, the runs: two fingers never hit).
 */
export function secondFingerOnClaim(owner: string | null): 'keep' | 'release' {
  return owner === 'build' || owner === 'pour' ? 'keep' : 'release';
}

/** Z / C turn the camera only without Ctrl / Cmd / Alt (L4: Ctrl+C copies, Ctrl+Z undoes) and outside text fields. */
export function turnKeyDir(key: string, mods: { ctrl: boolean; meta: boolean; alt: boolean }, inTextField: boolean): -1 | 1 | 0 {
  if (mods.ctrl || mods.meta || mods.alt || inTextField) return 0;
  const k = key.toLowerCase();
  return k === 'z' ? -1 : k === 'c' ? 1 : 0;
}
