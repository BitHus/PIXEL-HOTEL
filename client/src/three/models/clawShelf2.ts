// MI-9 CLAW PILE, SECOND SHELF (docs/PLAN-MORE-ITEMS-10DEC.md): the 12 new claw prizes, each its OWN chunky toy in the language of the
// first 16 (models/chunky2.ts section 5: real plush toys and toys, fat soft parts, bead eyes, blush; no cubes or flat cards).
// Built facing +z ('down'), centred on the footprint, floor (or the surface top) at y = 0; wall pieces hang on the wall plane (WALL).
// Rank look (owner L19: rare things must LOOK rare):
//   common     plain plush and toy colours (slime, duck, toy barrow, sun sticker, paper lantern);
//   rare       a small motion or reaction (the bat swings on its perch, Rattles rattles on a tap, the windmill's sails turn while it is on,
//              the bunting sways), a sky trim;
//   ultra rare the plush Bone King (glowing eyes, a crooked gilded crown with a glint), the toy tavern (lit windows, a glint);
//   legendary  Barrelby, the PocketBarrel mascot: gold hoops, a slow gold sheen crossing him and a wink now and then, a soft gold light.
// The plush slime's squish and Rattles' rattle are TAP reactions (shared interactiveFurniture.json acts squish / rattle): their whole toy is
// one live group with userData.poke, moved by room/interactive3d.ts. The other moving parts are live groups (room/rareFindLife3d.ts).
// Budget per piece (clawShelf2.test.ts): <= 10 calls, <= 2,400 triangles.
import * as THREE from 'three';
import { brass, bx, cy, glow, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { charmHook, cyX, disc, dot, ex, plush, starPts } from './chunky2.ts';
import type { LiveRecipe } from './rareFinds.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)

/** A live group at (x, y, z) with its motion recipe. */
function live(p: THREE.Object3D, x: number, y: number, z: number, r: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...r } satisfies LiveRecipe;
  p.add(l);
  return l;
}

/** Two bead eyes with a white catch-light and two rose blush dots (a plush face) on a front at z, eyes at height y. */
function face(p: THREE.Object3D, y: number, z: number, gap = 0.1, r = 0.036): void {
  for (const s of [-1, 1]) {
    dot(p, r, 'night', s * gap, y, z);
    dot(p, r * 0.32, 'white', s * gap + r * 0.3, y + r * 0.4, z + r * 0.85);
    dot(p, r * 1.05, 'rose', s * (gap + 0.07), y - 0.07, z - 0.02).scale.set(1, 0.6, 0.5);
  }
}

// ---- PLUSH SLIME (common, squish on tap): a stuffed forest wool drop with a curled tip, a stitched belly and a small smile. ----
const plushSlime: Build = (g) => {
  const wool = 'forest';
  cy(g, 0.3, 0.32, 0.012, 'pine', 0.04, 0, 0.04, 14); // rolled felt base
  const S = live(g, 0, 0.012, 0, { poke: 'squish' });
  sph(S, 0.3, wool, 0, 0.21, 0).scale.set(1.15, 0.68, 1.05);
  sph(S, 0.17, wool, 0, 0.38, -0.02).scale.set(1, 0.9, 1);
  const tip = cy(S, 0.0, 0.09, 0.16, wool, 0, 0.47, -0.04, 8);
  tip.rotation.z = -0.35;
  // The undyed felt bib makes the eyes readable on the shadow side of the hall.
  sph(S, 0.235, 'cream', 0, 0.27, 0.21).scale.set(1, 0.59, 0.55);
  for (const x of [-0.06, 0, 0.06]) {
    const z = x ? 0.307 : 0.313;
    rod(S, [x - 0.011, 0.138, z - 0.012], [x + 0.011, 0.17, z], 0.009, 'sand', 5);
  }
  face(S, 0.3, 0.32, 0.1, 0.042);
  bx(S, 0.08, 0.02, 0.02, 'night', 0, 0.22, 0.33, 0); // the smile
};

