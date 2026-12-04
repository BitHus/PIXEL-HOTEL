// STALL BOOTHS (owner 4 Dec: "the stalls are too uniform, all the same"): EVERY stall has its own build, read at a glance from afar:
// its own COUNTER (planks, planks on barrels, a stone slab on piers, a trestle on sawhorses, stacked crates, an ice table, a painted
// wagon body on big wheels, a cloth-draped table), its own ROOF (the four cloth awnings of stallAwning3d.ts, a board roof, a slate
// forge roof, an upturned boat hull) and its own SIGNATURE piece that stands above or beside it (a bean wigwam, leaning planks and a
// ladder, a pole of hoops, a tripod hoist with a hanging stone, a hat tree, a brick forge chimney with a glowing hearth, a lantern
// string, bunting, a rail of hanging fish and an oar, a rack of lanterns and pots, long hanging lengths of cloth).
// Every booth keeps the same footprint (3 x 2 cells), the same counter top (COUNTER_H between COUNTER_BACK and COUNTER_FRONT: the goods
// of stallGoods3d.ts sit on it), the same clear gap for the seller and the same front roof edge (the sign stands on it).
// Built in the stall's own frame (x 0..3 along the counter, z 0 = the back edge, y up), baked into the stall's mesh: no draw call.
// Original code-built art. Looks only: nothing is sold from these pieces.
import * as THREE from 'three';
import { STALL_D, STALL_W, type PaletteName, type StallId } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';
import { awning, AWNING_BACK, AWNING_EDGE, AWNING_FRONT, type AwningCloth, type AwningShape } from './stallAwning3d.ts';
import { plate } from './townHouses3d.ts';

type T = THREE.Object3D;

export const COUNTER_H = 0.82;
/** The seller stands here (local z): in the clear gap between the back shelf (it ends at SHELF_FRONT) and the counter (it starts at
 * COUNTER_BACK), so no doll stands in wood (owner 4 Dec: sellers were 'glitched into' their counters at 1.02). */
export const SELLER_Z = 0.8;
export const COUNTER_BACK = 1.2;
export const COUNTER_FRONT = 1.86;
export const SHELF_FRONT = 0.41;
/** Nothing of a signature piece may stand here (x range round the seller, in the gap). */
export const SELLER_CLEAR = { x0: 1.05, x1: 1.95, z0: SHELF_FRONT, z1: COUNTER_BACK } as const;

export type CounterKind = 'plank' | 'barrels' | 'stone' | 'trestle' | 'crates' | 'ice' | 'wagon' | 'cloth';
export type RoofKind = 'awning' | 'boards' | 'slate' | 'hull';
export interface Booth {
  counter: CounterKind;
  roof: RoofKind;
  /** The wood of the posts and the shelf. */
  wood: PaletteName;
  /** One word for the signature piece (the test names them: all different). */
  mark: string;
}

