// One tap, one collect (audit 27 Dec): the second tap of a double tap on a ready barrel, stove or cask must not open its panel.

/** A tap this soon after something was collected belongs to the same double tap. */
export const COLLECT_DOUBLE_TAP_MS = 500;

/** `run` skips a job for a piece that is still busy, or that gave its goods just now (the job answers true when it collected). */
export function collectGuard(clock: () => number = () => performance.now()) {
  const shutUntil = new Map<number, number>();
  return {
    async run(uid: number, job: () => Promise<boolean>): Promise<void> {
      if (clock() < (shutUntil.get(uid) ?? 0)) return;
      shutUntil.set(uid, Infinity);
      let collected = false;
      try {
        collected = await job();
      } finally {
        if (collected) shutUntil.set(uid, clock() + COLLECT_DOUBLE_TAP_MS);
        else shutUntil.delete(uid);
      }
    },
  };
}
