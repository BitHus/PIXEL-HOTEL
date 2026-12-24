// MI-11 GARDEN AND BARN (docs/PLAN-MORE-ITEMS-10DEC.md): the 12 garden and yard pieces, each its OWN chunky model in the language of
// models/bardsCorner.ts and fishersRest.ts (fat rounded parts, few tones per material, light from the top-left, no black surfaces).
// Built facing +z ('down'), centred on the footprint, floor at y = 0.
// Rank look (owner L19: rare things must LOOK rare):
//   common     oak, walnut, cream and a crop colour (wheelbarrow, rain barrel, crop crates, hay cart, picket fence, bird bath, tool rack);
//   rare       a gilded part and a trim + a small motion (bees circle the skep, the sundial's shadow creeps round, the well bucket rides
//              up and down while the well is on, the scarecrow's hat nods and its carved grin glows);
//   ultra rare the rose arch: a trellis arch heavy with roses, glowing blooms, petals that drift and a glint, a soft rose light row.
// MOVING PARTS are live groups with a rareFinds LiveRecipe: models/common.ts keeps them dynamic, room/rareFindLife3d.ts moves them (it also
// takes GARDEN_BARN_PIECES). Budget per piece (gardenBarn.test.ts): <= 10 calls, <= 2,400 triangles.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { brass, bx, cy, glass, glow, iron, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot } from './chunky2.ts';
import type { LiveRecipe } from './rareFinds.ts';

const SKY_TRIM = 'sky'; // rare trim
const straw = (): THREE.Material => matLook('butter', { rough: 0.95 });
const stone = (): THREE.Material => matLook('silver', { rough: 0.9 });
const darkStone = (): THREE.Material => matLook('slate', { rough: 0.9 });

/** A live group at (x, y, z) with its motion recipe (room/rareFindLife3d.ts). */
function live(p: THREE.Object3D, x: number, y: number, z: number, r: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...r } satisfies LiveRecipe;
  p.add(l);
  return l;
}

/** A spoked wheel facing +z, centred at (x, y, z). */
function wheel(p: THREE.Object3D, r: number, x: number, y: number, z: number): void {
  disc(p, r, 0.07, 'walnut', x, y, z, 14);
  disc(p, r * 0.84, 0.08, 'oak', x, y, z, 14);
  for (let i = 0; i < 3; i++) {
    const s = bx(p, r * 1.5, 0.04, 0.09, 'walnut', x, y - 0.02, z, 0);
    s.rotation.z = (i * Math.PI) / 3;
  }
  disc(p, r * 0.22, 0.12, iron('steel'), x, y, z, 8);
}

/** A turnip lying in a heap: cream bulb, plum shoulder, two green leaves. */
function turnip(p: THREE.Object3D, x: number, y: number, z: number, s = 1): void {
  sph(p, 0.11 * s, 'cream', x, y, z).scale.set(1, 0.9, 1);
  dot(p, 0.08 * s, 'plum', x, y + 0.05 * s, z);
  bx(p, 0.03, 0.12 * s, 0.06, 'green', x - 0.02, y + 0.08 * s, z, 0).rotation.z = 0.4;
  bx(p, 0.03, 0.1 * s, 0.06, 'green', x + 0.02, y + 0.08 * s, z, 0).rotation.z = -0.4;
}