// ---- PLUSH DUCK (common): a round butter duckling, an orange bill and feet, stub wings, a little curl of a tail. ----
const plushDuck: Build = (g) => {
  sph(g, 0.26, 'butter', 0, 0.24, -0.02).scale.set(1.05, 0.85, 1.15);
  sph(g, 0.18, 'butter', 0, 0.56, 0.06);
  for (const s of [-1, 1]) {
    sph(g, 0.12, 'gold', s * 0.24, 0.26, -0.02).scale.set(0.5, 0.8, 1.2); // wings
    rb(g, 0.12, 0.05, 0.16, 'orange', s * 0.1, 0, 0.16, 0.02); // feet
  }
  sph(g, 0.1, 'orange', 0, 0.52, 0.24).scale.set(1.3, 0.5, 1); // the bill
  cy(g, 0.0, 0.07, 0.14, 'butter', 0, 0.36, -0.3, 6).rotation.x = -0.9; // tail
  face(g, 0.6, 0.21, 0.08, 0.032);
  cy(g, 0.0, 0.04, 0.1, 'gold', 0.02, 0.72, 0.04, 5).rotation.z = -0.4; // a tuft
};

// ---- TOY BARROW (common, floor): a little red seed barrow on a big oak wheel, three tan seed sacks and a green sprout in the tray. ----
const toyBarrow: Build = (g) => {
  disc(g, 0.15, 0.08, 'oak', 0, 0.15, 0.3, 12);
  disc(g, 0.06, 0.1, 'walnut', 0, 0.15, 0.3, 8);
  rb(g, 0.46, 0.2, 0.5, 'tan', 0, 0.16, -0.02, 0.05);
  bx(g, 0.5, 0.04, 0.54, 'oak', 0, 0.35, -0.02, 0.015); // the rim
  for (const s of [-1, 1]) {
    rod(g, [s * 0.16, 0.2, 0.24], [s * 0.2, 0.3, -0.42], 0.025, 'walnut', 5); // handles
    rod(g, [s * 0.17, 0.18, -0.24], [s * 0.18, 0.024, -0.26], 0.022, 'walnut', 5); // legs
  }
  for (const [x, z, r] of [[-0.1, -0.08, 0.1], [0.1, 0.02, 0.11], [0.0, -0.16, 0.09]] as const) {
    sph(g, r, 'tan', x, 0.4, z).scale.set(1, 0.85, 1);
    dot(g, 0.025, 'walnut', x, 0.4 + r * 0.8, z);
  }
  cy(g, 0.01, 0.015, 0.12, 'green', 0.04, 0.4, 0.12, 4);
  for (const s of [-1, 1]) sph(g, 0.04, 'green', 0.04 + s * 0.04, 0.53, 0.12).scale.set(1.3, 0.5, 0.8);
};

/** A round sun with n soft rays, facing +z, centre (0, y). */
function sunPts(R: number, r: number, n: number): [number, number][] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / n;
    const k = i % 2 ? r : R;
    return [Math.cos(a) * k, Math.sin(a) * k] as [number, number];
  });
}

// ---- SUN STICKER (common, wall): pairs with the star and the moon: a tin edge, copper rays and a grinning face. ----
const stickerSun: Build = (g) => {
  charmHook(g, 0, 0.855);
  ex(g, sunPts(0.355, 0.26, 10), 0.05, 'steel', 0, 0.5, WALL, 0.02);
  ex(g, sunPts(0.3, 0.22, 10), 0.05, 'rust', 0, 0.5, WALL + 0.045, 0.02);
  disc(g, 0.19, 0.05, 'gold', 0, 0.5, WALL + 0.12, 16);
  for (const s of [-1, 1]) {
    dot(g, 0.028, 'night', s * 0.07, 0.54, WALL + 0.15);
    dot(g, 0.03, 'rose', s * 0.12, 0.47, WALL + 0.145).scale.set(1, 0.6, 0.5);
  }
  bx(g, 0.1, 0.022, 0.012, 'rust', 0, 0.43, WALL + 0.15, 0);
};

