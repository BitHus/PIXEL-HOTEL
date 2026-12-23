// THE FIRST BREWS ARE SHORT (blind playtest 23 Dec: eight real minutes for the very first ale). A new save (Player.staged) at renown rank 0 waits at
// most FIRST_BREW_MS for its first root ales; crops, mugs and value stay the same. Counted in Player.seen (no SAVE bump). Pure.
import { TAVERN_START_DRINK } from './config.ts';
import { FIRST_BREW_KEY, FIRST_BREW_MS } from './config/pace.ts';
import { renownRankOf } from './renown.ts';
import { addSeen, seenCount } from './seen.ts';
import type { SeenMap } from './types.ts';

export interface FirstBrewFacts {
  /** Only the start drink (root ale) is short: every other recipe shows its real time from the first look at the panel. */
  drink: string;
  seen: SeenMap;
  staged?: boolean;
  renown: number;
}

/** The time a brew started now takes: `normalMs`, or less for one of the first brews of a new save. */
export function pacedBrewMs(normalMs: number, f: FirstBrewFacts): number {
  if (f.drink !== TAVERN_START_DRINK || f.staged !== true || renownRankOf(f.renown) > 0) return normalMs;
  const cap = FIRST_BREW_MS[seenCount(f.seen, FIRST_BREW_KEY)];
  return cap === undefined ? normalMs : Math.min(normalMs, cap);
}

/** Player.seen after a brew was started (counts only while a short one is left). */
export function noteFirstBrew(f: FirstBrewFacts, at: number): SeenMap {
  if (f.drink !== TAVERN_START_DRINK || f.staged !== true || seenCount(f.seen, FIRST_BREW_KEY) >= FIRST_BREW_MS.length) return f.seen;
  return addSeen(f.seen, FIRST_BREW_KEY, 1, at);
}
