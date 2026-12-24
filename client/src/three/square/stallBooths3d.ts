// STALL BOOTHS (owner 4 Dec: "the stalls are too uniform, all the same"): EVERY stall has its own build, read at a glance from afar:
// its own COUNTER (planks, planks on barrels, a stone slab on piers, a trestle on sawhorses, stacked crates, an ice table, a painted
// wagon body on big wheels, a cloth-draped table), its own ROOF (MARKET M2: eleven outlines, stallRoofs3d.ts), its own STOCK SIDE
// at the back (stallGoods3d.ts) and its own SIGNATURE piece that stands beside it (a bean wigwam, leaning planks and a ladder, a pole of
// hoops, a half-carved stone, a hat tree, a brick forge chimney with a glowing hearth, eave lanterns, a parcel tower with a scale, a
// kettle on a tripod, a grindstone, hanging rugs).
// Every booth keeps the same footprint (3 x 2 cells), the same counter top (COUNTER_H between COUNTER_BACK and COUNTER_FRONT: the goods
// of stallGoods3d.ts sit on it), the same clear gap for the seller and the same front roof edge (the sign stands on it).
// Built in the stall's own frame (x 0..3 along the counter, z 0 = the back edge, y up), baked into the stall's mesh: no draw call.
// Original code-built art. Looks only: nothing is sold from these pieces.
import * as THREE from 'three';
import { STALL_D, STALL_W, type PaletteName, type StallId } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';
import { AWNING_EDGE, AWNING_FRONT, type AwningCloth, type AwningShape } from './stallAwning3d.ts';
import { painted } from '../nature/paint3d.ts';
import { bakeHide } from './squareBake.ts';
import { hoopY, rock, roofLook, type RoofKind } from './stallRoofs3d.ts';
import { boxFaces, disc, poly, scallop, shell, tint, tube, type Tone } from './townPieces3d.ts';
import { plate } from './townHouses3d.ts';

type T = THREE.Object3D;

export const COUNTER_H = 0.82;
/** The seller stands here (local z): in the clear gap between the back shelf (it ends at SHELF_FRONT) and the counter (it starts at
 * COUNTER_BACK), so no doll stands in wood (owner 4 Dec: sellers were 'glitched into' their counters at 1.02). */
export const SELLER_Z = 0.8;
export const COUNTER_BACK = 1.2;
export const COUNTER_FRONT = 1.86;
export const SHELF_FRONT = 0.41;
/** MARKET M1: the seller stands on a low step (chest and hands show over the counter). */
export const SELLER_STEP = 0.15;
/** MARKET M1: the low STOCK RACK at the stall's back (it took the place of the 1.5 high back wall): the top faces of its two boards. With
 * the goods on it the stock side stays about 1.1 high, so from behind you look over it into the stall. */
export const STOCK_BOARDS = [0.3, 0.78] as const;
/** MARKET M1: the small two-sided sign hangs from an iron arm over the counter's left end, square to the counter: the arm's x and height,
 * and the sign's own box (z range, bottom, height). stalls3d.ts puts the atlas planes there. */
export const SIGN_ARM = { x: 0.14, y: 2.46, z0: AWNING_EDGE + 0.04, z1: AWNING_EDGE + 0.84 } as const;
export const SMALL_SIGN = { w: 0.62, h: 0.7, y: 1.74, z: AWNING_EDGE + 0.5 } as const;
/** The emblem badge's backing board (the badge itself is an atlas plane of stalls3d.ts). */
const BADGE_BOARD = { w: 0.42, h: 0.46 } as const;
/** Nothing of a signature piece may stand here (x range round the seller, in the gap). */
export const SELLER_CLEAR = { x0: 1.05, x1: 1.95, z0: SHELF_FRONT, z1: COUNTER_BACK } as const;

export type CounterKind = 'plank' | 'barrow' | 'barrels' | 'stone' | 'trestle' | 'crates' | 'ice' | 'wagon' | 'cloth';
export interface Booth {
  counter: CounterKind;
  roof: RoofKind;
  /** The wood of the posts and the shelf. */
  wood: PaletteName;
  /** One word for the signature piece (the test names them: all different). */
  mark: string;
  /** The plain stock rack at the back (default yes). MARKET M2: every named stall has a stock side of its own instead (stallGoods3d.ts). */
  rack?: boolean;
}

