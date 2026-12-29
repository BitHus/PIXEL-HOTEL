// ICON AUDIT 4 DEC, GARMENT CHARMS R4: the bag / wardrobe / pack / stall picture of a top, bottoms, hat or outer piece is the doll's
// OWN worn piece (same-model rule: people/blocky clothes.ts, hats.ts), built on the blocky bones WITHOUT the body: the skin parts a
// garment draws (bare arms under short sleeves, bare knees under shorts, the neckline) are left out, so the icon is just the piece.
// Colours = the clothing icon colours (clothing.json icon.colors[0] as the top / legs ramp; hats and outer pieces use both).
// Turned a little from the game angle so the FRONT faces the camera with a sliver of side (light top-left, the bake rig).
// Hair ids draw nothing in 3D (NO HAIR, owner 3 Dec late): no garment model (null), they keep their old picture (owner OPEN).
// Dev bake only (fx/iconBake.ts, obj 'wear:<id>', `node e2e/tools/icon-bake.mjs --set=clothes --live <port>`).
import * as THREE from 'three';
import { getClothing, paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { ramp4, type Look } from '../people/look3d.ts';
import { BlockyBuilder, CLOTH_TONES } from '../people/blocky/builder.ts';
import { BOTTOMS, OUTER, TOPS } from '../people/blocky/clothes.ts';
import { HATS } from '../people/blocky/hats.ts';
import { BACK_MI6_ICON } from '../people/blocky/backPieces.ts';
import { BACK, FACE, HAND, HAND_ICON, SHOES } from '../people/blocky/slots.ts';
import { buildLanternWings } from '../people/blocky/wings.ts';
import { register } from '../people/rugged/wardrobe.ts';
import { HEAD_BOTTOM } from '../people/blocky/proportions.ts';
import { BLOCKY_MATS } from '../people/blocky/rim.ts';
import { C, ca, co, cy, ext, line, rb, sp, to, type Part } from './charmGeo.ts';
import { meshes } from './dishCharms3d.ts';
const clothColor = (n: PaletteName): string => CLOTH_TONES[n] ?? paletteColor(n); // the same cloth tones as on the doll

register();
const PI = Math.PI;

/** WINGS 10 DEC: in the bag picture the wings' upper fans are raised by this (degrees), so the wide pair fills the square. */
const WING_ICON_RAISE = 30;
/** The clothing slots that have a garment model (hair has none in 3D). */
export const GARMENT_SLOTS = ['top', 'bottoms', 'hat', 'outer', 'back', 'hand', 'face', 'shoes'] as const;
/** How far the front is turned away from square-on to the camera (radians): the front reads, a sliver of the left side shows. */
const SIDE_TURN = 0.38;
/** The muted tone of the doll FORM under bottoms and hats (legs, the bare head). */
const FORM: PaletteName = 'slate';
/** How far the front is lifted toward the camera (radians; 0.52 = square on to the 30 degree camera). */
const FRONT_LIFT = 0.42;

/** ICON AUDIT R5 (7 Dec): a garment's own view where the shared one failed at 32 px (docs/ICON-AUDIT-4DEC.md section 7).
 *  turn = SIDE_TURN for it (more = more of the left side; past PI/2 = its back), lift = liftOf for it, form = the doll FORM tone under
 *  it (none = no form at all), fullHead = the whole head as form (a hood frames a face, a low cap covers the brow). */
interface GarmentView {
  turn?: number;
  lift?: number;
  form?: PaletteName | 'none';
  fullHead?: boolean;
  /** EI-A2: a turn about the view axis (radians, + = counter-clockwise on screen), for long thin pieces. */
  roll?: number;
  /** WINGS 10 DEC: leave the motes and glints out (moving effects: in a still they are stray specks that shrink the piece). */
  noFx?: boolean;
  /** Clearer shades for the picture only: the icon has 32 colours, and a dark in-between shade falls to the wrong one. */
  dye?: Partial<Record<PaletteName, string>>;
}
export const GARMENT_VIEWS: Readonly<Record<string, GarmentView>> = {
  // CLOTH 24 DEC: the burning cape and the night-blue overskirt are read from behind (their open front shows the plain layer under them)
  ember_robe: { turn: Math.PI + 0.25, lift: -0.4, noFx: true },
  moonweave: { turn: Math.PI + 0.35, lift: -0.35, noFx: true },
  starstep_boots: { turn: 0.35, lift: -0.35, noFx: true },
  skull_cap: { turn: 0.25, lift: -0.2 },
  fisher_hat: { turn: 0.3, lift: -0.25 },
  flower_crown: { turn: 0, lift: 0.3 },
  hood_coif: { turn: 0.35, lift: -0.4 },
  cloak: { turn: 0.3, lift: -0.45 },
  // EI-A2: the staff lies across the square (a thin upright stick was a line at 32 px), shoes from the side (the point and the
  // clog toe are their read), the ruff from above (edge on it was a white line)
  orb_staff: { turn: 0.38, roll: -0.75 },
  clogs: { turn: 1.35, lift: -0.25 },
  pointed_shoes: { turn: 1.0, lift: -0.2 },
  ruff: { turn: 0.3, lift: -0.12 },
  // WINGS 10 DEC: the wings spread flat toward the camera (the bind pose), without their motes (they made the picture small); the
  // poncho front-on (its V of stripes)
  moth_wings: { turn: 0, lift: -0.5, noFx: true },
  poncho: { turn: 0, lift: -0.45 },
  // MI-3: shoes from the side (cuff, spur, curled toe), long hand props across the square, the plumed mask a little turned
  leather_boots: { turn: 1.2, lift: -0.2 },
  rope_sandals: { turn: 1.0, lift: -0.35 },
  riding_boots: { turn: 1.4, lift: -0.3 },
  gilded_slippers: { turn: 1.2, lift: -0.2 },
  landing_net: { turn: 0.3, roll: -0.6 },
  ember_torch: { turn: 0.3, roll: -0.5 },
  half_mask: { turn: 0, lift: -0.55 },
  eye_patch: { turn: -0.35, lift: -0.45 },
  spectacles: { turn: 0, lift: -0.55 },
  kerchief_mask: { turn: 0, lift: -0.55 },
  // MI-6: the wings spread flat toward the camera like the moth wings (no glints); packs from behind over the shoulder
  greenleaf_wings: { turn: 0, lift: -0.5, noFx: true },
  dusk_wings: { turn: 0, lift: -0.5, noFx: true },
  bedroll_pack: { turn: PI - 0.4, lift: -0.25 },
  keg_pack: { turn: PI - 0.45, lift: -0.25 },
  peddler_pack: { turn: PI - 0.4, lift: -0.25 },
  seed_basket: { turn: PI - 0.5, lift: -0.2 },
  quiver: { turn: PI, lift: -0.4 },
  fish_basket: { turn: PI - 0.5, lift: -0.2 },
  ore_hod: { turn: PI - 0.5, lift: -0.25 },
  buckler: { turn: PI, lift: -0.3 },
  pilgrim_cape: { turn: PI - 0.6, lift: -0.3 },
  // ART POLISH 18 DEC: the felt boots from the side like the other boots; the shawl hangs square on
  felt_boots: { turn: 1.1, lift: -0.25 },
  ember_shawl: { turn: 0.12, lift: -0.4 },
  // MI-16 (19 Dec): boots from the side like the other boots, masks and goggles square on, the trowel across the square
  hobnail_boots: { turn: 1.2, lift: -0.25 },
  steel_sabatons: { turn: 1.3, lift: -0.25 },
  dust_goggles: { turn: 0, lift: -0.55 },
  moon_mask: { turn: 0, lift: -0.55 },
  chewing_straw: { turn: 0, lift: -0.55 },
  mason_trowel: { turn: 0.3, roll: -0.6 },
  herald_sash: { turn: 0.12, lift: -0.4 },
  mason_apron: { turn: 0.12, lift: -0.4 },
  // M-E mine gear (19 Dec): the boots from the side like the other boots, the coat square on
  surefoot_boots: { turn: 1.2, lift: -0.25 },
  padded_mine_coat: { turn: 0.12, lift: -0.4 },
  // SURPRISE LADDER V6 (22 Dec): boots from the side, masks square on, back pieces from behind (the shell and the cloak are their
  // backs), the motes and glints left out of the still
  wader_boots: { turn: 0.9, lift: -0.25 },
  eelskin_waders: { turn: 0.9, lift: -0.25 },
  pocket_vest: { turn: 0.2, lift: -0.4 },
  ashcloth_wraps: { turn: 0.5, lift: -0.25 },
  grit_kerchief: { turn: 0.46, lift: -0.32 },
  hollow_mask: { turn: 0, lift: -0.5, noFx: true },
  pearlscale_mantle: { turn: PI, lift: -0.45, noFx: true },
  vigil_cloak: { turn: PI - 0.45, lift: -0.3, noFx: true },
  hearthkeeper_boots: { turn: 1.1, lift: -0.25 },
  // THE RUGGED OUTFITS (SAVE 85): cloaks from behind, boots from the side
  roadworn_boots: { turn: 1.1, lift: -0.25 },
  feast_boots: { turn: 1.1, lift: -0.25 },
  roadworn_cloak: { turn: PI - 0.35, lift: -0.35, dye: { crimson: '#a22a3a', plum: '#8a1f38' } },
  feast_mantle: { turn: PI - 0.35, lift: -0.35, dye: { crimson: '#a22a3a', plum: '#8a1f38' } },
  sellsword_surcoat: { dye: { crimson: '#a22a3a', plum: '#8a1f38' } },
  feast_doublet: { dye: { crimson: '#a22a3a', plum: '#8a1f38' } },
  feast_beret: { dye: { crimson: '#a22a3a', plum: '#8a1f38' } },
  hearthkeeper_hat: { turn: 0.25, lift: -0.35 },
  hearthkeeper_shirt: { dye: { crimson: '#a22a3a', plum: '#8a1f38', walnut: '#d9915a' } },
  hearthkeeper_mantle: { turn: PI - 0.3, lift: -0.35, noFx: true },
  ore_sling_pack: { turn: PI - 0.35, lift: -0.25 },
  starseam_lantern: { turn: 0.2, noFx: true },
  geode_pauldrons: { turn: 0.12, lift: -0.4, noFx: true },
  lanternfish_hood: { turn: 0.45, lift: -0.3, noFx: true },
  wardens_cowl: { turn: 0.35, lift: -0.4, fullHead: true },
  oilskin_slicker: { turn: 0.12, lift: -0.4 },
};

function lookFor(id: string, skin: PaletteName): Look {
  const c = getClothing(id);
  const main = ((c?.icon?.colors as PaletteName[] | undefined)?.[0] ?? 'oak') as PaletteName;
  return {
    skin: ramp4(skin),
    hair: ramp4('walnut'),
    hairStyle: '',
    top: '',
    topColor: ramp4(main),
    bottoms: '',
    legsColor: ramp4(main),
    shoes: ramp4('walnut'),
  };
}

function build(id: string, skin: PaletteName): BlockyBuilder | null {
  const c = getClothing(id);
  if (!c) return null;
  const f = new BlockyBuilder();
  const L = lookFor(id, skin);
  const two = (fallback: [PaletteName, PaletteName]): [PaletteName, PaletteName] => {
    const k = c.icon?.colors as PaletteName[] | undefined;
    return k && k.length >= 2 ? [k[0]!, k[1]!] : fallback;
  };
  if (c.slot === 'top' && TOPS[id]) TOPS[id]!(f, L);
  else if (c.slot === 'bottoms' && BOTTOMS[id]) BOTTOMS[id]!(f, L);
  else if (c.slot === 'hat' && HATS[id]) HATS[id]!.build(f, ...two(HATS[id]!.fallback));
  else if (c.slot === 'outer' && OUTER[id]) OUTER[id]!(f, ...two(['walnut', 'gold']));
  // EI-R2 new slots (people/blocky/slots.ts): the piece on its own bones, no body.
  else if (id === 'moth_wings') buildLanternWings(f, WING_ICON_RAISE);
  else if (BACK_MI6_ICON[id]) BACK_MI6_ICON[id]!(f, ...two(['green', 'lime']));
  else if (c.slot === 'back' && BACK[id]) BACK[id]!(f, ...two(['walnut', 'gold']));
  else if (HAND_ICON[id]) HAND_ICON[id]!(f, ...two(['walnut', 'gold']));
  else if (c.slot === 'hand' && HAND[id]) HAND[id]!(f, ...two(['walnut', 'gold']));
  else if (c.slot === 'face' && FACE[id]) FACE[id]!(f, ...two(['walnut', 'gold']));
  else if (c.slot === 'shoes' && SHOES[id]) SHOES[id]!(f, ...two(['walnut', 'tan']));
  else return null;
  return f;
}

/** The pieces of a garment without the skin parts: built twice with two different skins, a piece whose colour changes is skin. */
export function garmentPieces(id: string): BlockyBuilder | null {
  const a = build(id, 'sand');
  const b = build(id, 'navy');
  if (!a || !b || a.pieces.length !== b.pieces.length) return a;
  const slot = getClothing(id)?.slot;
  const view = GARMENT_VIEWS[id];
  if ((slot === 'bottoms' || slot === 'hat') && view?.form !== 'none') {
    // a skirt or shorts without legs is a flat slab and a hat without a head a cushion: they keep the doll's legs / head as a plain
    // FORM (one muted tone, no face), so the piece reads worn; the garment keeps its own colours
    const form = view?.form ?? FORM;
    a.pieces.forEach((p, i) => {
      if (p.color !== b.pieces[i]!.color) p.color = form;
    });
    if (slot === 'hat') {
      const P = a.P;
      // only the upper half of the head: the hat is the star, the form just gives it something to sit on (R5: a hood or a low cap
      // that covers the brow gets the whole head, so the face opening / the cap's front is not a hole)
      const y0 = view?.fullHead ? HEAD_BOTTOM : HEAD_BOTTOM + P.headH * 0.5;
      a.span('head', P.headW, y0, HEAD_BOTTOM + P.headH, P.headD, form, 0, 0, { r: P.headR, top: P.headR * 1.05, bot: view?.fullHead ? P.headR : P.headR * 0.4, s: 3 });
    }
    return a;
  }
  const skinOn = new Set<string>(a.pieces.filter((p, i) => p.color !== b.pieces[i]!.color).map((p) => p.bone));
  // a bare leg is left out, so a sock or cuff on its shin would float under the hem: a shin goes too when its leg showed skin
  const floats = (bone: string): boolean => /^shin[LR]$/.test(bone) && (skinOn.has(bone) || skinOn.has(`thigh${bone.slice(4)}`));
  const fx = (kind: string, bone: string): boolean => !!view?.noFx && (kind === 'ember' || kind === 'spark' || (kind === 'sky' && bone === 'hips')); // hips: the mantle's loose clouds
  const keep = a.pieces.filter((p, i) => p.color === b.pieces[i]!.color && !floats(p.bone) && !fx(p.kind, p.bone));
  a.pieces.length = 0;
  a.pieces.push(...keep);
  return a.pieces.length ? a : null;
}

const mats = new Map<string, THREE.Material>();
function matFor(kind: 'matte' | 'metal' | 'glow' | 'wing'): THREE.Material {
  let m = mats.get(kind);
  if (!m) {
    m = kind === 'glow'
      ? new THREE.MeshBasicMaterial({ vertexColors: true })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'metal' ? 0.45 : 0.8, metalness: kind === 'metal' ? 0.25 : 0, side: THREE.DoubleSide });
    mats.set(kind, m);
  }
  return m;
}

