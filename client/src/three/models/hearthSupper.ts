// MI-15 HEARTH SUPPER (18 Dec): the 8 winter-supper tavern pieces, each its OWN chunky model in the language of models/gardenBarn.ts and
// bardsCorner.ts (fat rounded parts, few tones per material, light from the top-left, no black surfaces).
// Built facing +z ('down'), centred on the footprint, floor (or the surface) at y = 0; wall pieces have their back on the wall plane (WALL).
// Rank look (owner L19: rare things must LOOK rare):
//   common     oak, walnut, cream and one food colour (log basket, spice rack, herb swag, cheese board);
//   rare       a gilded or copper part and metal trim + a small motion (a glint runs over the pewter plates, steam curls from the kettle
//              spout, the mulled wine bubbles while the cauldron is lit);
//   ultra rare the ember punch bowl: a glass bowl on a gilded foot full of ember punch, orange slices that turn slowly on top,
//              two glints and a warm light row.
// MOVING PARTS are live groups with a rareFinds LiveRecipe: models/common.ts keeps them dynamic, room/rareFindLife3d.ts moves them (it also
// takes HEARTH_SUPPER_PIECES). Budget per piece (hearthSupper.test.ts): <= 10 calls, <= 2,400 triangles.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { brass, bx, cy, glass, glow, iron, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot } from './chunky2.ts';
import { Craft } from './craft.ts';
import { hook, hungMug, rackEnd, spiceRack, standingPlate } from './fittings.ts';
import { planks } from './homeCraft.ts';
import type { LiveRecipe } from './rareFinds.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const wicker = (): THREE.Material => matLook('sand', { rough: 0.95 });
const copper = (): THREE.Material => matLook('orange', { rough: 0.35, metal: 0.5 });
const pewter = (): THREE.Material => matLook('silver', { rough: 0.45, metal: 0.4 });

/** A live group at (x, y, z) with its motion recipe (room/rareFindLife3d.ts). */
function live(p: THREE.Object3D, x: number, y: number, z: number, r: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...r } satisfies LiveRecipe;
  p.add(l);
  return l;
}

// ---- LOG BASKET (common): a round wicker basket with two rope handles, split oak and walnut logs standing up out of it, one birch log. ----
function logBasket(g: THREE.Group): void {
  cy(g, 0.36, 0.3, 0.42, wicker(), 0, 0, 0, 14);
  for (const y of [0.12, 0.28]) ring(g, 0.345, 0.018, 'oak', 0, y, 0, 14);
  ring(g, 0.365, 0.025, 'oak', 0, 0.41, 0, 14);
  for (const s of [-1, 1]) {
    const h = ring(g, 0.07, 0.016, 'tan', s * 0.36, 0.38, 0, 8);
    h.rotation.x = 0;
    h.rotation.y = Math.PI / 2;
  }
  const logs: [number, number, number, number, string][] = [[-0.14, -0.08, 0.3, 0.1, 'oak'], [0.1, -0.1, 0.25, -0.12, 'walnut'], [0.02, 0.12, 0.32, 0.05, 'oak'], [-0.16, 0.1, 0.22, -0.2, 'cream'], [0.17, 0.08, 0.27, 0.18, 'walnut']];
  for (const [x, z, h, tilt, c] of logs) {
    const l = cy(g, 0.075, 0.08, h, c === 'cream' ? matLook('cream', { rough: 0.9 }) : (c as 'oak' | 'walnut'), x, 0.3, z, 7);
    l.rotation.z = tilt;
    cy(g, 0.065, 0.065, 0.01, 'sand', x - Math.sin(tilt) * h, 0.3 + Math.cos(tilt) * h + 0.005 - 0.01 / 2, z, 7);
  }
}

// ---- HERB SWAG (common, wall): a walnut pole on two pegs with five bundles of drying herbs hanging head down (green, sage, lavender),
// tied with sand twine, and a cream ribbon looped round the middle. ----
function herbSwag(g: THREE.Group, w: number): void {
  rod(g, [-w * 0.44, 1.42, WALL + 0.1], [w * 0.44, 1.42, WALL + 0.1], 0.03, 'walnut', 7);
  for (const s of [-1, 1]) bx(g, 0.05, 0.05, 0.12, 'oak', s * w * 0.4, 1.4, WALL + 0.05, 0.01);
  const herbs = ['green', 'forest', 'orchid', 'green', 'forest'] as const;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * w * 0.19;
    const len = 0.36 + (i % 2) * 0.08;
    rod(g, [x, 1.42, WALL + 0.1], [x, 1.32, WALL + 0.12], 0.012, 'sand', 4);
    const b = cy(g, 0.03, 0.09, len, herbs[i]!, x, 1.32 - len, WALL + 0.12, 7);
    b.rotation.z = (i - 2) * 0.05;
    cy(g, 0.034, 0.034, 0.04, 'sand', x, 1.29, WALL + 0.12, 6);
  }
  bx(g, 0.1, 0.12, 0.03, 'cream', 0, 1.36, WALL + 0.14, 0.01);
}

