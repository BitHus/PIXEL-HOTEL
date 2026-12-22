// MARKET M1 (22 Dec, vault 'Markt opnieuw' 4): THE ROOF EMBLEM. Every stall carries ONE big 3D object on its roof (about one cell high),
// the same thing from every side, in the world's flat-coloured block style: a giant turnip, a red chair, a cask with its tap, cut stone
// blocks and a mallet, a pointed hat with a feather, an anvil, a claw holding a prize, a parcel bow, a kettle and a mug, a big lantern,
// a spool of thread. It replaces the giant pixel sign board (one flat plane: gone from behind, a line from the side) and the hero ware
// that stood on the counter. Built in the stall's own frame (x 0..3, z 0 = the back edge) at the roof's own top (FINIAL_AT), baked into
// the stall's mesh: no draw call, at most 150 triangles each (stallTris.test.ts). Original code-built art. Looks only.
import * as THREE from 'three';
import type { PaletteName, StallId } from '@pixel-hotel/shared';
import { ball, box as roundBox, cyl, mat } from '../kit.ts';
import { AWNING_BACK, AWNING_EDGE, AWNING_FRONT } from './stallAwning3d.ts';
import { cone, plate, tube } from './townPieces3d.ts';

type T = THREE.Object3D;
type Tone = PaletteName | THREE.Material;
const box = (p: T, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number): THREE.Mesh => roundBox(p, w, h, d, c, x, y, z, 0);

/** The middle of the roof, front to back (the ridge of a gable, the top of a hooped cover, a hull's keel). */
const RIDGE_Z = (AWNING_EDGE - 0.03) / 2;
/** The sail roofs' mast (stallAwning3d.ts 'sail'): its top. */
const MAST = { x: 0.14, y: AWNING_BACK + 1.0, z: 0.14 } as const;

/** Where a stall's roof emblem stands (its foot, in the stall's frame) and how big it is drawn. */
export const FINIAL_AT: Readonly<Record<StallId, { x: number; y: number; z: number; s: number }>> = {
  seed_barrow: { x: 1.5, y: AWNING_BACK + 0.04, z: 0.02, s: 1 },
  plank_peg: { x: 1.5, y: AWNING_BACK + 0.38, z: RIDGE_Z, s: 1 },
  hoop_stave: { x: 1.5, y: AWNING_FRONT + 0.64, z: RIDGE_Z, s: 1 },
  chip_chisel: { x: 1.3, y: AWNING_BACK + 0.04, z: 0.04, s: 1 },
  loose_thread: { ...MAST, s: 1 },
  square_anvil: { x: 1.95, y: AWNING_BACK + 0.2, z: 0.02, s: 1.3 },
  odd_shelf: { ...MAST, s: 1 },
  parcel_counter: { x: 1.5, y: AWNING_FRONT + 0.6, z: RIDGE_Z, s: 1.2 },
  hook_kettle: { x: 1.62, y: AWNING_FRONT + 0.5, z: RIDGE_Z, s: 1 },
  tinker_rack: { x: 1.2, y: AWNING_BACK + 0.04, z: 0.02, s: 1 },
  bolt_bobbin: { x: 1.5, y: AWNING_BACK + 0.28, z: RIDGE_Z, s: 1 },
};

