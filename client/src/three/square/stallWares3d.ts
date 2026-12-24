// 22 Dec KNOW A STALL BY ITS WARES (R21-LOOK-W5, R21-TR-3): every stall's counter is laid out the SAME way, so the eye learns it once:
// LEFT end = the stall's RANGE (two or three big wares of what it really sells, stalls.json `sells`), MIDDLE = clear for the seller,
// RIGHT end = bare since MARKET M1 (the hero ware moved up: it is the ROOF EMBLEM, stallFinial3d.ts). The range lies on a cream display cloth with a drop in the
// stall's awning colour: the roof, the sign's band and the counter say the same colour. Few and big instead of many and small: a ware is
// 0.25 to 0.6 of a cell, so it still reads at 360 px wide. Built in the stall's own frame (x 0..3, counter top at COUNTER_H), baked into the
// stall's mesh: no draw call. Flat-cornered boxes, 5 to 9 sided cylinders, detail-0 balls (the square's budget is thin: squareTris.test.ts).
// Original code-built art, Endesga 32 names only. Looks only: nothing is sold from these pieces.
import * as THREE from 'three';
import type { PaletteName, StallId } from '@pixel-hotel/shared';
import { ball, box as roundBox, cyl, mat } from '../kit.ts';
import { boxFaces, plate, scallop } from './townPieces3d.ts';
import { COUNTER_FRONT, COUNTER_H } from './stallBooths3d.ts';

type T = THREE.Object3D;
type Tone = PaletteName | THREE.Material;
const box = (p: T, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number): THREE.Mesh => roundBox(p, w, h, d, c, x, y, z, 0);
const TOP = COUNTER_H;
/** The middle of the counter, front to back. */
const Z = 1.52;
/** The two display cloths (x ranges); the seller's stretch of the counter between them stays bare. */
export const WARES_LEFT = { x0: 0.2, x1: 1.16 } as const;
export const WARES_RIGHT = { x0: 2.06, x1: 2.92 } as const;

/** The display cloth: cream on the counter top, a short drop in the awning colour down the counter's front. */
function cloths(t: T, awning: PaletteName): void {
  for (const { x0, x1 } of [WARES_LEFT]) {
    const w = x1 - x0;
    const x = (x0 + x1) / 2;
    plate(t, w, 0.6, 'cream', x, TOP + 0.012, Z, 'y');
    // 24 DEC: the drop ends in a point, a border of the stall's colour round the cream.
    scallop(t, awning, x0, TOP + 0.012, x1, TOP + 0.012, COUNTER_FRONT + 0.024, 0.2, 0.44, 1);
    scallop(t, 'cream', x0 + 0.07, TOP + 0.012, x1 - 0.07, TOP + 0.012, COUNTER_FRONT + 0.03, 0.14, 0.34, 1);
  }
}

/** A block cube with its own top colour: four sides and a top plate (10 triangles; the bottom never shows). */
export function cube(t: T, s: number, side: PaletteName, top: PaletteName, x: number, y: number, z: number): void {
  boxFaces(t, s, s, s, side, x, y, z, [0, 1, 4, 5]);
  plate(t, s, s, top, x, y + s, z, 'y');
}

/** A wrapped parcel with string both ways. */
export function parcel(t: T, w: number, h: number, d: number, paper: PaletteName, string: PaletteName, x: number, y: number, z: number): void {
  box(t, w, h, d, paper, x, y, z);
  box(t, w + 0.01, h + 0.01, 0.035, string, x, y - 0.005, z);
  box(t, 0.035, h + 0.01, d + 0.01, string, x, y - 0.005, z);
}

/** The tavern's chair and stool as goods on the counter: the outlines and colours of the real ones (models/tavernCraft.ts) in plain boxes. The
 * real pieces are for a player's own room: on a counter their pins and planks are under a pixel and cost 1,400 triangles (24 Dec). */