/** BELT: on the doll it is a band round the waist (a box from any icon angle), so its picture is the belt itself, buckled in a loop:
 *  a walnut strap ring, the gold buckle and tongue in front, the pouch the worn belt carries on its right hip (clothing icon colours). */
function beltCharm(): THREE.Group {
  const [a, b] = (getClothing('belt')?.icon?.colors as PaletteName[] | undefined) ?? ['walnut', 'gold'];
  const A = clothColor(a!), B = clothColor(b!);
  const band = new THREE.LatheGeometry([new THREE.Vector2(0.5, -0.13), new THREE.Vector2(0.62, -0.13), new THREE.Vector2(0.62, 0.13), new THREE.Vector2(0.5, 0.13), new THREE.Vector2(0.5, -0.13)].reverse(), 40);
  return meshes([
    { geo: band, c: A },
    { geo: to(0.62, 0.025), c: C.oak, p: [0, 0.12, 0], r: [PI / 2, 0, 0] },
    { geo: rb(0.36, 0.34, 0.1, 0.05), c: B, p: [0, 0, 0.64] },
    { geo: rb(0.22, 0.2, 0.12, 0.04), c: A, p: [0, 0, 0.66] },
    { geo: rb(0.05, 0.3, 0.06, 0.02), c: C.butter, p: [0.03, 0, 0.72] },
    { geo: rb(0.32, 0.3, 0.22, 0.08), c: A, p: [0.5, -0.12, 0.38], r: [0, 0.9, 0] },
    { geo: rb(0.34, 0.1, 0.24, 0.04), c: C.oak, p: [0.5, 0.04, 0.38], r: [0, 0.9, 0] },
    { geo: sp(0.04), c: B, p: [0.62, 0.0, 0.5] },
    { geo: sp(0.06), c: C.white, p: [-0.1, 0.1, 0.71] },
  ]);
}

