// MI-7 FISHER'S REST (docs/PLAN-MORE-ITEMS-10DEC.md): the 12 workshop pieces that give the lake's flotsam a use (driftwood, old boot,
// shell, glass bottle, pearl), each its OWN chunky model in the language of models/minerLodge.ts and bedchamber.ts (fat rounded parts, few
// tones per material, light from the top-left, no black surfaces). Built facing +z ('down'), centred on the footprint, floor at y = 0;
// wall pieces have their back on the wall plane (WALL). The hammock lies along z like the beds (head at -z).
// Rank look (owner L19: rare things must LOOK rare):
//   common     driftwood, rope and tarred oak, one sea-blue or green accent; the shell chime sways;
//   rare       a gilded part and a trim + a small motion (the boat's name plate glints, the hammock swings, the ship rocks, the tide hand turns);
//   ultra rare that + a light (data light row) + an orchid trim + MOTION (two glints cross the mother-of-pearl top, the inlay pearl breathes).
// MOVING PARTS are live groups with a rareFinds LiveRecipe: models/common.ts keeps them dynamic, room/rareFindLife3d.ts moves them (it also
// takes FISHERS_REST_PIECES). Budget per piece (fishersRest.test.ts): <= 10 calls, <= 2,400 triangles.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { brass, bx, cy, glass, glow, iron, ring, rod, type Build, type C } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot, ex } from './chunky2.ts';
import * as racks from './racks.ts';
import type { LiveRecipe } from './rareFinds.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const SKY_TRIM = 'sky'; // rare trim
const ORCHID_TRIM = 'orchid'; // ultra rare trim
const drift = (): THREE.Material => matLook('tan', { rough: 0.95 }); // sun-bleached driftwood
const rope = (): THREE.Material => matLook('sand', { rough: 0.95 });
const brushedBrass = (): THREE.Material => matLook('gold', { rough: 0.55, metal: 0.4 });

/** A live group at (x, y, z) with its motion recipe (room/rareFindLife3d.ts). */
function live(p: THREE.Object3D, x: number, y: number, z: number, r: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...r } satisfies LiveRecipe;
  p.add(l);
  return l;
}

/** The seat top of the rope stool (world units): the avatar sits on it (game/places3d.ts). */
export const FISHER_SEAT_TOP: Readonly<Record<string, number>> = { rope_stool: 0.52 };
/** The net top of the hammock (world units): the avatar lies on it (game/places3d.ts, like models/bedchamber.ts BED_TOP). */
export const FISHER_LIE_TOP: Readonly<Record<string, number>> = { net_hammock: 0.62 };

/** A small scallop shell: a flattened half ball with three ribs, facing +z. */
function scallop(p: THREE.Object3D, r: number, c: C, x: number, y: number, z: number): void {
  const s = sph(p, r, c, x, y, z);
  s.scale.set(1, 0.85, 0.4);
  for (const a of [-0.45, 0, 0.45]) {
    const rib = bx(p, 0.012, r * 1.5, 0.012, 'cream', x + Math.sin(a) * r * 0.35, y - r * 0.75, z + r * 0.38, 0);
    rib.rotation.z = -a;
  }
}

// ---- ROD RACK, SMOKE RACK, BOAT SHELF: racks.ts (24 Dec). ----

// ---- ROPE STOOL (common): a fat coil of rope three turns high, a driftwood lid with a sand cushion knot on top (seat top 0.52). ----
function ropeStool(g: THREE.Group, w: number): void {
  for (let i = 0; i < 4; i++) ring(g, w * 0.28 - (i % 2) * 0.02, 0.07, rope(), 0, 0.07 + i * 0.1, 0, 14);
  cy(g, w * 0.25, w * 0.25, 0.36, 'oak', 0, 0.02, 0, 12);
  cy(g, w * 0.34, w * 0.34, 0.06, drift(), 0, 0.42, 0, 14);
  cy(g, w * 0.3, w * 0.32, 0.05, 'cream', 0, 0.48, 0, 14);
  sph(g, 0.05, rope(), 0, 0.53, 0).scale.set(1, 0.6, 1);
  // A loose end of rope dropping to the floor.
  rod(g, [w * 0.3, 0.38, 0.1], [w * 0.4, 0.04, 0.22], 0.04, rope(), 5);
}

