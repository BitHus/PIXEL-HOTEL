// MI-5 MINER'S LODGE (docs/PLAN-MORE-ITEMS-10DEC.md): the 12 workshop pieces that eat ore, bars and coal, each its OWN chunky model in
// the language of models/chunky*.ts and bedchamber.ts (fat rounded parts, few tones per material, light from the top-left, no black
// surfaces). Built facing +z ('down'), centred on the footprint, floor at y = 0; wall pieces have their back on the wall plane (WALL).
// Rank look (owner L19: rare things must LOOK rare):
//   common     rough timber, iron and copper, one warm accent;
//   rare       metal fittings and small motions (ore glint, the winch drum, the canary);
//   ultra rare a light and motion (the framed sampler's glint, the lantern's swing).
// MOVING PARTS are live groups with a rareFinds LiveRecipe (spin / bob / sway / glint, offStill for toggles): models/common.ts keeps them
// dynamic, room/rareFindLife3d.ts moves them (it also takes MINER_LODGE_PIECES). Budget per piece (minerLodge.test.ts): <= 10 calls,
// <= 2,400 triangles.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, iron, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot } from './chunky2.ts';
import type { LiveRecipe } from './rareFinds.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const SKY_TRIM = 'sky'; // rare trim
const ORCHID_TRIM = 'orchid'; // ultra rare trim
const copper = (): THREE.Material => matLook('orange', { rough: 0.35, metal: 0.5 });
const brushed = (): THREE.Material => matLook('gold', { rough: 0.55, metal: 0.4 });
const beatenCopper = (): THREE.Material => matLook('orange', { rough: 0.6, metal: 0.4 });

/** A live group at (x, y, z) with its motion recipe (room/rareFindLife3d.ts). */
function live(p: THREE.Object3D, x: number, y: number, z: number, r: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...r } satisfies LiveRecipe;
  p.add(l);
  return l;
}

/** The seat top of the minecart bench (world units): the avatar sits on it (game/places3d.ts). */
export const MINER_SEAT_TOP: Readonly<Record<string, number>> = { minecart_bench: 0.56 };

/** Two steel rails and wheels under a cart (along x). */
function railsAndWheels(g: THREE.Group, w: number, d: number): void {
  for (const s of [-1, 1]) bx(g, w * 0.96, 0.04, 0.06, iron('steel'), 0, 0, s * d * 0.3, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wh = cy(g, 0.13, 0.13, 0.07, iron('slate'), sx * w * 0.3, 0, 0, 10);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(sx * w * 0.3, 0.17, sz * d * 0.36);
  }
}

// ---- MINECART BENCH (common): a walnut mine cart on rails with iron bands, planked over for a seat, a back plank and a tan sack cushion. ----
function minecartBench(g: THREE.Group, w: number, d: number): void {
  railsAndWheels(g, w, d);
  rb(g, w * 0.86, 0.3, d * 0.66, 'walnut', 0, 0.2, 0, 0.05);
  for (const x of [-w * 0.3, 0, w * 0.3]) bx(g, 0.06, 0.32, d * 0.68, iron('steel'), x, 0.2, 0, 0.01);
  rb(g, w * 0.9, 0.06, d * 0.7, 'oak', 0, 0.5, 0, 0.02);
  for (const x of [-w * 0.22, w * 0.22]) rb(g, w * 0.34, 0.06, d * 0.5, 'tan', x, 0.53, 0.02, 0.03, 2);
  rb(g, w * 0.86, 0.36, 0.08, 'oak', 0, 0.54, -d * 0.3, 0.03);
  bx(g, w * 0.88, 0.04, 0.09, 'orange', 0, 0.8, -d * 0.3, 0.01);
}