// ---- WHEELBARROW (common, 2 x 1): a tan tray on a spoked wheel, two walnut handles and legs, heaped with turnips. ----
function wheelbarrow(g: THREE.Group, w: number): void {
  const hw = w / 2;
  wheel(g, 0.22, -hw + 0.3, 0.23, 0);
  rb(g, 1.0, 0.3, 0.72, 'tan', 0.05, 0.3, 0, 0.06);
  bx(g, 0.9, 0.02, 0.62, 'oak', 0.05, 0.6, 0, 0.01); // the inside
  bx(g, 1.04, 0.05, 0.76, 'oak', 0.05, 0.58, 0, 0.02); // the rim
  for (const z of [-0.26, 0.26]) {
    rod(g, [-hw + 0.3, 0.22, z * 0.5], [0.5, 0.36, z], 0.03, 'walnut', 5);
    rod(g, [0.5, 0.36, z], [hw - 0.06, 0.5, z], 0.03, 'walnut', 5); // the handles
    rod(g, [0.36, 0.32, z], [0.4, 0.03, z], 0.028, 'walnut', 5); // the legs
    rb(g, 0.1, 0.05, 0.06, 'cream', hw - 0.1, 0.47, z, 0.02); // grips
  }
  turnip(g, -0.2, 0.68, -0.1);
  turnip(g, 0.06, 0.7, 0.14);
  turnip(g, 0.28, 0.68, -0.12);
  turnip(g, 0.06, 0.8, -0.04, 0.9);
  sph(g, 0.09, 'orange', -0.12, 0.7, 0.18).scale.set(1.4, 0.7, 0.7); // a carrot or two
}

// ---- RAIN BARREL (common): a squat oak barrel with steel hoops on two walnut blocks, brim-full of sky water, a brass tap at the front. ----
function rainBarrel(g: THREE.Group): void {
  for (const x of [-0.18, 0.18]) rb(g, 0.16, 0.1, 0.6, 'walnut', x, 0, 0, 0.03);
  cy(g, 0.34, 0.31, 0.95, 'oak', 0, 0.1, 0, 14);
  for (const y of [0.22, 0.56, 0.92]) ring(g, y > 0.5 && y < 0.6 ? 0.355 : 0.335, 0.022, iron('steel'), 0, y, 0, 14);
  cy(g, 0.3, 0.3, 0.02, glass('sky', 0.75), 0, 1.0, 0, 14);
  ring(g, 0.32, 0.03, 'walnut', 0, 1.06, 0, 14);
  rod(g, [0, 0.3, 0.3], [0, 0.3, 0.4], 0.03, brass(), 6);
  dot(g, 0.04, brass(), 0, 0.34, 0.4);
  // A tin dipper hooked on the rim.
  bx(g, 0.03, 0.2, 0.03, iron('steel'), 0.24, 0.92, 0.2, 0);
  cy(g, 0.06, 0.05, 0.08, iron('steel'), 0.24, 0.84, 0.23, 8);
}

/** One slatted crate (y = its bottom) with produce peeking over the top. */
function crate(p: THREE.Object3D, x: number, y: number, z: number, w: number, d: number, fill: 'turnip' | 'carrot' | 'cabbage'): void {
  rb(p, w, 0.4, d, 'tan', x, y, z, 0.03);
  for (const k of [0.08, 0.2, 0.32]) bx(p, w + 0.01, 0.025, d + 0.01, 'oak', x, y + k, z, 0);
  for (const s of [-1, 1]) bx(p, 0.06, 0.42, d + 0.02, 'walnut', x + s * (w / 2 - 0.02), y, z, 0.01);
  const top = y + 0.42;
  if (fill === 'cabbage') {
    for (const [dx, dz] of [[-0.1, -0.08], [0.1, 0.06], [-0.04, 0.12]] as const) sph(p, 0.12, 'green', x + dx * w * 2.2, top, z + dz).scale.set(1, 0.8, 1);
  } else if (fill === 'carrot') {
    for (let i = 0; i < 5; i++) {
      const c = cy(p, 0.05, 0.0, 0.26, 'orange', x - w * 0.3 + i * w * 0.15, top - 0.04, z + (i % 2 ? 0.08 : -0.08), 6);
      c.rotation.z = Math.PI / 2 + (i % 2 ? 0.25 : -0.25);
      bx(p, 0.04, 0.1, 0.04, 'green', x - w * 0.3 + i * w * 0.15 + 0.11, top, z + (i % 2 ? 0.08 : -0.08), 0);
    }
  } else {
    for (const [dx, dz] of [[-0.12, -0.1], [0.1, 0.08], [0.02, -0.06]] as const) turnip(p, x + dx * w * 1.8, top + 0.02, z + dz, 0.9);
  }
}

