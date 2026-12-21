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
export function pourCue(phase: PourPhase, touch: boolean): string {
  switch (phase) {
    case 'idle':
      return touch ? 'Hold anywhere to pour' : 'Hold to pour (or Space)';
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

/** Leave the tap count visible. When there is no room above it, move the glass towards the roomier side. */
export function pourAnchor(stand: { x: number; y: number }, mark: { x: number; y: number } | null,
  w: number, h: number, half: number, height: number, top: number) {
  const normal = clampAnchor(stand.x, stand.y - 12, w, h, half, height, top);
  if (!mark || Math.abs(mark.x - normal.x) >= 44 || normal.y <= mark.y - 18) return normal;
  if (mark.y - 18 >= top + height) return { x: normal.x, y: Math.round(mark.y - 18) };
  const side = mark.x < w / 2 ? 1 : -1;
  return clampAnchor(mark.x + side * 48, normal.y, w, h, half, height, top);
}

/** TESTER 21 DEC: the idle cue and an order card can say the same words ("Hold anywhere to pour"); then the card says it and the gauge keeps only the glass. */
export function cueRepeatsCard(cue: string, cardLines: readonly string[]): boolean {
  const word = cue.trim().toLowerCase();
  return word !== '' && cardLines.some((line) => line.toLowerCase().includes(word));
}

/** LOOK 21 DEC: the gauge stands BESIDE the tap stand (28 px clear), on the side with the most room, never over the head or the stock count. */
export function besideStand(at: { x: number; y: number }, stand: { x: number; y: number }, w: number, h: number, half: number, height: number, top: number): { x: number; y: number } {
  const side = stand.x < w / 2 ? 1 : -1;
  return clampAnchor(stand.x + side * (28 + half), at.y, w, h, half, height, top);
}
