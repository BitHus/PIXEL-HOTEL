// FISHING IN THE WORLD: what the doll and the line show of the reel (shared/src/fishing.ts). The body leans with where the box is (lineTight: behind
// the fish = slack, past it = tight); the line goes red with the rule's own tension only, the same number as the panel's bar (25 Dec: the red
// line used to say 'let go' while the bar was calm). Pure numbers, no rule. The angler's pose comes from the same few words (anglerPose), so another player's doll can be drawn from them too.
import type { FishSession } from '@pixel-hotel/shared';
import type { Gesture, Mood } from '../people/pose3d.ts';

type Reel = Pick<FishSession, 'boxPos' | 'boxVel' | 'boxSize' | 'fishPos' | 'fishVel' | 'tension'>;

/** The cue looks this far ahead (s): a thumb answers late. */
export const CUE_LEAD_S = 0.5;

/** 0 = slack, about 0.5 = just right, 1 = too tight (about to snap when it is the rule's tension). */
export function lineTight(s: Reel): number {
  const ahead = s.boxPos - s.fishPos + (s.boxVel - s.fishVel * 0.5) * CUE_LEAD_S;
  const place = 0.5 + (ahead / s.boxSize) * 1.2;
  return Math.max(0, Math.min(1, Math.max(place, (s.tension ?? 0) * 1.04)));
}

/** How red the line is (0..1) at the rule's tension: calm first, then a soft run up. */
export function lineRed(tension: number): number {
  const k = Math.max(0, Math.min(1, (tension - 0.45) / 0.45));
  return k * k * (3 - 2 * k);
}

export type AnglerPhase = 'ready' | 'cast' | 'wait' | 'bite' | 'reel' | 'land' | 'hold';
/** What a doll that fishes looks like, from the phase alone (own doll now, other players later). */
export function anglerPose(phase: AnglerPhase, still = false): { gesture: Gesture; mood: Mood } {
  switch (phase) {
    case 'cast':
      return { gesture: 'cast', mood: 'neutral' };
    case 'bite':
      return { gesture: still ? 'angle' : 'bite', mood: 'surprised' };
    case 'reel':
      return { gesture: 'reel', mood: 'neutral' };
    case 'land':
      return { gesture: 'land', mood: 'happy' };
    case 'hold':
      return { gesture: 'showfish', mood: 'happy' };
    default:
      return { gesture: 'angle', mood: 'neutral' };
  }
}
