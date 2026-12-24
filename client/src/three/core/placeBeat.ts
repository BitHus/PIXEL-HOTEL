// POLISH 7 DEC P1-P3 THE PLACE BEAT (pure, no DOM): what a place change looks like. Every switch of place fades through dusk
// (out PLACE_FADE_OUT_MS, in PLACE_FADE_IN_MS; reduced motion = no fade) and shows the place's name on a ribbon for PLACE_RIBBON_MS.
// The fade never holds longer than PLACE_FADE_MAX_MS (a slow load or a refused switch lifts it anyway: it can never hang).
import type { RoomKind } from '@pixel-hotel/shared';

/** Fade to dusk before the swap (the old waits were 200 to 300 ms: no extra waiting). */
export const PLACE_FADE_OUT_MS = 200;
/** Fade back in after the swap. */
export const PLACE_FADE_IN_MS = 250;
/** The place-name ribbon shows this long (it never takes taps). */
export const PLACE_RIBBON_MS = 1500;
/** P3: the longest the fade waits for a place to be ready (the land's first chunk meshes); then it lifts anyway. */
export const PLACE_READY_MAX_MS = 2500;
/** Watchdog: the dusk cover lifts after this long whatever happens (a swap that never ends, a dark() nobody followed up). */
export const PLACE_FADE_MAX_MS = PLACE_FADE_OUT_MS + PLACE_READY_MAX_MS + 1000;

/** Every place a switch can land in: a room kind, or a place that is not a saved room. */
export type PlaceKey = RoomKind | 'square' | 'castle' | 'carnival' | 'woods' | 'beach' | 'grand' | 'realm' | 'mine' | 'crypt' | 'visit';

const TITLES: Record<PlaceKey, string> = {
  shop: 'Your tavern',
  hotel: 'Your room',
  farm: 'Your farm',
  lakeside: 'Lake and woods',
  cellar: 'The cellar',
  square: 'Castle Square',
  castle: 'The great hall',
  carnival: 'Carnival grounds',
  woods: 'The woodland',
  beach: 'South Beach',
  grand: 'Grand Hotel',
  realm: 'Your land',
  mine: 'Mine tunnel',
  crypt: 'The crypt',
  visit: 'Visiting',
};

/** The ribbon's words for a place (the Travel map's names); a visit says whose room it is when the name is known. */
export function placeTitle(key: PlaceKey, owner?: string | null): string {
  if (key === 'visit' && owner) return `${owner}'s room`;
  return TITLES[key];
}

/** The fade times for this switch: reduced motion = no fade (the ribbon still shows, without its slide). */
export function beatTimes(reduced: boolean): { out: number; in: number; ribbon: number } {
  return reduced ? { out: 0, in: 0, ribbon: PLACE_RIBBON_MS } : { out: PLACE_FADE_OUT_MS, in: PLACE_FADE_IN_MS, ribbon: PLACE_RIBBON_MS };
}

/** Resolves with the promise's value, or with `fallback` after `ms` (P3: a load that is slow never keeps the fade up). */
export function withTimeout<T>(p: Promise<T>, ms: number, fallback: T, timer: (fn: () => void, ms: number) => unknown = setTimeout): Promise<T> {
  return new Promise<T>((resolve) => {
    let done = false;
    const end = (v: T): void => {
      if (done) return;
      done = true;
      resolve(v);
    };
    timer(() => end(fallback), ms);
    p.then(end, () => end(fallback));
  });
}