// ---- BUOY LAMP (common, on a surface): a green glass float in a rope net on a driftwood foot, a butter flame inside (toggles). ----
function buoyLamp(g: THREE.Group): void {
  cy(g, 0.15, 0.17, 0.09, drift(), 0, 0, 0, 12);
  const ball = sph(g, 0.22, glass('green', 0.55), 0, 0.3, 0);
  ball.scale.set(1, 0.95, 1);
  for (let i = 0; i < 4; i++) {
    const m = ring(g, 0.215, 0.01, rope(), 0, 0.3, 0, 14);
    m.rotation.set(0, (i / 4) * Math.PI, 0);
  }
  ring(g, 0.2, 0.012, rope(), 0, 0.3, 0, 14);
  sph(g, 0.07, glow('lime', 1.6), 0, 0.28, 0).scale.set(1, 1.3, 1);
  cy(g, 0.05, 0.06, 0.08, iron('steel'), 0, 0.5, 0, 8);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 4, 10), rope());
  loop.position.set(0, 0.63, 0);
  g.add(loop);
}

// ---- BOOT PLANTER (common, on a surface): the old boot finally has a use: a walnut boot full of soil, a green sprout and a lime leaf. ----
function bootPlanter(g: THREE.Group): void {
  rb(g, 0.34, 0.12, 0.2, 'walnut', 0.06, 0, 0.02, 0.05); // the foot
  rb(g, 0.2, 0.44, 0.2, 'walnut', -0.06, 0, -0.02, 0.05); // the leg
  bx(g, 0.36, 0.03, 0.22, iron('dusk'), 0.06, 0, 0.02, 0.01); // the sole
  bx(g, 0.22, 0.04, 0.22, 'oak', -0.06, 0.42, -0.02, 0.01); // the folded cuff
  bx(g, 0.16, 0.025, 0.16, 'rust', -0.06, 0.445, -0.02, 0); // soil
  for (const [x, z] of [[0.02, 0.1], [0.1, 0.1], [0.16, 0.06]] as const) dot(g, 0.012, 'tan', x, 0.08, z); // lace holes
  rod(g, [-0.06, 0.44, -0.02], [-0.04, 0.7, 0], 0.014, 'forest', 4);
  for (const [rx, x, y] of [[0.6, -0.1, 0.6], [-0.6, 0.02, 0.66], [0.3, -0.06, 0.72]] as const) {
    const leaf = sph(g, 0.06, rx > 0 ? 'green' : 'lime', x, y, 0);
    leaf.scale.set(1.4, 0.4, 0.8);
    leaf.rotation.z = rx;
  }
}

// ---- BAIT BARREL (common): a tarred oak half barrel with steel hoops, a lid pushed aside, silver fish heads and a scoop. ----
function baitBarrel(g: THREE.Group, w: number): void {
  cy(g, w * 0.34, w * 0.3, 0.86, 'oak', 0, 0, 0, 12);
  for (const y of [0.12, 0.72]) cy(g, w * 0.355, w * 0.355, 0.05, iron('steel'), 0, y, 0, 12);
  cy(g, w * 0.3, w * 0.3, 0.02, 'pine', 0, 0.85, 0, 12); // dark water
  for (const [x, z, r] of [[-0.06, 0.04, 0.4], [0.07, -0.05, -0.6], [0, 0.1, 1.2]] as const) {
    const f = sph(g, 0.05, iron('silver'), x, 0.88, z);
    f.scale.set(1.8, 0.6, 0.8);
    f.rotation.y = r;
  }
  const lid = cy(g, w * 0.3, w * 0.3, 0.05, drift(), w * 0.16, 0.92, -w * 0.08, 12);
  lid.rotation.z = 0.35;
  rod(g, [-w * 0.18, 0.7, -0.05], [-w * 0.3, 1.05, -0.12], 0.02, 'walnut', 5);
}

