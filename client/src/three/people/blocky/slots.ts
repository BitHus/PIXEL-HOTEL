// EI-R2 THE NEW SLOTS on the blocky doll (docs/PLAN-EVERYTHING-ITEM.md 5.3): back, hand (the LEFT hand: held3d.ts owns the right),
// face and shoes, one builder per clothing id. SIMPLE HONEST MODELS: each piece reads for what it is and follows the outline rule of
// its rank (5.2), but the polish (motion, finer shapes) is EI-A2's. Colours are the piece's fixed icon colours (look3d fixedColors).
// Budget per slot (5.8): back 280, hand 140, face 60, shoes 80 triangles. Everything stays inside the one baked doll mesh.
import type { PaletteName } from '@pixel-hotel/shared';
import type { Look } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { faceLines } from './proportions.ts';
import { emberGeo, glintGeo } from './rarityFx.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
const SIDES = [['L', -1], ['R', 1]] as const;

const backZ = (f: F): number => -f.P.torsoD / 2;
const shinLen = (f: F): number => {
  const thigh = (f.P.hipY - 0.02) * 0.47;
  return f.P.hipY - 0.02 - thigh;
};

/** BACK: what rises above the shoulders or spreads past the arms (a keg behind the body is invisible from the front). */
export const BACK: Record<string, Piece> = {
  // common: a canvas pack with a bedroll ACROSS the top, wider than the head, and two straps on the chest.
  bedroll_pack: (f, a, b) => {
    const P = f.P;
    const z = backZ(f) - 0.07;
    f.box('chest', P.torsoW * 0.78, P.torsoH * 0.78, 0.15, a, 0, P.torsoH * 0.45, z, { r: 0.05, s: 1 });
    f.ball('chest', 0.085, b, 0, P.torsoH + 0.07, z + 0.01, 5.2, 1, 1, 2);
    for (const sx of [-1, 1]) f.box('chest', 0.05, P.torsoH * 0.9, 0.02, 'walnut', sx * 0.12, P.torsoH * 0.5, P.torsoD / 2 + 0.012, { s: 0, rx: -0.12 });
  },
  // rare: a short cape on the cape bone, flaring past the arms at its hem; a sheen clasp bar over the shoulders.
  short_cape: (f, a, b) => {
    const P = f.P;
    const len = P.torsoH + P.hipY * 0.3;
    f.span('cape', P.torsoW + 0.34, -len, 0.02, 0.05, a, 0, -0.012, { r: 0.025, s: 1, taperTop: 0.58 });
    f.span('cape', P.torsoW + 0.35, -len - 0.004, -len + 0.045, 0.056, b, 0, -0.012, { s: 0 });
    f.span('chest', P.torsoW * P.taper + 0.08, P.torsoH - 0.05, P.torsoH + 0.015, P.torsoD * P.taper + 0.06, b, 0, 0, { r: 0.04, s: 1, kind: 'sheen' });
  },
  // legendary: four glowing moth wings spreading wide and high behind the doll, pale eye spots, motes rising (radiant).
  moth_wings: (f, a, b) => {
    const P = f.P;
    const z = backZ(f) - 0.05;
    for (const [, sx] of SIDES) {
      f.box('chest', 0.46, 0.34, 0.02, a, sx * 0.32, P.torsoH + 0.1, z, { r: 0.09, flat: true, rz: sx * 0.55, ry: sx * 0.3, kind: 'glow' });
      // the lower pair in the deeper accent (icon colour 2), so the wings keep a shade side on a pale card
      f.box('chest', 0.3, 0.22, 0.02, b, sx * 0.26, P.torsoH * 0.25, z, { r: 0.08, flat: true, rz: -sx * 0.45, ry: sx * 0.3 });
      f.ball('chest', 0.05, 'walnut', sx * 0.4, P.torsoH + 0.16, z - 0.02, 1, 1, 0.3, 1);
      f.add('chest', glintGeo(0.05, sx > 0 ? 1 : 2), 'white', sx * 0.52, P.torsoH + 0.3, z - 0.03, { kind: 'spark' });
    }
    for (let i = 0; i < 4; i++) f.add('chest', emberGeo(0.024, i), 'butter', (i - 1.5) * 0.22, P.torsoH + 0.2 + (i % 2) * 0.12, z - 0.06, { kind: 'ember' });
  },
};