// ---- PAPER LANTERN (common, wall, toggle + light): an oak bracket, a round crimson paper lantern with ribs, brass caps and a tassel; the
// paper glows softly (the type's light row switches with it). ----
const paperLantern: Build = (g) => {
  rb(g, 0.12, 0.16, 0.06, 'walnut', 0, 0.78, WALL + 0.03, 0.02); // the wall plate
  rod(g, [0, 0.86, WALL + 0.06], [0, 0.86, 0.22], 0.025, 'oak', 6); // the arm
  rod(g, [0, 0.86, 0.22], [0, 0.72, 0.22], 0.008, 'walnut', 4); // the cord
  const paper = glow('crimson', 0.55);
  sph(g, 0.2, paper, 0, 0.5, 0.22).scale.set(1, 1.1, 1);
  for (const y of [0.4, 0.5, 0.6]) ring(g, y === 0.5 ? 0.205 : 0.18, 0.01, 'walnut', 0, y, 0.22, 14);
  cy(g, 0.08, 0.1, 0.05, brass(), 0, 0.69, 0.22, 10);
  cy(g, 0.1, 0.08, 0.05, brass(), 0, 0.27, 0.22, 10);
  cy(g, 0.02, 0.05, 0.12, 'butter', 0, 0.14, 0.22, 6); // the tassel
};

// ---- PLUSH BAT (rare): a plum bat hanging upside down from a little walnut perch, wings wrapped, ears down; it swings gently (live). ----
const plushBat: Build = (g) => {
  rb(g, 0.4, 0.05, 0.3, 'walnut', 0, 0, 0, 0.02);
  rb(g, 0.06, 0.78, 0.06, 'oak', -0.15, 0.04, -0.06, 0.015);
  rod(g, [-0.17, 0.8, -0.06], [0.2, 0.8, -0.06], 0.025, 'oak', 6);
  bx(g, 0.24, 0.02, 0.02, 'sky', -0.15, 0.06, 0.0, 0); // the rare trim on the stand
  const B = live(g, 0.06, 0.8, -0.04, { sway: [0.12, 0.35] });
  for (const s of [-1, 1]) rod(B, [s * 0.04, 0, 0], [s * 0.04, -0.08, 0], 0.015, 'dusk', 4); // feet gripping the bar
  sph(B, 0.14, 'plum', 0, -0.24, 0).scale.set(1, 1.15, 0.9); // body
  for (const s of [-1, 1]) {
    const w = ex(B, [[0, 0.1], [0.12, 0.06], [0.14, -0.14], [0.06, -0.2], [0, -0.16]], 0.03, 'dusk', 0, 0, 0, 0.01);
    w.position.set(s * 0.08, -0.16, 0.04);
    if (s < 0) w.rotation.y = Math.PI;
  }
  sph(B, 0.13, 'plum', 0, -0.46, 0.02); // head, upside down
  for (const s of [-1, 1]) cy(B, 0.06, 0.0, 0.12, 'plum', s * 0.08, -0.66, 0.01, 4); // ears pointing down
  for (const s of [-1, 1]) {
    dot(B, 0.03, 'night', s * 0.05, -0.49, 0.12);
    dot(B, 0.01, 'white', s * 0.05 + 0.008, -0.5, 0.15);
  }
  bx(B, 0.05, 0.02, 0.02, 'white', 0, -0.4, 0.13, 0); // a tiny fang smile
};

