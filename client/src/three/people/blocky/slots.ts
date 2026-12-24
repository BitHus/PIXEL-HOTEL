// EI-R2 THE NEW SLOTS on the blocky doll (docs/PLAN-EVERYTHING-ITEM.md 5.3): back, hand (the LEFT hand: held3d.ts owns the right),
// face and shoes, one builder per clothing id. Colours are the piece's fixed icon colours (look3d fixedColors).
// EI-A2 (artist 9 Dec): the 'simple honest' models redone to read at phone size in the play view: every back piece rises over the
// shoulder line or spreads past the arms (a pack behind the big head is invisible from the front), hand pieces are big and hang
// clear of the body, the face piece frames the eyes, shoes change the foot's outline (point, chunky toe). Rank ladder (rarityFx.ts):
// common none, rare one SHEEN accent, ultra rare 2 to 4 glints + glow, legendary glow + motes + a shape no other piece has.
// Triangles (5.8 budget back 280, hand 140, face 60, shoes 80) are spent where the camera sees them: flat two-sided sheets for wings,
// s0 bands, s1 balls. Everything stays inside the one baked doll mesh (no new draw call).
import type * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { C } from '../../fx/charmGeo.ts';
import { partGeo } from '../../fx/toolGeo.ts';
import { broomLean, broomParts, ladleLean, ladleParts, lanternLean, lanternParts, type ToolPart } from '../../fx/toolTiers3d.ts';
import type { Look } from '../look3d.ts';
import type { BoneName } from '../rig3d.ts';
import type { BlockyBuilder, PartOpts } from './builder.ts';
import { faceLines } from './proportions.ts';
import { glintGeo } from './rarityFx.ts';
import { capeSpec } from './clothes.ts';
import { BACK_MI6 } from './backPieces.ts';
import { addDrape } from './drape.ts';
import { curve, flatPoly, oval, ring } from './shapes.ts';
import { buildLanternWings } from './wings.ts';
import { SET_BACK, SET_FACE, SET_HAND, SET_SHOES } from './setPieces.ts';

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
  // legendary (butter + orange): LANTERN-MOTH WINGS, a shape no other piece has. WINGS 10 DEC (wings.ts): a fan of thick faceted
  // blades on three bones a side (they beat, trail and gather: pose3d.ts wingPose), a glowing lantern at each wrist, glow beads on
  // the tips, a cyan drop on each tail, rising motes; the blades light themselves and a shimmer runs out along them.
  moth_wings: (f) => buildLanternWings(f),
  // MI-6 ON YOUR BACK (backPieces.ts): seed basket, quiver, fish basket, ore hod, buckler, pilgrim's cape, greenleaf + dusk wings
  ...BACK_MI6,
  // SURPRISE LADDER V6 (setPieces.ts): pearlscale mantle, ore-sling pack, vigil cloak
  ...SET_BACK,
};

// ---------- HAND ----------
const NAME = new Map<string, PaletteName>(PALETTE_NAMES.map((n, i) => [PALETTE[i]!.toLowerCase(), n]));
interface Hang { readonly k: number; readonly up?: number; readonly x?: number; readonly y: number; readonly rx?: number; readonly ry?: number; readonly rz?: number; readonly sheen?: PaletteName }
const tools = new Map<string, { geo: THREE.BufferGeometry; color: PaletteName; glow: boolean }[]>();
/** A tool of fx/toolTiers3d.ts in the LEFT hand: k = its size, up = how far it is slid through the fist, the turns as in held3d.ts. */
function hangTool(f: F, id: string, parts: () => ToolPart[], o: Hang): void {
  let list = tools.get(id);
  if (!list) {
    list = parts().map((q) => ({ geo: partGeo(q, o.k, o.up ?? 0), color: NAME.get(q.c)!, glow: !!q.glow }));
    tools.set(id, list);
  }
  for (const q of list) f.add('handL', q.geo, q.color, o.x ?? 0, o.y, 0, { rx: o.rx ?? 0, ry: o.ry ?? 0, rz: o.rz ?? 0, kind: q.glow ? 'glow' : q.color === o.sheen ? 'sheen' : 'matte' });
}
const LANTERN_HANG: Hang = { k: 0.185, y: -0.03, ry: PI / 2, sheen: 'gold' };
const LADLE_HANG: Hang = { k: 0.27, x: -0.05, y: -0.03, rx: 0.4, ry: -PI / 2, rz: -0.25 };
const BROOM_HANG: Hang = { k: 0.4, up: 0.1, x: -0.03, y: -0.03, rx: 0.72, rz: -0.12 };
/** The bag icons of these three show the full tool, turned to its best side (fx/garmentCharms3d.ts); the doll wears the light one. */
export const HAND_ICON: Record<string, Piece> = {
  hand_lantern: (f) => hangTool(f, 'icon:hand_lantern', () => lanternParts(C.amber, C.amber), { k: 0.3, y: 0, ry: 0.45, sheen: 'gold' }),
  wooden_ladle: (f) => hangTool(f, 'icon:wooden_ladle', () => ladleParts(C.oak, C.walnut), { k: 0.3, y: 0, ry: PI / 4, rz: -0.7 }),
  broom: (f) => hangTool(f, 'icon:broom', () => broomParts(), { k: 0.3, y: 0, ry: PI / 4, rz: -0.7 }),
};

