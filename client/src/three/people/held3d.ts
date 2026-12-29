// 3D: small held items in the right hand (hand bone space: the hand hangs down along -y, the figure faces +z).
// One template per id, cloned (geometry and materials shared). HOW IT IS HELD is one line per thing in GRIP: the point of the model the fist closes
// round, laid on the one hand anchor (blocky/attach.ts PALM), and how it is turned in the fist. grip.test.ts holds every id to it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getHandWeapon, HAND_WEAPONS, ownedAxe, ownedPickaxe, ownedRod, ownedShovel, ownedWeapon, type GearId, type PaletteName, type WeaponId, type WeaponKind } from '@pixel-hotel/shared';
import { mat, matLook } from '../kit.ts';
import { C as HUE, ic } from '../fx/charmGeo.ts';
import { bar, col, ngon, partGeo, soft } from '../fx/toolGeo.ts';
import { axeLean, axeParts, broomParts, bucketParts, canParts, eyeParts, hammerParts, ladleLean, ladleParts, lanternLean, lanternParts, netParts, pickLean, pickParts, reelParts, rodGripParts, rodLean, rodTrim, ROD_LOOKS, ROD_RINGS, shovelParts, swordParts, TOOL_METAL, type PickTier, type RodTier, type SwordTier, type ToolPart } from '../fx/toolTiers3d.ts';
import { SPEAR_FIST, WEAPON_AURA, WEAPON_FIST, weaponParts, type WeaponAuraSpec } from '../fx/weaponParts.ts';
import type { HeldId } from './look3d.ts';
import { HOLDS, type HoldId } from './pose3d.ts';
import { PALM } from './blocky/attach.ts';
import { pageSearch } from '../../api/pageQuery.ts';

type Add = (geo: THREE.BufferGeometry, c: PaletteName | THREE.Material, x: number, y: number, z: number, rx?: number, rz?: number) => void;
const metal = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.45, metal: 0.45 });
const B = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
const C = (rt: number, rb: number, h: number, s = 10): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, s);

/** FISHING 14 Dec: the rod pole: length, turn about x from the hand's +y (radians; 0 = up the forearm) and how far up from the butt the fist closes
 *  (the middle of the leather: the pole ran past the fist, 0.08 off its middle, until 27 Dec). */
const ROD_LEN = 1.4;
const ROD_TILT = 0.9;
const ROD_GRIP = 0.14;
/** The butt, seen from the fist. */
const ROD_BUTT = [0, -ROD_GRIP * Math.cos(ROD_TILT), -ROD_GRIP * Math.sin(ROD_TILT)] as const;

/** One entry for every weapon of shared/data/weapons.json. */
function perWeapon<T>(make: (id: WeaponId) => T): Record<`fight_${WeaponId}`, T> {
  return Object.fromEntries(HAND_WEAPONS.map((w) => [`fight_${w.id}`, make(w.id)])) as Record<`fight_${WeaponId}`, T>;
}

