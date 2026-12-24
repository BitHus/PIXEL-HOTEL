// MI-1 SNUG BEDCHAMBER (docs/PLAN-MORE-ITEMS-10DEC.md): the 12 hotel-room pieces, each its OWN chunky model in the language of
// models/chunky*.ts (fat rounded parts, few tones per material, light from the top-left, no black surfaces). Built facing +z ('down'),
// centred on the footprint, floor at y = 0; wall pieces have their back on the wall plane (WALL).
// Rank look (owner L19: rare things must LOOK rare; world rank colours as in rareFinds.ts):
//   common     plain wood, cloth and straw, one warm accent;
//   rare       a gilded part and a base trim (pewter on the rockers and warming pan);
//   ultra rare that + a light (data light row) + an orchid trim + MOTION: the Starcanopy's stars drift under the canopy.
// MOVING PARTS are live groups (userData.live + a BedLive recipe): models/common.ts bakes them on their own and keeps them as dynamic
// children (never merged into the room batch); room/bedchamberLife3d.ts moves them (the canopy stars drift, the rocking chair rocks
// while you sit in it). Budget per piece (bedchamber.test.ts): <= 10 draw calls and <= 2,400 triangles, live parts and flames included.
// Every lie seat's mattress top is in BED_TOP (the avatar lies on it).
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, iron, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot, ex, starPts } from './chunky2.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const SKY_TRIM = 'sky'; // rare trim (world rank colour)
const ORCHID_TRIM = 'orchid'; // ultra rare trim

/** How a bedchamber live part moves (room/bedchamberLife3d.ts reads it from userData). */
export interface BedLive {
  live: true;
  /** 'drift' = turns slowly and bobs (canopy stars); 'rock' = the whole chair rocks while the own avatar sits in it;
   *  'lid' = the box bed's roof, hidden while the own avatar lies inside (T13-2: the roof hid the sleeper completely). */
  bed: 'drift' | 'rock' | 'lid';
}

/** A live group at (x, y, z). */
function live(g: THREE.Object3D, x: number, y: number, z: number, bed: BedLive['bed']): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, bed } satisfies BedLive;
  g.add(l);
  return l;
}

/** The mattress top of each lie seat (world units): the avatar lies on it (game/places3d.ts). */
export const BED_TOP: Readonly<Record<string, number>> = { straw_pallet: 0.34, box_bed: 0.56, starcanopy_bed: 0.6 };
/** The seat top of the new sit seats (world units): the avatar sits on it. */
export const BED_SEAT_TOP: Readonly<Record<string, number>> = { blanket_chest: 0.62, rocking_chair: 0.52 };

// ---- STRAW PALLET (common): a low slatted frame, a fat straw mattress with tufts, a folded cream blanket and a lumpy pillow. ----
function strawPallet(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.94, 0.12, d * 0.96, 'oak', 0, 0, 0, 0.03);
  for (const z of [-0.6, 0, 0.6]) bx(g, w * 0.98, 0.04, 0.1, 'walnut', 0, 0.1, z, 0.015);
  rb(g, w * 0.86, 0.2, d * 0.9, 'sand', 0, 0.13, 0, 0.08, 2);
  // Straw tufts poking out of the seams.
  for (const [x, z, r] of [[-0.42, 0.5, 0.3], [0.42, -0.3, -0.4], [-0.42, -0.7, 0.2], [0.4, 0.75, -0.3]] as const) bx(g, 0.1, 0.03, 0.05, 'tan', x, 0.26, z, 0).rotation.y = r;
  // The folded blanket over the foot half, a cream band with a crimson stripe.
  rb(g, w * 0.9, 0.08, d * 0.36, 'cream', 0, 0.29, d * 0.22, 0.04);
  bx(g, w * 0.92, 0.03, 0.08, 'crimson', 0, 0.355, d * 0.12, 0.01);
  // A lumpy pillow at the head.
  rb(g, w * 0.66, 0.12, 0.3, 'white', 0, 0.3, -d * 0.36, 0.06, 2);
}

