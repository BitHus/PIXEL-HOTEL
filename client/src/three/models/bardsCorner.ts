// MI-14 BARD'S CORNER (docs/PLAN-MORE-ITEMS-10DEC.md): the 9 stage and music pieces, each its OWN chunky model in the language of
// models/fishersRest.ts and bedchamber.ts (fat rounded parts, few tones per material, light from the top-left, no black surfaces).
// Built facing +z ('down'), centred on the footprint, floor at y = 0; wall pieces have their back on the wall plane (WALL).
// Rank look (owner L19: rare things must LOOK rare):
//   common     oak, walnut and cream, one crimson or butter accent; the footlights burn (data light row, toggle);
//   rare       brass fittings and pewter + a small motion (the lute's ribbon sways, a glint runs along the whistles, the curtain's
//              drapes gather open and fall shut on a tap, the applause bell swings);
//   ultra rare the hurdy-gurdy: crimson and gold, its WHEEL TURNS (live spin about the body), a glow rosette, two glints, a light row.
// MOVING PARTS are live groups with a rareFinds LiveRecipe: models/common.ts keeps them dynamic, room/rareFindLife3d.ts moves them (it also
// takes BARDS_CORNER_PIECES). Budget per piece (bardsCorner.test.ts): <= 10 calls, <= 2,400 triangles.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { brass, bx, cy, glow, iron, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot } from './chunky2.ts';
import type { LiveRecipe } from './rareFinds.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const cord = (): THREE.Material => matLook('sand', { rough: 0.95 });
const skin = (): THREE.Material => matLook('cream', { rough: 0.9 });
const velvet = (): THREE.Material => matLook('crimson', { rough: 0.95 });
// BIG-TAV-0 slice D (20 Dec): the second fold tone is the madder shade plum (it was pure red, a loud big face).
const velvetLit = (): THREE.Material => matLook('plum', { rough: 0.95 });

/** A live group at (x, y, z) with its motion recipe (room/rareFindLife3d.ts). */
function live(p: THREE.Object3D, x: number, y: number, z: number, r: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...r } satisfies LiveRecipe;
  p.add(l);
  return l;
}

// ---- STAGE BOARDS (common, 2 x 2 cells, walked over like a rug): a low walnut frame, six oak and tan boards, a crimson lip at the front. ----
function stageBoards(g: THREE.Group, w: number, d: number): void {
  bx(g, w * 0.96, 0.07, d * 0.96, 'oak', 0, 0, 0, 0.02);
  for (let i = 0; i < 6; i++) {
    const z = (i - 2.5) * d * 0.158;
    bx(g, w * 0.94, 0.045, d * 0.15, i % 2 === 0 ? 'tan' : 'sand', 0, 0.07, z, 0.01);
  }
  bx(g, w * 0.96, 0.035, 0.05, 'crimson', 0, 0.06, d * 0.46, 0.01);
  for (const x of [-0.42, 0.42]) for (const z of [-0.6, 0, 0.6]) dot(g, 0.014, iron('steel'), x * w, 0.118, z * d * 0.5);
}

// ---- SONG STAND (common): an oak tripod, oak stem and tilted music desk with a raised lip. ----
function songStand(g: THREE.Group): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * 0.24, z = Math.sin(a) * 0.24;
    cy(g, 0.071, 0.078, 0.075, 'oak', x, 0, z, 8);
    rod(g, [x, 0.055, z], [0, 0.39, 0], 0.07, 'oak', 8);
  }
  cy(g, 0.07, 0.08, 0.76, 'oak', 0, 0.37, 0, 10);
  cy(g, 0.09, 0.1, 0.07, 'gold', 0, 0.37, 0, 10);
  const desk = new THREE.Group();
  desk.position.set(0, 1.12, 0.02);
  desk.rotation.x = -0.5;
  g.add(desk);
  // Thicken the back while keeping the original face and reading height.
  rb(desk, 0.6, 0.42, 0.12, 'tan', 0, 0, -0.04, 0.015);
  bx(desk, 0.62, 0.065, 0.12, 'walnut', 0, -0.04, 0.02, 0.018);
  for (const x of [-0.14, 0.14]) {
    bx(desk, 0.26, 0.34, 0.01, skin(), x, 0.03, 0.025, 0);
    for (let k = 0; k < 4; k++) bx(desk, 0.2, 0.012, 0.005, 'walnut', x, 0.1 + k * 0.06, 0.032, 0);
  }
}