// ---- PIT-PROP SHELF (common): two rough pit props with a cap beam, braces, two plank shelves (the top one is the surface at 44 px),
// a few ore lumps and a coil of rope on the lower one. ----
function pitPropShelf(g: THREE.Group, w: number, d: number): void {
  for (const s of [-1, 1]) {
    rb(g, 0.16, 1.36, 0.16, 'oak', s * w * 0.42, 0, -d * 0.2, 0.04);
    rb(g, 0.16, 1.36, 0.16, 'oak', s * w * 0.42, 0, d * 0.22, 0.04);
    rod(g, [s * w * 0.42, 0.12, d * 0.22], [s * w * 0.42, 0.9, -d * 0.2], 0.035, 'walnut');
  }
  rb(g, w * 0.94, 0.08, d * 0.7, 'tan', 0, 0.48, 0, 0.02);
  rb(g, w * 0.96, 0.08, d * 0.74, 'tan', 0, 1.29, 0, 0.02); // the top at 1.375 (44 px)
  sph(g, 0.1, copper(), -w * 0.22, 0.62, 0.05).scale.set(1.2, 0.8, 1);
  sph(g, 0.08, iron('silver'), -w * 0.08, 0.6, -0.05).scale.set(1, 0.8, 1.1);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 5, 12), matLook('tan', { rough: 0.9 }));
  coil.rotation.x = Math.PI / 2;
  coil.position.set(w * 0.24, 0.6, 0);
  g.add(coil);
}

// ---- PICK RACK (common, wall): a walnut board with two pegs, two crossed pickaxes and a hanging coil of rope. ----
function pickRack(g: THREE.Group, w: number): void {
  // the board sits behind the heads and each head rests on its peg
  rb(g, w * 0.9, 0.18, 0.06, 'walnut', 0, 1.02, WALL + 0.03, 0.02);
  for (const s of [-1, 1]) cy(g, 0.03, 0.03, 0.12, 'oak', -s * 0.13, 1.04, WALL + 0.1, 6).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    rod(g, [s * 0.36, 0.2, WALL + 0.12], [-s * 0.18, 1.3, WALL + 0.14], 0.03, 'oak');
    const head = bx(g, 0.5, 0.07, 0.06, iron('steel'), -s * 0.16, 1.18, WALL + 0.15, 0.01);
    head.rotation.z = -s * 0.45;
  }
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 5, 12), matLook('tan', { rough: 0.9 }));
  coil.position.set(0, 0.62, WALL + 0.1);
  g.add(coil);
}

// ---- COAL SCUTTLE (common): a copper scuttle with a sloped lip, a brass handle, heaped coal and a little shovel. ----
function coalScuttle(g: THREE.Group): void {
  cy(g, 0.3, 0.24, 0.48, copper(), 0, 0.04, 0, 14);
  cy(g, 0.25, 0.25, 0.05, iron('slate'), 0, 0, 0, 12);
  bx(g, 0.34, 0.06, 0.22, copper(), 0, 0.46, 0.22, 0.01).rotation.x = -0.35;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 4, 12, Math.PI), brass());
  handle.position.set(0, 0.5, -0.02);
  g.add(handle);
  for (const [x, z, r] of [[0, 0, 0.12], [0.1, 0.08, 0.08], [-0.1, 0.06, 0.09], [0.06, -0.1, 0.08], [-0.08, -0.08, 0.07]] as const) sph(g, r, iron('dusk'), x, 0.5, z).scale.set(1, 0.7, 1);
  rod(g, [0.18, 0.5, -0.12], [0.3, 0.74, -0.2], 0.02, 'oak');
  bx(g, 0.1, 0.02, 0.12, iron('steel'), 0.14, 0.53, -0.08, 0);
}

// ---- ORE CART (rare): copper and iron ore, a glint (live), three brass rivets on the straps. ----
function oreCart(g: THREE.Group, w: number, d: number): void {
  railsAndWheels(g, w, d);
  bx(g, w * 0.9, 0.04, d * 0.74, 'walnut', 0, 0.19, 0, 0.01);
  rb(g, w * 0.86, 0.46, d * 0.68, 'oak', 0, 0.22, 0, 0.05);
  for (const x of [-w * 0.3, 0, w * 0.3]) bx(g, 0.06, 0.48, d * 0.7, iron('steel'), x, 0.22, 0, 0.01);
  bx(g, w * 0.88, 0.05, d * 0.725, 'tan', 0, 0.68, 0, 0.01);
  for (const x of [-w * 0.3, 0, w * 0.3]) dot(g, 0.042, brushed(), x, 0.6, d * 0.35);
  for (const [x, z, r, c] of [[-0.5, 0, 0.2, 'o'], [-0.15, 0.06, 0.24, 'i'], [0.2, -0.05, 0.22, 'o'], [0.52, 0.05, 0.18, 'i'], [0, -0.1, 0.18, 'o']] as const)
    sph(g, r, c === 'o' ? beatenCopper() : iron('silver'), x, 0.72, z).scale.set(1, 0.75, 1);
  const L = live(g, 0, 0.92, 0.18, { glint: [0.5, 3.2] });
  dot(L, 0.04, glow('butter', 2), 0, 0, 0);
}