// ---- NIGHTSTAND (common): a little oak cupboard on fat feet, walnut drawer fronts with a brass knob, a light top at 30 px (the data top). ----
function nightstand(g: THREE.Group, w: number): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, 0.12, 0.1, 0.12, 'walnut', sx * w * 0.32, 0, sz * w * 0.32, 0.04);
  rb(g, w * 0.78, 0.74, w * 0.76, 'oak', 0, 0.1, 0, 0.05);
  rb(g, w * 0.66, 0.2, 0.04, 'walnut', 0, 0.6, w * 0.38, 0.02);
  sph(g, 0.04, brass(), 0, 0.7, w * 0.41);
  rb(g, w * 0.66, 0.36, 0.04, 'walnut', 0, 0.16, w * 0.38, 0.02);
  bx(g, 0.03, 0.12, 0.03, brass(), w * 0.22, 0.28, w * 0.41, 0);
  rb(g, w * 0.88, 0.0975, w * 0.86, 'sand', 0, 0.84, 0, 0.03); // the top surface at 0.9375 (30 px)
}

// ---- NIGHT CANDLE (common): a brass chamber stick with a ring handle, a fat cream candle with wax drips (a real light, it toggles). ----
function nightCandle(g: THREE.Group): void {
  cy(g, 0.17, 0.19, 0.04, brass(), 0, 0, 0, 12);
  cy(g, 0.08, 0.1, 0.05, brass(), 0, 0.04, 0, 10);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 5, 10), brass());
  handle.position.set(0.2, 0.09, 0);
  g.add(handle);
  cy(g, 0.06, 0.065, 0.24, 'cream', 0, 0.08, 0, 8);
  for (const [x, z, h] of [[0.055, 0.02, 0.09], [-0.04, 0.045, 0.06]] as const) cy(g, 0.016, 0.02, h, 'cream', x, 0.32 - h, z, 5);
  cy(g, 0.068, 0.068, 0.02, 'white', 0, 0.31, 0, 8);
  fire(g, 0, 0.33, 0, 0.065, 1.4, 2.6);
}

// ---- LINEN PRESS (common): a tall oak cupboard with a walnut cornice and plinth, two panelled doors with brass knobs, folded linen
// peeking out of the half-open bottom drawer. A tap opens your look (use 'mirror'). ----
function linenPress(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.96, 0.16, d * 0.92, 'walnut', 0, 0, 0, 0.04);
  rb(g, w * 0.9, 2.2, d * 0.82, 'oak', 0, 0.16, -0.02, 0.06);
  rb(g, w * 0.98, 0.16, d * 0.94, 'walnut', 0, 2.36, 0, 0.05);
  rb(g, w * 0.7, 0.08, d * 0.7, 'walnut', 0, 2.52, -0.02, 0.03);
  const front = d * 0.39;
  for (const s of [-1, 1]) {
    rb(g, w * 0.4, 1.42, 0.05, 'oak', s * w * 0.22, 0.84, front, 0.02);
    rb(g, w * 0.3, 1.16, 0.03, 'walnut', s * w * 0.22, 0.97, front + 0.03, 0.015);
    sph(g, 0.04, brass(), s * w * 0.05, 1.5, front + 0.06);
  }
  // The bottom drawer pulled out a little, a stack of folded linen in it (white and cream, a crimson ribbon).
  rb(g, w * 0.84, 0.5, 0.14, 'oak', 0, 0.22, front, 0.03);
  for (const [y, c, x] of [[0.6, 'white', -0.1], [0.66, 'cream', 0.08], [0.72, 'white', -0.02]] as const) rb(g, w * 0.36, 0.07, 0.22, c, x, y, front - 0.06, 0.03);
  bx(g, 0.04, 0.24, 0.24, 'crimson', -0.02, 0.6, front - 0.04, 0);
  sph(g, 0.04, brass(), 0, 0.47, front + 0.06);
}

