// MI-7 FISHER'S REST (docs/PLAN-MORE-ITEMS-10DEC.md): the 12 workshop pieces that give the lake's flotsam a use (driftwood, old boot,
// shell, glass bottle, pearl), each its OWN chunky model in the language of models/minerLodge.ts and bedchamber.ts (fat rounded parts, few
// tones per material, light from the top-left, no black surfaces). Built facing +z ('down'), centred on the footprint, floor at y = 0;
// wall pieces have their back on the wall plane (WALL). The hammock lies along z like the beds (head at -z).
// Rank look (owner L19: rare things must LOOK rare):
//   common     driftwood, rope and tarred oak, one sea-blue or green accent; the shell chime sways;
//   rare       a gilded part + a sky trim + a small motion (the boat's name plate glints, the hammock swings, the ship rocks, the tide hand turns);
//   ultra rare that + a light (data light row) + an orchid trim + MOTION (two glints cross the mother-of-pearl top, the inlay pearl breathes).
// MOVING PARTS are live groups with a rareFinds LiveRecipe: models/common.ts keeps them dynamic, room/rareFindLife3d.ts moves them (it also
// takes FISHERS_REST_PIECES). Budget per piece (fishersRest.test.ts): <= 10 calls, <= 2,400 triangles.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { brass, bx, cy, glass, glow, iron, ring, rod, type Build, type C } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot, ex } from './chunky2.ts';
import type { LiveRecipe } from './rareFinds.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const SKY_TRIM = 'sky'; // rare trim
const ORCHID_TRIM = 'orchid'; // ultra rare trim
const drift = (): THREE.Material => matLook('tan', { rough: 0.95 }); // sun-bleached driftwood
const rope = (): THREE.Material => matLook('sand', { rough: 0.95 });
const nacre = (): THREE.Material => matLook('white', { rough: 0.2, metal: 0.25 });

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
function scallop(p: THREE.Object3D, r: number, c: string, x: number, y: number, z: number): void {
  const s = sph(p, r, matLook(c as 'rose', { rough: 0.5 }), x, y, z);
  s.scale.set(1, 0.85, 0.4);
  for (const a of [-0.45, 0, 0.45]) {
    const rib = bx(p, 0.012, r * 1.5, 0.012, 'cream', x + Math.sin(a) * r * 0.35, y - r * 0.75, z + r * 0.38, 0);
    rib.rotation.z = -a;
  }
}

// ---- ROD RACK (common, wall): a driftwood board on two pegs, three rods leaning up the wall (tan, oak, walnut), a sky float on a line. ----
function rodRack(g: THREE.Group, w: number): void {
  rb(g, w * 0.92, 0.16, 0.06, drift(), 0, 0.32, WALL + 0.03, 0.03);
  rb(g, w * 0.92, 0.16, 0.06, drift(), 0, 1.02, WALL + 0.03, 0.03);
  for (const s of [-1, 1]) for (const y of [0.4, 1.1]) cy(g, 0.025, 0.025, 0.1, 'walnut', s * w * 0.4, y, WALL + 0.1, 6).rotation.x = Math.PI / 2;
  const cols = ['oak', 'walnut', 'tan'] as const;
  cols.forEach((c, i) => {
    const x = (i - 1) * w * 0.28;
    rod(g, [x - 0.04, 0.1, WALL + 0.14], [x + 0.08, 1.36, WALL + 0.12], 0.022, c, 5);
    cy(g, 0.05, 0.05, 0.08, iron('steel'), x - 0.02, 0.36, WALL + 0.17, 8).rotation.x = Math.PI / 2; // the reel
  });
  rod(g, [w * 0.36, 1.3, WALL + 0.12], [w * 0.36, 0.72, WALL + 0.12], 0.006, 'cream', 4);
  sph(g, 0.05, 'sky', w * 0.36, 0.68, WALL + 0.12).scale.set(1, 1.3, 1);
  sph(g, 0.03, 'red', w * 0.36, 0.76, WALL + 0.12);
}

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
  cy(g, 0.15, 0.17, 0.06, drift(), 0, 0, 0, 12);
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