// POT-BELLY STOVE: a fired-clay stove on a stone plinth. The brass hoop and fired lozenge
// remain visible when the grate is banked. No pan or worktop like the cooking station.
function potBellyStove(g: THREE.Group, w: number): void {
  rb(g, w * 0.86, 0.16, 0.81, 'walnut', 0, 0, 0, 0.055);
  cy(g, 0.343, 0.362, 0.12, 'oak', 0, 0.15, 0, 12);
  sph(g, w * 0.407, 'tan', 0, 0.64, -0.024).scale.set(1, 1.19, 1);
  ring(g, 0.38, 0.039, brushed(), 0, 0.797, -0.024, 16);
  // Splayed shoulders carry a short stack of buff chimney tiles.
  cy(g, 0.265, 0.352, 0.24, 'sand', 0, 0.924, -0.024, 12);
  cy(g, 0.287, 0.296, 0.12, 'oak', 0, 1.1, -0.024, 12);
  rb(g, 0.367, 0.91, 0.351, 'sand', 0, 1.185, -0.045, 0.05);
  rb(g, 0.422, 0.123, 0.4, 'oak', 0, 1.696, -0.045, 0.03);
  rb(g, 0.488, 0.168, 0.466, 'oak', 0, 2.07, -0.045, 0.048);
  cy(g, 0.143, 0.143, 0.024, 'dusk', 0, 2.226, -0.045, 10);
  for (const s of [-1, 1]) {
    bx(g, 0.148, 0.148, 0.023, 'walnut', 0, 1.368, -0.045 + s * 0.18, 0).rotation.z = Math.PI / 4;
    bx(g, 0.071, 0.071, 0.021, brushed(), 0, 1.4065, -0.045 + s * 0.196, 0).rotation.z = Math.PI / 4;
  }
  // A dark unlit coal bed keeps its shape after snuffing. The glow fades per instance.
  const coals = matLook('dusk', { glow: 1.8 }).clone();
  coals.emissive.set(matLook('orange', {}).color);
  rb(g, 0.43, 0.39, 0.135, iron('dusk'), 0, 0.33, 0.341, 0.065);
  rb(g, 0.319, 0.253, 0.035, coals, 0, 0.393, 0.416, 0.016);
  for (const x of [-0.055, 0.055]) bx(g, 0.027, 0.277, 0.038, iron('dusk'), x, 0.38, 0.43, 0);
  disc(g, 0.048, 0.057, brushed(), 0.186, 0.53, 0.425, 8);
  fire(g, 0, 0.5, 0.1, 0.07, 1.2, 3);
}

// ---- DEEP LAMP (rare, on a surface): a copper base with a coal bed, a glass chimney with a flame, a brass cap and ring (toggles). ----
function deepLamp(g: THREE.Group): void {
  cy(g, 0.15, 0.17, 0.08, beatenCopper(), 0, 0, 0, 12);
  cy(g, 0.17, 0.17, 0.02, iron('dusk'), 0, 0.02, 0, 12);
  for (const s of [-1, 1]) dot(g, 0.024, brushed(), s * 0.08, 0.04, 0.145);
  cy(g, 0.1, 0.13, 0.05, iron('dusk'), 0, 0.08, 0, 10);
  cy(g, 0.09, 0.11, 0.34, glass('cream', 0.35), 0, 0.13, 0, 10);
  cy(g, 0.11, 0.08, 0.08, brushed(), 0, 0.47, 0, 10);
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 4, 10), brushed());
  ringM.position.set(0, 0.6, 0);
  g.add(ringM);
  fire(g, 0, 0.18, 0, 0.06, 1.2, 2.6);
}