/** The booth of every stall. No two share a counter + roof pair, and every mark is its own. */
export const BOOTHS: Readonly<Record<StallId, Booth>> = {
  seed_barrow: { counter: 'crates', roof: 'awning', wood: 'walnut', mark: 'wigwam' },
  plank_peg: { counter: 'trestle', roof: 'boards', wood: 'oak', mark: 'planks' },
  hoop_stave: { counter: 'barrels', roof: 'awning', wood: 'walnut', mark: 'hoops' },
  chip_chisel: { counter: 'stone', roof: 'awning', wood: 'walnut', mark: 'hoist' },
  loose_thread: { counter: 'cloth', roof: 'awning', wood: 'walnut', mark: 'hattree' },
  square_anvil: { counter: 'stone', roof: 'slate', wood: 'outline', mark: 'forge' },
  odd_shelf: { counter: 'wagon', roof: 'awning', wood: 'walnut', mark: 'lanternstring' },
  parcel_counter: { counter: 'plank', roof: 'awning', wood: 'oak', mark: 'bunting' },
  hook_kettle: { counter: 'ice', roof: 'hull', wood: 'walnut', mark: 'fishrail' },
  tinker_rack: { counter: 'plank', roof: 'awning', wood: 'outline', mark: 'lamprack' },
  bolt_bobbin: { counter: 'cloth', roof: 'awning', wood: 'oak', mark: 'drapes' },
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
const CZ = (COUNTER_BACK + COUNTER_FRONT) / 2;
const CD = COUNTER_FRONT - COUNTER_BACK;

/** The counter of a kind; its top is always a slab at COUNTER_H between COUNTER_BACK and COUNTER_FRONT. */
function counter(t: T, kind: CounterKind, color: PaletteName): void {
  const top = (tone: PaletteName, thick = 0.08): void => void box(t, W - 0.1, thick, CD, tone, W / 2, COUNTER_H - thick, CZ, 0);
  if (kind === 'barrels') {
    for (const x of [0.42, 1.5, 2.58]) {
      cyl(t, 0.25, 0.25, COUNTER_H - 0.08, 'oak', x, 0, CZ, 8);
      for (const y of [0.14, 0.52]) cyl(t, 0.265, 0.265, 0.05, 'slate', x, y, CZ, 8);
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
      const hub = cyl(t, 0.1, 0.1, 0.12, 'gold', 0, 0, 0, 6);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, 0.4, COUNTER_FRONT + 0.04);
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
    plate(t, W - 0.5, 0.55, color, W / 2, COUNTER_H - 0.55, COUNTER_FRONT + 0.012);
    plate(t, W - 0.5, 0.07, 'cream', W / 2, COUNTER_H - 0.55, COUNTER_FRONT + 0.016);
    return;
  }
  box(t, W - 0.24, COUNTER_H - 0.08, CD - 0.1, 'oak', W / 2, 0, CZ, 0);
  for (let k = 0; k < 6; k++) plate(t, 0.04, COUNTER_H - 0.16, 'walnut', 0.36 + k * ((W - 0.72) / 5), 0.04, COUNTER_FRONT - 0.046);
  top('walnut');
}

/** The roof of a kind; every roof ends in the same front edge (AWNING_FRONT high at AWNING_EDGE). */
function roof(t: T, kind: RoofKind, shape: AwningShape, cloth: AwningCloth, color: PaletteName): void {
  if (kind === 'awning') return awning(t, W, shape, cloth, color);
  const z1 = AWNING_EDGE + 0.07;
  if (kind === 'boards' || kind === 'slate') {
    // A lean-to of boards (the carpenter: pale and tan planks, a gable peak) or of slates (the forge: dark courses), a thick eave.
    const tones: [PaletteName, PaletteName] = kind === 'boards' ? ['tan', 'sand'] : ['slate', 'dusk'];
    const n = kind === 'boards' ? 7 : 4;
    const peak = kind === 'boards';
    for (let i = 0; i < n; i++) {
      const x0 = -0.12 + (i * (W + 0.24)) / n;
      const x1 = -0.12 + ((i + 1) * (W + 0.24)) / n;
      const run: [number, number][] = peak ? [[-0.1, AWNING_FRONT + 0.1], [(z1 - 0.1) / 2, AWNING_BACK + 0.3], [z1, AWNING_FRONT]] : [[-0.1, AWNING_BACK + 0.15], [z1 / 2, (AWNING_BACK + 0.15 + AWNING_FRONT) / 2], [z1, AWNING_FRONT]];
      for (let k = 0; k + 1 < run.length; k++) {
        const [za, ya] = run[k]!;
        const [zb, yb] = run[k + 1]!;
        const m = box(t, x1 - x0 - (peak ? 0.02 : 0), 0.07, Math.hypot(zb - za, yb - ya) + 0.02, tones[(i + (peak ? 0 : k)) % 2]!, 0, 0, 0, 0);
        m.position.set((x0 + x1) / 2, (ya + yb) / 2 + 0.03 + (peak ? 0 : k * 0.03), (za + zb) / 2);
        m.rotation.x = Math.atan2(ya - yb, zb - za);
      }
    }
    box(t, W + 0.3, 0.1, 0.08, kind === 'boards' ? 'oak' : 'night', W / 2, AWNING_FRONT - 0.07, z1, 0);
    if (peak) box(t, W + 0.34, 0.09, 0.1, 'oak', W / 2, AWNING_BACK + 0.3, (z1 - 0.1) / 2, 0);
    return;
  }
  // 'hull': an old boat turned keel-up on the posts: a tapering half barrel of planks, its keel, a painted gunwale.
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, W + 0.5, 8, 1, false, 0, Math.PI), mat(color));
  // The half cylinder's axis lies along x, its round side up; the bow (the thin end) points left.
  hull.rotation.z = Math.PI / 2;
  hull.position.set(W / 2, AWNING_FRONT, (z1 - 0.1) / 2);
  hull.scale.set(1, 1, 0.9);
  t.add(hull);
  box(t, W + 0.6, 0.1, 0.09, 'walnut', W / 2, AWNING_FRONT + 0.42, (z1 - 0.1) / 2, 0).rotation.z = 0.085;
  box(t, W + 0.5, 0.09, 0.06, 'cream', W / 2, AWNING_FRONT - 0.04, z1 - 0.02, 0);
  box(t, W + 0.5, 0.09, 0.06, 'cream', W / 2, AWNING_FRONT - 0.04, -0.1, 0);
}