// ---- CROP CRATES (common): two slatted crates side by side and a third on top, full of turnips, carrots and cabbages. ----
function cropCrates(g: THREE.Group): void {
  crate(g, -0.22, 0, 0.04, 0.4, 0.62, 'turnip');
  crate(g, 0.22, 0, -0.02, 0.4, 0.62, 'carrot');
  crate(g, 0.02, 0.42, 0.0, 0.46, 0.56, 'cabbage');
}

// ---- HAY CART (common, 2 x 1): an oak cart bed on two big spoked wheels, rails and stakes, a heaped load of straw, two shafts. ----
function hayCart(g: THREE.Group, w: number): void {
  const hw = w / 2;
  for (const z of [-0.41, 0.41]) wheel(g, 0.3, -0.1, 0.31, z);
  rod(g, [-0.1, 0.3, -0.38], [-0.1, 0.3, 0.38], 0.035, iron('steel'), 6); // the axle
  rb(g, 1.4, 0.1, 0.7, 'oak', -0.1, 0.38, 0, 0.03);
  for (const z of [-0.33, 0.33]) {
    bx(g, 1.4, 0.06, 0.05, 'walnut', -0.1, 0.62, z, 0.01);
    for (const x of [-0.72, -0.3, 0.1, 0.52]) bx(g, 0.05, 0.26, 0.05, 'walnut', x, 0.42, z, 0.01);
  }
  for (const z of [-0.2, 0.2]) {
    rod(g, [0.55, 0.42, z], [hw - 0.05, 0.3, z * 0.6], 0.03, 'walnut', 5); // the shafts
    rod(g, [hw - 0.1, 0.3, z * 0.6], [hw - 0.1, 0, z * 0.6], 0.025, 'walnut', 5); // the prop leg
  }
  // The heap of straw: a soft loaf, three lumps and loose stalks.
  rb(g, 1.3, 0.36, 0.6, straw(), -0.1, 0.48, 0, 0.16, 2);
  for (const [x, z, r] of [[-0.45, 0.05, 0.24], [-0.05, -0.06, 0.28], [0.3, 0.06, 0.22]] as const) sph(g, r, straw(), x, 0.86, z).scale.set(1.2, 0.8, 1);
  for (let i = 0; i < 6; i++) {
    // two loose stalks stick out of each lump
    const [lx, lz, lr] = ([[-0.45, 0.05, 0.24], [-0.05, -0.06, 0.28], [0.3, 0.06, 0.22]] as const)[i >> 1]!;
    const s = bx(g, 0.02, 0.22, 0.02, 'gold', lx + (i % 2 ? -0.08 : 0.08), 0.78 + lr * 0.8, lz + (i % 2 ? 0.05 : -0.05), 0);
    s.rotation.z = i % 2 ? 0.6 : -0.5;
  }
  // A pitchfork stuck in the load.
  rod(g, [0.35, 0.8, 0.12], [0.5, 1.32, 0.2], 0.018, 'walnut', 5);
  bx(g, 0.14, 0.02, 0.02, iron('steel'), 0.33, 0.78, 0.12, 0);
}

// ---- PICKET FENCE (common): a walnut post at each end, two oak rails, five cream pickets with pointed tops. ----
function picketFence(g: THREE.Group, w: number): void {
  const hw = w / 2 - 0.06;
  for (const s of [-1, 1]) {
    rb(g, 0.1, 0.66, 0.1, 'walnut', s * hw, 0, 0, 0.02);
    dot(g, 0.06, 'walnut', s * hw, 0.7, 0);
  }
  for (const y of [0.18, 0.48]) bx(g, w - 0.12, 0.06, 0.04, 'oak', 0, y, -0.025, 0.01);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * (w - 0.24) * 0.21;
    bx(g, 0.11, 0.56, 0.04, 'cream', x, 0.04, 0.01, 0.01);
    cy(g, 0.0, 0.078, 0.1, 'cream', x, 0.6, 0.01, 4).rotation.y = Math.PI / 4;
  }
}

