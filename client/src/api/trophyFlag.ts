// TP1 TROPHIES kill switch for this page: TROPHIES_ENABLED (shared config, off) or the owner's URL switch ?trophies=1 (on) / ?trophies=0 (off).
// Read ONCE from the address; no Settings row, no save field. The rule is shared/src/trophies.ts trophiesEnabledOf (tested there).
// The sets' own switches (claw, ?life=1 land sets, sky clock weather fish) come from the config and lifeFlags().
import { CLAW_ENABLED, trophiesEnabledOf, type TrophyFlags } from '@pixel-hotel/shared';
import { lifeFlags } from './lifeFlags.ts';
import { pageSearch } from './pageQuery.ts';

let cached: boolean | null = null;

/** True when trophies are on for this page (read once at the first call). */
export function trophiesOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('trophies');
    } catch {
      q = null;
    }
    cached = trophiesEnabledOf(q);
  }
  return cached;
}

/** The switches trophy sets may need on this page. */
export function trophyFlags(): TrophyFlags {
  const life = lifeFlags();
  return { claw: CLAW_ENABLED, life: life.life, sky: life.sky };
}

/** Tests only: forget the cached read (or set one). */
export function setTrophiesOnForTest(on: boolean | null): void {
  cached = on;
}
