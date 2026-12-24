// ICON CHARMS R1 (owner 3 Dec: skill tabs ugly, the pickaxe "very strange"; docs/ART-ONE-WORLD-LOOK.md D2 + D11): small chunky,
// rounded 3D models that are BAKED to smooth matte PNG icons (dev page client/three-icons.html, fx/iconBake.ts, e2e/tools/icon-bake.mjs).
// No outline, no podium, no shadow; one studio light from the screen's top-left; the game camera (yaw 45, pitch 30).
// Two poses: 'stand' things (mug, chair, ore, ingot) stand upright in the world and show their top and front like furniture;
// 'face' things (tools, sword, heart, fish) lie in the picture plane, turned a little so their thickness shows. ALL tools share one
// pose (handle bottom-left, head top-right) and one size class. Colours: Endesga 32 only (the test checks every part).
// A skill charm is the shape in its BRANCH ramp (dark / mid / light), one hue per branch; tab and item charms use natural colours.
import { C, arc, ca, co, cy, ext, ic, line, rb, sp, to, type Part, type Ramp, type Shape, type V3 } from './charmGeo.ts';
import { SKILL_SHAPES } from './skillCharms3d.ts';
import { DRINK_SHAPES } from './drinkCharms3d.ts';
import { MATERIAL_SHAPES } from './materialCharms3d.ts';
import { LOOT_SHAPES } from './lootCharms3d.ts';
import { RECIPE_SHAPES } from './recipeCharms3d.ts';
import { KEEPSAKE_SHAPES } from './keepsakeCharms3d.ts';
import { pickParts, rodIconParts, swordParts } from './toolTiers3d.ts';
import { FISH_SHAPES } from './fishCharms3d.ts';

export { C, type Part, type Pose, type Ramp, type Shape, type V3 } from './charmGeo.ts';

/** One hue per skill branch (dark, mid = THE hue, light = a cream accent for foam, pages, tips). hub = the hearth fire, bridge = cream. */
export const BRANCH_RAMPS: Record<string, Ramp> = {
  tavern: { d: C.walnut, m: C.amber, l: C.cream },
  kitchen: { d: C.wine, m: C.red, l: C.cream },
  farm: { d: C.forest, m: C.green, l: C.cream },
  fishing: { d: C.navy, m: C.sky, l: C.silver },
  mining: { d: C.dusk, m: C.steel, l: C.white },
  dungeon: { d: C.plum, m: C.orchid, l: C.cream },
  home: { d: C.walnut, m: C.oak, l: C.cream },
  hub: { d: C.rust, m: C.orange, l: C.amber },
  bridge: { d: C.tan, m: C.cream, l: C.white },
};

/** Metal tiers of tools, ores and ingots: head / edge (light). */
export const METALS: Record<string, Ramp> = {
  copper: { d: C.rust, m: C.clay, l: C.sand },
  iron: { d: C.slate, m: C.steel, l: C.silver },
  steel: { d: C.steel, m: C.silver, l: C.white },
  mithril: { d: C.navy, m: C.sky, l: C.cyan },
  gold: { d: C.clay, m: C.amber, l: C.butter },
};

/** A tool handle along +y from y0 to y1 (oak) with a walnut grip wrap at the bottom. */
function handle(y0: number, y1: number, w = 0.17): Part[] {
  return [
    { geo: rb(w, y1 - y0, w, w * 0.45), c: C.oak, p: [0, (y0 + y1) / 2, 0] },
    { geo: rb(w * 1.3, 0.42, w * 1.3, w * 0.5), c: C.walnut, p: [0, y0 + 0.24, 0] },
  ];
}

