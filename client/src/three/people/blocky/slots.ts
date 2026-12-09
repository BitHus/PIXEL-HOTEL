// EI-R2 THE NEW SLOTS on the blocky doll (docs/PLAN-EVERYTHING-ITEM.md 5.3): back, hand (the LEFT hand: held3d.ts owns the right),
// face and shoes, one builder per clothing id. Colours are the piece's fixed icon colours (look3d fixedColors).
// EI-A2 (artist 9 Dec): the 'simple honest' models redone to read at phone size in the play view: every back piece rises over the
// shoulder line or spreads past the arms (a pack behind the big head is invisible from the front), hand pieces are big and hang
// clear of the body, the face piece frames the eyes, shoes change the foot's outline (point, chunky toe). Rank ladder (rarityFx.ts):
// common none, rare one SHEEN accent, ultra rare 2 to 4 glints + glow, legendary glow + motes + a shape no other piece has.
// Triangles (5.8 budget back 280, hand 140, face 60, shoes 80) are spent where the camera sees them: flat two-sided sheets for wings,
// s0 bands, s1 balls. Everything stays inside the one baked doll mesh (no new draw call).
import type { PaletteName } from '@pixel-hotel/shared';
import type { Look } from '../look3d.ts';
import type { BoneName } from '../rig3d.ts';
import type { BlockyBuilder, PartOpts } from './builder.ts';
import { faceLines } from './proportions.ts';
import { emberGeo, glintGeo } from './rarityFx.ts';
import { capeSpec } from './clothes.ts';
import { addDrape, wingGrid, wingSpot, type WingForm } from './drape.ts';
import { flatPoly, oval, ring, sheet } from './shapes.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
type Pt = [number, number];
const SIDES = [['L', -1], ['R', 1]] as const;
const PI = Math.PI;

const backZ = (f: F): number => -f.P.torsoD / 2;
const shinLen = (f: F): number => {
  const thigh = (f.P.hipY - 0.02) * 0.47;
  return f.P.hipY - 0.02 - thigh;
};

// ---------- BACK ----------
/** LANTERN-MOTH WING outlines (right wing; ribs from the root at (0, 0), x outward, y up, leading edge first). EI-A2 r4: a real
 *  moth shape, not a paddle: a FOREWING that sweeps up and out to a rounded apex with a waisted outer edge, and a HINDWING whose
 *  lower edge is scalloped and ends in a tail. Tops stay below the head top; the tails end above the ankles. */
const FORE: Pt[] = [[0.2, 0.2], [0.46, 0.33], [0.72, 0.4], [0.9, 0.38], [0.93, 0.27], [0.84, 0.14], [0.8, 0.0], [0.62, -0.1], [0.3, -0.09]];
const HIND: Pt[] = [[0.44, 0.05], [0.62, -0.05], [0.68, -0.19], [0.63, -0.3], [0.62, -0.39], [0.53, -0.43], [0.5, -0.53], [0.44, -0.56], [0.36, -0.47], [0.25, -0.47], [0.1, -0.28]];
/** Colour bands along every rib: butter heart, orange field, dark margin. */
const WING_BANDS = [0, 0.48, 0.84, 1];
/** The forewings cup FORWARD (their tips come round beside the big head, so both show from the front and from behind); the
 *  hindwings cup and sweep BACK (they show broad from the side, where the forewings are a crescent). */
const FORE_FORM: WingForm = { cup: -0.34, flute: 0.026, lean: 0.22 };
const HIND_FORM: WingForm = { cup: 0.34, flute: 0.02 };
/** The eye spot on the forewing (in the part that shows beside the head). */
const WING_EYE: Pt = [0.66, 0.2];

