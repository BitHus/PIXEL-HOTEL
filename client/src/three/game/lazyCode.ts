// LAZY PLACES (coder 27 Dec, docs/NOTES.md FIRST LOAD 3): the code of the places you are not in at the start, each its own file in the build.
// Town code comes at the front door. The garden door and the map use runs3d.ts for the land.
// A place that is asked for earlier is fetched at once (core/lazyPart.ts, runs3d.ts, places3d.ts). The service worker's list has them all
// (vite.config.ts pwaWorker walks dynamic imports too), so an installed game keeps every place offline.

import { loadFaceSheet } from '../blocks/faceAtlas.ts';

export const placeCode = {
  /** The castle square, the great hall, the carnival, South Beach and the Grand Hotel. */
  town: () => import('./townParts3d.ts'),
  /** Your land and the ways down from it. */
  land: () => {
    loadFaceSheet();
    return import('../realm/realmPart3d.ts');
  },
  mine: () => import('../mine/mine3d.ts'),
  crypt: () => import('../crypt/crypt3d.ts'),
  /** The ground of the old farm room (only while plants still grow there, game/places3d.ts). */
  farm: () => import('../outdoors/farmScene.ts'),
} as const;

/** A place waits this long at most for a quiet moment, so a player who never stands still gets everything too (ms). */
export const PLACE_WAIT_MS = 4000;
const LOOK_AGAIN_MS = 250;

/** Resolves when nothing moves on screen (`calm`) and the browser has a moment, and after `maxMs` in any case. */
export function quietMoment(calm: () => boolean, maxMs = PLACE_WAIT_MS): Promise<void> {
  const end = performance.now() + maxMs;
  return new Promise((done) => {
    const look = (): void => {
      const left = end - performance.now();
      if (left <= 0) return done();
      if (!calm()) return void setTimeout(look, Math.min(LOOK_AGAIN_MS, left));
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => done(), { timeout: left });
      else done(); // Safari
    };
    look();
  });
}

/** A place that could not be fetched near its door is not asked for again at once (ms). */
const NO_LINE_WAIT_MS = 5000;

export interface NextPlaceHooks {
  /** The player stands in the own tavern (not on the square, the land or in a run). */
  inTavern(): boolean;
  /** Close to the tavern's front door: the town is one step away. */
  nearFrontDoor(): boolean;
  quiet(): Promise<void>;
}

/** The front door can prepare the town after the first picture. A failed request can be retried. */
export function createNextPlace(h: NextPlaceHooks, code: Pick<typeof placeCode, 'town'> = placeCode) {
  let on = false;
  let busy = false;
  let townNotBefore = Number.NEGATIVE_INFINITY;
  return {
    start(): Promise<void> {
      on = true;
      return h.quiet();
    },
    tick(now: number): void {
      if (!on || busy || now < townNotBefore || !h.inTavern() || !h.nearFrontDoor()) return;
      busy = true;
      townNotBefore = now + NO_LINE_WAIT_MS;
      void code.town().then(
        () => { on = false; },
        () => { busy = false; },
      );
    },
  };
}
