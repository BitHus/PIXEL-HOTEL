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
import { flatPoly, oval, ring } from './shapes.ts';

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

/** A flat sheet seen from both sides (flatPoly is one-sided): `pts` = the outline facing +z (a fan from the first point, so it
 *  must be star-shaped round it); the back face is the mirror, set `gap` behind. */
function sheet(f: F, bone: BoneName, pts: readonly Pt[], c: PaletteName, x: number, y: number, z: number, o: PartOpts = {}, gap = 0.006): void {
  f.add(bone, flatPoly(pts), c, x, y, z, o);
  const back = flatPoly(pts.map(([px, py]) => [-px, py] as const));
  back.translate(0, 0, gap);
  f.add(bone, back, c, x, y, z, { ...o, ry: (o.ry ?? 0) + PI });
}
const mirror = (pts: readonly Pt[], sx: number): Pt[] => pts.map(([x, y]) => [x * sx, y]);
const shrink = (pts: readonly Pt[], k: number, dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x * k + dx, y * k + dy]);

// ---------- BACK ----------
/** Moth wing outlines (right side, x outward from the spine, y up; fans from the root). */
const UPPER_WING: Pt[] = [[0, 0], [0.14, -0.02], [0.42, 0.12], [0.7, 0.38], [0.86, 0.64], [0.84, 0.84], [0.7, 0.93], [0.48, 0.86], [0.24, 0.6], [0.06, 0.22]];
const LOWER_WING: Pt[] = [[0, 0], [0.08, -0.02], [0.28, -0.13], [0.42, -0.3], [0.45, -0.44], [0.37, -0.53], [0.24, -0.45], [0.06, -0.18]];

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
    f.span('chest', P.torsoW + 0.44, h * 0.16, h + 0.035, P.torsoD + 0.17, a, 0, -0.012, { r: 0.12, top: 0.1, bot: 0.03, s: 1, taperTop: 0.48 });
    f.span('chest', P.torsoW + 0.46, h * 0.16 - 0.012, h * 0.16 + 0.034, P.torsoD + 0.19, b, 0, -0.012, { r: 0.12, top: 0.012, bot: 0.012, s: 1, kind: 'sheen' });
    // the open front: a dark parting from the clasp down to the hem
    f.box('chest', 0.03, h * 0.7, 0.03, 'outline', 0, h * 0.52, (P.torsoD + 0.17) / 2 - 0.035, { s: 0, rx: -0.45 });
    const len = P.torsoH + P.hipY * 0.55;
    f.span('cape', P.torsoW + 0.36, -len, 0.02, 0.05, a, 0, -0.03, { r: 0.025, s: 1, taperTop: 0.62 });
    f.span('cape', P.torsoW + 0.37, -len - 0.004, -len + 0.045, 0.056, b, 0, -0.03, { s: 0 });
    // the clasp: two gold discs joined by a chain at the throat
    for (const [, sx] of SIDES) f.add('chest', oval(0.07, 0.07, 6), b, sx * 0.1, h - 0.06, P.torsoD / 2 + 0.065, { rx: -0.3, kind: 'metal' });
    f.box('chest', 0.2, 0.018, 0.012, b, 0, h - 0.075, P.torsoD / 2 + 0.06, { s: 0, kind: 'metal' });
  },
  // legendary (butter + orange): LANTERN-MOTH WINGS, a shape no other piece has. Four glowing wings on the cape bone (they lift
  // with the walk): the upper pair rises over the head and spreads far past the arms, a cyan eye spot on each, orange rims; two
  // feathered antennae over the head; up to 6 motes rising (radiant) and two glints on the wing tips.
  moth_wings: (f, a, b) => {
    const z = -0.03;
    for (const [, sx] of SIDES) {
      const o: PartOpts = { ry: sx * 0.06, rx: -0.1 };
      const up = mirror(UPPER_WING, sx);
      const lo = mirror(LOWER_WING, sx);
      sheet(f, 'cape', up, b, sx * 0.04, -0.03, z, { ...o, kind: 'glow' });
      sheet(f, 'cape', shrink(up, 0.8, sx * 0.05, 0.07), a, sx * 0.04, -0.03, z + 0.004, { ...o, kind: 'glow' }, 0.014);
      sheet(f, 'cape', lo, b, sx * 0.04, -0.06, z, { ...o, kind: 'glow' });
      // the eye spot on the upper wing (both faces), drawn in the wing's own plane
      sheet(f, 'cape', ovalPts(0.09, 7).map(([x, y]): Pt => [sx * 0.54 + x, 0.56 + y]), 'cyan', sx * 0.04, -0.03, z + 0.009, { ...o, kind: 'glow' }, 0.026);
      // an antenna: a thin walnut stalk curving up and out over the head with a feathered butter tip
      f.box('cape', 0.024, 0.72, 0.024, 'walnut', sx * 0.15, 0.4, -0.02, { s: 0, rz: -sx * 0.32, rx: -0.12 });
      sheet(f, 'cape', [[0, -0.07], [0.05, 0], [0, 0.08], [-0.05, 0]], a, sx * 0.27, 0.76, -0.06, { kind: 'glow' });
      f.add('cape', glintGeo(0.06, sx > 0 ? 1 : 2), 'white', sx * 0.78, 0.88, -0.2, { kind: 'spark' });
    }
    for (let i = 0; i < 6; i++) f.add('cape', emberGeo(0.024, i), i % 2 ? 'butter' : 'white', (i - 2.5) * 0.22, 0.1 + (i % 3) * 0.18, -0.2, { kind: 'ember' });
  },
};

/** The points of a small oval (no centre). */
function ovalPts(r: number, n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) out.push([Math.cos((i / n) * PI * 2) * r, Math.sin((i / n) * PI * 2) * r]);
  return out;
}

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
    const y = -0.22;
    f.box('handL', 0.016, 0.05, 0.016, 'walnut', 0, -0.06, 0, { s: 0 });
    f.box('handL', 0.15, 0.18, 0.15, b, 0, y, 0, { s: 0, kind: 'glow' });
    f.box('handL', 0.08, 0.11, 0.155, 'butter', 0, y - 0.01, 0, { s: 0, kind: 'glow' });
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) f.box('handL', 0.02, 0.19, 0.02, a, px * 0.078, y, pz * 0.078, { s: 0, kind: 'metal' });
    f.box('handL', 0.19, 0.04, 0.19, 'walnut', 0, y - 0.105, 0, { s: 0 });
    f.box('handL', 0.2, 0.03, 0.2, a, 0, y + 0.103, 0, { s: 0, kind: 'sheen' });
    f.spike('handL', 0.2, 0.1, 0.2, a, 0, y + 0.115, 0, { kind: 'sheen' });
    f.ball('handL', 0.03, a, 0, y + 0.22, 0, 1, 1, 0.5, 1, { kind: 'metal' });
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
      f.box(`shin${s}`, w + 0.008, 0.03, w + 0.166, 'walnut', 0, y + 0.015, 0.07, { s: 0 });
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
