// PACK COVERS R2 (artist 4 Dec, owner: 'the pictures in the Packs cards are all messed up'): the four pack covers as BAKED CHARMS,
// the same chunky rounded matte family as the HUD R13-R15 icons (fx/hudCharms3d.ts): one key light top-left, no outline, Endesga colours.
// Baked square by the dev page with ?set=packs (node e2e/tools/icon-bake.mjs --set=packs <port>) to art-src only; then
// e2e/tools/pack-cover-compose.mjs puts each subject on the fixed 4:5 cover (256 x 320 = 2x the 128 x 160 card well) with a soft glow in
// the pack's colour and writes client/src/assets/ui/shop/pack_<id>.png. Never squeezed: the subject keeps its square, the cover its 4:5.
import * as THREE from 'three';
import type { Rank } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { C, arc, cy, ext, line, rb, sp, star, to, xf, type Part, type Shape } from './charmGeo.ts';
import { seedPipModel } from './seedPodCharms3d.ts';
import type { BakeItem } from './iconBakeList.ts';

// ---- RARE CLOTHES: a fancy plum coat on a brass hanger rising out of a velvet-lined chest, a feathered hat on the hook, two sparkles ----
const COAT: readonly [number, number][] = [
  [-0.2, 0.62], [-0.6, 0.5], [-0.8, -0.18], [-0.58, -0.24], [-0.48, 0.2], [-0.54, -0.62],
  [0.54, -0.62], [0.48, 0.2], [0.58, -0.24], [0.8, -0.18], [0.6, 0.5], [0.2, 0.62],
];
const VEE: readonly [number, number][] = [[-0.2, 0.6], [0, 0.12], [0.2, 0.6]];
const LAPEL_L: readonly [number, number][] = [[-0.22, 0.6], [-0.34, 0.5], [-0.06, 0.06], [0, 0.12]];
const LAPEL_R: readonly [number, number][] = [[0.22, 0.6], [0, 0.12], [0.06, 0.06], [0.34, 0.5]];
const FEATHER: readonly [number, number][] = [[0, -0.34], [0.09, -0.14], [0.1, 0.1], [0.05, 0.3], [0, 0.4], [-0.07, 0.22], [-0.08, -0.02], [-0.04, -0.22]];
function rareClothes(): Part[] {
  const out: Part[] = [
    // the chest: walnut body, velvet lining on top, brass corners and a brass lock plate
    { geo: rb(1.5, 0.56, 0.9, 0.12), c: C.walnut, p: [0, -0.74, 0.12] },
    { geo: rb(1.56, 0.12, 0.96, 0.05), c: C.oak, p: [0, -0.44, 0.12] },
    { geo: rb(1.32, 0.06, 0.74, 0.03), c: C.wine, p: [0, -0.37, 0.12] },
    { geo: rb(0.26, 0.22, 0.08, 0.04), c: C.amber, p: [0, -0.7, 0.58] },
    { geo: sp(0.045), c: C.walnut, p: [0, -0.72, 0.63] },
    ...[-0.72, 0.72].map((x): Part => ({ geo: rb(0.14, 0.6, 0.14, 0.05), c: C.amber, p: [x, -0.74, 0.55] })),
    // the hanger: brass hook and a wooden bar across the shoulders
    { geo: to(0.12, 0.035, Math.PI * 1.3), c: C.amber, p: [0, 0.86, -0.02], r: [0, 0, -0.2] },
    { geo: cy(0.035, 0.035, 0.14, 8), c: C.amber, p: [0, 0.71, -0.02] },
    ...line(-0.62, 0.52, 0, 0.66, 0.05, C.oak, -0.04),
    ...line(0, 0.66, 0.62, 0.52, 0.05, C.oak, -0.04),
    // the coat, its cream shirt vee, wine lapels with gold edge, three gold buttons, a gold hem
    { geo: ext(COAT, 0.26, 0.08), c: C.plum, p: [0, 0, 0.0] },
    { geo: ext(VEE, 0.06, 0.02), c: C.cream, p: [0, 0, 0.14] },
    { geo: ext(LAPEL_L, 0.06, 0.02), c: C.orchid, p: [0, 0, 0.17] },
    { geo: ext(LAPEL_R, 0.06, 0.02), c: C.orchid, p: [0, 0, 0.17] },
    ...[-0.04, -0.22, -0.4].map((y): Part => ({ geo: sp(0.055), c: C.butter, p: [0, y, 0.19], s: [1, 1, 0.6] })),
    { geo: rb(1.08, 0.08, 0.24, 0.03), c: C.amber, p: [0, -0.3, 0.02] },
    ...[-0.69, 0.69].map((x): Part => ({ geo: rb(0.26, 0.1, 0.32, 0.04), c: C.amber, p: [x, -0.2, 0.0] })),
    // the hat on the hook (F10: it was plainer than the rest): a big plumed cavalier hat at a jaunty tilt: wide wine brim with a gold
    // edge, a rounded crown, a gold band with a red gem in a gold setting, a tall cream plume and an orchid one sweeping back
    { geo: cy(0.5, 0.5, 0.06, 32), c: C.wine, p: [-0.3, 0.86, 0.08], r: [0.22, 0, 0.3] },
    { geo: to(0.5, 0.03), c: C.amber, p: [-0.3, 0.87, 0.08], r: [Math.PI / 2 + 0.22, 0, 0.3] },
    { geo: cy(0.22, 0.28, 0.24, 28), c: C.wine, p: [-0.35, 0.99, 0.06], r: [0.22, 0, 0.3] },
    { geo: sp(0.22), c: C.wine, p: [-0.4, 1.1, 0.03], s: [1, 0.55, 1] },
    { geo: cy(0.285, 0.29, 0.08, 28), c: C.amber, p: [-0.33, 0.93, 0.07], r: [0.22, 0, 0.3] },
    { geo: rb(0.13, 0.13, 0.06, 0.03), c: C.butter, p: [-0.27, 0.92, 0.36], r: [0, 0, 0.3] },
    { geo: sp(0.05), c: C.red, p: [-0.27, 0.92, 0.4] },
    { geo: ext(FEATHER, 0.05, 0.02), c: C.cream, p: [-0.62, 1.2, 0.0], r: [0, 0, 0.6], s: [1.4, 1.5, 1] },
    { geo: ext(xf(FEATHER, 0.75), 0.04, 0.015), c: C.orchid, p: [-0.52, 1.16, 0.06], r: [0, 0, 0.4], s: [1.3, 1.4, 1] },
    // sparkles (rare): one big star upper right, one small lower left
    { geo: ext(star(4, 0.17, 0.05), 0.05, 0.02), c: C.butter, p: [0.86, 0.66, 0.2] },
    { geo: ext(star(4, 0.11, 0.035), 0.04, 0.015), c: C.white, p: [-0.88, 0.32, 0.2] },
  ];
  return out;
}