/** ICON AUDIT R5 LEGWEAR: the blocky doll's legs are short under a wide hip block, so its trousers at 32 px were a short wide strip and a
 *  stride did not help (the legs are too stubby to read). Like the belt, the bag picture of a pair of trousers is the garment itself, laid
 *  out front-on: waistband, hip yoke, two long legs splayed a little, cuffs; each id keeps the doll's own details (patches, garters and
 *  stockings, the gathered baggy hem, hose stripes) in its clothing icon colours. Built facing +z. */
export const LEGWEAR_IDS = ['trousers', 'shorts', 'patched', 'breeches', 'baggy', 'striped_hose', 'roadworn_trousers', 'feast_hose'] as const;
function legwearCharm(id: string): THREE.Group {
  const [an, bn] = (getClothing(id)?.icon?.colors as PaletteName[] | undefined) ?? ['navy', 'sky'];
  // EI-A2: breeches are OAK buckskin on the doll (cream read as bare skin, EI-A1), so the picture is too
  const A = clothColor(id === 'breeches' ? 'oak' : an!), B = clothColor(bn!);
  const seam = C.ink;
  const short = id === 'breeches';
  const wide = id === 'baggy' ? 0.66 : id === 'striped_hose' || id === 'feast_hose' ? 0.44 : id === 'breeches' ? 0.62 : 0.54;
  const len = id === 'shorts' ? 0.6 : short ? 0.78 : 1.5;
  const top = 0.38; // where the legs part
  const parts: Part[] = [
    // waistband with a brass button and two belt loops, the hip yoke under it
    { geo: rb(1.22, 0.2, 0.5, 0.07), c: id === 'striped_hose' ? B : A, p: [0, 0.92, 0] },
    { geo: rb(0.1, 0.1, 0.04, 0.02), c: C.amber, p: [0, 0.92, 0.27] },
    ...[-0.36, 0.36].map((x): Part => ({ geo: rb(0.07, 0.24, 0.05, 0.02), c: seam, p: [x, 0.92, 0.26] })),
    { geo: rb(1.18, 0.56, 0.46, 0.12), c: A, p: [0, 0.6, 0] },
    { geo: ca(0.018, 0.26), c: seam, p: [0.05, 0.6, 0.235] },
  ];
  const ankle = top - len;
  for (const sx of [-1, 1]) {
    const rz = sx * (id === 'shorts' ? 0.16 : 0.07);
    const x = sx * (0.31 + (wide - 0.54) * 0.3);
    const mid = (top + ankle) / 2;
    if (id === 'baggy') {
      // the wide leg balloons (a round soft leg, fuller at the knee) before it gathers at the ankle
      parts.push({ geo: rb(wide, len, 0.46, 0.26), c: A, p: [x + sx * 0.04, mid, 0], r: [0, 0, rz] });
      parts.push({ geo: sp(0.4), c: A, p: [x + sx * 0.1, mid - 0.15, 0.02], s: [1, 1.5, 0.62], r: [0, 0, rz] });
    } else parts.push({ geo: rb(wide, len, 0.42, 0.13), c: A, p: [x + sx * 0.04, mid, 0], r: [0, 0, rz] });
    // the crease down the front of each leg (one darker line, it reads as cloth, not a block)
    parts.push({ geo: ca(0.014, len * 0.6), c: seam, p: [x + sx * 0.05, mid - 0.05, 0.215], r: [0, 0, rz] });
    const cuffX = x + sx * 0.04 + Math.sin(rz) * len * 0.5;
    if (id === 'trousers') parts.push({ geo: rb(wide + 0.04, 0.16, 0.46, 0.06), c: B, p: [cuffX, ankle + 0.06, 0], r: [0, 0, rz] });
    if (id === 'shorts') parts.push({ geo: rb(wide + 0.06, 0.18, 0.48, 0.07), c: B, p: [cuffX, ankle + 0.08, 0], r: [0, 0, rz] });
    if (id === 'patched') parts.push({ geo: rb(wide + 0.05, 0.2, 0.47, 0.07), c: B, p: [cuffX, ankle + 0.08, 0], r: [0, 0, rz] });
    if (id === 'baggy') {
      // the wide leg gathers into a dark band at the ankle
      parts.push({ geo: rb(wide * 0.78, 0.14, 0.38, 0.05), c: C.pine, p: [cuffX, ankle + 0.02, 0], r: [0, 0, rz] });
      parts.push({ geo: rb(wide + 0.06, 0.07, 0.46, 0.03), c: B, p: [cuffX, ankle + 0.16, 0], r: [0, 0, rz] });
    }
    if (id === 'breeches') {
      // EI-A2, as on the doll: a crimson cavalry stripe down the outer side, a wide splayed tan boot cuff over the knee, a tall
      // walnut boot shaft below it with a gold strap
      parts.push({ geo: rb(0.08, len * 0.8, 0.44, 0.03), c: C.wine, p: [x + sx * (wide / 2 + 0.02), mid + 0.04, 0.0], r: [0, 0, rz] });
      parts.push({ geo: rb(wide * 0.74, 0.72, 0.36, 0.1), c: C.walnut, p: [cuffX + sx * 0.03, ankle - 0.38, 0], r: [0, 0, rz] });
      parts.push({ geo: rb(wide + 0.2, 0.2, 0.5, 0.06), c: B, p: [cuffX + sx * 0.02, ankle - 0.04, 0], r: [0, 0, rz - sx * 0.12] });
      parts.push({ geo: rb(wide * 0.78, 0.07, 0.38, 0.02), c: C.amber, p: [cuffX + sx * 0.035, ankle - 0.5, 0], r: [0, 0, rz] });
    }
    if (id === 'striped_hose') {
      for (let k = 0; k < 4; k++) {
        const y = top - 0.22 - k * 0.32;
        parts.push({ geo: rb(wide + 0.03, 0.12, 0.45, 0.04), c: B, p: [x + sx * 0.04 + Math.sin(rz) * (mid - y), y, 0], r: [0, 0, rz] });
      }
    }
  }
  if (id === 'patched') {
    // the doll's two patches where they show: a tan one on the left knee, an oak one low on the right shin, each with a dark cross stitch
    // R5: bigger, and in cloth colours that stand off the oak (tan on oak vanished at 32 px)
    for (const [x, y, c, rz] of [[-0.37, -0.2, B, 0.14], [0.42, -0.68, C.green, -0.12]] as const) {
      parts.push({ geo: rb(0.42, 0.34, 0.04, 0.05), c, p: [x, y, 0.22], r: [0, 0, rz] });
      for (const d of [0.7, -0.7]) parts.push({ geo: ca(0.016, 0.16), c: C.walnut, p: [x, y, 0.245], r: [0, 0, rz + PI / 2 + d] });
    }
  }
  if (id === 'baggy') for (const sx of [-1, 1]) parts.push({ geo: ca(0.025, 0.16), c: C.cream, p: [sx * 0.04, 0.72, 0.27], r: [0, 0, sx * 0.3] });
  return meshes(parts);
}