/** The booth of every stall. No two share a counter + roof pair, and every mark is its own. */
export const BOOTHS: Readonly<Record<StallId, Booth>> = {
  seed_barrow: { counter: 'barrow', roof: 'hoops', wood: 'walnut', mark: 'wigwam', rack: false },
  plank_peg: { counter: 'trestle', roof: 'halfgable', wood: 'oak', mark: 'planks', rack: false },
  hoop_stave: { counter: 'barrels', roof: 'vat', wood: 'walnut', mark: 'hoops', rack: false },
  chip_chisel: { counter: 'stone', roof: 'dolmen', wood: 'walnut', mark: 'carving', rack: false },
  loose_thread: { counter: 'cloth', roof: 'hat', wood: 'walnut', mark: 'hattree', rack: false },
  square_anvil: { counter: 'stone', roof: 'slatehip', wood: 'walnut', mark: 'forge', rack: false },
  odd_shelf: { counter: 'wagon', roof: 'wagon', wood: 'walnut', mark: 'eavelights', rack: false },
  parcel_counter: { counter: 'crates', roof: 'parcel', wood: 'oak', mark: 'scale', rack: false },
  hook_kettle: { counter: 'plank', roof: 'hull', wood: 'walnut', mark: 'kettlepod', rack: false },
  tinker_rack: { counter: 'plank', roof: 'rack', wood: 'walnut', mark: 'grindstone', rack: false },
  bolt_bobbin: { counter: 'cloth', roof: 'sail', wood: 'oak', mark: 'drapes', rack: false },
};
/** A stall that is still setting up, or one the table does not know. */
export const PLAIN_BOOTH: Booth = { counter: 'plank', roof: 'awning', wood: 'walnut', mark: 'none' };

/** A straight pole from a to b (a thin box turned onto the line). */
function pole(t: T, a: readonly [number, number, number], b: readonly [number, number, number], thick: number, color: PaletteName | THREE.Material): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const m = box(t, thick, va.distanceTo(vb), thick, color, 0, 0, 0, 0);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}
/** A cloth or board hanging in the x-y plane at z, seen from both sides. */
function hang(t: T, w: number, h: number, color: PaletteName | THREE.Material, x: number, y: number, z: number): void {
  for (const s of [1, -1]) {
    const m = plate(t, w, h, color as PaletteName, x, y, z + s * 0.004);
    if (s < 0) m.rotation.y = Math.PI;
  }
}
/** The same, hanging in the z-y plane at x (a side curtain). */
function hangSide(t: T, d: number, h: number, color: PaletteName, x: number, y: number, z: number): void {
  plate(t, d, h, color, x + 0.004, y, z, 'x+');
  plate(t, d, h, color, x - 0.004, y, z, 'x-');
}

const W = STALL_W;
/** 24 DEC (the market stalls sheet): the stalls' own timber, a clear mid brown (walnut alone read as black posts at phone distance). */
export const stallWood = (wood: PaletteName): Tone => (wood === 'walnut' ? tint('walnut', 'oak', 0.6) : tint(wood, 'tan', 0.25));
/** 24 DEC: a stone FOOT under a post: every stall stands on cut stone, never on a stick in the grass. */
export const postFoot = (t: T, x: number, z: number, s = 0.28): void => void painted(shell(t, s, 0.22, s, tint('steel', 'silver', 0.45), x, 0, z), 'stone');
const CZ = (COUNTER_BACK + COUNTER_FRONT) / 2;
const CD = COUNTER_FRONT - COUNTER_BACK;

/** How high the roof is over the lantern, where that is not the common 2.62. */
const LAMP_HOOK: Partial<Record<RoofKind, number>> = { hoops: 2.96, halfgable: 3.08, vat: 3.05, hat: 3.15, slatehip: 3.0, hull: 2.85, sail: 2.43 };

