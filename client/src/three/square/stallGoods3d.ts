// CS3 THE OTHER STOCK STALLS' GOODS in 3D (docs/PLAN-CASTLE-SQUARE.md 1.2: "the prop says what it sells"): kit-built props that the stall
// bake merges into the stall's ONE mesh (stalls3d.ts). Local stall space: x 0..STALL_W across, z 0 (back shelf) .. STALL_D (counter front),
// y up; the counter top is at COUNTER_H (0.82), the seller stands at x 1.5, z ~1.0, so goods sit at the counter's ends and on the shelf.
// Low poly on purpose (plain boxes, 8-sided cylinders, detail-0 balls): the whole square stays under its triangle budget. Original shapes
// and Endesga 32 names only. No rules here.
import type * as THREE from 'three';
import { STALL_D, type PaletteName } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';
import { boxFaces, plate } from './townPieces3d.ts';

const TOP = 0.82;
const FRONT = STALL_D - 0.5;
/** The two shelf boards (their top faces). */
const SHELF = [0.61, 1.11] as const;

/** A small barrel: an oak body, darker ends and two iron hoops. */
function barrel(t: THREE.Object3D, x: number, y: number, z: number, r: number, h: number, wood: PaletteName = 'oak'): void {
  cyl(t, r * 0.88, r * 0.88, h, wood, x, y, z, 8);
  cyl(t, r, r, h * 0.62, wood, x, y + h * 0.19, z, 8);
  for (const k of [0.2, 0.8]) cyl(t, r * 1.02, r * 1.02, 0.03, 'steel', x, y + h * k - 0.015, z, 8);
  cyl(t, r * 0.78, r * 0.78, 0.02, 'walnut', x, y + h, z, 8);
}

/** Hoop & Stave (the cooper): two small casks and a tap stand on the counter, staves and hoops on the shelf, a big cask at the side. */
export function cooperGoods(t: THREE.Object3D): void {
  barrel(t, 0.42, TOP, FRONT, 0.2, 0.42);
  barrel(t, 0.88, TOP, FRONT + 0.05, 0.15, 0.32, 'tan');
  // A tap stand: a block with a brass spout and a lever.
  box(t, 0.34, 0.3, 0.26, 'walnut', 2.45, TOP, FRONT, 0);
  box(t, 0.06, 0.06, 0.16, 'gold', 2.45, TOP + 0.16, FRONT + 0.18, 0);
  box(t, 0.04, 0.18, 0.04, 'outline', 2.45, TOP + 0.3, FRONT + 0.02, 0);
  // A mug by the tap.
  cyl(t, 0.06, 0.055, 0.12, 'cream', 2.12, TOP, FRONT + 0.12, 8);
  // Shelf: stacked staves (bent planks) and hoops.
  for (let i = 0; i < 5; i++) box(t, 0.09, 0.42, 0.05, i % 2 ? 'oak' : 'tan', 0.32 + i * 0.12, SHELF[0], 0.26, 0);
  for (let i = 0; i < 3; i++) cyl(t, 0.17 - i * 0.02, 0.17 - i * 0.02, 0.03, 'steel', 1.55 + i * 0.36, SHELF[0], 0.26, 8);
  for (let i = 0; i < 2; i++) barrel(t, 0.55 + i * 0.8, SHELF[1], 0.26, 0.12, 0.24, i === 1 ? 'tan' : 'oak'); // 21 Dec: small wares back to half (hero cask)
  box(t, 0.5, 0.12, 0.1, 'oak', 2.3, SHELF[1], 0.26, 0);
  // A big cask on its stand beside the counter (left, inside the footprint).
  box(t, 0.6, 0.12, 0.36, 'walnut', 2.6, 0, 0.82, 0);
  barrel(t, 2.6, 0.12, 0.82, 0.24, 0.5);
}

/** A block cube with its own top colour: four sides and a top plate (SQ 13 DEC: 10 triangles, was two whole boxes, 24; the bottom never
 * shows). */
function cube(t: THREE.Object3D, s: number, side: PaletteName, top: PaletteName, x: number, y: number, z: number): void {
  boxFaces(t, s, s, s, side, x, y, z, [0, 1, 4, 5]);
  plate(t, s, s, top, x, y + s, z, 'y');
}

