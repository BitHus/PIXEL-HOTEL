// THE STALLS' STOCK SIDE in 3D. MARKET M2 (22 Dec, vault 'Markt opnieuw' 3, column "achterkant"): after half a turn of the camera you stand
// BEHIND the market, so every stall's back is a second shop window of its own trade: seed sacks with a ribbon per kind, planks on sawhorses,
// casks beside the vat, rough blocks as a stair, a clothes rail, a woodpile and a shield, the curio wagon's ledge of oddments, a heap of
// parcels, a net with floats over kegs, copper pots on a rail, a row of cloth bolts. It took the place of the one shared stock rack (that
// stays for a stall that is setting up: stallBooths3d.ts). LOW on purpose: at most about 1.2 high, so you look over it at the seller's back,
// the counter and the pale roof lining. Local stall space: x 0..STALL_W, z about -0.2 .. SHELF_FRONT, y up; it never reaches into the
// seller's gap. Few triangles (plain boxes, 6-sided cylinders); baked into the stall's ONE mesh: no draw call. Original shapes, Endesga 32
// names only. No rules here.
import * as THREE from 'three';
import type { PaletteName, StallId } from '@pixel-hotel/shared';
import { ball, box as roundBox, cyl, mat } from '../kit.ts';
import { rock } from './stallRoofs3d.ts';
import { parcel } from './stallWares3d.ts';
import { disc, plate, poly, tint, tube, type Tone } from './townPieces3d.ts';

type T = THREE.Object3D;
const box = (p: T, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number): THREE.Mesh => roundBox(p, w, h, d, c, x, y, z, 0);
/** The stock side's middle, front to back. */
const SZ = 0.12;

/** A cylinder lying along x or z (its middle at x, y, z). */
function lying(t: T, r: number, len: number, c: Tone, x: number, y: number, z: number, along: 'x' | 'z', sides = 6): THREE.Mesh {
  const m = cyl(t, r, r, len, c, 0, 0, 0, sides);
  if (along === 'x') m.rotation.z = Math.PI / 2;
  else m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}
/** A cask standing up: an oak body, two iron hoops. */
function cask(t: T, x: number, y: number, z: number, r: number, h: number, wood: PaletteName = 'oak'): void {
  cyl(t, r, r * 0.92, h, wood, x, y, z, 8);
  for (const k of [0.16, 0.74]) tube(t, r * 1.03, r * 1.03, h * 0.11, 'dusk', x, y + h * k, z, 8);
}

