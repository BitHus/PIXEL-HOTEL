// A walk with something to do at the end (feed the ducks, skip a stone). A new walk or a stop throws a doll's arrival away without a word
// (character.ts), so nothing may wait for it: every new tap starts over, and only the last one counts.
import type { Point } from '@pixel-hotel/shared';

export interface WalkUpHooks {
  walk(to: Point): Promise<readonly Point[] | null>;
  follow(path: readonly Point[], arrive: () => void): void;
}

export function createWalkUp(h: WalkUpHooks) {
  let gen = 0;
  return {
    /** Walks to `to`, then `there`; `noWay` when it cannot be reached. */
    async go(to: Point, there: () => void, noWay: () => void): Promise<void> {
      const my = ++gen;
      const path = await h.walk(to);
      if (my !== gen) return;
      if (!path) return noWay();
      if (path.length <= 1) return there(); // already as near as it gets
      h.follow(path, () => my === gen && there());
    },
    /** Forgets the walk under way (the place was left). */
    cancel(): void {
      gen++;
    },
  };
}