/** HAND: held in the LEFT hand (hand bone space: the hand hangs down along -y, the figure faces +z; the fist is at y -0.03). The
 *  piece sits OUTSIDE the fist (-x), so it hangs clear of the body. */
export const HAND: Record<string, Piece> = {
  // SURPRISE LADDER V6 (setPieces.ts): mooring net, starseam lantern, tallow lantern
  ...SET_HAND,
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
  // rare (gold + orange): the HAND LANTERN of the tools (24 Dec, fx/toolTiers3d.ts): a six-sided iron cage on a stepped foot, glowing panes
  // with a flame, a chimney; the rare one has a gold roof with a SHEEN. It hangs from the fist by its leather bar.
  hand_lantern: (f) => hangTool(f, 'hand_lantern', () => lanternLean(C.amber), LANTERN_HANG),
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
  // ---- MI-3 (10 Dec): hand props that read from across the room ----
  // common (walnut + oak): the wooden LADLE of the tools, bowl down and forward, its hook up beside the arm.
  wooden_ladle: (f) => hangTool(f, 'wooden_ladle', () => ladleLean(C.oak), LADLE_HANG),
  // common (sand + oak): the crooked BROOM of the tools, its straw just off the floor behind the heel, the stick forward past the arm.
  broom: (f) => hangTool(f, 'broom', () => broomLean(), BROOM_HANG),
  // rare (oak + cream): a LANDING NET: a long oak pole leaning out, a big round hoop (SHEEN rim) with a cream net bag hanging
  // from it, a knot of green weed in the bag (it has seen water).
  landing_net: (f, a, b) => {
    const lean = 0.2;
    const at = (h: number): [number, number] => [-0.1 - Math.sin(lean) * h, Math.cos(lean) * h];
    const [mx, my] = at(0.25);
    f.box('handL', 0.045, 0.78, 0.045, a, mx, my, 0.02, { s: 0, rz: lean });
    const [cx, cy] = at(0.78);
    f.add('handL', ring(0.19, 0.16, 12), a, cx, cy, 0.03, { rz: lean, kind: 'sheen' });
    f.spike('handL', 0.3, 0.26, 0.08, b, cx, cy + 0.03, 0.02, { rz: PI + lean });
    f.ball('handL', 0.05, 'green', cx + 0.03, cy - 0.13, 0.05, 1.3, 0.7, 1, 1);
  },
  // rare (rose + green): a BOUQUET held up at the chest: green stems in a cream paper cone tied with a gold SHEEN ribbon, a fat
  // dome of rose, orchid, butter and white blooms with green leaves poking out.
  bouquet: (f, a, b) => {
    const x = -0.13;
    const y = 0.1;
    f.spike('handL', 0.17, 0.26, 0.12, 'cream', x, y + 0.12, 0.05, { rz: PI });
    f.box('handL', 0.13, 0.04, 0.1, 'gold', x, y - 0.03, 0.05, { s: 0, kind: 'sheen' });
    f.ball('handL', 0.04, 'gold', x + 0.06, y - 0.06, 0.1, 1, 1.4, 1, 1, { kind: 'sheen' });
    const blooms: [PaletteName, number, number, number][] = [[a, 0, 0.21, 0.06], ['orchid', -0.08, 0.17, 0.05], ['butter', 0.08, 0.18, 0.06], ['white', -0.03, 0.27, 0.02], [a, 0.06, 0.26, 0.01], ['orchid', 0.0, 0.18, 0.13]];
    for (const [c, dx, dy, dz] of blooms) f.ball('handL', 0.065, c, x + dx, y + dy, 0.05 + dz, 1, 1, 1, 1);
    for (const [sx, r] of [[-1, 0.6], [1, -0.6]] as const) f.spike('handL', 0.06, 0.14, 0.02, b, x + sx * 0.11, y + 0.13, 0.05, { rz: r });
  },
  // ultra rare (orange + walnut): an EMBER TORCH raised beside the head: a walnut haft, an iron cup bound with straps, a tall
  // three-tongue flame (orange round a butter core, self-lit) and three white glints dancing round it.
  ember_torch: (f, a, b) => {
    const lean = 0.24;
    const at = (h: number): [number, number] => [-0.1 - Math.sin(lean) * h, Math.cos(lean) * h];
    const [mx, my] = at(0.2);
    f.box('handL', 0.06, 0.62, 0.06, b, mx, my, 0.02, { s: 0, rz: lean });
    const [cx, cy] = at(0.52);
    f.box('handL', 0.14, 0.1, 0.14, 'steel', cx, cy, 0.02, { r: 0.03, s: 0, rz: lean, taperBot: 0.7, kind: 'metal' });
    const [fx, fy] = at(0.6);
    f.ball('handL', 0.1, a, fx, fy + 0.04, 0.02, 1, 1.1, 1, 1, { kind: 'glow' });
    f.spike('handL', 0.17, 0.3, 0.15, a, fx, fy + 0.06, 0.02, { rz: lean, kind: 'glow' });
    f.spike('handL', 0.09, 0.2, 0.08, 'red', fx + 0.06, fy + 0.02, 0.03, { rz: lean - 0.5, kind: 'glow' });
    f.spike('handL', 0.09, 0.18, 0.08, 'red', fx - 0.07, fy + 0.02, 0.01, { rz: lean + 0.5, kind: 'glow' });
    f.ball('handL', 0.06, 'butter', fx - 0.01, fy + 0.08, 0.06, 1, 1.3, 1, 1, { kind: 'glow' });
    for (let i = 0; i < 3; i++) f.add('handL', glintGeo(0.05, 20 + i), 'white', fx + [-0.15, 0.13, -0.04][i]!, fy + [0.22, 0.3, 0.44][i]!, 0.04, { kind: 'spark' });
  },
};

