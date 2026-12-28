// Blocky avatar proportions (units: 1 = one build cell; the figure faces +z, feet at y 0). Every part is sized from these numbers.
// DOLL CHARACTERS (owner 2 Dec: "very simple, not really people, more little dolls; clothes are the star"): three doll variants
// (dA cube head, dB bean, dC toy) plus the old B ('off'). ONE constant below picks what the game uses.
import { pageSearch } from '../../../api/pageQuery.ts';

export interface Proportions {
  id: 'A' | 'B' | 'C' | 'dA' | 'dB' | 'dC' | 'dD' | 'dE';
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
  /** Doll face (two dot eyes, a tiny mouth, a blush, no nose, no ears). Absent = the classic face. */
  doll?: boolean;
  /** DOLL D (24 Dec): arms and legs are one soft tube over the elbow and the knee, mitten hands without a seam, boots with a cuff. */
  soft?: boolean;
  /** DOLL E (29 Dec, a trial): cloth grain, stitches and metal from the shared detail layers (people/rugged/detailTex.ts), finer shells, no blush. */
  detail?: boolean;
  /** How far the hanging arms stand out (radians); default 0.3 for a soft doll. */
  armOut?: number;
}

export const VARIANTS: Record<'A' | 'B' | 'C', Proportions> = {
  A: { id: 'A', name: 'Dumpling', hipY: 0.38, legX: 0.11, legW: 0.17, torsoW: 0.43, torsoH: 0.37, torsoD: 0.31, taper: 0.82, headW: 0.66, headH: 0.56, headD: 0.55, headR: 0.23, armX: 0.236, armW: 0.125, upper: 0.16, fore: 0.14, hand: 0.13 },
  B: { id: 'B', name: 'Cosy three-head', hipY: 0.47, legX: 0.108, legW: 0.165, torsoW: 0.44, torsoH: 0.43, torsoD: 0.3, taper: 0.84, headW: 0.58, headH: 0.5, headD: 0.49, headR: 0.18, armX: 0.246, armW: 0.122, upper: 0.19, fore: 0.17, hand: 0.128 },
  C: { id: 'C', name: 'Tall villager', hipY: 0.6, legX: 0.1, legW: 0.15, torsoW: 0.4, torsoH: 0.48, torsoD: 0.27, taper: 0.9, headW: 0.46, headH: 0.43, headD: 0.4, headR: 0.12, armX: 0.236, armW: 0.11, upper: 0.23, fore: 0.21, hand: 0.11 },
};

/** The doll variants (total height about 1.1 to 1.2 cells against 1.4; the head is 46 to 54 percent of it). */
export const DOLLS: Record<'A' | 'B' | 'C' | 'D' | 'E', Proportions> = {
  // A: a big rounded cube head on a tiny stubby body, no neck, short block limbs.
  // r2 (2 Dec): a little more body (torso 0.34, head 48%) so the clothes read as big colour blocks under the head.
  // Clothing r1 (2 Dec): legs 0.27 -> 0.3 and torso 0.35 (head 46%): trousers, skirts and boots were a 10 px sliver on a phone.
  A: { id: 'dA', name: 'Doll A: cube head', doll: true, hipY: 0.3, legX: 0.105, legW: 0.17, torsoW: 0.47, torsoH: 0.35, torsoD: 0.33, taper: 0.9, headW: 0.74, headH: 0.58, headD: 0.6, headR: 0.19, armX: 0.27, armW: 0.14, upper: 0.14, fore: 0.11, hand: 0.15 },
  // B: a bean body (wide at the belly, soft shoulders), a round-box head, thin noodle arms and legs.
  B: { id: 'dB', name: 'Doll B: bean', doll: true, hipY: 0.31, legX: 0.085, legW: 0.11, torsoW: 0.5, torsoH: 0.36, torsoD: 0.38, taper: 0.78, headW: 0.68, headH: 0.56, headD: 0.58, headR: 0.27, armX: 0.285, armW: 0.085, upper: 0.17, fore: 0.15, hand: 0.12 },
  // C: a chunky toy figure: boxy head, thick block arms and legs, big mitten hands.
  C: { id: 'dC', name: 'Doll C: toy', doll: true, hipY: 0.29, legX: 0.12, legW: 0.2, torsoW: 0.5, torsoH: 0.34, torsoD: 0.36, taper: 0.96, headW: 0.64, headH: 0.52, headD: 0.54, headR: 0.1, armX: 0.3, armW: 0.15, upper: 0.13, fore: 0.11, hand: 0.17 },
  // D (OWNER 24 Dec, Desktop\Bladen\doll-keuze.png): A's head as it was (every hat and face piece keeps fitting), a slightly taller body that
  // narrows to the shoulders, slim arms standing free of it (pose3d ARM_OUT) and longer legs in real boots.
  D: { id: 'dD', name: 'Doll D: taller, free arms, boots', doll: true, soft: true, hipY: 0.355, legX: 0.114, legW: 0.165, torsoW: 0.47, torsoH: 0.375, torsoD: 0.33, taper: 0.82, headW: 0.74, headH: 0.58, headD: 0.6, headR: 0.19, armX: 0.24, armW: 0.13, upper: 0.155, fore: 0.13, hand: 0.155 },
  // E (OWNER 28 Dec, 'poppetje B', Desktop\Bladen\poppetje-b2.png), a TRIAL behind ?doll=E: a smaller head, broad shoulders, longer legs, stout
  // arms with big fists; as tall as D, so doors, hats' room and seats stay as they are.
  E: { id: 'dE', name: 'Doll E: rugged', doll: true, soft: true, detail: true, armOut: 0.17, hipY: 0.41, legX: 0.122, legW: 0.2, torsoW: 0.49, torsoH: 0.45, torsoD: 0.36, taper: 0.98, headW: 0.56, headH: 0.475, headD: 0.52, headR: 0.15, armX: 0.292, armW: 0.158, upper: 0.18, fore: 0.15, hand: 0.18 },
};