function smokeRack(g: THREE.Group, w: number, d: number): void {
  racks.smokeRack(g, w, d);
  sph(g, 0.08, glow('orange', 1.2), 0, 0.1, 0).scale.set(1.5, 0.4, 1.5);
}

// ---- SHELL CHIME (common, wall): a driftwood bar on a hook, five strings of shells that sway in the draught (live), a tap plays a chime. ----
function shellChime(g: THREE.Group, w: number): void {
  rod(g, [0, 1.25, WALL + 0.03], [0, 1.25, WALL + 0.2], 0.02, iron('steel'), 5);
  const L = live(g, 0, 1.2, WALL + 0.2, { sway: [0.07, 0.45] });
  rod(L, [-w * 0.42, -0.06, 0], [w * 0.42, -0.06, 0], 0.035, drift(), 6);
  rod(L, [0, 0, 0], [0, -0.06, 0], 0.008, rope(), 4);
  const cols = ['rose', 'cream', 'tan', 'cream', 'rose'] as const;
  cols.forEach((c, i) => {
    const x = (i - 2) * w * 0.2;
    const len = 0.5 + (i % 2) * 0.18;
    rod(L, [x, -0.06, 0], [x, -0.06 - len, 0], 0.006, rope(), 4);
    scallop(L, 0.06, c, x, -0.1 - len * 0.45, 0.02);
    scallop(L, 0.07, cols[(i + 2) % 5]!, x, -0.1 - len, 0.02);
  });
}

// ---- BOAT SHELF (rare): half a clinker boat on its end (racks.ts), a gilded rail under the lowest shelf that glints (live). ----
function boatShelf(g: THREE.Group, w: number, d: number): void {
  racks.boatShelf(g, w, d, 1.69);
  const z = d * 0.27 + 0.04;
  // The painted strake: a sky band round the hull; a pewter rowlock on each gunwale.
  const half = (p: number, q: number): [number, number][] => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 7) * Math.PI) * p, Math.sin((i / 7) * Math.PI) * q]);
  const strake = ex(g, [...half(w * 0.42 + 0.03, d * 0.68 + 0.03), ...half(w * 0.42 - 0.03, d * 0.68 - 0.03).reverse()], 0.17, 'sky', 0, 1.205, d * 0.27, 0.018);
  strake.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) {
    const x = s * (w * 0.42 - 0.035);
    cy(g, 0.035, 0.035, 0.06, iron('steel'), x, 0.93, z + 0.045, 8).rotation.x = Math.PI / 2;
    ring(g, 0.05, 0.016, iron('steel'), x, 0.96, z + 0.09, 8);
  }
  rb(g, w * 0.72, 0.05, 0.05, brushedBrass(), 0, 0.585, z - 0.06, 0.02);
  const L = live(g, 0, 0.62, z - 0.02, { glint: [w * 0.14, 3.4] });
  dot(L, 0.03, glow('white', 2.2), 0, 0, 0);
}