// ---- FOOTLIGHTS (common, toggle): a low oak trough with three tin hoods facing the room and three candles behind them (butter flames). ----
function footlights(g: THREE.Group, w: number): void {
  rb(g, w * 0.88, 0.12, 0.3, 'oak', 0, 0, 0, 0.03);
  bx(g, w * 0.9, 0.03, 0.32, 'walnut', 0, 0.12, 0, 0.01);
  for (const x of [-0.3, 0, 0.3]) {
    const xx = x * w;
    bx(g, 0.2, 0.26, 0.03, iron('steel'), xx, 0.12, 0.12, 0.01); // the hood that shields the room from the flame
    cy(g, 0.035, 0.04, 0.12, 'cream', xx, 0.15, -0.03, 8);
    sph(g, 0.03, glow('butter', 1.8), xx, 0.31, -0.03).scale.set(1, 1.6, 1);
  }
}

// ---- HAND DRUM (common, music): a tapered oak drum, a cream skin, a rust band, sand rope lacing to a low ring, a walnut beater. ----
function handDrum(g: THREE.Group): void {
  cy(g, 0.27, 0.21, 0.56, 'oak', 0, 0, 0, 14);
  cy(g, 0.285, 0.285, 0.03, skin(), 0, 0.56, 0, 14);
  cy(g, 0.282, 0.27, 0.07, 'rust', 0, 0.46, 0, 14);
  ring(g, 0.235, 0.016, cord(), 0, 0.16, 0, 14);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = a + Math.PI / 8;
    rod(g, [Math.cos(a) * 0.282, 0.46, Math.sin(a) * 0.282], [Math.cos(b) * 0.238, 0.17, Math.sin(b) * 0.238], 0.008, cord(), 4);
  }
  rod(g, [0.18, 0.6, 0.04], [-0.12, 0.6, 0.16], 0.014, 'walnut', 5);
  sph(g, 0.035, skin(), 0.18, 0.6, 0.04);
}

// ---- LUTE STAND (rare, music): a walnut stand with a gilded cradle, a round-backed oak lute leaning in it (gold rosette, cream strings,
// a bent-back pegbox), a crimson ribbon on the pegbox that sways (live). ----
function luteStand(g: THREE.Group): void {
  rb(g, 0.5, 0.05, 0.12, 'oak', 0, 0, 0.05, 0.02);
  rb(g, 0.12, 0.05, 0.44, 'oak', 0, 0, 0, 0.02);
  rod(g, [0, 0.04, -0.12], [0, 1.0, -0.16], 0.025, 'oak', 6);
  bx(g, 0.42, 0.04, 0.12, iron('gold'), 0, 0.16, 0.08, 0.01); // the gilded cradle
  for (const x of [-0.2, 0.2]) {
    bx(g, 0.04, 0.1, 0.12, iron('gold'), x, 0.16, 0.08, 0.01);
    disc(g, 0.033, 0.018, iron('steel'), x, 0.21, 0.145, 8);
  }
  // The lute leans back against the pole, its face to the room.
  const lute = new THREE.Group();
  lute.position.set(0, 0.2, 0.06);
  lute.rotation.x = -0.18;
  g.add(lute);
  const body = sph(lute, 0.22, 'tan', 0, 0.2, 0);
  body.scale.set(1, 1.2, 0.55);
  disc(lute, 0.2, 0.02, 'sand', 0, 0.2, 0.11, 18); // the sound board
  dot(lute, 0.05, 'walnut', 0, 0.26, 0.12);
  ring(lute, 0.055, 0.008, iron('gold'), 0, 0.26, 0.12, 12).rotation.x = 0;
  bx(lute, 0.12, 0.03, 0.03, 'walnut', 0, 0.06, 0.12, 0); // the bridge
  rb(lute, 0.08, 0.52, 0.05, 'walnut', 0, 0.42, 0.04, 0.015); // the neck
  const head = new THREE.Group();
  head.position.set(0, 0.92, 0.04);
  head.rotation.x = -0.9;
  lute.add(head);
  rb(head, 0.08, 0.2, 0.05, 'walnut', 0, 0, 0, 0.015);
  for (const y of [0.04, 0.1, 0.16]) for (const s of [-1, 1]) dot(head, 0.016, skin(), s * 0.055, y, 0);
  for (const x of [-0.03, -0.01, 0.01, 0.03]) bx(lute, 0.006, 0.86, 0.006, skin(), x, 0.08, 0.13, 0); // strings
  const L = live(head, 0, 0.18, 0.03, { sway: [0.18, 0.4] });
  bx(L, 0.03, 0.22, 0.01, 'crimson', 0.03, -0.22, 0, 0);
  bx(L, 0.03, 0.16, 0.01, 'crimson', -0.02, -0.16, 0.005, 0);
}

