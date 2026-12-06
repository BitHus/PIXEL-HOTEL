// F10 CATALOG TILE ICONS (ROADMAP F10, icon audit 4 Dec): the catalog hub's big tiles (Furniture, Floors & walls, Blocks, Seeds, Hats,
// First buys) get ONE baked cover each, in the same chunky rounded family as the pack covers (fx/packCharms3d.ts): one key light
// top-left, no outline, Endesga colours, a small scene that says the category. Baked square with ?set=hub (node e2e/tools/icon-bake.mjs
// --set=hub <port>, art-src only); e2e/tools/pack-cover-compose.mjs --hub puts each on the 4:5 cover (256 x 320) with a soft glow in the
// tile's colour: client/src/assets/ui/shop/hub_<tile id>.png (ui/shopArt.ts hubCoverUrl; a missing file keeps the goods pictures).
import { C, cy, ext, line, rb, sp, star, to, xf, type Part, type Shape } from './charmGeo.ts';
import type { BakeItem } from './iconBakeList.ts';

const PI = Math.PI;
const LEAF: readonly [number, number][] = [[0, 0], [0.16, 0.08], [0.26, 0.24], [0.18, 0.36], [0, 0.4], [-0.08, 0.24], [-0.06, 0.08]];

// ---- FURNITURE: a ladder-back chair beside a round table with a candle and a mug ----
function furniture(): Part[] {
  const out: Part[] = [
    // the round table (right, behind)
    { geo: cy(0.56, 0.56, 0.1, 32), c: C.oak, p: [0.38, 0.02, -0.25] },
    { geo: cy(0.56, 0.56, 0.03, 32), c: C.sand, p: [0.38, 0.08, -0.25] },
    { geo: cy(0.09, 0.12, 0.92, 12), c: C.walnut, p: [0.38, -0.47, -0.25] },
    { geo: cy(0.34, 0.38, 0.08, 20), c: C.walnut, p: [0.38, -0.92, -0.25] },
    // a candle and a mug on it
    { geo: cy(0.07, 0.07, 0.3, 12), c: C.cream, p: [0.56, 0.26, -0.42] },
    { geo: sp(0.06), c: C.amber, p: [0.56, 0.47, -0.42], s: [1, 1.6, 1] },
    { geo: sp(0.035), c: C.butter, p: [0.56, 0.45, -0.38], s: [1, 1.4, 1] },
    { geo: cy(0.13, 0.12, 0.24, 16), c: C.slate, p: [0.24, 0.22, -0.1] },
    { geo: cy(0.12, 0.12, 0.04, 16), c: C.cream, p: [0.24, 0.35, -0.1] },
    { geo: to(0.07, 0.025), c: C.slate, p: [0.39, 0.22, -0.1] },
    // the chair (left, in front): seat, four legs, ladder back with two rails, a red cushion
    { geo: rb(0.72, 0.1, 0.66, 0.04), c: C.oak, p: [-0.4, -0.3, 0.25] },
    { geo: rb(0.6, 0.08, 0.54, 0.05), c: C.red, p: [-0.4, -0.21, 0.27] },
    ...([[-0.7, 0.54], [-0.1, 0.54], [-0.7, -0.04], [-0.1, -0.04]] as const).map(([x, z]): Part => ({ geo: rb(0.09, 0.64, 0.09, 0.03), c: C.walnut, p: [x, -0.66, z] })),
    { geo: rb(0.09, 0.9, 0.09, 0.03), c: C.walnut, p: [-0.7, 0.2, -0.04] },
    { geo: rb(0.09, 0.9, 0.09, 0.03), c: C.walnut, p: [-0.1, 0.2, -0.04] },
    { geo: rb(0.64, 0.12, 0.08, 0.03), c: C.oak, p: [-0.4, 0.58, -0.04] },
    { geo: rb(0.64, 0.1, 0.07, 0.03), c: C.oak, p: [-0.4, 0.3, -0.04] },
    { geo: rb(0.64, 0.1, 0.07, 0.03), c: C.oak, p: [-0.4, 0.05, -0.04] },
    { geo: sp(0.06), c: C.amber, p: [-0.7, 0.68, -0.04] },
    { geo: sp(0.06), c: C.amber, p: [-0.1, 0.68, -0.04] },
  ];
  return out;
}