// ---------- FACE ----------
/** FACE: on the head bone, just in front of the face; big shapes only (a doll head is about 40 px on a phone). */
export const FACE: Record<string, Piece> = {
  // SURPRISE LADDER V6 (setPieces.ts): grit kerchief, hollow mask
  ...SET_FACE,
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
  // ---- MI-3 (10 Dec) ----
  // common (outline + walnut): a black EYE PATCH with a gold stud over the right eye, its walnut strap running up across the brow to the left temple.
  eye_patch: (f, a, b) => {
    const F = faceLines(f.P);
    const z = f.P.headD / 2 + 0.014;
    f.add('head', oval(0.13, 0.11, 8), a, F.eyeX, F.eyeY, z + 0.004);
    f.add('head', oval(0.04, 0.04, 5), 'gold', F.eyeX, F.eyeY, z + 0.007, { kind: 'metal' });
    f.box('head', f.P.headW * 0.92, 0.03, 0.016, b, 0, F.eyeY + 0.07, z - 0.004, { s: 0, rz: -0.32 });
  },
  // common (red + cream): a red KERCHIEF tied over nose and mouth (bandit or baker), a point hanging below the chin, cream dots.
  kerchief_mask: (f, a, b) => {
    const F = faceLines(f.P);
    const z = f.P.headD / 2 + 0.014;
    const w = F.eyeX + 0.15;
    const top = F.eyeY - 0.07;
    f.add('head', flatPoly([[-w, top], [-w * 0.9, top - 0.12], [0, top - 0.26], [w * 0.9, top - 0.12], [w, top]]), a, 0, 0, z);
    for (const [dx, dy] of [[-0.12, -0.05], [0.1, -0.06], [0, -0.15], [-0.05, -0.02]] as const) f.add('head', oval(0.035, 0.035, 5), b, dx, top + dy, z + 0.003);
  },
  // rare (gold + cyan): a gold MONOCLE ring round the right eye with a cyan SHEEN lens glint, its gold chain looping down the
  // cheek to the collar.
  monocle: (f, a, b) => {
    const F = faceLines(f.P);
    const z = f.P.headD / 2 + 0.016;
    f.add('head', ring(0.1, 0.07, 10), a, F.eyeX, F.eyeY, z, { kind: 'metal' });
    f.add('head', oval(0.04, 0.03, 5), b, F.eyeX - 0.04, F.eyeY + 0.045, z + 0.003, { kind: 'sheen' });
    f.box('head', 0.02, F.eyeY - 0.02, 0.014, a, F.eyeX + 0.08, (F.eyeY - 0.06) / 2, z - 0.006, { s: 0, rz: 0.18, kind: 'metal' });
  },
  // ultra rare (plum + gold): a FEAST HALF-MASK: a plum band over both eyes with butter eye holes (they read as the eyes), swept wing tips
  // past the cheeks, a gold brow line, a fan of orchid and magenta PLUMES rising high from the left temple, two glints.
  half_mask: (f, a, b) => {
    const P = f.P;
    const F = faceLines(P);
    const z = P.headD / 2 + 0.016;
    const w = P.headW / 2 + 0.1;
    f.add('head', flatPoly([[0, F.eyeY - 0.07], [F.eyeX + 0.1, F.eyeY - 0.09], [w, F.eyeY + 0.03], [w - 0.02, F.eyeY + 0.13], [F.eyeX, F.eyeY + 0.1], [0, F.eyeY + 0.07]]), a, 0, 0, z);
    f.add('head', flatPoly([[0, F.eyeY - 0.07], [0, F.eyeY + 0.07], [-F.eyeX, F.eyeY + 0.1], [-w + 0.02, F.eyeY + 0.13], [-w, F.eyeY + 0.03], [-F.eyeX - 0.1, F.eyeY - 0.09]]), a, 0, 0, z);
    for (const [, sx] of SIDES) f.add('head', oval(0.075, 0.065, 6), 'butter', sx * F.eyeX, F.eyeY, z + 0.003);
    f.box('head', w * 2 - 0.06, 0.025, 0.012, b, 0, F.eyeY + 0.1, z + 0.003, { s: 0, kind: 'metal' });
    const px = -P.headW / 2 + 0.04;
    const py = F.eyeY + 0.12;
    for (const [c, r, h] of [['orchid', 0.5, 0.42], ['magenta', 0.2, 0.5], ['orchid', -0.08, 0.4]] as const) f.spike('head', 0.09, h, 0.03, c, px, py, z - 0.02, { rz: r });
    for (let i = 0; i < 2; i++) f.add('head', glintGeo(0.045, 30 + i), 'white', [w + 0.06, -P.headW / 2 - 0.2][i]!, F.eyeY + [0.2, 0.5][i]!, z + 0.02, { kind: 'spark' });
  },
};

