// TM8 STALL CLUTTER (docs/PLAN-TOWN-CITY.md 6): what spills out of a stall. Per seller (stalls.json stalls[].dress): a RUG under the
// stall that peeks into the customer row (flat: you walk on it), and a YARD of goods in the blocking cell column beside it (shared
// stallYard: 1 x 2 cells, so nobody walks through a crate): crates of produce, sacks, barrels, pots, parcels, fish on ice, nets,
// planks, bolts of cloth, coal, cut stone, lanterns, baskets, rolled rugs, a hand barrow. Built in the stall's own frame (x 0..3,
// z 0..2; the yard is x -1..0 or 3..4) and baked into the stall's mesh: no draw call. Original code-built art. Looks only.
import type * as THREE from 'three';
import type { PaletteName, StallDef } from '@pixel-hotel/shared';
import { STALL_D, STALL_W } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';
import { barrel, crate, sack } from './townProps3d.ts';
import { plate, tint } from './townPieces3d.ts';

type T = THREE.Object3D;

/** The rug: a cloth under the whole stall, a border, a strip of it in front of the counter. */
export function stallRug(t: T, color: PaletteName): void {
  const z1 = STALL_D + 0.38;
  // 24 DEC: a worn cloth (its colour half gone to straw) with one woven end: the bright slab with thin white lines read as a marking on the ground.
  plate(t, STALL_W + 0.5, z1 + 0.15, tint(color, 'tan', 0.5), STALL_W / 2, 0.012, (z1 - 0.15) / 2, 'y');
  plate(t, STALL_W + 0.5, 0.16, tint(color, 'sand', 0.75), STALL_W / 2, 0.018, z1 - 0.16, 'y');
}

/** A clay pot. */
function pot(t: T, x: number, y: number, z: number, s = 1, tone: PaletteName = 'clay'): void {
  cyl(t, 0.1 * s, 0.16 * s, 0.14 * s, tone, x, y, z, 6);
  cyl(t, 0.16 * s, 0.1 * s, 0.16 * s, tone, x, y + 0.14 * s, z, 6);
  cyl(t, 0.09 * s, 0.09 * s, 0.05 * s, 'rust', x, y + 0.3 * s, z, 6);
}

/** A roll (a bolt of cloth, a rolled rug) lying along z or standing. */
function roll(t: T, x: number, y: number, z: number, len: number, tone: PaletteName, stand = false): void {
  const m = cyl(t, 0.1, 0.1, len, tone, 0, 0, 0, 6);
  if (stand) m.position.set(x, y + len / 2, z);
  else {
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y + 0.1, z);
  }
}

