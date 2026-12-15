// 3.2b NEW MONSTERS flag for this page (the dodgeFlag pattern): the config kill switch NEW_MOBS_ENABLED (on since D11) or the trial switch in
// the address, ?mobs=1 (on) / ?mobs=0 (off). Read ONCE; no Settings row, no save field. With it on, a NEW random crypt run gets
// Wicklings and Tomb Rams (shared dungeon/newMobs.ts); a run already going keeps what it started with; Today's crypt never gets them.
import { newMobsOnOf } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

let cached: boolean | null = null;

/** What startRun gets: false = a run as always. */
export function newMobsRunOption(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('mobs');
    } catch {
      q = null;
    }
    cached = newMobsOnOf(q);
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setMobsFlagForTest(v: boolean | null): void {
  cached = v;
}