// ---- NET HAMMOCK (rare, lie): two driftwood posts on feet at the ends, a rope line, a sand net slung between them that swings gently
// (live sway along its length), a cream pillow at the head (-z), a sky trim on the feet; the net top is FISHER_LIE_TOP. ----
function netHammock(g: THREE.Group, w: number, d: number): void {
  for (const s of [-1, 1]) {
    rb(g, w * 0.8, 0.08, 0.3, drift(), 0, 0, s * d * 0.44, 0.03);
    bx(g, w * 0.82, 0.03, 0.32, SKY_TRIM, 0, 0.08, s * d * 0.44, 0.01);
    rb(g, 0.14, 1.2, 0.14, 'oak', 0, 0.06, s * d * 0.44, 0.04);
    sph(g, 0.06, brass(), 0, 1.28, s * d * 0.44);
  }
  // T13C-6: no ridge line from post to post any more: at 1.12 it ran THROUGH the lying head (the head's top is about 1.17) and across
  // the face from the camera; the sling hangs from the two post tops, like a real hammock.
  const L = live(g, 0, 1.12, 0, { sway: [0.05, 0.3] });
  // The net bed: a long shallow sling under the line, its ends rising to the posts.
  rb(L, w * 0.7, 0.1, d * 0.62, rope(), 0, -0.6, 0, 0.05, 2);
  // The foot end: three ropes fan up to the line.
  for (const x of [-w * 0.3, 0, w * 0.3]) rod(L, [x, -0.52, d * 0.3], [0, 0, d * 0.42], 0.012, rope(), 4);
  // T13C-6 (tester 13 Dec C): at the head end a fanned rope ran across the sleeping face. There the net hangs from a SPREADER BAR above
  // and behind the pillow: the ropes rise straight at the net's sides (clear of the head), only the bar's short ropes meet the line.
  const hz = -d * 0.36;
  for (const x of [-w * 0.32, w * 0.32]) {
    rod(L, [x, -0.52, -d * 0.3], [x, -0.06, hz], 0.012, rope(), 4);
    rod(L, [x, -0.06, hz], [0, 0, -d * 0.42], 0.012, rope(), 4);
  }
  bx(L, w * 0.68, 0.03, 0.03, 'walnut', 0, -0.075, hz, 0);
  for (let i = -3; i <= 3; i++) bx(L, w * 0.72, 0.02, 0.02, 'tan', 0, -0.5, i * d * 0.09, 0);
  bx(L, 0.02, 0.02, d * 0.6, 'tan', -w * 0.18, -0.5, 0, 0);
  bx(L, 0.02, 0.02, d * 0.6, 'tan', w * 0.18, -0.5, 0, 0);
  rb(L, w * 0.5, 0.1, 0.3, 'cream', 0, -0.5, -d * 0.24, 0.05, 2);
}

// South Beach reward. The same striped tower stands on a tiny island in the bottle.
export const beaconBottle: Build = (g) => {
  cy(g, 0.32, 0.34, 0.07, 'walnut', 0, 0, 0, 12);
  ring(g, 0.31, 0.018, brass(), 0, 0.072, 0, 12);
  cy(g, 0.275, 0.28, 0.07, 'dusk', 0, 0.08, 0, 12);
  cy(g, 0.155, 0.21, 0.065, 'sand', 0, 0.15, 0, 9);
  for (let i = 0; i < 3; i++) {
    cy(g, 0.132 - i * 0.016, 0.148 - i * 0.016, 0.105, i === 1 ? 'crimson' : 'cream', 0, 0.215 + i * 0.105, 0, 8);
  }
  bx(g, 0.052, 0.083, 0.024, 'walnut', 0, 0.215, 0.133, 0);
  cy(g, 0.146, 0.15, 0.035, 'dusk', 0, 0.53, 0, 8);
  cy(g, 0.087, 0.087, 0.125, glow('butter', 1.8), 0, 0.565, 0, 8);
  cy(g, 0.024, 0.152, 0.092, 'crimson', 0, 0.68, 0, 8);
  const jar = glass('dusk', 0.24);
  cy(g, 0.3, 0.3, 0.6, jar, 0, 0.08, 0, 12);
  cy(g, 0.135, 0.3, 0.145, jar, 0, 0.68, 0, 12);
  cy(g, 0.135, 0.135, 0.09, jar, 0, 0.825, 0, 12);
  ring(g, 0.3, 0.012, 'dusk', 0, 0.68, 0, 12);
  bx(g, 0.022, 0.15, 0.012, 'cream', -0.15, 0.43, 0.26, 0);
  ring(g, 0.14, 0.018, brass(), 0, 0.912, 0, 12);
  cy(g, 0.124, 0.113, 0.08, 'tan', 0, 0.92, 0, 10);
};