/** ICON AUDIT R5 SHAPED PIECES: where the doll's own piece is too flat or too boxy at 32 px (a skull cap = a thin dark lid, a flower
 *  crown = a green disc, the hood a green box, the cloak a slab), the picture is the piece itself made bolder, like the belt: same
 *  colours and the same marks as on the doll (the ring of flowers, the hood's dark face opening, gold clasps), built
 *  facing +z. */
export const SHAPED_IDS = ['skull_cap', 'flower_crown', 'hood_coif', 'cloak', 'fisher_hat', 'felt_boots', 'ember_shawl'] as const;
const dome = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 28, 14, 0, PI * 2, 0, PI / 2);
function shapedCharm(id: string): THREE.Group {
  const [an, bn] = (getClothing(id)?.icon?.colors as PaletteName[] | undefined) ?? ['walnut', 'gold'];
  const A = clothColor(an!), B = clothColor(bn!);
  const parts: Part[] = [];
  if (id === 'skull_cap') {
    // a snug night dome on a slate band, nothing on it (owner 24 Dec: no symbols)
    parts.push(
      { geo: dome(0.62), c: A, p: [0, 0.02, 0], s: [1, 0.78, 0.92] },
      { geo: cy(0.66, 0.68, 0.2, 32), c: B, p: [0, 0.02, 0], s: [1, 1, 0.92] },
    );
  } else if (id === 'fisher_hat') {
    // a bucket hat: a soft crown on a sky band, a sloping brim all round
    const brim = [[0.5, 0.06], [0.62, 0.03], [0.9, -0.14], [0.92, -0.2], [0.86, -0.18], [0.6, -0.02], [0.5, 0.0]].map(([r, y]) => new THREE.Vector2(r, y));
    parts.push(
      { geo: new THREE.LatheGeometry(brim, 36), c: A },
      { geo: cy(0.44, 0.52, 0.46, 32), c: A, p: [0, 0.26, 0] },
      { geo: dome(0.44), c: A, p: [0, 0.49, 0], s: [1, 0.42, 1] },
      { geo: cy(0.535, 0.535, 0.13, 32), c: B, p: [0, 0.1, 0] },
    );
  } else if (id === 'flower_crown') {
    // a green band ring lying flat with six flowers round it (orchid, butter, rose, white), leaves between them
    parts.push({ geo: to(0.56, 0.07), c: A, r: [PI / 2, 0, 0] });
    const cols = [B, C.butter, C.rose, C.white, B, C.butter];
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * PI * 2 + 0.3;
      const x = 0.56 * Math.cos(t), z = 0.56 * Math.sin(t);
      for (let k = 0; k < 5; k++) {
        const u = (k / 5) * PI * 2;
        parts.push({ geo: sp(0.1), c: cols[i]!, p: [x + 0.11 * Math.cos(u), 0.07, z + 0.11 * Math.sin(u)], s: [1, 0.6, 1] });
      }
      parts.push({ geo: sp(0.06), c: cols[i] === C.butter ? C.orange : C.butter, p: [x, 0.12, z] });
      const v = t + PI / 6;
      parts.push({ geo: sp(0.09), c: C.green, p: [0.58 * Math.cos(v), 0.02, 0.58 * Math.sin(v)], s: [1.6, 0.45, 0.8], r: [0, -v, 0] });
    }
  } else if (id === 'hood_coif') {
    // a round hood with a dark face opening, a pointed tail falling down its back and the cowl over the shoulders
    parts.push(
      // the peak: the hood rises to a soft point leaning back (the hood silhouette), the cowl a flat cape over the shoulders
      { geo: co(0.42, 0.7, 20), c: A, p: [0, 0.82, -0.2], r: [-0.55, 0, 0] },
      { geo: sp(0.6), c: A, p: [0, 0.32, 0], s: [1, 1.12, 1] },
      { geo: dome(0.92), c: A, p: [0, -0.5, -0.04], s: [1, 0.5, 0.9] },
      { geo: to(0.9, 0.05), c: B, p: [0, -0.5, -0.04], r: [PI / 2, 0, 0], s: [1, 0.9, 1] },
      // the face opening: a pine rim round a shadowed face (the face form under the hood, as on the doll)
      { geo: sp(0.4), c: B, p: [0, 0.22, 0.38], s: [1, 1.15, 0.5] },
      { geo: sp(0.31), c: C.walnut, p: [0, 0.2, 0.45], s: [1, 1.2, 0.4] },
      { geo: sp(0.24), c: C.tan, p: [0, 0.14, 0.5], s: [1, 1, 0.35] },
      { geo: sp(0.14), c: C.lime, p: [-0.28, 0.62, 0.3], s: [1.3, 0.7, 0.5] },
    );
  } else if (id === 'felt_boots') {
    // ART POLISH 18 DEC: the doll's boots without legs were two stubs under a cream slab at 32 px. The picture is the pair itself, from
    // the side like the other boots: soft clay felt, a round toe, a dark sole, the slouched shaft with a fold, the turned-down cream cuff
    // and the cream strap the doll wears; the second boot a step behind and darker, so the pair reads.
    for (const [dx, dz, k] of [[0.3, -0.3, 0], [-0.22, 0.22, 1]] as const) {
      // R2 after the critic: a duller felt (oak, the back boot rust), no white cuff edge specks
      const felt = k === 0 ? C.rust : C.oak;
      parts.push(
        { geo: rb(0.5, 0.12, 0.98, 0.05), c: C.ink, p: [dx, -0.66, dz + 0.12] },
        { geo: rb(0.5, 0.34, 0.92, 0.17), c: felt, p: [dx, -0.47, dz + 0.12] },
        { geo: sp(0.25), c: felt, p: [dx, -0.43, dz + 0.5], s: [1, 0.78, 0.9] },
        { geo: rb(0.5, 0.82, 0.5, 0.16), c: felt, p: [dx, -0.04, dz - 0.12], r: [-0.08, 0, 0] },
        // a soft fold where the felt slouches (one darker crease round the front)
        { geo: rb(0.53, 0.07, 0.53, 0.03), c: C.walnut, p: [dx, -0.08, dz - 0.1], r: [-0.18, 0, 0] },
        // the turned-down cuff, wider than the shaft, a lighter top edge
        { geo: rb(0.64, 0.26, 0.62, 0.1), c: B, p: [dx, 0.42, dz - 0.15] },
        // the cream strap across the instep with a walnut button
        { geo: rb(0.54, 0.09, 0.16, 0.03), c: B, p: [dx, -0.3, dz + 0.34], r: [0.5, 0, 0] },
        { geo: sp(0.05), c: C.walnut, p: [dx + 0.27, -0.3, dz + 0.36] },
      );
    }
  } else if (id === 'ember_shawl') {
    // ART POLISH 18 DEC: the worn shawl without a body was a flat red smear. The picture is the shawl itself hanging from its roll: a
    // crimson triangle with darker fold lines, the thick red roll along the top, the glowing ember band and fringe down both edges,
    // amber diamonds woven in and the gold pin at the throat (ultra rare: warm and bright, not a dull rag).
    // R2 after the critic (it read as a pennant): the top edge sags like cloth over the shoulders, the side tips hang lower than the
    // middle of the top, ONE bright butter ember line inside each lower edge, one woven diamond, and the pin the brightest point.
    const sag = (x: number): number => 0.5 - 0.16 * (1 - x * x);
    const top: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const x = 1 - i / 5;
      top.push([x, sag(x)]);
    }
    const shape: [number, number][] = [[1.08, -0.08], ...top, [-1.08, -0.08], [-0.08, -0.98], [0.08, -0.98]];
    parts.push({ geo: ext(shape, 0.08, 0.04), c: A, r: [-0.18, 0, 0] });
    // the roll along the sagging top: a run of soft red beads, a rose top light on each
    for (let i = 0; i <= 8; i++) {
      const x = -0.96 + (i / 8) * 1.92;
      parts.push({ geo: sp(0.17), c: C.red, p: [x, sag(x) + 0.04, 0.05], s: [1.1, 1, 1] });
      parts.push({ geo: sp(0.08), c: C.rose, p: [x - 0.03, sag(x) + 0.13, 0.12], s: [1.3, 0.7, 1] });
    }
    parts.push(
      ...line(-0.3, 0.3, -0.08, -0.6, 0.025, C.ink, 0.16),
      ...line(0.3, 0.3, 0.08, -0.6, 0.025, C.ink, 0.16),
      ...line(-0.92, -0.06, -0.04, -0.84, 0.05, C.butter, 0.15),
      ...line(0.92, -0.06, 0.04, -0.84, 0.05, C.butter, 0.15),
      ...line(-1.0, -0.02, -0.06, -0.9, 0.03, B, 0.13),
      ...line(1.0, -0.02, 0.06, -0.9, 0.03, B, 0.13),
    );
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5;
      for (const sx of [-1, 1]) {
        const x = sx * (1.06 - t * 1.0);
        const y = -0.08 - t * 0.86;
        parts.push({ geo: ca(0.04, 0.18), c: B, p: [x + sx * 0.02, y - 0.16, 0.1], r: [0, 0, sx * 0.1] });
      }
    }
    parts.push(
      { geo: ext([[0, 0.13], [0.1, 0], [0, -0.13], [-0.1, 0]], 0.03, 0.01), c: C.amber, p: [0, -0.3, 0.15], r: [-0.18, 0, 0] },
      { geo: cy(0.17, 0.17, 0.07, 20), c: C.amber, p: [0.0, 0.42, 0.26], r: [PI / 2 - 0.3, 0, 0] },
      { geo: sp(0.09), c: C.butter, p: [0.0, 0.43, 0.31] },
      { geo: sp(0.045), c: C.white, p: [-0.03, 0.47, 0.37] },
    );
  } else if (id === 'cloak') {
    // a long cloak hanging open from the shoulders: a flared bell of cloth with darker fold lines, a pine shoulder mantle, the hood
    // folded down the back and one gold brooch
    const prof = [[0, -1.0], [0.86, -1.0], [0.82, -0.8], [0.7, -0.1], [0.64, 0.36], [0.5, 0.6], [0, 0.64]].map(([r, y]) => new THREE.Vector2(r, y));
    parts.push({ geo: new THREE.LatheGeometry(prof, 32), c: A });
    // the open front: the pine lining shows in a widening gap down from the clasps (tilted with the flare of the bell)
    parts.push({ geo: ext([[-0.05, 0.62], [0.05, 0.62], [0.26, -0.78], [-0.26, -0.78]], 0.03, 0.015), c: B, p: [0, -0.08, 0.6], r: [-0.24, 0, 0] });
    for (const x of [-0.5, 0.5]) parts.push({ geo: ca(0.035, 0.8), c: B, p: [x, -0.5, Math.sqrt(Math.max(0, 0.72 ** 2 - x * x)) + 0.02], r: [-0.24, 0, -x * 0.3] });
    // a soft wavy hem
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * PI * 2;
      parts.push({ geo: sp(0.12), c: A, p: [0.84 * Math.sin(t), -0.95, 0.84 * Math.cos(t)], s: [1.2, 0.6, 1.2] });
    }
    parts.push(
      { geo: dome(0.7), c: B, p: [0, 0.3, 0], s: [1, 0.6, 1] },
      // the hood lies bunched behind the neck and shows above the shoulders (the cloak's silhouette, not a skirt's)
      { geo: sp(0.42), c: A, p: [0, 0.74, -0.3], s: [1.15, 0.9, 0.8] },
      { geo: sp(0.26), c: B, p: [0, 0.74, -0.04], s: [1.2, 0.6, 0.5] },
      // ONE round gold brooch off-centre at the throat (two clasps side by side read as a pair of eyes under the hood)
      { geo: cy(0.14, 0.14, 0.06, 20), c: C.amber, p: [-0.16, 0.4, 0.66], r: [PI / 2 - 0.5, 0, 0] },
      { geo: sp(0.06), c: C.wine, p: [-0.16, 0.41, 0.71] },
      { geo: sp(0.12), c: C.green, p: [-0.3, 0.6, 0.28], s: [1.3, 0.6, 0.5] },
    );
  }
  return meshes(parts);
}