// ---- WASHSTAND (common): an oak stand with a towel rail, a cream basin of clear water and a ewer; a tap gives a little splash (look only). ----
function washstand(g: THREE.Group, w: number): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, 0.09, 0.78, 0.09, 'oak', sx * w * 0.34, 0, sz * w * 0.32, 0.03);
  rb(g, w * 0.8, 0.07, w * 0.76, 'walnut', 0, 0.26, 0, 0.02);
  rb(g, w * 0.86, 0.1, w * 0.82, 'oak', 0, 0.78, 0, 0.03);
  // The basin and its water.
  cy(g, 0.28, 0.18, 0.18, 'cream', -0.05, 0.88, 0.03, 14);
  cy(g, 0.25, 0.25, 0.02, glass('sky', 0.8), -0.05, 1.02, 0.03, 14);
  // The ewer standing at the back right corner, a sky band round its belly.
  sph(g, 0.13, 'cream', 0.26, 1.02, -0.22).scale.set(1, 1.2, 1);
  cy(g, 0.06, 0.09, 0.16, 'cream', 0.26, 1.12, -0.22, 8);
  cy(g, 0.135, 0.135, 0.04, SKY_TRIM, 0.26, 0.98, -0.22, 10);
  rod(g, [0.33, 1.24, -0.22], [0.4, 1.08, -0.22], 0.02, 'cream');
  // The towel rail on the left side and a white towel over it.
  rod(g, [-w * 0.34 - 0.06, 0.62, -w * 0.32], [-w * 0.34 - 0.06, 0.62, w * 0.32], 0.025, 'oak');
  rb(g, 0.06, 0.34, 0.36, 'white', -w * 0.34 - 0.07, 0.34, 0, 0.02);
  bx(g, 0.066, 0.04, 0.37, 'crimson', -w * 0.34 - 0.07, 0.42, 0, 0);
}

// ---- PATCHWORK QUILT RUG (common): nine quilted squares in four colours on a cream border, stitched seams. ----
function patchworkRug(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.96, 0.03, d * 0.96, 'cream', 0, 0, 0, 0.012);
  // BIG-TAV-0 slice D (20 Dec): the three house dyes (madder, woad, forest) and undyed sand wool, not primary toy colours.
  const cols = ['crimson', 'navy', 'sand', 'forest', 'crimson', 'navy', 'sand', 'forest', 'crimson'] as const;
  const s = (w * 0.86) / 3;
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * s;
    const z = (Math.floor(i / 3) - 1) * s;
    rb(g, s * 0.92, 0.035, s * 0.92, cols[i]!, x, 0.012, z, 0.015);
    // A little cream heart, flower or diamond stitched on every other square.
    if (i % 2 === 0) bx(g, s * 0.22, 0.012, s * 0.22, 'cream', x, 0.046, z, 0).rotation.y = Math.PI / 4;
  }
  for (const k of [-1, 1]) {
    bx(g, w * 0.86, 0.03, 0.018, 'tan', 0, 0.022, k * s * 0.5, 0);
    bx(g, 0.018, 0.03, d * 0.86, 'tan', k * s * 0.5, 0.022, 0, 0);
  }
}

// ---- BLANKET CHEST (common): an oak chest with a rounded walnut lid, iron bands and a brass lock plate; a folded crimson blanket on top
// (two can sit on it). ----
function blanketChest(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.92, 0.42, d * 0.78, 'oak', 0, 0.04, 0, 0.05);
  for (const sx of [-1, 1]) rb(g, 0.14, 0.06, d * 0.82, 'oak', sx * w * 0.38, 0, 0, 0.02);
  rb(g, w * 0.95, 0.12, d * 0.82, 'walnut', 0, 0.44, 0, 0.06, 2);
  for (const x of [-w * 0.3, w * 0.3]) bx(g, 0.07, 0.5, d * 0.84, iron('steel'), x, 0.05, 0, 0.01);
  bx(g, 0.16, 0.16, 0.03, brass(), 0, 0.32, d * 0.4, 0.01);
  dot(g, 0.025, 'walnut', 0, 0.38, d * 0.42);
  // The blanket folded over the lid, its gold-striped edge hanging down the front.
  rb(g, w * 0.66, 0.06, d * 0.7, 'crimson', -0.1, 0.56, 0, 0.03);
  rb(g, w * 0.66, 0.16, 0.04, 'crimson', -0.1, 0.42, d * 0.36, 0.02);
  bx(g, w * 0.68, 0.025, 0.045, 'butter', -0.1, 0.44, d * 0.37, 0);
}