// ---- BIRD BATH (common): a stone foot and column, a wide shallow bowl of sky water, a little robin perched on the rim. ----
function birdBath(g: THREE.Group): void {
  cy(g, 0.22, 0.28, 0.08, darkStone(), 0, 0, 0, 10);
  cy(g, 0.1, 0.13, 0.5, stone(), 0, 0.08, 0, 10);
  ring(g, 0.12, 0.03, darkStone(), 0, 0.42, 0, 10);
  cy(g, 0.4, 0.2, 0.14, stone(), 0, 0.58, 0, 16);
  cy(g, 0.35, 0.35, 0.02, glass('sky', 0.75), 0, 0.69, 0, 16);
  ring(g, 0.39, 0.03, stone(), 0, 0.72, 0, 16);
  // The robin: a round rust body, a cream breast, a tan head, a gold beak, its tail up.
  sph(g, 0.08, 'rust', 0.26, 0.82, 0.18).scale.set(1.2, 0.9, 0.9);
  dot(g, 0.055, 'orange', 0.3, 0.8, 0.22);
  sph(g, 0.055, 'tan', 0.33, 0.9, 0.2);
  bx(g, 0.05, 0.02, 0.02, 'gold', 0.39, 0.9, 0.21, 0);
  bx(g, 0.1, 0.03, 0.05, 'walnut', 0.17, 0.88, 0.16, 0).rotation.z = -0.6;
}

// ---- TOOL RACK (common, 2 x 1): two oak posts, two walnut rails with pegs, a spade, a rake, a hoe and a fork hung up, a watering can. ----
function toolRack(g: THREE.Group, w: number): void {
  const hw = w / 2 - 0.12;
  for (const s of [-1, 1]) {
    rb(g, 0.12, 1.5, 0.12, 'oak', s * hw, 0, -0.2, 0.03);
    rb(g, 0.24, 0.06, 0.4, 'walnut', s * hw, 0, -0.12, 0.02); // feet
  }
  for (const y of [0.45, 1.32]) bx(g, w - 0.18, 0.08, 0.06, 'walnut', 0, y, -0.2, 0.02);
  bx(g, w - 0.1, 0.08, 0.16, 'oak', 0, 1.5, -0.18, 0.02); // the cap
  for (const x of [-0.6, -0.2, 0.2, 0.6]) dot(g, 0.03, 'walnut', x, 1.36, -0.15);
  // Spade.
  rod(g, [-0.6, 1.36, -0.13], [-0.6, 0.34, -0.12], 0.025, 'oak', 5);
  bx(g, 0.18, 0.05, 0.03, 'oak', -0.6, 1.34, -0.13, 0.01);
  rb(g, 0.2, 0.28, 0.03, iron('steel'), -0.6, 0.08, -0.12, 0.02);
  // Rake.
  rod(g, [-0.2, 1.36, -0.13], [-0.2, 0.34, -0.12], 0.025, 'oak', 5);
  bx(g, 0.34, 0.04, 0.04, iron('steel'), -0.2, 0.3, -0.12, 0);
  for (let i = 0; i < 6; i++) bx(g, 0.015, 0.09, 0.015, iron('steel'), -0.35 + i * 0.06, 0.22, -0.12, 0);
  // Hoe.
  rod(g, [0.2, 1.36, -0.13], [0.2, 0.3, -0.12], 0.025, 'oak', 5);
  bx(g, 0.18, 0.12, 0.03, iron('steel'), 0.24, 0.2, -0.1, 0.01);
  // Fork.
  rod(g, [0.6, 1.36, -0.13], [0.6, 0.44, -0.12], 0.025, 'oak', 5);
  bx(g, 0.2, 0.04, 0.056, iron('steel'), 0.6, 0.42, -0.12, 0);
  for (const x of [-0.08, 0, 0.08]) bx(g, 0.02, 0.24, 0.02, iron('steel'), 0.6 + x, 0.2, -0.12, 0);
  // A rust watering can on the ground in front.
  cy(g, 0.13, 0.14, 0.24, 'rust', 0.05, 0, 0.22, 10);
  rod(g, [0.15, 0.08, 0.22], [0.36, 0.26, 0.22], 0.022, 'rust', 5);
  ring(g, 0.07, 0.015, 'rust', 0.05, 0.3, 0.22, 10).rotation.x = 0;
  dot(g, 0.04, brass(), 0.37, 0.27, 0.22);
}

