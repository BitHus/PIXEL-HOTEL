// THE STALLS' BACK SHELF GOODS in 3D (docs/PLAN-CASTLE-SQUARE.md 1.2: "the prop says what it sells"): kit-built props that the stall bake
// merges into the stall's ONE mesh (stalls3d.ts). 22 Dec: the COUNTER is laid out by stallWares3d.ts (the range left, the hero right); here
// only what stands on the two shelf boards behind the seller and at the stall's foot, FEW and plain (the shelf is under the roof from the
// first view; it shows when the camera turns). Local stall space: x 0..STALL_W across, z 0 (back shelf) .. STALL_D (counter front), y up.
// Low poly on purpose (plain boxes, 6 to 8 sided cylinders, detail-0 balls): the whole square stays under its triangle budget. Original
// shapes and Endesga 32 names only. No rules here.
import type * as THREE from 'three';
import type { PaletteName, StallId } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';
import { cube, parcel } from './stallWares3d.ts';
import { STOCK_BOARDS } from './stallBooths3d.ts';

type T = THREE.Object3D;
/** The two shelf boards (their top faces) and the shelf's middle (z). */
const SHELF = STOCK_BOARDS;
const SZ = 0.26;

/** A small barrel: an oak body and two iron hoops. */
function barrel(t: T, x: number, y: number, z: number, r: number, h: number, wood: PaletteName = 'oak'): void {
  cyl(t, r, r, h, wood, x, y, z, 8);
  for (const k of [0.2, 0.8]) cyl(t, r * 1.04, r * 1.04, 0.04, 'steel', x, y + h * k - 0.02, z, 8);
}

