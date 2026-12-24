// 3D: small held items in the right hand (hand bone space: the hand hangs down along -y, the figure faces +z).
// One template per id, cloned (geometry and materials shared). Sword and pickaxe are built along +y and turned by GRIP so they
// point forward-down out of the fist (a ready stance; pose3d.ts swing/chop turn them through the arc from there).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ownedPickaxe, ownedRod, ownedWeapon, type GearId, type PaletteName } from '@pixel-hotel/shared';
import { mat, matLook } from '../kit.ts';
import { pickParts, ROD_LOOKS, swordParts, type RodTier, type ToolPart } from '../fx/toolTiers3d.ts';
import type { HeldId } from './look3d.ts';

type Add = (geo: THREE.BufferGeometry, c: PaletteName | THREE.Material, x: number, y: number, z: number, rx?: number, rz?: number) => void;
const metal = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.45, metal: 0.45 });
const B = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
const C = (rt: number, rb: number, h: number, s = 10): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, s);

/** FISHING 14 Dec: the rod pole: length, turn about x from the hand's +y (radians; 0 = up the forearm) and the butt's y in the fist. */
const ROD_LEN = 1.4;
const ROD_TILT = 0.9;
const ROD_BUTT_Y = -0.1;

const BUILD: Record<HeldId, (a: Add) => void> = {
  mug: (a) => {
    a(C(0.075, 0.07, 0.16), 'oak', 0, 0.02, 0.09);
    a(C(0.078, 0.078, 0.02), 'dusk', 0, 0.06, 0.09);
    a(C(0.066, 0.066, 0.02), 'cream', 0, 0.1, 0.09);
    a(B(0.03, 0.08, 0.04), 'walnut', 0, 0.02, 0.01);
  },
  plate: (a) => {
    a(C(0.17, 0.14, 0.03, 14), 'cream', 0, 0, 0.12);
    a(C(0.09, 0.1, 0.05, 8), 'rust', 0, 0.03, 0.12);
  },
  lute: (a) => {
    a(C(0.15, 0.16, 0.07, 14), 'oak', 0, -0.02, 0.16, Math.PI / 2);
    a(C(0.05, 0.05, 0.075, 10), 'outline', 0, -0.02, 0.2, Math.PI / 2);
    a(B(0.05, 0.36, 0.04), 'walnut', 0, 0.22, 0.16);
    a(B(0.08, 0.06, 0.05), 'walnut', 0, 0.42, 0.16);
  },
  // Bouwlijst 67 (24 Dec): every tier its own shape, the same parts as the bag icon (fx/toolTiers3d.ts).
  pickaxe: (a) => tierTool(a, pickParts('starter', true), PICK_K, PICK_UP),
  pickaxe_copper: (a) => tierTool(a, pickParts('copper', true), PICK_K, PICK_UP),
  pickaxe_iron: (a) => tierTool(a, pickParts('iron', true), PICK_K, PICK_UP),
  pickaxe_steel: (a) => tierTool(a, pickParts('steel', true), PICK_K, PICK_UP),
  axe: (a) => {
    a(B(0.04, 0.48, 0.04), 'oak', 0, 0.1, 0.03);
    a(B(0.06, 0.16, 0.16), metal('steel'), 0, 0.28, 0.11);
  },
  // WG10: the shovel (shown while digging soil): a shaft with a D-grip and a flat spade blade.
  shovel: (a) => {
    a(B(0.04, 0.5, 0.04), 'oak', 0, 0.1, 0);
    a(B(0.12, 0.035, 0.04), 'walnut', 0, -0.15, 0);
    a(B(0.15, 0.2, 0.025), metal('silver'), 0, 0.42, 0);
    a(B(0.08, 0.05, 0.03), metal('slate'), 0, 0.31, 0);
  },
  // FISHING 14 Dec: the pole leaves the fist forward and up (ROD_TILT from the forearm line) and is long enough to reach out past
  // the doll's body toward the water (it was 0.9 at 0.5 rad: the tip stayed at the chest, hidden behind the body from behind).
  rod: (a) => rodParts(a, 'starter'),
  rod_copper: (a) => rodParts(a, 'copper'),
  rod_mithril: (a) => rodParts(a, 'mithril'),
  sword: (a) => {
    a(B(0.04, 0.13, 0.04), 'walnut', 0, 0, 0);
    a(B(0.06, 0.05, 0.06), metal('gold'), 0, -0.08, 0);
    a(B(0.22, 0.04, 0.06), metal('gold'), 0, 0.08, 0);
    // A broad blade with a light edge so the arc reads at phone size; the tip is a turned square.
    a(B(0.08, 0.5, 0.022), metal('silver'), 0, 0.35, 0);
    a(B(0.03, 0.46, 0.026), mat('white', 0.25), 0, 0.33, 0);
    a(B(0.057, 0.057, 0.022), metal('silver'), 0, 0.6, 0, 0, Math.PI / 4);
  },
  // C2 (22 Dec): the crypt's sword, big enough to see on a phone; Bouwlijst 67: the weapon you carry in its own shape.
  fight_sword: (a) => tierTool(a, swordParts('starter', true), SWORD_K, SWORD_UP),
  fight_sword_copper: (a) => tierTool(a, swordParts('copper', true), SWORD_K, SWORD_UP),
  fight_sword_iron: (a) => tierTool(a, swordParts('iron', true), SWORD_K, SWORD_UP),
  fight_sword_mithril: (a) => tierTool(a, swordParts('mithril', true), SWORD_K, SWORD_UP),
  lantern: (a) => {
    // An open iron frame (foot, four posts, a pointed roof, a ring in the fist) around the light, so it shines out on every side.
    a(B(0.14, 0.025, 0.14), metal('slate'), 0, -0.245, 0.02);
    for (const x of [-0.055, 0.055]) for (const z of [-0.055, 0.055]) a(B(0.018, 0.13, 0.018), metal('slate'), x, -0.17, 0.02 + z);
    a(C(0.028, 0.112, 0.06, 4).rotateY(Math.PI / 4), metal('slate'), 0, -0.08, 0.02);
    a(new THREE.TorusGeometry(0.03, 0.008, 4, 8), metal('slate'), 0, -0.026, 0.02);
    a(B(0.088, 0.13, 0.088), mat('butter', 1.4), 0, -0.17, 0.02);
  },
  broom: (a) => {
    a(B(0.035, 0.95, 0.035), 'oak', 0, 0.05, 0.04);
    a(C(0.05, 0.12, 0.22, 8), 'sand', 0, -0.5, 0.04);
  },
  // FV7: the watering can hangs from the fist by its top handle like the lantern: a chunky copper pot, a dark rim, the spout tilted
  // forward-up with a round rose (same parts as the bag icon, fx/iconCharms3d.ts toolWateringCan).
  can: (a) => {
    a(C(0.095, 0.105, 0.17, 12), metal('orange'), 0, -0.15, 0.03);
    a(C(0.1, 0.1, 0.025, 12), metal('rust'), 0, -0.065, 0.03);
    a(C(0.108, 0.108, 0.02, 12), metal('rust'), 0, -0.23, 0.03);
    a(B(0.035, 0.09, 0.035), 'walnut', 0, -0.02, 0.03);
    a(C(0.016, 0.026, 0.22, 6), metal('orange'), 0, -0.12, 0.17, 0.9);
    a(C(0.045, 0.02, 0.05, 8), metal('rust'), 0, -0.043, 0.267, 0.9); // the rose sits on the spout's end
  },
  // BUCKET 18 DEC: the realm's water bucket hangs from the fist by its bail like the can: an iron-hooped oak pail; FULL = a bright water
  // disc just under the rim (empty = the dark inside shows). HOOK for the artist: polish freely, keep the two ids.
  bucket: (a) => bucketParts(a, false),
  bucket_full: (a) => bucketParts(a, true),
  ladle: (a) => {
    a(B(0.03, 0.34, 0.03), 'oak', 0, 0.1, 0.03);
    a(new THREE.SphereGeometry(0.06, 8, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), metal('silver'), 0, 0.3, 0.06);
  },
  // D6 KNIGHT: a plain iron pot helm (no plume: everyday, not the ultra rare knight_helm) carried by its rim, below the fist like the
  // lantern; the same model lies on the table while the knight eats (tavern/guests3d.ts). HOOK for the artist: polish freely.
  helmet: (a) => {
    a(C(0.15, 0.16, 0.2, 12), metal('slate'), 0, -0.2, 0.04);
    a(new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), metal('slate'), 0, -0.1, 0.04);
    // The eye slit follows the helm's own round (the same 12 sides, a hair further out); the breath slit stands in its front.
    a(new THREE.CylinderGeometry(0.16, 0.162, 0.032, 4, 1, true, -Math.PI / 3, (Math.PI * 2) / 3), 'outline', 0, -0.2, 0.04);
    a(B(0.03, 0.12, 0.03), 'outline', 0, -0.235, 0.188);
  },
  // D6 KNITTING GRAN: two needles and a long red scarf on them, the ball of wool hanging under the hands. HOOK for the artist.
  knitting: (a) => {
    a(C(0.008, 0.008, 0.3, 4), 'silver', 0, 0.02, 0.12, Math.PI / 2 - 0.3);
    a(C(0.008, 0.008, 0.3, 4), 'silver', 0.06, 0.02, 0.12, Math.PI / 2 + 0.3);
    a(B(0.16, 0.2, 0.03), 'crimson', 0.03, -0.1, 0.12);
    a(B(0.16, 0.03, 0.032), 'cream', 0.03, -0.06, 0.12);
    a(new THREE.SphereGeometry(0.055, 8, 6), 'crimson', 0.03, -0.3, 0.1);
  },
};