/** The counter of a kind; its top is always a slab at COUNTER_H between COUNTER_BACK and COUNTER_FRONT. */
function counter(t: T, kind: CounterKind, color: PaletteName): void {
  const top = (tone: PaletteName, thick = 0.08): void => void box(t, W - 0.1, thick, CD, tone, W / 2, COUNTER_H - thick, CZ, 0);
  if (kind === 'barrels') {
    for (const x of [0.42, 1.5, 2.58]) {
      cyl(t, 0.25, 0.25, COUNTER_H - 0.08, 'oak', x, 0, CZ, 8);
      tube(t, 0.262, 0.262, 0.12, 'slate', x, 0.3, CZ, 6);
    }
    top('tan');
    return;
  }
  if (kind === 'stone') {
    for (const x of [0.4, 1.5, 2.6]) box(t, 0.5, COUNTER_H - 0.14, CD - 0.1, x === 1.5 ? 'slate' : 'steel', x, 0, CZ, 0);
    top('silver', 0.14);
    return;
  }
  if (kind === 'trestle') {
    for (const x of [0.5, 2.5]) {
      for (const s of [-1, 1]) pole(t, [x, 0, CZ + s * 0.3], [x, COUNTER_H - 0.1, CZ + s * 0.06], 0.07, 'oak');
      box(t, 0.5, 0.07, 0.1, 'oak', x, COUNTER_H - 0.17, CZ, 0);
      box(t, 0.07, 0.06, 0.5, 'walnut', x, 0.3, CZ, 0);
    }
    for (let k = 0; k < 3; k++) box(t, W - 0.1, 0.07, CD / 3 - 0.02, k % 2 ? 'sand' : 'tan', W / 2, COUNTER_H - 0.07, COUNTER_BACK + (k + 0.5) * (CD / 3), 0);
    return;
  }
  if (kind === 'barrow') {
    // A giant wheelbarrow: one wheel under the left end, a deep tray, two legs, two handles out to the right.
    top('walnut');
    const wheel = cyl(t, 0.36, 0.36, 0.1, 'walnut', 0, 0, 0, 10);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0.4, 0.36, CZ);
    for (const s of [-1, 1]) {
      disc(t, 0.25, 'tan', 0.4, 0.36, CZ + s * 0.055, 8).rotation.y = s < 0 ? Math.PI : 0;
      pole(t, [0.4, 0.36, CZ + s * 0.13], [W - 0.1, 0.62, CZ + s * 0.27], 0.07, 'oak');
      pole(t, [W - 0.12, 0.6, CZ + s * 0.27], [W + 0.62, 0.7, CZ + s * 0.27], 0.08, 'tan');
      box(t, 0.09, 0.4, 0.09, 'oak', W - 0.35, 0, CZ + s * 0.24, 0);
    }
    box(t, 1.95, 0.36, CD - 0.1, color, 1.85, COUNTER_H - 0.44, CZ, 0);
    for (const y of [0.42, 0.62]) plate(t, 1.95, 0.05, 'cream', 1.85, y, COUNTER_FRONT - 0.045);
    return;
  }
  if (kind === 'crates') {
    for (let i = 0; i < 4; i++) {
      const x = 0.42 + i * 0.72;
      box(t, 0.66, COUNTER_H - 0.1, CD - 0.06, i % 2 ? 'tan' : 'oak', x, 0, CZ, 0);
      for (const y of [0.12, 0.5]) plate(t, 0.66, 0.07, 'walnut', x, y, COUNTER_FRONT - 0.026);
    }
    top('walnut');
    return;
  }
  if (kind === 'ice') {
    box(t, W - 0.24, COUNTER_H - 0.2, CD - 0.1, 'navy', W / 2, 0, CZ, 0);
    plate(t, W - 0.3, 0.1, 'sky', W / 2, 0.3, COUNTER_FRONT - 0.046);
    box(t, W - 0.1, 0.1, CD, 'oak', W / 2, COUNTER_H - 0.2, CZ, 0);
    // The bed of crushed ice (a tilted slab, higher at the back) with a few lumps.
    const ice = box(t, W - 0.22, 0.1, CD - 0.08, 'white', W / 2, COUNTER_H - 0.1, CZ, 0);
    ice.rotation.x = 0.1;
    for (let i = 0; i < 5; i++) box(t, 0.16, 0.08, 0.14, i % 2 ? 'silver' : 'cyan', 0.35 + i * 0.58, COUNTER_H - 0.02, COUNTER_BACK + 0.12, 0);
    return;
  }
  if (kind === 'wagon') {
    // A painted wagon body on two big wheels and a drawbar; the top is the open side flap.
    box(t, W - 0.16, 0.46, CD - 0.06, color, W / 2, 0.3, CZ, 0);
    plate(t, W - 0.3, 0.08, 'gold', W / 2, 0.62, COUNTER_FRONT - 0.026);
    plate(t, W - 0.3, 0.05, 'gold', W / 2, 0.36, COUNTER_FRONT - 0.026);
    for (const x of [0.5, W - 0.5]) {
      const wheel = cyl(t, 0.4, 0.4, 0.08, 'walnut', 0, 0, 0, 10);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.4, COUNTER_FRONT + 0.03);
      disc(t, 0.28, 'tan', x, 0.4, COUNTER_FRONT + 0.075, 8);
      disc(t, 0.1, 'gold', x, 0.4, COUNTER_FRONT + 0.08, 6);
    }
    pole(t, [W - 0.1, 0.34, CZ], [W + 0.75, 0.08, CZ + 0.1], 0.07, 'walnut');
    top('walnut');
    return;
  }
  if (kind === 'cloth') {
    box(t, W - 0.3, COUNTER_H - 0.1, CD - 0.14, 'oak', W / 2, 0, CZ, 0);
    top('walnut');
    // The cloth over the table: a runner on top and its drop down the front, a cream hem.
    box(t, W - 0.5, 0.03, CD + 0.02, color, W / 2, COUNTER_H, CZ, 0);
    // 24 DEC: a scalloped drop with a gold hem looking out under it.
    const n = 5;
    const w = (W - 0.5) / n;
    for (let i = 0; i < n; i++) {
      scallop(t, 'gold', 0.25 + i * w, COUNTER_H + 0.02, 0.25 + (i + 1) * w, COUNTER_H + 0.02, COUNTER_FRONT + 0.012, 0.42, 0.62, 1);
      scallop(t, color, 0.25 + i * w, COUNTER_H + 0.02, 0.25 + (i + 1) * w, COUNTER_H + 0.02, COUNTER_FRONT + 0.018, 0.36, 0.56, 1);
    }
    return;
  }
  box(t, W - 0.24, COUNTER_H - 0.08, CD - 0.1, 'oak', W / 2, 0, CZ, 0);
  for (let k = 0; k < 6; k++) plate(t, 0.04, COUNTER_H - 0.16, 'walnut', 0.36 + k * ((W - 0.72) / 5), 0.04, COUNTER_FRONT - 0.046);
  top('walnut');
}