// ---- SMOKE RACK (common): a driftwood A-frame on two feet, a top bar and two cross bars hung with gold smoked fish, a smoulder pan under. ----
function smokeRack(g: THREE.Group, w: number, d: number): void {
  for (const s of [-1, 1]) {
    rb(g, 0.14, 0.08, d * 0.86, drift(), s * w * 0.42, 0, 0, 0.03);
    rod(g, [s * w * 0.42, 0.06, -d * 0.36], [s * w * 0.42, 1.72, 0], 0.045, 'oak');
    rod(g, [s * w * 0.42, 0.06, d * 0.36], [s * w * 0.42, 1.72, 0], 0.045, 'oak');
  }
  for (const y of [1.66, 1.12]) rod(g, [-w * 0.46, y, 0], [w * 0.46, y, 0], 0.03, 'walnut', 6);
  const fish = (x: number, y: number, c: 'gold' | 'orange'): void => {
    rod(g, [x, y, 0], [x, y - 0.08, 0], 0.006, rope(), 4);
    const b = sph(g, 0.07, matLook(c, { rough: 0.6 }), x, y - 0.22, 0);
    b.scale.set(0.7, 1.9, 0.45);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), matLook('rust', { rough: 0.7 }));
    tail.position.set(x, y - 0.1, 0);
    g.add(tail);
  };
  for (let i = 0; i < 5; i++) fish((i - 2) * w * 0.17, 1.64, i % 2 === 0 ? 'gold' : 'orange');
  for (let i = 0; i < 4; i++) fish((i - 1.5) * w * 0.2, 1.1, i % 2 === 0 ? 'orange' : 'gold');
  cy(g, 0.22, 0.16, 0.1, iron('slate'), 0, 0, 0, 10);
  sph(g, 0.08, glow('orange', 1.2), 0, 0.1, 0).scale.set(1.4, 0.4, 1.4);
}

// ---- SHELL CHIME (common, wall): a driftwood bar on a hook, five strings of shells that sway in the draught (live), a tap plays a chime. ----
function shellChime(g: THREE.Group, w: number): void {
  rod(g, [0, 1.25, WALL + 0.03], [0, 1.25, WALL + 0.2], 0.02, iron('steel'), 5);
  const L = live(g, 0, 1.2, WALL + 0.2, { sway: [0.07, 0.45] });
  rod(L, [-w * 0.42, -0.06, 0], [w * 0.42, -0.06, 0], 0.035, drift(), 6);
  rod(L, [0, 0, 0], [0, -0.06, 0], 0.008, rope(), 4);
  const cols = ['rose', 'cream', 'tan', 'cream', 'rose'];
  cols.forEach((c, i) => {
    const x = (i - 2) * w * 0.2;
    const len = 0.5 + (i % 2) * 0.18;
    rod(L, [x, -0.06, 0], [x, -0.06 - len, 0], 0.006, rope(), 4);
    scallop(L, 0.06, c, x, -0.1 - len * 0.45, 0.02);
    scallop(L, 0.07, cols[(i + 2) % 5]!, x, -0.1 - len, 0.02);
  });
}