// ---- WHISTLE RACK (rare, wall, music): a walnut board with pewter rails, five tin whistles in brass clips stepped like pipes (each a
// dark fipple and finger holes), a glint that runs across them (live). ----
function whistleRack(g: THREE.Group, w: number): void {
  rb(g, w * 0.92, 0.62, 0.05, 'walnut', 0, 0.52, WALL + 0.03, 0.02);
  bx(g, w * 0.94, 0.03, 0.04, iron('steel'), 0, 0.5, WALL + 0.05, 0.01);
  bx(g, w * 0.94, 0.03, 0.04, iron('steel'), 0, 1.13, WALL + 0.05, 0.01);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * w * 0.17;
    const len = 0.5 - i * 0.05;
    const y0 = 0.58 + i * 0.025;
    cy(g, 0.026, 0.026, len, iron('silver'), x, y0, WALL + 0.12, 8);
    cy(g, 0.03, 0.028, 0.08, 'walnut', x, y0 + len - 0.07, WALL + 0.12, 8); // the fipple
    for (let k = 0; k < 3; k++) dot(g, 0.009, 'dusk', x, y0 + 0.1 + k * 0.07, WALL + 0.148);
    bx(g, 0.07, 0.03, 0.06, iron('gold'), x, y0 + len * 0.5, WALL + 0.09, 0.005); // the clip
  }
  dot(g, 0.04, iron('gold'), 0, 1.2, WALL + 0.06);
  const L = live(g, 0, 0.88, WALL + 0.16, { glint: [w * 0.36, 3.6] });
  dot(L, 0.03, glow('white', 2.2), 0, 0, 0);
}

// ---- STAGE CURTAIN (rare, wall, toggle): a walnut pole with gilded finials, a crimson valance with a gold fringe, two velvet drapes
// that stand gathered open (piece on) and fall shut (piece off); gold tie-back tassels at the sides. ----
function drape(p: THREE.Object3D, side: number, w: number): void {
  // Built from the pivot (the outer edge) inward, so a gather (x scale) pulls it to the side.
  const width = w * 0.46;
  for (let i = 0; i < 5; i++) {
    const x = -side * (i + 0.5) * (width / 5);
    rb(p, width / 5 + 0.02, 1.5, 0.06 + (i % 2) * 0.03, i % 2 === 0 ? velvet() : velvetLit(), x, -1.55, (i % 2) * 0.02, 0.02);
  }
  bx(p, width, 0.04, 0.1, brass(), -side * width * 0.5, -1.58, 0.02, 0.01); // the gilded hem
}
function stageCurtain(g: THREE.Group, w: number): void {
  rod(g, [-w * 0.45, 1.9, WALL + 0.12], [w * 0.45, 1.9, WALL + 0.12], 0.035, 'walnut', 8);
  for (const s of [-1, 1]) {
    sph(g, 0.055, brass(), s * w * 0.46, 1.9, WALL + 0.12);
    rod(g, [s * w * 0.42, 1.9, WALL + 0.04], [s * w * 0.42, 1.9, WALL + 0.12], 0.02, iron('steel'), 4);
    // The tie-back tassel.
    rod(g, [s * w * 0.44, 1.0, WALL + 0.06], [s * w * 0.44, 0.86, WALL + 0.2], 0.012, brass(), 4);
    cy(g, 0.04, 0.02, 0.14, brass(), s * w * 0.44, 0.7, WALL + 0.2, 8);
  }
  bx(g, w * 0.92, 0.24, 0.07, velvet(), 0, 1.62, WALL + 0.15, 0.02);
  for (let i = 0; i < 7; i++) dot(g, 0.07, velvet(), (i - 3) * w * 0.13, 1.63, WALL + 0.17).scale.set(1, 0.6, 0.4);
  bx(g, w * 0.92, 0.04, 0.08, brass(), 0, 1.58, WALL + 0.16, 0.01); // the fringe
  for (const s of [-1, 1]) {
    const L = live(g, s * w * 0.46, 1.86, WALL + 0.1, { gather: 0.32 });
    drape(L, s, w);
  }
}