// ---- SPLIT GEODE (rare, on a surface): a plain grey stone broken open, orchid and cyan crystals inside, a glint that crosses (live,
// stops while switched off). ----
function splitGeode(g: THREE.Group): void {
  cy(g, 0.2, 0.2, 0.03, 'tan', 0, 0, 0, 12);
  for (const s of [-1, 1]) {
    const half = sph(g, 0.25, 'steel', s * 0.13, 0.23, 0);
    half.scale.set(0.55, 0.85, 0.9);
    const inside = sph(g, 0.19, 'plum', s * 0.09, 0.23, 0.05);
    inside.scale.set(0.35, 0.75, 0.7);
  }
  for (const [x, y, h, c] of [[-0.06, 0.14, 0.17, 'orchid'], [0.05, 0.16, 0.15, 'cyan'], [0, 0.25, 0.12, 'orchid'], [0.08, 0.3, 0.1, 'cyan']] as const) {
    const k = new THREE.Mesh(new THREE.ConeGeometry(0.03, h, 5), glow(c, 1.5));
    k.position.set(x, y + h / 2, 0.1);
    g.add(k);
  }
  const L = live(g, 0, 0.36, 0.16, { glint: [0.12, 2.8], offStill: true });
  dot(L, 0.025, glow('white', 2.2), 0, 0, 0);
}

// ---- CANARY CAGE (rare, on a surface): a round brass cage on a walnut foot, a perch with a butter canary that hops (live), a hook on top.
// A tap plays its chirp (use 'music', tunes.json canary_chirp). ----
function canaryCage(g: THREE.Group): void {
  cy(g, 0.2, 0.22, 0.06, 'walnut', 0, 0, 0, 12);
  cy(g, 0.21, 0.21, 0.02, 'tan', 0, 0.06, 0, 12);
  for (const s of [-1, 1]) dot(g, 0.025, brushed(), s * 0.115, 0.048, 0.17);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    rod(g, [Math.cos(a) * 0.18, 0.06, Math.sin(a) * 0.18], [Math.cos(a) * 0.15, 0.74, Math.sin(a) * 0.15], 0.01, brushed(), 4);
  }
  const dome = sph(g, 0.16, brushed(), 0, 0.74, 0);
  dome.scale.set(1, 0.6, 1);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10), brushed());
  hook.position.set(0, 0.9, 0);
  g.add(hook);
  rod(g, [-0.15, 0.32, 0], [0.15, 0.32, 0], 0.012, 'oak', 4);
  const L = live(g, 0, 0.34, 0, { bob: [0.03, 0.9] });
  sph(L, 0.06, 'butter', 0, 0.06, 0).scale.set(1, 1, 1.3);
  sph(L, 0.045, 'butter', 0, 0.13, 0.04);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.04, 4), matLook('orange', {}));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.13, 0.1);
  L.add(beak);
  dot(L, 0.01, 'outline', 0.025, 0.145, 0.075);
}

// ---- WINCH (rare): an oak A-frame on a sill, a rope drum and an iron crank that turn slowly while it is on (live spin, offStill),
// brass pin caps and a walnut foot. ----
function winch(g: THREE.Group, w: number): void {
  rb(g, w * 0.9, 0.1, w * 0.7, 'oak', 0, 0, 0, 0.03);
  bx(g, w * 0.92, 0.03, w * 0.72, 'walnut', 0, 0.02, 0, 0.01);
  for (const s of [-1, 1]) {
    rod(g, [s * w * 0.38, 0.1, -0.22], [s * w * 0.36, 1.0, 0], 0.045, 'oak');
    rod(g, [s * w * 0.38, 0.1, 0.22], [s * w * 0.36, 1.0, 0], 0.045, 'oak');
    sph(g, 0.06, brushed(), s * w * 0.37, 1.0, 0);
    dot(g, 0.04, brushed(), s * w * 0.38, 0.06, w * 0.35);
  }
  rb(g, w * 0.8, 0.08, 0.1, 'oak', 0, 1.26, 0, 0.02);
  for (const s of [-1, 1]) rod(g, [s * w * 0.36, 1.0, 0], [s * w * 0.36, 1.28, 0], 0.035, 'oak');
  // The turning part: a holder rotated so its y axis lies along x; the drum (a y cylinder) and the crank live inside it.
  const holder = new THREE.Group();
  holder.position.set(0, 1.0, 0);
  holder.rotation.z = Math.PI / 2;
  g.add(holder);
  const L = live(holder, 0, 0, 0, { spin: 1.1, offStill: true });
  cy(L, 0.13, 0.13, w * 0.62, 'oak', 0, -w * 0.31, 0, 10);
  cy(L, 0.15, 0.15, w * 0.36, 'tan', 0, -w * 0.18, 0, 10);
  bx(L, 0.04, 0.04, 0.3, iron('steel'), 0, w * 0.31, 0.12, 0);
  rod(L, [0, w * 0.32, 0.26], [0, w * 0.46, 0.26], 0.025, 'walnut');
  // The rope end down to a small bucket on the sill.
  rod(g, [0.05, 0.86, 0.14], [0.05, 0.26, 0.2], 0.018, 'tan', 4);
  cy(g, 0.1, 0.08, 0.18, 'oak', 0.05, 0.1, 0.2, 10);
}