// ---- the tools (pose 'face'; built upright, the bake turns every tool -45 degrees so the head sits top-right) ----
// SKILL ICONS R3 (4 Dec, owner: 'the pickaxe looks like a hot dog'): the thin round crescent read as a sausage at 32-36 px. Now a flat
// extruded T-HEAD: a wide bar across the top of the handle, thick in the middle, two long points that dip a little; light points
// and a dark collar; a thicker handle. One clear T at any size.
const PICK_HEAD: readonly [number, number][] = [
  [-1.08, -0.12], [-0.7, 0.1], [-0.3, 0.24], [0, 0.28], [0.3, 0.24], [0.7, 0.1], [1.08, -0.12],
  [0.66, -0.06], [0.3, -0.12], [0, -0.16], [-0.3, -0.12], [-0.66, -0.06],
];
/** The two sharpened points (light): the light sits on the TIPS only, a band along the top read as an axe blade. */
const PICK_TIP: readonly [number, number][] = [[0.66, 0.1], [1.08, -0.12], [0.64, -0.06]];
export const toolPickaxe = (m: Ramp): Part[] => [
  ...handle(-1.05, 0.82, 0.24),
  { geo: ext(PICK_HEAD, 0.2, 0.05), c: m.m, p: [0, 0.92, 0] },
  { geo: ext(PICK_TIP, 0.2, 0.03), c: m.l, p: [0, 0.92, 0.05] },
  { geo: ext(PICK_TIP.map(([x, y]) => [-x, y] as const), 0.2, 0.03), c: m.l, p: [0, 0.92, 0.05] },
  { geo: rb(0.42, 0.5, 0.36, 0.12), c: m.d, p: [0, 0.86, 0] },
];
// The axe head: a flat bearded blade (extruded outline) to the right of the shaft, the bit edge one step lighter.
const AXE_EDGE_A = 1.0;
const AXE_BLADE: readonly [number, number][] = [[0.05, -0.02], [0.42, -0.14], ...arc(0.3, 0.1, 0.52, -AXE_EDGE_A, AXE_EDGE_A, 14), [0.42, 0.34], [0.05, 0.22]];
const AXE_EDGE: readonly [number, number][] = [...arc(0.3, 0.1, 0.52, -AXE_EDGE_A, AXE_EDGE_A, 14), ...arc(0.3, 0.1, 0.4, AXE_EDGE_A, -AXE_EDGE_A, 14)];
export const toolAxe = (m: Ramp): Part[] => [
  ...handle(-1.05, 0.95, 0.19),
  { geo: ext(AXE_BLADE, 0.14), c: m.m, p: [0, 0.55, 0] },
  { geo: ext(AXE_EDGE, 0.15, 0.04), c: m.l, p: [0.01, 0.55, 0] },
  { geo: rb(0.34, 0.5, 0.32, 0.1), c: m.d, p: [0, 0.65, 0] },
];
// The shovel: shaft with a T-grip, a socket and a rounded spade blade with a point.
const SPADE: readonly [number, number][] = [[-0.36, 0.3], [0.36, 0.3], [0.36, -0.1], ...arc(0, -0.1, 0.36, 0, -Math.PI / 2, 8), ...arc(0, -0.1, 0.36, -Math.PI / 2, -Math.PI, 8)];
export const toolShovel = (m: Ramp): Part[] => [
  { geo: rb(0.18, 1.45, 0.18, 0.08), c: C.oak, p: [0, -0.25, 0] },
  { geo: rb(0.56, 0.18, 0.2, 0.08), c: C.walnut, p: [0, -1.0, 0] },
  { geo: rb(0.26, 0.32, 0.24, 0.09), c: m.d, p: [0, 0.5, 0] },
  { geo: ext(SPADE, 0.1), c: m.m, p: [0, 0.98, 0], r: [0, 0, Math.PI] },
];
export const toolSword = (m: Ramp): Part[] => [
  { geo: rb(0.38, 1.35, 0.12, 0.06), c: m.m, p: [0, 0.38, 0] },
  { geo: rb(0.13, 1.2, 0.14, 0.05), c: m.l, p: [-0.05, 0.35, 0.01] },
  { geo: co(0.27, 0.4, 4), c: m.m, p: [0, 1.25, 0], s: [1, 1, 0.33], r: [0, Math.PI / 4, 0] },
  { geo: rb(0.86, 0.18, 0.22, 0.08), c: C.amber, p: [0, -0.34, 0] },
  { geo: rb(0.15, 0.48, 0.15, 0.06), c: C.walnut, p: [0, -0.68, 0] },
  { geo: sp(0.15), c: C.amber, p: [0, -0.98, 0] },
];
export const toolHammer = (m: Ramp): Part[] => [
  ...handle(-1.05, 0.62),
  { geo: rb(0.9, 0.44, 0.44, 0.12), c: m.m, p: [0, 0.75, 0] },
  { geo: rb(0.14, 0.5, 0.5, 0.05), c: m.l, p: [-0.42, 0.75, 0] },
  { geo: rb(0.14, 0.5, 0.5, 0.05), c: m.l, p: [0.42, 0.75, 0] },
];
export const toolRod = (m: Ramp): Part[] => [
  { geo: cy(0.075, 0.12, 2.1, 14), c: C.oak, p: [0, 0.05, 0] },
  { geo: rb(0.22, 0.5, 0.22, 0.09), c: C.walnut, p: [0, -0.8, 0] },
  { geo: cy(0.26, 0.26, 0.16, 24), c: m.m, p: [0.22, -0.42, 0], r: [0, 0, Math.PI / 2] },
  { geo: cy(0.13, 0.13, 0.2, 14), c: m.d, p: [0.22, -0.42, 0], r: [0, 0, Math.PI / 2] },
  ...line(0, 1.1, 0.62, 0.12, 0.025, C.cream),
  { geo: sp(0.2), c: C.red, p: [0.62, 0.08, 0], s: [1, 0.6, 1] },
  { geo: sp(0.2), c: C.white, p: [0.62, 0.0, 0], s: [1, 0.6, 1] },
];
export function toolBucket(full: boolean): Part[] {
  const out: Part[] = [
    { geo: cy(0.62, 0.48, 0.95, 28), c: C.oak, p: [0, -0.1, 0] },
    { geo: to(0.6, 0.05), c: C.steel, p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.51, 0.05), c: C.steel, p: [0, -0.4, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.6, 0.045, Math.PI), c: C.slate, p: [0, 0.37, 0], r: [0, Math.PI / 4, 0] },
  ];
  out.push({ geo: cy(0.56, 0.56, 0.02, 28), c: full ? C.sky : C.walnut, p: [0, 0.385, 0] });
  return out;
}