/** BACK: what rises above the shoulders or spreads past the arms (a keg behind the body is invisible from the front). */
export const BACK: Record<string, Piece> = {
  // common (oak + forest): an oak pack with a fat forest bedroll strapped ACROSS its top. The roll is wider than the big head, so
  // its two ends (cream spiral, walnut ties) show beside the head from the front; the straps run down the chest.
  bedroll_pack: (f, a, b) => {
    const P = f.P;
    const z = backZ(f) - 0.08;
    f.box('chest', P.torsoW * 0.82, P.torsoH * 0.86, 0.17, a, 0, P.torsoH * 0.44, z, { r: 0.05, s: 1 });
    f.box('chest', P.torsoW * 0.6, 0.1, 0.03, 'walnut', 0, P.torsoH * 0.62, z - 0.085, { s: 0 });
    const ry = P.torsoH + 0.06;
    const rz = z + 0.01;
    const len = P.headW + 0.36;
    f.box('chest', len, 0.18, 0.18, b, 0, ry, rz, { r: 0.085, s: 1 });
    for (const [, sx] of SIDES) {
      f.box('chest', 0.045, 0.2, 0.2, 'walnut', sx * len * 0.3, ry, rz, { s: 0 });
      // the rolled end: a cream spiral disc facing out
      f.add('chest', oval(0.13, 0.13, 7), 'cream', sx * (len / 2 + 0.002), ry, rz, { ry: sx * PI / 2 });
      f.add('chest', oval(0.05, 0.05, 5), 'forest', sx * (len / 2 + 0.006), ry, rz, { ry: sx * PI / 2 });
      f.box('chest', 0.055, P.torsoH * 0.95, 0.02, 'walnut', sx * 0.12, P.torsoH * 0.5, P.torsoD / 2 + 0.012, { s: 0, rx: -0.12 });
    }
  },
  // rare (crimson + gold): a SHOULDER CAPELET that flares past the arms (the outline rule, seen from the front), a gold SHEEN hem
  // on it, and the short cape behind on the cape bone (it swings with the walk) with a gold hem.
  short_cape: (f, a, b) => {
    const P = f.P;
    const h = P.torsoH;
    // r4 (the flat capelet with a gold band read as a TRAY with a rim): CLOTH. A shoulder capelet falls from under the head over
    // the arms in soft folds to a wavy hem (open at the throat, where the shirt shows), and the cape itself hangs behind to the
    // hips on the cape bone (it swings with the walk). Crimson outside, a darker lining inside, a narrow gold hem (SHEEN).
    addDrape(f, 'chest', { a0: -2.62, a1: 2.62, top: { rx: 0.2, rz: 0.16, y: h + 0.02 }, hem: { rx: P.torsoW / 2 + 0.2, rz: P.torsoD / 2 + 0.13, y: h * 0.4 }, folds: 5, depth: 0.04, rows: [0, 0.5, 0.86, 1], billow: 0.03 }, a, 'rust', b, 'sheen');
    addDrape(f, 'cape', capeSpec(f, P.torsoH + P.hipY * 0.55, 0.2, 3, 0.045, 0.9), a, 'rust', b, 'sheen');
    // the clasp: two gold discs joined by a chain at the throat
    for (const [, sx] of SIDES) f.add('chest', oval(0.07, 0.07, 6), b, sx * 0.1, h - 0.06, P.torsoD / 2 + 0.065, { rx: -0.3, kind: 'metal' });
    f.box('chest', 0.2, 0.018, 0.012, b, 0, h - 0.075, P.torsoD / 2 + 0.06, { s: 0, kind: 'metal' });
  },
  // legendary (butter + orange): LANTERN-MOTH WINGS, a shape no other piece has. EI-A2 r4: four wings that grow from ONE point
  // between the shoulders (a fuzzy cream thorax hides the joint). Each is a cupped, fluted SHEET (drape.ts wingGrid) in three
  // colour bands that follow its outline (butter heart, orange field, walnut margin); the forewings carry an ink / cyan EYE. Forewings and hindwings sweep back at different angles and curve, so no view sees them edge-on as a line. They softly
  // fold and open (rarityFx.ts addWingFold: the tips bend more than the roots; reduced motion = still), lift with the walk
  // (cape bone), glow a little ('wing' kind, two-sided) and 4 motes rise (radiant).
  moth_wings: (f, a, b) => {
    // the moth's fuzzy body: it carries the wing roots back past the deep doll head (a wing root on the spine ran INSIDE the head)
    f.ball('cape', 0.07, 'cream', 0, -0.08, -0.1, 1, 1.5, 1.6, 1);
    for (const [, sx] of SIDES) {
      const fo: PartOpts = { ry: sx * 0.28, rx: -0.12, kind: 'wing' };
      const ho: PartOpts = { ry: sx * 0.15, rx: 0.06, kind: 'wing' };
      const at = [sx * 0.02, -0.06, -0.16] as const;
      const fore = wingGrid(FORE, WING_BANDS, FORE_FORM, sx);
      const hind = wingGrid(HIND, WING_BANDS, HIND_FORM, sx);
      ([a, b, 'plum'] as const).forEach((c, k) => {
        f.add('cape', sheet(hind, k, k + 1), c, at[0], at[1], -0.08, ho);
        f.add('cape', sheet(fore, k, k + 1), c, ...at, fo);
      });
      const spot = (c: PaletteName, p: Pt, r: number, n: number, off: number): void => {
        for (const g of wingSpot(p, r, r, n, FORE_FORM, sx, off)) f.add('cape', g, c, ...at, fo);
      };
      spot('ink', WING_EYE, 0.105, 6, 0.012);
      spot('cyan', WING_EYE, 0.07, 5, 0.02);
    }
    for (let i = 0; i < 4; i++) f.add('cape', emberGeo(0.024, i), i % 2 ? 'butter' : 'white', (i - 1.5) * 0.3, 0.05 + (i % 2) * 0.2, -0.22, { kind: 'ember' });
  },
};