// ---------- SHOES ----------
/** SHOES: a shoe piece REPLACES the plain coloured boots (look.shoes stays the colour of those). */
export const SHOES: Record<string, Piece> = {
  // SURPRISE LADDER V6 (setPieces.ts): wader boots, ashcloth wraps
  ...SET_SHOES,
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
  // ---- MI-3 (10 Dec) ----
  // common (walnut + tan): plain good LEATHER BOOTS: a round toe a little past the foot, a shaft halfway up the shin and a wide
  // turned-down tan cuff (the cuff is what reads on a phone), a dark heel.
  leather_boots: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.03;
    for (const [s] of SIDES) {
      f.span(`shin${s}`, w, y, y + 0.1, w + 0.1, a, 0, 0.045, { r: 0.05, top: 0.04, bot: 0.012, s: 1 });
      f.span(`shin${s}`, w, y + 0.08, y + 0.2, w, a, 0, 0, { r: 0.04, s: 0 });
      f.span(`shin${s}`, w + 0.09, y + 0.19, y + 0.26, w + 0.09, b, 0, 0, { r: 0.03, s: 0 });
      f.box(`shin${s}`, w * 0.9, 0.03, 0.07, 'outline', 0, y + 0.012, -0.03, { s: 0 });
    }
  },
  // common (sand + oak): ROPE SANDALS: a thick oak sole longer and wider than the foot, sand rope straps crossing over the toes and
  // the instep, a rope wound round the ankle.
  rope_sandals: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.04;
    for (const [s] of SIDES) {
      f.span(`shin${s}`, w + 0.02, y, y + 0.035, w + 0.14, b, 0, 0.055, { r: 0.04, top: 0.01, bot: 0.01, s: 1 });
      f.span(`shin${s}`, w - 0.02, y + 0.03, y + 0.08, w + 0.06, a, 0, 0.045, { r: 0.04, s: 0 });
      for (const [dz, r] of [[0.14, 0.5], [0.06, -0.5]] as const) f.box(`shin${s}`, w + 0.01, 0.03, 0.035, a, 0, y + 0.07, dz, { s: 0, ry: r });
      f.box(`shin${s}`, w + 0.012, 0.04, w + 0.012, a, 0, y + 0.13, 0, { s: 0 });
    }
  },
  // rare (rust + gold): tall oxblood RIDING BOOTS to the knee with a wide flared cuff over it (past the leg), a gold SHEEN buckle on the
  // strap and a gold spur sticking out behind the heel.
  riding_boots: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.03;
    for (const [s] of SIDES) {
      f.span(`shin${s}`, w, y, y + 0.1, w + 0.1, a, 0, 0.045, { r: 0.05, top: 0.04, bot: 0.012, s: 1 });
      f.span(`shin${s}`, w, y + 0.08, -0.04, w, a, 0, 0, { r: 0.04, s: 0 });
      f.span(`shin${s}`, w + 0.2, -0.07, 0.07, w + 0.12, a, 0, 0, { r: 0.03, s: 0, taperBot: 0.6 });
      f.box(`shin${s}`, 0.05, 0.045, 0.02, b, 0, y + 0.17, w / 2 + 0.012, { s: 0, kind: 'sheen' });
      f.spike(`shin${s}`, 0.04, 0.17, 0.04, b, 0, y + 0.05, -w / 2 - 0.01, { rx: -PI / 2, kind: 'metal' });
    }
  },
  // ultra rare (gold + magenta): GILDED SLIPPERS: magenta velvet, a LONG gold toe that sweeps forward and curls
  // up into a hook with a little gold bell on the tip; glints round the feet.
  gilded_slippers: (f, a, b) => {
    const y = -shinLen(f);
    const w = f.P.legW + 0.014;
    for (const [s, sx] of SIDES) {
      f.span(`shin${s}`, w, y, y + 0.1, w + 0.08, b, 0, 0.035, { r: 0.045, top: 0.045, bot: 0.012, s: 1 });
      f.spike(`shin${s}`, w * 0.85, 0.44, 0.08, a, 0, y + 0.035, 0.07 + w / 2, { rx: PI / 2 - 0.1, kind: 'metal' });
      f.spike(`shin${s}`, 0.06, 0.18, 0.05, a, 0, y + 0.08, 0.5 + w / 2, { rx: -0.3, kind: 'metal' });
      f.ball(`shin${s}`, 0.05, 'butter', 0, y + 0.25, 0.47 + w / 2, 1, 1, 1, 1, { kind: 'metal' });
      f.add(`shin${s}`, glintGeo(0.04, 40 + (sx > 0 ? 1 : 0)), 'white', sx * 0.1, y + 0.2, 0.38 + w / 2, { kind: 'spark' });
    }
  },
};