function bucketParts(a: Add, full: boolean): void {
  a(C(0.12, 0.095, 0.19, 12), 'oak', 0, -0.2, 0.03);
  a(C(0.125, 0.125, 0.025, 12), metal('slate'), 0, -0.13, 0.03);
  a(C(0.1, 0.1, 0.022, 12), metal('slate'), 0, -0.27, 0.03);
  // The body's top is at -0.105: the inside disc sits just over it (empty = dark wood), the water a little higher and brighter.
  a(C(0.105, 0.105, 0.012, 12), full ? mat('cyan', 0.6) : 'walnut', 0, full ? -0.094 : -0.1, 0.03);
  a(new THREE.TorusGeometry(0.116, 0.009, 4, 10, Math.PI), metal('steel'), 0, -0.118, 0.03); // the bail: one bow from hoop to hoop
}

/** Icon units to hand units, and how far up so the fist closes on the grip. */
const SWORD_K = 0.42;
const SWORD_UP = 0.68 * SWORD_K;
const PICK_K = 0.3;
const PICK_UP = 0.13;

const toolMats = new Map<string, THREE.MeshStandardMaterial>();
/** A tool part's material: its colour, a little sheen, and its own light where the part glows. */
function toolMat(c: string, glow = 0, flat = false): THREE.MeshStandardMaterial {
  const key = `${c}:${glow}:${flat}`;
  let m = toolMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.15, flatShading: flat, ...(glow > 0 ? { emissive: c, emissiveIntensity: glow } : {}) });
    toolMats.set(key, m);
    if (glow === 0) plain.set(m, new THREE.Color(c));
  }
  return m;
}
/** Every tool part without its own light shares ONE painted material (the colour in the vertices): the townsfolk's tools cost one draw. */
const plain = new Map<THREE.Material, THREE.Color>();
const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });

function tierTool(a: Add, parts: readonly ToolPart[], k: number, up: number): void {
  for (const q of parts) {
    const p = q.p ?? [0, 0, 0];
    const r = q.r ?? [0, 0, 0];
    const s = q.s ?? [1, 1, 1];
    // Boxes for the rounded blocks and few segments for the balls (lowGeo): a tool stays under 700 triangles.
    a(lowGeo(q.geo).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p).multiplyScalar(k).setY(p[1] * k + up), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s).multiplyScalar(k))), toolMat(q.c, q.glow, q.flat), 0, 0, 0);
  }
}

function lowGeo(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const o = (g as THREE.BufferGeometry & { parameters?: { radius?: number; tube?: number; width?: number; height?: number; depth?: number } }).parameters ?? {};
  if (g.type === 'SphereGeometry') return new THREE.SphereGeometry(o.radius, 8, 6);
  if (g.type === 'TorusGeometry') return new THREE.TorusGeometry(o.radius, o.tube, 6, 12);
  if (o.width !== undefined) return new THREE.BoxGeometry(o.width, o.height, o.depth);
  return g;
}

/** The rod merged: pole, bands, reel and the lit tip along the turned pole (every holder but the angler with a line out). */
function rodParts(a: Add, tier: RodTier): void {
  const at = (d: number, side = 0): [number, number, number] => [side, ROD_BUTT_Y + d * Math.cos(ROD_TILT), d * Math.sin(ROD_TILT)];
  for (const q of rodPieces(tier)) a(q.geo, q.m, ...at(q.d, q.side), ROD_TILT);
  const k = ROD_LOOKS[tier];
  const w = 0.026 * k.thick;
  if (k.band) for (const b of ROD_BANDS) a(C(w * 1.4 * (1 - b * 0.5), w * 1.4 * (1 - b * 0.5), 0.05, 8), toolMat(k.band, k.tip ? 0.9 : 0.2), ...at(b * ROD_LEN), ROD_TILT);
  // The tip's light sits just under the marker, so the line leaves from it.
  if (k.tip) a(new THREE.IcosahedronGeometry(0.045, 0), toolMat(k.tip, 1.8), ...at(ROD_LEN - 0.03));
}