// ---- CHEESE BOARD (common, on a surface): a round oak board with a handle, a butter cheese wheel with a wedge cut out (the cut face
// paler) with a smaller orange wheel stacked on it, the wedge lying beside it, three dark grapes and a little knife. ----
function cheeseBoard(g: THREE.Group): void {
  cy(g, 0.34, 0.34, 0.05, 'oak', 0, 0, 0, 16);
  bx(g, 0.16, 0.04, 0.09, 'oak', 0.38, 0.005, 0, 0.015);
  cy(g, 0.17, 0.17, 0.16, 'butter', -0.06, 0.05, -0.04, 14);
  cy(g, 0.11, 0.11, 0.12, 'orange', -0.08, 0.21, -0.06, 12); // a smaller red-rind wheel stacked on top
  bx(g, 0.16, 0.15, 0.02, 'cream', -0.06, 0.055, 0.1, 0.005).rotation.y = 0.5;
  const wedge = bx(g, 0.16, 0.1, 0.09, 'butter', 0.16, 0.05, 0.12, 0.01);
  wedge.rotation.y = -0.4;
  for (const [x, z] of [[0.16, -0.14], [0.2, -0.08], [0.12, -0.1]] as const) dot(g, 0.035, 'plum', x, 0.085, z);
  bx(g, 0.2, 0.012, 0.03, iron('steel'), -0.12, 0.06, 0.22, 0).rotation.y = 0.3;
}

// ---- PEWTER PLATE RACK (rare, wall): a walnut rack with curled ends (models/fittings.ts), three pewter plates standing behind a gilded rail,
// two pewter tankards on hooks under it, a glint that runs over the plates (live). ----
function pewterRack(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const k = w * 0.42;
  for (const s of [-1, 1]) rackEnd(c, s * k, 0.72, WALL, 0.22, 0.58, [0.17], 'walnut', 0.09);
  planks(c, k * 2 - 0.08, 0.36, 0, 0.93, WALL + 0.02, 4, ['chestnut', 'walnut'], 0.035);
  c.board(w * 0.93, 0.07, 0.23, 'chestnut', 0, 0.86, WALL + 0.12, { edge: 0.02 });
  for (const x of [-0.31, 0, 0.31]) standingPlate(c, x, 0.93, WALL + 0.1, 0.17, 'pewter', 'steel');
  c.board(k * 2 - 0.08, 0.07, 0.04, 'walnut', 0, 0.79, WALL + 0.03, { edge: 0 });
  for (const s of [-1, 1]) {
    hook(c, s * 0.24, 0.86, WALL + 0.03);
    hungMug(c, s * 0.24, 0.71, WALL + 0.185, 'pewter', 0.88, 0.5);
  }
  c.finish(g);
  bx(g, k * 2 - 0.09, 0.03, 0.03, iron('gold'), 0, 0.99, WALL + 0.205, 0);
  for (const s of [-1, 1]) bx(g, 0.03, 0.08, 0.03, iron('steel'), s * 0.155, 0.925, WALL + 0.2, 0);
  const L = live(g, 0, 1.12, WALL + 0.17, { glint: [w * 0.34, 3.4] });
  dot(L, 0.03, glow('white', 2.2), 0, 0, 0);
}

// ---- COPPER KETTLE (rare, on a surface): an iron trivet, a round hammered copper kettle with a brass lid knob and a curved spout,
// an oak-wrapped handle; a puff of steam curls up from the spout (live). ----
function copperKettle(g: THREE.Group): void {
  ring(g, 0.2, 0.018, iron('steel'), 0, 0.05, 0, 8).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    rod(g, [Math.cos(a) * 0.2, 0.05, Math.sin(a) * 0.2], [Math.cos(a) * 0.22, 0.016, Math.sin(a) * 0.22], 0.015, iron('steel'), 4);
  }
  const body = sph(g, 0.2, copper(), 0, 0.24, 0);
  body.scale.set(1, 0.85, 1);
  cy(g, 0.1, 0.13, 0.05, copper(), 0, 0.38, 0, 8);
  dot(g, 0.035, iron('gold'), 0, 0.45, 0);
  cy(g, 0.205, 0.201, 0.024, iron('gold'), 0, 0.188, 0, 10).rotation.y = Math.PI / 10;
  rod(g, [0.15, 0.22, 0], [0.3, 0.36, 0], 0.03, copper(), 5); // the spout
  rod(g, [-0.12, 0.38, 0], [0, 0.55, 0], 0.016, iron('steel'), 4);
  rod(g, [0, 0.55, 0], [0.12, 0.38, 0], 0.016, iron('steel'), 4);
  cy(g, 0.025, 0.025, 0.12, 'oak', -0.06, 0.52, 0, 6).rotation.z = Math.PI / 2;
  const S = live(g, 0.32, 0.4, 0, { bob: [0.05, 0.5], sway: [0.25, 0.4] });
  dot(S, 0.04, glow('white', 0.6), 0, 0.02, 0);
  dot(S, 0.03, glow('white', 0.5), 0.03, 0.08, 0);
}