// ---- BEE SKEP (rare): a coiled straw hive on a walnut stool, a gilded band, a dark door, a pewter-edged board; bees circle it (live). ----
function beeSkep(g: THREE.Group): void {
  cy(g, 0.36, 0.3, 0.06, 'walnut', 0, 0.26, 0, 12);
  for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) rod(g, [Math.cos(a) * 0.22, 0.27, Math.sin(a) * 0.22], [Math.cos(a) * 0.28, 0.008, Math.sin(a) * 0.28], 0.03, 'walnut', 5);
  bx(g, 0.5, 0.025, 0.5, iron('steel'), 0, 0.32, 0, 0.01);
  const coils = [0.32, 0.31, 0.29, 0.26, 0.21, 0.15, 0.08];
  coils.forEach((r, i) => {
    cy(g, r - 0.015, r, 0.095, i % 2 ? 'gold' : straw(), 0, 0.345 + i * 0.09, 0, 14);
  });
  ring(g, 0.325, 0.022, iron('gold'), 0, 0.4, 0, 14); // the gilded band
  dot(g, 0.06, 'walnut', 0, 0.44, 0.3).scale.set(1.3, 0.8, 0.5); // the door
  sph(g, 0.05, straw(), 0, 1.0, 0);
  // Three bees circling (live spin) and a slow glint.
  const B = live(g, 0, 0.7, 0, { spin: 1.4 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const x = Math.cos(a) * 0.4;
    const z = Math.sin(a) * 0.4;
    const y = (i - 1) * 0.08;
    sph(B, 0.035, 'butter', x, y, z).scale.set(1.3, 1, 1);
    dot(B, 0.022, 'dusk', x + 0.02, y, z);
    dot(B, 0.025, glass('white', 0.6), x, y + 0.035, z);
  }
  const G = live(g, 0, 0.62, 0.32, { glint: [0.2, 4.2] });
  dot(G, 0.025, glow('white', 2.2), 0, 0, 0);
}

// ---- SUNDIAL (rare, clock): a dark stone plinth, a silver dial with brass ring and hour pips, a gilded gnomon; its shadow creeps round
// (live slow spin) and a glint crosses the ring. ----
function sundial(g: THREE.Group): void {
  cy(g, 0.3, 0.34, 0.1, darkStone(), 0, 0, 0, 8);
  cy(g, 0.16, 0.2, 0.52, stone(), 0, 0.1, 0, 8);
  cy(g, 0.26, 0.2, 0.06, darkStone(), 0, 0.62, 0, 8);
  cy(g, 0.36, 0.36, 0.05, stone(), 0, 0.68, 0, 18);
  ring(g, 0.34, 0.02, brass(), 0, 0.735, 0, 18);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bx(g, 0.025, 0.012, i % 3 === 0 ? 0.07 : 0.04, i % 3 === 0 ? brass() : 'dusk', Math.cos(a) * 0.27, 0.73, Math.sin(a) * 0.27, 0).rotation.y = -a + Math.PI / 2;
  }
  bx(g, 0.04, 0.012, 0.04, SKY_TRIM, 0, 0.731, 0, 0);
  // The gnomon: a gilded wedge leaning up from the centre to the back.
  const gn = bx(g, 0.03, 0.22, 0.26, brass(), 0, 0.74, -0.08, 0.005);
  gn.rotation.x = 0.55;
  // The shadow: a thin dark blade that creeps round (live).
  const S = live(g, 0, 0.735, 0, { spin: 0.08 });
  bx(S, 0.04, 0.004, 0.26, darkStone(), 0, 0, 0.14, 0);
  const G = live(g, 0, 0.76, 0.2, { glint: [0.28, 4.6] });
  dot(G, 0.022, glow('white', 2.2), 0, 0, 0);
}