/** FV7: the forged watering can (the green_thumb skill can's silhouette as an item: metal pot, dark rim and foot, a top handle, a long
 *  spout with its rose; no droplets, so the bag picture reads as the tool, not the skill). */
export const toolWateringCan = (m: Ramp): Part[] => [
  { geo: cy(0.5, 0.56, 0.78, 24), c: m.m, p: [-0.12, -0.24, 0] },
  { geo: cy(0.58, 0.58, 0.09, 24), c: m.d, p: [-0.12, -0.6, 0] },
  { geo: sp(0.5), c: m.m, p: [-0.12, 0.14, 0], s: [1, 0.35, 1] },
  { geo: cy(0.53, 0.53, 0.07, 24), c: m.d, p: [-0.12, 0.1, 0] },
  { geo: to(0.34, 0.075, Math.PI), c: C.walnut, p: [-0.17, 0.22, 0] },
  { geo: cy(0.07, 0.11, 1.0, 12), c: m.m, p: [0.55, 0.05, 0], r: [0, 0, -0.9] },
  { geo: cy(0.2, 0.09, 0.17, 16), c: m.d, p: [0.98, 0.39, 0], r: [0, 0, -0.9] },
  { geo: cy(0.19, 0.19, 0.02, 16), c: m.l, p: [1.04, 0.44, 0], r: [0, 0, -0.9] },
  { geo: sp(0.16), c: m.l, p: [-0.42, -0.05, 0.38], s: [1, 2.2, 0.4] },
];