// ---- COMMON CLOTHES: a plain sky tunic with cream laces on a wooden hanger, over a stack of two folded shirts tied with twine ----
const TUNIC: readonly [number, number][] = [
  [-0.18, 0.56], [-0.58, 0.44], [-0.82, 0.02], [-0.6, -0.06], [-0.46, 0.18], [-0.46, -0.56],
  [0.46, -0.56], [0.46, 0.18], [0.6, -0.06], [0.82, 0.02], [0.58, 0.44], [0.18, 0.56],
];
function folded(y: number, c: string, lip: string, dx: number, ry: number): Part[] {
  return [
    { geo: rb(1.3, 0.26, 0.9, 0.12), c, p: [dx, y, 0.2], r: [0, ry, 0] },
    // the folded front edge: a rounder, lighter roll along the front
    { geo: rb(1.26, 0.16, 0.2, 0.08), c: lip, p: [dx, y + 0.02, 0.6], r: [0, ry, 0] },
  ];
}
function commonClothes(): Part[] {
  return [
    // the hanger and the tunic on it, behind the stack
    { geo: to(0.12, 0.035, Math.PI * 1.3), c: C.silver, p: [0, 0.86, -0.3], r: [0, 0, -0.2] },
    { geo: cy(0.035, 0.035, 0.14, 8), c: C.steel, p: [0, 0.71, -0.3] },
    ...line(-0.62, 0.5, 0, 0.66, 0.05, C.oak, -0.34),
    ...line(0, 0.66, 0.62, 0.5, 0.05, C.oak, -0.34),
    { geo: ext(TUNIC, 0.2, 0.07), c: C.sky, p: [0, 0.06, -0.3] },
    { geo: rb(0.96, 0.1, 0.26, 0.04), c: C.navy, p: [0, -0.46, -0.3] },
    ...[-0.72, 0.72].map((x): Part => ({ geo: rb(0.2, 0.08, 0.26, 0.03), c: C.navy, p: [x, 0.04, -0.3], r: [0, 0, x < 0 ? -0.35 : 0.35] })),
    // the round neck and its cream lacing
    { geo: sp(0.2), c: C.navy, p: [0, 0.56, -0.16], s: [1.3, 0.55, 0.3] },
    { geo: rb(0.1, 0.36, 0.04, 0.02), c: C.navy, p: [0, 0.36, -0.17] },
    ...line(-0.09, 0.46, 0.09, 0.34, 0.03, C.cream, -0.13),
    ...line(0.09, 0.46, -0.09, 0.34, 0.03, C.cream, -0.13),
    ...line(-0.09, 0.34, 0.09, 0.22, 0.03, C.cream, -0.13),
    ...line(0.09, 0.34, -0.09, 0.22, 0.03, C.cream, -0.13),
    // the folded stack in front, tied with twine
    ...folded(-0.78, C.forest, C.green, 0, 0),
    ...folded(-0.5, C.tan, C.cream, -0.04, 0.07),
    { geo: rb(0.08, 0.64, 0.96, 0.03), c: C.sand, p: [0.32, -0.64, 0.2] },
    { geo: sp(0.08), c: C.sand, p: [0.32, -0.33, 0.58], s: [1.2, 0.8, 1] },
  ];
}