// ---- FLOORS & WALLS: a room corner: plank floor, a brick back wall with a window, a little rug ----
function styles(): Part[] {
  const out: Part[] = [];
  // the floor: five planks
  for (let i = 0; i < 5; i++) out.push({ geo: rb(1.7, 0.12, 0.32, 0.03), c: i % 2 ? C.oak : C.sand, p: [0, -0.86, -0.62 + i * 0.33] });
  // the back wall: brick rows (offset), cream mortar behind
  out.push({ geo: rb(1.72, 1.28, 0.16, 0.03), c: C.tan, p: [0, -0.12, -0.84] });
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < 4; k++) {
      const x = -0.64 + k * 0.42 + (r % 2 ? 0.21 : 0);
      if (x > 0.72) continue;
      const lit = (r + k) % 3 === 0;
      out.push({ geo: rb(0.38, 0.17, 0.08, 0.03), c: lit ? C.clay : C.rust, p: [x, -0.68 + r * 0.21, -0.74] });
    }
  }
  // a window in the wall: frame, panes, glow
  out.push(
    { geo: rb(0.56, 0.6, 0.1, 0.04), c: C.walnut, p: [0.3, 0.12, -0.68] },
    { geo: rb(0.44, 0.48, 0.06, 0.02), c: C.butter, p: [0.3, 0.12, -0.64] },
    { geo: rb(0.05, 0.48, 0.08, 0.02), c: C.walnut, p: [0.3, 0.12, -0.6] },
    { geo: rb(0.44, 0.05, 0.08, 0.02), c: C.walnut, p: [0.3, 0.12, -0.6] },
  );
  // a red rug with a cream border on the planks
  out.push(
    { geo: rb(0.9, 0.04, 0.64, 0.02), c: C.cream, p: [-0.2, -0.78, 0.18] },
    { geo: rb(0.78, 0.05, 0.52, 0.02), c: C.red, p: [-0.2, -0.77, 0.18] },
    { geo: rb(0.5, 0.06, 0.12, 0.02), c: C.amber, p: [-0.2, -0.76, 0.18] },
  );
  // a paint roller in front: the "style" you buy
  out.push(
    { geo: cy(0.14, 0.14, 0.5, 20), c: C.sky, p: [0.44, -0.64, 0.5], r: [0, 0, PI / 2] },
    ...line(0.2, -0.64, 0.1, -0.4, 0.03, C.silver, 0.5),
    { geo: cy(0.06, 0.06, 0.22, 10), c: C.walnut, p: [0.1, -0.3, 0.5] },
  );
  return out;
}

// ---- BLOCKS: three chunky cubes, two on the ground and one on top (grass, stone, planks), a pickaxe leaning on them ----
function cube(x: number, y: number, z: number, side: string, top: string, mark?: string): Part[] {
  const out: Part[] = [
    { geo: rb(0.72, 0.72, 0.72, 0.08), c: side, p: [x, y, z] },
    { geo: rb(0.74, 0.14, 0.74, 0.06), c: top, p: [x, y + 0.31, z] },
  ];
  if (mark) out.push({ geo: rb(0.3, 0.06, 0.04, 0.02), c: mark, p: [x - 0.1, y - 0.05, z + 0.37] }, { geo: rb(0.22, 0.06, 0.04, 0.02), c: mark, p: [x + 0.14, y - 0.2, z + 0.37] });
  return out;
}
function blocks(): Part[] {
  return [
    ...cube(-0.38, -0.62, 0.1, C.walnut, C.lime, C.oak),
    ...cube(0.38, -0.62, -0.05, C.steel, C.silver, C.slate),
    ...cube(0, 0.12, -0.02, C.oak, C.sand, C.walnut),
    // the planks cube gets plank lines on top
    { geo: rb(0.74, 0.02, 0.04, 0.01), c: C.walnut, p: [0, 0.46, -0.12] },
    { geo: rb(0.74, 0.02, 0.04, 0.01), c: C.walnut, p: [0, 0.46, 0.1] },
    // a few grass tufts on the grass cube
    { geo: sp(0.08), c: C.green, p: [-0.56, -0.25, 0.34], s: [1, 1.4, 1] },
    { geo: sp(0.07), c: C.green, p: [-0.24, -0.25, 0.4], s: [1, 1.4, 1] },
    // a pickaxe leaning on the right
    ...line(0.82, -0.98, 0.66, 0.02, 0.045, C.oak, 0.42),
    { geo: ext([[-0.42, 0.04], [0, 0.1], [0.42, 0.04], [0.36, -0.04], [0, 0.0], [-0.36, -0.04]], 0.08, 0.02), c: C.silver, p: [0.66, 0.04, 0.42], r: [0, 0, -0.2] },
  ];
}

