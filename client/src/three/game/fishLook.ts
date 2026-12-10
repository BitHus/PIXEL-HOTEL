// FISHING LOOK 10 Dec (owner: "make what we have better, smoother and nicer to look at"): pure helpers for the 3D fishing feel. Look
// only: the rules stay in shared/src/fishing.ts. No three.js here, so every number is testable.
//   - the approaching fish shadow while the line waits (it closes in over the last seconds, nibbles, darts in on the bite)
//   - the shadow's size from the catch's length (a big fish casts a big shadow; a thing a small dark blob)
//   - the fish's side-to-side pull in the reel (from the bar's fishPos) and the line's tension colour
//   - the pond tally for the Book nudge ("In your Book: 6 of 17 from this pond")
import { BASE_CATCH_TYPES, FISH_BAR, FISH_SIZE_POWER, type Rank, type SeenMap } from '@pixel-hotel/shared';

/** The shadow starts closing in this long before the bite (ms). */
export const SHADOW_APPROACH_MS = 4200;
/** Farthest and nearest distance (world units) of the waiting shadow from the bobber. */
export const SHADOW_FAR = 1.7;
export const SHADOW_NEAR = 0.3;
/** How far (world units) the bobber is pulled to each side in the reel at the bar's ends. */
export const REEL_SIDE = 0.7;
/** The shadow's distance at the bite and in the reel (world units). */
export const SHADOW_BITE = 0.12;
export const SHADOW_REEL = 0.32;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The waiting shadow's distance from the bobber: far until SHADOW_APPROACH_MS before the bite, then eases in; a nibble darts it to the
 *  bobber; the bite = just by the bobber (SHADOW_BITE); the reel = a little beyond it (SHADOW_REEL: seen thrashing, not hidden under it). `waitMs` = ms to the bite (session.waitMs), `nibble` 0..1 (pulse left). */
export function shadowDistance(phase: 'wait' | 'bite' | 'reel' | 'done', waitMs: number, nibble = 0): number {
  if (phase === 'bite') return SHADOW_BITE;
  if (phase !== 'wait') return SHADOW_REEL;
  const k = clamp01(1 - waitMs / SHADOW_APPROACH_MS);
  const ease = k * k * (3 - 2 * k);
  const d = SHADOW_FAR + (SHADOW_NEAR - SHADOW_FAR) * ease;
  return d * (1 - 0.6 * clamp01(nibble));
}

/** The shadow's opacity: faint while far, clear near the bobber (0.2 .. 0.55). */
export function shadowOpacity(distance: number): number {
  return 0.2 + 0.35 * (1 - clamp01((distance - SHADOW_NEAR) / (SHADOW_FAR - SHADOW_NEAR)));
}

/** The shadow length (world units) of a catch: from its cm (a 10 cm minnow is small, a 150 cm sturgeon big); a thing (cm null) a blob. */
export function shadowLength(cm: number | null): number {
  if (cm === null) return 0.4;
  return Math.max(0.42, Math.min(1.6, 0.3 + cm / 90));
}

/** Ranks that shimmer under the water (the rank colour shows through the shadow). */
export function shadowShimmers(rank: Rank): boolean {
  return rank === 'ultra_rare' || rank === 'legendary';
}

/** The reel's side pull: -1 (bar's left end) .. 1 (right end) from the bar position. */
export function reelSide(fishPos: number): number {
  return Math.max(-1, Math.min(1, (fishPos / FISH_BAR) * 2 - 1));
}

/** The line colour mix 0 (calm cream) .. 1 (red, about to snap) from the reel tension (lakeFeel reelFeedback) and whether it drains. */
export function lineStrain(tension: number, draining: boolean): number {
  return clamp01(tension * 0.8 + (draining ? 0.35 : 0));
}

/** A fish's tug worth a small buzz: it starts a burst (mood swim/pause -> burst). */
export function tugNow(prev: string | undefined, mood: string | undefined): boolean {
  return mood === 'burst' && prev !== 'burst';
}

/** THE BOOK NUDGE: how many of the pond's catches (the base table: the lakeside and the tavern pond) the Book has, and of how many. */
export function pondTally(seen: SeenMap): { found: number; total: number } {
  const total = BASE_CATCH_TYPES.length;
  const found = BASE_CATCH_TYPES.filter((c) => (seen[c.id]?.count ?? 0) > 0).length;
  return { found, total };
}

/** The tally line under the wait text: "In your Book: 6 of 17 from this pond" (all found: "Every catch of this pond is in your Book"). */
export function pondTallyText(t: { found: number; total: number }): string {
  return t.found >= t.total ? 'Every catch of this pond is in your Book.' : `In your Book: ${t.found} of ${t.total} from this pond`;
}

/** The reel line under the bar text: what kind of fight it is (the bar's frame already shows the rank colour). */
export function reelNote(rank: Rank, power: number): string {
  if (rank === 'legendary') return 'Something huge is on the line!';
  if (rank === 'ultra_rare') return 'A rare one! Hold steady.';
  if (power >= 1 + FISH_SIZE_POWER * 0.75) return 'A big one: it pulls hard.';
  if (rank === 'rare') return 'A strong one!';
  return '';
}