// ---- ORE SAMPLER (ultra rare, wall): a framed walnut board with five niches, every ore of the mine in one (copper, iron, mithril glowing
// cyan, coal, a gold nugget), gilt edging and a glint that crosses the board (live). ----
function oreSampler(g: THREE.Group, w: number): void {
  rb(g, w * 0.94, 0.9, 0.08, 'walnut', 0, 0.28, WALL + 0.04, 0.03);
  for (const y of [0.28, 1.16]) bx(g, w * 0.96, 0.04, 0.09, brushed(), 0, y, WALL + 0.055, 0.01);
  for (const s of [-1, 1]) bx(g, 0.04, 0.84, 0.09, brushed(), s * (w * 0.48 - 0.02), 0.32, WALL + 0.055, 0.01);
  const kinds = [beatenCopper(), iron('silver'), glow('cyan', 1.6), iron('dusk'), brushed()];
  kinds.forEach((m, i) => {
    const x = (i - 2) * w * 0.18;
    rb(g, w * 0.15, 0.36, 0.06, 'oak', x, 0.62, WALL + 0.09, 0.02);
    if (i === 2) disc(g, 0.13, 0.025, brushed(), x, 0.8, WALL + 0.13, 8);
    sph(g, 0.09, m, x, 0.8, WALL + 0.15).scale.set(1.1, 0.85, 0.8);
    bx(g, w * 0.1, 0.05, 0.02, brushed(), x, 0.42, WALL + 0.085, 0);
  });
  const L = live(g, 0, 0.82, WALL + 0.24, { glint: [w * 0.4, 4] });
  dot(L, 0.035, glow('white', 2.2), 0, 0, 0);
}

// ---- MITHRIL LANTERN (ultra rare, wall): an iron bracket, a silver lantern with a cold cyan heart that swings a little (live), an
// orchid band, a toggle light. ----
function mithrilLantern(g: THREE.Group): void {
  rb(g, 0.14, 0.24, 0.05, iron('slate'), 0, 0.98, WALL + 0.03, 0.02);
  rod(g, [0, 1.12, WALL + 0.05], [0, 1.12, WALL + 0.34], 0.025, iron('slate'));
  sph(g, 0.03, brass(), 0, 1.12, WALL + 0.36);
  const L = live(g, 0, 1.1, WALL + 0.32, { sway: [0.08, 0.35] });
  rod(L, [0, 0, 0], [0, -0.14, 0], 0.012, iron('steel'), 4);
  cy(L, 0.04, 0.1, 0.08, matLook('silver', { rough: 0.3, metal: 0.6 }), 0, -0.22, 0, 8);
  cy(L, 0.09, 0.09, 0.26, glass('cyan', 0.35), 0, -0.48, 0, 8);
  sph(L, 0.06, glow('cyan', 2), 0, -0.35, 0).scale.set(1, 1.4, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    bx(L, 0.02, 0.28, 0.02, matLook('silver', { rough: 0.3, metal: 0.6 }), Math.cos(a) * 0.09, -0.49, Math.sin(a) * 0.09, 0);
  }
  cy(L, 0.1, 0.1, 0.04, ORCHID_TRIM, 0, -0.52, 0, 8);
  cy(L, 0.08, 0.06, 0.06, matLook('silver', { rough: 0.3, metal: 0.6 }), 0, -0.58, 0, 8);
}

/** The 12 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const MINER_LODGE_MODELS: Record<string, Build> = {
  minecart_bench: minecartBench,
  pit_prop_shelf: pitPropShelf,
  pick_rack: (g, w) => pickRack(g, w),
  coal_scuttle: (g) => coalScuttle(g),
  ore_cart: oreCart,
  pot_belly_stove: (g, w) => potBellyStove(g, w),
  deep_lamp: (g) => deepLamp(g),
  split_geode: (g) => splitGeode(g),
  canary_cage: (g) => canaryCage(g),
  winch: (g, w) => winch(g, w),
  ore_sampler: (g, w) => oreSampler(g, w),
  mithril_lantern: (g) => mithrilLantern(g),
};