// ---- SHIP IN A BOTTLE (rare, on a surface): a clear bottle on its side on a walnut cradle, a cork, a tiny ship with white sails that
// rocks on a sky sea (live), a gilded band on the cradle. ----
function shipInBottle(g: THREE.Group): void {
  for (const x of [-0.18, 0.18]) rb(g, 0.08, 0.2, 0.24, 'walnut', x, 0, 0, 0.03);
  rb(g, 0.5, 0.04, 0.16, 'walnut', 0, 0, 0, 0.02);
  bx(g, 0.52, 0.02, 0.17, brass(), 0, 0.04, 0, 0.005);
  const pane = glass('pine', 0.23);
  const bottle = cy(g, 0.15, 0.15, 0.62, pane, 0, 0, 0, 12);
  bottle.rotation.z = Math.PI / 2;
  bottle.position.set(-0.02, 0.36, 0);
  const neck = cy(g, 0.05, 0.12, 0.14, pane, 0, 0, 0, 10);
  neck.rotation.z = -Math.PI / 2;
  neck.position.set(0.36, 0.36, 0);
  ring(g, 0.15, 0.012, 'dusk', 0.29, 0.36, 0, 12).rotation.set(0, Math.PI / 2, 0);
  bx(g, 0.12, 0.014, 0.014, 'cream', -0.22, 0.435, 0.130, 0);
  const cork = cy(g, 0.045, 0.045, 0.06, 'tan', 0, 0, 0, 8);
  cork.rotation.z = Math.PI / 2;
  cork.position.set(0.46, 0.36, 0);
  bx(g, 0.5, 0.04, 0.18, 'dusk', -0.02, 0.23, 0, 0.01); // the sea
  const L = live(g, -0.02, 0.27, 0, { sway: [0.08, 0.35] });
  rb(L, 0.26, 0.05, 0.08, 'oak', 0, 0, 0, 0.02);
  rod(L, [-0.04, 0.04, 0], [-0.04, 0.22, 0], 0.008, 'walnut', 4);
  rod(L, [0.06, 0.04, 0], [0.06, 0.18, 0], 0.008, 'walnut', 4);
  bx(L, 0.08, 0.12, 0.01, 'cream', -0.04, 0.08, 0.01, 0);
  bx(L, 0.07, 0.09, 0.01, 'cream', 0.06, 0.07, 0.01, 0);
  bx(L, 0.02, 0.02, 0.01, 'crimson', -0.04, 0.21, 0.01, 0);
}

// ---- TIDE CLOCK (rare, wall): a navy round face ringed with rose and cream shells, a brass rim, a gilded moon on a hand that turns
// slowly (live), a pewter trim, a driftwood pendant below. ----
function tideClock(g: THREE.Group, w: number): void {
  disc(g, w * 0.44, 0.06, 'oak', 0, 0.86, WALL + 0.04, 18);
  disc(g, w * 0.36, 0.03, 'navy', 0, 0.86, WALL + 0.08, 18);
  const rim = ring(g, w * 0.37, 0.02, brushedBrass(), 0, 0.86, WALL + 0.1, 18);
  rim.rotation.x = 0;
  const trim = ring(g, w * 0.44, 0.015, iron('steel'), 0, 0.86, WALL + 0.08, 18);
  trim.rotation.x = 0;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    scallop(g, 0.05, i % 2 === 0 ? 'rose' : 'cream', Math.cos(a) * w * 0.42, 0.86 + Math.sin(a) * w * 0.42, WALL + 0.1);
  }
  // Wave marks on the face (high tide at the top, low at the bottom).
  for (const y of [0.98, 0.74]) bx(g, 0.16, 0.02, 0.01, 'sky', 0, y, WALL + 0.1, 0);
  // The turning hand: a holder whose y axis points out of the wall, so spin turns it in the face plane.
  const holder = new THREE.Group();
  holder.position.set(0, 0.86, WALL + 0.11);
  holder.rotation.x = Math.PI / 2;
  g.add(holder);
  const L = live(holder, 0, 0, 0, { spin: 0.25 });
  bx(L, 0.02, 0.01, 0.2, brushedBrass(), 0, 0, -0.1, 0);
  const moon = sph(L, 0.04, glow('butter', 1.3), 0, 0.01, -0.2);
  moon.scale.set(1, 0.5, 1);
  sph(g, 0.025, brushedBrass(), 0, 0.86, WALL + 0.13);
  // A small driftwood pendant with a shell.
  rod(g, [0, 0.56, WALL + 0.06], [0, 0.22, WALL + 0.06], 0.008, brushedBrass(), 4);
  rb(g, 0.16, 0.05, 0.04, drift(), 0, 0.17, WALL + 0.06, 0.02);
  scallop(g, 0.045, 'rose', 0, 0.14, WALL + 0.075);
}