// ---- GARDEN WELL (rare, 2 x 2, toggle): a round stone well with a silver rim and dark water, two oak posts, a shingled gable roof, a crank
// with a brass handle and a sky pennant; while the well is ON the rope and bucket ride up and down (live bob, still when off). ----
function gardenWell(g: THREE.Group): void {
  cy(g, 0.66, 0.7, 0.7, stone(), 0, 0, 0, 14);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    rb(g, 0.24, 0.14, 0.06, darkStone(), Math.cos(a) * 0.69, 0.2 + (i % 2) * 0.22, Math.sin(a) * 0.69, 0.02).rotation.y = -a + Math.PI / 2;
  }
  ring(g, 0.66, 0.06, darkStone(), 0, 0.72, 0, 16);
  cy(g, 0.58, 0.58, 0.02, glass('navy', 0.85), 0, 0.56, 0, 14);
  const roofY = 1.88;
  for (const s of [-1, 1]) rb(g, 0.12, roofY + 0.16, 0.12, 'oak', s * 0.78, 0.0, 0, 0.03);
  // The gable roof: two shingled slopes and a ridge beam.
  for (const s of [-1, 1]) {
    const slope = rb(g, 1.84, 0.08, 0.62, 'rust', 0, 0, 0, 0.02);
    slope.position.set(0, roofY, s * 0.26);
    slope.rotation.x = s * 0.62;
    for (let k = 0; k < 3; k++) {
      const row = bx(g, 1.86, 0.03, 0.05, 'walnut', 0, 0, 0, 0);
      row.position.set(0, roofY - 0.07 + k * 0.107, s * (0.44 - k * 0.15));
      row.rotation.x = s * 0.62;
    }
  }
  bx(g, 1.9, 0.08, 0.08, 'walnut', 0, roofY + 0.15, 0, 0.02);
  // The crank: an axle across, a brass handle at the right.
  rod(g, [-0.78, 1.45, 0], [0.92, 1.45, 0], 0.045, 'walnut', 8);
  cy(g, 0.09, 0.09, 0.32, 'oak', 0, 1.29, 0, 10).rotation.z = Math.PI / 2;
  rod(g, [0.92, 1.45, 0], [0.92, 1.3, 0.16], 0.02, brass(), 5);
  dot(g, 0.04, brass(), 0.92, 1.28, 0.18);
  // A sky pennant on the ridge (the rare trim).
  rod(g, [0.8, roofY + 0.18, 0], [0.8, roofY + 0.4, 0], 0.012, 'walnut', 4);
  bx(g, 0.16, 0.08, 0.01, SKY_TRIM, 0.89, roofY + 0.3, 0, 0);
  // The rope and bucket ride up and down while the well is on.
  const L = live(g, 0, 0.98, 0.0, { bob: [0.18, 0.22], offStill: true });
  rod(L, [0, 0.3, 0], [0, -0.04, 0], 0.014, 'walnut', 4);
  cy(L, 0.13, 0.11, 0.2, 'oak', 0, -0.24, 0, 10);
  ring(L, 0.13, 0.015, 'walnut', 0, -0.08, 0, 10);
  ring(L, 0.12, 0.015, 'walnut', 0, -0.2, 0, 10);
}

