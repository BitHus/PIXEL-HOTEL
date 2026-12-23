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
  return d * (1 - 0.35 * clamp01(nibble));
}

/** The shadow's opacity: faint while far, clear near the bobber (0.2 .. 0.55). */
export function shadowOpacity(distance: number): number {
  return 0.2 + 0.35 * (1 - clamp01((distance - SHADOW_NEAR) / (SHADOW_FAR - SHADOW_NEAR)));
}

/** F1 (22 Dec): the hooked fish's shadow is darker and a bit bigger than the waiting one: it is what the player watches. */
export const REEL_SHADOW_OPACITY = 0.72;
export const REEL_SHADOW_K = 1.25;

/** The shadow length (world units) of a catch: from its cm (a 10 cm minnow is small, a 150 cm sturgeon big); a thing (cm null) a blob. */
export function shadowLength(cm: number | null): number {
  if (cm === null) return 0.4;
  return Math.max(0.42, Math.min(1.6, 0.3 + cm / 90));
}

/** RARE IN THE WATER (23 Dec): a fish from rare up is seen coming: a clearer shadow with a soft edge of its rank colour. A fished-up thing
 *  (cm null) stays a plain blob. It shows nothing before the shadow itself does. */
export function rareInWater(s: { rank: Rank; cm: number | null }): boolean {
  return s.cm !== null && s.rank !== 'common';
}
export const RARE_SHADOW_PLUS = 0.2;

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

/** A fish's tug worth a small buzz: it starts a burst (mood swim/pause -> burst), and D3 a heavy pull or a dive. */
export function tugNow(prev: string | undefined, mood: string | undefined): boolean {
  return (mood === 'burst' || mood === 'pull' || mood === 'dive') && prev !== mood;
}

/** D3: the buzz of a strain move, so the thumb feels the style: a dash a light tick, a heavy pull a longer one, a dive the hardest. */
export function tugBuzz(mood: string | undefined): 'tug' | 'bite' | 'hurt' {
  return mood === 'dive' ? 'hurt' : mood === 'pull' ? 'bite' : 'tug';
}

/** D3: the line colour mix with a fight style is the rule's line tension itself (red = about to snap); without one the old look. */
export function lineMix(tension: number | undefined, oldStrain: number): number {
  return tension === undefined ? oldStrain : clamp01(tension);
}

/** D3: the bar note while the line is red (shown from LINE_RED_AT, back to the reel note under LINE_CALM_AT). */
export const LET_GO_NOTE = 'Red line: let go!';
export const LINE_RED_AT = 0.55;
export const LINE_CALM_AT = 0.15;

/** D3: the red-line note state after a tick: true from LINE_RED_AT, false again under LINE_CALM_AT (no flicker in between). */
export function redLineNote(was: boolean, tension: number | undefined): boolean {
  if (tension === undefined) return false;
  return was ? tension >= LINE_CALM_AT : tension >= LINE_RED_AT;
}

/** D3: how far (world units) the bobber is pulled under while the fish dives (look only). */
export const DIVE_DIP = 0.34; // F4: was 0.16 (the bobber now really goes under)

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

/** D3: one short line per fight style (what the fish will do). */
export const STYLE_NOTE = { heavy: 'A heavy one: it drags.', dart: 'A darter: quick dashes!', dive: 'A diver: it plunges!' } as const;

/** The reel line under the bar text: what kind of fight it is (the bar's frame already shows the rank colour). D3: the fight style
 *  (when there is one) for a rare fish. F4: a common one is in within seconds: you read it in the water (fishFeel openingMove), not here. */
export function reelNote(rank: Rank, power: number, style?: keyof typeof STYLE_NOTE): string {
  if (rank === 'legendary') return 'Something huge is on the line!';
  if (rank === 'ultra_rare') return style ? `A rare one! ${STYLE_NOTE[style].split(':')[0]}.` : 'A rare one! Hold steady.';
  if (style && rank === 'rare') return STYLE_NOTE[style];
  if (power >= 1 + FISH_SIZE_POWER * 0.75) return 'A big one: it pulls hard.';
  if (rank === 'rare') return 'A strong one!';
  return '';
}