/** Each emblem in its own frame: its foot at the origin, y up, about 0.9 to 1.2 high. */
const FINIALS: Readonly<Record<StallId, (t: T) => void>> = {
  /** A giant turnip standing on its point, a purple shoulder and three leaves. */
  seed_barrow(t) {
    box(t, 0.08, 0.1, 0.08, 'walnut', 0, 0, 0);
    cyl(t, 0.36, 0.04, 0.44, 'cream', 0, 0.06, 0, 8);
    cyl(t, 0.2, 0.36, 0.2, 'orchid', 0, 0.5, 0, 8);
    box(t, 0.13, 0.44, 0.05, 'green', 0, 0.68, 0);
    box(t, 0.12, 0.4, 0.05, 'lime', -0.14, 0.64, 0).rotation.z = 0.5;
    box(t, 0.12, 0.4, 0.05, 'lime', 0.14, 0.64, 0).rotation.z = -0.5;
  },
  /** A red chair astride the ridge. */
  plank_peg(t) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, 0.08, 0.44, 0.08, 'walnut', sx * 0.22, 0, sz * 0.19);
    box(t, 0.56, 0.08, 0.5, 'crimson', 0, 0.44, 0);
    for (const sx of [-1, 1]) box(t, 0.08, 0.56, 0.08, 'crimson', sx * 0.22, 0.52, -0.21);
    for (const y of [0.74, 0.94]) box(t, 0.44, 0.1, 0.05, 'red', 0, y, -0.21);
  },
  /** A cask lying in its cradle, a brass tap in its head and a falling drop. */
  hoop_stave(t) {
    for (const z of [-0.24, 0.24]) box(t, 0.6, 0.12, 0.08, 'walnut', 0, 0, z);
    const cask = cyl(t, 0.36, 0.36, 0.8, 'oak', 0, 0, 0, 8);
    cask.rotation.x = Math.PI / 2;
    cask.position.set(0, 0.46, 0);
    for (const z of [-0.24, 0.24]) {
      const hoop = tube(t, 0.375, 0.375, 0.08, 'dusk', 0, 0, 0, 8);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(0, 0.46, z);
    }
    box(t, 0.09, 0.09, 0.24, 'gold', 0, 0.26, 0.5);
    box(t, 0.08, 0.14, 0.08, 'gold', 0, 0.16, 0.58);
    box(t, 0.05, 0.16, 0.05, 'crimson', 0, 0.34, 0.52);
    ball(t, 0.1, 'sky', 0, 0.02, 0.58, 0);
  },
  /** Three cut blocks stacked, a mallet on top. */
  chip_chisel(t) {
    const block = (s: number, side: PaletteName, top: PaletteName, x: number, y: number): void => {
      box(t, s, s, s, side, x, y, 0);
      plate(t, s, s, top, x, y + s + 0.004, 0, 'y');
    };
    block(0.42, 'silver', 'white', -0.22, 0);
    block(0.42, 'steel', 'silver', 0.22, 0);
    block(0.4, 'tan', 'cream', 0, 0.42);
    box(t, 0.34, 0.18, 0.18, 'oak', 0, 0.83, 0);
    box(t, 0.05, 0.05, 0.4, 'walnut', 0, 0.9, 0.24);
  },
  /** A pointed hat with a cream band and a feather, on the mast's top. */
  loose_thread(t) {
    cyl(t, 0.5, 0.5, 0.05, 'plum', 0, 0, 0, 10);
    cyl(t, 0.04, 0.3, 0.8, 'plum', 0, 0.05, 0, 8);
    tube(t, 0.275, 0.315, 0.1, 'cream', 0, 0.05, 0, 8);
    box(t, 0.07, 0.56, 0.16, 'butter', 0.26, 0.14, 0).rotation.z = -0.45;
  },
  /** An anvil on an iron stub. */
  square_anvil(t) {
    box(t, 0.1, 0.22, 0.1, 'dusk', 0, 0, 0);
    box(t, 0.46, 0.12, 0.3, 'slate', 0, 0.22, 0);
    box(t, 0.24, 0.16, 0.2, 'slate', 0, 0.34, 0);
    box(t, 0.62, 0.2, 0.32, 'steel', -0.04, 0.5, 0);
    plate(t, 0.6, 0.3, 'silver', -0.04, 0.704, 0, 'y');
    const horn = cyl(t, 0, 0.13, 0.32, 'steel', 0, 0, 0, 6);
    horn.rotation.z = -Math.PI / 2;
    horn.position.set(0.43, 0.6, 0);
  },
  /** The prize claw: a brass arm on the mast's top, the claw hanging from it with a red prize ball, a butter fin as the tail. */
  odd_shelf(t) {
    box(t, 0.06, 0.92, 0.06, 'gold', 0, 0, 0);
    box(t, 0.9, 0.06, 0.06, 'gold', 0.2, 0.9, 0);
    for (const s of [1, -1]) {
      const fin = plate(t, 0.26, 0.3, 'butter', -0.2, 0.62, s * 0.004);
      if (s < 0) fin.rotation.y = Math.PI;
    }
    box(t, 0.03, 0.2, 0.03, 'silver', 0.56, 0.7, 0);
    box(t, 0.22, 0.08, 0.22, 'steel', 0.56, 0.62, 0);
    for (const s of [-1, 1]) box(t, 0.05, 0.26, 0.08, 'silver', 0.56 + s * 0.13, 0.38, 0).rotation.z = s * 0.4;
    box(t, 0.08, 0.26, 0.05, 'silver', 0.56, 0.38, 0.12).rotation.x = -0.4;
    ball(t, 0.14, 'red', 0.56, 0.36, 0, 0);
  },
  /** A wrapped parcel with a big red bow. */
  parcel_counter(t) {
    box(t, 0.66, 0.4, 0.56, 'sand', 0, 0, 0);
    box(t, 0.68, 0.42, 0.12, 'crimson', 0, 0, 0);
    box(t, 0.12, 0.42, 0.58, 'crimson', 0, 0, 0);
    for (const s of [-1, 1]) box(t, 0.34, 0.24, 0.14, 'red', s * 0.2, 0.42, 0).rotation.z = s * 0.5;
    box(t, 0.14, 0.14, 0.16, 'crimson', 0, 0.42, 0);
  },
  /** A kettle with its spout and bail handle, a mug with a head of foam beside it (owner 22 Dec: Hook & Kettle sells tables and bar gear). */
  hook_kettle(t) {
    cyl(t, 0.3, 0.36, 0.36, 'steel', 0, 0, 0, 8);
    cyl(t, 0.15, 0.3, 0.14, 'slate', 0, 0.36, 0, 6);
    box(t, 0.1, 0.08, 0.1, 'gold', 0, 0.5, 0);
    const spout = tube(t, 0.05, 0.08, 0.4, 'steel', 0, 0, 0, 4);
    spout.rotation.z = -0.8;
    spout.position.set(0.42, 0.3, 0);
    for (const s of [-1, 1]) box(t, 0.05, 0.52, 0.05, 'walnut', s * 0.12, 0.36, 0).rotation.z = s * 0.5;
    tube(t, 0.17, 0.15, 0.34, 'tan', -0.62, 0, 0, 6);
    cyl(t, 0.19, 0.17, 0.08, 'white', -0.62, 0.32, 0, 6);
    box(t, 0.06, 0.2, 0.06, 'tan', -0.82, 0.08, 0);
  },
  /** One big lantern: an iron cage, warm glass, a copper hood. */
  tinker_rack(t) {
    box(t, 0.06, 0.14, 0.06, 'dusk', 0, 0, 0);
    cyl(t, 0.27, 0.3, 0.1, 'dusk', 0, 0.14, 0, 6);
    cyl(t, 0.22, 0.22, 0.46, mat('gold', 1.6), 0, 0.24, 0, 6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, 0.035, 0.46, 0.035, 'dusk', sx * 0.2, 0.24, sz * 0.2);
    cone(t, 0.38, 0.28, 'rust', 0, 0.7, 0, 6);
    box(t, 0.08, 0.1, 0.08, 'dusk', 0, 0.96, 0);
  },
  /** A giant spool of thread on a peg, a needle stuck through it. */
  bolt_bobbin(t) {
    box(t, 0.08, 0.14, 0.08, 'oak', 0, 0, 0);
    cyl(t, 0.4, 0.4, 0.07, 'walnut', 0, 0.14, 0, 8);
    cyl(t, 0.3, 0.3, 0.56, 'rose', 0, 0.21, 0, 10);
    cyl(t, 0.4, 0.4, 0.07, 'walnut', 0, 0.77, 0, 8);
    box(t, 0.12, 0.08, 0.12, 'oak', 0, 0.84, 0);
    box(t, 0.04, 1.0, 0.04, 'silver', 0.34, 0.1, 0).rotation.z = 0.35;
  },
};

/** The roof emblem of a stall, baked into its mesh (nothing for a stall the table does not know). */
export function stallFinial(t: T, id: StallId): void {
  const at = FINIAL_AT[id];
  const build = FINIALS[id];
  if (!at || !build) return;
  const g = new THREE.Group();
  g.position.set(at.x, at.y, at.z);
  g.scale.setScalar(at.s);
  build(g);
  t.add(g);
}