// ---- ores and ingots (pose 'stand'; ONE rock, ONE ingot shape, metal = hue; same size class) ----
export function ore(metal: Ramp, coal = false): Part[] {
  const rock = coal ? C.dusk : C.slate;
  const out: Part[] = [{ geo: ic(0.8), c: rock, s: [1.15, 0.8, 1], flat: true }];
  const bits: V3[] = [[0.35, 0.42, 0.25], [-0.3, 0.38, 0.32], [0.05, 0.5, -0.2], [0.55, 0.05, 0.45], [-0.05, 0.1, 0.72]];
  for (const [i, p] of bits.entries()) out.push({ geo: ic(i % 2 ? 0.22 : 0.27), c: i % 2 ? metal.l : metal.m, p, r: [i, i * 2, 0], flat: true });
  return out;
}
export const nugget = (m: Ramp): Part[] => [
  { geo: ic(0.62), c: m.m, s: [1.2, 0.8, 1], flat: true },
  { geo: ic(0.4), c: m.l, p: [0.6, -0.1, 0.35], r: [1, 2, 0], flat: true },
];
export const ingot = (m: Ramp): Part[] => [
  // a square frustum (4-sided cylinder turned 45 degrees), stretched to a bar: narrower top than foot. ICONS R11: chunkier (taller, less
  // stretched) so the bar fills ~80% of the box like the ore rocks instead of a flat sliver; a wider top sheen.
  { geo: cy(0.56, 0.8, 1.02, 4), c: m.m, s: [1.28, 1, 0.92], r: [0, Math.PI / 4, 0], flat: true },
  { geo: rb(0.8, 0.05, 0.36, 0.02), c: m.l, p: [-0.05, 0.52, -0.05] },
];

const HEART: readonly [number, number][] = [...arc(-0.36, 0.28, 0.4, -0.75, Math.PI, 12), [0, -0.85], ...arc(0.36, 0.28, 0.4, 0, Math.PI + 0.75, 12).reverse().reverse()];