// ---- HURDY-GURDY (ultra rare, music): a crimson, round-backed body on a little walnut stand, a gilded key box with cream keys, a brass
// wheel with spokes and a crank at the tail that TURNS (live spin about the body), a glow rosette, pegs at the head, two glints. ----
function hurdyGurdy(g: THREE.Group): void {
  for (const [x, z] of [[-0.26, -0.16], [-0.26, 0.16], [0.26, 0]] as const) rod(g, [x * 0.8, 0.54, z * 0.6], [x, 0.016, z], 0.026, 'oak', 5);
  rb(g, 0.6, 0.06, 0.3, 'oak', 0, 0.52, 0, 0.02);
  // The body lies along x: head (pegs) to -x, the wheel to +x.
  const body = sph(g, 0.22, velvet(), 0.02, 0.72, 0);
  body.scale.set(1.55, 0.72, 0.95);
  bx(g, 0.58, 0.04, 0.34, 'oak', 0.02, 0.76, 0, 0.015); // the sound board
  rb(g, 0.42, 0.11, 0.12, brass(), -0.02, 0.8, 0.07, 0.02); // the gilded key box
  for (let i = 0; i < 6; i++) bx(g, 0.035, 0.05, 0.05, skin(), -0.2 + i * 0.07, 0.78, 0.15, 0.005);
  for (const z of [-0.06, -0.02]) bx(g, 0.54, 0.008, 0.008, skin(), 0.0, 0.81, z, 0); // the strings
  const rose = disc(g, 0.05, 0.01, glow('butter', 1.4), 0.18, 0.81, -0.08, 12);
  rose.rotation.x = 0;
  // The head with its pegs.
  rb(g, 0.14, 0.18, 0.12, 'oak', -0.34, 0.74, 0, 0.03);
  for (const z of [-0.04, 0.04]) for (const y of [0.84, 0.9]) dot(g, 0.02, brass(), -0.36, y, z + Math.sign(z) * 0.05);
  cy(g, 0.025, 0.03, 0.12, 'walnut', -0.36, 0.9, 0, 6);
  // The wheel: a holder turned so its y axis runs along x, then a live spin.
  const holder = new THREE.Group();
  holder.position.set(0.3, 0.76, 0);
  holder.rotation.z = -Math.PI / 2;
  g.add(holder);
  const W = live(holder, 0, 0, 0, { spin: 1.6 });
  cy(W, 0.15, 0.15, 0.04, brass(), 0, -0.02, 0, 16);
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    const spoke = bx(W, 0.26, 0.06, 0.03, 'walnut', 0, -0.03, 0, 0);
    spoke.rotation.y = a;
  }
  // The crank on the wheel's axle (turns with it).
  rod(W, [0, 0.02, 0], [0, 0.1, 0], 0.014, brass(), 4);
  rod(W, [0, 0.1, 0], [0.1, 0.1, 0], 0.014, brass(), 4);
  cy(W, 0.022, 0.022, 0.07, 'walnut', 0.1, 0.1, 0, 6);
  const A = live(g, 0.02, 0.88, 0.15, { glint: [0.22, 3.3] });
  dot(A, 0.025, glow('white', 2.2), 0, 0, 0);
  const B = live(g, 0.02, 0.72, 0.2, { glint: [0.26, 4.9] });
  dot(B, 0.022, glow('butter', 2.2), 0, 0, 0);
}

// ---- APPLAUSE BELL (rare, on a surface, music): a walnut base with a light oak cap, a little gallows of two posts and a crossbar, a brass bell
// that swings (live) with a clapper; a pewter ring on the bar. ----
function applauseBell(g: THREE.Group): void {
  rb(g, 0.42, 0.07, 0.26, 'walnut', 0, 0, 0, 0.02);
  bx(g, 0.44, 0.02, 0.28, 'tan', 0, 0.06, 0, 0.005);
  for (const s of [-1, 1]) rod(g, [s * 0.16, 0.07, 0], [s * 0.16, 0.58, 0], 0.022, 'oak', 6);
  rod(g, [-0.19, 0.58, 0], [0.19, 0.58, 0], 0.024, 'oak', 6);
  ring(g, 0.03, 0.008, iron('steel'), 0, 0.565, 0, 6).rotation.x = 0;
  const L = live(g, 0, 0.55, 0, { sway: [0.12, 0.6] });
  cy(L, 0.04, 0.12, 0.2, iron('gold'), 0, -0.26, 0, 14);
  ring(L, 0.12, 0.012, iron('gold'), 0, -0.26, 0, 14);
  dot(L, 0.03, iron('gold'), 0, -0.04, 0);
  rod(L, [0, -0.08, 0], [0, -0.26, 0], 0.008, iron('steel'), 4);
  dot(L, 0.025, iron('steel'), 0, -0.28, 0);
}

/** The 9 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const BARDS_CORNER_MODELS: Record<string, Build> = {
  stage_boards: stageBoards,
  song_stand: (g) => songStand(g),
  footlights: (g, w) => footlights(g, w),
  hand_drum: (g) => handDrum(g),
  lute_stand: (g) => luteStand(g),
  whistle_rack: (g, w) => whistleRack(g, w),
  stage_curtain: (g, w) => stageCurtain(g, w),
  hurdy_gurdy: (g) => hurdyGurdy(g),
  applause_bell: (g) => applauseBell(g),
};