// ---------- MI-10 FOUR OUTFITS (docs/PLAN-MORE-ITEMS-10DEC.md) ----------
// rare (Wandering Bard, oak + gold, SHEEN): a LUTE held by its neck: a big pear-shaped oak body hanging beside the leg with a dark
// round sound hole and a cream string band, the neck rising past the fist to a pegbox bent back, gold tuning pegs (sheen).
// The free right hand strums at rest (pose3d.ts).
HAND.lute = (f, a, b) => {
  const x = -0.038; // keep the neck inside the mitten when the wrist turns to play
  const lean = 0.18;
  const by = -0.24;
  f.ball('handL', 0.13, a, x - 0.01, by, 0.04, 1, 1.25, 0.55, 2);
  f.ball('handL', 0.09, a, x - 0.005, by + 0.12, 0.04, 1, 1, 0.55, 1);
  f.add('handL', oval(0.075, 0.075, 8), 'outline', x - 0.01, by + 0.02, 0.04 + 0.075, {});
  f.box('handL', 0.03, 0.3, 0.012, 'cream', x - 0.01, by + 0.05, 0.04 + 0.08, { s: 0 });
  f.box('handL', 0.05, 0.4, 0.04, 'walnut', x + Math.sin(lean) * 0.0, by + 0.32, 0.04, { s: 0, rz: lean });
  const px = x - Math.sin(lean) * 0.22;
  const py = by + 0.32 + Math.cos(lean) * 0.22;
  f.box('handL', 0.06, 0.12, 0.045, 'walnut', px, py, 0.0, { s: 0, rz: lean, rx: -0.6 });
  for (const sx of [-1, 1]) f.box('handL', 0.03, 0.09, 0.022, b, px + sx * 0.04, py, -0.005, { s: 0, rz: lean, kind: 'sheen' });
};
// rare (Market Peddler, walnut + gold, SHEEN): a PEDDLER'S PACK: a tall walnut frame crate rising over the shoulders, a rolled
// rug across its top wider than the head, pots and a pan hanging off both sides past the arms (the outline), a brass kettle on the
// side (sheen); straps down the chest.
BACK.peddler_pack = (f, a, b) => {
  const P = f.P;
  const z = backZ(f) - 0.12;
  const h = P.torsoH;
  f.box('chest', P.torsoW * 0.95, h + 0.16, 0.22, a, 0, h * 0.5 + 0.05, z, { r: 0.04, s: 1 });
  for (const [, sx] of SIDES) {
    f.box('chest', 0.04, h + 0.3, 0.04, 'oak', sx * P.torsoW * 0.5, h * 0.5 + 0.1, z - 0.06, { s: 0 });
    f.box('chest', 0.055, P.torsoH * 0.95, 0.02, 'walnut', sx * 0.12, h * 0.5, P.torsoD / 2 + 0.012, { s: 0, rx: -0.12 });
  }
  f.box('chest', P.torsoW * 1.0, 0.035, 0.05, 'oak', 0, h * 0.35, z - 0.12, { s: 0 });
  // the rolled rug across the top (crimson with cream ends)
  const ry = h + 0.2;
  const len = P.headW + 0.3;
  f.box('chest', len, 0.15, 0.15, 'crimson', 0, ry, z, { r: 0.07, s: 1 });
  for (const [, sx] of SIDES) f.add('chest', oval(0.11, 0.11, 7), 'cream', sx * (len / 2 + 0.002), ry, z, { ry: sx * PI / 2 });
  // a steel pot hanging off the left, a pan off the right, the brass kettle low on the right
  const side = P.torsoW / 2 + 0.1;
  f.box('chest', 0.15, 0.13, 0.15, 'steel', -side, h * 0.45, z, { r: 0.05, s: 1 });
  f.box('chest', 0.17, 0.025, 0.17, 'slate', -side, h * 0.45 + 0.07, z, { s: 0 });
  f.add('chest', oval(0.17, 0.17, 8), 'slate', side + 0.01, h * 0.62, z, { ry: PI / 2 });
  f.box('chest', 0.03, 0.14, 0.03, 'walnut', side + 0.01, h * 0.62 - 0.14, z, { s: 0 });
  f.ball('chest', 0.07, b, side - 0.01, h * 0.2, z + 0.02, 1, 0.9, 1, 1, { kind: 'sheen' });
  f.spike('chest', 0.03, 0.08, 0.03, b, side - 0.01 + 0.06, h * 0.22, z + 0.02, { rz: -1.0, kind: 'sheen' });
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

// 18 Dec MI-10 Woodsman (rare, steel + oak, SHEEN; earned: 50 trees felled). A WOODSMAN'S HATCHET held low at the side, head up
// and out past the hip: an oak haft with a dark leather grip wrap, a broad steel head (a wedge flaring to a tall blade, the outline) on a dark collar, the bright cutting edge the one sheen accent.
HAND.hatchet = (f, a, b) => {
  const lean = 0.42;
  const at = (h: number): [number, number] => [-0.08 - Math.sin(lean) * h, Math.cos(lean) * h];
  const [mx, my] = at(0.12);
  f.box('handL', 0.055, 0.56, 0.055, b, mx, my, 0.03, { s: 0, rz: lean });
  const [gx, gy] = at(-0.06);
  f.box('handL', 0.075, 0.13, 0.075, 'walnut', gx, gy, 0.03, { s: 0, rz: lean });
  f.ball('handL', 0.04, b, ...at(-0.15), 0.03, 1, 1, 1, 1);
  const [hx, hy] = at(0.36);
  // the collar round the haft, then the head pointing out (away from the body: -x for the left hand)
  f.box('handL', 0.09, 0.11, 0.09, 'slate', hx, hy, 0.03, { r: 0.015, s: 0, rz: lean });
  const ox = -Math.cos(lean);
  const oy = -Math.sin(lean);
  f.box('handL', 0.2, 0.12, 0.05, a, hx + ox * 0.12, hy + oy * 0.12, 0.03, { r: 0.01, s: 0, rz: lean, taperTop: 1 });
  // the bearded blade: a tall flat plate at the tip, hooked down
  const ex = hx + ox * 0.23;
  const ey = hy + oy * 0.23;
  f.box('handL', 0.09, 0.3, 0.045, a, ex, ey - 0.05, 0.03, { r: 0.012, s: 0, rz: lean, taperTop: 0.75 });
  f.box('handL', 0.03, 0.3, 0.05, 'silver', ex + ox * 0.05, ey - 0.05 + oy * 0.05, 0.03, { s: 0, rz: lean, kind: 'sheen' });
  // the poll (the blunt back of the head)
  f.box('handL', 0.07, 0.09, 0.07, 'slate', hx - ox * 0.07, hy - oy * 0.07, 0.03, { r: 0.012, s: 0, rz: lean });
};

// ---------- MI-15 HEARTH HOST (18 Dec) ----------
// common (clay + cream): FELT BOOTS for a cold evening: a soft round clay boot a little past the foot, a fat rolled cream cuff
// high on the shin (the read at phone size) and a cream stitch line over the toe.
SHOES.felt_boots = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.04;
  for (const [s] of SIDES) {
    f.span(`shin${s}`, w, y, y + 0.11, w + 0.1, a, 0, 0.045, { r: 0.06, top: 0.05, bot: 0.014, s: 1 });
    f.span(`shin${s}`, w, y + 0.09, y + 0.2, w, a, 0, 0, { r: 0.05, s: 0 });
    f.span(`shin${s}`, w + 0.08, y + 0.19, y + 0.27, w + 0.08, b, 0, 0, { r: 0.04, s: 0 });
    f.box(`shin${s}`, w * 0.5, 0.02, 0.012, b, 0, y + 0.08, 0.1 + w / 2, { s: 0 });
  }
};
// common (steel + oak): a long TOASTING FORK held out from the body: an oak handle with a steel ferrule, a long steel shaft and three
// prongs with a toasted slice of bread on them (the tan crust, a butter face), so it reads as supper by the fire.
HAND.toasting_fork = (f, a, b) => {
  const lean = 0.5;
  const at = (h: number): [number, number] => [-0.08 - Math.sin(lean) * h, Math.cos(lean) * h];
  const [hx, hy] = at(0.04);
  f.box('handL', 0.06, 0.24, 0.06, b, hx, hy, 0.03, { r: 0.02, s: 0, rz: lean });
  const [sx, sy] = at(0.36);
  f.box('handL', 0.025, 0.5, 0.025, a, sx, sy, 0.03, { s: 0, rz: lean, kind: 'metal' });
  const [px, py] = at(0.64);
  for (const dz of [-0.03, 0, 0.03]) f.box('handL', 0.015, 0.12, 0.015, a, px, py, 0.03 + dz, { s: 0, rz: lean, kind: 'metal' });
  const [bx, by] = at(0.66);
  f.box('handL', 0.17, 0.17, 0.035, 'tan', bx, by, 0.03, { r: 0.04, s: 0, rz: lean });
  f.box('handL', 0.13, 0.13, 0.04, 'butter', bx, by, 0.03, { r: 0.03, s: 0, rz: lean });
};