// ---- RATTLES THE PLUSH SKELETON (rare, rattle on tap): a cream plush with a white skull face, dusk eye holes, stitched ribs, floppy bone
// arms and legs and a sky bow tie. ----
const plushSkeleton: Build = (g) => {
  // A spare plush bone lying by his feet (static).
  cyX(g, 0.03, 0.22, 'white', 0.18, 0.035, 0.28, 6);
  for (const s of [-1, 1]) for (const dz of [-0.025, 0.025]) dot(g, 0.035, 'white', 0.18 + s * 0.11, 0.035, 0.28 + dz);
  const R = live(g, 0, 0.009, 0, { poke: 'shake' });
  plush(R, { body: 'cream', belly: 'white', ear: 'none' });
  for (const s of [-1, 1]) disc(R, 0.06, 0.02, 'dusk', s * 0.1, 0.62, 0.215, 10);
  cy(R, 0.0, 0.03, 0.03, 'dusk', 0, 0.54, 0.24, 3).rotation.x = Math.PI / 2; // the nose hole
  for (let i = 0; i < 4; i++) bx(R, 0.02, 0.05, 0.012, 'cream', -0.06 + i * 0.04, 0.47, 0.235, 0); // teeth
  for (const y of [0.16, 0.23, 0.3]) bx(R, 0.2, 0.025, 0.02, 'silver', 0, y, 0.21, 0.008); // stitched ribs
  for (const s of [-1, 1]) {
    rod(R, [s * 0.25, 0.3, 0.06], [s * 0.36, 0.12, 0.12], 0.025, 'white', 5); // floppy arm bones
    dot(R, 0.04, 'white', s * 0.36, 0.12, 0.12);
  }
  rb(R, 0.06, 0.06, 0.04, 'sky', 0, 0.38, 0.22, 0.02);
  for (const s of [-1, 1]) cy(R, 0.0, 0.05, 0.08, 'sky', s * 0.05, 0.41, 0.22, 4).rotation.z = s * Math.PI / 2;
};

// ---- TOY WINDMILL (rare, floor, toggle): a cream tower on a carved foot, a crimson cap and walnut door, four oak-and-cream sails that turn while it is
// switched on (live spin about the front axis, offStill). ----
const toyWindmill: Build = (g) => {
  cy(g, 0.36, 0.4, 0.07, 'tan', 0, 0, 0, 12);
  cy(g, 0.17, 0.26, 0.82, 'cream', 0, 0.07, 0, 10);
  cy(g, 0.0, 0.24, 0.26, 'crimson', 0, 0.89, 0, 10);
  rb(g, 0.13, 0.2, 0.04, 'walnut', 0, 0.07, 0.24, 0.03);
  disc(g, 0.05, 0.04, 'sky', 0, 0.5, 0.2, 8); // a round window, the rare trim
  cyX(g, 0.03, 0.2, 'walnut', 0, 0.82, 0.2, 6).rotation.set(Math.PI / 2, 0, 0); // the axle
  // The sails turn about the front axis: the group's y axis points to +z (rotation.x = PI/2), livePose spins it round its y.
  const S = live(g, 0, 0.82, 0.3, { spin: 1.6, offStill: true });
  S.rotation.x = Math.PI / 2;
  dot(S, 0.05, brass(), 0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const arm = new THREE.Group();
    arm.rotation.y = a;
    S.add(arm);
    bx(arm, 0.04, 0.025, 0.36, 'oak', 0, -0.012, 0.2, 0);
    bx(arm, 0.13, 0.018, 0.26, 'cream', 0.06, -0.009, 0.24, 0);
  }
};

// ---- FAIR BUNTING (rare, wall 64 wide): a cord between two brass hooks, sagging, with seven felt flags on a cream and madder repeat;
// the string sways (live). ----
const fairBunting: Build = (g, w) => {
  const hw = w / 2 - 0.06;
  for (const s of [-1, 1]) {
    dot(g, 0.04, 'gold', s * hw, 0.84, WALL + 0.05);
    dot(g, 0.024, 'sky', s * hw, 0.84, WALL + 0.084); // rare enamel pin
  }
  const B = live(g, 0, 0.84, WALL + 0.06, { sway: [0.025, 0.3] });
  const N = 7;
  const sag = (x: number): number => -0.14 * (1 - (x / hw) ** 2);
  const pts: [number, number][] = Array.from({ length: 9 }, (_, i) => {
    const x = -hw + (i * 2 * hw) / 8;
    return [x, sag(x)];
  });
  for (let i = 0; i < pts.length - 1; i++) rod(B, [pts[i]![0], pts[i]![1], 0], [pts[i + 1]![0], pts[i + 1]![1], 0], 0.012, 'walnut', 4);
  const cols = ['crimson', 'cream', 'forest', 'sand', 'forest', 'cream', 'crimson'] as const;
  for (let i = 0; i < N; i++) {
    const x = -hw + ((i + 0.5) * 2 * hw) / N;
    const y = sag(x);
    ex(B, [[-0.1, 0], [0.1, 0], [0, -0.24]], 0.025, cols[i]!, x, y - 0.01, 0.0, 0.008);
  }
};

