// MI-6 ON YOUR BACK (docs/PLAN-MORE-ITEMS-10DEC.md): the 8 new back pieces on the blocky doll, one builder per clothing id (slots.ts
// spreads BACK_MI6 into its BACK table). The doll's head is huge (0.74 wide, top at about 0.93 in chest space), so every piece RISES
// over the head or SPREADS past it (rarityFx.test.ts outline rule). Rank ladder (rarityFx.ts): common none; rare one SHEEN accent and
// 0.1 outside the plain doll; ultra rare 2 to 4 glints, a part with its own motion (the wing bones: pose3d.ts wingPose) and 0.2 out.
// Colours are the piece's fixed icon colours (a, b). Pure geometry + placement, inside the one baked doll mesh (no new draw call).
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName } from '../rig3d.ts';
import { WING_LOW, WING_WRIST, type BlockyBuilder } from './builder.ts';
import { capeSpec } from './clothes.ts';
import { addDrape } from './drape.ts';
import { glintGeo } from './rarityFx.ts';
import { flatPoly, oval } from './shapes.ts';
import { plateGeo } from './wings.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
type Pt = readonly [number, number];
const SIDES = [['L', -1], ['R', 1]] as const;
const PI = Math.PI;

/** Just behind the back of the torso (chest bone space). */
const backZ = (f: F): number => -(f.P.torsoD * f.P.taper) / 2;
/** Where the top of the big doll head is (chest bone space). */
const headTop = (f: F): number => f.P.torsoH + f.P.headH;
/** A strap from the back over the shoulder down the chest, on one side. */
function strap(f: F, sx: number, color: PaletteName): void {
  const P = f.P;
  f.box('chest', 0.05, P.torsoH * 0.95, 0.02, color, sx * 0.12, P.torsoH * 0.5, P.torsoD / 2 + 0.012, { s: 0, rx: -0.12 });
}
/** A strap slung ACROSS the chest (one shoulder to the other hip). */
function crossStrap(f: F, color: PaletteName, lean: number): void {
  const P = f.P;
  f.box('chest', 0.055, P.torsoH * 1.25, 0.02, color, 0, P.torsoH * 0.5, P.torsoD / 2 + 0.015, { s: 0, rz: lean, rx: -0.1 });
}

// ---------- wings (ultra rare) on the wing bones ----------
interface Plate {
  bone: 1 | 2 | 3;
  z: number;
  outline: readonly Pt[];
  mid: Pt;
  /** Field colour per outline edge. */
  tones: readonly PaletteName[];
  thick: [number, number, number];
}
const ORIGIN: Record<1 | 2 | 3, Pt> = { 1: [0, 0], 2: WING_WRIST, 3: WING_LOW };

/** Builds the plates of one pair of wings (right wing coordinates in the root plane; the left is mirrored) plus the ribs / finger
 *  bones (`ribs`: from -> to in root-plane points, on a bone) and the glints (2 a pair). */