// ---------- HAND ----------
/** HAND: held in the LEFT hand (hand bone space: the hand hangs down along -y, the figure faces +z; the fist is at y -0.03). The
 *  piece sits OUTSIDE the fist (-x), so it hangs clear of the body. */
export const HAND: Record<string, Piece> = {
  // common (oak + cream): a big oak tankard held by its handle: two steel hoops, a foam head spilling over the rim.
  tankard: (f, a, b) => {
    const x = -0.15;
    const y = -0.04;
    const z = 0.03;
    f.box('handL', 0.19, 0.23, 0.19, a, x, y, z, { r: 0.045, s: 1 });
    for (const dy of [-0.065, 0.055]) f.box('handL', 0.198, 0.03, 0.198, 'steel', x, y + dy, z, { s: 0 });
    f.ball('handL', 0.104, b, x, y + 0.12, z, 1, 0.55, 1, 2);
    f.ball('handL', 0.04, b, x + 0.06, y + 0.07, z + 0.085, 1, 1.5, 1, 1);
    // the handle loop between the mug and the fist
    f.box('handL', 0.05, 0.13, 0.04, a, -0.02, y, z, { s: 0 });
  },
  // rare (gold + orange): a hand lantern hanging from the fist by a bail: a gold roof with a SHEEN, four gold posts round warm
  // glowing panes, a dark base, a gold ring on top.
  hand_lantern: (f, a, b) => {
    // r3 (a square box read as a little gold house at the feet): a ROUND glowing lantern held up close under the fist, at knee
    // height: a soft butter glass globe in an orange glow, gold bands round it, a gold cap with a SHEEN and a ring.
    const y = -0.17;
    f.box('handL', 0.016, 0.03, 0.016, 'walnut', 0, -0.05, 0, { s: 0 });
    f.box('handL', 0.17, 0.17, 0.17, 'butter', 0, y, 0, { r: 0.075, s: 1, kind: 'glow' });
    f.box('handL', 0.13, 0.19, 0.13, b, 0, y, 0, { r: 0.05, s: 0, kind: 'glow' });
    for (const dy of [-0.075, 0.075]) f.box('handL', 0.18, 0.025, 0.18, a, 0, y + dy, 0, { s: 0, kind: 'metal' });
    f.spike('handL', 0.17, 0.075, 0.17, a, 0, y + 0.087, 0, { kind: 'sheen' });
    f.box('handL', 0.14, 0.03, 0.14, 'walnut', 0, y - 0.095, 0, { s: 0 });
    f.ball('handL', 0.03, a, 0, y + 0.17, 0, 1, 1, 0.5, 1, { kind: 'metal' });
  },
  // ultra rare (cyan + oak): a tall staff leaning out past the head, a gold claw of three prongs cradling a big GLOWING orb with a
  // white core, three star glints round it (twinkle), a sky ribbon under the claw.
  orb_staff: (f, a, b) => {
    const o: PartOpts = { rz: 0.16 };
    const top = 1.02;
    // points along the leaning staff (rz turns +y toward -x, outward for the left hand)
    const at = (h: number): [number, number] => [-Math.sin(0.16) * h, Math.cos(0.16) * h];
    const [mx, my] = at(0.36);
    f.box('handL', 0.05, 1.32, 0.05, b, mx, my, 0.02, { s: 0, ...o });
    for (const h of [0.9]) {
      const [hx, hy] = at(h);
      f.box('handL', 0.07, 0.04, 0.07, 'gold', hx, hy, 0.02, { s: 0, ...o, kind: 'metal' });
    }
    const [cx, cy] = at(top);
    for (const ang of [0, 2.1, 4.2]) f.spike('handL', 0.04, 0.2, 0.04, 'gold', cx + Math.cos(ang) * 0.05, cy - 0.04, 0.02 + Math.sin(ang) * 0.05, { rz: 0.16 - Math.cos(ang) * 0.35, rx: Math.sin(ang) * 0.35, kind: 'metal' });
    f.ball('handL', 0.11, a, cx, cy + 0.11, 0.02, 1, 1, 1, 2, { kind: 'glow' });
    f.ball('handL', 0.05, 'white', cx - 0.02, cy + 0.14, 0.09, 1, 1, 0.5, 1, { kind: 'glow' });
    f.add('handL', flatPoly([[0, 0], [0.05, -0.02], [0.1, -0.16], [0.06, -0.18]]), 'sky', cx + 0.03, cy - 0.06, 0.06, { ry: 0.3 });
    for (let i = 0; i < 2; i++) f.add('handL', glintGeo(0.055, i + 3), 'white', cx + (i ? 0.15 : -0.14), cy + 0.14 + i * 0.12, 0.05, { kind: 'spark' });
  },
};

