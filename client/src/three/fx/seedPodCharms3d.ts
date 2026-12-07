// SEED CHARMS R2 (owner 7 Dec: "a little seed in all kinds of shapes and colours"): every block / splice seed is ONE simple, charming seed,
// no cube, acorn or bean pod any more. Each seed has its OWN SHAPE (seedShapeOf: a hand-picked table, a hash for a seed added later) in the
// two colours of what it grows (materials.ts seed icon), and RARER SEEDS LOOK RARER (seedRankMarks): rare one white glint, ultra rare a gold
// glint and a small white one, legendary two gold glints and a thin gold halo. The 13 FOOD seeds keep their FV4 burlap sacks (iconBakeList
// SEED_SACKS), so the two kinds differ at a glance. Saplings keep their small tree in a root ball. All shapes are our own.
// Parts are built in PICTURE space (x right, y up, z toward the camera) and turned once to face the bake camera.
// Dev bake only (fx/iconBake.ts, obj 'seed:<id>', `node e2e/tools/icon-bake.mjs --set=seedpod --live <port>`).
import * as THREE from 'three';
import { BLOCK_TYPES, CLOTHING, FURNITURE_TYPES, getMaterialType, isDrinkId, paletteColor, type MaterialId, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { C, ca, co, cy, ext, sp, star, to, type Part, type V3 } from './charmGeo.ts';
import { meshes } from './dishCharms3d.ts';

const PI = Math.PI;
const FRONT = new THREE.Vector3(Math.sin(ISO_YAW0 + 0.12), 0, Math.cos(ISO_YAW0 + 0.12));
const RIGHT = new THREE.Vector3(FRONT.z, 0, -FRONT.x);
const at = (f: number, r: number, y: number): V3 => [FRONT.x * f + RIGHT.x * r, y, FRONT.z * f + RIGHT.z * r];
const hex = (c: string): string => (c.startsWith('#') ? c : paletteColor(c as PaletteName));
const cap = (r: number, frac: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, (PI / 2) * frac);

export type SeedKind = 'block' | 'furniture' | 'clothes' | 'drink' | 'crop' | 'sapling';
/** What a seed id grows, by the id of its grown thing. */
export function seedKind(id: string): SeedKind {
  if (id.endsWith('_sapling')) return 'sapling';
  const base = id.replace(/_seed$/, '');
  if (BLOCK_TYPES.some((b) => b.id === base)) return 'block';
  if (FURNITURE_TYPES.some((t) => t.id === base)) return 'furniture';
  if (CLOTHING.some((c) => c.id === base)) return 'clothes';
  if (isDrinkId(base)) return 'drink';
  return 'crop';
}

/** The seed shapes (all our own): each seed id gets one, so two seeds of the same colours still differ. */
export const SEED_SHAPES = [
  'round', 'drop', 'ridged', 'speckled', 'striped', 'winged', 'curled', 'twin', 'flat', 'heart', 'spiky', 'capped', 'long', 'gem', 'shard',
  'banded', 'cracked', 'flower',
] as const;
export type SeedShape = (typeof SEED_SHAPES)[number];

/** Hand-picked: the shape says what it grows (a hooped seed for the cask table, a flame drop for the ember lamp, a crescent for moonmilk),
 *  and optional colours (palette names) where the icon's first colour is too dark or a 3-colour block icon needs its best two. */
const TABLE: Readonly<Record<string, readonly [SeedShape, string?, string?]>> = {
  // blocks
  dirt_seed: ['speckled', 'oak', 'walnut'],
  clay_seed: ['round', 'clay', 'rust'],
  thatch_seed: ['long', 'butter', 'sand'],
  glass_seed: ['gem', 'cyan', 'white'],
  planks_seed: ['striped', 'sand', 'oak'],
  lantern_block_seed: ['drop', 'orange', 'butter'],
  stone_seed: ['round', 'steel', 'slate'],
  brick_seed: ['banded', 'red', 'sand'],
  mossy_stone_seed: ['speckled', 'steel', 'green'],
  cinder_block_seed: ['cracked', 'dusk', 'orange'],
  sandstone_seed: ['banded', 'sand', 'tan'],
  hay_bale_seed: ['twin', 'butter', 'gold'],
  wicker_seed: ['ridged', 'tan', 'walnut'],
  copper_plate_seed: ['flat', 'orange', 'rust'],
  rich_soil_seed: ['speckled', 'tan', 'pine'],
  marble_seed: ['drop', 'white', 'steel'],
  frost_brick_seed: ['spiky', 'sky', 'white'],
  rune_stone_seed: ['flat', 'slate', 'orchid'],
  amber_block_seed: ['gem', 'gold', 'orange'],
  lava_glass_seed: ['cracked', 'red', 'butter'],
  quartz_seed: ['shard', 'orchid', 'sky'],
  obsidian_seed: ['shard', 'dusk', 'orchid'],
  plank_stairs_seed: ['long', 'oak', 'butter'],
  oak_stairs_seed: ['winged', 'oak', 'butter'],
  song_block_seed: ['curled', 'sky', 'gold'],
  spring_cushion_seed: ['heart', 'rose', 'gold'],
  call_bell_seed: ['drop', 'gold', 'walnut'],
  // drinks and materials (splice)
  flaxbloom_seed: ['long', 'lime', 'green'],
  hopvine_seed: ['ridged', 'green', 'butter'],
  honeybloom_seed: ['heart', 'orange', 'gold'],
  amberbud_seed: ['gem', 'orange', 'gold'],
  spiritbrew_seed: ['drop', 'cyan', 'lime'],
  sweetmead_seed: ['round', 'butter', 'rust'],
  nettle_wine_seed: ['spiky', 'green', 'lime'],
  briar_beer_seed: ['drop', 'oak', 'cream'],
  frost_cider_seed: ['speckled', 'sky', 'white'],
  ember_stout_seed: ['twin', 'orange', 'dusk'],
  moonmilk_porter_seed: ['curled', 'silver', 'plum'],
  // furniture
  vine_bench_seed: ['curled', 'green', 'oak'],
  gilded_chair_seed: ['capped', 'gold', 'crimson'],
  honey_table_seed: ['flat', 'butter', 'walnut'],
  ember_lamp_seed: ['drop', 'red', 'orange'],
  heartwood_throne_seed: ['heart', 'gold', 'white'],
  hearth_stool_seed: ['flat', 'clay', 'oak'],
  cask_table_seed: ['banded', 'oak', 'rust'],
  trestle_bench_seed: ['striped', 'tan', 'walnut'],
  rug_runner_seed: ['striped', 'crimson', 'sand'],
  candle_stand_seed: ['drop', 'butter', 'clay'],
  banner_stand_seed: ['winged', 'crimson', 'clay'],
  candelabra_seed: ['twin', 'gold', 'rust'],
  wine_rack_seed: ['speckled', 'crimson', 'walnut'],
  hunters_table_seed: ['ridged', 'oak', 'forest'],
  cushion_bench_seed: ['round', 'crimson', 'oak'],
  coat_rack_seed: ['curled', 'oak', 'rust'],
  lord_chair_seed: ['capped', 'crimson', 'cream'],
  feast_table_seed: ['ridged', 'crimson', 'sand'],
  iron_brazier_seed: ['cracked', 'steel', 'orange'],
  // clothes
  mohawk_seed: ['spiky', 'crimson', 'plum'],
  baggy_seed: ['twin', 'tan', 'rust'],
  tunic_seed: ['banded', 'rose', 'navy'],
  flower_crown_seed: ['flower', 'orchid', 'green'],
  belt_seed: ['flat', 'walnut', 'gold'],
  apron_seed: ['round', 'cream', 'sand'],
  braids_seed: ['twin', 'clay', 'rust'],
  tabard_seed: ['banded', 'crimson', 'gold'],
  cloak_seed: ['winged', 'green', 'pine'],
  kilt_seed: ['striped', 'green', 'crimson'],
  wayfarer_cloak_seed: ['winged', 'navy', 'sky'],
  moonweave_seed: ['long', 'silver', 'sky'],
  top_knot_seed: ['capped', 'plum', 'orchid'],
};

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** The shape of a seed: its table line, else one picked by a hash of the id (a seed added later still gets a stable shape). */
export function seedShapeOf(id: string): SeedShape {
  return TABLE[id]?.[0] ?? SEED_SHAPES[hash(id) % SEED_SHAPES.length]!;
}

/** The rank marks of a seed charm: glints (gold or white) and a halo for legendary. */
export function seedRankMarks(rank: Rank): { glints: ('white' | 'gold')[]; halo: boolean } {
  if (rank === 'rare') return { glints: ['white'], halo: false };
  if (rank === 'ultra_rare') return { glints: ['gold', 'white'], halo: false };
  if (rank === 'legendary') return { glints: ['gold', 'gold'], halo: true };
  return { glints: [], halo: false };
}

const lumOf = (c: string): number => {
  const v = new THREE.Color(c);
  return 0.2126 * v.r + 0.7152 * v.g + 0.0722 * v.b;
};
/** One step lighter for the very dark colours, so a seed never sinks into the dark bag slot (iconLuminance.test). */
const LIFT: Readonly<Record<string, string>> = { [C.ink]: C.plum, [C.night]: C.dusk, [C.black]: C.night, [C.pine]: C.forest, [C.walnut]: C.oak, [C.dusk]: C.slate, [C.forest]: C.green };
function bright(c: string, min: number): string {
  let out = c;
  for (let i = 0; i < 3 && lumOf(out) < min && LIFT[out]; i++) out = LIFT[out]!;
  return out;
}

// ---- picture-space helpers (x right, y up, z toward the camera) ----
type P = Part;
const part = (geo: THREE.BufferGeometry, c: string, p: V3 = [0, 0, 0], s?: V3, r?: V3, flat = false): P => ({ geo, c, p, ...(s ? { s } : {}), ...(r ? { r } : {}), flat });
/** The lit cheek (top-left, toward the camera) every seed wears. */
const shine = (x: number, y: number, z: number, k = 1): P => part(sp(0.12 * k), C.white, [x, y, z], [0.75, 1.3, 0.45], [0, 0, 0.5]);
/** A point on the front of an ellipsoid of radii (rx, ry, rz) at picture (x, y), pushed out a little. */
const onFront = (rx: number, ry: number, rz: number, x: number, y: number, out = 0.02): V3 => {
  const k = 1 - (x / rx) ** 2 - (y / ry) ** 2;
  return [x, y, rz * Math.sqrt(Math.max(0, k)) + out];
};

function round(a: string, b: string): P[] {
  return [
    part(sp(0.6), a, [0, 0, 0], [0.95, 0.9, 0.8]),
    // a soft crescent of the second colour around the lower right (the seed's 'smile')
    part(to(0.42, 0.065, PI * 0.75), b, [0.02, 0, 0.36], [1, 1, 0.6], [0, 0, -PI * 0.92]),
    part(sp(0.09), b, onFront(0.57, 0.54, 0.48, 0.1, -0.38, 0)),
    shine(-0.22, 0.22, 0.4),
  ];
}
function drop(a: string, b: string): P[] {
  return lean([
    part(sp(0.52), a, [0, -0.18, 0], [1, 0.95, 0.85]),
    part(co(0.47, 0.75, 24), a, [0, 0.45, 0], [1, 1, 0.85]),
    part(sp(0.17), b, [0.05, -0.32, 0.38], [1.2, 0.8, 0.5]),
    shine(-0.2, 0.05, 0.38),
  ], -0.3);
}
/** Rolls a picture point about z (lean). */
function rot(p: V3, a: number): V3 {
  return [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
}
const lean = (ps: P[], a: number): P[] => ps.map((p) => ({ ...p, p: rot(p.p ?? [0, 0, 0], a), r: [p.r?.[0] ?? 0, p.r?.[1] ?? 0, (p.r?.[2] ?? 0) + a] as V3 }));
/** Thin meridian discs of colour `b` just proud of an upright ellipsoid (ribs, grain, stripes): no lean, they follow the curve. */
function meridians(b: string, yaws: readonly number[], ry: number, out: number, thick = 0.07): P[] {
  return yaws.map((y) => part(sp(0.6), b, [0, 0, 0], [thick, ry, out], [0, y, 0]));
}
function ridged(a: string, b: string): P[] {
  return [part(sp(0.6), a, [0, 0, 0], [0.8, 1.05, 0.74]), ...meridians(b, [-0.95, -0.45, 0, 0.45, 0.95], 1.0, 0.8, 0.08), shine(-0.24, 0.3, 0.4)];
}
function speckled(a: string, b: string): P[] {
  const out: P[] = [part(sp(0.6), a, [0, 0, 0], [0.88, 1, 0.75])];
  const dots: [number, number, number][] = [[0.18, 0.3, 0.08], [-0.05, 0.05, 0.1], [0.28, -0.12, 0.07], [-0.25, -0.22, 0.09], [0.05, -0.38, 0.07], [0.3, 0.12, 0.06], [-0.12, 0.42, 0.06]];
  for (const [x, y, r] of dots) out.push(part(sp(r), b, onFront(0.53, 0.6, 0.45, x, y, -0.01), [1, 1, 0.5]));
  out.push(shine(-0.24, 0.18, 0.4));
  return lean(out, -0.25);
}
function striped(a: string, b: string): P[] {
  // a sunflower-like seed: an egg with a pointed foot and three long stripes
  return [
    part(sp(0.6), a, [0, 0.08, 0], [0.72, 0.98, 0.62]),
    part(co(0.4, 0.5, 24), a, [0, -0.6, 0], [1.05, 1, 0.9], [PI, 0, 0]),
    ...meridians(b, [-0.6, 0, 0.6], 0.88, 0.67, 0.09).map((p) => ({ ...p, p: [0, 0.04, 0] as V3 })),
    shine(-0.2, 0.32, 0.34),
  ];
}
function winged(a: string, b: string): P[] {
  // a samara: a small round seed low-left and a long thin wing sweeping up-right, with veins
  const wing: [number, number][] = [[0, 0], [0.25, 0.15], [0.55, 0.55], [0.75, 1.0], [0.7, 1.25], [0.5, 1.2], [0.25, 0.85], [0.05, 0.4], [-0.08, 0.12]];
  return lean([
    part(ext(wing, 0.05, 0.03), b, [-0.35, -0.6, 0]),
    ...[0.35, 0.6, 0.85].map((t) => part(cy(0.018, 0.018, 0.55, 6), C.white, [-0.35 + 0.15 + t * 0.35, -0.6 + 0.3 + t * 0.55, 0.06], [1, 1, 1], [0, 0, -0.75])),
    part(sp(0.38), a, [-0.38, -0.55, 0.05], [1, 0.9, 0.8]),
    part(sp(0.07), C.white, [-0.5, -0.42, 0.33]),
  ], 0);
}
function curled(a: string, b: string): P[] {
  return [
    part(to(0.38, 0.2, PI * 1.45), a, [0, 0, 0], [1, 1, 0.9], [0, 0, -PI * 0.25]),
    part(sp(0.24), a, rot([0.38, 0, 0], -PI * 0.25), [1, 1, 0.9]),
    part(sp(0.14), b, rot([0.38, 0, 0.05], PI * 1.2), [1, 1, 0.9]),
    part(sp(0.12), b, rot([0.38, 0, 0.14], -PI * 0.25), [1, 1, 0.6]),
    shine(-0.32, 0.2, 0.2, 0.8),
  ];
}
function twin(a: string, b: string): P[] {
  // two seeds grown together at the foot, spread like a V, with a small leaf where they meet
  return [
    part(sp(0.4), a, [-0.3, 0.1, 0], [0.72, 1.1, 0.72], [0, 0, 0.55]),
    part(sp(0.34), a, [0.3, 0.02, -0.05], [0.72, 1.1, 0.72], [0, 0, -0.6]),
    part(sp(0.17), b, [0.02, -0.48, 0.14], [1.5, 0.75, 0.7], [0, 0, 0.3]),
    part(sp(0.12), b, [-0.2, -0.55, 0.1], [1.6, 0.5, 0.5], [0, 0, -0.5]),
    shine(-0.42, 0.32, 0.24, 0.8),
    shine(0.2, 0.2, 0.22, 0.65),
  ];
}
function flat(a: string, b: string): P[] {
  return lean([
    part(sp(0.62), a, [0, 0, 0], [1, 0.88, 0.42]),
    part(to(0.5, 0.055), b, [0, 0, 0.16], [1, 0.88, 1]),
    part(sp(0.14), b, [0.04, -0.02, 0.24], [1, 1, 0.4]),
    shine(-0.28, 0.22, 0.22),
  ], 0.25);
}
function heart(a: string, b: string): P[] {
  return [
    part(sp(0.36), a, [-0.24, 0.14, 0], [1, 1, 0.8]),
    part(sp(0.36), a, [0.24, 0.14, 0], [1, 1, 0.8]),
    part(co(0.52, 0.62, 24), a, [0, -0.32, 0], [1.08, 1, 0.68], [PI, 0, 0]),
    part(ca(0.05, 0.14), b, [0.02, 0.52, 0], undefined, [0, 0, -0.4]),
    part(sp(0.09), b, [0.1, 0.6, 0], [1.6, 0.7, 0.6], [0, 0, 0.4]),
    part(sp(0.1), b, [0.12, -0.12, 0.27], [1, 1, 0.4]),
    shine(-0.28, 0.24, 0.28),
  ];
}
function spiky(a: string, b: string): P[] {
  const out: P[] = [part(sp(0.48), a, [0, 0, 0], [1, 1, 0.85])];
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * PI * 2 + 0.2;
    out.push(part(co(0.09, 0.26, 8), b, [Math.cos(t) * 0.5, Math.sin(t) * 0.5, 0], undefined, [0, 0, t - PI / 2]));
  }
  for (const [x, y] of [[0.12, 0.05], [-0.1, -0.2], [0.2, -0.22]] as const) out.push(part(co(0.07, 0.18, 8), b, onFront(0.46, 0.46, 0.4, x, y, 0.04), undefined, [PI / 2, 0, 0]));
  out.push(shine(-0.2, 0.18, 0.36));
  return out;
}
function capped(a: string, b: string): P[] {
  // a tufted seed: an egg with a fan of three small leaves of the second colour on its crown (chairs, the call bell, the top knot)
  const out: P[] = [part(sp(0.56), a, [0, -0.14, 0], [0.9, 1, 0.84]), part(sp(0.1), b, [0, 0.4, 0.02], [1.3, 0.6, 1])];
  for (const t of [-0.75, 0, 0.75]) out.push(part(sp(0.17), b, [Math.sin(t) * 0.24, 0.5 + Math.cos(t) * 0.2, 0.04], [0.55, 1.3, 0.45], [0, 0, -t]));
  out.push(shine(-0.26, -0.04, 0.42));
  return out;
}
function long(a: string, b: string): P[] {
  return lean([
    part(sp(0.6), a, [0, 0, 0], [0.55, 1.25, 0.5]),
    part(ca(0.035, 0.95), b, [0.04, -0.02, 0.29]),
    part(sp(0.06), b, [0.02, -0.72, 0.1]),
    shine(-0.12, 0.3, 0.26, 0.8),
  ], -0.55);
}
function gem(a: string, b: string): P[] {
  return [
    part(new THREE.OctahedronGeometry(0.62, 0), a, [0, 0, 0], [0.88, 1.05, 0.88], [0, PI / 4, 0], true),
    part(to(0.5, 0.05, PI * 2), b, [0, 0, 0], [1.08, 1, 1.08], [PI / 2 + 0.25, 0, 0]),
    part(new THREE.OctahedronGeometry(0.16, 0), C.white, [-0.16, 0.24, 0.3], [0.8, 1.2, 0.5], [0, 0, 0], true),
  ];
}
function shard(a: string, b: string): P[] {
  return [
    part(new THREE.OctahedronGeometry(0.5, 0), a, [0.08, 0.05, 0], [0.62, 1.6, 0.62], [0, PI / 4, -0.2], true),
    part(new THREE.OctahedronGeometry(0.32, 0), b, [-0.32, -0.3, 0.1], [0.62, 1.4, 0.62], [0, PI / 4, 0.45], true),
    part(new THREE.OctahedronGeometry(0.1, 0), C.white, [-0.02, 0.35, 0.28], [0.7, 1.4, 0.5], [0, 0, -0.2], true),
  ];
}
function banded(a: string, b: string): P[] {
  // two hoops around the front (a cask's hoops, mortar lines, a belt of colour)
  const hoop = (y: number): P => {
    const r = 0.6 * 0.88 * Math.sqrt(1 - (y / 0.62) ** 2) + 0.02;
    return part(to(r, 0.065, PI), b, [0, y, 0], [1, 0.94, 1], [PI / 2, 0, 0]);
  };
  return [part(sp(0.6), a, [0, 0, 0], [0.88, 1.03, 0.85]), hoop(0.24), hoop(-0.24), shine(-0.24, 0.06, 0.44)];
}
function cracked(a: string, b: string): P[] {
  const out: P[] = [part(sp(0.6), a, [0, 0, 0], [0.92, 0.98, 0.8])];
  // a glowing crack zig-zags down the front (cinder, lava glass, brazier, ember)
  const zig: [number, number][] = [[-0.05, 0.5], [0.08, 0.25], [-0.08, 0.05], [0.1, -0.18], [-0.02, -0.42]];
  for (let i = 0; i < zig.length - 1; i++) {
    const [x0, y0] = zig[i]!;
    const [x1, y1] = zig[i + 1]!;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    out.push(part(cy(0.05, 0.05, Math.hypot(x1 - x0, y1 - y0) + 0.06, 6), b, onFront(0.55, 0.59, 0.48, mx, my, -0.02), undefined, [0, 0, Math.atan2(-(x1 - x0), y1 - y0)]));
  }
  out.push(part(cy(0.035, 0.035, 0.22, 6), b, onFront(0.55, 0.59, 0.48, 0.2, 0.08, -0.02), undefined, [0, 0, 1.1]));
  for (const [x, y] of [[0.28, -0.3], [-0.3, 0.15]] as const) out.push(part(sp(0.05), b, onFront(0.55, 0.59, 0.48, x, y, 0)));
  out.push(shine(-0.28, 0.24, 0.38, 0.9));
  return lean(out, 0.2);
}
function flower(a: string, b: string): P[] {
  const out: P[] = [];
  for (let i = 0; i < 5; i++) {
    const t = PI / 2 + (i / 5) * PI * 2;
    out.push(part(sp(0.3), a, [Math.cos(t) * 0.33, Math.sin(t) * 0.33, 0], [0.72, 1, 0.55], [0, 0, t - PI / 2]));
  }
  out.push(part(sp(0.2), b, [0, 0, 0.1], [1, 1, 0.7]), part(sp(0.06), C.white, [-0.06, 0.06, 0.24]));
  return out;
}

const SHAPES: Readonly<Record<SeedShape, (a: string, b: string) => P[]>> = {
  round, drop, ridged, speckled, striped, winged, curled, twin, flat, heart, spiky, capped, long, gem, shard, banded, cracked, flower,
};

/** A 4-point glint facing the camera. */
const glint = (c: string, p: V3, s: number): P => part(ext(star(4, 0.22, 0.055), 0.03, 0.01), c, p, [s, s, 1]);

/** The parts of a seed charm in picture space (tested: every shape builds, rank marks are added). */
export function seedParts(id: string, rank: Rank, colors: readonly string[]): P[] {
  const row = TABLE[id];
  const a = bright(hex(row?.[1] ?? colors[0] ?? 'sand'), 0.06);
  const b = bright(hex(row?.[2] ?? colors[1] ?? colors[0] ?? 'oak'), 0.05);
  const parts = SHAPES[seedShapeOf(id)](a, b);
  const marks = seedRankMarks(rank);
  const spots: V3[] = [[0.6, 0.6, 0.3], [-0.62, -0.5, 0.3]];
  marks.glints.forEach((g, i) => parts.push(glint(g === 'gold' ? C.amber : C.white, spots[i]!, i === 0 ? 1 : 0.7)));
  if (marks.halo) parts.push(part(to(0.82, 0.035), C.amber, [0, 0.02, -0.35]));
  return parts;
}

function sapling(id: string, a: string, b: string): Part[] {
  const out: Part[] = [
    { geo: sp(0.5), c: C.sand, p: [0, -0.62, 0], s: [1, 0.62, 1] },
    { geo: to(0.36, 0.06), c: C.oak, p: [0, -0.42, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.07, 0.1, 0.8, 10), c: b === C.white || b === C.red ? C.walnut : b, p: [0, -0.05, 0] },
  ];
  if (id.startsWith('birch')) out.push({ geo: cy(0.08, 0.11, 0.8, 10), c: C.white, p: [0, -0.05, 0] });
  if (id.startsWith('pine')) {
    out.push({ geo: co(0.56, 0.6, 9), c: a, p: [0, 0.3, 0] }, { geo: co(0.42, 0.5, 9), c: a, p: [0, 0.62, 0] }, { geo: co(0.26, 0.4, 9), c: C.green, p: [0, 0.9, 0] });
  } else if (id.startsWith('willow')) {
    out.push({ geo: cap(0.55, 1), c: a, p: [0, 0.45, 0], s: [1, 0.8, 1] });
    for (let i = 0; i < 7; i++) {
      const t = (i / 7) * PI * 2;
      out.push({ geo: ca(0.08, 0.4), c: i % 2 ? a : b, p: [0.45 * Math.cos(t), 0.32, -0.45 * Math.sin(t)] });
    }
  } else {
    out.push({ geo: sp(0.48), c: a, p: [0, 0.55, 0] }, { geo: sp(0.3), c: a, p: at(0.05, -0.32, 0.4) }, { geo: sp(0.3), c: a, p: at(-0.05, 0.34, 0.45) });
    out.push({ geo: sp(0.16), c: C.lime === a ? C.white : C.lime, p: at(0.3, -0.15, 0.72), s: [1.3, 0.8, 0.6] });
    if (id.startsWith('rowan')) for (const [f, r] of [[0.42, 0.1], [0.38, 0.25], [0.45, -0.12]] as const) out.push({ geo: sp(0.09), c: C.red, p: at(f, r, 0.35) });
  }
  return out;
}

/** The seed charm model for a seed item (not the crop seeds: those are FV4 sacks), or null. */
export function seedPodModel(id: string): THREE.Group | null {
  let m: { icon: unknown; rank: Rank };
  try {
    m = getMaterialType(id as MaterialId) as { icon: unknown; rank: Rank };
  } catch {
    return null;
  }
  const colors = (m.icon as { colors: string[] }).colors;
  let g: THREE.Group;
  if (seedKind(id) === 'sapling') {
    g = meshes(sapling(id, hex(colors[0] ?? 'green'), hex(colors[1] ?? colors[0] ?? 'oak')));
  } else {
    // picture space -> the bake camera: one turn about y (the bake adds its own -0.12)
    const inner = meshes(seedParts(id, m.rank, colors));
    inner.rotation.y = ISO_YAW0 + 0.12;
    g = new THREE.Group();
    g.add(inner);
  }
  g.name = `seed:${id}`;
  return g;
}