/** The signature piece of a booth: it stands above or beside the stall and is never in the seller's gap. */
const MARKS: Record<string, (t: T, color: PaletteName) => void> = {
  none: () => {},
  /** The greengrocer: a wigwam of bean poles with climbing leaves, and strings of onions under the canopy edge. */
  wigwam(t) {
    const top: [number, number, number] = [2.72, 2.1, 0.72];
    for (const [dx, dz] of [[-0.3, -0.24], [0.26, -0.24], [0, 0.3]] as const) pole(t, [top[0] + dx, 0, top[2] + dz], top, 0.05, 'tan');
    for (let i = 0; i < 6; i++) ball(t, 0.119 - i * 0.006, i % 2 ? 'green' : 'lime', top[0] + Math.sin(i * 2.1) * (0.24 - i * 0.03), 0.4 + i * 0.27, top[2] + Math.cos(i * 2.1) * (0.2 - i * 0.025), 0);
    // Strings of onions from the front hoop.
    for (let i = 0; i < 3; i++) {
      const x = 0.42 + i * 0.26;
      const y = hoopY(x) - 0.14;
      box(t, 0.02, 0.34, 0.02, 'tan', x, y - 0.34, AWNING_EDGE + 0.03, 0);
      for (let k = 0; k < 2; k++) ball(t, 0.08, i % 2 ? 'cream' : 'orchid', x, y - 0.22 - k * 0.14, AWNING_EDGE + 0.03, 0);
    }
  },
  /** The carpenter: long planks leaning against the roof, a ladder, a sawhorse with a board half sawn. */
  planks(t) {
    for (let i = 0; i < 3; i++) pole(t, [2.56 + i * 0.16, 0, 0.98 + i * 0.03], [2.62 + i * 0.16, 1.9 + (i % 2) * 0.3, 0.72], 0.05, i % 2 ? 'sand' : 'tan').scale.set(2.8, 1, 1);
    // MARKET M2: the ladder stands at the back against the bare rafters.
    for (const dx of [0, 0.32]) pole(t, [2.06 + dx, 0, -0.4], [2.06 + dx, 3.1, 0.04], 0.055, 'sand');
    for (let k = 0; k < 6; k++) box(t, 0.32, 0.045, 0.045, 'tan', 2.22, 0.35 + k * 0.45, -0.4 + ((0.37 + k * 0.45) / 3.1) * 0.44, 0);
  },
  /** The cooper: a tall pole with a crossbar and iron hoops hanging from it, a barrel on end with a hoop half on. */
  hoops(t) {
    box(t, 0.1, 3.15, 0.1, 'walnut', 0.14, 0, 0.5, 0);
    box(t, 0.07, 0.07, 1.0, 'walnut', 0.14, 3.0, 0.62, 0);
    for (let i = 0; i < 3; i++) {
      // A flat iron band (an open 8-sided ring: 16 triangles; the torus was 80).
      const hoop = tube(t, 0.24 - i * 0.03, 0.24 - i * 0.03, 0.05, i === 1 ? 'slate' : 'steel', 0, 0, 0, 8);
      hoop.rotation.z = Math.PI / 2;
      hoop.position.set(0.14, 2.7 - i * 0.06, 0.3 + i * 0.3);
    }
  },
  /** The mason: a block being carved into a barrel, the big chisel still in it, a mallet and chips at its foot. */
  carving(t) {
    rock(t, [[2.12, 0.5], [2.4, 0.42], [2.44, 1.06], [2.1, 1.02]], 0, 0.34, 0.06, 'steel', 'silver');
    cyl(t, 0.17, 0.2, 0.34, 'silver', 2.27, 0.34, 0.76, 8);
    box(t, 0.36, 0.3, 0.38, 'white', 2.27, 0.68, 0.76, 0);
    pole(t, [2.34, 0.94, 0.76], [2.62, 1.5, 0.7], 0.08, 'slate');
    pole(t, [2.5, 1.26, 0.73], [2.66, 1.58, 0.695], 0.12, 'crimson');
  },
  /** The hatter: a hat tree (a post with pegs, a hat on each) and one on top. */
  hattree(t) {
    const x = 2.72;
    const z = 0.66;
    box(t, 0.08, 1.95, 0.08, 'walnut', x, 0, z, 0);
    box(t, 0.46, 0.06, 0.46, 'walnut', x, 0, z, 0);
    // Three hats on the pegs, all under the brim (the fourth and biggest is the roof).
    const hats: [PaletteName, PaletteName][] = [['tan', 'crimson'], ['sky', 'gold'], ['forest', 'butter']];
    hats.forEach(([felt, band], i) => {
      const a = 0.4 + i * 2.1;
      const hx = i === 2 ? x : x + Math.sin(a) * 0.26;
      const hz = i === 2 ? z : z + Math.cos(a) * 0.26;
      const y = 1.02 + i * 0.44;
      if (i < 2) pole(t, [x, y - 0.04, z], [hx, y, hz], 0.04, 'walnut');
      cyl(t, 0.25, 0.25, 0.03, felt, hx, y, hz, 8);
      cyl(t, i % 2 ? 0.05 : 0.13, 0.15, i % 2 ? 0.26 : 0.16, felt, hx, y + 0.03, hz, 6);
      tube(t, 0.158, 0.158, 0.05, band, hx, y + 0.03, hz, 6);
    });
  },
  /** The smith (24 DEC, the stalls sheet): a stone FURNACE at the counter's right end, its arched mouth open to the customers, its stack rising
   * in front of the roof's edge; the anvil on its stump at the left. */
  forge(t) {
    const stone = tint('steel', 'silver', 0.35);
    const pale = tint('steel', 'silver', 0.75);
    const x = 2.52;
    painted(shell(t, 1.0, 0.98, 0.98, stone, x, 0, 1.42), 'stone');
    painted(shell(t, 0.8, 0.26, 0.76, pale, x, 0.98, 1.36), 'stone');
    painted(shell(t, 0.5, 2.3, 0.44, stone, x, 1.24, 1.24), 'stone');
    shell(t, 0.64, 0.16, 0.58, pale, x, 3.52, 1.24);
    // The mouth: a stone arch, the dark hole, the fire.
    const arch = (r: number, h: number, c: Tone, z: number): void => {
      plate(t, r * 2, h, c as PaletteName, x, 0.12, z);
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 6, 0, Math.PI), typeof c === 'string' ? mat(c) : c);
      m.position.set(x, 0.12 + h, z);
      t.add(m);
    };
    arch(0.4, 0.36, pale, 1.918);
    arch(0.29, 0.36, 'outline', 1.924);
    arch(0.23, 0.14, mat('orange', 1.8), 1.93);
    arch(0.13, 0.06, mat('butter', 2), 1.936);
    cyl(t, 0.24, 0.28, 0.42, 'oak', 0.5, 0, 0.76, 6);
    box(t, 0.42, 0.12, 0.26, 'slate', 0.5, 0.42, 0.76, 0);
    box(t, 0.26, 0.16, 0.18, 'dusk', 0.5, 0.54, 0.76, 0);
    box(t, 0.74, 0.15, 0.28, 'slate', 0.54, 0.7, 0.76, 0);
  },
  /** The curio wagon: a string of small coloured lanterns between two poles, a star on a rod. */
  lanternstring(t) {
    for (const x of [0.06, W - 0.06]) box(t, 0.06, 3.0, 0.06, 'walnut', x, 0, COUNTER_FRONT - 0.1, 0);
    const glass: PaletteName[] = ['gold', 'rose', 'cyan', 'lime', 'orange', 'orchid'];
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6;
      const y = 2.95 - Math.sin(u * Math.PI) * 0.3;
      box(t, 0.5, 0.025, 0.025, 'outline', 0.06 + u * (W - 0.12), y + 0.1, COUNTER_FRONT - 0.1, 0);
      box(t, 0.13, 0.17, 0.13, mat(glass[i]!, 1.5), 0.06 + u * (W - 0.12), y - 0.1, COUNTER_FRONT - 0.1, 0);
    }
    box(t, 0.04, 0.5, 0.04, 'gold', W - 0.06, 3.0, COUNTER_FRONT - 0.1, 0);
    const star = box(t, 0.2, 0.2, 0.05, mat('butter', 1.4), W - 0.06, 3.5, COUNTER_FRONT - 0.1, 0);
    star.rotation.z = Math.PI / 4;
  },
  /** The curio wagon: small coloured lanterns on a string along the front eave and three along the back one. */
  eavelights(t) {
    const glass: PaletteName[] = ['gold', 'rose', 'lime', 'orange', 'orchid'];
    for (let i = 0; i < 8; i++) {
      const front = i < 5;
      const x = front ? 0.5 + i * 0.6 : 0.6 + (i - 5) * 0.9;
      if (front && i === 2) continue; // the badge hangs here
      shell(t, 0.13, 0.17, 0.13, mat(glass[(i * 2) % 5]!, 1.5), x, front ? 1.96 : 1.86, front ? 1.02 : -0.4);
      boxFaces(t, 0.03, 0.12, 0.03, 'dusk', x, front ? 2.12 : 2.02, front ? 1.02 : -0.4, [0, 1, 4, 5]);
    }
  },
  /** The parcel keeper: a tower of wrapped parcels beside the seller, a brass scale on the top one. */
  scale(t) {
    const papers: PaletteName[] = ['tan', 'cream', 'clay'];
    let y = 0;
    for (let k = 0; k < 3; k++) {
      const s = 0.54 - k * 0.11;
      box(t, s, s * 0.8, s, papers[k]!, 2.6, y, 0.78, 0);
      box(t, s + 0.012, s * 0.8 + 0.008, 0.06, 'crimson', 2.6, y, 0.78, 0);
      y += s * 0.8;
    }
    box(t, 0.05, 0.42, 0.05, 'gold', 2.6, y, 0.78, 0);
    box(t, 0.5, 0.04, 0.04, 'gold', 2.6, y + 0.38, 0.78, 0);
    for (const s of [-1, 1]) cyl(t, 0.11, 0.07, 0.05, 'gold', 2.6 + s * 0.22, y + 0.14, 0.78, 6);
  },
  /** The galley: a black kettle on a tripod over glowing coals, a ladle against it. */
  kettlepod(t) {
    const top: [number, number, number] = [2.5, 1.5, 0.76];
    for (const [dx, dz] of [[-0.32, -0.26], [0.34, -0.26], [0, 0.36]] as const) pole(t, [top[0] + dx, 0, top[2] + dz], [top[0] - dx * 0.12, top[1], top[2] - dz * 0.12], 0.06, 'walnut');
    box(t, 0.03, 0.55, 0.03, 'dusk', top[0], 0.86, top[2], 0);
    cyl(t, 0.2, 0.27, 0.2, 'dusk', top[0], 0.66, top[2], 8);
    cyl(t, 0.27, 0.17, 0.2, 'dusk', top[0], 0.46, top[2], 8);
    cyl(t, 0.17, 0.17, 0.03, 'orange', top[0], 0.85, top[2], 6);
    cyl(t, 0.24, 0.28, 0.07, 'slate', top[0], 0, top[2], 6);
    cyl(t, 0.12, 0.2, 0.09, mat('orange', 1.7), top[0], 0.07, top[2], 5);
  },
  /** The tinker: a treadle grindstone in its frame. */
  grindstone(t) {
    const wheel = cyl(t, 0.32, 0.32, 0.12, 'silver', 0, 0, 0, 10);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(2.62, 0.56, 0.72);
    for (const s of [-1, 1]) {
      pole(t, [2.62 + s * 0.13, 0, 0.42], [2.62 + s * 0.13, 0.6, 0.72], 0.06, 'oak');
      pole(t, [2.62 + s * 0.13, 0, 1.02], [2.62 + s * 0.13, 0.6, 0.72], 0.06, 'oak');
    }
    box(t, 0.42, 0.06, 0.06, 'dusk', 2.62, 0.53, 0.72, 0);
  },
  /** The cloth seller: rugs over a rail at both ends, and a big patterned rug as the back wall, half rolled up so you look under it. */
  drapes(t, color) {
    const cloths: PaletteName[] = ['sky', 'butter', 'orchid', 'lime'];
    [-0.06, W + 0.06].forEach((x, s) => {
      for (let k = 0; k < 2; k++) {
        const len = 1.35 + ((k + s) % 2) * 0.3;
        hangSide(t, 0.44, len, cloths[k + s * 2]!, x, 2.74 - len, 0.17 + k * 0.5);
        hangSide(t, 0.44, 0.08, 'cream', x + (s ? 0.004 : -0.004), 2.74 - len + 0.07, 0.17 + k * 0.5);
      }
    });
    box(t, W + 0.1, 0.07, 0.07, 'oak', W / 2, 2.16, -0.06, 0);
    const rug = tint(color, 'crimson', 0.45);
    hang(t, 2.2, 0.96, rug, W / 2, 1.22, -0.1);
    for (const [w, h, tone, y, d] of [[2.0, 0.76, 'cream', 1.34, 0.012], [1.88, 0.64, 'plum', 1.4, 0.016]] as const) plate(t, w, h, tone, W / 2, y, -0.1 - d).rotation.y = Math.PI;
    for (let i = 0; i < 5; i++) {
      const d = plate(t, 0.24, 0.24, i % 2 ? 'gold' : 'rose', W / 2 - 0.72 + i * 0.36, 1.6, -0.12);
      d.rotation.set(0, Math.PI, Math.PI / 4);
    }
    const roll = cyl(t, 0.13, 0.13, 2.3, rug, 0, 0, 0, 7);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(W / 2, 1.18, -0.1);
  },
};
export const MARK_KINDS: readonly string[] = Object.keys(MARKS);

