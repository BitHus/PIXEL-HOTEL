// ICON AUDIT 4 DEC, GARMENT CHARMS R4: the bag / wardrobe / pack / stall picture of a top, bottoms, hat or outer piece is the doll's
// OWN worn piece (same-model rule: people/blocky clothes.ts, hats.ts), built on the blocky bones WITHOUT the body: the skin parts a
// garment draws (bare arms under short sleeves, bare knees under shorts, the neckline) are left out, so the icon is just the piece.
// Colours = the clothing icon colours (clothing.json icon.colors[0] as the top / legs ramp; hats and outer pieces use both).
// Turned a little from the game angle so the FRONT faces the camera with a sliver of side (light top-left, the bake rig).
// Hair ids draw nothing in 3D (NO HAIR, owner 3 Dec late): no garment model (null), they keep their old picture (owner OPEN).
// Dev bake only (fx/iconBake.ts, obj 'wear:<id>', `node e2e/tools/icon-bake.mjs --set=clothes --live <port>`).
import * as THREE from 'three';
import { getClothing, paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { ramp4, type Look } from '../people/look3d.ts';
import { BlockyBuilder } from '../people/blocky/builder.ts';
import { BOTTOMS, OUTER, TOPS } from '../people/blocky/clothes.ts';
import { HATS } from '../people/blocky/hats.ts';
import { HEAD_BOTTOM } from '../people/blocky/proportions.ts';
import { BLOCKY_MATS } from '../people/blocky/rim.ts';
import { C, rb, sp, to } from './charmGeo.ts';
import { meshes } from './dishCharms3d.ts';

const PI = Math.PI;

/** The clothing slots that have a garment model (hair has none in 3D). */
export const GARMENT_SLOTS = ['top', 'bottoms', 'hat', 'outer'] as const;
/** How far the front is turned away from square-on to the camera (radians): the front reads, a sliver of the left side shows. */
const SIDE_TURN = 0.38;
/** The muted tone of the doll FORM under bottoms and hats (legs, the bare head). */
const FORM: PaletteName = 'slate';
/** How far the front is lifted toward the camera (radians; 0.52 = square on to the 30 degree camera). */
const FRONT_LIFT = 0.42;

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
  else return null;
  return f;
}

/** The pieces of a garment without the skin parts: built twice with two different skins, a piece whose colour changes is skin. */
export function garmentPieces(id: string): BlockyBuilder | null {
  const a = build(id, 'sand');
  const b = build(id, 'navy');
  if (!a || !b || a.pieces.length !== b.pieces.length) return a;
  const slot = getClothing(id)?.slot;
  if (slot === 'bottoms' || slot === 'hat') {
    // a skirt or shorts without legs is a flat slab and a hat without a head a cushion: they keep the doll's legs / head as a plain
    // FORM (one muted tone, no face), so the piece reads worn; the garment keeps its own colours
    a.pieces.forEach((p, i) => {
      if (p.color !== b.pieces[i]!.color) p.color = FORM;
    });
    if (slot === 'hat') {
      const P = a.P;
      // only the upper half of the head: the hat is the star, the form just gives it something to sit on
      a.span('head', P.headW, HEAD_BOTTOM + P.headH * 0.5, HEAD_BOTTOM + P.headH, P.headD, FORM, 0, 0, { r: P.headR, top: P.headR * 1.05, bot: P.headR * 0.4, s: 3 });
    }
    return a;
  }
  const skinOn = new Set<string>(a.pieces.filter((p, i) => p.color !== b.pieces[i]!.color).map((p) => p.bone));
  // a bare leg is left out, so a sock or cuff on its shin would float under the hem: a shin goes too when its leg showed skin
  const floats = (bone: string): boolean => /^shin[LR]$/.test(bone) && (skinOn.has(bone) || skinOn.has(`thigh${bone.slice(4)}`));
  const keep = a.pieces.filter((p, i) => p.color === b.pieces[i]!.color && !floats(p.bone));
  a.pieces.length = 0;
  a.pieces.push(...keep);
  return a.pieces.length ? a : null;
}

const mats = new Map<string, THREE.Material>();
function matFor(kind: 'matte' | 'metal' | 'glow'): THREE.Material {
  let m = mats.get(kind);
  if (!m) {
    m = kind === 'glow'
      ? new THREE.MeshBasicMaterial({ vertexColors: true })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'metal' ? 0.45 : 0.8, metalness: kind === 'metal' ? 0.25 : 0 });
    mats.set(kind, m);
  }
  return m;
}

/** BELT: on the doll it is a band round the waist (a box from any icon angle), so its picture is the belt itself, buckled in a loop:
 *  a walnut strap ring, the gold buckle and tongue in front, the pouch the worn belt carries on its right hip (clothing icon colours). */
function beltCharm(): THREE.Group {
  const [a, b] = (getClothing('belt')?.icon?.colors as PaletteName[] | undefined) ?? ['walnut', 'gold'];
  const A = paletteColor(a!), B = paletteColor(b!);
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

/** The lift per piece: hats keep some top (a crown's ring, a brim), bottoms stand square on (the waist top read as a box), the belt
 *  is seen from above (square on it is a thin line). */
function liftOf(id: string, slot: string | undefined): number {
  if (id === 'belt') return 0.3;
  if (slot === 'hat') return -0.3;
  if (slot === 'bottoms') return -0.52;
  return -FRONT_LIFT;
}

/** The garment model of a clothing id (null for hair or an unknown id), front toward the bake camera. */
export function garmentModel(id: string): THREE.Group | null {
  let mesh: THREE.Object3D;
  if (id === 'belt') mesh = beltCharm();
  else {
    const f = garmentPieces(id);
    if (!f) return null;
    const { geo, mats: kinds } = f.bake();
    const own = kinds.map((k) => matFor(k === BLOCKY_MATS.metal ? 'metal' : k === BLOCKY_MATS.glow ? 'glow' : 'matte'));
    mesh = new THREE.Mesh(geo, own.length === 1 ? own[0]! : own);
  }
  const g = new THREE.Group();
  // the bake turns an 'obj' model by -0.12; the doll's front is +z: turn it toward the camera (yaw ISO_YAW0) less SIDE_TURN
  mesh.rotation.y = ISO_YAW0 + 0.12 - SIDE_TURN;
  // then lift the front toward the 30 degree camera (about the camera's right axis), so a garment shows its FRONT, not mostly its
  // top (from above a doll top or a pair of trousers read as a box); a hat keeps more of its top (crowns, brims read from above)
  const tilt = new THREE.Group();
  tilt.add(mesh);
  const slot = getClothing(id)?.slot;
  tilt.setRotationFromAxisAngle(new THREE.Vector3(Math.cos(ISO_YAW0 + 0.12), 0, -Math.sin(ISO_YAW0 + 0.12)), liftOf(id, slot));
  g.add(tilt);
  g.name = `wear:${id}`;
  return g;
}