/** Chip & Chisel (the block mason): block stacks on the counter, floor and wall samples on the shelf, a mallet and chisel, a stone pile. */
export function masonGoods(t: THREE.Object3D): void {
  const s = 0.2;
  // Left stack: planks and stone; right stack: dirt and a pale glass pane.
  cube(t, s, 'oak', 'tan', 0.3, TOP, FRONT);
  cube(t, s, 'oak', 'tan', 0.52, TOP, FRONT);
  cube(t, s, 'silver', 'white', 0.41, TOP + s, FRONT);
  cube(t, s, 'slate', 'steel', 0.41, TOP + s * 2, FRONT);
  cube(t, s, 'clay', 'green', 2.48, TOP, FRONT);
  cube(t, s, 'rust', 'clay', 2.7, TOP, FRONT);
  // SQ 13 DEC: the glass block is a whole cube (a 0.05 thin pane read as a stray flat picture).
  cube(t, s, 'sky', 'white', 2.59, TOP + s, FRONT);
  // A little stair block.
  box(t, 0.2, 0.1, 0.2, 'oak', 2.15, TOP, FRONT + 0.05, 0);
  box(t, 0.2, 0.1, 0.1, 'oak', 2.15, TOP + 0.1, FRONT, 0);
  // Shelf: little stacks of real block cubes (SQ 13 DEC, owner: "that little card at the stall": the old flat striped floor and wall
  // swatches leaning on the back read as stray pictures from the square). Each stack shows its top and its front.
  const stack = (x: number, y: number, tones: readonly (readonly [PaletteName, PaletteName])[]): void => {
    tones.forEach(([side, top], i) => cube(t, 0.17, side, top, x + (i === 1 ? 0.19 : 0), y + (i === 2 ? 0.17 : 0), 0.24));
  };
  stack(0.36, SHELF[0], [['oak', 'tan'], ['walnut', 'oak'], ['tan', 'sand']]);
  stack(1.12, SHELF[0], [['slate', 'steel'], ['steel', 'silver']]);
  stack(0.36, SHELF[1], [['rust', 'clay'], ['clay', 'sand'], ['crimson', 'red']]);
  stack(1.12, SHELF[1], [['cream', 'white'], ['silver', 'white']]);
  // Mallet and chisel on the shelf's right end.
  box(t, 0.22, 0.12, 0.12, 'oak', 2.25, SHELF[0], 0.26, 0);
  box(t, 0.04, 0.04, 0.3, 'walnut', 2.25, SHELF[0] + 0.04, 0.42, 0);
  box(t, 0.24, 0.03, 0.04, 'silver', 2.55, SHELF[0], 0.26, 0);
  // A pile of rough stone at the left foot.
  for (const [x, y, z, c] of [[0.35, 0, 0.82, 'steel'], [0.62, 0, 0.78, 'slate'], [0.48, 0.2, 0.8, 'silver']] as const) cube(t, 0.22, c, 'white', x, y, z);
}

/** A hat on a little stand: a pole, a head ball and the hat. */
function hatStand(t: THREE.Object3D, x: number, z: number, hat: 'straw' | 'wool' | 'cook' | 'hood' | 'feather'): void {
  cyl(t, 0.025, 0.06, 0.2, 'walnut', x, TOP, z, 6);
  const y = TOP + 0.28;
  ball(t, 0.09, 'tan', x, y, z, 0);
  if (hat === 'straw') {
    cyl(t, 0.17, 0.17, 0.02, 'butter', x, y + 0.04, z, 10);
    cyl(t, 0.08, 0.09, 0.08, 'sand', x, y + 0.05, z, 8);
    cyl(t, 0.092, 0.092, 0.02, 'crimson', x, y + 0.06, z, 8);
  } else if (hat === 'wool') {
    ball(t, 0.1, 'red', x, y + 0.05, z, 0);
    ball(t, 0.035, 'cream', x, y + 0.16, z, 0);
  } else if (hat === 'cook') {
    cyl(t, 0.1, 0.09, 0.16, 'white', x, y + 0.02, z, 8);
    ball(t, 0.11, 'white', x, y + 0.2, z, 0);
  } else if (hat === 'hood') {
    ball(t, 0.115, 'forest', x, y + 0.02, z - 0.02, 0);
  } else {
    cyl(t, 0.1, 0.1, 0.06, 'navy', x, y + 0.04, z, 8);
    const f = box(t, 0.03, 0.22, 0.02, 'gold', x + 0.07, y + 0.08, z, 0);
    f.rotation.z = -0.5;
  }
}