// ---- SEEDS: a clay pot with a sprout, three different seeds in front (a bean, an acorn, a round block seed) ----
function sprout(x: number, y: number, z: number, h: number, lean: number): Part[] {
  return [
    { geo: cy(0.04, 0.05, h, 8), c: C.green, p: [x, y + h / 2, z], r: [0, 0, lean] },
    { geo: ext(xf(LEAF, 1.1), 0.05, 0.02), c: C.lime, p: [x - 0.2 - lean * h, y + h - 0.02, z], r: [0, 0, 0.5] },
    { geo: ext(xf(LEAF, 0.95), 0.05, 0.02), c: C.green, p: [x + 0.16 - lean * h, y + h + 0.04, z], r: [0, 0, -0.55] },
  ];
}
function seeds(): Part[] {
  return [
    // the pot
    { geo: cy(0.5, 0.36, 0.6, 28), c: C.clay, p: [0, -0.42, -0.1] },
    { geo: cy(0.56, 0.56, 0.14, 28), c: C.rust, p: [0, -0.08, -0.1] },
    { geo: cy(0.46, 0.46, 0.04, 24), c: C.walnut, p: [0, 0.0, -0.1] },
    { geo: sp(0.14), c: C.sand, p: [-0.26, -0.36, 0.34], s: [0.6, 1.5, 0.4] },
    ...sprout(0.02, 0.0, -0.1, 0.62, 0.1),
    // three seeds in front on the ground
    { geo: sp(0.17), c: C.oak, p: [-0.62, -0.84, 0.42], s: [1.4, 0.8, 0.9], r: [0, 0, 0.3] },
    { geo: sp(0.05), c: C.cream, p: [-0.68, -0.78, 0.55] },
    { geo: sp(0.16), c: C.sand, p: [0.58, -0.84, 0.46], s: [1, 1.2, 1] },
    { geo: sp(0.16), c: C.walnut, p: [0.58, -0.71, 0.46], s: [1.05, 0.5, 1.05] },
    { geo: sp(0.14), c: C.sky, p: [0.06, -0.9, 0.62] },
    { geo: rb(0.16, 0.16, 0.16, 0.04), c: C.steel, p: [0.2, -0.92, 0.72], r: [0, 0.5, 0] },
  ];
}

// ---- HATS: three hats side by side: a red wool cap with a bobble (back left), a tall walnut tavern hat with a gold band and a red
// feather (the hero, middle), a small gold crown in front on the right ----
const FEATHER: readonly [number, number][] = [[0, -0.34], [0.09, -0.14], [0.1, 0.1], [0.05, 0.3], [0, 0.4], [-0.07, 0.22], [-0.08, -0.02], [-0.04, -0.22]];
function hats(): Part[] {
  const out: Part[] = [
    // wool cap (back left)
    { geo: sp(0.36), c: C.red, p: [-0.6, -0.5, -0.4], s: [1, 0.85, 1] },
    { geo: cy(0.38, 0.38, 0.14, 28), c: C.wine, p: [-0.6, -0.62, -0.4] },
    { geo: sp(0.12), c: C.cream, p: [-0.6, -0.12, -0.4] },
    // tavern hat (middle): wide brim tipped a little, tall crown, gold band, a red feather
    { geo: cy(0.78, 0.78, 0.07, 36), c: C.walnut, p: [0.02, -0.56, 0.02], r: [0.12, 0, -0.06] },
    { geo: to(0.76, 0.04), c: C.oak, p: [0.02, -0.53, 0.02], r: [PI / 2 + 0.12, 0, -0.06] },
    { geo: cy(0.34, 0.44, 0.62, 28), c: C.walnut, p: [0.0, -0.22, 0.0], r: [0.12, 0, -0.06] },
    { geo: cy(0.3, 0.3, 0.06, 24), c: C.oak, p: [-0.02, 0.09, -0.02], r: [0.12, 0, -0.06] },
    { geo: cy(0.43, 0.45, 0.12, 28), c: C.amber, p: [0.01, -0.42, 0.0], r: [0.12, 0, -0.06] },
    { geo: rb(0.14, 0.14, 0.06, 0.03), c: C.butter, p: [0.04, -0.41, 0.46] },
    { geo: ext(FEATHER, 0.05, 0.02), c: C.red, p: [-0.38, 0.0, 0.1], r: [0, 0, 0.5], s: [1.2, 1.5, 1] },
    { geo: ext(xf(FEATHER, 0.6), 0.04, 0.015), c: C.rose, p: [-0.32, -0.04, 0.14], r: [0, 0, 0.4], s: [1.2, 1.5, 1] },
    // gold crown (front right)
    { geo: cy(0.28, 0.26, 0.2, 28), c: C.amber, p: [0.58, -0.78, 0.5] },
    { geo: to(0.28, 0.035), c: C.butter, p: [0.58, -0.68, 0.5], r: [PI / 2, 0, 0] },
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + PI / 2;
    out.push({ geo: sp(0.065), c: C.butter, p: [0.58 + Math.cos(a) * 0.25, -0.53, 0.5 + Math.sin(a) * 0.25] });
    out.push({ geo: cy(0.02, 0.07, 0.16, 6), c: C.amber, p: [0.58 + Math.cos(a) * 0.25, -0.61, 0.5 + Math.sin(a) * 0.25] });
  }
  out.push({ geo: sp(0.06), c: C.red, p: [0.58, -0.78, 0.78], s: [1, 1.2, 0.6] });
  return out;
}