// ---- MULLING CAULDRON (rare, toggle, light): a round iron cauldron on three short legs over a ring of stones with glowing embers,
// dark red mulled wine inside, orange slices and a cinnamon stick, a copper ladle hooked on the rim; while lit the wine BUBBLES (live,
// rests when off). ----
function mullingCauldron(g: THREE.Group): void {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    dot(g, 0.07, iron('slate'), Math.cos(a) * 0.32, 0.075, Math.sin(a) * 0.32);
  }
  for (const [x, z] of [[-0.08, 0.04], [0.08, -0.02], [0, 0.1]] as const) dot(g, 0.06, glow('orange', 1.6), x, 0.065, z);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    rod(g, [Math.cos(a) * 0.22, 0.036, Math.sin(a) * 0.22], [Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2], 0.035, iron('slate'), 5);
  }
  const pot = sph(g, 0.34, iron('slate'), 0, 0.56, 0);
  pot.scale.set(1, 0.85, 1);
  ring(g, 0.3, 0.035, iron('steel'), 0, 0.82, 0, 16).rotation.x = Math.PI / 2;
  cy(g, 0.28, 0.28, 0.02, 'crimson', 0, 0.8 - 0.02 / 2, 0, 16);
  for (const [x, z] of [[-0.1, 0.06], [0.09, -0.08]] as const) {
    cy(g, 0.06, 0.06, 0.02, 'orange', x, 0.815 - 0.02 / 2, z, 10);
  }
  cy(g, 0.015, 0.015, 0.16, 'rust', 0.04, 0.73, 0.1, 5).rotation.z = Math.PI / 2;
  rod(g, [0.26, 0.82, 0.06], [0.42, 1.08, 0.08], 0.018, copper(), 5); // the ladle handle
  sph(g, 0.05, copper(), 0.2, 0.8, 0.05);
  // the bubbles (live, rest while the cauldron is off)
  const B = live(g, 0, 0.82, 0, { bob: [0.03, 1.2], offStill: true });
  for (const [x, z, r] of [[-0.05, -0.05, 0.03], [0.07, 0.04, 0.025], [-0.12, 0.1, 0.02]] as const) dot(B, r, glow('red', 0.8), x, 0, z);
}

// ---- EMBER PUNCH BOWL (ultra rare, on a surface, toggle, light): a gilded foot and stem holding a wide glass bowl full of ember
// punch, orange slices that turn slowly on top (live spin), a gold ladle. No light of its own (owner 24 Dec). ----
function emberPunchBowl(g: THREE.Group): void {
  cy(g, 0.16, 0.2, 0.04, brass(), 0, 0, 0, 14);
  cy(g, 0.04, 0.05, 0.14, brass(), 0, 0.04, 0, 10);
  sph(g, 0.06, brass(), 0, 0.18, 0);
  const bowl = sph(g, 0.3, glass('white', 0.22), 0, 0.36, 0);
  bowl.scale.set(1, 0.6, 1);
  const punch = sph(g, 0.26, 'orange', 0, 0.33, 0);
  punch.scale.set(1, 0.5, 1);
  cy(g, 0.25, 0.25, 0.015, 'gold', 0, 0.43 - 0.015 / 2, 0, 16);
  ring(g, 0.3, 0.02, brass(), 0, 0.46, 0, 18).rotation.x = Math.PI / 2;
  rod(g, [0.12, 0.42, 0.05], [0.33, 0.62, 0.1], 0.016, brass(), 5); // the gold ladle
  sph(g, 0.045, brass(), 0.12, 0.43, 0.05);
  const S = live(g, 0, 0.445, 0, { spin: 0.35 });
  for (const [x, z] of [[-0.12, 0.05], [0.1, -0.1], [0.02, 0.14]] as const) {
    cy(S, 0.055, 0.055, 0.015, 'orange', x, 0 - 0.015 / 2, z, 10);
    cy(S, 0.04, 0.04, 0.015, 'butter', x, 0.008 - 0.015 / 2, z, 10);
  }
}

/** The 8 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const HEARTH_SUPPER_MODELS: Record<string, Build> = {
  log_basket: (g) => logBasket(g),
  spice_rack: (g, w) => spiceRack(g, w),
  herb_swag: (g, w) => herbSwag(g, w),
  cheese_board: (g) => cheeseBoard(g),
  pewter_rack: (g, w) => pewterRack(g, w),
  copper_kettle: (g) => copperKettle(g),
  mulling_cauldron: (g) => mullingCauldron(g),
  ember_punch_bowl: (g) => emberPunchBowl(g),
};
