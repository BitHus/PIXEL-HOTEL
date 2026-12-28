// EI-R2 THE NEW SLOTS on the blocky doll (docs/PLAN-EVERYTHING-ITEM.md 5.3): back, hand (the LEFT hand: held3d.ts owns the right),
// face and shoes, one builder per clothing id. Colours are the piece's fixed icon colours (look3d fixedColors).
// EI-A2 (artist 9 Dec): the 'simple honest' models redone to read at phone size in the play view: every back piece rises over the
// shoulder line or spreads past the arms (a pack behind the big head is invisible from the front), hand pieces are big and hang
// clear of the body, the face piece frames the eyes, shoes change the foot's outline (point, chunky toe). Rank ladder (rarityFx.ts):
// common none, rare one SHEEN accent, ultra rare 2 to 4 glints + glow, legendary glow + motes + a shape no other piece has.
// Triangles (5.8 budget back 280, hand 140, face 60, shoes 80) are spent where the camera sees them: flat two-sided sheets for wings,
// s0 bands, s1 balls. Everything stays inside the one baked doll mesh (no new draw call).
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { C } from '../../fx/charmGeo.ts';
import { partGeo } from '../../fx/toolGeo.ts';
import { broomLean, broomParts, ladleLean, ladleParts, lanternLean, lanternParts, type ToolPart } from '../../fx/toolTiers3d.ts';
import type { Look } from '../look3d.ts';
import type { BoneName } from '../rig3d.ts';
import type { BlockyBuilder, PartOpts } from './builder.ts';
import { glintGeo } from './rarityFx.ts';
import { BACK_PIECES } from './backPieces.ts';
import { cape, clasp, mantle } from './garments.ts';
import { flatPoly, oval, sheet } from './shapes.ts';
import { buildLanternWings } from './wings.ts';
import { SET_BACK, SET_HAND } from './setPieces.ts';
import { cloudMantle } from './cloudMantle.ts';
import { FACE_PIECES } from './facePieces.ts';
import { SHOES } from './shoes.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
const SIDES = [['L', -1], ['R', 1]] as const;
const PI = Math.PI;

const shinLen = (f: F): number => {
  const thigh = (f.P.hipY - 0.02) * 0.47;
  return f.P.hipY - 0.02 - thigh;
};