// ---- PUMPKIN SCARECROW (rare, toggle + light): an oak post and crossbar in a patched green coat with straw cuffs, a carved pumpkin head
// whose eyes and grin GLOW, a floppy hat with a brass band that nods (live). ----
function pumpkinScarecrow(g: THREE.Group): void {
  rb(g, 0.36, 0.08, 0.36, 'walnut', 0, 0, 0, 0.03);
  rb(g, 0.09, 1.55, 0.09, 'oak', 0, 0, 0, 0.02);
  rod(g, [-0.4, 1.2, 0], [0.4, 1.2, 0], 0.035, 'oak', 6);
  // The coat: a body and two sleeves, a rust patch, a rope belt.
  rb(g, 0.44, 0.56, 0.24, 'green', 0, 0.78, 0, 0.06);
  rb(g, 0.78, 0.16, 0.18, 'green', 0, 1.12, 0, 0.05);
  bx(g, 0.12, 0.12, 0.02, 'rust', -0.08, 1.0, 0.12, 0.005);
  bx(g, 0.46, 0.04, 0.26, 'sand', 0, 0.86, 0, 0.01);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const t = bx(g, 0.02, 0.12, 0.02, straw(), s * 0.4, 1.06, (i - 1) * 0.05, 0);
      t.rotation.z = s * (0.3 + i * 0.2);
    }
  }
  for (let i = 0; i < 4; i++) bx(g, 0.02, 0.14, 0.02, straw(), -0.12 + i * 0.08, 0.68, 0.04, 0).rotation.z = (i - 1.5) * 0.2;
  // The pumpkin head: ribbed orange lobes, a green stem, a glowing carved face.
  for (const [x, s] of [[-0.09, 0.85], [0, 1], [0.09, 0.85]] as const) sph(g, 0.22 * s, 'orange', x, 1.58, 0).scale.set(0.7, 0.85, 0.95);
  cy(g, 0.03, 0.04, 0.1, 'green', 0, 1.76, 0, 6);
  const face = glow('butter', 1.9);
  for (const s of [-1, 1]) cy(g, 0.0, 0.05, 0.04, face, s * 0.08, 1.62, 0.2, 3).rotation.x = Math.PI / 2;
  bx(g, 0.2, 0.05, 0.03, face, 0, 1.5, 0.2, 0.01);
  for (const x of [-0.06, 0.06]) bx(g, 0.03, 0.03, 0.03, 'orange', x, 1.54, 0.21, 0);
  // The floppy hat (nods in the breeze, live).
  const H = live(g, 0, 1.74, 0, { sway: [0.08, 0.3] });
  cy(H, 0.3, 0.3, 0.03, 'walnut', 0, 0, 0, 14);
  cy(H, 0.13, 0.17, 0.2, 'walnut', 0.02, 0.03, 0, 12).rotation.z = 0.15;
  cy(H, 0.172, 0.172, 0.04, iron('gold'), 0.015, 0.05, 0, 12).rotation.z = 0.15;
}

/** A rose bloom: a red ball with a rose heart (glowing when `lit`). */
function rose(p: THREE.Object3D, x: number, y: number, z: number, c: 'red' | 'crimson' | 'rose', lit?: THREE.Material): void {
  dot(p, 0.09, c, x, y, z);
  if (lit) dot(p, 0.05, lit, x, y + 0.02, z + 0.065);
}