function buildWingPair(f: F, plates: readonly Plate[], margin: PaletteName, ribs: readonly (readonly [1 | 2 | 3, Pt, Pt, PaletteName, number])[], glints: readonly (readonly [Pt, PaletteName])[], raise = 0): void {
  // raise (radians): the bag PICTURE spreads the upper plates up and the lower one down (pinned open), so the pair fills a square
  const turn = (p: Pt, a: number): Pt => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  const pose = (bone: 1 | 2 | 3, p: Pt): Pt => turn(p, bone === 3 ? -raise * 0.6 : raise);
  for (const [S, sx] of SIDES) {
    const bones: Record<1 | 2 | 3, BoneName> = { 1: `wing${S}`, 2: `wing${S}2`, 3: `wing${S}3` };
    for (const pl of plates) {
      const o = ORIGIN[pl.bone];
      const loc = (q: Pt): Pt => {
        const p = pose(pl.bone, q);
        return [(p[0] - o[0]) * sx, p[1] - o[1]];
      };
      const [edge, rise, top] = pl.thick;
      const g = plateGeo({ outline: pl.outline.map(loc), mid: loc(pl.mid), edge, rise, top, inset: 0.22 });
      f.add(bones[pl.bone], g.margin, margin, 0, 0, pl.z);
      g.field.forEach((fg, i) => f.add(bones[pl.bone], fg, pl.tones[i % pl.tones.length]!, 0, 0, pl.z));
    }
    for (const [bone, q0, q1, color, w] of ribs) {
      const p0 = pose(bone, q0);
      const p1 = pose(bone, q1);
      const o = ORIGIN[bone];
      const x0 = (p0[0] - o[0]) * sx;
      const y0 = p0[1] - o[1];
      const x1 = (p1[0] - o[0]) * sx;
      const y1 = p1[1] - o[1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      // a box along +y turned onto the rib (rz turns +y toward -x)
      f.box(bones[bone], w, len, w, color, (x0 + x1) / 2, (y0 + y1) / 2, 0, { s: 0, rz: -Math.atan2(x1 - x0, y1 - y0) });
    }
    // one glint a side of each pair entry: [-x side, +x side] alternate so a pair has glints.length in all
    const [g0, color] = glints[sx < 0 ? 0 : 1]!;
    const at = pose(1, g0);
    f.add(bones[1], glintGeo(0.05, 50 + (sx < 0 ? 0 : 1)), color, at[0] * sx, at[1], 0.06, { kind: 'spark' });
  }
}

/** A pointed leaf outline from base to tip, half width w (8 points, star shaped from its middle). */
function leaf(base: Pt, tip: Pt, w: number): { outline: Pt[]; mid: Pt } {
  const dx = tip[0] - base[0];
  const dy = tip[1] - base[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const at = (t: number, s: number): Pt => [base[0] + dx * t - uy * s, base[1] + dy * t + ux * s];
  const outline: Pt[] = [at(0, 0), at(0.22, -w * 0.8), at(0.5, -w), at(0.78, -w * 0.62), at(1, 0), at(0.78, w * 0.62), at(0.5, w), at(0.22, w * 0.8)];
  return { outline, mid: at(0.48, 0) };
}

export const BACK_MI6: Record<string, Piece> = {
  // common (sand + green): a tall wicker SEED BASKET on the back, three sand bands and an oak rim, green SPROUTS (stems and leaf
  // pairs) and a turnip top peeking far over the head, a seed pouch at the hip; straps down the chest.
  seed_basket: (f, a, b) => {
    const P = f.P;
    const z = backZ(f) - 0.16;
    const top = P.torsoH + 0.38;
    f.span('chest', 0.5, 0.02, top, 0.28, a, 0, z, { r: 0.07, s: 1, taperBot: 0.82 });
    for (const y of [0.16, 0.34, 0.52]) f.box('chest', 0.515, 0.035, 0.295, 'tan', 0, y, z, { s: 0 });
    f.box('chest', 0.54, 0.06, 0.31, 'oak', 0, top, z, { s: 0 });
    // the sprouts: three stems rising past the head top, each with a pair of leaves
    const ht = headTop(f);
    for (const [x, h, r] of [[-0.17, ht + 0.12, 0.18], [0.03, ht + 0.22, -0.05], [0.2, ht + 0.08, -0.22]] as const) {
      const stem = h - top;
      f.box('chest', 0.04, stem, 0.04, b, x, top + stem / 2, z, { s: 0, rz: r });
      const tx = x - Math.sin(r) * stem / 2;
      for (const [, sx] of SIDES) f.spike('chest', 0.12, 0.2, 0.03, sx < 0 ? b : 'lime', tx, h - 0.04, z, { rz: r - sx * 0.95 });
    }
    // a turnip shoulder showing at the rim
    f.ball('chest', 0.09, 'white', -0.06, top + 0.06, z + 0.02, 1.1, 0.8, 1, 1);
    f.ball('chest', 0.06, 'orchid', -0.06, top + 0.1, z + 0.02, 1.2, 0.5, 1.1, 1);
    // the seed pouch at the right hip, outside the arm
    f.box('chest', 0.13, 0.16, 0.12, 'oak', P.torsoW / 2 + 0.06, 0.1, -0.02, { r: 0.04, s: 1 });
    for (const [, sx] of SIDES) strap(f, sx, 'walnut');
  },
  // common (walnut + white): a long leather QUIVER slung across the back from the left hip to over the right shoulder, three arrow
  // shafts with white FLETCHINGS fanning out past the head, a red cap band; the strap runs across the chest.
  quiver: (f, a, b) => {
    const lean = -0.68;
    const len = 0.92;
    const cx = 0.1;
    const cy = 0.48;
    const z = backZ(f) - 0.13;
    f.box('chest', 0.17, len, 0.17, a, cx, cy, z, { r: 0.06, s: 1, rz: lean });
    const ux = -Math.sin(lean);
    const uy = Math.cos(lean);
    for (const t of [-0.3, 0.38]) f.box('chest', 0.185, 0.04, 0.185, t > 0 ? 'crimson' : 'tan', cx + ux * len * t, cy + uy * len * t, z, { s: 0, rz: lean });
    // arrows out of the open top
    const tx = cx + ux * len * 0.5;
    const ty = cy + uy * len * 0.5;
    for (const [i, d] of [[0, -0.32], [1, 0], [2, 0.32]] as const) {
      const a2 = lean + d;
      const ax = -Math.sin(a2);
      const ay = Math.cos(a2);
      const ox = tx + ax * 0.1 + (i - 1) * 0.03;
      const oy = ty + ay * 0.1;
      f.box('chest', 0.025, 0.22, 0.025, 'oak', ox, oy, z + (i - 1) * 0.03, { s: 0, rz: a2 });
      f.spike('chest', 0.11, 0.2, 0.025, b, ox + ax * 0.1, oy + ay * 0.1, z + (i - 1) * 0.03, { rz: a2 });
    }
    crossStrap(f, 'walnut', -0.6);
  },
  // common (tan + sky): a wicker FISH BASKET (creel) hung behind the right shoulder on a strap, a lid and oak bands, and a big sky
  // fish poking out of it, its forked TAIL waving over the shoulder beside the head and its head out of the other end.
  fish_basket: (f, a, b) => {
    const z = backZ(f) - 0.15;
    const x = 0.14;
    const y = 0.36;
    f.box('chest', 0.46, 0.34, 0.26, a, x, y, z, { r: 0.07, s: 1, taperBot: 0.85 });
    for (const dy of [-0.08, 0.06]) f.box('chest', 0.475, 0.03, 0.275, 'oak', x, y + dy, z, { s: 0 });
    f.box('chest', 0.5, 0.05, 0.29, 'oak', x - 0.02, y + 0.19, z, { s: 0, rz: 0.12 });
    // the fish: a long sky body slanting up and out, a forked tail high past the head, a white belly, a dark eye at the low end
    const lean = -0.85;
    const fx = x + 0.2;
    const fy = y + 0.36;
    f.ball('chest', 0.1, b, fx, fy, z + 0.02, 1, 2.6, 0.8, 1, { rz: lean });
    f.ball('chest', 0.06, 'white', fx + 0.02, fy - 0.04, z + 0.07, 1, 2.2, 0.6, 1, { rz: lean });
    const ux = -Math.sin(lean);
    const uy = Math.cos(lean);
    const tx = fx + ux * 0.27;
    const ty = fy + uy * 0.27;
    f.add('chest', flatPoly([[0, 0], [0.13, 0.17], [0.02, 0.09], [-0.1, 0.18]]), b, tx, ty, z + 0.02, { rz: lean });
    f.add('chest', flatPoly([[0, 0], [-0.1, 0.18], [0.02, 0.09], [0.13, 0.17]]), 'navy', tx, ty, z + 0.015, { rz: lean, ry: PI });
    // the head out of the lid at the other side, with an eye
    f.ball('chest', 0.08, b, x - 0.26, y + 0.12, z + 0.03, 1.3, 0.9, 0.8, 1);
    f.ball('chest', 0.025, 'outline', x - 0.32, y + 0.14, z + 0.09, 1, 1, 0.5, 1);
    crossStrap(f, 'oak', 0.55);
  },
  // rare (oak + orange): an ORE HOD: a wooden carrying frame on the back, two oak posts rising well over the head with cross bars,
  // a shelf heaped with grey rock and orange copper ore, one copper lump with a SHEEN (it glints as you walk).
  ore_hod: (f, a, b) => {
    const z = backZ(f) - 0.2;
    const top = headTop(f) + 0.2;
    for (const [, sx] of SIDES) {
      f.span('chest', 0.07, -0.05, top, 0.07, a, sx * 0.25, z, { s: 0 });
      f.ball('chest', 0.05, 'walnut', sx * 0.25, top + 0.02, z, 1, 1, 1, 1);
      strap(f, sx, 'walnut');
    }
    for (const y of [0.1, top - 0.06]) f.box('chest', 0.58, 0.06, 0.06, a, 0, y, z, { s: 0 });
    // the shelf and the heap above the head
    const sy = headTop(f) - 0.12;
    f.box('chest', 0.62, 0.05, 0.3, 'walnut', 0, sy, z - 0.04, { s: 0 });
    const lumps: [PaletteName, number, number, number, number][] = [
      ['slate', -0.18, 0.07, 0.0, 0.08], [b, -0.04, 0.09, 0.02, 0.09], ['steel', 0.13, 0.07, -0.02, 0.08], ['slate', 0.24, 0.05, 0.04, 0.06],
      [b, 0.06, 0.18, -0.02, 0.08], ['rust', -0.1, 0.17, 0.03, 0.07], ['slate', 0.0, 0.26, 0.0, 0.07],
    ];
    for (const [c, x, dy, dz, r] of lumps) f.ball('chest', r, c, x, sy + dy, z - 0.04 + dz, 1.1, 0.9, 1, 1);
    f.ball('chest', 0.06, b, 0.15, sy + 0.2, z + 0.02, 1, 1, 1, 1, { kind: 'sheen' });
  },
  // rare (steel + gold): a round BUCKLER slung on the back, tilted so it shows past the left shoulder and the head: a steel disc, a
  // gold rim, four gold rivets and a big gold boss with a SHEEN; the strap runs across the chest.
  buckler: (f, a, b) => {
    const P = f.P;
    const z = backZ(f) - 0.2;
    const x = -0.18;
    const y = P.torsoH + 0.2;
    const R = 0.44;
    // the disc: a round puck facing back, a gold rim round it, a steel face ring
    f.box('chest', R * 2, 0.07, R * 2, b, x, y, z, { r: R, top: 0.03, bot: 0.03, s: 3, rx: PI / 2 });
    f.box('chest', R * 2 - 0.08, 0.08, R * 2 - 0.08, a, x, y, z - 0.005, { r: R - 0.04, top: 0.03, bot: 0.03, s: 2, rx: PI / 2 });
    f.ball('chest', 0.11, b, x, y, z - 0.06, 1, 1, 0.6, 2, { kind: 'sheen' });
    for (let i = 0; i < 4; i++) {
      const ang = PI / 4 + (i * PI) / 2;
      f.ball('chest', 0.03, b, x + Math.cos(ang) * (R - 0.12), y + Math.sin(ang) * (R - 0.12), z - 0.045, 1, 1, 0.6, 1);
    }
    crossStrap(f, 'walnut', 0.6);
  },
  // rare (navy + gold): a PILGRIM'S CAPE: a long navy cloth to the heels on the cape bone (it swings with the walk) with a gold
  // hem (SHEEN), a rolled hood bunched behind the neck and a gold scallop-shell badge on the back.
  pilgrim_cape: (f, a, b) => {
    const P = f.P;
    // wrapped further round the sides than the other capes (a0 / a1), so the cloth and its gold hem show beside the legs from the front
    addDrape(f, 'cape', { ...capeSpec(f, P.torsoH + P.hipY * 0.95, 0.3, 5, 0.05, 0.9), a0: -1.35, a1: 1.35 }, a, 'night', b, 'sheen');
    // the hood rolled at the shoulders, wider than the torso, sat just under the head
    f.ball('chest', 0.16, a, 0, P.torsoH - 0.02, backZ(f) - 0.08, 2.3, 0.85, 1.1, 2);
    for (const [, sx] of SIDES) f.ball('chest', 0.07, 'gold', sx * 0.13, P.torsoH - 0.07, P.torsoD / 2 + 0.05, 1, 1, 0.6, 1, { kind: 'metal' });
    // the shell badge, high on the cape (cape bone space: the cloth hangs down -y behind +z = toward the body)
    const sz = -0.09;
    f.add('cape', oval(0.2, 0.18, 7, 0, PI), b, 0, -0.18, sz, { ry: PI });
    for (const dx of [-0.05, 0, 0.05]) f.box('cape', 0.015, 0.08, 0.01, 'oak', dx, -0.14, sz - 0.004, { s: 0, rz: dx * 4 });
  },
  // ultra rare (green + lime): GREENLEAF WINGS: three big leaves a side on the wing bones (a tall upper leaf on the root, a leaf on
  // the wrist that fans, a lower leaf that tucks), forest edges, lime midribs, a leafy knot on the back and two dew glints.
  greenleaf_wings: (f, a, b) => buildGreenleaf(f, a, b),
  dusk_wings: (f, a, b) => buildDusk(f, a, b),
  // EI-A3 piece 19, rare (oak + gold): the KEG PACK (renown rank 2 gift). A fat oak keg stood upright on a walnut carrying frame,
  // its lid and a foam-capped bung well over the head; dark iron hoops, the TOP hoop gold, a gold tap (SHEEN) sticking out past the
  // right arm at the keg's foot, a little steel mug hung by its handle past the left arm; straps down the chest. About 270 triangles
  // (back budget 280): the body is two banded prisms, every band and fitting a plain box.
  keg_pack: (f, a, b) => {
    const P = f.P;
    const z = backZ(f) - 0.27;
    const y0 = P.torsoH * 0.18;
    const top = headTop(f) + 0.16;
    const mid = (y0 + top) / 2;
    const W = 0.52;
    // the bulging body: two halves narrowing to the ends
    f.span('chest', W, y0, mid, W, a, 0, z, { r: 0.12, top: 0.02, bot: 0.02, s: 1, taperBot: 0.8 });
    f.span('chest', W, mid, top, W, a, 0, z, { r: 0.12, top: 0.02, bot: 0.02, s: 1, taperTop: 0.8 });
    // hoops: iron at the foot and the belly, gold round the head
    for (const [y, w] of [[y0 + 0.07, W * 0.86], [mid, W + 0.02]] as const) f.box('chest', w + 0.02, 0.05, w + 0.02, 'night', 0, y, z, { s: 0 });
    f.box('chest', W * 0.86, 0.055, W * 0.86, b, 0, top - 0.07, z, { s: 0, kind: 'metal' });
    // the lid, the bung and its foam head
    f.box('chest', W * 0.74, 0.03, W * 0.74, 'walnut', 0, top + 0.005, z, { s: 0 });
    f.box('chest', 0.09, 0.05, 0.09, 'walnut', 0.08, top + 0.035, z, { s: 0 });
    f.ball('chest', 0.075, 'cream', 0.08, top + 0.08, z, 1.25, 0.85, 1.25, 1);
    // the foot shelf it stands on and the straps
    for (const [, sx] of SIDES) strap(f, sx, 'walnut');
    f.box('chest', W + 0.06, 0.05, W * 0.7, 'walnut', 0, y0 - 0.02, z, { s: 0 });
    // the gold tap at the keg's foot, out past the right arm, with its lever
    const tx = W / 2 + P.torsoW * 0.18;
    const ty = y0 + 0.16;
    f.box('chest', tx * 0.9, 0.06, 0.06, b, tx / 2 + 0.05, ty, z, { s: 0, kind: 'metal' });
    f.box('chest', 0.07, 0.11, 0.07, b, tx + 0.02, ty - 0.03, z, { r: 0.02, s: 1, kind: 'sheen' });
    f.box('chest', 0.03, 0.12, 0.03, 'walnut', tx + 0.02, ty + 0.08, z, { s: 0, rz: -0.25 });
    // a little steel mug hung by its handle, past the left arm
    f.box('chest', 0.13, 0.15, 0.13, 'steel', -(W / 2 + 0.145), mid - 0.14, z, { s: 0 });
    f.box('chest', 0.07, 0.09, 0.03, 'steel', -(W / 2 + 0.05), mid - 0.13, z, { s: 0 });
  },
};

/** The bag pictures of the two wing pairs (fx/garmentCharms3d.ts): pinned open, upper plates raised by WING_ICON_RAISE. */
export const WING_ICON_RAISE = 0.5;
export const BACK_MI6_ICON: Record<string, Piece> = {
  greenleaf_wings: (f, a, b) => buildGreenleaf(f, a, b, WING_ICON_RAISE),
  dusk_wings: (f, a, b) => buildDusk(f, a, b, WING_ICON_RAISE * 0.3),
};

/** GREENLEAF WINGS (ultra rare, green + lime): three big leaves a side on the wing bones (a tall upper leaf on the root, a leaf on the
 *  wrist that fans, a lower leaf that tucks), forest edges, lime midribs, a leafy knot on the back and two dew glints. */
function buildGreenleaf(f: F, a: PaletteName, b: PaletteName, raise = 0): void {
  const P = f.P;
  const up = leaf([0.0, 0.02], [0.62, 0.62], 0.17);
  const fan = leaf([0.38, 0.17], [0.98, 0.3], 0.14);
  const low = leaf([0.06, -0.03], [0.6, -0.44], 0.13);
  const thick: [number, number, number] = [0.014, 0.026, 0.04];
  buildWingPair(
    f,
    [
      { bone: 1, z: 0, ...up, tones: [a, a, b, a, a, a, b, a], thick },
      { bone: 2, z: 0.03, ...fan, tones: [a, b, a, a, b, a, a, a], thick },
      { bone: 3, z: -0.03, ...low, tones: [a, a, 'forest', a, a, 'forest', a, a], thick },
    ],
    'forest',
    [
      [1, [0.03, 0.05], [0.55, 0.56], b, 0.03],
      [2, [0.42, 0.18], [0.9, 0.29], b, 0.026],
      [3, [0.08, -0.06], [0.54, -0.4], b, 0.026],
    ],
    [[[0.5, 0.7], 'white'], [[0.85, 0.1], 'white']],
    raise,
  );
  // the leafy knot between the wing roots (on the back, under the head's back edge)
  const rootY = P.torsoH * 0.76;
  const rootZ = -Math.max(P.headD / 2 + 0.03, (P.torsoD * P.taper) / 2 + 0.1);
  f.ball('chest', 0.08, 'forest', 0, rootY, (backZ(f) + rootZ) / 2 - 0.02, 1.2, 1.1, 1.4, 1);
  f.spike('chest', 0.1, 0.16, 0.03, b, 0, rootY + 0.05, rootZ + 0.02);
}

/** DUSK WINGS (ultra rare, plum + ink): ragged BAT wings on the wing bones: an ink arm to the wrist with a hooked claw, three long
 *  finger bones fanning out, plum membranes (magenta and dusk bands) with a scalloped, torn edge between them, a small tail membrane
 *  that tucks, two glints. */
function buildDusk(f: F, a: PaletteName, b: PaletteName, raise = 0): void {
  const thick: [number, number, number] = [0.012, 0.02, 0.03];
  buildWingPair(
    f,
    [
      { bone: 1, z: 0, outline: [[0.0, 0.06], [0.38, 0.2], [0.45, -0.05], [0.3, -0.12], [0.18, -0.3], [0.05, -0.15]], mid: [0.2, -0.02], tones: [a, a, 'magenta', a, 'dusk', a], thick },
      {
        bone: 2, z: 0.02,
        outline: [[0.36, 0.18], [0.72, 0.56], [0.7, 0.32], [1.0, 0.34], [0.82, 0.13], [0.97, -0.08], [0.72, -0.02], [0.62, -0.22], [0.46, -0.06]],
        mid: [0.62, 0.15],
        tones: [a, 'magenta', a, 'dusk', a, 'magenta', a, 'dusk', a],
        thick,
      },
      { bone: 3, z: -0.02, outline: [[0.02, -0.05], [0.3, -0.15], [0.38, -0.4], [0.22, -0.36], [0.1, -0.5], [0.0, -0.3]], mid: [0.17, -0.28], tones: [a, 'dusk', a, a, 'dusk', a], thick },
    ],
    b,
    [
      [1, [0.0, 0.06], [0.38, 0.2], b, 0.045],
      [2, [0.38, 0.19], [0.72, 0.56], b, 0.032],
      [2, [0.38, 0.19], [1.0, 0.34], b, 0.032],
      [2, [0.38, 0.19], [0.97, -0.08], b, 0.032],
    ],
    [[[0.75, 0.62], 'orchid'], [[0.98, 0.0], 'orchid']],
    raise,
  );
  // the hooked claw on each wrist (wrist bone space: the wrist is the origin)
  for (const [S, sx] of SIDES) f.spike(`wing${S}2`, 0.05, 0.12, 0.05, 'silver', 0, 0.02, 0, { rz: -sx * 0.5 });
}