// ---- the shape library (natural parts use C, ramp parts use k) ----
const T = (k: Ramp): Ramp => k;
const SHAPES: Record<string, Shape> = {
  pickaxe: { pose: 'face', parts: (k) => toolPickaxe(T(k)) },
  axe: { pose: 'face', parts: (k) => toolAxe(k) },
  shovel: { pose: 'face', parts: (k) => toolShovel(k) },
  sword: { pose: 'face', parts: (k) => toolSword(k) },
  hammer: { pose: 'face', parts: (k) => toolHammer(k) },
  rod: { pose: 'face', parts: (k) => toolRod(k) },
  // Bouwlijst 67: the tiers, each its own outline (the generic charms above stay for buttons and tabs).
  ...Object.fromEntries((['starter', 'copper', 'iron', 'mithril'] as const).map((t) => [`sword_${t}`, { pose: 'face', parts: () => swordParts(t) } satisfies Shape])),
  ...Object.fromEntries((['starter', 'copper', 'iron', 'steel'] as const).map((t) => [`pickaxe_${t}`, { pose: 'face', parts: () => pickParts(t) } satisfies Shape])),
  ...Object.fromEntries((['starter', 'copper', 'mithril'] as const).map((t) => [`rod_${t}`, { pose: 'face', parts: () => rodIconParts(t) } satisfies Shape])),
  bucket: { pose: 'stand', parts: () => toolBucket(false) },
  bucket_full: { pose: 'stand', parts: () => toolBucket(true) },
  watering_can: { pose: 'stand', turn: 0.2, parts: (k) => toolWateringCan(k) },
  ore: { pose: 'stand', parts: (k) => ore(k) },
  coal: { pose: 'stand', parts: (k) => ore(k, true) },
  nugget: { pose: 'stand', parts: (k) => nugget(k) },
  // ICONS R11: turned ~25 degrees further so the bar's long side runs a little into depth: on screen it is less wide, so the fit makes it
  // taller (~28 x 22 px like the ore rocks) instead of a 28 x 16 sliver.
  ingot: { pose: 'stand', turn: 0.45, parts: (k) => ingot(k) },

  // ---- mono-hue charms (k = branch ramp) ----
  mug: { pose: 'stand', parts: (k) => [
    { geo: cy(0.46, 0.5, 1.05, 24), c: k.m },
    { geo: to(0.49, 0.07), c: k.d, p: [0, -0.3, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.3, 0.12, Math.PI), c: k.d, p: [0.5, 0.02, 0], r: [0, 0, -Math.PI / 2] },
    { geo: sp(0.3), c: k.l, p: [-0.15, 0.55, 0.1] }, { geo: sp(0.28), c: k.l, p: [0.18, 0.56, -0.12] }, { geo: sp(0.26), c: k.l, p: [0.12, 0.6, 0.22] },
  ] },
  house: { pose: 'stand', parts: (k) => [
    { geo: rb(1.1, 0.8, 1.0, 0.08), c: k.l, p: [0, -0.3, 0] },
    { geo: cy(0.01, 0.92, 0.7, 4), c: k.d, p: [0, 0.42, 0], s: [1.15, 1, 0.98], r: [0, Math.PI / 4, 0], flat: true },
    { geo: rb(0.3, 0.46, 0.08, 0.05), c: k.m, p: [0.1, -0.47, 0.5] },
    { geo: rb(0.18, 0.4, 0.18, 0.04), c: k.m, p: [0.3, 0.65, -0.15] },
  ] },
  heart: { pose: 'face', parts: (k) => [
    { geo: ext(HEART, 0.16, 0.2), c: k.m, s: [0.85, 0.85, 1] },
    { geo: sp(0.14), c: k.l, p: [-0.42, 0.38, 0.3], s: [1, 1, 0.4] },
  ] },
  chair: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: rb(0.9, 0.16, 0.85, 0.05), c: k.m, p: [0, -0.05, 0] },
    { geo: rb(0.8, 0.14, 0.75, 0.06), c: k.l, p: [0, 0.07, 0.03] },
    { geo: rb(0.9, 0.95, 0.14, 0.05), c: k.m, p: [0, 0.48, -0.36] },
    ...[[-0.36, 0.33], [0.36, 0.33], [-0.36, -0.33], [0.36, -0.33]].map(([x, z]) => ({ geo: rb(0.13, 0.62, 0.13, 0.04), c: k.d, p: [x!, -0.42, z!] as V3 })),
  ] },
  cauldron: { pose: 'stand', parts: (k) => [
    { geo: sp(0.7), c: k.d, p: [0, -0.15, 0], s: [1, 0.85, 1] },
    { geo: to(0.6, 0.1), c: k.d, p: [0, 0.32, 0], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.56, 0.56, 0.04, 24), c: k.m, p: [0, 0.3, 0] },
    { geo: sp(0.14), c: k.l, p: [0.15, 0.4, 0.1] }, { geo: sp(0.1), c: k.l, p: [-0.2, 0.38, -0.1] },
    { geo: ca(0.1, 0.25), c: k.l, p: [0.05, 0.75, 0], r: [0, 0, 0.3] },
  ] },
  coin: { pose: 'face', parts: (k) => [
    { geo: cy(0.85, 0.85, 0.22, 32), c: k.m, r: [Math.PI / 2, 0, 0] },
    { geo: to(0.68, 0.06), c: k.d, p: [0, 0, 0.12] },
    { geo: rb(0.22, 0.6, 0.06, 0.03), c: k.l, p: [0, 0, 0.13] },
  ] },
  sprout: { pose: 'stand', parts: (k) => [
    { geo: sp(0.65), c: k.d, p: [0, -0.55, 0], s: [1.2, 0.5, 1.1] },
    { geo: cy(0.07, 0.09, 0.75, 10), c: k.m, p: [0, 0, 0] },
    { geo: sp(0.42), c: k.m, p: [-0.38, 0.42, 0], s: [1.1, 0.45, 0.65], r: [0, 0, 0.45] },
    { geo: sp(0.42), c: k.l, p: [0.38, 0.5, 0], s: [1.1, 0.45, 0.65], r: [0, 0, -0.45] },
  ] },
  book: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: rb(1.0, 1.3, 0.36, 0.07), c: k.m },
    { geo: rb(0.9, 1.18, 0.3, 0.03), c: k.l, p: [0.08, 0, 0] },
    { geo: rb(0.18, 1.34, 0.4, 0.07), c: k.d, p: [-0.46, 0, 0] },
    { geo: rb(0.5, 0.36, 0.06, 0.03), c: k.d, p: [0.08, 0.2, 0.19] },
    { geo: rb(0.3, 0.12, 0.06, 0.02), c: k.l, p: [0.08, 0.2, 0.22] },
  ] },
  fish: { pose: 'face', parts: (k) => [
    { geo: sp(0.65), c: k.m, p: [-0.1, 0, 0], s: [1.25, 0.8, 0.45] },
    { geo: sp(0.4), c: k.l, p: [-0.15, -0.18, 0.1], s: [1.4, 0.45, 0.4] },
    { geo: co(0.42, 0.5, 3), c: k.d, p: [0.85, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] },
    { geo: co(0.22, 0.35, 3), c: k.d, p: [-0.05, 0.55, 0], s: [1, 1, 0.3] },
    { geo: sp(0.1), c: C.black, p: [-0.62, 0.12, 0.2] },
  ] },
  scroll: { pose: 'face', parts: (k) => [
    { geo: rb(1.0, 1.1, 0.06, 0.03), c: k.l, p: [0, 0, 0] },
    { geo: cy(0.15, 0.15, 1.25, 16), c: k.m, p: [0, 0.6, 0.03], r: [0, 0, Math.PI / 2] },
    { geo: cy(0.15, 0.15, 1.25, 16), c: k.m, p: [0, -0.6, 0.03], r: [0, 0, Math.PI / 2] },
    { geo: rb(0.6, 0.07, 0.03, 0.01), c: k.d, p: [0, 0.2, 0.05] }, { geo: rb(0.6, 0.07, 0.03, 0.01), c: k.d, p: [0, 0, 0.05] },
    { geo: cy(0.14, 0.14, 0.06, 16), c: k.d, p: [0.22, -0.25, 0.06], r: [Math.PI / 2, 0, 0] },
  ] },
  globe: { pose: 'stand', parts: (k) => [
    { geo: sp(0.68), c: k.m, p: [0, 0.12, 0] },
    { geo: sp(0.3), c: k.l, p: [-0.25, 0.32, 0.45], s: [1, 0.8, 0.5] }, { geo: sp(0.24), c: k.l, p: [0.3, -0.05, 0.5], s: [1, 1.2, 0.5] },
    { geo: to(0.78, 0.05, Math.PI), c: k.d, p: [0, 0.12, 0], r: [0, Math.PI / 4, -Math.PI / 2] },
    { geo: cy(0.08, 0.08, 0.3, 10), c: k.d, p: [0, -0.7, 0] },
    { geo: cy(0.4, 0.45, 0.12, 20), c: k.d, p: [0, -0.85, 0] },
  ] },
  // ---- tab charms (natural ramps given by the bake list) ----
  bread: { pose: 'stand', parts: (k) => [
    { geo: ca(0.48, 0.75), c: k.m, r: [0, 0, Math.PI / 2], s: [1, 1, 0.95], p: [0, -0.1, 0] },
    ...[-0.35, 0, 0.35].map((x) => ({ geo: rb(0.1, 0.06, 0.55, 0.03), c: k.l, p: [x, 0.37, 0] as V3, r: [0, 0, -0.5] as V3 })),
    { geo: rb(1.3, 0.12, 0.6, 0.06), c: k.d, p: [0, -0.5, 0] },
  ] },
  bricks: { pose: 'stand', parts: (k) => [
    { geo: rb(0.82, 0.4, 0.5, 0.06), c: k.m, p: [-0.44, -0.38, 0] },
    { geo: rb(0.82, 0.4, 0.5, 0.06), c: k.d, p: [0.44, -0.38, 0] },
    { geo: rb(0.82, 0.4, 0.5, 0.06), c: k.l, p: [0, 0.06, 0] },
    { geo: rb(1.75, 0.06, 0.48, 0.02), c: C.cream, p: [0, -0.15, 0] },
  ] },
  hat: { pose: 'stand', parts: (k) => [
    { geo: cy(0.85, 0.85, 0.12, 32), c: k.d, p: [0, -0.4, 0] },
    { geo: cy(0.45, 0.55, 0.75, 28), c: k.m, p: [0, 0.05, 0] },
    { geo: cy(0.56, 0.56, 0.16, 28), c: C.red, p: [0, -0.22, 0] },
    { geo: sp(0.3), c: k.l, p: [0.35, 0.5, -0.1], s: [0.35, 1.5, 0.5], r: [0, 0, -0.5] },
  ] },
  gift: { pose: 'stand', parts: (k) => [
    { geo: rb(1.1, 0.85, 1.0, 0.08), c: k.m, p: [0, -0.3, 0] },
    { geo: rb(1.2, 0.22, 1.1, 0.08), c: k.d, p: [0, 0.15, 0] },
    { geo: rb(0.2, 1.1, 1.12, 0.04), c: k.l, p: [0, -0.18, 0] },
    { geo: rb(1.22, 1.1, 0.2, 0.04), c: k.l, p: [0, -0.18, 0] },
    { geo: cy(0.18, 0.32, 0.18, 8), c: C.sky, p: [0, 0.4, 0], flat: true },
    { geo: co(0.32, 0.3, 8), c: C.navy, p: [0, 0.22, 0], r: [Math.PI, 0, 0], s: [1, 0.6, 1], flat: true },
  ] },
  magnifier: { pose: 'face', parts: (k) => [
    { geo: to(0.48, 0.12), c: k.m, p: [0.2, 0.25, 0] },
    { geo: cy(0.46, 0.46, 0.06, 28), c: C.sky, p: [0.2, 0.25, -0.02], r: [Math.PI / 2, 0, 0] },
    { geo: sp(0.12), c: C.white, p: [0.05, 0.42, 0.04], s: [1, 1, 0.3] },
    { geo: rb(0.2, 0.7, 0.2, 0.08), c: k.d, p: [-0.42, -0.42, 0], r: [0, 0, 0.785] },
  ] },
  logs: { pose: 'stand', parts: (k) => [
    ...([[-0.4, -0.3], [0.4, -0.3], [0, 0.32]] as const).flatMap(([x, y]) => [
      { geo: cy(0.36, 0.36, 1.1, 22), c: k.m, p: [x, y, 0] as V3, r: [Math.PI / 2, 0, 0] as V3 },
      { geo: cy(0.3, 0.3, 0.02, 22), c: k.l, p: [x, y, 0.56] as V3, r: [Math.PI / 2, 0, 0] as V3 },
      { geo: to(0.15, 0.025), c: k.d, p: [x, y, 0.575] as V3 },
    ]),
  ] },
  potion: { pose: 'stand', parts: (k) => [
    { geo: sp(0.62), c: k.m, p: [0, -0.3, 0] },
    { geo: cy(0.18, 0.22, 0.4, 16), c: C.silver, p: [0, 0.45, 0] },
    { geo: cy(0.2, 0.17, 0.22, 16), c: C.oak, p: [0, 0.72, 0] },
    { geo: sp(0.17), c: k.l, p: [-0.25, -0.1, 0.42], s: [0.8, 1.1, 0.5] },
  ] },
  anvil: { pose: 'stand', parts: (k) => [
    { geo: rb(1.1, 0.32, 0.6, 0.08), c: k.m, p: [0, 0.32, 0] },
    { geo: co(0.3, 0.55, 4), c: k.m, p: [0.78, 0.32, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.7] },
    { geo: rb(0.5, 0.5, 0.42, 0.06), c: k.d, p: [0, -0.1, 0] },
    { geo: rb(1.0, 0.25, 0.7, 0.08), c: k.d, p: [0, -0.45, 0] },
    { geo: rb(1.0, 0.04, 0.5, 0.02), c: k.l, p: [-0.05, 0.49, 0] },
  ] },
  // ---- the skill node charms (SKILL ICONS R2) ----
  ...SKILL_SHAPES,
  // ---- the drink bag icons (DRINK ICONS R9, fx/drinkCharms3d.ts) ----
  ...DRINK_SHAPES,
  // ---- the material family (MATERIAL ICON FAMILY R10, fx/materialCharms3d.ts) ----
  ...MATERIAL_SHAPES,
  ...FISH_SHAPES,
  // ---- LOOT CHARMS R1 (icon audit 4 Dec, fx/lootCharms3d.ts): monster drops, valuables, dyes, key, gold, potion ----
  ...LOOT_SHAPES,
  // ---- KEEPSAKE CHARMS R3 (icon audit 4 Dec, fx/keepsakeCharms3d.ts): armors, carnival, pets, water things, Midwinter ----
  ...KEEPSAKE_SHAPES,
  // ---- LEARNING RECIPES R4 (fx/recipeCharms3d.ts): the five gathered ingredients ----
  ...RECIPE_SHAPES,
};

/** Every shape id the library has. */
export const SHAPE_IDS: readonly string[] = Object.keys(SHAPES);

export function shapeOf(id: string): Shape {
  const s = SHAPES[id];
  if (!s) throw new Error(`icon charm: unknown shape ${id}`);
  return s;
}