// ---------- MI-16 FACES AND FOOTWEAR (19 Dec) ----------
// common (butter + tan): a CHEWING STRAW out of the right corner of the mouth, poking up and out past the cheek (the outline), a tan
// grain head on its tip.
FACE.chewing_straw = (f, a, b) => {
  const F = faceLines(f.P);
  const z = f.P.headD / 2 + 0.02;
  const rz = -1.05;
  const len = 0.46;
  const [dx, dy] = [Math.sin(-rz), Math.cos(rz)];
  const [x0, y0] = [0.05, F.mouthY];
  f.box('head', 0.028, len, 0.028, a, x0 + (dx * len) / 2, y0 + (dy * len) / 2, z, { s: 0, rz });
  const [tx, ty] = [x0 + dx * len, y0 + dy * len];
  f.ball('head', 0.04, b, tx, ty, z, 0.8, 1.6, 0.8, 1, { rz });
  for (const k of [-1, 1]) f.spike('head', 0.03, 0.07, 0.02, b, tx - dx * 0.03, ty - dy * 0.03 + k * 0.02, z, { rz: rz + k * 0.7 });
};
// rare (Master Builder, orange + cyan, SHEEN): DUST GOGGLES: two thick copper rims round the eyes (the eyes show through), a bridge, a
// walnut strap round the head and a brass clamp standing out on each side (the outline); a cyan SHEEN glint on each lens.
FACE.dust_goggles = (f, a, b) => {
  const P = f.P;
  const F = faceLines(P);
  const z = P.headD / 2 + 0.016;
  for (const [, sx] of SIDES) {
    f.add('head', ring(0.11, 0.075, 7), a, sx * F.eyeX, F.eyeY, z, { kind: 'metal' });
    f.add('head', oval(0.045, 0.035, 5), b, sx * F.eyeX - 0.05, F.eyeY + 0.05, z + 0.003, { kind: 'sheen' });
    f.ball('head', 0.07, a, sx * (P.headW / 2 + 0.05), F.eyeY, P.headD / 2 - 0.12, 1, 0.9, 0.9, 1, { kind: 'metal' });
  }
  f.box('head', F.eyeX * 2 - 0.2, 0.035, 0.02, a, 0, F.eyeY + 0.01, z, { s: 0, kind: 'metal' });
  f.span('head', P.headW + 0.03, F.eyeY - 0.035, F.eyeY + 0.035, P.headD + 0.03, 'walnut', 0, 0, { r: 0.16, top: 0.01, bot: 0.01, s: 0 });
};
// ultra rare (steel + cyan, TWINKLE + GLOW): a MOON MASK: a steel-blue band over both eyes with dark eye holes ringed in GLOWING cyan, and a
// big silver crescent moon rising beside the left of the head (the outline), three star glints round it.
FACE.moon_mask = (f, a, b) => {
  const P = f.P;
  const F = faceLines(P);
  const z = P.headD / 2 + 0.016;
  const w = P.headW / 2 + 0.03;
  for (const sx of [1, -1]) {
    const pts: Pt[] = [[0, F.eyeY - 0.06], [sx * (F.eyeX + 0.1), F.eyeY - 0.1], [sx * w, F.eyeY], [sx * (w - 0.04), F.eyeY + 0.11], [sx * F.eyeX, F.eyeY + 0.12], [0, F.eyeY + 0.07]];
    f.add('head', flatPoly(sx > 0 ? pts : [...pts].reverse()), a, 0, 0, z);
    f.add('head', oval(0.085, 0.07, 6), b, sx * F.eyeX, F.eyeY, z + 0.004, { kind: 'glow' });
  }
  const cx = -P.headW / 2 - 0.08;
  const cy = F.eyeY + 0.14;
  f.add('head', curve(0.54, 0.2, 0.12, 4), 'silver', cx, cy, P.headD / 2 - 0.08, { rz: -PI / 2, kind: 'metal' });
  f.add('head', oval(0.05, 0.05, 5), b, cx - 0.1, cy, P.headD / 2 - 0.075, { kind: 'glow' });
  for (const [x, y, seed] of [[cx + 0.12, cy + 0.3, 71], [w + 0.06, F.eyeY + 0.2, 73]] as const) f.add('head', glintGeo(0.045, seed), 'white', x, y, z + 0.02, { kind: 'spark' });
};

