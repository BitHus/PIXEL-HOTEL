// Blocky avatar proportions (units: 1 = one build cell; the figure faces +z, feet at y 0). Three variants for the owner's
// comparison; BLOCKY (= B, the recommended one) is what the game would use. Every part is sized from these numbers.

export interface Proportions {
  id: 'A' | 'B' | 'C';
  name: string;
  /** Height of the hip joint. */
  hipY: number;
  legX: number;
  legW: number;
  /** Torso: width, height, depth at the bottom; `taper` = the top's scale (a soft bell shape). */
  torsoW: number;
  torsoH: number;
  torsoD: number;
  taper: number;
  /** Head box and its corner radius. */
  headW: number;
  headH: number;
  headD: number;
  headR: number;
  /** Shoulder joint x, arm thickness, upper and fore arm lengths, mitten size. */
  armX: number;
  armW: number;
  upper: number;
  fore: number;
  hand: number;
}

export const VARIANTS: Record<Proportions['id'], Proportions> = {
  A: { id: 'A', name: 'Dumpling', hipY: 0.38, legX: 0.11, legW: 0.17, torsoW: 0.43, torsoH: 0.37, torsoD: 0.31, taper: 0.82, headW: 0.66, headH: 0.56, headD: 0.55, headR: 0.23, armX: 0.236, armW: 0.125, upper: 0.16, fore: 0.14, hand: 0.13 },
  B: { id: 'B', name: 'Cosy three-head', hipY: 0.47, legX: 0.108, legW: 0.165, torsoW: 0.44, torsoH: 0.43, torsoD: 0.3, taper: 0.84, headW: 0.58, headH: 0.5, headD: 0.49, headR: 0.18, armX: 0.246, armW: 0.122, upper: 0.19, fore: 0.17, hand: 0.128 },
  C: { id: 'C', name: 'Tall villager', hipY: 0.6, legX: 0.1, legW: 0.15, torsoW: 0.4, torsoH: 0.48, torsoD: 0.27, taper: 0.9, headW: 0.46, headH: 0.43, headD: 0.4, headR: 0.12, armX: 0.236, armW: 0.11, upper: 0.23, fore: 0.21, hand: 0.11 },
};

export const BLOCKY: Proportions = VARIANTS.B;

/** Where the head's bottom sits (head bone space). */
export const HEAD_BOTTOM = 0.005;

/** Face heights in head bone space. For B the brow rests at 0.36, the value character.ts uses today. */
export function faceLines(P: Proportions): { eyeY: number; browY: number; mouthY: number; eyeX: number } {
  const k = P.headH / 0.5;
  return { eyeY: 0.228 * k, browY: Math.round(0.36 * k * 1000) / 1000, mouthY: 0.1 * k, eyeX: 0.118 * (P.headW / 0.58) };
}

/** The front surface depth of the head box at head bone (x, y). */
export function headFrontZ(P: Proportions, x: number, y: number): number {
  const r = P.headR;
  const dx = Math.max(0, Math.abs(x) - (P.headW / 2 - r));
  const dy = Math.max(0, Math.abs(y - HEAD_BOTTOM - P.headH / 2) - (P.headH / 2 - r));
  return P.headD / 2 - r + Math.sqrt(Math.max(0, r * r - dx * dx - dy * dy));
}