// ---- FIRST BUYS: a bar stool with a foaming mug on it, a little ribbon tag with a star (a good first buy) ----
function firstBuys(): Part[] {
  return [
    { geo: cy(0.46, 0.46, 0.14, 28), c: C.oak, p: [0, 0.0, 0] },
    { geo: cy(0.46, 0.46, 0.03, 28), c: C.sand, p: [0, 0.07, 0] },
    ...([[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]] as const).map(([x, z]): Part => ({ geo: cy(0.05, 0.06, 1.0, 10), c: C.walnut, p: [x * 1.15, -0.5, z * 1.15], r: [z * 0.2, 0, -x * 0.2] })),
    { geo: to(0.36, 0.035), c: C.walnut, p: [0, -0.62, 0], r: [PI / 2, 0, 0] },
    // the mug: amber ale in a slate tankard, white foam over the rim, a handle
    { geo: cy(0.25, 0.23, 0.5, 24), c: C.slate, p: [-0.04, 0.33, 0.04] },
    { geo: cy(0.26, 0.26, 0.06, 24), c: C.steel, p: [-0.04, 0.12, 0.04] },
    { geo: cy(0.26, 0.26, 0.06, 24), c: C.steel, p: [-0.04, 0.52, 0.04] },
    { geo: to(0.14, 0.05), c: C.slate, p: [0.26, 0.34, 0.04] },
    { geo: sp(0.24), c: C.white, p: [-0.04, 0.6, 0.04], s: [1.1, 0.55, 1.1] },
    { geo: sp(0.12), c: C.white, p: [0.12, 0.62, 0.12] },
    { geo: sp(0.08), c: C.cream, p: [-0.14, 0.42, 0.28], s: [0.7, 1.8, 0.5] },
    // the tag: a star on a cream card, tied with a red ribbon to the stool
    { geo: rb(0.36, 0.42, 0.05, 0.04), c: C.cream, p: [0.44, -0.28, 0.42], r: [0, 0, 0.2] },
    { geo: ext(star(5, 0.13, 0.055), 0.04, 0.015), c: C.amber, p: [0.45, -0.28, 0.46], r: [0, 0, 0.2] },
    ...line(0.36, -0.04, 0.34, 0.0, 0.025, C.red, 0.42),
  ];
}

/** The hub tile cover subjects (ids prefixed hb_), keyed by shopHub.json tile id. */
export const HUB_COVER_TILES = ['furniture', 'styles', 'blocks', 'seeds', 'hats', 'first_buys'] as const;
export const HUB_SHAPES: Readonly<Record<string, Shape>> = {
  hb_furniture: { pose: 'stand', turn: 0.55, parts: () => furniture() },
  hb_styles: { pose: 'stand', turn: 0.62, parts: () => styles() },
  hb_blocks: { pose: 'stand', turn: 0.5, parts: () => blocks() },
  hb_seeds: { pose: 'stand', turn: 0.5, parts: () => seeds() },
  hb_hats: { pose: 'stand', turn: 0.5, parts: () => hats() },
  hb_first_buys: { pose: 'stand', turn: 0.5, parts: () => firstBuys() },
};
/** Square subject bake size (px), as the pack covers. */
const SUBJECT = 320;
const NONE = { d: C.walnut, m: C.oak, l: C.sand };
/** The bake list of ?set=hub (art-src only; pack-cover-compose.mjs --hub ships the covers). */
export const HUB_BAKE: readonly BakeItem[] = HUB_COVER_TILES.map((id) => ({ out: `ui/shop/hub_${id}.png`, shape: `hb_${id}`, ramp: NONE, size: SUBJECT, group: 'action' as const }));
