// THE GUIDE'S PACE (28 Dec, FIRST LOAD 6): choosing the guide's step reads many page elements and their sizes, too much for every frame on a
// phone. It is chosen GUIDE_LOOK_MS apart, and at once after an input, a change of place or a change of the guide itself (hurry). What
// moves (the arrow, the view, the frog, the clocks) still runs every frame on the last choice.

/** Eight times a second. */
export const GUIDE_LOOK_MS = 125;

export interface GuidePace {
  /** True when this frame chooses again; `place` = where the player is (another place never waits). */
  due(now: number, place: string): boolean;
  /** Something changed: the next frame chooses again. */
  hurry(): void;
}

export function createGuidePace(every = GUIDE_LOOK_MS): GuidePace {
  let next = Number.NEGATIVE_INFINITY;
  let last = '';
  return {
    due(now, place) {
      if (now < next && place === last) return false;
      next = now + every;
      last = place;
      return true;
    },
    hurry() {
      next = Number.NEGATIVE_INFINITY;
    },
  };
}
