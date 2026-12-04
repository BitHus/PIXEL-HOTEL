// GUIDE PEEK ONCE (owner bug 4 Dec: "the screen locks on the filled brewing barrel"). The guide peek eases a pointed-at target into the
// free area. It used to nudge EVERY frame the avatar stood still, so a target that stayed pointed (the ready barrel of the brew wait, a
// station the old guide points at) pulled the view back after every walk and every turn: the camera was stuck on it. Rule now:
// - only an EXPLICIT guide target may peek (the caller passes key null for a passive mark such as the brew-wait barrel);
// - one target key peeks ONCE: for PEEK_WINDOW_MS of standing time from the first still frame, then never again until the key changes;
// - any walk or press after the peek started ends it at once (the player took the camera).
// Scales to N stations: a station never peeks by being ready; only the one current guide target can, once. Pure: time is passed in.

/** How long (ms of standing still) one guide target may ease the view; the ease (rate 8/s) has settled well within it. */
export const PEEK_WINDOW_MS = 1500;

export interface PeekState {
  /** The target that peeks (or peeked); null = none. */
  key: string | null;
  /** First still frame of this key's peek; null = not started yet (the avatar was busy since the key arrived). */
  since: number | null;
  /** This key has had its peek: no more nudges until the key changes. */
  done: boolean;
}

export const PEEK_IDLE: PeekState = { key: null, since: null, done: false };

/**
 * One frame: `key` = the explicit guide target's key (null = nothing may peek), `busy` = the avatar walks, a finger or button is down or a
 * run is on. Returns the next state and whether this frame may nudge the view.
 */
export function peekStep(s: PeekState, key: string | null, now: number, busy: boolean): { state: PeekState; allow: boolean } {
  if (key === null) return { state: s.key === null ? s : PEEK_IDLE, allow: false };
  const cur = key === s.key ? s : { key, since: null, done: false };
  if (cur.done) return { state: cur, allow: false };
  if (busy) return { state: cur.since === null ? cur : { ...cur, done: true }, allow: false };
  const since = cur.since ?? now;
  if (now - since > PEEK_WINDOW_MS) return { state: { key, since, done: true }, allow: false };
  return { state: cur.since === since ? cur : { ...cur, since }, allow: true };
}
