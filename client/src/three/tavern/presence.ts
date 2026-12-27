// How long the player has been in the tavern without a break (27 Dec). A guest who leaves unserved right after you come back ran out of
// patience while you were elsewhere: no scolding for that. Look only, no rule: time and "here" are passed in.

/** A longer silence between two looks (hidden tab, another place without frames) counts as having been away. */
export const PRESENCE_GAP_MS = 1500;

export function createPresence() {
  let since: number | null = null;
  let last = 0;
  return {
    /** Call every frame and before asking; returns how long you have been here (0 when away). */
    look(now: number, here: boolean): number {
      if (!here) since = null;
      else if (since === null || now - last > PRESENCE_GAP_MS) since = now;
      last = now;
      return since === null ? 0 : now - since;
    },
  };
}