const STOCK: Record<StallId, (t: T) => void> = {
  /** The Seed Barrow: two rows of fat seed sacks, each kind with its own ribbon. */
  seed_barrow(t) {
    const ribbons: PaletteName[] = ['orchid', 'orange', 'lime', 'red', 'butter', 'sky', 'rose'];
    const sack = (x: number, y: number, k: number, s: number): void => {
      cyl(t, 0.2 * s, 0.27 * s, 0.42 * s, k % 2 ? 'sand' : 'tan', x, y, SZ + (k % 2) * 0.05, 7);
      tube(t, 0.17 * s, 0.215 * s, 0.09 * s, ribbons[k]!, x, y + 0.4 * s, SZ + (k % 2) * 0.05, 7);
      cyl(t, 0.2 * s, 0.1 * s, 0.12 * s, k % 2 ? 'sand' : 'tan', x, y + 0.48 * s, SZ + (k % 2) * 0.05, 7);
    };
    for (let i = 0; i < 4; i++) sack(0.52 + i * 0.6, 0, i, 1.05);
    for (let i = 0; i < 3; i++) sack(0.82 + i * 0.6, 0.52, i + 4, 0.9);
  },
  /** Plank & Peg: a stack of planks on two sawhorses, a saw stuck in the top one, a coil of pegs. */
  plank_peg(t) {
    for (const x of [0.62, 1.72]) {
      box(t, 0.1, 0.1, 0.5, 'walnut', x, 0.46, SZ);
      for (const s of [-1, 1]) box(t, 0.08, 0.5, 0.07, 'walnut', x, 0, SZ + s * 0.2).rotation.x = s * -0.22;
    }
    const tones: Tone[] = ['tan', 'sand', 'oak', 'tan', 'sand'];
    tones.forEach((c, i) => box(t, 1.76 - (i % 3) * 0.16, 0.075, 0.44 - (i % 2) * 0.06, c, 1.16 + ((i % 3) - 1) * 0.07, 0.56 + i * 0.08, SZ));
    const saw = box(t, 0.62, 0.17, 0.02, 'silver', 1.0, 0.98, SZ);
    saw.rotation.z = 0.22;
    box(t, 0.14, 0.2, 0.05, 'crimson', 1.36, 1.05, SZ).rotation.z = 0.22;
    cyl(t, 0.18, 0.14, 0.3, 'tan', 2.62, 0, SZ + 0.05, 7);
    for (let i = 0; i < 4; i++) box(t, 0.05, 0.26, 0.05, i % 2 ? 'sand' : 'crimson', 2.54 + (i % 2) * 0.13, 0.22, SZ + Math.floor(i / 2) * 0.12, );
  },
  /** Hoop & Stave: casks on both sides of the vat, a bundle of new staves. */
  hoop_stave(t) {
    cask(t, 0.38, 0, 0.2, 0.27, 0.62);
    cask(t, 0.36, 0.62, 0.2, 0.2, 0.44, 'tan');
    cask(t, 2.62, 0, 0.2, 0.29, 0.7, 'tan');
    for (let i = 0; i < 4; i++) box(t, 0.1, 1.1 - (i % 2) * 0.12, 0.04, i % 2 ? 'sand' : 'oak', 2.42 + i * 0.12, 0, 0.62 + (i % 2) * 0.05);
    tube(t, 0.3, 0.3, 0.06, 'orange', 2.62, 0.72, 0.2, 8);
  },
  /** Chip & Chisel: rough blocks in three sizes as a stair, a mallet and a chisel on the top one. */
  chip_chisel(t) {
    const r = (x: number, w: number, h: number, side: Tone, top: Tone): void => rock(t, [[x - w / 2, SZ - 0.24], [x + w / 2 - 0.03, SZ - 0.2], [x + w / 2, SZ + 0.25], [x - w / 2 + 0.04, SZ + 0.22]], 0, h, 0.07, side, top);
    r(0.86, 0.52, 0.36, 'rust', 'clay');
    r(1.4, 0.54, 0.62, 'steel', 'silver');
    r(1.95, 0.54, 0.92, 'silver', 'white');
    r(2.38, 0.3, 0.26, 'tan', 'sand');
    box(t, 0.32, 0.17, 0.17, 'oak', 1.9, 0.92, SZ + 0.02);
    box(t, 0.05, 0.05, 0.34, 'tan', 1.9, 0.98, SZ - 0.18);
    lying(t, 0.03, 0.34, 'dusk', 1.4, 0.66, SZ, 'x', 5);
    lying(t, 0.045, 0.14, 'crimson', 1.18, 0.66, SZ, 'x', 5);
  },
  /** The Loose Thread: four tunics on a clothes rail, round hat boxes under it. */
  loose_thread(t) {
    for (const x of [0.62, 2.38]) {
      box(t, 0.07, 1.26, 0.07, 'walnut', x, 0, SZ);
      box(t, 0.09, 0.06, 0.46, 'walnut', x, 0, SZ);
    }
    box(t, 1.9, 0.06, 0.06, 'walnut', 1.5, 1.22, SZ);
    (['crimson', 'sky', 'butter', 'forest'] as const).forEach((c, i) => {
      const x = 0.88 + i * 0.41;
      box(t, 0.04, 0.09, 0.03, 'dusk', x, 1.13, SZ);
      box(t, 0.27, 0.52, 0.1, c, x, 0.62, SZ);
      box(t, 0.4, 0.15, 0.09, c, x, 0.98, SZ);
      box(t, 0.285, 0.06, 0.11, 'cream', x, 0.74, SZ);
    });
    (['orchid', 'cream', 'gold'] as const).forEach((c, i) => {
      cyl(t, 0.21, 0.21, 0.2, c, 0.95 + i * 0.52, 0, SZ, 8);
      cyl(t, 0.225, 0.225, 0.06, 'plum', 0.95 + i * 0.52, 0.2, SZ, 8);
    });
  },
  /** The Square Anvil: a woodpile against the brick, a round shield, tongs. */
  square_anvil(t) {
    const r = 0.13;
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 5 - row; i++) {
        const x = 1.12 + i * 0.265 + row * 0.13;
        const y = r + row * 0.225;
        lying(t, r, 0.5, 'walnut', x, y, SZ, 'z');
        disc(t, r * 0.8, (i + row) % 2 ? 'tan' : 'sand', x, y, SZ - 0.256, 6).rotation.y = Math.PI;
      }
    const shield = cyl(t, 0.3, 0.3, 0.06, 'navy', 0, 0, 0, 8);
    shield.rotation.x = Math.PI / 2 - 0.2;
    shield.position.set(2.66, 0.32, -0.06);
    const rim = cyl(t, 0.35, 0.35, 0.04, 'steel', 0, 0, 0, 8);
    rim.rotation.x = Math.PI / 2 - 0.2;
    rim.position.set(2.66, 0.32, -0.03);
    ball(t, 0.09, 'gold', 2.66, 0.33, -0.1, 0);
  },
  /** The Odd Shelf: the ledge under the wagon's open flap: jars, a stuffed owl, a skull of a lizard, books and a candle, a globe. */
  odd_shelf(t) {
    box(t, 2.9, 0.06, 0.36, 'oak', 1.5, 0.92, 0.04);
    const y = 0.98;
    (['lime', 'orchid', 'orange'] as const).forEach((c, i) => {
      cyl(t, 0.09, 0.1, 0.2 + (i % 2) * 0.08, c, 0.32 + i * 0.25, y, 0.03, 6);
      cyl(t, 0.07, 0.07, 0.04, 'walnut', 0.32 + i * 0.25, y + 0.2 + (i % 2) * 0.08, 0.03, 6);
    });
    // The owl looks out at the back.
    cyl(t, 0.1, 0.14, 0.28, 'tan', 1.2, y, 0.03, 6);
    box(t, 0.22, 0.17, 0.18, 'sand', 1.2, y + 0.26, 0.03);
    for (const s of [-1, 1]) {
      plate(t, 0.075, 0.075, 'gold', 1.2 + s * 0.055, y + 0.31, -0.063).rotation.y = Math.PI;
      box(t, 0.05, 0.07, 0.05, 'tan', 1.2 + s * 0.08, y + 0.42, 0.03);
    }
    (['crimson', 'navy', 'green'] as const).forEach((c, i) => box(t, 0.36 - i * 0.04, 0.07, 0.24, c, 1.78, y + i * 0.07, 0.03));
    cyl(t, 0.04, 0.05, 0.14, 'cream', 1.78, y + 0.21, 0.03, 5);
    ball(t, 0.04, mat('gold', 1.6), 1.78, y + 0.4, 0.03, 0);
    cyl(t, 0.05, 0.12, 0.1, 'walnut', 2.45, y, 0.03, 6);
    ball(t, 0.16, 'sky', 2.45, y + 0.25, 0.03, 0);
    tube(t, 0.185, 0.185, 0.03, 'gold', 2.45, y + 0.235, 0.03, 8);
  },
  /** The Parcel Counter: a heap of parcels in three sizes. */
  parcel_counter(t) {
    parcel(t, 0.62, 0.44, 0.44, 'tan', 'crimson', 0.56, 0, SZ);
    parcel(t, 0.5, 0.36, 0.44, 'sand', 'navy', 1.18, 0, SZ);
    parcel(t, 0.66, 0.4, 0.46, 'clay', 'cream', 1.84, 0, SZ);
    parcel(t, 0.42, 0.32, 0.4, 'tan', 'green', 2.46, 0, SZ);
    parcel(t, 0.44, 0.32, 0.38, 'cream', 'crimson', 0.72, 0.44, SZ);
    parcel(t, 0.54, 0.3, 0.38, 'gold', 'crimson', 1.62, 0.4, SZ);
    parcel(t, 0.28, 0.24, 0.28, 'sky', 'cream', 1.56, 0.7, SZ);
  },
  /** The Hook & Kettle: kegs and stools of the bar trade, and a net with floats drying from the boat's rail. */
  hook_kettle(t) {
    for (const x of [1.62, 2.28]) {
      lying(t, 0.27, 0.56, 'oak', x, 0.34, SZ, 'z', 8);
      for (const z of [-0.06, 0.28]) lying(t, 0.285, 0.05, 'dusk', x, 0.34, z, 'z', 8);
      disc(t, 0.2, 'tan', x, 0.34, SZ - 0.286, 8).rotation.y = Math.PI;
      box(t, 0.07, 0.07, 0.12, 'gold', x, 0.22, SZ - 0.34);
    }
    box(t, 1.4, 0.08, 0.1, 'walnut', 1.95, 0, SZ - 0.18);
    box(t, 1.4, 0.08, 0.1, 'walnut', 1.95, 0, SZ + 0.18);
    // Three tankards on the kegs.
    for (let i = 0; i < 3; i++) {
      tube(t, 0.085, 0.075, 0.18, i % 2 ? 'silver' : 'tan', 1.6 + i * 0.34, 0.6 - (i === 1 ? 0.13 : 0), SZ, 6);
      cyl(t, 0.095, 0.09, 0.06, 'white', 1.6 + i * 0.34, 0.77 - (i === 1 ? 0.13 : 0), SZ, 6);
    }
    // The net: a sagging sheet of thin ropes from the rail to the ground, a row of floats along its foot.
    const at = (u: number, v: number): [number, number, number] => [0.24 + u * 0.96, 2.2 - v * 1.75 - Math.sin(u * Math.PI) * (1 - v) * 0.16, -0.15 - Math.sin(v * Math.PI) * 0.09];
    const rope = (a: [number, number, number], b: [number, number, number], flat: boolean): void => {
      const d = 0.018;
      const pts: [number, number, number][] = flat ? [[a[0], a[1] - d, a[2]], [b[0], b[1] - d, b[2]], [b[0], b[1] + d, b[2]], [a[0], a[1] + d, a[2]]] : [[a[0] - d, a[1], a[2]], [a[0] + d, a[1], a[2]], [b[0] + d, b[1], b[2]], [b[0] - d, b[1], b[2]]];
      poly(t, 'cream', pts, [0, 0, -1]);
      poly(t, 'sand', pts, [0, 0, 1]);
    };
    for (let i = 0; i <= 4; i++) for (let k = 0; k < 2; k++) rope(at(i / 4, k / 2), at(i / 4, (k + 1) / 2), false);
    for (let k = 1; k <= 5; k++) rope(at(0, k / 5), at(1, k / 5), true);
    for (let i = 0; i < 4; i++) {
      const p = at((i + 0.5) / 4, 1);
      ball(t, 0.1, i % 2 ? 'white' : 'red', p[0], p[1] - 0.03, p[2], 0);
    }
  },
  /** The Tinker's Rack: copper pots and a pan on a rail between the rack's back posts, an open tool chest. */
  tinker_rack(t) {
    box(t, 1.5, 0.06, 0.06, 'dusk', 1.5, 1.14, 0.06);
    ([[0.98, 0.14, 'rust'], [1.32, 0.11, 'clay'], [2.02, 0.15, 'rust']] as const).forEach(([x, r, c]) => {
      box(t, 0.03, 0.12, 0.03, 'dusk', x, 1.03, 0.06);
      cyl(t, r, r * 0.8, r * 1.7, c, x, 1.04 - r * 1.7, 0.06, 7);
      tube(t, r * 1.08, r * 1.08, 0.04, 'gold', x, 1.0, 0.06, 7);
    });
    lying(t, 0.15, 0.05, 'dusk', 1.68, 0.76, 0.06, 'z', 8);
    box(t, 0.05, 0.26, 0.04, 'walnut', 1.68, 0.9, 0.06);
    box(t, 1.1, 0.34, 0.4, tint('rust', 'walnut', 0.45), 1.5, 0, 0.14);
    box(t, 1.0, 0.03, 0.3, 'night', 1.5, 0.33, 0.14);
    for (const x of [1.05, 1.95]) box(t, 0.07, 0.36, 0.42, 'gold', x, 0, 0.14);
    for (let i = 0; i < 3; i++) box(t, 0.06, 0.24, 0.06, (['crimson', 'silver', 'butter'] as const)[i]!, 1.28 + i * 0.22, 0.3, 0.14).rotation.z = (i - 1) * 0.3;
    cask(t, 0.4, 0, 0.16, 0.2, 0.46, 'tan');
  },
  /** Bolt & Bobbin: bolts of cloth standing in a trough under the rolled-up rug. */
  bolt_bobbin(t) {
    box(t, 2.4, 0.2, 0.42, 'oak', 1.5, 0, SZ + 0.04);
    (['sky', 'butter', 'crimson', 'cream', 'orchid', 'lime', 'orange'] as const).forEach((c, i) => {
      const h = 0.72 + ((i * 3) % 4) * 0.07;
      cyl(t, 0.13, 0.13, h, c, 0.5 + i * 0.335, 0.08, SZ + 0.04 + (i % 2) * 0.08, 7);
      cyl(t, 0.05, 0.05, 0.06, 'tan', 0.5 + i * 0.335, 0.08 + h, SZ + 0.04 + (i % 2) * 0.08, 5);
    });
  },
};

/** The stock side of a stall (nothing for a stall the table does not know). */
export function stallShelf(t: T, id: StallId): void {
  STOCK[id]?.(t);
}