// ---------- BACK ----------
/** BACK: what spreads past the arms or leans out beside the head (a load behind the body is invisible from the front). */
export const BACK: Record<string, Piece> = {
  // rare (crimson + gold): a SHOULDER CAPELET that flares past the arms (the outline rule, seen from the front), a gold SHEEN hem
  // on it, and the short cape behind on the cape bone (it swings with the walk) with a gold hem.
  short_cape: (f, a, b) => {
    cape(f, { up: 0.15, out: 0.15, back: 0.13, folds: 4, depth: 0.045, arc: 1.3, c: a, lining: 'rust', trim: b, trimKind: 'sheen', trimH: 0.04 });
    const m = mantle(f, a, { low: f.P.torsoH * 0.46, out: 0.2, top: 0.62, gap: 0.42, trim: b, trimKind: 'sheen', trimH: 0.034, lining: 'rust' });
    clasp(f, m, 0.42, b, { pair: 0.04 });
  },
  // legendary (butter + orange): LANTERN-MOTH WINGS, a shape no other piece has. WINGS 10 DEC (wings.ts): a fan of thick faceted
  // blades on three bones a side (they beat, trail and gather: pose3d.ts wingPose), a glowing lantern at each wrist, glow beads on
  // the tips, a cyan drop on each tail, rising motes; the blades light themselves and a shimmer runs out along them.
  moth_wings: (f) => buildLanternWings(f),
  // backPieces.ts: packs, baskets, quiver, hod, buckler, keg, pilgrim's cape, greenleaf + dusk wings
  ...BACK_PIECES,
  // SURPRISE LADDER V6 (setPieces.ts): pearlscale mantle, vigil cloak
  ...SET_BACK,
  // the gift of level 100 (cloudMantle.ts)
  hearthkeeper_mantle: (f) => cloudMantle(f),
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
const LANTERN_HANG: Hang = { k: 0.21, y: -0.03, ry: PI / 2, sheen: 'gold' };
const LADLE_HANG: Hang = { k: 0.34, up: -0.17 * 0.34, y: -0.03, rx: 0.4, ry: -PI / 2, rz: -0.25 };
const BROOM_HANG: Hang = { k: 0.46, up: -0.3 * 0.46, y: -0.03, rx: 0.72 };
/** The bag icons of these three show the full tool, turned to its best side (fx/garmentCharms3d.ts); the doll wears the light one. */
export const HAND_ICON: Record<string, Piece> = {
  hand_lantern: (f) => hangTool(f, 'icon:hand_lantern', () => lanternParts(C.amber, C.amber), { k: 0.3, y: 0, ry: 0.45, sheen: 'gold' }),
  wooden_ladle: (f) => hangTool(f, 'icon:wooden_ladle', () => ladleParts(C.oak, C.walnut), { k: 0.3, y: 0, ry: PI / 4, rz: -0.7 }),
  broom: (f) => hangTool(f, 'icon:broom', () => broomParts(), { k: 0.3, y: 0, ry: PI / 4, rz: -0.7 }),
};

/** HAND: held in the LEFT hand (hand bone space: the hand hangs down along -y, the figure faces +z; the fist is at PALM, y -0.03). GRIP
 *  27 DEC: a handle goes THROUGH the fist (they stood 0.04 to 0.1 beside it); WORN_HOLDS (pose3d.ts) holds the arm and the piece clear of the body. */
export const HAND: Record<string, Piece> = {
  // SURPRISE LADDER V6 (setPieces.ts): mooring net, starseam lantern, tallow lantern
  ...SET_HAND,
  // common (oak + cream): a big oak tankard held by its handle: two steel hoops, a foam head spilling over the rim.
  tankard: (f, a, b) => {
    // HAND 25 DEC: big enough to read on a phone, like the mug of the tools (held3d.ts)
    const x = -0.21;
    const y = -0.04;
    const z = 0.03;
    f.box('handL', 0.29, 0.32, 0.29, a, x, y, z, { r: 0.065, s: 1 });
    for (const dy of [-0.095, 0.08]) f.box('handL', 0.302, 0.045, 0.302, 'steel', x, y + dy, z, { s: 0 });
    f.ball('handL', 0.16, b, x, y + 0.17, z, 1, 0.55, 1, 2);
    f.ball('handL', 0.06, b, x + 0.08, y + 0.1, z + 0.13, 1, 1.5, 1, 1);
    // the handle loop between the mug and the fist
    f.box('handL', 0.06, 0.24, 0.06, a, 0.01, y, z, { s: 0 });
    for (const dy of [-0.095, 0.095]) f.box('handL', 0.11, 0.05, 0.06, a, -0.035, y + dy, z, { s: 0 });
  },
  // rare (gold + orange): the HAND LANTERN of the tools (24 Dec, fx/toolTiers3d.ts): a six-sided iron cage on a stepped foot, glowing panes
  // with a flame, a chimney; the rare one has a gold roof with a SHEEN. It hangs from the fist by its leather bar.
  hand_lantern: (f) => hangTool(f, 'hand_lantern', () => lanternLean(C.amber), LANTERN_HANG),
  // ultra rare (cyan + oak): a tall staff leaning out past the head, a gold claw of three prongs cradling a big GLOWING orb with a
  // white core, three star glints round it (twinkle), a sky ribbon under the claw.
  orb_staff: (f, a, b) => {
    const lean = 0.27;
    const o: PartOpts = { rz: lean };
    const top = 1.02;
    // points along the leaning staff (rz turns +y toward -x, outward for the left hand: it passes the head)
    const at = (h: number): [number, number] => [-Math.sin(lean) * h, Math.cos(lean) * h];
    const [mx, my] = at(0.36);
    f.box('handL', 0.05, 1.32, 0.05, b, mx, my, 0.02, { s: 0, ...o });
    for (const h of [0.9]) {
      const [hx, hy] = at(h);
      f.box('handL', 0.07, 0.04, 0.07, 'gold', hx, hy, 0.02, { s: 0, ...o, kind: 'metal' });
    }
    const [cx, cy] = at(top);
    for (const ang of [0, 2.1, 4.2]) f.spike('handL', 0.04, 0.2, 0.04, 'gold', cx + Math.cos(ang) * 0.05, cy - 0.04, 0.02 + Math.sin(ang) * 0.05, { rz: lean - Math.cos(ang) * 0.35, rx: Math.sin(ang) * 0.35, kind: 'metal' });
    f.ball('handL', 0.11, a, cx, cy + 0.11, 0.02, 1, 1, 1, 2, { kind: 'glow' });
    f.ball('handL', 0.05, 'white', cx - 0.02, cy + 0.14, 0.09, 1, 1, 0.5, 1, { kind: 'glow' });
    f.add('handL', flatPoly([[0, 0], [0.05, -0.02], [0.1, -0.16], [0.06, -0.18]]), 'sky', cx + 0.03, cy - 0.06, 0.06, { ry: 0.3 });
    for (let i = 0; i < 2; i++) f.add('handL', glintGeo(0.055, i + 3), 'white', cx + (i ? 0.15 : -0.14), cy + 0.14 + i * 0.12, 0.05, { kind: 'spark' });
  },
  // ---- MI-3 (10 Dec): hand props that read from across the room ----
  // common (walnut + oak): the wooden LADLE of the tools, bowl down and forward, its hook up beside the arm.
  wooden_ladle: (f) => hangTool(f, 'wooden_ladle', () => ladleLean(C.oak, 1.35), LADLE_HANG),
  // common (sand + oak): the crooked BROOM of the tools, its straw just off the floor behind the heel, the stick forward past the arm.
  broom: (f) => hangTool(f, 'broom', () => broomLean(1.15), BROOM_HANG),
  // An open hoop. The two sets of flax strands spiral in opposite directions below the rim.
  landing_net: (f, a, b) => {
    const lean = 0.43;
    const dx = -Math.sin(lean), dy = Math.cos(lean);
    f.box('handL', 0.056, 0.78, 0.056, a, dx * 0.25, dy * 0.25, 0.02, { s: 0, rz: lean });
    const cx = dx * 0.63 - 0.248, cy = dy * 0.63;
    const point = (angle: number, k: number, drop: number): THREE.Vector3 =>
      new THREE.Vector3(0.253 * k * Math.cos(angle), -0.084 * k * Math.sin(angle) - drop, 0.18 * k * Math.sin(angle));
    const rim = Array.from({ length: 9 }, (_, i) => {
      const t = i * PI / 4;
      return [point(t, 1.075, 0), point(t, 1.075, 0.054), point(t, 0.87, 0.054), point(t, 0.87, 0), point(t, 1.075, 0)];
    });
    f.add('handL', sheet(rim), a, cx, cy, 0.02, { kind: 'sheen' });
    for (const dir of [-1, 1]) for (let i = 0; i < 5; i++) {
      const strand = [1, 0.93, 0.7, 0.025].map((k, j) => {
        const t = i * PI * 0.4 + dir * j * 0.67;
        return [point(t - 0.114, k, j * 0.142 + 0.023), point(t + 0.114, k, j * 0.142 + 0.023)];
      });
      f.add('handL', sheet(strand), b, cx, cy, 0.02);
    }
  },
  // rare (rose + green): a BOUQUET held up at the chest: green stems in a cream paper cone tied with a gold SHEEN ribbon, a fat
  // dome of rose, orchid, butter and white blooms with green leaves poking out.
  bouquet: (f, a, b) => {
    const x = -0.01;
    const y = 0.02;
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
    const lean = 0.42;
    const at = (h: number): [number, number] => [-Math.sin(lean) * h, Math.cos(lean) * h];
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
/** FACE: bent over the round head (facePieces.ts). */
export const FACE: Record<string, Piece> = FACE_PIECES;

// ---------- SHOES ----------
/** SHOES: a shoe piece REPLACES the plain coloured boots (look.shoes stays the colour of those): shoes.ts. */
export { SHOES };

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
  const at = (h: number): [number, number] => [-Math.sin(lean) * h, Math.cos(lean) * h];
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
// common (steel + oak): a long TOASTING FORK held out from the body: an oak handle with a steel ferrule, a long steel shaft and three
// prongs with a toasted slice of bread on them (the tan crust, a butter face), so it reads as supper by the fire.
HAND.toasting_fork = (f, a, b) => {
  const lean = 0.5;
  const at = (h: number): [number, number] => [-Math.sin(lean) * h, Math.cos(lean) * h];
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

// common (Master Builder, steel + walnut): a MASON'S TROWEL held out low: a walnut handle with a steel ferrule, a bent steel tang and a
// broad pointed steel blade with a grey dab of mortar on it.
HAND.mason_trowel = (f, a, b) => {
  const lean = 0.55;
  const at = (h: number): [number, number] => [-Math.sin(lean) * h, Math.cos(lean) * h];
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
};

// ---------- M-E MINE GEAR (19 Dec): the surefoot boots (forge-made, shared/src/mineGear.ts) ----------
// rare (walnut + night, SHEEN): SUREFOOT BOOTS: tall walnut work boots with a thick dark sole that juts out at the toe and the heel and
// two dark iron CLEATS standing out from each side of the sole (the outline: they bite into a cracking floor) and one copper
// buckle on the shaft (the sheen).