/** The pieces of a rod, each at `d` along the pole from the butt; geometry built along +y. */
function rodPieces(tier: RodTier, pole = true): { geo: THREE.BufferGeometry; m: THREE.Material; d: number; side: number }[] {
  const k = ROD_LOOKS[tier];
  const w = 0.026 * k.thick;
  const out: { geo: THREE.BufferGeometry; m: THREE.Material; d: number; side: number }[] = [];
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, d: number, side = 0): void => void out.push({ geo, m, d, side });
  if (pole) put(C(w * 0.45, w, ROD_LEN, 6), toolMat(k.pole), ROD_LEN / 2);
  put(C(w * 1.35, w * 1.35, 0.26, 8), toolMat(k.wrap), 0.1);
  // The reel sits at the side of the pole just above the fist: a wheel you see from the front and from behind.
  const r = k.reel;
  const wheel = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateZ(Math.PI / 2);
  if (r.open) put(new THREE.TorusGeometry(r.r - 0.03, 0.032, 6, 14).rotateY(Math.PI / 2), toolMat(r.rim, 0.9), 0.32, 0.07);
  else put(wheel(C(r.r, r.r, 0.06, 12)), toolMat(r.rim, tier === 'copper' ? 0.2 : 0), 0.32, 0.07);
  if (r.open) put(B(0.03, r.r * 1.7, 0.03), toolMat(r.rim, 0.9), 0.32, 0.07);
  put(wheel(C(r.r * 0.4, r.r * 0.4, 0.1, 8)), toolMat(r.hub), 0.32, 0.08);
  return out;
}
/** How far up the pole the bands sit (share of its length). */
const ROD_BANDS = [0.42, 0.62, 0.82] as const;
/** The held things that are a sword: the raised guard and the slashes (pose3d.ts). */
export const isSword = (id: HeldId | null): boolean => id === 'sword' || (id !== null && id.startsWith('fight_sword'));

/** Turn (rx, radians) of a held item about the hand's x axis: built along +y, the blade continues the forearm 0.8 rad forward (the
 *  slash in pose3d.ts SWING reads with it). FIXLIST S-4: between slashes pose3d.ts SWORD_HOLD turns the wrist so the blade stands up. */
export const SWORD_GRIP = Math.PI - 0.8;
const GRIP: Partial<Record<HeldId, number>> = { sword: SWORD_GRIP, fight_sword: SWORD_GRIP, fight_sword_copper: SWORD_GRIP, fight_sword_iron: SWORD_GRIP, fight_sword_mithril: SWORD_GRIP };

/** O20 TOOL GRIP (grip only, the models are unchanged): the handle leaves the fist TOOL_GRIP_ANGLE from the forearm line toward the
 * front (pi - angle about x), so the shoulder rest points the head up behind the shoulder and the strike lands it forward; the
 * pickaxe is turned a quarter about its handle so both prongs lie in the swing plane (they stuck out sideways = 'scheef'); the
 * axe blade (+z) leads the strike. The fist centre sits a little under the hand bone (the mitten's middle). */