function toy(t: T, x: number, s: number, yaw: number): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(s);
  g.position.set(x, TOP + 0.015, Z);
  g.rotation.y = yaw;
  t.add(g);
  return g;
}
function toyChair(t: T, x: number, s: number, yaw: number): void {
  const g = toy(t, x, s, yaw);
  for (const e of [-1, 1]) {
    box(g, 0.14, 0.3, 0.14, 'oak', e * 0.26, 0, 0.24);
    box(g, 0.13, 1.1, 0.14, 'oak', e * 0.27, 0, -0.275).rotation.x = -0.08;
    box(g, 0.17, 0.1, 0.17, 'tan', e * 0.27, 1.09, -0.32);
    box(g, 0.16, 0.09, 0.16, 'slate', e * 0.262, 0.2, 0.24);
  }
  box(g, 0.68, 0.13, 0.58, 'tan', 0, 0.285, 0.05);
  box(g, 0.6, 0.12, 0.5, 'crimson', 0, 0.405, 0.075);
  box(g, 0.43, 0.62, 0.07, 'tan', 0, 0.57, -0.3).rotation.x = -0.082;
  box(g, 0.43, 0.1, 0.1, 'sand', 0, 1.04, -0.315);
}
function toyStool(t: T, x: number, s: number): void {
  const g = toy(t, x, s, 0);
  cyl(g, 0.32, 0.34, 0.135, 'crimson', 0, 0.56, 0, 10);
  cyl(g, 0.31, 0.32, 0.07, 'slate', 0, 0.21, 0, 8);
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    const leg = box(g, 0.125, 0.58, 0.125, 'tan', ex * 0.215, 0, ez * 0.215);
    leg.rotation.set(-ez * 0.13, 0, ex * 0.13);
  }
}

/** An open sack of seed: a fat body, a rolled rim, the seed heaped in its mouth. */
function seedSack(t: T, x: number, z: number, sack: PaletteName, seed: PaletteName): void {
  cyl(t, 0.18, 0.22, 0.3, sack, x, TOP, z, 7);
  cyl(t, 0.21, 0.18, 0.07, sack, x, TOP + 0.3, z, 7);
  cyl(t, 0.08, 0.18, 0.07, seed, x, TOP + 0.36, z, 7);
}

/** A seed packet standing on its edge: cream paper, a coloured band, a leaf dot. */
function seedPacket(t: T, x: number, z: number, band: PaletteName): void {
  box(t, 0.22, 0.3, 0.06, 'cream', x, TOP, z);
  box(t, 0.225, 0.09, 0.065, band, x, TOP + 0.05, z);
  box(t, 0.08, 0.08, 0.065, 'lime', x, TOP + 0.18, z);
}

/** A hat on a stand: a foot, a head ball, the hat. */
function hat(t: T, x: number, z: number, kind: 'straw' | 'wool'): void {
  cyl(t, 0.03, 0.08, 0.22, 'walnut', x, TOP, z, 5);
  ball(t, 0.11, 'tan', x, TOP + 0.31, z, 0);
  if (kind === 'straw') {
    cyl(t, 0.25, 0.25, 0.03, 'butter', x, TOP + 0.35, z, 9);
    cyl(t, 0.11, 0.125, 0.12, 'sand', x, TOP + 0.38, z, 7);
    cyl(t, 0.13, 0.13, 0.04, 'crimson', x, TOP + 0.38, z, 7);
  } else {
    ball(t, 0.135, 'red', x, TOP + 0.37, z, 0);
    cyl(t, 0.14, 0.14, 0.05, 'cream', x, TOP + 0.31, z, 7);
    ball(t, 0.05, 'cream', x, TOP + 0.52, z, 0);
  }
}

/** A potion: a round red bottle with a cork. */
function potion(t: T, x: number, z: number): void {
  ball(t, 0.09, mat('red', 0.5), x, TOP + 0.085, z, 0);
  cyl(t, 0.035, 0.035, 0.1, 'oak', x, TOP + 0.15, z, 5);
}

