// FISHING IN THE WORLD (owner 24 Dec): no bar. The reel's rule (shared/src/fishing.ts: keep the box on the fish, holding pushes it, letting go
// lets it fall back) is told by ONE thing the player sees on the rod: how TIGHT the line is. The box behind the fish = a slack line (hold), the
// box past the fish, or the rule's own line tension = too tight (let go). Pure numbers, no rule is changed: fishCue.test.ts plays the real rule
// by this cue alone. The angler's pose comes from the same few words (anglerPose), so another player's doll can be drawn from them too.
import type { FishSession } from '@pixel-hotel/shared';
import type { Gesture, Mood } from '../people/pose3d.ts';

type Reel = Pick<FishSession, 'boxPos' | 'boxVel' | 'boxSize' | 'fishPos' | 'fishVel' | 'tension'>;

/** The cue looks this far ahead (s): a thumb answers late. */
export const CUE_LEAD_S = 0.5;
/** Where the line counts as too tight, and where it may be reeled again (no flicker in between). */
export const TIGHT_EASE = 0.62;
export const TIGHT_REEL = 0.5;

/** 0 = slack, about 0.5 = just right, 1 = too tight (about to snap when it is the rule's tension). */
export function lineTight(s: Reel): number {
  const ahead = s.boxPos - s.fishPos + (s.boxVel - s.fishVel * 0.5) * CUE_LEAD_S;
  const place = 0.5 + (ahead / s.boxSize) * 1.2;
  return Math.max(0, Math.min(1, Math.max(place, (s.tension ?? 0) * 1.04)));
}

/** True = let go now. */
export function easeNow(was: boolean, tight: number): boolean {
  return was ? tight > TIGHT_REEL : tight >= TIGHT_EASE;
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