/**
 * The whole booth of a stall. MARKET M1 (22 Dec, vault 'Markt opnieuw' 3): ONE open market frame for every stall, finished on all four
 * sides: two posts and their braces, the counter, a LOW open stock rack at the back (you look over it into the stall from behind: the
 * seller's back, the counter, the pale roof lining), a step for the seller, ONE lantern under the roof, the iron arm of the small sign,
 * the roof with its lining and aprons (stallAwning3d.ts roofTrim) and the signature piece.
 */
export function booth(root: T, b: Booth, awningColor: PaletteName, covered: boolean, shape: AwningShape = 'lean', cloth: AwningCloth = 'stripe'): void {
  const look = roofLook(b.roof, shape, cloth);
  // The frame and the counter: the camera is always above them, their undersides are never drawn.
  const t = new THREE.Group();
  root.add(t);
  const wood = stallWood(b.wood);
  if (look.posts !== null) {
    for (const x of [0.14, W - 0.14]) {
      // 24 DEC: chunky square posts on stone feet, a heavy beam out to the roof's front edge with its end showing.
      postFoot(t, x, 0.14);
      boxFaces(t, 0.19, look.posts - 0.22, 0.19, wood, x, 0.22, 0.14, [0, 1, 4, 5]);
      shell(t, 0.15, 0.15, AWNING_EDGE + 0.24, wood, x, AWNING_FRONT - 0.29, AWNING_EDGE / 2 + 0.06);
    }
  }
  counter(t, b.counter, awningColor);
  // ONE lantern under the roof's middle (it lights the wares; the two that hung over the counter's ends are gone: the left end holds the sign).
  const lz = 0.46;
  const ly = AWNING_FRONT - 0.18;
  // The rod reaches the roof it hangs from (one length for all left it in the air under a high roof and through the sagging cloth).
  box(t, 0.03, (LAMP_HOOK[b.roof] ?? 2.62) - ly - 0.2, 0.03, 'dusk', W / 2, ly + 0.2, lz, 0);
  box(t, 0.22, 0.05, 0.22, 'dusk', W / 2, ly + 0.17, lz, 0);
  box(t, 0.16, 0.2, 0.16, covered ? 'gold' : mat('gold', 1.6), W / 2, ly - 0.03, lz, 0);
  box(t, 0.2, 0.04, 0.2, 'dusk', W / 2, ly - 0.07, lz, 0);
  // The stock rack: two cheeks and two boards, open front and back.
  if (b.rack !== false) {
    for (const x of [0.2, W - 0.2]) box(t, 0.08, STOCK_BOARDS[1], 0.34, b.wood, x, 0, 0.24, 0);
    for (const y of STOCK_BOARDS) box(t, W - 0.32, 0.05, 0.34, 'oak', W / 2, y - 0.05, 0.24, 0);
  }
  // The seller's step.
  box(t, 1.0, SELLER_STEP, SELLER_CLEAR.z1 - SELLER_CLEAR.z0 - 0.1, 'oak', W / 2, 0, SELLER_Z, 0);
  // The sign's iron arm: an upright on the left brace's end (or its own post), the arm out over the counter, a scroll end.
  const foot = look.signPost ? 0 : AWNING_FRONT - 0.2;
  box(t, 0.055, SIGN_ARM.y + 0.06 - foot, 0.055, 'dusk', SIGN_ARM.x, foot, SIGN_ARM.z0, 0);
  box(t, 0.05, 0.05, SIGN_ARM.z1 - SIGN_ARM.z0, 'dusk', SIGN_ARM.x, SIGN_ARM.y, (SIGN_ARM.z0 + SIGN_ARM.z1) / 2, 0);
  box(t, 0.07, 0.11, 0.07, 'dusk', SIGN_ARM.x, SIGN_ARM.y - 0.03, SIGN_ARM.z1, 0);
  look.build(root, awningColor);
  // The little boards behind the emblem badges where no apron or slab carries them.
  for (const [p, s] of [[look.front, -1], [look.back, 1]] as const) if (p.board) box(t, BADGE_BOARD.w, BADGE_BOARD.h, 0.03, 'walnut', W / 2, p.y - BADGE_BOARD.h / 2, p.z + s * 0.018, 0);
  const mark = new THREE.Group();
  MARKS[b.mark]?.(mark, awningColor);
  t.add(mark);
  bakeHide(t, 'down');
}