// ---- ROCKING CHAIR (rare): two curved rockers, a spindle back with a carved top rail, a crimson cushion, a gilded crest and a pewter
// trim on the rockers. The whole chair is ONE live part that rocks while you sit in it (room/bedchamberLife3d.ts). ----
function rockingChair(g: THREE.Group, w: number): void {
  // A small braided rag rug under it (static: the chair itself is all live).
  cy(g, w * 0.42, w * 0.42, 0.012, 'tan', 0, 0, 0.02, 14);
  cy(g, w * 0.3, w * 0.3, 0.016, 'cream', 0, 0, 0.02, 12);
  const L = live(g, 0, 0, 0, 'rock');
  // The rockers: flat arcs along z (a torus slice standing in the y-z plane).
  for (const s of [-1, 1]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 4, 12, 0.95), matLook('walnut', { rough: 0.8 }));
    arc.rotation.set(0, Math.PI / 2, Math.PI * 1.5 - 0.475);
    arc.position.set(s * w * 0.34, 0.94, 0);
    L.add(arc);
    for (const e of [-1, 1]) dot(L, 0.045, matLook('walnut', { rough: 0.8 }), s * w * 0.34, 0.94 - 0.9 * Math.cos(0.475), e * 0.9 * Math.sin(0.475)); // its round ends
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.015, 3, 12, 0.6), iron('steel'));
    trim.rotation.set(0, Math.PI / 2, Math.PI * 1.5 - 0.3);
    trim.position.set(s * (w * 0.34 + 0.035), 0.94, 0);
    L.add(trim);
  }
  for (const s of [-1, 1]) for (const z of [-0.26, 0.26]) rb(L, 0.07, 0.4, 0.07, 'oak', s * w * 0.32, 0.06, z, 0.02);
  rb(L, w * 0.76, 0.08, w * 0.7, 'oak', 0, 0.42, 0.02, 0.03);
  rb(L, w * 0.64, 0.07, w * 0.56, 'crimson', 0, 0.48, 0.04, 0.03, 2);
  // The back: two posts, four spindles, a rounded top rail and its gilded crest.
  for (const s of [-1, 1]) rb(L, 0.08, 1.0, 0.08, 'oak', s * w * 0.32, 0.46, -0.3, 0.03);
  for (const x of [-0.15, -0.05, 0.05, 0.15]) cy(L, 0.022, 0.022, 0.62, 'walnut', x, 0.52, -0.31, 6);
  rb(L, w * 0.76, 0.14, 0.1, 'oak', 0, 1.14, -0.31, 0.05, 2);
  ex(L, [[-0.1, 0], [0.1, 0], [0.06, 0.08], [0, 0.12], [-0.06, 0.08]], 0.03, iron('gold'), 0, 1.27, -0.33, 0.01);
  // Arms.
  for (const s of [-1, 1]) {
    rb(L, 0.07, 0.07, w * 0.62, 'walnut', s * w * 0.35, 0.74, 0.0, 0.03);
    cy(L, 0.025, 0.025, 0.26, 'oak', s * w * 0.35, 0.48, 0.22, 6);
  }
}