// ---------- FACE ----------
/** FACE: on the head bone, just in front of the face; big shapes only (a doll head is about 40 px on a phone). */
export const FACE: Record<string, Piece> = {
  // common (gold + sky): round brass rims AROUND the eyes (the eyes show through), a bridge and a sky glint on each rim; no temple
  // arms (on the rounded doll head they floated outside its outline).
  spectacles: (f, a, b) => {
    const F = faceLines(f.P);
    const z = f.P.headD / 2 + 0.012;
    for (const [, sx] of SIDES) {
      f.add('head', ring(0.088, 0.064, 8), a, sx * F.eyeX, F.eyeY, z, { kind: 'metal' });
      f.add('head', oval(0.03, 0.03, 4), b, sx * F.eyeX - 0.045, F.eyeY + 0.045, z + 0.002);
    }
    f.box('head', F.eyeX * 2 - 0.17, 0.02, 0.014, a, 0, F.eyeY + 0.02, z, { s: 0, kind: 'metal' });
  },
};

// ---------- SHOES ----------
/** SHOES: a shoe piece REPLACES the plain coloured boots (look.shoes stays the colour of those). */
export const SHOES: Record<string, Piece> = {
  // common (oak + tan): chunky wooden clogs, longer than the foot with a raised round toe, a tan strap over the instep and a dark
  // heel sole.
  clogs: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.06;
    for (const [s] of SIDES) {
      f.span(`shin${s}`, w, y + 0.03, y + 0.14, w + 0.16, a, 0, 0.07, { r: 0.07, top: 0.05, bot: 0.012, s: 1 });
      f.box(`shin${s}`, w * 0.8, 0.07, 0.12, a, 0, y + 0.11, 0.2 + w / 2 - 0.05, { r: 0.03, s: 0, rx: -0.6 });
      f.box(`shin${s}`, w + 0.012, 0.045, 0.06, b, 0, y + 0.11, 0.07, { s: 0 });
      // r3: a painted red flower dot on the raised toe (the clog's read at phone size; the dark sole went to pay for it)
      f.add(`shin${s}`, oval(0.06, 0.05, 6), 'red', 0, y + 0.125, 0.19 + w / 2 - 0.02, { rx: -0.6 });
      f.add(`shin${s}`, oval(0.025, 0.025, 4), 'butter', 0, y + 0.127, 0.195 + w / 2 - 0.015, { rx: -0.6 });
    }
  },
  // common (crimson + night): soft shoes with a LONG point curling up at the tip, a night cuff and a night pompom on the tip.
  pointed_shoes: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.014;
    for (const [s] of SIDES) {
      f.span(`shin${s}`, w, y, y + 0.1, w + 0.07, a, 0, 0.03, { r: 0.045, top: 0.045, bot: 0.012, s: 1 });
      f.spike(`shin${s}`, w * 0.85, 0.2, 0.075, a, 0, y + 0.035, 0.06 + w / 2, { rx: PI / 2 - 0.18 });
      f.spike(`shin${s}`, 0.05, 0.09, 0.04, a, 0, y + 0.06, 0.25 + w / 2, { rx: 0.5 });
      f.ball(`shin${s}`, 0.03, b, 0, y + 0.14, 0.3 + w / 2, 1, 1, 1, 1);
      f.box(`shin${s}`, w + 0.012, 0.03, w + 0.012, b, 0, y + 0.1, 0.0, { s: 0 });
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