// ---- BOAT SHELF (rare): half a rowboat stood on end with the cut side out: a thick oak hull (a U seen from above) with walnut strakes
// and a sky painted band, three tan thwart shelves inside, a walnut lid (the surface at 54 px), a gilded name plate that glints (live). ----
/** A half ellipse in the x / depth plane (back at -z): the outer edge then the inner edge for a band, or the outer edge only for a slab. */
function halfEllipse(a: number, b: number, inner?: [number, number]): [number, number][] {
  const n = 12;
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI;
    out.push([Math.cos(t) * a, Math.sin(t) * b]);
  }
  if (inner) for (let i = n; i >= 0; i--) {
    const t = (i / n) * Math.PI;
    out.push([Math.cos(t) * inner[0], Math.sin(t) * inner[1]]);
  }
  return out;
}
/** Extrudes a half-ellipse outline UP from y (shape y -> -z), its open edge on z0. */
function hullPart(g: THREE.Group, pts: [number, number][], h: number, c: C, y: number, z0: number, bevel = 0.015): void {
  const m = ex(g, pts, h, c, 0, 0, 0, bevel);
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, y + bevel, z0);
}
function boatShelf(g: THREE.Group, w: number, d: number): void {
  const a = w * 0.43;
  const b = d * 0.72;
  const z0 = d * 0.28;
  const t = 0.1; // hull thickness
  hullPart(g, halfEllipse(a, b, [a - t, b - t]), 1.6, 'oak', 0, z0, 0.02);
  hullPart(g, halfEllipse(a + 0.012, b + 0.012, [a - t + 0.02, b - t + 0.02]), 0.1, 'sky', 0.62, z0, 0.012);
  for (const y of [0.3, 0.95, 1.3]) hullPart(g, halfEllipse(a + 0.012, b + 0.012, [a - t + 0.02, b - t + 0.02]), 0.03, 'walnut', y, z0, 0.01);
  hullPart(g, halfEllipse(a - t + 0.01, b - t + 0.01), 0.05, 'tan', 0, z0 - 0.01, 0.01); // the floor
  for (const y of [0.5, 1.02]) hullPart(g, halfEllipse(a - t + 0.01, b - t + 0.01), 0.05, 'tan', y, z0 - 0.01, 0.01);
  hullPart(g, halfEllipse(a + 0.03, b + 0.03), 0.06, 'walnut', 1.6, z0 + 0.01, 0.012); // the lid: the top at 1.69 (54 px)
  bx(g, w * 0.9, 0.04, 0.06, SKY_TRIM, 0, 0, z0 + 0.02, 0.01);
  // On the shelves: a coil of rope, a jar, a small float.
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 5, 12), rope());
  coil.rotation.x = Math.PI / 2;
  coil.position.set(-w * 0.18, 0.6, -0.1);
  g.add(coil);
  cy(g, 0.07, 0.08, 0.2, glass('cyan', 0.5), w * 0.18, 0.56, -0.12, 8);
  sph(g, 0.08, 'red', 0.12, 1.16, -0.1);
  sph(g, 0.08, rope(), -0.2, 1.15, -0.14).scale.set(1.3, 0.7, 1);
  // The gilded name plate on the front of the floor, with a glint.
  rb(g, w * 0.34, 0.14, 0.04, brass(), 0, 0.1, z0 + 0.02, 0.02);
  const L = live(g, 0, 0.17, z0 + 0.06, { glint: [w * 0.14, 3.4] });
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
// slowly (live), a sky trim, a driftwood pendant below. ----
function tideClock(g: THREE.Group, w: number): void {
  disc(g, w * 0.44, 0.06, 'oak', 0, 0.86, WALL + 0.04, 18);
  disc(g, w * 0.36, 0.03, 'navy', 0, 0.86, WALL + 0.08, 18);
  const rim = ring(g, w * 0.37, 0.02, brass(), 0, 0.86, WALL + 0.1, 18);
  rim.rotation.x = 0;
  const trim = ring(g, w * 0.44, 0.015, SKY_TRIM, 0, 0.86, WALL + 0.08, 18);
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
  bx(L, 0.02, 0.01, 0.2, brass(), 0, 0, -0.1, 0);
  const moon = sph(L, 0.04, glow('butter', 1.3), 0, 0.01, -0.2);
  moon.scale.set(1, 0.5, 1);
  sph(g, 0.025, brass(), 0, 0.86, WALL + 0.13);
  // A small driftwood pendant with a shell.
  rod(g, [0, 0.46, WALL + 0.06], [0, 0.22, WALL + 0.06], 0.008, brass(), 4);
  rb(g, 0.16, 0.05, 0.04, drift(), 0, 0.17, WALL + 0.06, 0.02);
  scallop(g, 0.045, 'rose', 0, 0.1, WALL + 0.09);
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
  // Nacre tiles in a 6 x 2 grid, three tones that read as a shifting sheen.
  const tones = [nacre(), matLook('cyan', { rough: 0.2, metal: 0.25 }), matLook('orchid', { rough: 0.2, metal: 0.25 })];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    bx(g, w * 0.13, 0.02, d * 0.33, tones[(i + j * 2) % 3]!, (i - 2.5) * w * 0.145, 0.86, (j - 0.5) * d * 0.36, 0.005);
  }
  bx(g, w * 0.92, 0.02, 0.03, brass(), 0, 0.86, d * 0.41, 0);
  bx(g, w * 0.92, 0.02, 0.03, brass(), 0, 0.86, -d * 0.41, 0);
  // The breathing pearl in a brass cup.
  cy(g, 0.07, 0.05, 0.03, brass(), 0, 0.88, 0, 10);
  const P = live(g, 0, 0.94, 0, { bob: [0.012, 0.5] });
  sph(P, 0.055, glow('white', 1.4), 0, 0, 0);
  const A = live(g, 0, 0.9, d * 0.12, { glint: [w * 0.4, 3.1] });
  dot(A, 0.03, glow('white', 2.2), 0, 0, 0);
  const B = live(g, 0, 0.9, -d * 0.14, { glint: [w * 0.38, 4.7] });
  dot(B, 0.025, glow('cyan', 2.2), 0, 0, 0);
}

/** The 12 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const FISHERS_REST_MODELS: Record<string, Build> = {
  rod_rack: (g, w) => rodRack(g, w),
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