/** The Loose Thread (the weaver): hats on stands at the counter's ends, cloth bolts and wool balls on the shelf, a spindle at the side. */
export function weaverGoods(t: THREE.Object3D): void {
  hatStand(t, 0.32, FRONT, 'straw');
  hatStand(t, 0.72, FRONT + 0.05, 'wool');
  hatStand(t, 2.3, FRONT + 0.05, 'cook');
  hatStand(t, 2.7, FRONT, 'feather');
  // Folded cloth on the counter between them.
  for (let i = 0; i < 3; i++) box(t, 0.3, 0.05, 0.22, (['plum', 'orchid', 'cream'] as const)[i]!, 1.05, TOP + i * 0.05, FRONT + 0.1, 0);
  // Shelf: cloth bolts lying down, wool balls.
  const bolts: PaletteName[] = ['plum', 'green', 'sky', 'crimson', 'butter'];
  bolts.forEach((c, i) => {
    const b = cyl(t, 0.08, 0.08, 0.42, c, 0.45 + i * 0.5, SHELF[0] + 0.08 - 0.21, 0.26, 8);
    b.rotation.z = Math.PI / 2;
    b.position.y = SHELF[0] + 0.08;
  });
  const wool: PaletteName[] = ['rose', 'orchid', 'sky', 'lime', 'gold', 'cream'];
  wool.forEach((c, i) => ball(t, 0.08, c, 0.4 + i * 0.42, SHELF[1] + 0.08, 0.26, 0));
  // A hood on a peg on the back.
  ball(t, 0.13, 'forest', 2.45, SHELF[1] + 0.5, 0.2, 0);
  // A spindle at the left foot.
  cyl(t, 0.2, 0.2, 0.04, 'oak', 0.45, 0.3, 0.82, 10);
  cyl(t, 0.03, 0.03, 0.6, 'walnut', 0.45, 0, 0.82, 6);
  cyl(t, 0.08, 0.08, 0.12, 'plum', 0.45, 0.4, 0.82, 8);
}

/** A potion bottle: a round body, a neck and a cork. */
function bottle(t: THREE.Object3D, x: number, y: number, z: number, liquid: PaletteName): void {
  ball(t, 0.07, mat(liquid, 0.6), x, y + 0.07, z, 0);
  cyl(t, 0.025, 0.03, 0.07, 'silver', x, y + 0.12, z, 6);
  cyl(t, 0.03, 0.03, 0.03, 'oak', x, y + 0.19, z, 6);
}

/** The Square Anvil (the smith): an anvil and a glowing brazier at the side, potions and a key ring on the counter, tools on the back. */
export function smithGoods(t: THREE.Object3D): void {
  // Potions (the run shelf) at the counter's left end.
  for (let i = 0; i < 3; i++) bottle(t, 0.3 + i * 0.18, TOP, FRONT + (i % 2) * 0.08, 'red');
  // A key ring with two keys at the right end.
  cyl(t, 0.07, 0.07, 0.02, 'gold', 2.5, TOP, FRONT, 10);
  box(t, 0.04, 0.02, 0.22, 'gold', 2.62, TOP, FRONT + 0.08, 0);
  box(t, 0.04, 0.02, 0.2, 'gold', 2.44, TOP, FRONT + 0.1, 0);
  // Bars on the counter (copper, iron).
  box(t, 0.22, 0.06, 0.1, 'orange', 2.2, TOP, FRONT - 0.1, 0);
  box(t, 0.22, 0.06, 0.1, 'silver', 2.2, TOP + 0.06, FRONT - 0.1, 0);
  // Shelf: a sword, a pickaxe head, a helmet, tongs.
  box(t, 0.7, 0.05, 0.05, 'silver', 0.7, SHELF[0] + 0.1, 0.24, 0);
  box(t, 0.06, 0.05, 0.2, 'gold', 1.04, SHELF[0] + 0.1, 0.24, 0);
  box(t, 0.4, 0.07, 0.07, 'steel', 1.6, SHELF[0] + 0.02, 0.26, 0);
  box(t, 0.05, 0.05, 0.3, 'walnut', 1.6, SHELF[0] + 0.02, 0.4, 0);
  ball(t, 0.14, 'steel', 2.25, SHELF[0] + 0.08, 0.26, 0);
  box(t, 0.04, 0.34, 0.04, 'outline', 0.6, SHELF[1], 0.24, 0);
  box(t, 0.04, 0.34, 0.04, 'outline', 0.68, SHELF[1], 0.24, 0);
  for (let i = 0; i < 3; i++) bottle(t, 1.5 + i * 0.22, SHELF[1], 0.26, (['red', 'sky', 'lime'] as const)[i]!);
  // The anvil on a stump, inside the footprint at the left.
  cyl(t, 0.2, 0.22, 0.34, 'walnut', 0.45, 0, 0.82, 8);
  box(t, 0.44, 0.12, 0.22, 'slate', 0.45, 0.34, 0.82, 0);
  box(t, 0.24, 0.1, 0.18, 'slate', 0.45, 0.46, 0.82, 0);
  box(t, 0.52, 0.06, 0.24, 'steel', 0.47, 0.56, 0.82, 0);
  // A brazier with embers (glow baked) at the right.
  cyl(t, 0.22, 0.14, 0.26, 'outline', 2.6, 0.24, 0.82, 8);
  for (const [x, z] of [[2.48, 0.74], [2.72, 0.74], [2.6, 0.92]] as const) box(t, 0.04, 0.24, 0.04, 'outline', x, 0, z, 0);
  for (let i = 0; i < 4; i++) ball(t, 0.07, mat(i % 2 ? 'orange' : 'red', 1.6), 2.52 + (i % 2) * 0.16, 0.5, 0.76 + Math.floor(i / 2) * 0.12, 0);
}