/** The pieces a clutter word puts down at (x, z) in the yard. `k` = its place in the list (0 = back, 1 = front, 2 = on top). */
const PIECES: Record<string, (t: T, x: number, z: number, k: number) => void> = {
  produce(t, x, z, k) {
    crate(t, x, 0, z, 0.56, k % 2 ? 'lime' : 'orange');
    crate(t, x + 0.05, 0.45, z - 0.04, 0.46, k % 2 ? 'red' : 'butter');
  },
  sacks(t, x, z) {
    sack(t, x - 0.2, 0, z - 0.1, 'sand', 1.1);
    sack(t, x + 0.2, 0, z + 0.12, 'tan');
    sack(t, x, 0, z + 0.3, 'sand', 0.85);
  },
  crates(t, x, z, k) {
    crate(t, x - 0.1, 0, z, 0.58);
    crate(t, x + 0.12, 0.47, z + 0.05, 0.44, k % 2 ? null : 'lime');
  },
  barrels(t, x, z, k) {
    barrel(t, x - 0.18, z - 0.12);
    barrel(t, x + 0.22, z + 0.2, 0.82, k % 2 ? 'walnut' : 'oak');
  },
  /** A hand barrow: a tray on one wheel with two handles, a few goods on it. */
  handcart(t, x, z) {
    box(t, 0.6, 0.2, 0.8, 'oak', x, 0.26, z, 0.02);
    const w = cyl(t, 0.17, 0.17, 0.07, 'walnut', 0, 0, 0, 8);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.17, z - 0.42);
    for (const s of [-1, 1]) box(t, 0.05, 0.05, 0.5, 'walnut', x + s * 0.26, 0.34, z + 0.6, 0);
    for (let i = 0; i < 4; i++) ball(t, 0.1, i % 2 ? 'orange' : 'rose', x - 0.14 + (i % 2) * 0.28, 0.52, z - 0.2 + Math.floor(i / 2) * 0.3, 0);
  },
  hoops(t, x, z) {
    for (let i = 0; i < 3; i++) {
      const h = cyl(t, 0.3 - i * 0.04, 0.3 - i * 0.04, 0.05, i % 2 ? 'night' : 'steel', 0, 0, 0, 8);
      h.rotation.x = Math.PI / 2 - 0.25;
      h.position.set(x, 0.32, z - 0.1 + i * 0.12);
    }
  },
  stone(t, x, z) {
    box(t, 0.62, 0.3, 0.5, 'steel', x, 0, z, 0.02);
    box(t, 0.44, 0.26, 0.4, 'silver', x - 0.06, 0.3, z + 0.02, 0.02);
    box(t, 0.3, 0.2, 0.3, 'slate', x + 0.08, 0.56, z, 0.02);
  },
  coal(t, x, z) {
    box(t, 0.72, 0.32, 0.6, 'walnut', x, 0, z, 0);
    box(t, 0.6, 0.1, 0.48, 'night', x, 0.3, z, 0);
    for (let i = 0; i < 4; i++) ball(t, 0.11, i % 2 ? 'outline' : 'night', x - 0.18 + (i % 2) * 0.34, 0.44, z - 0.12 + Math.floor(i / 2) * 0.24, 0);
  },
  cloth(t, x, z, k) {
    const tones: PaletteName[] = ['rose', 'sky', 'butter', 'orchid', 'lime', 'crimson'];
    for (let i = 0; i < 3; i++) roll(t, x - 0.24 + i * 0.24, 0, z, 0.7, tones[(i + k * 2) % tones.length]!);
    for (let i = 0; i < 2; i++) roll(t, x - 0.12 + i * 0.24, 0.19, z, 0.7, tones[(i + 3 + k) % tones.length]!);
  },
  baskets(t, x, z) {
    for (const [dx, dz, s] of [[-0.18, 0, 1], [0.2, 0.2, 0.8]] as const) {
      cyl(t, 0.24 * s, 0.18 * s, 0.26 * s, 'tan', x + dx, 0, z + dz, 8);
      cyl(t, 0.2 * s, 0.2 * s, 0.03, 'butter', x + dx, 0.25 * s, z + dz, 8);
    }
  },
  pots(t, x, z, k) {
    pot(t, x - 0.2, 0, z - 0.1, 1.5);
    pot(t, x + 0.2, 0, z + 0.14, 1.15, k % 2 ? 'rust' : 'tan');
    pot(t, x + 0.02, 0, z + 0.36, 0.9, 'sand');
  },
  parcels(t, x, z) {
    const boxes: [number, number, number, number][] = [[-0.12, 0, 0, 0.54], [0.18, 0, 0.3, 0.4], [-0.06, 0.4, 0.04, 0.38]];
    for (const [dx, y, dz, s] of boxes) {
      box(t, s, s * 0.74, s * 0.9, 'tan', x + dx, y, z + dz, 0.02);
      box(t, s + 0.02, 0.04, 0.05, 'crimson', x + dx, y + s * 0.74, z + dz, 0);
      box(t, 0.05, 0.04, s * 0.9 + 0.02, 'crimson', x + dx, y + s * 0.74, z + dz, 0);
    }
  },
  /** The day's catch on a slab of ice. */
  fish(t, x, z) {
    box(t, 0.78, 0.4, 0.62, 'oak', x, 0, z, 0.02);
    box(t, 0.7, 0.1, 0.54, 'white', x, 0.4, z, 0);
    for (let i = 0; i < 5; i++) {
      const f = box(t, 0.3, 0.05, 0.1, i % 2 ? 'steel' : 'sky', 0, 0, 0, 0.02);
      f.position.set(x - 0.16 + (i % 2) * 0.3, 0.53, z - 0.2 + i * 0.1);
      f.rotation.y = (i % 2 ? 1 : -1) * 0.3;
    }
  },
  nets(t, x, z) {
    cyl(t, 0.34, 0.4, 0.22, 'steel', x, 0, z, 8);
    cyl(t, 0.24, 0.3, 0.14, 'slate', x + 0.03, 0.22, z, 8);
    for (let i = 0; i < 3; i++) ball(t, 0.08, i % 2 ? 'white' : 'red', x - 0.2 + i * 0.2, 0.3, z + 0.3, 0);
  },
  planks(t, x, z) {
    for (let i = 0; i < 4; i++) {
      const p = box(t, 0.2, 1.7, 0.05, i % 2 ? 'oak' : 'tan', 0, 0, 0, 0);
      p.position.set(x - 0.3 + i * 0.2, 0.82, z - 0.2 + i * 0.03);
      p.rotation.x = -0.22;
    }
  },
  lanterns(t, x, z) {
    box(t, 0.7, 0.5, 0.4, 'walnut', x, 0, z, 0.02);
    for (let i = 0; i < 3; i++) {
      box(t, 0.14, 0.2, 0.14, mat('gold', 1.6), x - 0.22 + i * 0.22, 0.55, z, 0);
      box(t, 0.18, 0.05, 0.18, 'night', x - 0.22 + i * 0.22, 0.75, z, 0);
      box(t, 0.18, 0.05, 0.18, 'night', x - 0.22 + i * 0.22, 0.5, z, 0);
    }
  },
  rugs(t, x, z, k) {
    const tones: PaletteName[] = ['crimson', 'navy', 'forest', 'plum'];
    for (let i = 0; i < 3; i++) roll(t, x - 0.22 + i * 0.22, 0, z + (i % 2) * 0.1, 1.0 + (i % 2) * 0.25, tones[(i + k) % tones.length]!, true);
  },
};

export const CLUTTER_KINDS: readonly string[] = Object.keys(PIECES);

/** A stall's yard: its clutter words placed back to front in the blocking column beside it. */
export function stallYardClutter(t: T, s: StallDef): void {
  const side = s.dress?.yard;
  if (!side) return;
  const x = side === 'left' ? -0.5 : STALL_W + 0.5;
  const list = (s.dress?.clutter ?? ['crates']).filter((k) => PIECES[k]);
  const spots = list.length <= 1 ? [1.0] : list.length === 2 ? [0.5, 1.45] : [0.38, 1.0, 1.62];
  list.slice(0, 3).forEach((k, i) => PIECES[k]!(t, x, spots[i]!, i + s.cell.c));
}