// ---- RANDOM BLOCKS: a slatted wooden crate heaped with mixed coloured cubes, one cube tumbled out in front ----
function cube(x: number, y: number, z: number, c: string, top: string | null, ry: number, s = 0.46): Part[] {
  const out: Part[] = [{ geo: rb(s, s, s, 0.07), c, p: [x, y, z], r: [0, ry, 0] }];
  if (top) out.push({ geo: rb(s + 0.03, s * 0.32, s + 0.03, 0.06), c: top, p: [x, y + s * 0.36, z], r: [0, ry, 0] });
  return out;
}
/** Rare packs share the silver trim: a red wax seal with a star on the front, and two sparkles. */
function rareSeal(y: number, z: number): Part[] {
  return [
    { geo: cy(0.2, 0.2, 0.07, 24), c: C.wine, p: [0, y, z], r: [Math.PI / 2, 0, 0] },
    { geo: ext(star(5, 0.12, 0.055), 0.03, 0.012), c: C.rose, p: [0, y, z + 0.05] },
    { geo: ext(star(4, 0.17, 0.05), 0.05, 0.02), c: C.white, p: [0.92, 0.6, 0.2] },
    { geo: ext(star(4, 0.11, 0.035), 0.04, 0.015), c: C.white, p: [-0.9, 0.36, 0.2] },
  ];
}
// ---- RARE BLOCKS (R21-PACK-1): the same crate in dark wood with silver bands, a wax seal, and only rare-looking blocks in the heap ----
function rareBlocks(): Part[] {
  const out: Part[] = [
    { geo: rb(1.56, 0.82, 1.12, 0.1), c: C.walnut, p: [0, -0.56, 0] },
    { geo: rb(1.36, 0.05, 0.92, 0.02), c: C.black, p: [0, -0.15, 0] },
  ];
  for (const y of [-0.84, -0.26]) out.push({ geo: rb(1.62, 0.14, 1.18, 0.05), c: C.silver, p: [0, y, 0] });
  for (const x of [-0.74, 0.74]) out.push({ geo: rb(0.18, 0.9, 0.18, 0.05), c: C.steel, p: [x, -0.56, 0.52] });
  for (const x of [-0.74, 0.74]) for (const y of [-0.84, -0.26]) out.push({ geo: sp(0.05), c: C.white, p: [x, y, 0.64] });
  out.push(
    // the heap: marble, frost brick, mossy stone, lantern, quartz
    ...cube(-0.42, 0.06, 0.1, C.white, null, 0.2),
    ...cube(0.06, 0.02, 0.22, C.sky, C.cyan, -0.15),
    ...cube(0.48, 0.08, 0.05, C.slate, C.green, 0.3),
    ...cube(-0.16, 0.42, -0.08, C.amber, C.butter, -0.35),
    ...cube(0.3, 0.46, -0.12, C.orchid, C.rose, 0.15),
    ...rareSeal(-0.55, 0.58),
  );
  return out;
}
function randomBlocks(): Part[] {
  const out: Part[] = [
    { geo: rb(1.56, 0.82, 1.12, 0.1), c: C.oak, p: [0, -0.56, 0] },
    { geo: rb(1.36, 0.05, 0.92, 0.02), c: C.ink, p: [0, -0.15, 0] },
  ];
  // front slats and corner posts
  for (const y of [-0.78, -0.5, -0.26]) out.push({ geo: rb(1.5, 0.14, 0.06, 0.03), c: C.sand, p: [0, y, 0.57] });
  for (const x of [-0.74, 0.74]) out.push({ geo: rb(0.16, 0.88, 0.16, 0.05), c: C.walnut, p: [x, -0.56, 0.52] });
  out.push(
    // the heap: grass, stone, brick, sky, gold, rose
    ...cube(-0.42, 0.06, 0.1, C.oak, C.green, 0.2),
    ...cube(0.06, 0.02, 0.22, C.steel, null, -0.15),
    ...cube(0.48, 0.08, 0.05, C.rust, null, 0.3),
    ...cube(-0.16, 0.42, -0.08, C.sky, null, -0.35),
    ...cube(0.3, 0.46, -0.12, C.amber, null, 0.15),
    // a tumbled rose cube in front right
    ...cube(0.88, -0.82, 0.7, C.orchid, C.rose, 0.5, 0.4),
  );
  return out;
}

