// GESTURE DECISIONS (pure, no DOM; REVIEW 2 DEC camera M1, M4, M5, L4): the small choices input.ts, stick3d.ts and inputRouter3d.ts make
// about a finger, kept here so each one has a unit test.
import { TAP_MOVE_PX } from './mouseFeel.ts';

/**
 * TWO-THUMB TWIST (M4): a second finger that lands within this long (ms) of a finger the stick took (or of a plain press), while that
 * first finger has not moved TAP_MOVE_PX, joins it in a pinch / twist: the stick lets go, nobody walks. Later than this, the second
 * finger acts on its own (a tap while the stick is held still serves, uses, punches).
 */
export const TWIST_JOIN_MS = 180;

/**
 * True when a second finger turns the first one (age ms since it went down, moved px since then) into half of a pinch / twist.
 * TWO THUMBS (docs/PLAN-PHONE-CONTROLS-RUNS.md): sameZone false = the fingers landed in different zones (move + act): they never join.
 */
export function joinsTwist(ageMs: number, movedPx: number, sameZone = true): boolean {
  return sameZone && ageMs <= TWIST_JOIN_MS && movedPx < TAP_MOVE_PX;
}

/**
 * TWIST OR WALK (25 Dec 2026, play test 3: a twist with a finger on each half of the screen walked and dug the land away). The finger the
 * stick took and a second one look the same until they move, so for a moment neither of them does anything:
 * - both move: a twist / pinch ('twist'), nobody walks and nothing is hit;
 * - only the stick finger moves: a walk with the other thumb acting ('apart');
 * - only the other one moves: a twist round a resting finger;
 * - both rest `wait` ms, or one lifts: 'apart'.
 */
/** A second finger may still make a pair with a first one that has not moved for this long (ms). */
export const PAIR_JOIN_MS = 400;
/** This much (CSS px) of the slower finger is a move, not a trembling thumb. */
export const PAIR_BOTH_PX = 3;
/** Once one finger moved, the other gets this long (ms) to follow. */
export const PAIR_FOLLOW_MS = 60;
/** On the land, in the mine and in rooms a pair may rest this long (ms) before the second finger acts; in a fight only PRESS_WAIT_MS. */
export const PAIR_WAIT_MS = 300;
/** A touch press waits this long (ms) for a second finger before it hits, places or grabs; a tap that lifts sooner acts at once. */
export const PRESS_WAIT_MS = 90;

export function pairVerdict(p: { stickPx: number; otherPx: number; ageMs: number; movedMs: number; wait: number }): 'twist' | 'apart' | 'wait' {
  if (Math.max(p.stickPx, p.otherPx) >= TAP_MOVE_PX) {
    if (Math.min(p.stickPx, p.otherPx) >= PAIR_BOTH_PX) return 'twist';
    if (p.movedMs < PAIR_FOLLOW_MS) return 'wait';
    return p.stickPx >= TAP_MOVE_PX ? 'apart' : 'twist';
  }
  if (p.ageMs < p.wait) return 'wait';
  return Math.min(p.stickPx, p.otherPx) >= PAIR_BOTH_PX ? 'twist' : 'apart'; // a slow twist has begun
}

/**
 * A short tap by the stick finger (it never moved; M1). In the crypt and the mine it ACTS like a tap anywhere else (hit, open, dig: the
 * run's press + release), whatever the controls: a run's stick zone is never dead for acting. AUDIT 2 DEC (owner: the stick stole taps on
 * guests): in the ROOMS it is a normal room tap too (serve, use, sit; empty floor walks only with Tap or Both, the room tap's own rule).
 * In the realm it walks to the floor there only when tap-walking is on (Tap or Both); with Joystick it does nothing.
 */
export function stickTapRoute(place: 'run' | 'realm' | 'room', tapWalk: boolean, thumbs = false): 'act' | 'thing' | 'walk' | 'none' {
  // TWO THUMBS: in a run or the realm the stick thumb's quick tap acts on a THING only (the run's own press: empty floor = a ping).
  if (thumbs && place !== 'room') return 'thing';
  if (place === 'run' || place === 'room') return 'act';
  return tapWalk ? 'walk' : 'none';
}

/**
 * A second finger came down while the first press is CLAIMED (M5). 'keep' = the claim goes on and the second finger is ignored (a build
 * drag must never be placed at the half-way cell, a held pour must not end early; the rotate buttons and Z / C still turn). A build press
 * that does not move a piece yet (`moving` false) lets go: two fingers that land on furniture move, zoom and twist the view. 'release' =
 * the claimed press ends as a non-tap and the two fingers pinch / twist (blocks, paint, the lake, the runs: two fingers never hit).
 */
export function secondFingerOnClaim(owner: string | null, moving = true): 'keep' | 'release' {
  return (owner === 'build' && moving) || owner === 'pour' ? 'keep' : 'release';
}

/** Z / C turn the camera only without Ctrl / Cmd / Alt (L4: Ctrl+C copies, Ctrl+Z undoes) and outside text fields. */
export function turnKeyDir(key: string, mods: { ctrl: boolean; meta: boolean; alt: boolean }, inTextField: boolean): -1 | 1 | 0 {
  if (mods.ctrl || mods.meta || mods.alt || inTextField) return 0;
  const k = key.toLowerCase();
  return k === 'z' ? -1 : k === 'c' ? 1 : 0;
}