// common (Master Builder, walnut + steel): HOBNAIL BOOTS: a chunky walnut work boot with a square toe well past the foot, a steel toe
// cap, a dark sole with a row of steel nail heads along its side and a short shaft.
SHOES.hobnail_boots = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.025;
  for (const [s, sx] of SIDES) {
    f.span(`shin${s}`, w, y + 0.03, y + 0.12, w + 0.1, a, 0, 0.045, { r: 0.04, s: 0 });
    f.span(`shin${s}`, w - 0.01, y + 0.1, y + 0.2, w - 0.01, a, 0, 0, { r: 0.04, s: 0 });
    f.span(`shin${s}`, w + 0.015, y, y + 0.035, w + 0.12, 'outline', 0, 0.045, { r: 0.02, top: 0.006, bot: 0.006, s: 0 });
    f.box(`shin${s}`, w + 0.01, 0.07, 0.07, b, 0, y + 0.075, 0.045 + (w + 0.1) / 2 - 0.03, { r: 0.025, s: 0, kind: 'metal' });
    for (const dz of [-0.05, 0.03, 0.11]) f.ball(`shin${s}`, 0.014, b, sx * ((w + 0.02) / 2 + 0.004), y + 0.018, dz, 1, 1, 1, 1, { kind: 'metal' });
  }
};
// rare (steel + gold, SHEEN): STEEL SABATONS: plate shoes of three overlapping steel lames over the instep, a long pointed steel toe
// reaching well past the foot (the outline), a gold SHEEN rivet on the ankle plate.
SHOES.steel_sabatons = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.015;
  for (const [s] of SIDES) {
    f.span(`shin${s}`, w, y, y + 0.1, w + 0.08, a, 0, 0.035, { r: 0.035, s: 0, kind: 'metal' });
    for (const [i, dz] of [[0, 0.02], [1, 0.07], [2, 0.12]] as const) f.box(`shin${s}`, w + 0.015 - i * 0.02, 0.05, 0.07, a, 0, y + 0.09 - i * 0.015, dz, { r: 0.02, s: 0, kind: 'metal', rx: -0.35 });
    f.spike(`shin${s}`, w * 0.7, 0.29, 0.06, a, 0, y + 0.035, 0.07 + w / 2, { rx: PI / 2 - 0.08, kind: 'metal' });
    f.span(`shin${s}`, w + 0.03, y + 0.1, y + 0.2, w + 0.03, a, 0, 0, { r: 0.03, s: 0, kind: 'metal' });
    f.box(`shin${s}`, 0.05, 0.05, 0.02, b, 0, y + 0.15, (w + 0.03) / 2 + 0.008, { s: 0, kind: 'sheen' });
  }
};
// ultra rare (navy + butter, TWINKLE + GLOW): STARSTEP BOOTS: soft navy boots with a butter line on the cuff, a GLOWING star on each toe and a
// pair of glowing butter star-fins at each ankle spreading out past the legs (the outline); one glint winks on each foot.
SHOES.starstep_boots = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.025;
  for (const [s, sx] of SIDES) {
    f.span(`shin${s}`, w, y, y + 0.16, w + 0.09, a, 0, 0.04, { r: 0.05, top: 0.045, bot: 0.012, s: 1 });
    f.box(`shin${s}`, w + 0.01, 0.022, 0.01, b, 0, y + 0.135, 0.04 + (w + 0.09) / 2 - 0.004, { s: 0 });
    f.add(`shin${s}`, oval(0.09, 0.09, 5), b, 0, y + 0.07, 0.04 + (w + 0.09) / 2 + 0.004, { rz: PI / 10, kind: 'glow' });
    const ox = sx * (w / 2 + 0.03);
    const fin: Pt[] = [[0, 0], [0.26, -0.02], [0.36, 0.08], [0.3, 0.2], [0.04, 0.1]];
    // two feathers per ankle: the long one navy like the boot (so boot and wing read as one shape), the short one glowing butter in front
    const up = 0.35;
    for (const [dy, k, c, dz] of [[0.06, 1.05, a, -0.012], [0.06, 0.62, b, -0.004]] as const) {
      const pts = fin.map(([x, yy]) => [sx * k * (x * Math.cos(up) - yy * Math.sin(up)), k * (x * Math.sin(up) + yy * Math.cos(up))] as Pt);
      f.add(`shin${s}`, flatPoly(sx > 0 ? pts : [...pts].reverse()), c, ox, y + dy, dz, c === b ? { kind: 'glow' } : {});
    }
    f.add(`shin${s}`, glintGeo(0.04, 74 + (sx > 0 ? 1 : 0)), 'white', ox + sx * 0.2, y + 0.24, 0.02, { kind: 'spark' });
  }
};