/** A wrapped parcel with string both ways. */
function parcel(t: THREE.Object3D, w: number, h: number, d: number, paper: PaletteName, string: PaletteName, x: number, y: number, z: number): void {
  box(t, w, h, d, paper, x, y, z, 0);
  box(t, w + 0.01, h + 0.01, 0.025, string, x, y - 0.005, z, 0);
  box(t, 0.025, h + 0.01, d + 0.01, string, x, y - 0.005, z, 0);
}

/** The Parcel Counter: the four parcels on the counter (a crate, a seed sack, two cloth bundles), a scale, a card stand; stacks on the shelf. */
export function parcelGoods(t: THREE.Object3D): void {
  // Random blocks: a little crate.
  box(t, 0.28, 0.22, 0.24, 'oak', 0.34, TOP, FRONT, 0);
  box(t, 0.3, 0.03, 0.26, 'walnut', 0.34, TOP + 0.12, FRONT, 0);
  // Basic seeds: a tied sack.
  cyl(t, 0.1, 0.13, 0.22, 'sand', 0.74, TOP, FRONT + 0.05, 8);
  ball(t, 0.05, 'tan', 0.74, TOP + 0.25, FRONT + 0.05, 0);
  // Clothes: two cloth bundles (common, rare).
  parcel(t, 0.3, 0.14, 0.22, 'plum', 'gold', 2.2, TOP, FRONT);
  parcel(t, 0.26, 0.12, 0.2, 'gold', 'crimson', 2.62, TOP, FRONT + 0.03);
  // The odds board: every parcel's contents and odds are there to read. SQ 13 DEC: a small framed chalk slate on two feet (a thin cream
  // card on a stick read as a stray flat picture).
  const bz = FRONT + 0.2;
  for (const dx of [-0.11, 0.11]) box(t, 0.04, 0.06, 0.1, 'walnut', 1.12 + dx, TOP, bz, 0);
  box(t, 0.32, 0.24, 0.05, 'walnut', 1.12, TOP + 0.05, bz, 0);
  plate(t, 0.26, 0.18, 'night', 1.12, TOP + 0.08, bz + 0.027);
  for (const [w, y] of [[0.18, 0.18], [0.14, 0.13]] as const) plate(t, w, 0.02, 'cream', 1.12, TOP + y, bz + 0.03);
  // Shelf stacks of brown-paper parcels.
  const papers: PaletteName[] = ['tan', 'sand', 'clay', 'tan'];
  papers.forEach((c, i) => parcel(t, 0.34, 0.2, 0.26, c, 'cream', 0.5 + i * 0.55, SHELF[0], 0.26));
  papers.forEach((c, i) => {
    if (i % 2 === 0) parcel(t, 0.28, 0.16, 0.22, c, 'rust', 0.62 + i * 0.55, SHELF[1], 0.26);
  });
  // A hanging scale at the right of the shelf.
  box(t, 0.04, 0.36, 0.04, 'outline', 2.5, SHELF[1], 0.22, 0);
  box(t, 0.4, 0.03, 0.03, 'gold', 2.5, SHELF[1] + 0.34, 0.22, 0);
  for (const x of [2.32, 2.68]) cyl(t, 0.08, 0.06, 0.03, 'gold', x, SHELF[1] + 0.12, 0.24, 8);
  // A stack of parcels at the left foot.
  parcel(t, 0.42, 0.26, 0.32, 'tan', 'cream', 0.45, 0, 0.84);
  parcel(t, 0.32, 0.2, 0.26, 'sand', 'rust', 0.45, 0.26, 0.84);
}