// ---- FOLDING SCREEN (rare): three tall walnut-framed panels standing zig-zag, red cloth painted with a cream bough and a bird,
// gilded finials, a sky trim at the feet. ----
function foldingScreen(g: THREE.Group, w: number): void {
  const pw = w * 0.31;
  const H = 2.06; // 2.28 including the brass finials
  const panels: [number, number, number][] = [[-pw * 1.02, 0.1, 0.42], [0, -0.1, -0.42], [pw * 1.02, 0.1, 0.42]];
  panels.forEach(([x, z, turn], i) => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.rotation.y = turn;
    g.add(p);
    rb(p, pw, 0.1, 0.1, 'walnut', 0, 0, 0, 0.03);
    bx(p, pw * 0.96, 0.04, 0.11, SKY_TRIM, 0, 0.1, 0, 0.01);
    for (const s of [-1, 1]) rb(p, 0.07, H, 0.08, 'walnut', s * (pw / 2 - 0.035), 0.1, 0, 0.025);
    rb(p, pw, 0.09, 0.09, 'walnut', 0, H + 0.04, 0, 0.03);
    bx(p, pw - 0.12, H - 0.36, 0.03, 'crimson', 0, 0.3, 0, 0.01); // BIG-TAV-0 slice D (20 Dec): madder lacquer, not pure red
    // The painted bough (cream twig and three leaves) and, on the middle panel, a little bird.
    rod(p, [-pw * 0.3, 0.9 + i * 0.25, 0.02], [pw * 0.3, 1.3 + i * 0.2, 0.02], 0.018, 'cream', 5);
    for (const k of [0, 1, 2]) dot(p, 0.045, 'cream', -pw * 0.15 + k * pw * 0.15, 1.02 + i * 0.25 + k * 0.08, 0.025).scale.set(1.4, 0.8, 0.4);
    if (i === 1) {
      sph(p, 0.07, 'cream', 0.02, 1.7, 0.025).scale.set(1.3, 1, 0.4);
      dot(p, 0.04, 'cream', 0.1, 1.76, 0.025).scale.set(1, 1, 0.4);
      dot(p, 0.015, 'butter', 0.14, 1.76, 0.035);
    }
    sph(p, 0.05, brass(), 0, H + 0.17, 0);
  });
}

// ---- WARMING PAN (rare, wall): a long walnut handle, a copper pan with a pierced lid (dark holes in a star), a brass ring and hook, a
// crimson ribbon pinned to the handle. ----
function warmingPan(g: THREE.Group): void {
  const copper = matLook('orange', { rough: 0.32, metal: 0.55 });
  bx(g, 0.06, 0.08, 0.06, iron('slate'), 0, 1.3, WALL + 0.03, 0.01);
  rod(g, [0, 1.3, WALL + 0.07], [0, 1.22, WALL + 0.12], 0.015, iron('slate'));
  cy(g, 0.03, 0.03, 0.7, 'walnut', 0, 0.56, WALL + 0.14, 8);
  sph(g, 0.045, 'walnut', 0, 1.26, WALL + 0.14);
  cy(g, 0.045, 0.045, 0.06, iron('gold'), 0, 0.52, WALL + 0.14, 8);
  // The pan: a deep copper drum, a domed lid with a brass rim, pierced holes in a star.
  disc(g, 0.3, 0.1, copper, 0, 0.32, WALL + 0.15, 18);
  disc(g, 0.31, 0.03, iron('gold'), 0, 0.32, WALL + 0.215, 18);
  sph(g, 0.27, copper, 0, 0.32, WALL + 0.2).scale.set(1, 1, 0.22);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    dot(g, 0.022, 'rust', Math.cos(a) * 0.17, 0.32 + Math.sin(a) * 0.17, WALL + 0.26);
  }
  dot(g, 0.03, 'rust', 0, 0.32, WALL + 0.265);
  // The crimson bow is fastened with a pewter rosette and brass pin.
  for (const s of [-1, 1]) bx(g, 0.08, 0.05, 0.02, 'crimson', s * 0.05, 0.98, WALL + 0.18, 0).rotation.z = s * 0.4;
  disc(g, 0.046, 0.015, iron('steel'), 0, 0.98, WALL + 0.197, 8);
  dot(g, 0.027, iron('gold'), 0, 0.98, WALL + 0.21);
}