// ---- BLOCK SEEDS PACK (9 Dec: the pack holds block seeds only): a round oak bowl heaped with the new SEED PIPS (fx/seedPip3d.ts), each
// in its own two colours and pattern, one pip spilled in front. The bowl is plain parts; the pips are real pip models (PACK_EXTRAS),
// so the cover shows exactly the seeds the pack gives. ----
const BOWL: readonly [number, number][] = [[0, -0.62], [0.52, -0.62], [0.74, -0.52], [0.88, -0.3], [0.94, -0.1], [0.9, -0.06], [0.82, -0.24], [0.66, -0.44], [0, -0.5]];
function blockSeeds(rare = false): Part[] {
  const [bowl, rim, hoop] = rare ? [C.slate, C.silver, C.silver] : [C.oak, C.walnut, C.sand];
  const out: Part[] = [
    { geo: new THREE.LatheGeometry(BOWL.map(([r, y]) => new THREE.Vector2(r, y)), 32), c: bowl, p: [0, -0.3, 0] },
    // the rim band and the dark inside under the heap
    { geo: to(0.9, 0.05), c: rim, p: [0, -0.38, 0], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.82, 0.82, 0.04, 32), c: C.walnut, p: [0, -0.42, 0] },
    // two wood grain hoops on the front of the bowl
    { geo: to(0.86, 0.018, Math.PI), c: hoop, p: [0, -0.56, 0.0], r: [Math.PI / 2 + 0.02, 0, 0] },
    { geo: to(0.7, 0.018, Math.PI), c: hoop, p: [0, -0.76, 0.0], r: [Math.PI / 2 + 0.02, 0, 0] },
    // three little feet
    ...[0.6, 2.7, 4.8].map((a): Part => ({ geo: sp(0.1), c: C.walnut, p: [Math.cos(a) * 0.4, -0.94, Math.sin(a) * 0.4], s: [1, 0.6, 1] })),
    // soil crumbs and a dropped leaf on the ground in front
    ...([[0.72, 0.68], [0.56, 0.86], [0.92, 0.5]] as const).map(([x, z]): Part => ({ geo: sp(0.06), c: C.walnut, p: [x, -0.96, z], s: [1.2, 0.6, 1] })),
    { geo: sp(0.12), c: C.lime, p: [-0.7, -0.98, 0.62], s: [1, 0.25, 0.55], r: [0, 0.6, 0] },
    ...(rare ? rareSeal(-0.68, 0.88) : []),
  ];
  return out;
}
/** The pips in and by the bowl: [seed id, rank, x, y, z, scale, roll]. */
const PIPS: readonly [string, Rank, number, number, number, number, number][] = [
  ['stone_seed', 'common', -0.42, -0.06, -0.28, 0.46, 0.25],
  ['brick_seed', 'common', 0.06, 0.0, -0.42, 0.46, -0.1],
  ['glass_seed', 'rare', 0.48, -0.06, -0.24, 0.46, -0.3],
  ['dirt_seed', 'common', -0.56, -0.18, 0.28, 0.46, 0.35],
  ['lava_glass_seed', 'common', -0.1, -0.14, 0.32, 0.48, 0.05],
  ['frost_brick_seed', 'common', 0.42, -0.18, 0.34, 0.46, -0.35],
  ['quartz_seed', 'common', -0.02, 0.32, -0.08, 0.5, -0.05],
  ['planks_seed', 'common', 0.86, -0.86, 0.66, 0.4, -1.1],
];
/** R21-PACK-1 the Rare Seeds pack: only the seeds it can give (three rare, one ultra rare on top). */
const RARE_PIPS: typeof PIPS = [
  ['glass_seed', 'rare', -0.42, -0.06, -0.28, 0.46, 0.25],
  ['mossy_stone_seed', 'rare', 0.06, 0.0, -0.42, 0.46, -0.1],
  ['lantern_block_seed', 'rare', 0.48, -0.06, -0.24, 0.46, -0.3],
  ['lantern_block_seed', 'rare', -0.56, -0.18, 0.28, 0.46, 0.35],
  ['glass_seed', 'rare', -0.1, -0.14, 0.32, 0.48, 0.05],
  ['mossy_stone_seed', 'rare', 0.42, -0.18, 0.34, 0.46, -0.35],
  ['cinder_block_seed', 'ultra_rare', -0.02, 0.34, -0.08, 0.56, -0.05],
];
function blockSeedsPips(turn: number, pips: typeof PIPS = PIPS): THREE.Object3D {
  const g = new THREE.Group();
  for (const [id, rank, x, y, z, s, roll] of pips) {
    const pip = seedPipModel(id, rank);
    pip.scale.setScalar(s);
    pip.position.set(x, y, z);
    // each pip faces the camera (the cover turns the whole subject by `turn`)
    pip.rotation.set(0, ISO_YAW0 - turn, roll);
    g.add(pip);
  }
  return g;
}