// common (Master Builder, steel + walnut): a MASON'S TROWEL held out low: a walnut handle with a steel ferrule, a bent steel tang and a
// broad pointed steel blade with a grey dab of mortar on it.
HAND.mason_trowel = (f, a, b) => {
  const lean = 0.55;
  const at = (h: number): [number, number] => [-0.08 - Math.sin(lean) * h, Math.cos(lean) * h];
  const [hx, hy] = at(0.03);
  f.box('handL', 0.06, 0.2, 0.06, b, hx, hy, 0.03, { r: 0.02, s: 0, rz: lean });
  const [fx, fy] = at(0.15);
  f.box('handL', 0.07, 0.04, 0.07, a, fx, fy, 0.03, { s: 0, rz: lean, kind: 'metal' });
  // the cranked tang: up out of the ferrule, then out to the side, so the blade sits beside the handle line (it reads as a trowel, not a spear)
  const [ox, oy] = [-Math.cos(lean), -Math.sin(lean)];
  const [tx, ty] = at(0.2);
  f.box('handL', 0.11, 0.025, 0.025, a, tx + ox * 0.05, ty + oy * 0.05, 0.03, { s: 0, rz: lean, kind: 'metal' });
  const [cx, cy] = at(0.36);
  const [bx, by] = [cx + ox * 0.1, cy + oy * 0.1];
  f.box('handL', 0.26, 0.3, 0.025, a, bx, by, 0.03, { r: 0.01, s: 0, rz: lean, taperTop: 0.25, kind: 'metal' });
  f.ball('handL', 0.075, 'slate', bx, by - 0.04, 0.06, 1.3, 0.8, 0.6, 1, { rz: lean });
};

// ---------- M-E MINE GEAR (19 Dec): the surefoot boots (forge-made, shared/src/mineGear.ts) ----------
// rare (walnut + night, SHEEN): SUREFOOT BOOTS: tall walnut work boots with a thick dark sole that juts out at the toe and the heel and
// two dark iron CLEATS standing out from each side of the sole (the outline: they bite into a cracking floor) and one copper
// buckle on the shaft (the sheen).
SHOES.surefoot_boots = (f, a, b) => {
  const y = -shinLen(f);
  const w = f.P.legW + 0.03;
  for (const [s, sx] of SIDES) {
    f.span(`shin${s}`, w + 0.04, y, y + 0.045, w + 0.16, b, 0, 0.04, { r: 0.02, top: 0.008, bot: 0.008, s: 0 });
    f.span(`shin${s}`, w, y + 0.04, y + 0.13, w + 0.09, a, 0, 0.04, { r: 0.04, s: 0 });
    f.span(`shin${s}`, w - 0.005, y + 0.12, y + 0.24, w - 0.005, a, 0, 0, { r: 0.04, s: 0 });
    for (const dz of [-0.04, 0.12]) f.box(`shin${s}`, 0.07, 0.035, 0.035, b, sx * ((w + 0.04) / 2 + 0.04), y + 0.02, dz, { s: 0, kind: 'metal' });
    f.box(`shin${s}`, 0.05, 0.045, 0.02, 'orange', 0, y + 0.18, (w - 0.005) / 2 + 0.008, { s: 0, kind: 'sheen' });
  }
};