// ---- PLUSH BONE KING (ultra rare): the boss made soft: a cream skull plush in a plum cape with a cream fur collar, glowing cyan eyes, a
// gilded crown sitting crooked (with crimson gems and a glint) and a little bone sceptre. ----
const plushBoneKing: Build = (g) => {
  ex(g, [[-0.3, 0.55], [0.3, 0.55], [0.36, 0], [-0.36, 0]], 0.05, 'plum', 0, 0.02, -0.26, 0.02); // the cape behind
  const P = new THREE.Group();
  P.position.y = 0.009;
  g.add(P);
  plush(P, { body: 'cream', belly: 'sand', ear: 'none' });
  ring(g, 0.2, 0.05, 'cream', 0, 0.42, 0.02, 12); // the fur collar
  const eye = glow('cyan', 2.0);
  for (const s of [-1, 1]) {
    disc(g, 0.065, 0.02, 'night', s * 0.1, 0.62, 0.215, 10);
    dot(g, 0.028, eye, s * 0.1, 0.62, 0.235);
  }
  for (let i = 0; i < 4; i++) bx(g, 0.022, 0.05, 0.012, 'cream', -0.06 + i * 0.04, 0.5, 0.235, 0);
  // The crown, askew.
  const C = new THREE.Group();
  C.position.set(0.05, 0.8, 0.02);
  C.rotation.z = -0.3;
  g.add(C);
  cy(C, 0.14, 0.12, 0.08, brass(), 0, 0, 0, 10);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    cy(C, 0.0, 0.04, 0.09, brass(), Math.sin(a) * 0.12, 0.08, Math.cos(a) * 0.12, 4);
  }
  dot(C, 0.03, 'crimson', 0, 0.04, 0.135);
  const G = live(C, 0, 0.1, 0.13, { glint: [0.12, 3.6] });
  dot(G, 0.02, glow('white', 2.2), 0, 0, 0);
  // The sceptre: a bone with a gold knob.
  rod(g, [0.3, 0.1, 0.12], [0.36, 0.56, 0.08], 0.025, 'cream', 5);
  dot(g, 0.05, brass(), 0.36, 0.58, 0.08);
};

// ---- TOY TAVERN (ultra rare, floor, toggle + light): your tavern as a doll's house: cream walls with walnut timbers, a rust roof and a
// chimney, glowing windows, a door, a little hanging sign with a gold mug; a glint crosses the roof (live). ----
const toyTavern: Build = (g) => {
  rb(g, 0.84, 0.06, 0.78, 'tan', 0, 0, 0, 0.03); // the carved wooden plinth
  rb(g, 0.64, 0.46, 0.5, 'cream', 0, 0.06, 0, 0.03);
  for (const x of [-0.3, 0.3]) bx(g, 0.04, 0.45, 0.02, 'walnut', x, 0.06, 0.255, 0); // front timbers
  bx(g, 0.64, 0.035, 0.02, 'walnut', 0, 0.29, 0.255, 0);
  const lit = glow('butter', 1.7);
  for (const x of [-0.16, 0.16]) {
    bx(g, 0.12, 0.1, 0.02, lit, x, 0.36, 0.25, 0);
    bx(g, 0.12, 0.1, 0.02, lit, x, 0.14, 0.25, 0);
  }
  rb(g, 0.1, 0.18, 0.03, 'walnut', 0.0, 0.06, 0.255, 0.015); // door
  // The roof: two slopes and a ridge.
  for (const s of [-1, 1]) {
    const r = rb(g, 0.76, 0.05, 0.36, 'rust', 0, 0, 0, 0.02); // a clay-tiled roof
    r.position.set(0, 0.62, s * 0.14);
    r.rotation.x = s * 0.7;
  }
  bx(g, 0.78, 0.04, 0.05, 'walnut', 0, 0.74, 0, 0.01);
  rb(g, 0.1, 0.22, 0.1, 'slate', 0.22, 0.62, -0.1, 0.02); // chimney
  // The sign on a bracket.
  rod(g, [-0.33, 0.42, 0.18], [-0.4, 0.42, 0.3], 0.012, 'walnut', 4);
  rb(g, 0.04, 0.1, 0.12, 'oak', -0.4, 0.28, 0.3, 0.01);
  dot(g, 0.025, brass(), -0.38, 0.33, 0.3);
  const G = live(g, 0, 0.76, 0.1, { glint: [0.3, 4.4] });
  dot(G, 0.022, glow('white', 2.2), 0, 0, 0);
};