const BUILD: Record<HeldId, (a: Add) => void> = {
  mug: (a) => placed(a, MUG, 0.95),
  plate: (a) => placed(a, PLATE, 1),
  lute: (a) => {
    a(C(0.15, 0.16, 0.07, 14), 'oak', 0, -0.02, 0.16, Math.PI / 2);
    a(C(0.05, 0.05, 0.075, 10), 'outline', 0, -0.02, 0.2, Math.PI / 2);
    a(B(0.05, 0.36, 0.04), 'walnut', 0, 0.22, 0.16);
    a(B(0.08, 0.06, 0.05), 'walnut', 0, 0.42, 0.16);
  },
  // TOOLS 24 DEC: every tool is the same parts as its bag icon (fx/toolTiers3d.ts), each tier its own shape (Bouwlijst 67).
  pickaxe: (a) => pick(a, 'starter'),
  pickaxe_copper: (a) => pick(a, 'copper'),
  pickaxe_iron: (a) => pick(a, 'iron'),
  pickaxe_steel: (a) => pick(a, 'steel'),
  axe: (a) => hafted(a, axeParts('starter')),
  axe_copper: (a) => hafted(a, axeParts('copper')),
  axe_iron: (a) => hafted(a, axeParts('iron')),
  axe_steel: (a) => hafted(a, axeParts('steel')),
  shovel: (a) => hafted(a, shovelParts('iron')),
  shovel_copper: (a) => hafted(a, shovelParts('copper')),
  shovel_steel: (a) => hafted(a, shovelParts('steel')),
  // FISHING 14 Dec: the pole leaves the fist forward and up (ROD_TILT from the forearm line) and is long enough to reach out past
  // the doll's body toward the water (it was 0.9 at 0.5 rad: the tip stayed at the chest, hidden behind the body from behind).
  rod: (a) => rodParts(a, 'starter'),
  rod_copper: (a) => rodParts(a, 'copper'),
  rod_mithril: (a) => rodParts(a, 'mithril'),
  rod_merrow: (a) => rodParts(a, 'merrow'),
  rod_star: (a) => rodParts(a, 'star'),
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
  fight_sword: (a) => blade(a, 'starter'),
  fight_sword_copper: (a) => blade(a, 'copper'),
  fight_sword_iron: (a) => blade(a, 'iron'),
  fight_sword_mithril: (a) => blade(a, 'mithril'),
  ...perWeapon((id) => (a) => placed(a, weaponParts(id), SWORD_K)),
  // These hang from the fist by the bar of their bail (y = 0); their long side runs with the walk (TOOL_GRIP turns x to the front).
  lantern: (a) => placed(a, lanternParts(), LANTERN_K),
  can: (a) => placed(a, canParts().map((q) => ({ ...q, ...(q.c === HUE.steel ? { world: '#7c8f9c' } : {}) })), 0.265),
  bucket: (a) => placed(a, bucketParts(false), BUCKET_K),
  bucket_full: (a) => placed(a, bucketParts(true), BUCKET_K),
  broom: (a) => placed(a, broomParts(undefined, undefined, 1.5), BROOM_K),
  ladle: (a) => placed(a, ladleParts(undefined, undefined, 1.35), LADLE_K),
  // 27 DEC the smith's hammer, the same parts as its picture; only in the hand at the forge (station/forge3d.ts).
  hammer: (a) => placed(a, hammerParts({ ...TOOL_METAL.iron, m: TOOL_METAL.iron.d }), HAMMER_K),
  // 29 DEC the insect net (fx/toolTiers3d.ts netParts, as its picture).
  net: (a) => hafted(a, netParts()),
  // The townsfolk's light copies (TOWN_TOOLS).
  pickaxe_lite: (a) => placed(a, pickLean(), HAFT_K),
  axe_lite: (a) => placed(a, axeLean(), HAFT_K),
  rod_lite: (a) => { for (const q of rodLean(ROD_LOOKS.starter, ROD_LEN, poleW('starter', 0))) a(partGeo(q), toolMat(q.c), ...ROD_BUTT, ROD_TILT); },
  ladle_lite: (a) => placed(a, ladleLean(HUE.steel, 1.35), LADLE_K),
  lantern_lite: (a) => placed(a, lanternLean(HUE.clay), LANTERN_K),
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

/** Icon units to hand units. */
const SWORD_K = 0.42;
const LANTERN_K = 0.27;
const BUCKET_K = 0.25;
const BROOM_K = 0.47;
const LADLE_K = 0.36;
/** A one-hand hammer: under half the doll long, its head big enough to read on a phone. */
const HAMMER_K = 0.31;
const blade = (a: Add, tier: SwordTier): void => placed(a, swordParts(tier), SWORD_K);
/** The hafted tools (pickaxe, axe, shovel): big enough to read on a phone. */
const HAFT_K = 0.44;
const hafted = (a: Add, parts: readonly ToolPart[]): void => placed(a, parts, HAFT_K);
const pick = (a: Add, tier: PickTier): void => hafted(a, pickParts(tier));

const lump = (r: number, c: string, x: number, y: number, z: number, s: readonly [number, number, number] = [1, 1, 1], world?: string): ToolPart => ({ geo: soft(ic(r), 1), c, p: [x, y, z], s, ...(world ? { world } : {}) });
// HAND 25 DEC, sheet 'kleingoed', in cells (the doll is 1.32 high): the fist is at the origin, the thing stands in front of it (+z).
/** Real white foam, dark iron, brown oak: the three stay apart in the warm light of the tavern. */
const FOAM = '#fbf6ea';
const HOOP = '#5b606c';
const STAVE = '#b27440';
/** The beer mug: 0.38 of the doll high with its foam, 0.3 wide; oak staves, two iron hoops, a thick ear in the fist, foam running over the rim. */
const MUG_Z = 0.27;
const mugHoop = (y: number, r: number): ToolPart => ({ geo: col([[y - 0.032, r - 0.02, r - 0.02, 0.6], [y - 0.026, r + 0.012, r + 0.012, 0.9], [y + 0.026, r + 0.009, r + 0.009, 1.1], [y + 0.032, r - 0.02, r - 0.02, 1.4]], ngon(10), { hollow: true }), c: HUE.slate, world: HOOP, p: [0, 0, MUG_Z] });
const MUG: readonly ToolPart[] = [
  { geo: col([[-0.235, 0.198, 0.198, 0.7], [0.15, 0.178, 0.178, 1.08]], ngon(10), { sides: [1.12, 0.84, 1.02, 0.9, 1.08] }), c: HUE.oak, world: STAVE, p: [0, 0, MUG_Z] },
  mugHoop(-0.165, 0.195), mugHoop(0.085, 0.182),
  { geo: bar([[-0.16, 0.1, 0.05, 0.055, 1.1], [-0.245, 0.1, 0.05, 0.055, 1.15], [-0.31, 0.045, 0.05, 0.055, 1.05], [-0.31, -0.075, 0.05, 0.055, 0.95], [-0.245, -0.135, 0.05, 0.055, 0.85], [-0.17, -0.135, 0.05, 0.055, 0.8]], ngon(6), [0, 5], true, { crease: 1.2 }).rotateY(-Math.PI / 2), c: HUE.walnut, p: [0, 0, MUG_Z] },
  { geo: col([[0.135, 0.165, 0.165, 0.86], [0.165, 0.212, 0.212, 0.96], [0.205, 0.205, 0.205, 1], [0.24, 0.13, 0.13, 1.04]], ngon(10), { crease: 1.2, hollow: 'first' }), c: HUE.cream, world: FOAM, p: [0, 0, MUG_Z] },
  lump(0.09, HUE.cream, 0.07, 0.225, MUG_Z - 0.05, [1, 0.75, 1], FOAM), lump(0.1, HUE.cream, -0.06, 0.225, MUG_Z + 0.03, [1, 0.7, 1], FOAM),
  // it runs over the rim on the two sides you see
  { geo: soft(ic(0.055), 1), c: HUE.cream, world: FOAM, p: [0.09, 0.125, MUG_Z + 0.17], s: [0.85, 1.35, 0.6] },
  { geo: soft(ic(0.05), 1), c: HUE.cream, world: FOAM, p: [0.18, 0.135, MUG_Z + 0.03], s: [0.6, 1.2, 0.85] },
];
/** The dinner plate, 0.42 of the doll wide: a deep wooden dish on the fist with a roast leg, greens, potatoes and carrots. */
const PLATE_Z = 0.2;
const PLATE_Y = 0.045;
const onPlate = (q: ToolPart): ToolPart => ({ ...q, p: [q.p?.[0] ?? 0, (q.p?.[1] ?? 0) + PLATE_Y, (q.p?.[2] ?? 0) + PLATE_Z] });
const PLATE: readonly ToolPart[] = [
  { geo: col([[-0.02, 0.15, 0.15, 0.7], [0.045, 0.272, 0.272, 1], [0.065, 0.278, 0.278, 1.2], [0.065, 0.24, 0.24, 1.25], [0.03, 0.19, 0.19, 0.8]], ngon(14)), c: HUE.oak, world: STAVE },
  { geo: bar([[-0.15, 0.105, 0.03, 0.04, 0.9], [-0.115, 0.11, 0.085, 0.1], [-0.02, 0.115, 0.098, 0.11, 1.08], [0.06, 0.13, 0.055, 0.06, 1], [0.09, 0.14, 0.035, 0.038, 0.85]], ngon(8), [0, 4], false, { crease: 1.1 }), c: HUE.rust, p: [0, 0, -0.045] },
  { geo: bar([[0.07, 0.135, 0.024, 0.024, 0.9], [0.17, 0.165, 0.024, 0.024, 1]], ngon(5), [0, 1], true), c: HUE.cream, world: FOAM, p: [0, 0, -0.045] },
  lump(0.036, HUE.cream, 0.18, 0.188, -0.06, [1, 1, 1], FOAM), lump(0.036, HUE.cream, 0.196, 0.158, -0.03, [1, 1, 1], FOAM),
  lump(0.075, HUE.green, -0.17, 0.08, 0.05, [1, 0.6, 1.1]), lump(0.065, HUE.lime, -0.12, 0.085, 0.13, [1.1, 0.6, 1]),
  lump(0.056, HUE.butter, 0.145, 0.085, 0.06), lump(0.054, HUE.butter, 0.1, 0.08, 0.135),
  { geo: col([[0.05, 0.046, 0.046, 0.8], [0.09, 0.046, 0.046, 1.1]], ngon(7), { hollow: 'first' }), c: HUE.orange, p: [-0.03, 0, 0.17] },
  { geo: col([[0.05, 0.044, 0.044, 0.8], [0.105, 0.044, 0.044, 1.1]], ngon(7), { hollow: 'first' }), c: HUE.orange, p: [0.035, 0, 0.105] },
].map(onPlate as (q: object) => ToolPart);

/** The icons keep to the 32 palette colours; in the world the tools use the in-between shades of the design sheet (CLAUDE.md 12). */
const WORLD: Readonly<Record<string, string>> = {
  [HUE.oak]: '#bb7c49', [HUE.walnut]: '#77533a', [HUE.wine]: '#9c4f3e', [HUE.slate]: '#84818d', [HUE.steel]: '#a0a6b0', [HUE.silver]: '#c6cedb',
  [HUE.clay]: '#d38052', [HUE.amber]: '#d6a94e', [HUE.forest]: '#527c7e', [HUE.sand]: '#e0b468', [HUE.rust]: '#a9573a', [HUE.navy]: '#3b678f', [HUE.peach]: '#eba67a',
};
const toolMats = new Map<string, THREE.MeshStandardMaterial>();
/** Every tool part without its own light shares ONE painted material (colour and baked shade in the vertices): one draw a tool. */
const PAINTED = painted(0.1);
/** The same for blades: they light up a little more by themselves (glow up to LAMP). */
const PAINTED_BRIGHT = painted(0.32);
const LAMP = 0.5;
/** The drawn lines (fx/toolGeo.ts Trace), in px of the design sheet. A line never gets thinner than a screen pixel; it fades instead. */
const TRACE_GLSL = `
  if (vTrace.z > 0.5) { // iron: a light line just inside the rim
    vec2 q = abs(vTrace.xy) - vTrace.zw + 7.0; // rounded corners
    float d = 7.0 - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
    float w = fwidth(d) + 1e-4;
    float k = 1.0 - smoothstep(0.8, 2.6 + w, abs(d - 1.2));
    float lit = vTrace.w > 500.0 || vTrace.z > 500.0 ? 0.9 : 0.62 + 0.38 * vTrace.y / vTrace.w; // the upper rim catches more light
    diffuseColor.rgb += (diffuseColor.rgb * 0.95 + 0.2) * k * lit * min(1.0, 3.0 / w);
  } else if (vTrace.z < -1.5) { // leather: two slanting laps, a dark crease with a light lip under it
    float w = fwidth(vTrace.y) + 1e-4;
    float far = min(1.0, 3.0 / w);
    for (int i = 0; i < 2; i++) {
      float y = vTrace.y - (i == 0 ? 556.0 + 17.0 * sin(vTrace.x) : 588.0 + 15.0 * sin(vTrace.x + 0.5));
      diffuseColor.rgb *= 1.0 - far * 0.5 * smoothstep(-1.5 - w, 0.0, y) * (1.0 - smoothstep(0.5, 2.5 + w, y));
      diffuseColor.rgb *= 1.0 + far * 0.3 * smoothstep(-6.0 - w, -3.0, y) * (1.0 - smoothstep(-2.5, -0.5 + w, y));
    }
  } else if (vTrace.z < -0.5) { // wood: soft streaks up the haft and a few cracks
    diffuseColor.rgb *= 0.62 + 0.38 * smoothstep(296.0, 326.0, vTrace.y); // the shade of the head
    float x = vTrace.x + 2.5 * sin(vTrace.y * 0.021 + vTrace.x * 0.05);
    float w = fwidth(vTrace.x) + 1e-4;
    float far = min(1.0, 1.6 / w);
    float g = sin(x * 0.55) * 0.5 + sin(x * 1.27 + 1.3) * 0.32 + sin(x * 2.1 + 4.0) * 0.18;
    diffuseColor.rgb *= 1.0 + 0.1 * g * far;
    float c = abs(mod(vTrace.x + 6.0 * sin(vTrace.y * 0.035) + 2.0 * sin(vTrace.y * 0.11), 31.0) - 15.5);
    float run = smoothstep(0.1, 0.7, sin(vTrace.y * 0.047 + floor(vTrace.x / 31.0) * 2.4));
    diffuseColor.rgb *= 1.0 - 0.5 * far * run * (1.0 - smoothstep(0.35 * run, 0.7 + w, c));
  }`;
/** `lift` = the share of its own colour a tool shows without any light (iron was a black shape in the crypt and by the tavern's door). */
function painted(lift: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.12 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 trace;\nvarying vec4 vTrace;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTrace = trace;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vTrace;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${TRACE_GLSL}`)
     .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * ${lift.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `tool-lift-trace-${lift}`;
  return m;
}
/** The parts that are painted: their colour and which of the two paints. */
const plain = new Map<THREE.Material, { color: THREE.Color; m: THREE.MeshStandardMaterial }>();
/** A tool part's material: its colour, and its own light where the part glows. */
function toolMat(c: string, glow = 0): THREE.MeshStandardMaterial {
  const key = `${c}:${glow}`;
  let m = toolMats.get(key);
  if (!m) {
    const lamp = glow > LAMP;
    const color = lamp ? c : (WORLD[c] ?? c);
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.15, ...(lamp ? { emissive: c, emissiveIntensity: glow } : {}) });
    toolMats.set(key, m);
    if (!lamp) plain.set(m, { color: new THREE.Color(color), m: glow > 0 ? PAINTED_BRIGHT : PAINTED });
  }
  return m;
}

function placed(a: Add, parts: readonly ToolPart[], k: number): void {
  for (const q of parts) a(partGeo(q, k), toolMat(q.world ?? q.c, q.glow), 0, 0, 0);
}

/** The drawn bend: straight out of the grip, back, and nodding over toward the water; the tip stays where the line leaves. */
const rodBow = (share: number): number => 0.55 * (share ** 3 - share ** 2);
/** The bowed wooden pole with its grain, a ring of points at each share; `wide` = thicker than the merged rod's. */
function polePart(tier: RodTier, shares: readonly number[], wide = 1): ToolPart {
  const k = ROD_LOOKS[tier];
  const pole = shares.map((s) => [-rodBow(s), s * ROD_LEN, poleW(tier, s) * wide, poleW(tier, s) * wide, 0.9 + s * 0.2] as const);
  const px = (s: number): number => 500 - s * 420; // the wood grain counts in px of the sheet
  return {
    geo: bar(pole, ngon(6), undefined, false, {
      hollow: k.tip ? true : 'first', crease: 1.2, // the jewel closes the top
      trace: (i, n) => { const [y0, y1] = [px(pole[n]![1] / ROD_LEN), px(pole[n + 1]![1] / ROD_LEN)]; return [[i * 22, y0, -1, 0], [i * 22 + 22, y0, -1, 0], [i * 22 + 22, y1, -1, 0], [i * 22, y1, -1, 0]]; },
    }).rotateY(Math.PI / 2),
    c: k.pole,
  };
}
/** The rod merged: everything along the pole (y = 0 at the butt), leaning forward out of the fist (every holder but the angler with a
 *  line out). The pole nods forward at the tip (rodBow). */
function rodParts(a: Add, tier: RodTier): void {
  const k = ROD_LOOKS[tier];
  const all: ToolPart[] = [
    polePart(tier, k.trim ? [0, 0.55, 1] : k.tip ? [0, 0.4, 0.62, 0.82, 1] : [0, 0.3, 0.5, 0.68, 0.84, 1]),
    ...rodButt(tier),
    // The bare cuffs and the line down to its hook: the open eyes made a tangle of it from a few steps away.
    ...(k.trim ? ROD_RINGS.slice(k.trim === 'star' ? 2 : 1) : ROD_RINGS).flatMap((s) => rodEye(tier, s).slice(0, 1).map((q) => ({ ...q, p: [0, s * ROD_LEN, rodBow(s)] as const, r: [Math.atan((rodBow(s + 0.01) - rodBow(s)) / 0.01 / ROD_LEN), 0, 0] as const }))),
    ...(k.tip && k.trim !== 'star' ? [{ geo: ic(0.04), c: k.tip, p: [0, ROD_LEN - 0.03, rodBow(1)] as const }] : []),
    ...trimOf(tier, 1),
  ];
  for (const q of all) a(partGeo(q), toolMat(q.c, q.glow), ...ROD_BUTT, ROD_TILT);
  // It hangs straight down when the rod stands at rest (HELD_REST).
  const down = new THREE.Matrix4().makeRotationFromQuaternion(HELD_REST.rod!.turn.clone().invert()).setPosition(TIPS.rod![0], TIPS.rod![1], TIPS.rod![2]);
  // a longer line on a stouter rod
  for (const q of LINE) a(partGeo({ ...q, geo: q.geo.clone() }, k.thick / 1.75).applyMatrix4(down), toolMat(q.world ?? q.c), 0, 0, 0);
}
/** The slack line from the tip and a hook you can see (sheet 'kleingoed'). */
const LINE: readonly ToolPart[] = [
  { geo: col([[-0.5, 0.009], [0, 0.009]], ngon(3), { hollow: true }), c: HUE.cream, world: FOAM },
  { geo: bar([[0, -0.49, 0.014, 0.014, 1.1], [0, -0.58, 0.014, 0.014], [0.035, -0.62, 0.014, 0.014], [0.075, -0.59, 0.014, 0.014], [0.075, -0.55, 0.005, 0.005, 1.2]], ngon(3)), c: HUE.slate, world: HOOP },
];
/** The pole's half width at a share of its length. */
const poleW = (tier: RodTier, share: number): number => (0.026 - 0.014 * share) * ROD_LOOKS[tier].thick;
/** The scales or the star on the pole. */
const trimOf = (tier: RodTier, wide: number): ToolPart[] => rodTrim(tier, (s) => [0, s * ROD_LEN, rodBow(s)], 1, poleW(tier, 0.35) * wide);
/** Grip, butt and reel (at the pole's right side, just above the fist: you see the wheel from the front and from behind). */
function rodButt(tier: RodTier): ToolPart[] {
  const k = ROD_LOOKS[tier];
  const w = poleW(tier, 0);
  const at = (q: ToolPart, x: number, y: number): ToolPart => ({ ...q, p: [(q.p?.[0] ?? 0) + x, (q.p?.[1] ?? 0) + y, q.p?.[2] ?? 0] });
  return [...rodGripParts(k, w), ...reelParts(k).map((q) => at(q, w, 0.25 + k.reel.r))];
}
/** A line ring at a share of the pole, its eye on the underside. */
const rodEye = (tier: RodTier, share: number): ToolPart[] => eyeParts(ROD_LOOKS[tier], poleW(tier, share) + 0.004).map((q) => ({ ...q, geo: q.geo.rotateY(-Math.PI / 2) }));
/** The held things you fight with: the raised guard and the slashes (pose3d.ts). */
export const isSword = (id: HeldId | null): boolean => id === 'sword' || (id !== null && id.startsWith('fight_'));
/** The light round it, in the held model's own space (null = none). */
export function weaponAuraOf(id: HeldId | null): WeaponAuraSpec | null {
  const w = id?.startsWith('fight_') ? getHandWeapon(id.slice(6)) : undefined;
  const a = w && WEAPON_AURA[w.id];
  if (!a) return null;
  const at = (p: readonly [number, number]): readonly [number, number] => [p[0] * SWORD_K, (p[1] - (w.kind === 'spear' ? SPEAR_FIST : WEAPON_FIST)) * SWORD_K];
  return { ...a, inner: at(a.inner), outer: at(a.outer), spread: a.spread * SWORD_K, glow: a.glow * SWORD_K };
}
/** Which swing it has (pose3d.ts ACTIONS, crypt/slashFx3d.ts). */
export const weaponKindOf = (id: HeldId | null): WeaponKind => (id?.startsWith('fight_') ? getHandWeapon(id.slice(6))?.kind : undefined) ?? 'sword';

/** A blade leaves the fist 0.8 rad from the forearm line toward the front (the slashes in pose3d.ts read with it). */
export const SWORD_GRIP = Math.PI - 0.8;
/** O20: a handle leaves the fist this far from the forearm line, close to square on it, like a fist round a stick. */
export const TOOL_GRIP_ANGLE = 1.25;
const HAFT = Math.PI - TOOL_GRIP_ANGLE;
export interface Grip {
  /** The middle of the handle where the fist closes, in the model as it is built. It comes to lie on PALM. */
  readonly at: readonly [number, number, number];
  /** Turn in the fist of a working arm (rx after ry): a tool built along +y leaves the thumb side of the fist, its working side ahead in the strike. */
  readonly rx: number;
  readonly ry: number;
  /** It does not go through the fist: it lies on the open hand. */
  readonly onTop?: boolean;
}
const grip = (at: Grip['at'], rx = 0, ry = 0): Grip => ({ at, rx, ry });
/** Both edges of the blade lie in the plane of an overhead blow; for a flat slash the wrist rolls (pose3d.ts FLAT). */
const SWORD_AT = grip([0, -0.68 * SWORD_K, 0], SWORD_GRIP, Math.PI / 2);
/** The working edge (+x) ahead, down in a blow from above. */
const WEAPON_AT = grip([0, WEAPON_FIST * SWORD_K, 0], SWORD_GRIP, -Math.PI / 2);
const SPEAR_AT = grip([0, SPEAR_FIST * SWORD_K, 0], SWORD_GRIP, -Math.PI / 2);
/** The middle of the leather. */
const HAFT_AT = [0, -0.42 * HAFT_K, 0] as const;
/** Both points in the swing. */
const PICK = grip(HAFT_AT, HAFT, Math.PI / 2);
/** The edge ahead. */
const AXE = grip(HAFT_AT, HAFT, -Math.PI / 2);
/** The hollow of the blade ahead: it digs (it came down on its side, like an axe). */
const SHOVEL = grip(HAFT_AT, HAFT, 0);
const ROD = grip([0, 0, 0]);
/** Hanging by a bar that runs with the walk. */
const HANG = grip([0, 0, 0], 0, -Math.PI / 2);
const LADLE = grip([0, 0.17 * LADLE_K, 0], 0.4, -Math.PI / 2);
/** GRIP 27 DEC: how every thing sits in the fist. A new thing = one line here; `Record` makes a missing one a type error. */
export const GRIP: Readonly<Record<HeldId, Grip>> = {
  pickaxe: PICK, pickaxe_copper: PICK, pickaxe_iron: PICK, pickaxe_steel: PICK, pickaxe_lite: PICK,
  axe: AXE, axe_copper: AXE, axe_iron: AXE, axe_steel: AXE, axe_lite: AXE,
  shovel: SHOVEL, shovel_copper: SHOVEL, shovel_steel: SHOVEL,
  // The mouth of the bag ahead.
  net: SHOVEL,
  sword: grip([0, 0, 0], SWORD_GRIP, Math.PI / 2),
  fight_sword: SWORD_AT, fight_sword_copper: SWORD_AT, fight_sword_iron: SWORD_AT, fight_sword_mithril: SWORD_AT,
  ...perWeapon((id) => (getHandWeapon(id)?.kind === 'spear' ? SPEAR_AT : WEAPON_AT)),
  rod: ROD, rod_copper: ROD, rod_mithril: ROD, rod_merrow: ROD, rod_star: ROD, rod_lite: ROD,
  lantern: HANG, lantern_lite: HANG, bucket: HANG, bucket_full: HANG,
  // By the leather on top (it was held by the little ear at the back, the real handle empty).
  can: HANG,
  // By its ear.
  mug: grip([0, 0, 0.022]),
  // On the open hand, the hand under the near half (the fist stuck through the bottom).
  plate: { ...grip([0, -0.045, 0.07]), onTop: true },
  helmet: { ...grip([0, -0.37, -0.05]), onTop: true },
  // Well up the stick (it was held by the straw).
  broom: grip([0, 0.3 * BROOM_K, 0], 0.72, 0),
  ladle: LADLE, ladle_lite: LADLE,
  // By the leather, a face of the head ahead in the blow.
  hammer: grip([0, -0.42 * HAMMER_K, 0], HAFT, Math.PI / 2),
  // By the neck (the fist was behind it).
  lute: grip([0, 0.14, 0.16]),
  knitting: grip([0, 0.02, 0]),
};

const turned = (rx: number, ry: number, rz: number, order: THREE.EulerOrder = 'ZXY'): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, order));
/** HAND 25 DEC: how a carried thing stands beside the doll at rest (+z = its front, +x = the arm's side, y up), whatever the arm does
 *  (Character.levelHeld). `stay` = also during a gesture: food and drink never tip over. The fist itself: people/pose3d.ts HOLDS. */
export const HELD_REST: Partial<Record<HeldId, { readonly turn: THREE.Quaternion; readonly stay?: boolean }>> = {
  mug: { turn: turned(0, -0.42, 0), stay: true },
  plate: { turn: turned(0, -0.1, 0), stay: true },
  can: { turn: turned(0, -1.95, 0) },
  bucket: { turn: turned(0, -0.75, 0) },
  bucket_full: { turn: turned(0, -0.75, 0) },
  lantern: { turn: turned(0, -0.75, 0) },
  helmet: { turn: turned(0, -0.3, 0), stay: true },
  lute: { turn: turned(0, -0.3, -0.12) },
  knitting: { turn: turned(0, -0.45, 0), stay: true },
  broom: { turn: turned(0, 0.5, -0.12) },
  ladle: { turn: turned(-0.45, -1.1, 0.1), stay: true },
  // The head hangs ahead of the leg.
  hammer: { turn: turned(2.0, 0, 0).multiply(turned(0, Math.PI / 2, 0)) },
  rod: { turn: turned(-0.2, 0.75, -0.32).multiply(turned(-ROD_TILT, 0, 0)) },
};
/** REST 27 DEC (owner: "your arm beside you and the axe pointing forward"): a tool at rest is held low, the arm hanging, the handle about level
 *  and the head out in front. It comes up only to work (Character.lowHeld). `turn` = how it lies beside the doll (as HELD_REST); `at` = its REST
 *  GRIP: where the fist closes then, up the handle from GRIP.at (the hand slides, as on a real handle); `stay` = seconds it stays up after the last
 *  blow, so a row of blows never dips. */
export interface LowRest { readonly turn: THREE.Quaternion; readonly at: THREE.Vector3; readonly stay: number }
/** A tool built along +y with its head pointing along (x, y, z); `down` = which of its own sides (+1 / -1 its x, 0 = flat, its z) faces the ground. */
const ahead = (x: number, y: number, z: number, down: -1 | 0 | 1): THREE.Quaternion => {
  const f = new THREE.Vector3(x, y, z).normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize();
  const m = down === 0
    ? new THREE.Matrix4().makeBasis(up.clone().cross(f), f, up.clone().negate())
    : new THREE.Matrix4().makeBasis(up.clone().multiplyScalar(-down), f, up.clone().multiplyScalar(-down).cross(f));
  return new THREE.Quaternion().setFromRotationMatrix(m);
};
const REST_AT = new THREE.Vector3(0, 0.07, 0);
const LOW: Partial<Record<HeldId, LowRest>> = {
  // The point of the pick hangs down as far as the arm is long: its head a little higher.
  pickaxe: { turn: ahead(0.1, 0.24, 1, 1), at: REST_AT, stay: 0.7 },
  // The town's light pick is broader: rolled over, or its point would scrape the floor.
  pickaxe_lite: { turn: ahead(0.1, 0.3, 1, 1).multiply(turned(0, -0.75, 0)), at: REST_AT, stay: 0.7 },
  axe: { turn: ahead(0.1, 0.24, 1, 1), at: REST_AT, stay: 0.7 },
  shovel: { turn: ahead(0.1, 0.06, 1, 0), at: REST_AT, stay: 0.7 },
  net: { turn: ahead(0.1, 0.55, 1, 0), at: REST_AT, stay: 0.7 },
  sword: { turn: ahead(0.12, -0.18, 1, -1).multiply(turned(0, 0.35, 0)), at: new THREE.Vector3(), stay: 2.5 },
};
/** TRIAL (the owner chooses): the sword held low the same way. `?rest=sword` on a local host. */
export const lowTrial = new Set<string>((new URLSearchParams(pageSearch()).get('rest') ?? '').split(','));
/** `id` = the shape in the hand (a tier rests like its base). */
export const lowRestOf = (id: HeldId | null): LowRest | undefined => {
  if (id === null) return undefined;
  return isSword(id) ? (lowTrial.has('sword') ? LOW.sword : undefined) : (LOW[id] ?? LOW[id.split('_')[0] as HeldId]);
};
/** The arm pose that goes with it. */
export const holdOf = (id: HeldId | null): HoldId | undefined => (id === 'bucket_full' ? 'bucket' : id !== null && id in HOLDS ? (id as HoldId) : undefined);
/** The tools that rest on the shoulder and strike (people/pose3d.ts TOOL_HOLD, 'chop'). */
export const STRIKE_TOOLS: readonly HeldId[] = ['pickaxe', 'axe', 'shovel', 'net'];
/** How much bigger the mitten is round the haft of such a tool. */
export const TOOL_FIST = 1.52;
export const ROD_FIST = 1.35;
export const HOLD_FIST = 1.35;
export const SWORD_FIST = 1.25;
/** Things that hang by a thin bar, or lie on the open hand: the hand keeps its own size (grown, it swallowed the handle and read as a ball on the lantern). */
const BAR_FIST = 1.05;
const BAR_HELD: readonly HoldId[] = ['lantern', 'bucket', 'can', 'helmet'];
/** How big the mitten closes round this thing. */
export const fistOf = (id: HeldId | null): number => (id === null ? 1 : STRIKE_TOOLS.includes(id) ? TOOL_FIST : isSword(id) ? SWORD_FIST : id === 'rod' ? ROD_FIST : BAR_HELD.includes(holdOf(id)!) ? BAR_FIST : holdOf(id) ? HOLD_FIST : 1);

/** The name of the tip marker inside a held model (Object3D.getObjectByName). */
export const HELD_TIP = 'heldTip';
/** FISHING 14 Dec: the rod's tip in the model's own space: the rest of the pole above the fist along its turned axis (0, cos, sin). */
const ROD_TIP = [0, (ROD_LEN - ROD_GRIP) * Math.cos(ROD_TILT), (ROD_LEN - ROD_GRIP) * Math.sin(ROD_TILT)] as const;
const TIPS: Partial<Record<HeldId, readonly [number, number, number]>> = { rod: ROD_TIP, rod_copper: ROD_TIP, rod_mithril: ROD_TIP, rod_merrow: ROD_TIP, rod_star: ROD_TIP };

const templates = new Map<HeldId, THREE.Group>();

/** LAND 19 DEC C (draw calls, same look): for these only the BODY (the material of the first part built) casts the shadow. Since 24 Dec the
 *  whole can and bucket are one painted mesh; what stays out is the full bucket's water, which lies inside the body's outline. */
export const BODY_SHADOW_ONLY: ReadonlySet<HeldId> = new Set<HeldId>(['bucket', 'bucket_full', 'can']);

/** FISHING FEEL 17 DEC: the BENDABLE rod (heldModel('rod', true): only the angler's own rod while a line is out; every other holder keeps the
 *  cheap merged rod, so the town's draw-call budgets hold). 25 Dec: the same drawn rod as the merged one, as ONE skin over a chain of ROD_SEGS
 *  joints (ROD_JOINT + i, nested, along their own +y), so it bends in one smooth curve (Character.bendHeld). Joint 0 is the stiff handle with
 *  the leather, the collar and the reel; the tip marker sits at the end of the last one. */
export const ROD_JOINT = 'rodJoint';
export const ROD_SEGS = 8;
/** The bendable rod's turning crank, the grip at its end, and how far up the pole (from the butt) the reel's axle is. */
export const ROD_CRANK = 'rodCrank';
export const ROD_CRANK_GRIP = 'rodCrankGrip';
const REEL_UP = 0.24;
/** The stiff handle, the length of every joint after it, and how much thicker the angler's own rod is (its bend has to read on a phone). */
const ROD_HANDLE = 0.36;
const ROD_STEP = (ROD_LEN - ROD_HANDLE) / (ROD_SEGS - 1);
const ROD_WIDE = 1.15;
/** The own rod's crank is a bit bigger than the drawn one: the hand going round has to read. */
const CRANK_SIZE = 1.3;
const rodJointY = (i: number): number => (i === 0 ? 0 : ROD_HANDLE + (i - 1) * ROD_STEP);
function rodModel(tier: RodTier): THREE.Group {
  const g = new THREE.Group();
  const look = ROD_LOOKS[tier];
  const meshes = (parts: readonly ToolPart[]): THREE.Mesh[] => merged((a) => parts.forEach((q) => a(partGeo(q), toolMat(q.c, q.glow), 0, 0, 0)));
  const ride = (j: THREE.Object3D, parts: readonly ToolPart[]): void => {
    for (const m of meshes(parts)) {
      m.castShadow = true;
      j.add(m);
    }
  };
  // FISHING IN THE WORLD (24 Dec): the reel sits right above the fist on the winding hand's side, and its crank is a part of its own that turns
  // (Character.wind); the hand goes round with its grip (Character reach).
  const reel = reelParts(look, look.reel.r, 14);
  const flip = new THREE.Group();
  flip.position.set(-poleW(tier, 0) * ROD_WIDE, REEL_UP, 0);
  flip.rotation.y = Math.PI;
  ride(flip, reel.slice(0, -2));
  const crank = new THREE.Group();
  crank.name = ROD_CRANK;
  crank.scale.set(1, CRANK_SIZE, CRANK_SIZE);
  ride(crank, reel.slice(-2));
  const grip = new THREE.Object3D();
  grip.name = ROD_CRANK_GRIP;
  grip.position.set(look.reel.r * 1.2, -look.reel.r * 0.72, 0);
  crank.add(grip);
  flip.add(crank);
  let parent: THREE.Object3D = g;
  for (let i = 0; i < ROD_SEGS; i++) {
    const j = new THREE.Group();
    j.name = ROD_JOINT + i;
    if (i === 0) j.position.set(...ROD_BUTT);
    else j.position.y = rodJointY(i) - rodJointY(i - 1);
    if (i === 0) j.rotation.x = ROD_TILT;
    j.userData.restX = j.rotation.x;
    if (i === 0) j.add(flip);
    parent.add(j);
    parent = j;
  }
  const shares = [0, ...Array.from({ length: ROD_SEGS * 2 - 1 }, (_, i) => (ROD_HANDLE + (i * ROD_STEP) / 2) / ROD_LEN)];
  const skin = meshes([
    polePart(tier, shares, ROD_WIDE),
    ...rodGripParts(look, poleW(tier, 0) * ROD_WIDE),
    // Small rings: just round the pole.
    ...ROD_RINGS.flatMap((s) => eyeParts(look, poleW(tier, s) * ROD_WIDE * 0.86).map((q) => ({ ...q, geo: q.geo.rotateY(-Math.PI / 2), p: [0, s * ROD_LEN, rodBow(s)] as const }))),
    ...(look.tip ? [{ geo: ic(0.05), c: look.tip, p: [0, ROD_LEN - 0.03, rodBow(1)] as const }] : []),
    ...trimOf(tier, ROD_WIDE),
  ]);
  for (const m of skin) {
    const at = m.geometry.getAttribute('position');
    const [bones, weights] = [new Uint16Array(at.count * 4), new Float32Array(at.count * 4)];
    for (let v = 0; v < at.count; v++) {
      // A joint takes over from the one before it along its own length: no kink anywhere.
      const t = Math.min(ROD_SEGS - 1, Math.max(0, (at.getY(v) - ROD_HANDLE) / ROD_STEP));
      const lo = Math.min(ROD_SEGS - 2, Math.floor(t));
      bones.set([lo, lo + 1], v * 4);
      weights.set([1 - (t - lo), t - lo], v * 4);
    }
    m.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
    m.geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    const s = new THREE.SkinnedMesh(m.geometry, m.material);
    s.castShadow = true;
    s.frustumCulled = false; // its bounds are those of the straight pole
    g.add(s);
  }
  const tip = new THREE.Object3D();
  tip.name = HELD_TIP;
  tip.position.y = ROD_STEP;
  parent.add(tip);
  g.position.set(...PALM);
  return g;
}
/** A copy of a jointed rod with its skin on its OWN joints (clone() leaves it on the template's). */
function ownRod(rod: THREE.Group): THREE.Group {
  const g = rod.clone();
  const joints = Array.from({ length: ROD_SEGS }, (_, i) => g.getObjectByName(ROD_JOINT + i) as THREE.Bone);
  const skeleton = new THREE.Skeleton(joints, joints.map((_, i) => new THREE.Matrix4().makeTranslation(0, -rodJointY(i), 0)));
  for (const o of g.children) if (o instanceof THREE.SkinnedMesh) o.bind(skeleton, new THREE.Matrix4());
  return g;
}
const bendRods = new Map<RodTier, THREE.Group>();
/** The held things that are a rod, and their tier. */
const ROD_TIERS: Partial<Record<HeldId, RodTier>> = { rod: 'starter', rod_copper: 'copper', rod_mithril: 'mithril', rod_merrow: 'merrow', rod_star: 'star' };
export const rodTierOf = (id: HeldId): RodTier => ROD_TIERS[id] ?? 'starter';

/** WHAT YOU FORGED IS WHAT YOU CARRY (Bouwlijst 67): the shape of the pickaxe, sword and rod in the hand for this gear. The hand still
 *  holds 'pickaxe', 'sword' or 'rod' for every rule and pose; only its model changes (Character.setToolShapes). */
export function toolShapesOf(gear: readonly GearId[]): ToolShapes {
  const pick = ownedPickaxe(gear)?.id;
  const sword = ownedWeapon(gear)?.id;
  const rod = ownedRod(gear)?.id;
  const axe = ownedAxe(gear)?.id;
  const shovel = ownedShovel(gear)?.id;
  return {
    axe: axe === 'copper_axe' ? 'axe_copper' : axe === 'iron_axe' ? 'axe_iron' : axe === 'steel_axe' ? 'axe_steel' : 'axe',
    shovel: shovel === 'copper_shovel' ? 'shovel_copper' : shovel === 'steel_shovel' ? 'shovel_steel' : 'shovel',
    pickaxe: pick === 'copper_pickaxe' ? 'pickaxe_copper' : pick === 'iron_pickaxe' ? 'pickaxe_iron' : pick === 'steel_pickaxe' ? 'pickaxe_steel' : 'pickaxe',
    sword: sword === 'copper_sword' ? 'fight_sword_copper' : sword === 'iron_sword' ? 'fight_sword_iron' : sword === 'mithril_sword' ? 'fight_sword_mithril' : 'fight_sword',
    rod: rod === 'copper_reel_rod' ? 'rod_copper' : rod === 'mithril_rod' ? 'rod_mithril' : rod === 'merrow_rod' ? 'rod_merrow' : rod === 'star_rod' ? 'rod_star' : 'rod',
  };
}
export type ToolShapes = Partial<Record<HeldId, HeldId>>;
/** TOOLS 24 DEC: what the people of the square hold (Character.setToolShapes): the same tools at a third of the triangles, because the whole
 *  square is in view at once (squareTris.test.ts); you see them at 20 to 40 px behind a counter. */
export const TOWN_TOOLS: ToolShapes = { pickaxe: 'pickaxe_lite', axe: 'axe_lite', rod: 'rod_lite', ladle: 'ladle_lite', lantern: 'lantern_lite' };

/** Runs a build and merges its parts: one mesh per material, the first part's material first. */
function merged(build: (a: Add) => void): THREE.Mesh[] {
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  build((geo, c, x, y, z, rx = 0, rz = 0) => {
    const own = typeof c === 'string' ? mat(c) : c;
    const paint = plain.get(own);
    const m = paint ? paint.m : own;
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, 1, 1)));
    if (paint) {
      const shade = g.getAttribute('color') as THREE.BufferAttribute | undefined;
      const n = g.getAttribute('position').count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const s = shade?.getX(i) ?? 1;
        col.set([paint.color.r * s, paint.color.g * s, paint.color.b * s], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (!g.hasAttribute('trace')) g.setAttribute('trace', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    } else {
      g.deleteAttribute('color');
      g.deleteAttribute('trace');
    }
    byMat.set(m, [...(byMat.get(m) ?? []), g]);
  });
  return [...byMat].map(([m, list]) => new THREE.Mesh(mergeGeometries(list, false)!, m));
}

/** A held item (shared geometry and materials; one mesh per material). `bendable` (the rod only): the jointed rod (rodModel). */
export function heldModel(id: HeldId, bendable = false): THREE.Group {
  const rod = bendable ? ROD_TIERS[id] : undefined;
  if (rod) {
    let b = bendRods.get(rod);
    if (!b) bendRods.set(rod, (b = rodModel(rod)));
    return ownRod(b);
  }
  let t = templates.get(id);
  if (!t) {
    const meshes = merged(BUILD[id]);
    const body = meshes[0]!.material;
    t = new THREE.Group();
    for (const mesh of meshes) {
      mesh.castShadow = !BODY_SHADOW_ONLY.has(id) || mesh.material === body;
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
    const { at, rx, ry } = GRIP[id];
    for (const mesh of meshes) mesh.geometry.translate(-at[0], -at[1], -at[2]);
    t.rotation.set(rx, ry, 0);
    t.position.set(...PALM);
    templates.set(id, t);
  }
  return t.clone();
}
