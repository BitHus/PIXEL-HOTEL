// LAZY PLACES (coder 27 Dec, docs/NOTES.md FIRST LOAD 3): the code of the places you are not in at the start, each its own file in the build.
// The tavern stands first; the likely next place is fetched after its first frame, while the player stands still (createNextPlace).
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

/** What the tavern leads to, the likeliest first: the garden door (the guide's first walk out), then the front door. */
const FROM_TAVERN = ['land', 'town'] as const;
/** A place that could not be fetched near its door is not asked for again at once (ms). */
const NO_LINE_WAIT_MS = 5000;

export interface NextPlaceHooks {
  /** The player stands in the own tavern (not on the square, the land or in a run). */
  inTavern(): boolean;
  /** Close to the tavern's front door: the town is one step away. */
  nearFrontDoor(): boolean;
  quiet(): Promise<void>;
}

/** FIRST LOAD 6 (28 Dec): only the ONE place the player most likely goes to next comes in ahead, at a quiet moment after each way into the
 *  tavern; standing near the front door fetches the town at once (the land door does the same for the land: runs3d.ts doorTick). The mine and
 *  the crypt come when the way down is near or when the map is used. All places at once was 2.5 MB for somebody who only tends the bar. */
export function createNextPlace(h: NextPlaceHooks, code: Pick<typeof placeCode, (typeof FROM_TAVERN)[number]> = placeCode, faces: () => void = loadFaceSheet) {
  const got = new Set<string>();
  let on = false;
  let was = false;
  let busy = false;
  let townNotBefore = Number.NEGATIVE_INFINITY;
  const get = async (place: (typeof FROM_TAVERN)[number]): Promise<void> => {
    await code[place]();
    got.add(place);
  };
  const fetchNext = async (): Promise<void> => {
    const next = FROM_TAVERN.find((p) => !got.has(p));
    if (busy || !next) return;
    busy = true;
    try {
      await h.quiet();
      if (!h.inTavern()) return; // gone already: that place came in by itself
      await get(next);
      if (next !== 'land') return;
      await h.quiet();
      faces(); // the faces of the blocks: in before you walk to your land (whoever draws a block earlier gets them at once)
    } catch {
      // no line: the next way in asks again, and so does going there
    } finally {
      busy = false;
    }
  };
  return {
    /** The first place is on screen. Resolves when what comes behind it is in (or there was nothing to fetch). */
    start(): Promise<void> {
      on = true;
      was = h.inTavern();
      return was ? fetchNext() : h.quiet();
    },
    /** Every frame. */
    tick(now: number): void {
      if (!on) return;
      const here = h.inTavern();
      if (here && !was) void fetchNext();
      was = here;
      if (!here || got.has('town') || now < townNotBefore || !h.nearFrontDoor()) return;
      townNotBefore = now + NO_LINE_WAIT_MS;
      void get('town').catch(() => undefined);
    },
  };
}
