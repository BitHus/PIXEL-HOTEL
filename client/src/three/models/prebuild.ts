// BUILT AHEAD (27 Dec, spec 'Laden en bouwtijd' 1): a furniture model is built the first time it is drawn, and a heavy one takes a third of a
// second on a phone, right when you place it. So the pieces in the bag are built before that, a few milliseconds at a time (the steps of
// models/common.ts and finish.ts), only while nothing moves. Placed halfway = instance() does the rest at once.
// At most PREBUILD_MAX unused models are kept: the hotbar first, then the newest in the bag. What leaves that list unused is let go.
import { furnitureAhead, furnitureKey } from '../models.ts';
import { dropUnused } from './common.ts';
import type { Steps } from './finish.ts';

/** The most models kept ready that nobody has placed yet. */
export const PREBUILD_MAX = 16;
/** The longest one turn goes on in the browser's own free time (ms). */
const SLICE_MS = 10;
/** A slow phone has no free time at all (a frame takes 50 ms there): then a turn of this long, once in BUSY_TURN_MS, a tenth of the time. */
const BUSY_SLICE_MS = 5;
const BUSY_TURN_MS = 50;
const BUSY_MS = 250;

/** Which types to build ahead, first come first: the hotbar's, then the newest pieces. Pure. */
export function aheadList(furniture: readonly { typeId: string; uid: number }[], hotbar: readonly (string | null)[], max = PREBUILD_MAX): string[] {
  const have = new Set(furniture.map((f) => f.typeId));
  const newest = [...furniture].sort((a, b) => b.uid - a.uid).map((f) => f.typeId);
  return [...new Set([...hotbar.filter((id): id is string => id !== null && have.has(id)), ...newest])].slice(0, max);
}

/** Runs steps until `until` (ms) says stop. True = all done. */
export function runSlice(steps: Steps<unknown>, left: () => number): boolean {
  do if (steps.next().done) return true;
  while (left() > 0);
  return false;
}

export interface Prebuild {
  /** The bag as it is now (every refresh). */
  want(furniture: readonly { typeId: string; uid: number }[], hotbar: readonly (string | null)[]): void;
  /** How many still wait. */
  readonly waiting: number;
}
/** `calm` = nothing moves on screen that a few milliseconds could disturb. */
export function createPrebuild(calm: () => boolean): Prebuild {
  let list: string[] = [];
  let waiting = false;
  const later = (ms: number): void => {
    if (waiting) return;
    waiting = true;
    setTimeout(() => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback((d) => turn(d.didTimeout ? BUSY_SLICE_MS : Math.min(SLICE_MS, d.timeRemaining() - 1)), { timeout: BUSY_TURN_MS });
      else turn(BUSY_SLICE_MS);
    }, ms);
  };
  const turn = (ms: number): void => {
    waiting = false;
    if (!list.length) return;
    if (!calm()) return later(BUSY_MS);
    const end = performance.now() + ms;
    try {
      const steps = furnitureAhead(list[0]!);
      if (!steps || runSlice(steps, () => end - performance.now())) list.shift();
    } catch (e) {
      console.warn('Not built ahead', list.shift(), e);
    }
    if (list.length) later(typeof requestIdleCallback === 'function' ? 0 : BUSY_TURN_MS / 2);
  };
  return {
    get waiting() {
      return list.length;
    },
    want(furniture, hotbar) {
      list = aheadList(furniture, hotbar);
      dropUnused(new Set(list.map(furnitureKey)));
      if (list.length) later(0);
    },
  };
}