/** The pack cover subjects (ids prefixed pk_). 'stand' with a small turn: the front reads, the top and one side show. */
export const PACK_SHAPES: Readonly<Record<string, Shape>> = {
  pk_rare_clothes: { pose: 'stand', turn: 0.8, parts: () => rareClothes() },
  pk_common_clothes: { pose: 'stand', turn: 0.8, parts: () => commonClothes() },
  pk_random_blocks: { pose: 'stand', turn: 0.5, parts: () => randomBlocks() },
  pk_rare_blocks: { pose: 'stand', turn: 0.5, parts: () => rareBlocks() },
  pk_rare_seeds: { pose: 'stand', turn: 0.5, parts: () => blockSeeds(true) },
  pk_basic_seeds: { pose: 'stand', turn: 0.5, parts: () => blockSeeds() },
};

/** Real models added to a cover's parts by the bake (fx/iconBake.ts), given the subject's turn: the Block Seeds pack's pips. */
export const PACK_EXTRAS: Readonly<Record<string, (turn: number) => THREE.Object3D>> = {
  pk_basic_seeds: (turn) => blockSeedsPips(turn - 0.12),
  pk_rare_seeds: (turn) => blockSeedsPips(turn - 0.12, RARE_PIPS),
};

/** Square subject bake size (px): baked a bit bigger than the cover, then trimmed and fitted DOWN (never up) by pack-cover-compose.mjs. */
export const PACK_SUBJECT_SIZE = 320;
const NONE = { d: C.walnut, m: C.oak, l: C.sand };
/** The bake list of ?set=packs (art-src only; pack-cover-compose.mjs ships the covers). */
export const PACK_BAKE: readonly BakeItem[] = (['random_blocks', 'rare_blocks', 'basic_seeds', 'rare_seeds', 'common_clothes', 'rare_clothes'] as const).map((id) => ({
  out: `ui/shop/pack_${id}.png`,
  shape: `pk_${id}`,
  ramp: NONE,
  size: PACK_SUBJECT_SIZE,
  group: 'action' as const,
}));
