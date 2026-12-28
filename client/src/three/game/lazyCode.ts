// LAZY PLACES (coder 27 Dec, docs/NOTES.md FIRST LOAD 3): the code of the places you are not in at the start, each its own file in the build.
// The tavern stands first; the rest is fetched after its first frame, one by one while the player stands still (fetchPlaces).
// A place that is asked for earlier is fetched at once (core/lazyPart.ts, runs3d.ts, places3d.ts). The service worker's list has them all
// (vite.config.ts pwaWorker walks dynamic imports too), so an installed game keeps every place offline.

import { loadFaceSheet } from '../blocks/faceAtlas.ts';
import { loadPlaygroundFurniture } from '../models/playgroundFurniture.ts';

export const placeCode = {
  /** The castle square, the great hall, the carnival, South Beach and the Grand Hotel. */
  town: () => import('./townParts3d.ts'),
  /** Your land and the ways down from it. */
  land: () => import('../realm/realmPart3d.ts'),
  mine: () => import('../mine/mine3d.ts'),
  crypt: () => import('../crypt/crypt3d.ts'),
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

/** One after the other, in the order a player gets there, each at a quiet moment (running new code takes a phone a few frames); a failed one is
 *  fetched again when the player goes there. */
export async function fetchPlaces(quiet: () => Promise<void> = async () => {}, places: Readonly<Record<string, () => Promise<unknown>>> = { ...placeCode, furniture: loadPlaygroundFurniture }): Promise<void> {
  for (const get of Object.values(places)) {
    await quiet();
    await get().catch(() => undefined);
  }
  await quiet();
  loadFaceSheet(); // the faces of the blocks: in before you walk to your land (whoever draws a block earlier gets them at once)
}