// ---- BARRELBY (legendary): the PocketBarrel mascot plush: a fat oak barrel body with GOLD hoops, a foam top, stub arms and feet, a happy
// face on the staves; a gold sheen crosses him slowly and now and then he winks (live), a soft gold light. ----
const barrelby: Build = (g) => {
  const gold = brass();
  for (const s of [-1, 1]) sph(g, 0.1, 'walnut', s * 0.13, 0.062, 0.12).scale.set(1, 0.6, 1.3); // feet
  cy(g, 0.25, 0.25, 0.62, 'oak', 0, 0.06, 0, 14);
  sph(g, 0.29, 'oak', 0, 0.37, 0).scale.set(1, 1.05, 1);
  for (const y of [0.14, 0.6]) ring(g, y === 0.14 ? 0.27 : 0.27, 0.028, gold, 0, y, 0, 16);
  ring(g, 0.3, 0.03, gold, 0, 0.37, 0, 16);
  // Foam on top.
  sph(g, 0.2, 'cream', 0, 0.68, 0).scale.set(1.2, 0.55, 1.2);
  for (const [x, z] of [[-0.12, 0.06], [0.1, -0.05], [0.02, 0.12]] as const) dot(g, 0.08, 'cream', x, 0.74, z);
  for (const s of [-1, 1]) {
    sph(g, 0.08, 'oak', s * 0.31, 0.36, 0.04); // stub arms
    dot(g, 0.04, 'night', s * 0.1, 0.46, 0.28);
    dot(g, 0.013, 'cream', s * 0.1 + 0.012, 0.475, 0.315);
    dot(g, 0.045, 'rose', s * 0.17, 0.38, 0.26).scale.set(1, 0.6, 0.5);
  }
  rb(g, 0.12, 0.04, 0.03, 'walnut', 0, 0.34, 0.28, 0.015); // the grin
  ex(g, starPts(0.06, 0.028), 0.02, gold, 0, 0.22, 0.27, 0.006); // a gold star badge
  // The wink: an oak eyelid over the right eye, shown for a moment now and then (glint without travel).
  const W = live(g, 0.1, 0.46, 0.292, { glint: [0, 5.3] });
  bx(W, 0.1, 0.022, 0.02, 'walnut', 0, -0.011, 0, 0);
  dot(W, 0.045, 'oak', 0, 0.005, -0.012).scale.set(1, 1, 0.5);
  // The sheen: a soft gold band that crosses his front.
  const S = live(g, 0, 0.4, 0.31, { glint: [0.22, 4.1] });
  bx(S, 0.03, 0.42, 0.01, glow('butter', 1.4), 0, -0.21, 0, 0);
};

/** The 12 prizes by furniture type id (registered in models.ts HAND_MADE). */
export const CLAW_SHELF2_MODELS: Record<string, Build> = {
  claw_plush_slime: plushSlime,
  claw_plush_duck: plushDuck,
  claw_toy_barrow: toyBarrow,
  claw_sticker_sun: stickerSun,
  claw_paper_lantern: paperLantern,
  claw_plush_bat: plushBat,
  claw_plush_skeleton: plushSkeleton,
  claw_toy_windmill: toyWindmill,
  claw_fair_bunting: fairBunting,
  claw_plush_bone_king: plushBoneKing,
  claw_toy_tavern: toyTavern,
  claw_barrelby: barrelby,
};

