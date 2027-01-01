// F-E THE ONE THAT GOT AWAY + BAIT KEPT (docs/RESEARCH-PIXELWORLDS-NETHER-FISH-MINE.md F-E and the 'softer bait' note; NOTES F-E).
// - When a fish escapes, the player now hears how big it was ('It got away: a big one, about 41 cm!'): a fishing story, and an
//   honest hint when a big fish snapped the line (big ones pull harder, fishing.ts fishPower; the ROD does not change the tension,
//   so the words never blame the rod).
// - BAIT KEPT: a baited lake cast that was hooked PERFECTLY (F2) and then got away gives the dish back (the API books it, ledger
//   'fish', note 'bait back'). Only what the cast used comes back, nothing is added. Pure: no state change here.

import { FISH_BAIT_KEPT_ENABLED, FISH_BIG_ESCAPE_T, FISH_REEL_MAX_MS } from './config.ts';
import { getCatchType } from './fish.ts';
import type { FishSession } from './fishing.ts';

/** How far up its species' size range an escaped fish was (0..1), or null for a thing or an unknown size. */
export function escapeSizeT(s: Pick<FishSession, 'catchId' | 'cm'>): number | null {
  if (s.cm === null) return null;
  const t = getCatchType(s.catchId);
  if (t.kind !== 'fish' || t.minCm === undefined || t.maxCm === undefined || t.maxCm <= t.minCm) return null;
  return Math.max(0, Math.min(1, (s.cm - t.minCm) / (t.maxCm - t.minCm)));
}

/** True when the escaped fish was a big one of its kind (FISH_BIG_ESCAPE_T or more up its range). */
export function escapedBig(s: Pick<FishSession, 'catchId' | 'cm'>): boolean {
  const t = escapeSizeT(s);
  return t !== null && t >= FISH_BIG_ESCAPE_T;
}

/** The dish to give back when this ended session kept its bait (a perfect hook, then the fish got away), else null. */
export function baitKept(s: Pick<FishSession, 'outcome' | 'perfect' | 'bait'>, enabled: boolean = FISH_BAIT_KEPT_ENABLED): string | null {
  if (!enabled || s.outcome !== 'escaped' || s.perfect !== true || !s.bait) return null;
  return s.bait;
}

/** The toast for an escape: the size of the one that got away (a thing says only that it got away), a snap hint, the kept bait. */
export function escapeText(s: Pick<FishSession, 'catchId' | 'cm'> & Partial<Pick<FishSession, 'fill' | 'reelMs'>>, snapped: boolean, kept: boolean): string {
  const t = escapeSizeT(s);
  const big = t !== null && t >= FISH_BIG_ESCAPE_T;
  const size = t === null ? '' : big ? `: a big one, about ${s.cm} cm` : ` (about ${s.cm} cm)`;
  const head = snapped ? `Snap! The line broke${size}.` : `It got away${size}!`;
  // Match fishing.ts when more than one limit is reached in the last tick.
  const hint = snapped ? (big ? ' Big ones pull harder: let go sooner when it turns red.' : ' Let go when it turns red.')
    : s.fill === 0 ? ' Progress ran out. Keep the green bar on the target.'
    : (s.reelMs ?? 0) >= FISH_REEL_MAX_MS ? ' Time ran out. Stay on target longer to reel in faster.' : '';
  return `${head}${hint}${kept ? ' Your bait stayed on the hook.' : ''}`;
}