export const TOOL_GRIP_ANGLE = 1.25;
const PICK_GRIP = { rx: Math.PI - TOOL_GRIP_ANGLE, ry: Math.PI / 2 };
const TOOL_GRIP: Partial<Record<HeldId, { rx: number; ry: number }>> = {
  pickaxe: PICK_GRIP,
  pickaxe_copper: PICK_GRIP,
  pickaxe_iron: PICK_GRIP,
  pickaxe_steel: PICK_GRIP,
  axe: { rx: Math.PI - TOOL_GRIP_ANGLE, ry: 0 },
  shovel: { rx: Math.PI - TOOL_GRIP_ANGLE, ry: 0 },
};
const FIST_Y = -0.03;
/** The tools that rest on the shoulder and strike (people/pose3d.ts TOOL_HOLD, 'chop'). */
export const STRIKE_TOOLS: readonly HeldId[] = ['pickaxe', 'axe', 'shovel'];

/** The name of the tip marker inside a held model (Object3D.getObjectByName). */
export const HELD_TIP = 'heldTip';
/** FISHING 14 Dec: the rod's tip in the model's own space: the butt in the fist + the whole pole along its turned axis (0, cos, sin). */
const ROD_TIP = [0, ROD_BUTT_Y + ROD_LEN * Math.cos(ROD_TILT), ROD_LEN * Math.sin(ROD_TILT)] as const;
const TIPS: Partial<Record<HeldId, readonly [number, number, number]>> = { rod: ROD_TIP, rod_copper: ROD_TIP, rod_mithril: ROD_TIP };

const templates = new Map<HeldId, THREE.Group>();

/** LAND 19 DEC C (draw calls, same look): for these the BODY (the material of the first part built) alone casts the shadow. Their
 *  other parts (hoops, rims, the bail, the water disc, the handle) sit inside or right on the body's outline, so their shadow read as
 *  nothing, yet each cost one more draw call in every shadow pass (the bucket in hand: 4 shadow calls -> 1, the can: 3 -> 1). */
export const BODY_SHADOW_ONLY: ReadonlySet<HeldId> = new Set<HeldId>(['bucket', 'bucket_full', 'can']);

/** FISHING FEEL 17 DEC: the BENDABLE rod (heldModel('rod', true): only the angler's own rod while a line is out; every other holder
 *  keeps the cheap merged rod, so the town's draw-call budgets hold): the pole is a chain of ROD_SEGS joints (named ROD_JOINT + i, nested, each segment along its own +y) so it can
 *  BEND toward the line (Character.bendHeld); the tip marker sits at the end of the last one. The reel stays on the butt. */
export const ROD_JOINT = 'rodJoint';
export const ROD_SEGS = 5;
function rodModel(tier: RodTier): THREE.Group {
  const g = new THREE.Group();
  const look = ROD_LOOKS[tier];
  const wood = toolMat(look.pole);
  const seg = ROD_LEN / ROD_SEGS;
  const r = (k: number): number => (0.042 + (0.02 - 0.042) * k) * (1 + (look.thick - 1) * 0.6); // F1: thick enough to read the bend on a phone
  let parent: THREE.Object3D = g;
  for (let i = 0; i < ROD_SEGS; i++) {
    const j = new THREE.Group();
    j.name = ROD_JOINT + i;
    if (i === 0) {
      j.position.set(0, ROD_BUTT_Y, 0);
      j.rotation.x = ROD_TILT;
    } else j.position.y = seg;
    j.userData.restX = j.rotation.x;
    const m = new THREE.Mesh(C(r((i + 1) / ROD_SEGS), r(i / ROD_SEGS), seg * 1.02, 6).translate(0, seg / 2, 0), wood);
    m.castShadow = true;
    j.add(m);
    if (i === 0) {
      for (const q of rodPieces(tier, false)) {
        const piece = new THREE.Mesh(q.geo, q.m);
        piece.position.set(q.side, q.d, 0);
        piece.castShadow = true;
        j.add(piece);
      }
    }
    for (const at of look.band ? ROD_BANDS : []) {
      const d = at * ROD_LEN - i * seg;
      if (d < 0 || d >= seg) continue;
      const band = new THREE.Mesh(C(r(at) * 1.5, r(at) * 1.5, 0.05, 8), toolMat(look.band!, look.tip ? 0.9 : 0.2));
      band.position.y = d;
      j.add(band);
    }
    parent.add(j);
    parent = j;
  }
  if (look.tip) parent.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0).translate(0, seg, 0), toolMat(look.tip, 1.8)));
  const tip = new THREE.Object3D();
  tip.name = HELD_TIP;
  tip.position.y = seg;
  parent.add(tip);
  return g;
}

