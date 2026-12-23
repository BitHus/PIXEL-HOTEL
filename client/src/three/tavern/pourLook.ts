// SERVING LOOP 4 DEC (docs/PLAN-SERVING-LOOP-4DEC.md): what the 3D pour gauge SHOWS, as pure helpers (no DOM, no rules).
// The fill numbers come from shared/src/pour.ts (pourFill 0..POUR_MAX_FILL; the perfect window is pourRangeOf(skills), so a
// skill that widens it widens the green band too); this file only names the look: the gauge phase, the cue word, the band,
// the grade pop text and where the gauge may stand on the screen.
import { POUR_MAX_FILL, POUR_TIP_RATE } from '@pixel-hotel/shared';

export type PourPhase = 'idle' | 'filling' | 'window' | 'over';
export type PourRange = readonly [number, number];

/** The gauge phase for a fill (0..POUR_MAX_FILL), whether the press is down and the perfect window. */
export function pourPhase(fill: number, pressing: boolean, range: PourRange): PourPhase {
  if (!pressing) return 'idle';
  if (fill > range[1]) return 'over';
  if (fill >= range[0]) return 'window';
  return 'filling';
}

/** The cue pill over the gauge: what to do NOW (a few words while the hand is busy). */
export function pourCue(phase: PourPhase): string {
  switch (phase) {
    case 'idle':
      return 'Hold to pour';
    case 'filling':
      return 'Fill to the green';
    case 'window':
      return 'Let go!';
    case 'over':
      return 'Too full!';
  }
}

/** The perfect band of the gauge as bottom and height in % of the glass. */
export function pourBand(range: PourRange): { bottom: number; height: number } {
  const lo = Math.max(0, range[0]) / POUR_MAX_FILL;
  const hi = Math.min(POUR_MAX_FILL, range[1]) / POUR_MAX_FILL;
  return { bottom: lo * 100, height: Math.max(0, hi - lo) * 100 };
}

/** The word that pops over the tap when the pour is released (the mug goes on the tray in every case). */
export function pourGradePop(grade: 'under' | 'perfect' | 'over'): { word: string; sub: string; tone: 'perfect' | 'plain' } {
  if (grade === 'perfect') return { word: 'Perfect!', sub: `+${Math.round(POUR_TIP_RATE * 100)}% tip`, tone: 'perfect' };
  return { word: grade === 'under' ? 'Hold longer' : 'Release sooner', sub: 'No tip', tone: 'plain' };
}

/** The screen point the gauge hangs from (its bottom centre), kept inside the view: `half` = half its width, `height` = its
 *  height, `top` = the HUD band it must stay under. */
export function clampAnchor(x: number, y: number, w: number, h: number, half: number, height: number, top: number): { x: number; y: number } {
  const cx = Math.min(Math.max(x, half + 8), Math.max(half + 8, w - half - 8));
  const cy = Math.min(Math.max(y, top + height), h - 8);
  return { x: Math.round(cx), y: Math.round(cy) };
}

/**
 * TAVERN 23 DEC (manager, live game 360x780: "the gauge floats away from the tap"): the glass hangs ON the tap stand: its bottom at the
 * stand's foot, its near rim POUR_GAP px from the stand's middle, on the roomier side; pour3d.css draws the brass spout over that gap. Only
 * the glass counts here: the cue pill's width used to push it a hand's breadth away. `side` = where the glass stands (1 = right of the tap).
 */
export const POUR_GAP = 26;
export function besideStand(stand: { x: number; foot: number }, w: number, h: number, half: number, height: number, top: number): { x: number; y: number; side: 1 | -1 } {
  const side = stand.x < w / 2 ? 1 : -1;
  return { ...clampAnchor(stand.x + side * (POUR_GAP + half), stand.foot, w, h, half, height, top), side };
}

/** The last mugs of a tap sputter: air in the pipe (24 Dec, build list 61). */
export const SPUTTER_MUGS = 2;
/** What the pipe shows of the tap being poured: its mugs, how full (0..1), and whether it spits air. The tap the pour takes from is the first one with the drink. */
export function kegLook(taps: readonly { standUid: number; drink: string; mugs: number; slot: number }[], standUid: number, item: string, cap: number): { slot: number; mugs: number; frac: number; low: boolean } {
  const t = taps.find((x) => x.standUid === standUid && x.drink === item && x.mugs > 0);
  if (!t) return { slot: 0, mugs: 0, frac: 0, low: false };
  return { slot: t.slot, mugs: t.mugs, frac: Math.min(1, t.mugs / Math.max(1, cap)), low: t.mugs <= SPUTTER_MUGS };
}

/** ONE TEXT (manager 23 Dec): an order card on screen already says to hold (whatever its words); then the gauge is only the glass. */
export function cardSaysHold(cardText: string): boolean {
  return /\bhold\b.*\bpour\b/i.test(cardText);
}
