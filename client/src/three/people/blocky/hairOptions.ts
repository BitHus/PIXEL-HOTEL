// HAIR + BROWS OPTIONS r1 (owner 3 Dec: "the hair and the eyebrows look odd, maybe go without"). DEV ONLY: nothing in the
// game imports this; the options sheet (client/three-hairopts.html) builds the same dolls three ways:
//   A = the game today (figure.ts buildBlocky),
//   B = no brows, SIMPLE hair: 4 smooth styles made of ONE tone (the ramp's base; the light does the shading), a crown that
//       follows the head's own curve (no flat-topped helmet), no fringe blocks, no strands, no dark locks; under a hat only a
//       flush shell at the back and sides (no fringe bar under the brim),
//   C = no brows, no hair: a plain round doll head; hats and clothes carry the look.
// If the owner picks B or C, these builders move into hair.ts / figure.ts (see the report in docs/NEWS.md, FIXLIST O22).
import type { Look, Ramp4 } from '../look3d.ts';
import { fixedColors } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { buildHands, buildHead } from './body.ts';
import { BOTTOMS, buildShoes, buildWaistApron, OUTER, TOPS } from './clothes.ts';
import { buildBlocky } from './figure.ts';
import { hatLow, HATS } from './hats.ts';
import { HEAD_BOTTOM } from './proportions.ts';

export type HairOption = 'A' | 'B' | 'C';
export type SimpleHair = 'crop' | 'bob' | 'long' | 'bun';
export const SIMPLE_HAIRS: SimpleHair[] = ['crop', 'bob', 'long', 'bun'];

/** Old clothing.json hair id -> the simple style it would become under option B (ids stay, only the shape changes). */
export const HAIR_MAP_B: Record<string, SimpleHair> = {
  short: 'crop', buzz: 'crop', mohawk: 'crop', spiky: 'crop', side_swept: 'crop', tonsure: 'crop',
  bob: 'bob', bowl: 'bob', curly: 'bob', fluffy: 'bob',
  long: 'long', braids: 'long', pigtails: 'long',
  ponytail: 'bun', top_knot: 'bun', crown_braid: 'bun',
};

type F = BlockyBuilder;
function dims(f: F): { hw: number; hd: number; t: number; r: number; y: (q: number) => number; k: number } {
  const P = f.P;
  return { hw: P.headW / 2, hd: P.headD / 2, t: HEAD_BOTTOM + P.headH, r: P.headR, y: (q) => HEAD_BOTTOM + q * P.headH, k: P.headW / 0.66 };
}

interface Spec {
  /** Lowest point of the back/side shell (share of the head height). */
  low: number;
  /** Where the shell's front face stands (share of hd; the face stays clear). */
  front: number;
  /** How far the crown comes down the forehead (share of the head height). */
  down: number;
  /** How far the hair stands off the head. */
  grow: number;
  /** Lower edge flare of the shell (1 = straight). */
  flare: number;
}
const SPECS: Record<SimpleHair, Spec> = {
  crop: { low: 0.5, front: 0.75, down: 0.2, grow: 0.024, flare: 1 },
  bob: { low: 0.14, front: 0.8, down: 0.25, grow: 0.034, flare: 1.04 },
  long: { low: 0.1, front: 0.75, down: 0.23, grow: 0.03, flare: 1 },
  bun: { low: 0.5, front: 0.75, down: 0.19, grow: 0.024, flare: 1 },
};

/** Option B hair. `band` = the hat's lower edge (head bone y) or null without a hat; onHair crowns pass null. */
export function simpleHair(f: F, H: Ramp4, style: SimpleHair, band: number | null): void {
  const { hw, hd, t, r, y, k } = dims(f);
  const S = SPECS[style];
  const c = H[1];
  const capped = band !== null;
  // Shell round the back and sides. Under a hat: flush on the sides (EAR FIX), up into the band, the face stays clear.
  const side = capped ? 0.008 : S.grow;
  const z0 = -hd - S.grow;
  const z1 = hd * (capped ? Math.min(S.front, 0.3) : S.front);
  const top = capped ? Math.min(t - 0.03, band + 0.03) : y(1 - S.down) + 0.06;
  f.span('head', hw * 2 + side * 2, y(S.low), top, z1 - z0, c, 0, (z0 + z1) / 2, { r: Math.min(r + side * 0.5, (z1 - z0) / 2 - 0.005), top: 0.04, bot: 0.06, s: 2, taperBot: capped ? 1 : S.flare });
  if (style === 'long') {
    // ONE soft fall down the back (no two locks, no thin dark split).
    f.span('head', hw * 1.25, y(0) - 0.18, y(0.55), 0.17, c, 0, -hd - 0.04, { r: 0.08, top: 0.06, bot: 0.085, s: 2, taperBot: 0.8 });
  }
  if (capped) return;
  // The crown: the head's own rounded box, grown evenly (top radius follows the head's curve, so it is a soft dome, not a
  // flat-topped helmet). Its lower front edge is the whole fringe.
  const g = S.grow;
  // The front is grown less than the rest, so the fringe edge lies close on the forehead (a thick ledge read as a beret).
  f.span('head', hw * 2 + g * 2, y(1 - S.down), t + g, hd * 2 + g * 1.4, c, 0, -g * 0.3, { r: r + g, top: r * 1.05 + g, bot: 0.03, s: 3 });
  if (style === 'bun') f.ball('head', 0.12 * k, c, 0, t + 0.07, -hd * 0.35, 1, 0.9, 1, 2);
}

/** One doll built under an option (A = the game's buildBlocky unchanged). */
export function buildOption(f: F, L: Look, opt: HairOption): void {
  if (opt === 'A') return buildBlocky(f, L);
  buildHead(f, L);
  buildHands(f, L);
  buildShoes(f, L);
  BOTTOMS[L.bottoms]?.(f, L);
  TOPS[L.top]?.(f, L);
  const hat = L.hat ? HATS[L.hat] : undefined;
  if (opt === 'B' && hat?.hides !== 'all') {
    const band = hat && !hat.onHair ? hatLow(f, hat) : null;
    simpleHair(f, L.hair, HAIR_MAP_B[L.hairStyle] ?? 'crop', band);
  }
  if (hat && L.hat) {
    const [a, b] = fixedColors(L.hat, hat.fallback);
    hat.build(f, a, b);
  }
  if (L.outer && OUTER[L.outer]) {
    const [a, b] = fixedColors(L.outer, ['walnut', 'gold']);
    OUTER[L.outer]!(f, a, b);
  } else if (L.apron) buildWaistApron(f);
}