const bendRods = new Map<RodTier, THREE.Group>();
/** The held things that are a rod, and their tier. */
const ROD_TIERS: Partial<Record<HeldId, RodTier>> = { rod: 'starter', rod_copper: 'copper', rod_mithril: 'mithril' };

/** WHAT YOU FORGED IS WHAT YOU CARRY (Bouwlijst 67): the shape of the pickaxe, sword and rod in the hand for this gear. The hand still
 *  holds 'pickaxe', 'sword' or 'rod' for every rule and pose; only its model changes (Character.setToolShapes). */
export function toolShapesOf(gear: readonly GearId[]): ToolShapes {
  const pick = ownedPickaxe(gear)?.id;
  const sword = ownedWeapon(gear)?.id;
  const rod = ownedRod(gear)?.id;
  return {
    pickaxe: pick === 'copper_pickaxe' ? 'pickaxe_copper' : pick === 'iron_pickaxe' ? 'pickaxe_iron' : pick === 'steel_pickaxe' ? 'pickaxe_steel' : 'pickaxe',
    sword: sword === 'copper_sword' ? 'fight_sword_copper' : sword === 'iron_sword' ? 'fight_sword_iron' : sword === 'mithril_sword' ? 'fight_sword_mithril' : 'fight_sword',
    rod: rod === 'copper_reel_rod' ? 'rod_copper' : rod === 'mithril_rod' ? 'rod_mithril' : 'rod',
  };
}
export type ToolShapes = Partial<Record<HeldId, HeldId>>;

/** A held item (shared geometry and materials; one mesh per material). `bendable` (the rod only): the jointed rod (rodModel). */
export function heldModel(id: HeldId, bendable = false): THREE.Group {
  const rod = bendable ? ROD_TIERS[id] : undefined;
  if (rod) {
    let b = bendRods.get(rod);
    if (!b) bendRods.set(rod, (b = rodModel(rod)));
    return b.clone();
  }
  let t = templates.get(id);
  if (!t) {
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    let body: THREE.Material | null = null;
    BUILD[id]((geo, c, x, y, z, rx = 0, rz = 0) => {
      const own = typeof c === 'string' ? mat(c) : c;
      const paint = plain.get(own);
      const m = paint ? PAINTED : own;
      body ??= m;
      const g = (geo.index ? geo.toNonIndexed() : geo).clone();
      g.deleteAttribute('uv');
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, 1, 1)));
      if (paint) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.attributes.position!.count }, () => [paint.r, paint.g, paint.b]).flat()), 3));
      byMat.set(m, [...(byMat.get(m) ?? []), g]);
    });
    t = new THREE.Group();
    for (const [m, list] of byMat) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false)!, m);
      mesh.castShadow = !BODY_SHADOW_ONLY.has(id) || m === body;
      t.add(mesh);
    }
    // FISHING 14 Dec: a marker at the tip (the rod's line leaves from it: game/lakePlay3d.ts via Character.heldTip).
    const tip = TIPS[id];
    if (tip) {
      const m = new THREE.Object3D();
      m.name = HELD_TIP;
      m.position.set(tip[0], tip[1], tip[2]);
      t.add(m);
    }
    const tg = TOOL_GRIP[id];
    if (tg) {
      t.rotation.set(tg.rx, tg.ry, 0);
      t.position.y = FIST_Y;
    } else t.rotation.x = GRIP[id] ?? 0;
    templates.set(id, t);
  }
  return t.clone();
}