/** The signature piece of a booth: it stands above or beside the stall and is never in the seller's gap. */
const MARKS: Record<string, (t: T, color: PaletteName) => void> = {
  none: () => {},
  /** The greengrocer: a wigwam of bean poles with climbing leaves and pods, and strings of onions under the canopy edge. */
  wigwam(t) {
    const top: [number, number, number] = [2.72, 2.1, 0.72];
    for (const [dx, dz] of [[-0.3, -0.24], [0.26, -0.24], [0, 0.3]] as const) pole(t, [top[0] + dx, 0, top[2] + dz], top, 0.05, 'tan');
    for (let i = 0; i < 6; i++) ball(t, 0.13 - i * 0.008, i % 2 ? 'green' : 'lime', top[0] + Math.sin(i * 2.1) * (0.24 - i * 0.03), 0.4 + i * 0.27, top[2] + Math.cos(i * 2.1) * (0.2 - i * 0.025), 0);
    for (let i = 0; i < 3; i++) box(t, 0.05, 0.16, 0.05, 'crimson', top[0] - 0.12 + i * 0.12, 0.9 + i * 0.3, top[2] + 0.2 - i * 0.05, 0);
    for (let i = 0; i < 3; i++) {
      const x = 0.4 + i * 0.3;
      box(t, 0.02, 0.3, 0.02, 'tan', x, AWNING_FRONT - 0.62, AWNING_EDGE, 0);
      for (let k = 0; k < 2; k++) ball(t, 0.07, i % 2 ? 'cream' : 'orchid', x, AWNING_FRONT - 0.6 - k * 0.12, AWNING_EDGE, 0);
    }
    // Sprouting trays on the counter's right end.
    for (let k = 0; k < 2; k++) {
      box(t, 0.5, 0.07, 0.24, 'walnut', 2.5, COUNTER_H + k * 0.0, COUNTER_BACK + 0.14 + k * 0.3, 0);
      for (let i = 0; i < 4; i++) box(t, 0.05, 0.12, 0.05, k ? 'lime' : 'green', 2.32 + i * 0.12, COUNTER_H + 0.07, COUNTER_BACK + 0.14 + k * 0.3, 0);
    }
  },
  /** The carpenter: long planks leaning against the roof, a ladder, a sawhorse with a board half sawn. */
  planks(t) {
    for (let i = 0; i < 4; i++) pole(t, [2.74 + i * 0.07, 0, 0.5 + i * 0.13], [2.92, 2.75 + i * 0.12, 0.12 + i * 0.05], 0.05, i % 2 ? 'sand' : 'tan').scale.set(3.2, 1, 1);
    for (const dx of [0, 0.3]) pole(t, [0.06 + dx, 0, 0.62], [0.06 + dx, 2.85, 0.1], 0.05, 'oak');
    for (let k = 0; k < 6; k++) box(t, 0.3, 0.04, 0.04, 'oak', 0.21, 0.35 + k * 0.42, 0.62 - ((0.35 + k * 0.42) / 2.85) * 0.52, 0);
  },
  /** The cooper: a tall pole with a crossbar and iron hoops hanging from it, a barrel on end with a hoop half on. */
  hoops(t) {
    box(t, 0.1, 3.15, 0.1, 'walnut', 0.14, 0, 0.5, 0);
    box(t, 0.07, 0.07, 1.0, 'walnut', 0.14, 3.0, 0.62, 0);
    for (let i = 0; i < 3; i++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.24 - i * 0.03, 0.025, 4, 10), mat(i === 1 ? 'slate' : 'steel'));
      hoop.position.set(0.14, 2.7 - i * 0.06, 0.3 + i * 0.34);
      hoop.rotation.y = Math.PI / 2;
      t.add(hoop);
    }
    cyl(t, 0.3, 0.26, 0.7, 'oak', 2.66, 0, 0.72, 8);
    cyl(t, 0.31, 0.31, 0.06, 'steel', 2.66, 0.5, 0.72, 8);
    cyl(t, 0.27, 0.27, 0.03, 'tan', 2.66, 0.7, 0.72, 8);
  },
  /** The mason: a three-legged hoist with a pulley and a dressed stone hanging on its rope, chips at its foot. */
  hoist(t) {
    const top: [number, number, number] = [2.58, 3.1, 0.7];
    for (const [dx, dz] of [[-0.42, -0.34], [0.36, -0.34], [0, 0.42]] as const) pole(t, [top[0] + dx, 0, top[2] + dz], top, 0.08, 'walnut');
    box(t, 0.16, 0.16, 0.1, 'slate', top[0], top[1] - 0.22, top[2], 0);
    box(t, 0.03, 1.2, 0.03, 'tan', top[0], top[1] - 1.42, top[2], 0);
    box(t, 0.46, 0.36, 0.4, 'silver', top[0], top[1] - 1.78, top[2], 0.02);
    box(t, 0.5, 0.05, 0.05, 'tan', top[0], top[1] - 1.6, top[2], 0);
    for (let i = 0; i < 4; i++) box(t, 0.1, 0.06, 0.08, i % 2 ? 'steel' : 'silver', 2.3 + i * 0.16, 0, 0.5 + (i % 2) * 0.3, 0);
  },
  /** The hatter: a hat tree (a post with pegs, a hat on each) and one on top. */
  hattree(t) {
    const x = 2.72;
    const z = 0.66;
    box(t, 0.08, 2.9, 0.08, 'walnut', x, 0, z, 0);
    box(t, 0.5, 0.06, 0.5, 'walnut', x, 0, z, 0);
    const hats: [PaletteName, PaletteName][] = [['tan', 'crimson'], ['plum', 'gold'], ['forest', 'butter'], ['navy', 'white']];
    hats.forEach(([felt, band], i) => {
      const a = i * 1.7;
      const hx = i === 3 ? x : x + Math.sin(a) * 0.3;
      const hz = i === 3 ? z : z + Math.cos(a) * 0.3;
      const y = i === 3 ? 2.9 : 1.5 + i * 0.44;
      if (i < 3) pole(t, [x, y - 0.04, z], [hx, y, hz], 0.04, 'walnut');
      cyl(t, 0.25, 0.25, 0.03, felt, hx, y, hz, 8);
      cyl(t, i % 2 ? 0.05 : 0.13, 0.15, i % 2 ? 0.26 : 0.16, felt, hx, y + 0.03, hz, 6);
      cyl(t, 0.155, 0.155, 0.04, band, hx, y + 0.03, hz, 6);
    });
  },
  /** The smith: a brick forge with a glowing hearth and a tall chimney at the back, the anvil on its stump, a quench tub. */
  forge(t) {
    box(t, 0.8, 0.8, 0.5, 'rust', 0.52, 0, 0.3, 0);
    box(t, 0.5, 0.2, 0.06, mat('orange', 1.8), 0.52, 0.42, 0.56, 0);
    box(t, 0.3, 0.08, 0.06, mat('butter', 2), 0.52, 0.44, 0.565, 0);
    box(t, 0.88, 0.08, 0.58, 'clay', 0.52, 0.8, 0.3, 0);
    box(t, 0.44, 3.0, 0.4, 'rust', 0.52, 0.88, 0.22, 0);
    for (const y of [1.5, 2.3, 3.1]) box(t, 0.48, 0.07, 0.44, 'clay', 0.52, y, 0.22, 0);
    box(t, 0.56, 0.12, 0.52, 'slate', 0.52, 3.88, 0.22, 0);
    cyl(t, 0.2, 0.24, 0.42, 'walnut', 2.5, 0, 0.78, 6);
    box(t, 0.5, 0.12, 0.2, 'slate', 2.5, 0.42, 0.78, 0);
    box(t, 0.3, 0.14, 0.16, 'night', 2.5, 0.54, 0.78, 0);
    box(t, 0.62, 0.07, 0.2, 'slate', 2.56, 0.66, 0.78, 0);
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
  /** The parcel keeper: bunting between two poles, a tower of wrapped parcels, a hanging hand scale. */
  bunting(t) {
    for (const x of [0.06, W - 0.06]) box(t, 0.06, 3.05, 0.06, 'oak', x, 0, COUNTER_FRONT - 0.1, 0);
    const flags: PaletteName[] = ['crimson', 'gold', 'sky', 'lime', 'orchid', 'orange', 'white'];
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7;
      const y = 3.0 - Math.sin(u * Math.PI) * 0.26;
      for (const s of [1, -1]) {
        const f = plate(t, 0.2, 0.2, flags[i]!, 0.06 + u * (W - 0.12), y - 0.24, COUNTER_FRONT - 0.1 + s * 0.004);
        f.rotation.z = Math.PI / 4;
        if (s < 0) f.rotation.y = Math.PI;
      }
    }
    box(t, W - 0.12, 0.025, 0.025, 'outline', W / 2, 2.86, COUNTER_FRONT - 0.1, 0);
    const papers: PaletteName[] = ['tan', 'sand', 'cream'];
    for (let k = 0; k < 3; k++) {
      const s = 0.5 - k * 0.11;
      box(t, s, s * 0.8, s, papers[k]!, 2.66, k === 0 ? 0 : k === 1 ? 0.4 : 0.71, 0.74, 0.02);
      box(t, s + 0.01, s * 0.8 + 0.01, 0.05, 'crimson', 2.66, k === 0 ? 0 : k === 1 ? 0.4 : 0.71, 0.74, 0);
    }
  },
  /** The fisher: a rail of fish hung by the tail, an oar and a boat hook standing crossed, a float. */
  fishrail(t) {
    box(t, 0.06, 2.1, 0.06, 'walnut', W - 0.06, 0, COUNTER_FRONT - 0.08, 0);
    box(t, 0.06, 1.26, 0.06, 'walnut', W - 1.1, COUNTER_H, COUNTER_FRONT - 0.08, 0);
    box(t, 1.12, 0.05, 0.05, 'walnut', W - 0.58, 2.06, COUNTER_FRONT - 0.08, 0);
    for (let i = 0; i < 4; i++) {
      const x = W - 1.0 + i * 0.28;
      hang(t, 0.14, 0.42 - (i % 2) * 0.08, i % 2 ? 'steel' : 'silver', x, 1.56 + (i % 2) * 0.08, COUNTER_FRONT - 0.08);
      hang(t, 0.2, 0.08, i % 2 ? 'slate' : 'sky', x, 1.96, COUNTER_FRONT - 0.08);
    }
    pole(t, [0.1, 0, 0.7], [0.42, 3.0, 0.3], 0.06, 'tan');
    box(t, 0.2, 0.6, 0.05, 'tan', 0.39, 2.7, 0.33, 0).rotation.z = -0.1;
    pole(t, [0.5, 0, 0.66], [0.08, 2.8, 0.3], 0.05, 'walnut');
    ball(t, 0.12, 'crimson', 0.1, 2.9, 0.3, 0);
  },
  /** The tinker: a tall rack with arms, lanterns and pots hanging from it. */
  lamprack(t) {
    const x = W - 0.14;
    box(t, 0.09, 3.2, 0.09, 'outline', x, 0, 0.6, 0);
    for (const [y, len] of [[3.05, 1.1], [2.5, 0.8]] as const) box(t, len, 0.06, 0.06, 'outline', x - len / 2 + 0.1, y, 0.6, 0);
    const hung: [number, number, PaletteName | null][] = [[x - 0.9, 3.05, 'gold'], [x - 0.5, 3.05, null], [x - 0.15, 3.05, 'orange'], [x - 0.6, 2.5, 'butter'], [x - 0.25, 2.5, null]];
    for (const [hx, y, glow] of hung) {
      box(t, 0.02, 0.16, 0.02, 'outline', hx, y - 0.16, 0.6, 0);
      if (glow) {
        box(t, 0.16, 0.22, 0.16, mat(glow, 1.6), hx, y - 0.38, 0.6, 0);
        box(t, 0.2, 0.04, 0.2, 'outline', hx, y - 0.16, 0.6, 0);
      } else cyl(t, 0.13, 0.09, 0.2, 'rust', hx, y - 0.36, 0.6, 6);
    }
  },
  /** The cloth seller: long lengths of cloth hanging from high rails at both ends, bolts standing in a tub. */
  drapes(t) {
    const cloths: PaletteName[] = ['rose', 'sky', 'butter', 'orchid', 'lime', 'cream'];
    for (const [x, k0] of [[-0.04, 0], [W + 0.04, 3]] as const) {
      box(t, 0.07, 3.0, 0.07, 'oak', x, 0, 0.1, 0);
      box(t, 0.07, 3.0, 0.07, 'oak', x, 0, COUNTER_FRONT, 0);
      box(t, 0.06, 0.06, COUNTER_FRONT - 0.1, 'oak', x, 2.94, (COUNTER_FRONT + 0.1) / 2, 0);
      for (let k = 0; k < 3; k++) hangSide(t, 0.5, 1.5 + ((k + k0) % 3) * 0.28, cloths[k + k0]!, x, 2.94 - (1.5 + ((k + k0) % 3) * 0.28), 0.42 + k * 0.56);
    }
  },
};
export const MARK_KINDS: readonly string[] = Object.keys(MARKS);