// ---- BOX BED (rare): a carved oak cupboard bed (walnut roof and plinth): closed back, sides and roof, the two sliding doors pushed open at the front
// (heart cut-outs), a cosy mattress, a crimson quilt and a pillow inside, a little shelf with a candle, gilded corner knobs and a sky
// trim along the plinth. ----
function boxBed(g: THREE.Group, w: number, d: number): void {
  const back = -d / 2;
  const H = 2.62;
  rb(g, w * 0.97, 0.3, d * 0.95, 'walnut', 0, 0, 0, 0.05);
  bx(g, w * 1.0, 0.05, d * 0.975, SKY_TRIM, 0, 0.06, 0, 0.01);
  rb(g, w * 0.98, H, 0.14, 'oak', 0, 0, back + 0.08, 0.05); // back
  for (const s of [-1, 1]) rb(g, 0.14, H, d * 0.96, 'oak', s * (w / 2 - 0.08), 0, 0, 0.05); // sides
  // T13-2: the roof, its front valance and the corner knobs are ONE live part (lid): room/bedchamberLife3d.ts hides it while the own
  // avatar lies inside, so the sleeper shows from the tilted camera (the roof covered all of it; only the blanket's edge showed).
  const lid = live(g, 0, 0, 0, 'lid');
  rb(lid, w * 0.98, 0.18, d * 0.98, 'walnut', 0, H, 0, 0.06); // roof
  rb(lid, w * 0.96, 0.16, 0.06, 'walnut', 0, H - 0.18, d / 2 - 0.06, 0.03); // carved valance under the roof front
  for (const s of [-1, 1]) for (const z of [back + 0.08, d / 2 - 0.08]) dot(lid, 0.07, brass(), s * (w / 2 - 0.08), H + 0.22, z); // gilded knobs
  // The bed inside.
  rb(g, w * 0.82, 0.18, d * 0.86, 'cream', 0, 0.3, 0.02, 0.07);
  rb(g, w * 0.84, 0.1, d * 0.5, 'crimson', 0, 0.46, d * 0.18, 0.05);
  rb(g, w * 0.84, 0.04, 0.1, 'cream', 0, 0.52, d * 0.18 - d * 0.25, 0.02); // T13-2: cream like the sheet (the lid's own draw call stays inside 10)
  rb(g, w * 0.5, 0.14, 0.4, 'white', 0, 0.46, back + 0.45, 0.07);
  // A small shelf on the back wall with a candle (no light of its own).
  bx(g, w * 0.4, 0.05, 0.18, 'oak', w * 0.18, 1.4, back + 0.22, 0.01);
  cy(g, 0.04, 0.045, 0.14, 'cream', w * 0.25, 1.45, back + 0.22, 6);
  dot(g, 0.03, glow('butter', 1.4), w * 0.25, 1.63, back + 0.22);
  // The two sliding doors pushed to the front corners, each with a heart cut-out (a crimson heart in the panel).
  for (const s of [-1, 1]) {
    rb(g, w * 0.26, H - 0.5, 0.07, 'sand', s * (w / 2 - w * 0.17), 0.32, d / 2 - 0.08, 0.03);
    rb(g, w * 0.2, H - 0.9, 0.03, 'walnut', s * (w / 2 - w * 0.17), 0.52, d / 2 - 0.04, 0.015);
    ex(g, [[0, -0.07], [0.08, 0.02], [0.05, 0.07], [0, 0.04], [-0.05, 0.07], [-0.08, 0.02]], 0.02, 'crimson', s * (w / 2 - w * 0.17), 2.05, d / 2 - 0.035, 0.008);
  }
  // A heart window in each side panel (you can peek in from the side too).
  for (const s of [-1, 1]) {
    const hw = ex(g, [[0, -0.12], [0.14, 0.03], [0.09, 0.12], [0, 0.07], [-0.09, 0.12], [-0.14, 0.03]], 0.02, 'crimson', s * (w / 2 - 0.03), 1.7, 0.1, 0.01);
    hw.rotation.y = s * Math.PI / 2;
  }
}