/** WHICH FIGURE THE GAME USES (the owner flips it here): 'A' | 'B' | 'C' = a doll, 'off' = the old cosy three-head (B above).
 *  In a dev build the page URL can override it: ?doll=A|B|C|D|E|off (tools and sheets). */
export type DollChoice = 'A' | 'B' | 'C' | 'D' | 'E' | 'off';
export const BLOCKY_DOLL_VARIANT: DollChoice = 'D';

function chosen(): DollChoice {
  try {
    if (import.meta.env?.DEV && typeof location !== 'undefined') {
      const q = new URLSearchParams(pageSearch()).get('doll');
      if (q === 'A' || q === 'B' || q === 'C' || q === 'D' || q === 'E' || q === 'off') return q;
    }
  } catch {
    /* no location or env: the constant */
  }
  return BLOCKY_DOLL_VARIANT;
}
const pick = chosen();

export const BLOCKY: Proportions = pick === 'off' ? VARIANTS.B : DOLLS[pick];

/** Where the waiter's tray rides (own avatar space): at the carrying hands (0.86 high, 0.4 forward on the classic body). */
export function trayAt(P: Proportions = BLOCKY): { y: number; z: number } {
  // A doll carries it low at the belly and a bit forward, so the mugs stop under the big face (r2: at the chest they hid it).
  if (P.doll) return { y: P.hipY + P.torsoH * 0.45, z: Math.max(0.32, P.headD / 2 + 0.06) };
  return { y: P.hipY + P.torsoH - 0.04, z: Math.max(0.26, P.upper + P.fore + 0.04) };
}

/** Where the head's bottom sits (head bone space). */
export const HEAD_BOTTOM = 0.005;

const r3 = (n: number): number => Math.round(n * 1000) / 1000;

/** DOLL BROWS (r3): 'mood' = two tiny dark dashes tight over the eyes, shown ONLY for a mood that needs them (sad, angry,
 *  surprised, a swing); neutral and happy faces have none. 'none' = no brow geometry at all (the mood reads from eyes and
 *  mouth). In a dev build ?brows=none|mood overrides it (sheets). OWNER 3 Dec late (ROADMAP L11, FIXLIST O22 C): 'none',
 *  no brows on any face (the brow bones stay in the rig so poses and saves are unchanged; they carry no geometry). */
export type DollBrows = 'none' | 'mood';
export const DOLL_BROWS_CHOICE: DollBrows = 'none';
function chosenBrows(): DollBrows {
  try {
    if (import.meta.env?.DEV && typeof location !== 'undefined') {
      const q = new URLSearchParams(pageSearch()).get('brows');
      if (q === 'none' || q === 'mood') return q;
    }
  } catch {
    /* the constant */
  }
  return DOLL_BROWS_CHOICE;
}
export const DOLL_BROWS: DollBrows = chosenBrows();

/** Doll face part sizes (head bone units), all scaled from the head width (k = 1 on a 0.66 wide head). */
export function dollFace(P: Proportions): { k: number; eyeW: number; eyeH: number; browW: number; browT: number; browGap: number } {
  const k = P.headW / 0.66;
  return { k, eyeW: 0.078 * k, eyeH: 0.092 * k, browW: 0.056 * k, browT: 0.017 * k, browGap: 0.03 * k };
}

/** Face heights in head bone space. For B the brow rests at 0.36, the value character.ts uses today. */
export function faceLines(P: Proportions): { eyeY: number; browY: number; mouthY: number; eyeX: number } {
  // Doll: low-set eyes wide apart (the cute proportion) and a mouth close under them. r3 (owner 2 Dec: "strange eyebrows"):
  // the brow rests TIGHT over the eye dot (was 0.12 over the eye centre: it floated a full eye height above the dot).
  if (P.doll) {
    const e = dollFace(P);
    const eyeY = 0.37 * P.headH;
    return { eyeY, browY: r3(eyeY + e.eyeH / 2 + e.browGap), mouthY: 0.2 * P.headH, eyeX: 0.215 * P.headW };
  }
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