// ---- ROSE ARCH (ultra rare, 2 x 1, light): two oak trellis posts in walnut planters and a round arch over them, wound with leaves and
// heavy with red, crimson and rose blooms; some blooms GLOW, petals drift down and a glint crosses (live). ----
function roseArch(g: THREE.Group, w: number): void {
  const hw = w / 2 - 0.2;
  const leaf = 'forest';
  for (const s of [-1, 1]) {
    rb(g, 0.36, 0.26, 0.4, 'walnut', s * hw, 0, 0, 0.04);
    bx(g, 0.3, 0.02, 0.34, 'forest', s * hw, 0.26, 0, 0.01); // moss over the soil
    for (const dz of [-0.1, 0.1]) bx(g, 0.08, 1.55, 0.08, 'oak', s * hw, 0.2, dz, 0.01);
    for (let k = 0; k < 4; k++) bx(g, 0.1, 0.04, 0.26, 'oak', s * hw, 0.5 + k * 0.32, 0, 0.01);
  }
  // Keep the trellis tall and the opening wide. Follow a shallow arch with joined beams.
  const spring = 1.68;
  const rise = 0.41;
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = i * Math.PI / N;
    const b = (i + 1) * Math.PI / N;
    const x = hw * Math.cos(a), y = spring + rise * Math.sin(a);
    const dx = hw * Math.cos(b) - x, dy = spring + rise * Math.sin(b) - y;
    const beam = bx(g, Math.hypot(dx, dy), 0.07, 0.24, 'oak', x + dx / 2, y + dy / 2 - 0.035, 0, 0.01);
    beam.rotation.z = Math.atan2(dy, dx);
  }
  // Leaves wound up the posts and over the arch.
  const lit = glow('rose', 1.6);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      dot(g, 0.13, leaf, s * hw + (k % 2 ? 0.06 : -0.06), 0.55 + k * 0.36, k % 2 ? 0.1 : -0.06).scale.set(1, 0.8, 0.8);
      rose(g, s * hw + (k % 2 ? -0.1 : 0.1), 0.62 + k * 0.36, 0.15, k % 2 === 0 ? 'red' : 'crimson', k === 1 ? lit : undefined);
    }
  }
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI;
    const x = Math.cos(a) * hw;
    const y = spring + Math.sin(a) * rise;
    sph(g, 0.15, leaf, x, y + 0.04, 0).scale.set(1.1, 0.8, 1);
    rose(g, x + 0.04, y + 0.1, 0.14, i % 3 === 0 ? 'rose' : i % 3 === 1 ? 'red' : 'crimson', i % 2 === 0 ? lit : undefined);
  }
  // Petals drift down (live bob + sway) and a glint crosses the arch.
  for (const [x, y, z, t] of [[-0.3, 1.5, 0.22, 0.3], [0.35, 1.3, 0.2, 0.22]] as const) {
    const P = live(g, x, y, z, { bob: [0.16, t], sway: [0.5, t * 1.6] });
    bx(P, 0.06, 0.012, 0.05, 'rose', 0, 0, 0, 0).rotation.z = 0.4;
    bx(P, 0.05, 0.012, 0.04, 'rose', 0.08, -0.1, 0.02, 0).rotation.z = -0.3;
  }
  const A = live(g, 0, spring + rise + 0.06, 0.2, { glint: [0.6, 3.8] });
  dot(A, 0.03, glow('white', 2.2), 0, 0, 0);
}

/** The 12 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const GARDEN_BARN_MODELS: Record<string, Build> = {
  wheelbarrow: (g, w) => wheelbarrow(g, w),
  rain_barrel: (g) => rainBarrel(g),
  crop_crates: (g) => cropCrates(g),
  hay_cart: (g, w) => hayCart(g, w),
  picket_fence: (g, w) => picketFence(g, w),
  bird_bath: (g) => birdBath(g),
  tool_rack: (g, w) => toolRack(g, w),
  bee_skep: (g) => beeSkep(g),
  sundial: (g) => sundial(g),
  garden_well: (g) => gardenWell(g),
  pumpkin_scarecrow: (g) => pumpkinScarecrow(g),
  rose_arch: (g, w) => roseArch(g, w),
};
