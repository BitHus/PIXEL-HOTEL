// A RUN THAT IS STILL IN THE SAVE (its place's code did not load, 27 Dec): the way into the mine or the crypt opens that run first; the rule
// starts no second one. No game rules.
import type { DungeonRun, RunView } from '@pixel-hotel/shared';

/** Which place a saved run needs, if any. */
export const placeOfRun = (rv: RunView | null): 'mine' | 'crypt' | null => (rv?.run.dig ? 'mine' : rv?.run.place === 'crypt' ? 'crypt' : null);

export interface RunDoorHooks {
  getRun(): Promise<RunView | null>;
  /** A run is on screen. */
  active(): boolean;
  /** The place's code is in; false = it could not load (said to the player). */
  ready(place: 'mine' | 'crypt'): Promise<boolean>;
  /** Shows the saved run with its Resume card. */
  open(place: 'mine' | 'crypt', run: DungeonRun): Promise<void>;
}

/** One way in at a time: a saved run opens (out of the land first with `leave`), else `go`. */
export function createRunDoor(h: RunDoorHooks) {
  let busy = false;
  return async (leave: (() => Promise<void>) | undefined, go: () => Promise<void>): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      const saved = h.active() ? null : await h.getRun();
      const place = placeOfRun(saved);
      if (!saved || !place) return await go();
      if (!(await h.ready(place))) return;
      await leave?.();
      await h.open(place, saved.run);
    } finally {
      busy = false;
    }
  };
}