// ---- MOTHER-OF-PEARL TABLE (ultra rare): driftwood legs, a walnut apron with an orchid trim, a top inlaid with nacre tiles (white,
// cyan, orchid sheen), a pearl in the middle that breathes (live) and two glints that cross the top (live); a soft pearl light. ----
function pearlTable(g: THREE.Group, w: number, d: number): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rod(g, [sx * w * 0.36, 0, sz * d * 0.28], [sx * w * 0.36, 0.74, sz * d * 0.28], 0.06, drift(), 6);
  }
  for (const s of [-1, 1]) rod(g, [-w * 0.36, 0.22, s * d * 0.28], [w * 0.36, 0.22, s * d * 0.28], 0.03, drift(), 5);
  rb(g, w * 0.86, 0.1, d * 0.7, 'walnut', 0, 0.7, 0, 0.03);
  bx(g, w * 0.88, 0.03, d * 0.72, ORCHID_TRIM, 0, 0.74, 0, 0.01);
  rb(g, w * 0.94, 0.06, d * 0.84, drift(), 0, 0.8, 0, 0.03);
  // The moving pearl and its two glints carry the sheen over the matte inlay.
  const tones = ['white', 'cyan', 'orchid'] as const;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    bx(g, w * 0.13, 0.02, d * 0.33, tones[(i + j * 2) % 3]!, (i - 2.5) * w * 0.145, 0.86, (j - 0.5) * d * 0.36, 0.005);
  }
  bx(g, w * 0.92, 0.02, 0.03, brushedBrass(), 0, 0.86, d * 0.41, 0);
  bx(g, w * 0.92, 0.02, 0.03, brushedBrass(), 0, 0.86, -d * 0.41, 0);
  // The breathing pearl in a brass cup.
  cy(g, 0.07, 0.05, 0.03, brushedBrass(), 0, 0.88, 0, 10);
  const P = live(g, 0, 0.94, 0, { bob: [0.012, 0.5] });
  sph(P, 0.055, glow('white', 1.4), 0, 0, 0);
  const A = live(g, 0, 0.9, d * 0.12, { glint: [w * 0.4, 3.1] });
  dot(A, 0.03, glow('white', 2.2), 0, 0, 0);
  const B = live(g, 0, 0.9, -d * 0.14, { glint: [w * 0.38, 4.7] });
  dot(B, 0.025, glow('cyan', 2.2), 0, 0, 0);
}

/** The 12 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const FISHERS_REST_MODELS: Record<string, Build> = {
  rod_rack: (g, w) => racks.rodRack(g, w),
  rope_stool: (g, w) => ropeStool(g, w),
  buoy_lamp: (g) => buoyLamp(g),
  boot_planter: (g) => bootPlanter(g),
  bait_barrel: (g, w) => baitBarrel(g, w),
  smoke_rack: smokeRack,
  shell_chime: (g, w) => shellChime(g, w),
  boat_shelf: boatShelf,
  net_hammock: netHammock,
  ship_in_bottle: (g) => shipInBottle(g),
  tide_clock: (g, w) => tideClock(g, w),
  pearl_table: pearlTable,
};