/** CS5 The Odd Shelf (curiosities): a little claw cabinet with a glass box and a prize, a brass globe, an hourglass, jars of oddments on
 * the shelf, a stuffed owl, and a small chest at the foot. Low poly like the others. */
export function curioGoods(t: THREE.Object3D): void {
  // A tiny claw cabinet on the counter's left end: a walnut base, a pale glass box, a gold claw, a plum plush inside.
  box(t, 0.34, 0.18, 0.28, 'walnut', 0.38, TOP, FRONT, 0);
  box(t, 0.3, 0.3, 0.24, mat('sky'), 0.38, TOP + 0.18, FRONT, 0);
  box(t, 0.34, 0.04, 0.28, 'gold', 0.38, TOP + 0.48, FRONT, 0);
  box(t, 0.02, 0.1, 0.02, 'steel', 0.38, TOP + 0.38, FRONT, 0);
  ball(t, 0.06, 'plum', 0.42, TOP + 0.24, FRONT, 0);
  // A brass globe on a stand (right end).
  cyl(t, 0.06, 0.08, 0.06, 'walnut', 2.5, TOP, FRONT, 8);
  box(t, 0.03, 0.12, 0.03, 'gold', 2.5, TOP + 0.06, FRONT, 0);
  ball(t, 0.13, 'cyan', 2.5, TOP + 0.3, FRONT, 0);
  // An hourglass beside it.
  cyl(t, 0.07, 0.07, 0.02, 'oak', 2.15, TOP, FRONT + 0.1, 8);
  cyl(t, 0.015, 0.06, 0.1, mat('butter'), 2.15, TOP + 0.02, FRONT + 0.1, 8);
  cyl(t, 0.06, 0.015, 0.1, mat('butter'), 2.15, TOP + 0.12, FRONT + 0.1, 8);
  cyl(t, 0.07, 0.07, 0.02, 'oak', 2.15, TOP + 0.22, FRONT + 0.1, 8);
  // Shelf: jars of oddments in four colours, then a stuffed owl.
  const jars: PaletteName[] = ['green', 'orchid', 'orange', 'sky'];
  jars.forEach((c, i) => {
    cyl(t, 0.08, 0.08, 0.18, c, 0.4 + i * 0.3, SHELF[0], 0.26, 8);
    cyl(t, 0.06, 0.06, 0.03, 'walnut', 0.4 + i * 0.3, SHELF[0] + 0.18, 0.26, 8);
  });
  ball(t, 0.12, 'tan', 2.3, SHELF[0] + 0.12, 0.26, 0);
  ball(t, 0.08, 'sand', 2.3, SHELF[0] + 0.28, 0.26, 0);
  for (const x of [2.26, 2.34]) ball(t, 0.025, 'gold', x, SHELF[0] + 0.3, 0.33, 0);
  // Top shelf: a candle and a stack of old books.
  for (let i = 0; i < 3; i++) box(t, 0.3, 0.06, 0.2, (['crimson', 'navy', 'green'] as const)[i]!, 0.7, SHELF[1] + i * 0.06, 0.26, 0);
  cyl(t, 0.04, 0.04, 0.16, 'cream', 1.6, SHELF[1], 0.26, 8);
  ball(t, 0.03, mat('gold', 1.6), 1.6, SHELF[1] + 0.2, 0.26, 0);
  // A small chest at the left foot.
  box(t, 0.4, 0.22, 0.28, 'oak', 2.6, 0, 0.84, 0);
  box(t, 0.42, 0.06, 0.3, 'walnut', 2.6, 0.22, 0.84, 0);
  box(t, 0.06, 0.08, 0.02, 'gold', 2.6, 0.14, 0.99, 0);
}