// ---- STARCANOPY BED (ultra rare): a moon-silver bed with white sheets and a star-sewn quilt, four gilded posts with star finials, a
// navy canopy sewn with gold stars, orchid drapes tied at the posts, a soft glow pool, and five little stars that DRIFT in a slow ring
// under the canopy (a live part). ----
function starcanopyBed(g: THREE.Group, w: number, d: number): void {
  const back = -d / 2;
  const H = 3.2;
  const navy = matLook('navy', { rough: 0.6 });
  // A soft glow pool on the floor (ultra rare).
  cy(g, w * 0.46, w * 0.46, 0.01, glass('sky', 0.22), 0, 0.005, 0, 14).scale.set(1, 1, d / w);
  rb(g, w * 0.94, 0.34, d * 0.92, 'silver', 0, 0.04, 0.02, 0.07);
  bx(g, w * 0.96, 0.05, d * 0.94, ORCHID_TRIM, 0, 0.06, 0.02, 0.01);
  rb(g, w * 0.86, 0.18, d * 0.84, 'white', 0, 0.36, 0.02, 0.08);
  // The sky-blue star quilt over the foot two thirds, gold stars on it.
  rb(g, w * 0.9, 0.08, d * 0.56, 'sky', 0, 0.52, d * 0.16, 0.04);
  for (const [x, z] of [[-0.45, 0.1], [0.3, 0.45], [-0.1, 0.9], [0.5, 1.15], [-0.55, 1.2]] as const) ex(g, starPts(0.08, 0.035), 0.015, brass(), x, 0.61, z, 0).rotation.x = -Math.PI / 2;
  for (const x of [-w * 0.2, w * 0.2]) rb(g, w * 0.34, 0.15, 0.4, 'white', x, 0.52, back + 0.42, 0.07);
  // The headboard: a navy arch with a gold crescent moon.
  rb(g, w * 0.86, 1.2, 0.1, 'silver', 0, 0.3, back + 0.08, 0.05);
  const moon = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 5, 12, Math.PI * 1.25), brass());
  moon.position.set(0, 1.1, back + 0.15);
  moon.rotation.z = 0.9;
  g.add(moon);
  for (const a of [0.9, 0.9 + Math.PI * 1.25]) dot(g, 0.052, brass(), Math.cos(a) * 0.2, 1.1 + Math.sin(a) * 0.2, back + 0.15); // round horns
  // Four gilded posts, star finials.
  for (const sx of [-1, 1]) for (const z of [back + 0.07, d / 2 - 0.07]) {
    cy(g, 0.055, 0.065, H, brass(), sx * (w / 2 - 0.12), 0, z, 8);
    ex(g, starPts(0.1, 0.045), 0.04, glow('butter', 1.3), sx * (w / 2 - 0.12), H + 0.12, z - 0.02, 0);
  }
  // The canopy: a navy cloth roof with a scalloped front valance and gold stars, orchid drapes tied at the four posts.
  rb(g, w * 0.98, 0.08, d * 0.98, navy, 0, H - 0.02, 0, 0.03);
  for (let i = 0; i < 5; i++) dot(g, 0.1, navy, -w * 0.4 + (i * w * 0.8) / 4, H - 0.04, d / 2 - 0.06).scale.set(1.2, 0.8, 0.5);
  for (const [x, z] of [[-0.4, -0.8], [0.35, 0.2], [-0.2, 0.9], [0.5, -0.3]] as const) ex(g, starPts(0.09, 0.04), 0.015, brass(), x, H + 0.07, z, 0).rotation.x = -Math.PI / 2;
  for (const sx of [-1, 1]) for (const z of [back + 0.16, d / 2 - 0.16]) {
    cy(g, 0.08, 0.12, H - 0.6, ORCHID_TRIM, sx * (w / 2 - 0.2), 0.55, z, 7);
    cy(g, 0.13, 0.13, 0.06, brass(), sx * (w / 2 - 0.2), 1.2, z, 7);
  }
  // The drifting stars (live): five glowing stars on a ring under the canopy.
  const L = live(g, 0, H - 0.75, 0.1, 'drift');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const s = ex(L, starPts(0.07, 0.03), 0.02, glow('butter', 1.8), Math.cos(a) * 0.5, (i % 2) * 0.16, Math.sin(a) * 0.8, 0);
    s.rotation.y = -a;
  }
}

/** The 12 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const BEDCHAMBER_MODELS: Record<string, Build> = {
  straw_pallet: strawPallet,
  nightstand: (g, w) => nightstand(g, w),
  night_candle: nightCandle,
  linen_press: linenPress,
  washstand: (g, w) => washstand(g, w),
  patchwork_rug: patchworkRug,
  blanket_chest: blanketChest,
  rocking_chair: (g, w) => rockingChair(g, w),
  folding_screen: (g, w) => foldingScreen(g, w),
  warming_pan: warmingPan,
  box_bed: boxBed,
  starcanopy_bed: starcanopyBed,
};

