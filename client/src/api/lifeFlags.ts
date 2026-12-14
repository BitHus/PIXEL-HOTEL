// LIVELY WORLDS flags for this page (docs/PLAN-LIVELY-WORLDS-4DEC.md 3): the config kill switches (shared config/realmLife.ts, all off)
// or the owner's one URL switch ?life=1 (all five on) / ?life=0 (all off). Read ONCE from the address; no Settings row, no save field.
// The rule is shared/src/realm/lifeFlags.ts lifeFlagsOf (tested there). Readers: the API (land jobs, daily finds), three/ (meadow life,
// area sound, LW7 sky clock + weather: lifeFlags().sky).
import { lifeFlagsOf, type LifeFlags } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

let cached: LifeFlags | null = null;

/** The flags of this page (read once at the first call). */
export function lifeFlags(): LifeFlags {
  if (!cached) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('life');
    } catch {
      q = null;
    }
    cached = lifeFlagsOf(q);
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setLifeFlagsForTest(f: LifeFlags | null): void {
  cached = f;
}