const SHELVES: Record<StallId, (t: T) => void> = {
  /** The Seed Barrow: turnips and potatoes in a row, a bundle of carrots. */
  seed_barrow(t) {
    for (let i = 0; i < 3; i++) ball(t, 0.11, i % 2 ? 'cream' : 'rose', 0.4 + i * 0.5, SHELF[1] + 0.06, SZ - 0.02, 0);
    for (let i = 0; i < 3; i++) ball(t, 0.1, i % 3 ? 'tan' : 'clay', 1.65 + i * 0.4, SHELF[1] + 0.05, SZ - 0.02, 0);
    for (let i = 0; i < 3; i++) cyl(t, 0.06, 0.01, 0.36, 'orange', 0.5 + i * 0.16, SHELF[0] + 0.01, SZ + 0.02, 5).rotation.z = Math.PI / 2;
  },
  /** Plank & Peg: planks on the shelf, a saw and a mallet. */
  plank_peg(t) {
    for (let i = 0; i < 4; i++) box(t, 1.1, 0.05, 0.16, i % 2 ? 'oak' : 'tan', 0.85, SHELF[1] + 0.01 + i * 0.05, SZ, 0);
    box(t, 0.6, 0.16, 0.02, 'silver', 2.05, SHELF[1] + 0.14, SZ - 0.02, 0);
    box(t, 0.18, 0.12, 0.04, 'walnut', 2.4, SHELF[1] + 0.16, SZ - 0.02, 0);
    box(t, 0.05, 0.36, 0.04, 'walnut', 1.7, SHELF[0] - 0.01, SZ - 0.02, 0);
    box(t, 0.18, 0.12, 0.1, 'oak', 1.7, SHELF[0] + 0.29, SZ - 0.02, 0);
  },
  /** Hoop & Stave: staves and hoops on the lower board, two little casks above. */
  hoop_stave(t) {
    for (let i = 0; i < 5; i++) box(t, 0.09, 0.42, 0.05, i % 2 ? 'oak' : 'tan', 0.32 + i * 0.12, SHELF[0], SZ, 0);
    for (let i = 0; i < 3; i++) cyl(t, 0.17 - i * 0.02, 0.17 - i * 0.02, 0.03, 'steel', 1.55 + i * 0.36, SHELF[0], SZ, 8);
    for (let i = 0; i < 2; i++) barrel(t, 0.55 + i * 0.8, SHELF[1], SZ, 0.13, 0.26, i === 1 ? 'tan' : 'oak');
    box(t, 0.5, 0.12, 0.1, 'oak', 2.3, SHELF[1], SZ, 0);
  },
  /** Chip & Chisel: little stacks of real block cubes, a mallet and a chisel. */
  chip_chisel(t) {
    const stack = (x: number, y: number, tones: readonly (readonly [PaletteName, PaletteName])[]): void => {
      tones.forEach(([side, top], i) => cube(t, 0.17, side, top, x + (i === 1 ? 0.19 : 0), y + (i === 2 ? 0.17 : 0), SZ - 0.02));
    };
    stack(0.36, SHELF[0], [['oak', 'tan'], ['walnut', 'oak'], ['tan', 'sand']]);
    stack(1.12, SHELF[0], [['slate', 'steel'], ['steel', 'silver']]);
    stack(0.36, SHELF[1], [['rust', 'clay'], ['clay', 'sand'], ['crimson', 'red']]);
    stack(1.12, SHELF[1], [['cream', 'white'], ['silver', 'white']]);
    box(t, 0.22, 0.12, 0.12, 'oak', 2.25, SHELF[0], SZ, 0);
    box(t, 0.04, 0.04, 0.3, 'walnut', 2.25, SHELF[0] + 0.04, SZ + 0.16, 0);
    box(t, 0.24, 0.03, 0.04, 'silver', 2.55, SHELF[0], SZ, 0);
  },
  /** The Loose Thread: cloth bolts lying down, balls of wool, a hood on a peg. */
  loose_thread(t) {
    (['plum', 'sky', 'butter'] as const).forEach((c, i) => {
      const b = cyl(t, 0.09, 0.09, 0.5, c, 0, 0, 0, 6);
      b.rotation.z = Math.PI / 2;
      b.position.set(0.55 + i * 0.72, SHELF[0] + 0.09, SZ);
    });
    (['rose', 'lime', 'gold', 'cream'] as const).forEach((c, i) => ball(t, 0.09, c, 0.45 + i * 0.6, SHELF[1] + 0.09, SZ, 0));
    ball(t, 0.13, 'forest', 2.45, SHELF[1] + 0.13, 0.24, 0);
  },
  /** The Square Anvil: a pickaxe head, tongs, a shield on the back. */
  square_anvil(t) {
    box(t, 0.5, 0.07, 0.07, 'steel', 1.5, SHELF[0] + 0.02, SZ, 0);
    box(t, 0.05, 0.05, 0.3, 'walnut', 1.5, SHELF[0] + 0.02, SZ + 0.14, 0);
    for (const dx of [0, 0.08]) box(t, 0.04, 0.34, 0.04, 'outline', 2.2 + dx, SHELF[1], SZ - 0.02, 0);
    const shield = cyl(t, 0.2, 0.2, 0.05, 'navy', 0, 0, 0, 7);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(1.5, SHELF[1] + 0.22, SZ - 0.04);
    ball(t, 0.06, 'gold', 1.5, SHELF[1] + 0.22, SZ, 0);
  },
  /** The Odd Shelf: jars of oddments, a stuffed owl, old books and a candle, a small chest at the foot. */
  odd_shelf(t) {
    (['green', 'orchid', 'orange'] as const).forEach((c, i) => {
      cyl(t, 0.09, 0.09, 0.18, c, 0.42 + i * 0.36, SHELF[0], SZ, 6);
      cyl(t, 0.065, 0.065, 0.03, 'walnut', 0.42 + i * 0.36, SHELF[0] + 0.18, SZ, 6);
    });
    ball(t, 0.12, 'tan', 2.3, SHELF[0] + 0.12, SZ, 0);
    ball(t, 0.08, 'sand', 2.3, SHELF[0] + 0.28, SZ, 0);
    for (const x of [2.26, 2.34]) box(t, 0.035, 0.035, 0.02, 'gold', x, SHELF[0] + 0.28, SZ + 0.075, 0);
    for (let i = 0; i < 3; i++) box(t, 0.3, 0.06, 0.2, (['crimson', 'navy', 'green'] as const)[i]!, 0.7, SHELF[1] + i * 0.06, SZ, 0);
    cyl(t, 0.04, 0.04, 0.16, 'cream', 1.6, SHELF[1], SZ, 6);
    ball(t, 0.03, mat('gold', 1.6), 1.6, SHELF[1] + 0.2, SZ, 0);
  },
  /** The Parcel Counter: brown-paper parcels on the shelf, a hanging scale. */
  parcel_counter(t) {
    (['tan', 'sand', 'clay'] as const).forEach((c, i) => parcel(t, 0.36, 0.2, 0.26, c, i === 1 ? 'rust' : 'cream', 0.5 + i * 0.62, SHELF[0], SZ));
    parcel(t, 0.3, 0.16, 0.22, 'sand', 'rust', 0.8, SHELF[1], SZ);
    box(t, 0.04, 0.36, 0.04, 'outline', 2.5, SHELF[1], SZ - 0.04, 0);
    box(t, 0.4, 0.03, 0.03, 'gold', 2.5, SHELF[1] + 0.34, SZ - 0.04, 0);
    for (const x of [2.32, 2.68]) cyl(t, 0.08, 0.06, 0.03, 'gold', x, SHELF[1] + 0.12, SZ - 0.02, 6);
  },
  /** The Hook & Kettle: tankards in a row, a stack of plates, a cheese board. */
  hook_kettle(t) {
    for (let i = 0; i < 3; i++) cyl(t, 0.07, 0.06, 0.15, i % 2 ? 'tan' : 'cream', 0.45 + i * 0.3, SHELF[1], SZ, 6);
    cyl(t, 0.14, 0.11, 0.1, 'cream', 2.2, SHELF[1], SZ, 7);
    box(t, 0.44, 0.04, 0.24, 'sand', 0.7, SHELF[0], SZ, 0);
    cyl(t, 0.11, 0.11, 0.09, 'butter', 0.7, SHELF[0] + 0.04, SZ, 6);
  },
  /** The Tinker's Rack: clay pots and a spice rack. */
  tinker_rack(t) {
    for (let i = 0; i < 3; i++) cyl(t, 0.08, 0.11, 0.2, i % 2 ? 'clay' : 'rust', 0.45 + i * 0.34, SHELF[0], SZ, 6);
    box(t, 0.5, 0.2, 0.08, 'walnut', 2.2, SHELF[1], SZ - 0.04, 0);
    (['red', 'lime', 'butter'] as const).forEach((c, i) => box(t, 0.1, 0.12, 0.08, c, 2.05 + i * 0.15, SHELF[1] + 0.04, SZ + 0.03, 0));
  },
  /** Bolt & Bobbin: bolts of cloth standing on the shelf. */
  bolt_bobbin(t) {
    (['rose', 'cream', 'sky', 'butter'] as const).forEach((c, i) => cyl(t, 0.08, 0.08, 0.4, c, 0.45 + i * 0.6, SHELF[0], SZ, 6));
  },
};

/** The back shelf goods of a stall. */
export function stallShelf(t: T, id: StallId): void {
  SHELVES[id]?.(t);
}