/** A rolled rug lying with its round end to the front: the roll and its pale core. */
function rugRoll(t: T, x: number, y: number, tone: PaletteName): void {
  const r = cyl(t, 0.12, 0.12, 0.5, tone, 0, 0, 0, 8);
  r.rotation.x = Math.PI / 2;
  r.position.set(x, y + 0.12, Z);
  const core = cyl(t, 0.055, 0.055, 0.52, 'cream', 0, 0, 0, 6);
  core.rotation.x = Math.PI / 2;
  core.position.set(x, y + 0.12, Z);
}

/** A mug: the cup and its handle. */
function mug(t: T, x: number, y: number, z: number): void {
  cyl(t, 0.06, 0.055, 0.13, 'cream', x, y, z, 6);
  box(t, 0.03, 0.07, 0.03, 'cream', x + 0.075, y + 0.03, z);
}

/** The RANGE of every stall: what lies on the left display cloth. */
const RANGE: Record<StallId, (t: T) => void> = {
  /** Seeds and seed packs: two open sacks (pale seed, orange seed) and two packets (common green band, rare gold band). */
  seed_barrow(t) {
    seedSack(t, 0.42, Z - 0.1, 'sand', 'butter');
    seedSack(t, 0.9, Z - 0.1, 'tan', 'orange');
    seedPacket(t, 0.5, Z + 0.22, 'green');
    seedPacket(t, 0.84, Z + 0.22, 'gold');
  },
  /** Furniture: the tavern's chair and bar stool, small. */
  plank_peg(t) {
    toyChair(t, 0.46, 0.55, 0.4);
    toyStool(t, 0.94, 0.55);
  },
  /** Taps, barrels and stoves: a tap stand with a brass spout and a mug under it, a little iron stove with a lit door and a pipe. */
  hoop_stave(t) {
    box(t, 0.36, 0.34, 0.28, 'oak', 0.42, TOP, Z - 0.08);
    box(t, 0.42, 0.05, 0.34, 'tan', 0.42, TOP + 0.34, Z - 0.08);
    box(t, 0.07, 0.07, 0.2, 'gold', 0.42, TOP + 0.2, Z + 0.14);
    box(t, 0.05, 0.2, 0.05, 'gold', 0.42, TOP + 0.39, Z - 0.02);
    mug(t, 0.42, TOP, Z + 0.24);
    box(t, 0.32, 0.3, 0.28, 'night', 0.92, TOP + 0.04, Z - 0.04);
    for (const dx of [-0.12, 0.12]) box(t, 0.05, 0.04, 0.24, 'outline', 0.92 + dx, TOP, Z - 0.04);
    box(t, 0.36, 0.04, 0.32, 'slate', 0.92, TOP + 0.34, Z - 0.04);
    plate(t, 0.16, 0.13, mat('orange', 1.5), 0.92, TOP + 0.1, Z - 0.04 + 0.143);
    cyl(t, 0.05, 0.05, 0.3, 'slate', 1.0, TOP + 0.38, Z - 0.12, 6);
  },
  /** Blocks and block packs: a grass block and a plank block with a glass block on top, a tied block pack. */
  chip_chisel(t) {
    cube(t, 0.27, 'clay', 'lime', 0.37, TOP, Z);
    cube(t, 0.27, 'oak', 'sand', 0.66, TOP, Z);
    cube(t, 0.27, 'sky', 'white', 0.51, TOP + 0.27, Z);
    parcel(t, 0.26, 0.2, 0.24, 'tan', 'slate', 0.99, TOP, Z + 0.1);
  },
  /** Hats and clothes: a straw hat and a wool cap on stands, a pile of folded clothes. */
  loose_thread(t) {
    hat(t, 0.47, Z - 0.1, 'straw');
    hat(t, 0.98, Z - 0.1, 'wool');
    (['rose', 'sky', 'cream'] as const).forEach((c, i) => box(t, 0.34 - i * 0.02, 0.06, 0.22, c, 0.72, TOP + 0.015 + i * 0.06, Z + 0.2));
  },
  /** Tools and gear: a helmet on a stand, a sword standing in a block, two red potions. */
  square_anvil(t) {
    cyl(t, 0.05, 0.1, 0.14, 'walnut', 0.4, TOP, Z - 0.08, 6);
    ball(t, 0.17, 'steel', 0.4, TOP + 0.27, Z - 0.08, 0);
    cyl(t, 0.2, 0.2, 0.035, 'slate', 0.4, TOP + 0.19, Z - 0.08, 8);
    box(t, 0.05, 0.1, 0.28, 'crimson', 0.4, TOP + 0.4, Z - 0.08);
    box(t, 0.22, 0.1, 0.18, 'walnut', 0.9, TOP, Z - 0.1);
    box(t, 0.08, 0.44, 0.03, 'silver', 0.9, TOP + 0.1, Z - 0.1);
    box(t, 0.24, 0.045, 0.06, 'gold', 0.9, TOP + 0.54, Z - 0.1);
    box(t, 0.05, 0.13, 0.05, 'walnut', 0.9, TOP + 0.585, Z - 0.1);
    potion(t, 0.62, Z + 0.2);
    potion(t, 1.02, Z + 0.2);
  },
  /** The claw machine's prizes: a plush bear, a prize ball on a brass foot, an hourglass. */
  odd_shelf(t) {
    ball(t, 0.15, 'tan', 0.42, TOP + 0.14, Z - 0.06, 0);
    ball(t, 0.12, 'tan', 0.42, TOP + 0.36, Z - 0.06, 0);
    for (const s of [-1, 1]) ball(t, 0.05, 'oak', 0.42 + s * 0.1, TOP + 0.46, Z - 0.06, 0);
    box(t, 0.1, 0.07, 0.05, 'cream', 0.42, TOP + 0.3, Z + 0.05);
    cyl(t, 0.09, 0.12, 0.06, 'gold', 0.86, TOP, Z + 0.12, 7);
    ball(t, 0.14, 'red', 0.86, TOP + 0.19, Z + 0.12, 0);
    cyl(t, 0.145, 0.145, 0.035, 'butter', 0.86, TOP + 0.17, Z + 0.12, 7);
    cyl(t, 0.08, 0.08, 0.025, 'oak', 1.0, TOP, Z - 0.16, 6);
    cyl(t, 0.015, 0.065, 0.11, 'butter', 1.0, TOP + 0.025, Z - 0.16, 6);
    cyl(t, 0.065, 0.015, 0.11, 'butter', 1.0, TOP + 0.135, Z - 0.16, 6);
    cyl(t, 0.08, 0.08, 0.025, 'oak', 1.0, TOP + 0.245, Z - 0.16, 6);
  },
  /** Clothes packs: three soft cloth bundles (plain, fine, rose) and the chalk slate with the odds. */
  parcel_counter(t) {
    parcel(t, 0.4, 0.2, 0.3, 'sky', 'cream', 0.46, TOP, Z - 0.08);
    parcel(t, 0.3, 0.17, 0.24, 'plum', 'gold', 0.5, TOP + 0.2, Z - 0.08);
    parcel(t, 0.26, 0.16, 0.22, 'rose', 'cream', 0.7, TOP, Z + 0.22);
    for (const dx of [-0.1, 0.1]) box(t, 0.04, 0.06, 0.1, 'walnut', 1.0 + dx, TOP, Z);
    box(t, 0.28, 0.26, 0.05, 'walnut', 1.0, TOP + 0.05, Z);
    plate(t, 0.22, 0.2, 'night', 1.0, TOP + 0.08, Z + 0.027);
    for (const [w, y] of [[0.15, 0.2], [0.11, 0.14]] as const) plate(t, w, 0.025, 'cream', 1.0, TOP + y, Z + 0.03);
  },
  /** Tables and bar fittings: a little trestle table with two mugs on it, a menu board on its feet. */
  hook_kettle(t) {
    box(t, 0.62, 0.05, 0.36, 'sand', 0.52, TOP + 0.24, Z - 0.02);
    for (const dx of [-0.22, 0.22]) box(t, 0.05, 0.24, 0.3, 'oak', 0.52 + dx, TOP, Z - 0.02);
    box(t, 0.44, 0.04, 0.04, 'oak', 0.52, TOP + 0.1, Z - 0.02);
    mug(t, 0.4, TOP + 0.29, Z);
    mug(t, 0.64, TOP + 0.29, Z - 0.08);
    for (const dx of [-0.1, 0.1]) box(t, 0.04, 0.06, 0.12, 'walnut', 1.0 + dx, TOP, Z + 0.08);
    box(t, 0.28, 0.34, 0.05, 'walnut', 1.0, TOP + 0.05, Z + 0.08);
    plate(t, 0.22, 0.28, 'night', 1.0, TOP + 0.08, Z + 0.107);
    for (const [w, y] of [[0.16, 0.3], [0.12, 0.23], [0.14, 0.16]] as const) plate(t, w, 0.025, 'cream', 1.0, TOP + y, Z + 0.11);
  },
  /** Lamps, posts and racks: a brass post, a lit candle on its holder, a wall clock. */
  tinker_rack(t) {
    cyl(t, 0.1, 0.13, 0.05, 'gold', 0.38, TOP, Z, 7);
    cyl(t, 0.04, 0.04, 0.48, 'gold', 0.38, TOP + 0.05, Z, 6);
    ball(t, 0.08, 'butter', 0.38, TOP + 0.6, Z, 0);
    cyl(t, 0.11, 0.13, 0.04, 'steel', 0.7, TOP, Z + 0.18, 7);
    cyl(t, 0.05, 0.05, 0.22, 'cream', 0.7, TOP + 0.04, Z + 0.18, 6);
    ball(t, 0.05, mat('gold', 1.6), 0.7, TOP + 0.31, Z + 0.18, 0);
    const rim = cyl(t, 0.18, 0.18, 0.07, 'walnut', 0, 0, 0, 9);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0.98, TOP + 0.2, Z - 0.08);
    const face = cyl(t, 0.14, 0.14, 0.08, 'cream', 0, 0, 0, 9);
    face.rotation.x = Math.PI / 2;
    face.position.set(0.98, TOP + 0.2, Z - 0.08);
    box(t, 0.025, 0.1, 0.02, 'outline', 0.98, TOP + 0.2, Z - 0.035);
    box(t, 0.08, 0.025, 0.02, 'outline', 1.01, TOP + 0.19, Z - 0.035);
  },
  /** Rugs, curtains and banners: three rolled rugs in a pile, a little banner on a stand. */
  bolt_bobbin(t) {
    rugRoll(t, 0.36, TOP, 'crimson');
    rugRoll(t, 0.62, TOP, 'sky');
    rugRoll(t, 0.49, TOP + 0.21, 'butter');
    box(t, 0.2, 0.04, 0.2, 'walnut', 0.98, TOP, Z);
    box(t, 0.04, 0.62, 0.04, 'walnut', 0.98, TOP + 0.04, Z);
    box(t, 0.32, 0.035, 0.035, 'walnut', 0.98, TOP + 0.6, Z + 0.03);
    box(t, 0.28, 0.36, 0.015, 'crimson', 0.98, TOP + 0.24, Z + 0.05);
    box(t, 0.28, 0.06, 0.02, 'gold', 0.98, TOP + 0.3, Z + 0.05);
  },
};

/** The display cloth and the range of a stall. */
export function stallWares(t: T, id: StallId, awning: PaletteName): void {
  cloths(t, awning);
  RANGE[id]?.(t);
}

/** The range alone (the test measures it). */
export function stallRange(t: T, id: StallId): void {
  RANGE[id]?.(t);
}