/** The lift per piece: hats keep some top (a crown's ring, a brim), bottoms stand square on (the waist top read as a box), the belt
 *  is seen from above (square on it is a thin line). */
function liftOf(id: string, slot: string | undefined): number {
  const own = GARMENT_VIEWS[id]?.lift;
  if (own !== undefined) return own;
  if (id === 'belt') return 0.3;
  if (slot === 'hat') return -0.3;
  if (slot === 'bottoms') return -0.52;
  return -FRONT_LIFT;
}

/** The garment model of a clothing id (null for hair or an unknown id), front toward the bake camera. */
export function garmentModel(id: string): THREE.Group | null {
  let mesh: THREE.Object3D;
  if (id === 'belt') mesh = beltCharm();
  else if ((LEGWEAR_IDS as readonly string[]).includes(id)) mesh = legwearCharm(id);
  else if ((SHAPED_IDS as readonly string[]).includes(id)) mesh = shapedCharm(id);
  else {
    const f = garmentPieces(id);
    if (!f) return null;
    f.dye(0, GARMENT_VIEWS[id]?.dye ?? {});
    const { geo, mats: kinds } = f.bake();
    const own = kinds.map((k) => matFor(k === BLOCKY_MATS.metal ? 'metal' : k === BLOCKY_MATS.glow ? 'glow' : k === BLOCKY_MATS.wing ? 'wing' : 'matte'));
    mesh = new THREE.Mesh(geo, own.length === 1 ? own[0]! : own);
  }
  const g = new THREE.Group();
  // the bake turns an 'obj' model by -0.12; the doll's front is +z: turn it toward the camera (yaw ISO_YAW0) less SIDE_TURN
  mesh.rotation.y = ISO_YAW0 + 0.12 - (GARMENT_VIEWS[id]?.turn ?? SIDE_TURN);
  // then lift the front toward the 30 degree camera (about the camera's right axis), so a garment shows its FRONT, not mostly its
  // top (from above a doll top or a pair of trousers read as a box); a hat keeps more of its top (crowns, brims read from above)
  const tilt = new THREE.Group();
  tilt.add(mesh);
  const slot = getClothing(id)?.slot;
  tilt.setRotationFromAxisAngle(new THREE.Vector3(Math.cos(ISO_YAW0 + 0.12), 0, -Math.sin(ISO_YAW0 + 0.12)), liftOf(id, slot));
  g.add(tilt);
  const roll = GARMENT_VIEWS[id]?.roll;
  if (roll) {
    const o = cameraOffset(ISO_YAW0, 20, ISO_PITCH);
    g.setRotationFromAxisAngle(new THREE.Vector3(o.x, o.y, o.z).normalize(), roll);
  }
  g.name = `wear:${id}`;
  return g;
}