/** The whole booth of a stall: posts, back shelf, its counter, lantern posts, its roof and its signature piece. */
export function booth(t: T, b: Booth, awningColor: PaletteName, covered: boolean, shape: AwningShape = 'lean', cloth: AwningCloth = 'stripe'): void {
  for (const x of [0.14, W - 0.14]) {
    box(t, 0.16, AWNING_BACK, 0.16, b.wood, x, 0, 0.14, 0);
    // A brace from the post to the roof's front edge.
    const brace = box(t, 0.08, 0.08, AWNING_EDGE, b.wood, 0, 0, 0, 0);
    brace.position.set(x, AWNING_FRONT - 0.18, AWNING_EDGE / 2 + 0.1);
  }
  counter(t, b.counter, awningColor);
  // Short posts with lanterns at the counter's ends.
  for (const x of [0.12, W - 0.12]) {
    box(t, 0.12, 1.5, 0.12, b.wood, x, 0, STALL_D - 0.18, 0);
    box(t, 0.2, 0.05, 0.2, 'outline', x, 1.5, STALL_D - 0.18, 0);
    box(t, 0.15, 0.2, 0.15, covered ? 'gold' : mat('gold', 1.6), x, 1.55, STALL_D - 0.18, 0);
    box(t, 0.21, 0.05, 0.21, 'outline', x, 1.75, STALL_D - 0.18, 0);
  }
  // Back shelf (the seller stands between it and the counter).
  box(t, W - 0.3, 1.5, 0.2, b.wood === 'outline' ? 'walnut' : b.wood, W / 2, 0, 0.12, 0);
  for (const y of [0.55, 1.05]) box(t, W - 0.3, 0.06, 0.34, 'oak', W / 2, y, 0.24, 0);
  roof(t, b.roof, shape, cloth, awningColor);
  MARKS[b.mark]?.(t, awningColor);
}
