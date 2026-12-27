// LAZY PLACES (coder 27 Dec, docs/NOTES.md FIRST LOAD 3): the code of the places you are not in at the start, each its own file in the build.
// The tavern stands first; the rest is fetched right after its first frame (fetchPlaces), so by the time you walk there it is in.
// A place that is asked for earlier is fetched at once (core/lazyPart.ts, runs3d.ts, places3d.ts). The service worker's list has them all
// (vite.config.ts pwaWorker walks dynamic imports too), so an installed game keeps every place offline.

import { loadFaceSheet } from '../blocks/faceAtlas.ts';

export const placeCode = {
  /** The castle square, the great hall, the carnival, South Beach and the Grand Hotel. */
  town: () => import('./townParts3d.ts'),
  /** Your land and the ways down from it. */
  land: () => import('../realm/realmPart3d.ts'),
  mine: () => import('../mine/mine3d.ts'),
  crypt: () => import('../crypt/crypt3d.ts'),
} as const;

/** One after the other, in the order a player gets there; a failed one is fetched again when the player goes there. */
export async function fetchPlaces(): Promise<void> {
  for (const get of Object.values(placeCode)) await get().catch(() => undefined);
  loadFaceSheet(); // the faces of the blocks: in before you walk to your land (whoever draws a block earlier gets them at once)
}