/** HAND: held in the LEFT hand (hand bone space: the hand hangs down along -y, the figure faces +z; the fist is at y -0.03). */
export const HAND: Record<string, Piece> = {
  // common: a wooden tankard with a foam top and a side handle.
  tankard: (f, a, b) => {
    f.box('handL', 0.12, 0.14, 0.12, a, 0, -0.08, 0.08, { r: 0.03, s: 1 });
    f.box('handL', 0.126, 0.02, 0.126, 'walnut', 0, -0.03, 0.08, { s: 0 });
    f.ball('handL', 0.062, b, 0, -0.005, 0.08, 1, 0.55, 1, 1);
    f.box('handL', 0.03, 0.08, 0.05, a, -0.075, -0.08, 0.08, { r: 0.012, s: 0 });
  },
  // rare: a hand lantern hanging from the fist: a gold frame, a warm glowing core, a sheen cap.
  hand_lantern: (f, a, b) => {
    f.box('handL', 0.018, 0.07, 0.018, 'walnut', 0, -0.09, 0, { s: 0 });
    f.box('handL', 0.13, 0.16, 0.13, a, 0, -0.2, 0, { r: 0.03, s: 1, kind: 'metal' });
    f.box('handL', 0.096, 0.12, 0.14, b, 0, -0.2, 0, { r: 0.02, s: 0, kind: 'glow' });
    f.box('handL', 0.15, 0.035, 0.15, a, 0, -0.11, 0, { r: 0.015, s: 0, kind: 'sheen' });
  },
  // ultra rare: a tall staff that rises over the head, a glowing orb on top with star glints (twinkle).
  orb_staff: (f, a, b) => {
    f.span('handL', 0.045, -0.3, 1.0, 0.045, b, 0, 0.02, { r: 0.018, s: 0 });
    f.box('handL', 0.09, 0.06, 0.09, 'gold', 0, 0.98, 0.02, { r: 0.02, s: 0, kind: 'metal' });
    f.ball('handL', 0.085, a, 0, 1.08, 0.02, 1, 1, 1, 1, { kind: 'glow' });
    for (let i = 0; i < 3; i++) f.add('handL', glintGeo(0.045, i + 3), 'white', (i - 1) * 0.11, 1.12 + (i % 2) * 0.06, 0.06, { kind: 'spark' });
  },
};

/** FACE: on the head bone, just in front of the face; big shapes only (a doll head is about 40 px on a phone). */
export const FACE: Record<string, Piece> = {
  // common: two brass rims round the eyes with sky lenses and a bridge.
  spectacles: (f, a, b) => {
    const F = faceLines(f.P);
    const z = f.P.headD / 2 + 0.014;
    for (const [, sx] of SIDES) {
      f.box('head', 0.13, 0.11, 0.014, a, sx * F.eyeX, F.eyeY, z, { r: 0.04, s: 0, kind: 'metal' });
      f.box('head', 0.096, 0.076, 0.012, b, sx * F.eyeX, F.eyeY, z + 0.006, { r: 0.03, s: 0 });
    }
    f.box('head', Math.max(0.03, F.eyeX * 2 - 0.13), 0.022, 0.014, a, 0, F.eyeY + 0.02, z, { s: 0, kind: 'metal' });
  },
};

/** SHOES: a shoe piece REPLACES the plain coloured boots (look.shoes stays the colour of those). */
export const SHOES: Record<string, Piece> = {
  // common: chunky wooden clogs with a tan band.
  clogs: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.03;
    for (const [s] of SIDES) {
      f.span(`shin${s}`, w, y, y + 0.1, w + 0.1, a, 0, 0.045, { r: 0.04, top: 0.04, bot: 0.01, s: 1 });
      f.span(`shin${s}`, w + 0.006, y + 0.06, y + 0.09, w + 0.106, b, 0, 0.045, { s: 0 });
    }
  },
  // common: soft shoes with a long point that curls up a little.
  pointed_shoes: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.012;
    for (const [s] of SIDES) {
      f.span(`shin${s}`, w, y, y + 0.09, w + 0.06, a, 0, 0.025, { r: 0.04, top: 0.04, bot: 0.012, s: 1 });
      f.box(`shin${s}`, w * 0.8, 0.16, 0.05, a, 0, y + 0.04, 0.1 + w / 2, { r: 0.02, s: 0, rx: Math.PI / 2 - 0.35, taperTop: 0.2 });
      f.span(`shin${s}`, w + 0.006, y, y + 0.02, w + 0.066, b, 0, 0.025, { s: 0 });
    }
  },
};

/** The looks-only SET EXTRA (clothingSets.ts wornSet): a ring of small glints round the feet in the set's colour. */
export function buildSetSparkle(f: F, color: PaletteName): void {
  const y = -shinLen(f) + 0.02;
  for (let i = 0; i < 4; i++) {
    const s = i < 2 ? 'L' : 'R';
    const sx = i % 2 === 0 ? -1 : 1;
    f.add(`shin${s}`, glintGeo(0.04, 10 + i), color, sx * 0.09, y, 0.06 * sx, { kind: 'spark' });
  }
}

/** Builds the look's back, hand and face pieces and the set extra (figure.ts buildBlocky calls it after the clothes; shoes go first). */
export function buildNewSlots(f: F, L: Look, fixed: (id: string) => [PaletteName, PaletteName]): void {
  const put = (table: Record<string, Piece>, id: string | undefined): void => {
    if (!id || !table[id]) return;
    const [a, b] = fixed(id);
    table[id]!(f, a, b);
  };
  put(BACK, L.back);
  put(HAND, L.hand);
  put(FACE, L.face);
  if (L.setColor) buildSetSparkle(f, L.setColor);
}

