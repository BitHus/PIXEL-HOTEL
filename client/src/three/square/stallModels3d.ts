// THE TOWN MARKET (27 Dec, owner's plan Desktop/Bladen/markt-EF.png): eleven sellers, eleven places, no two of the same kind, size or side. One kind of
// goods each, big enough to read on a phone; every seller stands free in front of roof and wares (stalls.json `stand`). What ties them together: one
// timber, one white cloth, one stone. Taken from the plan: the shapes and who sells what; left out: its orange light. Code, not Blender: straight
// boards, walls and simple rounds, and the market must stay one light mesh a stall (stallBake.ts drops what no camera sees).
// Frame of every model: its own cells on the map, x 0..w to the east, z 0..d to the south, y up. Looks only: nothing is sold from these pieces.
import * as THREE from 'three';
import type { StallId } from '@pixel-hotel/shared';
import { painted } from '../nature/paint3d.ts';
import { boxFaces, plate, poly, tube, type Tone } from './townPieces3d.ts';
import { ANVIL, CHIMNEY, FIRE, STALL_LAMPS } from './stallMarks.ts';
import {
  beam, block, BRASS, BURLAP, chunk, CLOTH, CLOTH_D, crate, DARK, heap, hoop, IRON, lantern, LEAF, LEAF_D, lid, litWindow, lobes, lump, lying,
  PAPER, roofSnow, round, saddleRoof, shade, skin, SNOW, stick, STONE, STONE_D, STONE_L, timberWall, WOOD, WOOD_D, WOOD_L, type RoofBox, type T, type V3,
} from './stallKit3d.ts';

export interface StallModel {
  /** Everything under the roof: it stays when the roof opens round the player. */
  body(t: T): void;
  /** The roof (nothing for an open place). */
  top(t: T): void;
  /** Midwinter: thick clean snow on what is flat and dry. */
  snow(t: T): void;
  /** How high its things stand (cells): the box that catches a tap between them. */
  tall: number;
}

const steps = (n: number, a: number, b: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** A profile (z, y) pulled along x. */
const pulled = (profile: readonly (readonly [number, number])[], xs: readonly number[], dy: (x: number) => number = () => 0): V3[][] => profile.map(([z, y]) => xs.map((x) => [x, y + dy(x), z] as V3));

const BLUE = shade('#3f68a4');
const PLUM = shade('#7b4079');
const CRIMSON = shade('#a83c47');
const RED = shade('#b23a43');
const OCHRE = shade('#c98d3a');
const TEAL = shade('#2f8583');
const TEAL_D = shade('#256a6b');
const RUG_GREEN = shade('#55804f');
const SLATE = shade('#66718a');
const SLATE_D = shade('#4b546d');
const TILE = shade('#9a4a40');
const SHINGLE = shade('#7d5b43');
const STEEL = shade('#a0a8b8');
const SOOT = shade('#2c1d1f');
const BASKET = shade('#b08250');
const BASKET_D = shade('#8d6540');
const CARROT = shade('#e07b35');
const TOMATO = shade('#c93c38');
const TURNIP = shade('#efe6ea');
const CABBAGE = shade('#8dbb5c');
const EMBER = shade('#f07a2c', 0.6);
const FLAME = shade('#ffd06a', 0.6);
const COAL_HOT = shade('#d8502e', 0.45);
const DIM = shade('#4a3a34');

// ---- goods ----

/** A cask standing up with two iron hoops: a belly, a pale lid. */
function cask(t: T, x: number, y: number, z: number, r: number, h: number): void {
  tube(t, r * 1.08, r * 0.9, h / 2, WOOD, x, y, z, 8);
  tube(t, r * 0.9, r * 1.08, h / 2, WOOD, x, y + h / 2, z, 8);
  lid(t, r * 0.89, WOOD_L, x, y + h, z);
  for (const [k, f] of [[0.17, 1.02], [0.7, 1.05]] as const) tube(t, r * f, r * f, h * 0.11, IRON, x, y + h * k, z, 8);
}
/** A parcel in brown paper with a white ribbon crosswise. */
function parcel(t: T, w: number, h: number, d: number, x: number, y: number, z: number, turn = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  block(g, w, h, d, PAPER, 0, 0, 0);
  boxFaces(g, 0.06, h + 0.008, d + 0.016, CLOTH, 0, 0, 0, [2, 4, 5]);
  boxFaces(g, w + 0.016, h + 0.008, 0.06, CLOTH, 0, 0, 0, [0, 1, 2]);
  t.add(g);
}
/** A round table: a thick top with a pale ring, one leg on a cross foot. */
function table(t: T, x: number, z: number, r: number, h = 0.66): void {
  round(t, r, r * 0.95, 0.1, WOOD_L, x, h - 0.1, z, 12);
  tube(t, r * 1.015, r * 1.015, 0.045, WOOD_D, x, h - 0.09, z, 12);
  tube(t, 0.09, 0.13, h - 0.1, WOOD, x, 0, z, 6);
  for (const a of [0.4, 0.4 + Math.PI / 2]) block(t, r * 1.3, 0.08, 0.13, WOOD_D, x, 0, z).rotation.y = a;
}
function stool(t: T, x: number, z: number, h = 0.36): void {
  round(t, 0.2, 0.19, 0.07, WOOD_L, x, h - 0.07, z, 8);
  for (let k = 0; k < 3; k++) beam(t, [x + Math.sin(k * 2.1) * 0.12, h - 0.06, z + Math.cos(k * 2.1) * 0.12], [x + Math.sin(k * 2.1) * 0.18, 0, z + Math.cos(k * 2.1) * 0.18], 0.06, WOOD);
}
/** A chair that looks along `yaw`. */
function chair(t: T, x: number, z: number, yaw: number): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  t.add(g);
  for (const s of [-1, 1]) {
    stick(g, 0.09, 1.06, 0.09, WOOD_L, s * 0.23, 0, -0.22);
    stick(g, 0.09, 0.42, 0.09, WOOD_L, s * 0.23, 0, 0.22);
  }
  block(g, 0.58, 0.09, 0.56, WOOD, 0, 0.4, 0);
  for (const y of [0.62, 0.86]) block(g, 0.44, 0.13, 0.06, WOOD, 0, y, -0.22);
}
/** A hanging rug of plain stripes, softly waved, seen from both sides: `bands` = [share of its length, tone]. */
function rug(t: T, x0: number, x1: number, y0: number, y1: number, z: number, bands: readonly (readonly [number, Tone])[], phase: number): void {
  const xs = steps(4, x0, x1);
  const at = (y: number, o: number): V3[] => xs.map((x, i) => [x, y, z + o + Math.sin(i * 1.7 + phase) * 0.055 * (0.25 + (0.75 * (y1 - y)) / (y1 - y0))]);
  let y = y1;
  for (const [k, c] of bands) {
    const low = y - k * (y1 - y0);
    for (const s of [-1, 1]) skin(t, [at(y, s * 0.02), at(low, s * 0.02)], () => c, [(x0 + x1) / 2, (y0 + y1) / 2, z - s * 9]);
    y = low;
  }
}
/** A roll of cloth lying along x, its wound ends to the sides. */
function bolt(t: T, x: number, y: number, z: number, len: number, r: number, c: Tone): void {
  lying(t, r, len, c, x, y + r, z, 'x', 8, CLOTH);
  for (const s of [-1, 1]) lying(t, r * 0.5, len + 0.02, c, x, y + r, z, 'x', 6, c).scale.y = s;
}
/** A wicker basket, heaped. */
function basket(t: T, x: number, z: number, r: number, fill: Tone): void {
  tube(t, r, r * 0.78, 0.34, BASKET, x, 0, z, 9);
  tube(t, r * 1.05, r * 1.05, 0.08, BASKET_D, x, 0.29, z, 9);
  lid(t, r * 0.98, fill, x, 0.33, z, 9);
}
/** A tuft of leaves. */
function tuft(t: T, x: number, y: number, z: number, s: number): void {
  for (let k = 0; k < 3; k++) {
    const a = k * 2.09 + x * 3;
    const [dx, dz] = [Math.sin(a) * s, Math.cos(a) * s];
    for (const o of [1, -1]) poly(t, k % 2 ? LEAF_D : LEAF, [[x - dz * 0.3, y, z + dx * 0.3], [x + dz * 0.3, y, z - dx * 0.3], [x + dx * 0.8, y + s * 1.5, z + dz * 0.8]], [-dx * o, 0.3 * o, -dz * o]);
  }
}
/** A spoked wheel standing on the ground, its axle along z. */
function bigWheel(t: T, x: number, z: number, r: number, front: boolean): void {
  hoop(t, r, WOOD, x, r, z, 0, 0.1, front ? 10 : 8);
  const n = front ? 4 : 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI + 0.2;
    beam(t, [x + Math.cos(a) * r * 0.94, r + Math.sin(a) * r * 0.94, z], [x - Math.cos(a) * r * 0.94, r - Math.sin(a) * r * 0.94, z], 0.055, WOOD_L);
  }
  lying(t, 0.1, 0.16, IRON, x, r, z, 'z', 6);
}
function lampOf(t: T, id: StallId, s = 1.25): void {
  const l = STALL_LAMPS[id];
  if (l) lantern(t, l.x, l.y, l.z, s);
}
/** A coat on its hanger: full skirt, shoulders, two sleeves, a white fur collar and a belt. */
function coat(t: T, x: number, y: number, z: number, c: Tone): void {
  const flat = (r0: number, r1: number, h: number, yy: number, tone: Tone, k = 0.55): void => void tube(t, r0, r1, h, tone, x, yy, z, 8).scale.set(1, 1, k);
  flat(0.2, 0.34, 0.5, y, c);
  flat(0.26, 0.2, 0.36, y + 0.5, c);
  flat(0.24, 0.23, 0.07, y + 0.47, DARK, 0.58);
  flat(0.35, 0.36, 0.08, y, CLOTH);
  flat(0.13, 0.2, 0.12, y + 0.83, CLOTH, 0.8);
  for (const s of [-1, 1]) {
    beam(t, [x + s * 0.22, y + 0.82, z], [x + s * 0.4, y + 0.34, z + 0.02], 0.17, c);
    beam(t, [x + s * 0.395, y + 0.35, z + 0.02], [x + s * 0.42, y + 0.28, z + 0.02], 0.19, CLOTH);
  }
  beam(t, [x, y + 0.93, z], [x, y + 1.04, z], 0.03, IRON);
}

// ---- the three houses with an open front ----

const SMITHY: RoofBox = { x0: -0.12, x1: 5.12, z0: -0.1, z1: 2.72, eave: 2.1, ridge: 3.4, along: 'x' };
const SHED: RoofBox = { x0: -0.1, x1: 3.3, z0: -0.1, z1: 2.05, eave: 1.95, ridge: 2.95, along: 'z' };
const TAILOR: RoofBox = { x0: -0.12, x1: 5.12, z0: -0.1, z1: 3.12, eave: 2.12, ridge: 3.75, along: 'x' };

export const STALL_MODELS: Readonly<Record<StallId, StallModel>> = {
  /** Wenna: a striped rug on the cobbles with four baskets, the lowest place of the market; seeds in a sack beside her stool. */
  seed_barrow: {
    tall: 0.5,
    top() {},
    body(t) {
      const n = 7;
      for (let i = 0; i < n; i++) plate(t, 2.74 / n, 2.36, i % 2 ? CLOTH_D : RUG_GREEN, 0.16 + ((i + 0.5) * 2.74) / n, 0.025, 1.48, 'y');
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) plate(t, 0.07, 0.14, CLOTH, 0.3 + i * 0.307, 0.022, 1.48 + s * 1.25, 'y');
      basket(t, 0.82, 0.88, 0.46, CARROT);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + 0.3;
        const [x, z] = [0.82 + Math.sin(a) * 0.23, 0.88 + Math.cos(a) * 0.23];
        const c = tube(t, 0.1, 0.02, 0.36, CARROT, 0, 0, 0, 5);
        c.position.set(x, 0.44, z);
        c.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
        tuft(t, x + Math.sin(a) * 0.09, 0.58, z + Math.cos(a) * 0.09, 0.14);
      }
      basket(t, 2.12, 0.86, 0.48, LEAF_D);
      for (const [x, z, y] of [[-0.2, -0.1, 0.42], [0.2, -0.14, 0.42], [0.02, 0.2, 0.43], [0.02, -0.02, 0.62]] as const) {
        lump(t, 0.21, CABBAGE, 2.12 + x, y, 0.86 + z, 0.85);
        lump(t, 0.215, LEAF, 2.12 + x * 1.1, y - 0.06, 0.86 + z * 1.1, 0.55);
      }
      basket(t, 0.94, 2.06, 0.44, LEAF_D);
      for (const [x, z, y] of [[-0.18, -0.12, 0.42], [0.2, -0.08, 0.42], [-0.04, 0.2, 0.43], [0.0, 0.0, 0.58]] as const) {
        lump(t, 0.17, TURNIP, 0.94 + x, y, 2.06 + z);
        tuft(t, 0.94 + x, y + 0.13, 2.06 + z, 0.15);
      }
      basket(t, 2.2, 2.02, 0.46, TOMATO);
      for (let k = 0; k < 5; k++) lump(t, 0.15, TOMATO, 2.2 + Math.sin(k * 1.26) * 0.25, 0.43, 2.02 + Math.cos(k * 1.26) * 0.25, 0.9);
      lump(t, 0.17, TOMATO, 2.2, 0.55, 2.02, 0.9);
      tuft(t, 2.2, 0.66, 2.02, 0.08);
      // Her stool, and an open sack of seed.
      stool(t, 3.45, 0.32);
      tube(t, 0.27, 0.3, 0.34, BURLAP, 3.4, 0, 2.1, 7);
      tube(t, 0.27, 0.3, 0.09, CLOTH_D, 3.4, 0.3, 2.1, 7);
      round(t, 0.1, 0.25, 0.1, WOOD_L, 3.4, 0.35, 2.1, 7);
    },
    snow(t) {
      heap(t, 3.7, 0, 1.5, 0.26, 0.09);
      lid(t, 0.19, SNOW, 3.45, 0.375, 0.32);
    },
  },
  /** Odo: an open shed whose gable looks at you; what he made stands before it: two chairs, a stool and one tall cupboard. */
  plank_peg: {
    tall: 1.2,
    top(t) {
      saddleRoof(t, SHED, SHINGLE, WOOD_D, 'planks', 0.2);
    },
    body(t) {
      const { x0, x1, z0, z1 } = { x0: 0.12, x1: 3.08, z0: 0.12, z1: 1.8 };
      // Boarded back and sides, seen from both faces; a loft of boards in the gable.
      painted(boxFaces(t, x1 - x0, 1.97, 0.08, WOOD, (x0 + x1) / 2, 0, z0, [4, 5]), 'planks');
      for (const x of [x0, x1]) painted(boxFaces(t, 0.08, 1.97, z1 - z0, WOOD, x, 0, (z0 + z1) / 2, [0, 1]), 'planks');
      for (const [z, o] of [[z0 - 0.04, -1], [z0 + 0.04, 1]] as const) painted(poly(t, WOOD, [[x0, 1.96, z], [x1, 1.96, z], [1.6, 2.86, z]], [0, 0, o]), 'planks');
      for (const x of [x0, x1]) for (const z of [z0, z1]) {
        chunk(t, 0.32, 0.2, 0.32, STONE, x, 0, z, 0.04);
        stick(t, 0.2, 1.74, 0.2, WOOD_D, x, 0.16, z);
      }
      block(t, x1 - x0 + 0.1, 0.18, 0.2, WOOD_D, 1.6, 1.8, z1);
      stick(t, 0.16, 0.86, 0.16, WOOD_D, 1.6, 1.96, z1);
      for (const s of [-1, 1]) beam(t, [1.6 + s * 1.36, 1.3, z1], [1.6 + s * 0.95, 1.84, z1], 0.12, WOOD);
      plate(t, x1 - x0, z1 - z0, WOOD_D, 1.6, 0.03, (z0 + z1) / 2, 'y');
      // Boards leaning inside, a plank on two trestles.
      for (let i = 0; i < 4; i++) beam(t, [0.42 + i * 0.2, 0.03, 1.3], [0.36 + i * 0.18, 1.5 + (i % 2) * 0.22, 0.3], 0.06, i % 2 ? WOOD_L : PAPER, 0.17);
      for (const x of [1.45, 2.1]) for (const s of [-1, 1]) beam(t, [x, 0.6, 1.05], [x, 0.03, 1.05 + s * 0.24], 0.07, WOOD_D);
      block(t, 1.1, 0.09, 0.46, WOOD_L, 1.76, 0.6, 1.05);
      // Before it, his work.
      chair(t, 0.52, 2.36, 0.35);
      chair(t, 1.42, 2.5, -0.25);
      stool(t, 0.98, 2.76, 0.32);
      const c = { x: 2.42, z: 2.2 };
      block(t, 0.86, 1.52, 0.5, WOOD, c.x, 0.08, c.z);
      block(t, 0.98, 0.12, 0.6, WOOD_L, c.x, 1.58, c.z);
      block(t, 0.94, 0.12, 0.56, WOOD_D, c.x, 0, c.z);
      for (const s of [-1, 1]) {
        plate(t, 0.36, 0.62, WOOD_L, c.x + s * 0.2, 0.84, c.z + 0.256);
        plate(t, 0.36, 0.48, WOOD_L, c.x + s * 0.2, 0.24, c.z + 0.256);
        lump(t, 0.035, BRASS, c.x + s * 0.05, 0.86, c.z + 0.27);
      }
      lampOf(t, 'plank_peg', 1.15);
    },
    snow(t) {
      roofSnow(t, SHED, 0.82, 4);
      lid(t, 0.19, SNOW, 0.98, 0.335, 2.76);
    },
  },
  /** Marthe: a flat boat full of casks at the quay, she on deck, a plank to the shore for a counter. Frame: x to the quay, z along the canal. */
  hoop_stave: {
    tall: 0.9,
    top() {},
    body(t) {
      const cx = 0.92;
      const DECK = 0;
      const ribs: readonly (readonly [number, number, number])[] = [[0.3, 0.5, 0.42], [0.85, 0.72, 0.32], [1.9, 0.8, 0.27], [2.95, 0.72, 0.32], [3.55, 0.42, 0.42], [3.95, 0.05, 0.56]];
      for (const s of [-1, 1])
        for (let i = 0; i + 1 < ribs.length; i++) {
          const [[za, wa, ya], [zb, wb, yb]] = [ribs[i]!, ribs[i + 1]!];
          const p = (z: number, w: number, y: number, k = 1): V3 => [cx + s * w * k, y, z];
          painted(poly(t, WOOD, [p(za, wa, ya), p(zb, wb, yb), p(zb, wb, -0.4, 0.75), p(za, wa, -0.4, 0.75)], [s, 0, 0]), 'planks');
          poly(t, WOOD_D, [p(za, wa, ya, 0.88), p(zb, wb, yb, 0.88), p(zb, wb, DECK, 0.86), p(za, wa, DECK, 0.86)], [-s, 0, 0]);
          poly(t, WOOD_L, [p(za, wa * 1.04, ya + 0.02), p(zb, wb * 1.04, yb + 0.02), p(zb, wb, yb + 0.02, 0.86), p(za, wa, ya + 0.02, 0.86)], [0, 1, 0]);
          if (s > 0) painted(poly(t, WOOD, [[cx - wa * 0.87, DECK, za], [cx + wa * 0.87, DECK, za], [cx + wb * 0.87, DECK, zb], [cx - wb * 0.87, DECK, zb]], [0, 1, 0]), 'planks');
        }
      painted(boxFaces(t, 1.0, 0.9, 0.1, WOOD, cx, -0.4, 0.3, [2, 4, 5]), 'planks');
      // Upright casks: a wall of them behind her, two before her.
      cask(t, 0.62, DECK, 0.78, 0.29, 0.68);
      cask(t, 1.25, DECK, 0.86, 0.29, 0.68);
      cask(t, 0.52, DECK, 1.44, 0.27, 0.62);
      cask(t, 1.16, DECK, 1.54, 0.29, 0.68);
      cask(t, 0.9, DECK + 0.68, 1.1, 0.25, 0.54);
      cask(t, 0.5, DECK, 2.1, 0.25, 0.56);
      cask(t, 0.56, DECK, 3.12, 0.25, 0.56);
      cask(t, 1.02, DECK, 3.36, 0.24, 0.5);
      // The counter over the rail to the quay, one small cask on it to taste.
      for (const z of [2.2, 2.92]) stick(t, 0.09, 0.62, 0.09, WOOD_D, 1.98, 0, z);
      block(t, 0.62, 0.09, 0.96, WOOD_L, 1.8, 0.62, 2.55);
      cask(t, 1.86, 0.71, 2.78, 0.14, 0.3);
      // The mast with her lantern; a rope to the shore.
      stick(t, 0.13, 2.25, 0.13, WOOD, 0.5, DECK, 0.42);
      beam(t, [0.46, 2.1, 0.42], [1.14, 2.1, 0.5], 0.09, WOOD_D);
      beam(t, [cx, 0.56, 3.86], [1.98, 0.32, 3.7], 0.045, BURLAP);
      stick(t, 0.14, 0.42, 0.14, WOOD_D, 1.98, 0, 3.7);
      lampOf(t, 'hoop_stave');
    },
    snow(t) {
      for (const [x, z, y, r] of [[0.62, 0.78, 0.695, 0.24], [0.9, 1.1, 1.235, 0.21], [0.52, 1.44, 0.635, 0.22]] as const) lid(t, r, SNOW, x, y, z);
      poly(t, SNOW, [[0.52, 0.45, 3.52], [1.32, 0.45, 3.52], [0.96, 0.6, 3.93], [0.88, 0.6, 3.93]], [0, 1, 0]);
    },
  },
  /** Dunn: a low sledge with big pale blocks, one with his chisel in it. */
  chip_chisel: {
    tall: 0.8,
    top() {},
    body(t) {
      for (const z of [0.55, 1.4]) {
        block(t, 1.9, 0.16, 0.16, WOOD_D, 1.08, 0, z);
        beam(t, [0.18, 0.07, z], [-0.02, 0.32, z], 0.15, WOOD_D);
      }
      for (let i = 0; i < 4; i++) block(t, 0.44, 0.09, 1.16, i % 2 ? WOOD : WOOD_L, 0.4 + i * 0.48, 0.16, 0.98);
      const stone = (w: number, h: number, d: number, x: number, y: number, z: number, c: Tone, turn: number): void => {
        painted(chunk(t, w, h, d, c, x, y, z, 0.06), 'none').rotation.y = turn;
      };
      stone(0.72, 0.52, 0.72, 0.52, 0.25, 0.98, STONE_L, 0.05);
      stone(0.7, 0.5, 0.74, 1.36, 0.25, 0.92, STONE, -0.06);
      stone(0.64, 0.46, 0.62, 0.86, 0.77, 0.88, STONE_L, 0.28);
      stone(0.6, 0.5, 0.56, 2.42, 0, 0.5, STONE_L, -0.16);
      // The mallet and the chisel on the block he works at; chips round it.
      beam(t, [1.42, 0.74, 0.98], [1.6, 1.04, 0.92], 0.05, IRON);
      lying(t, 0.1, 0.24, WOOD_L, 1.2, 0.85, 1.12, 'x', 7);
      beam(t, [1.2, 0.86, 1.12], [1.26, 0.8, 1.42], 0.05, WOOD);
      for (const [x, z, r] of [[1.95, 1.62, 0.08], [1.74, 1.72, 0.06], [2.86, 0.86, 0.08], [0.5, 1.7, 0.06]] as const) chunk(t, r * 2, r * 1.3, r * 1.7, STONE_L, x, 0, z, 0.02).rotation.y = x * 5;
    },
    snow(t) {
      plate(t, 0.5, 0.46, SNOW, 2.42, 0.515, 0.5, 'y');
      heap(t, 2.8, 0, 0.3, 0.24, 0.08);
    },
  },
  /** Sela: a house with its shutter open on the street, three long coats under the eave. */
  loose_thread: {
    tall: 1.6,
    top(t) {
      saddleRoof(t, TAILOR, TILE, WOOD_D, 'tiles', 0.24, CLOTH);
      painted(stick(t, 0.5, 1.05, 0.5, STONE, 4.1, 3.3, 1.1), 'brick');
      chunk(t, 0.62, 0.14, 0.62, STONE_L, 4.1, 4.3, 1.1, 0.04);
    },
    body(t) {
      const h = 2.3;
      const [x0, x1, z0, z1] = [0.12, 4.88, 0.14, 2.74];
      timberWall(t, x1, z0, x1 - x0, h, Math.PI, 5);
      timberWall(t, x1, z1, z1 - z0, h, Math.PI / 2, 3);
      timberWall(t, x0, z0, z1 - z0, h, -Math.PI / 2, 3);
      timberWall(t, x0, z1, x1 - x0, h, 0, 2);
      litWindow(t, x1 + 0.02, 0.98, 1.44, Math.PI / 2, 0.5, 0.56);
      litWindow(t, x0 - 0.02, 0.98, 1.44, -Math.PI / 2, 0.5, 0.56);
      litWindow(t, 1.4, 0.98, z0 - 0.02, Math.PI);
      // The open front: a dark room behind it, a thick frame, a deep counter board on two brackets, the shutters folded back.
      plate(t, 2.7, 1.1, DIM, 1.72, 0.78, z1 + 0.03);
      for (const x of [0.32, 3.12]) stick(t, 0.17, 1.9, 0.17, WOOD_D, x, 0.36, z1 + 0.05);
      block(t, 3.0, 0.16, 0.18, WOOD_D, 1.72, 1.86, z1 + 0.06);
      painted(boxFaces(t, 2.72, 0.42, 0.06, WOOD, 1.72, 0.32, z1 + 0.05, [4]), 'planks');
      block(t, 3.0, 0.1, 0.5, WOOD_L, 1.72, 0.72, z1 + 0.24);
      for (const x of [0.6, 2.84]) beam(t, [x, 0.36, z1 + 0.08], [x, 0.74, z1 + 0.38], 0.1, WOOD_D);
      // Three coats on a pole under the eave.
      lying(t, 0.045, 2.86, WOOD, 1.72, 1.92, 3.06, 'x', 6);
      coat(t, 0.86, 0.87, 3.06, RED);
      coat(t, 1.72, 0.87, 3.06, BLUE);
      coat(t, 2.58, 0.87, 3.06, OCHRE);
      // Her door, and the lantern on its iron arm.
      painted(boxFaces(t, 0.74, 1.5, 0.07, WOOD, 4.1, 0.1, z1 + 0.04, [0, 1, 4]), 'planks');
      for (const s of [-1, 1]) stick(t, 0.11, 1.66, 0.13, WOOD_D, 4.1 + s * 0.42, 0, z1 + 0.05);
      block(t, 0.98, 0.13, 0.15, WOOD_D, 4.1, 1.6, z1 + 0.06);
      chunk(t, 0.96, 0.12, 0.36, STONE_L, 4.1, 0, z1 + 0.22, 0.03);
      lump(t, 0.045, BRASS, 3.86, 0.82, z1 + 0.1);
      beam(t, [4.62, 2.02, z1], [4.62, 2.02, 3.1], 0.05, IRON);
      beam(t, [4.62, 2.02, 3.06], [4.28, 2.02, 3.06], 0.05, IRON);
      lampOf(t, 'loose_thread', 1.2);
    },
    snow(t) {
      roofSnow(t, TAILOR, 0.84, 6);
      plate(t, 0.6, 0.6, SNOW, 4.1, 4.45, 1.1, 'y');
    },
  },
  /** Bram: the smithy at the water, wide open in front: the hearth with its coals under a stone chimney, tools on the beam, the anvil outside. */
  square_anvil: {
    tall: 0.9,
    top(t) {
      saddleRoof(t, SMITHY, SLATE, SLATE_D, 'tiles', 0.24, CLOTH);
      painted(stick(t, 0.6, 1.05, 0.6, STONE, CHIMNEY.x, 3.0, CHIMNEY.z), 'stone');
      chunk(t, 0.76, 0.16, 0.76, STONE_L, CHIMNEY.x, 3.99, CHIMNEY.z, 0.05);
      lid(t, 0.2, DARK, CHIMNEY.x, 4.155, CHIMNEY.z, 6);
    },
    body(t) {
      const h = 2.2;
      const [x0, x1, z0, z1] = [0.12, 4.88, 0.14, 2.5];
      timberWall(t, x1, z0, x1 - x0, h, Math.PI, 5);
      timberWall(t, x1, z1, z1 - z0, h, Math.PI / 2, 3);
      timberWall(t, x0, z0, z1 - z0, h, -Math.PI / 2, 3);
      litWindow(t, x0 - 0.02, 0.95, 1.3, -Math.PI / 2);
      litWindow(t, 1.5, 0.95, z0 - 0.02, Math.PI);
      // Inside: stone floor, dark walls.
      painted(plate(t, x1 - x0, z1 - z0, STONE_D, 2.5, 0.03, (z0 + z1) / 2, 'y'), 'stone');
      painted(boxFaces(t, x1 - x0, h, 0.02, DIM, 2.5, 0, z0 + 0.06, [4]), 'planks');
      for (const [x, f] of [[x0 + 0.06, 0], [x1 - 0.06, 1]] as const) painted(boxFaces(t, 0.02, h, z1 - z0, DIM, x, 0, (z0 + z1) / 2, [f]), 'planks');
      // The open front: three posts on stone, a beam with tongs and hammers.
      for (const x of [x0 + 0.04, 2.62, x1 - 0.04]) {
        chunk(t, 0.36, 0.3, 0.36, STONE, x, 0, z1, 0.05);
        stick(t, 0.2, 1.8, 0.2, WOOD_D, x, 0.26, z1);
      }
      block(t, x1 - x0 + 0.1, 0.2, 0.22, WOOD_D, 2.5, 1.96, z1);
      for (const [x, s] of [[0.36, 1], [2.4, -1]] as const) beam(t, [x - s * 0.14, 1.5, z1], [x + s * 0.26, 1.98, z1], 0.12, WOOD);
      for (const [i, x] of [0.72, 1.04, 1.36, 1.7, 2.02].entries()) {
        const z = z1 + 0.14;
        stick(t, 0.055, 0.56, 0.055, i % 2 ? IRON : WOOD_L, x, 1.32, z);
        if (i % 2) for (const s of [-1, 1]) beam(t, [x, 1.36, z], [x + s * 0.09, 1.1, z], 0.045, IRON);
        else block(t, 0.24, 0.13, 0.13, i ? STEEL : IRON, x, 1.2, z);
      }
      // The hearth: a stone block, a bed of glowing coals, the hood that gathers into the chimney.
      const { x: fx, y: fy, z: fz } = FIRE;
      painted(chunk(t, 1.24, 0.72, 1.1, STONE_D, fx, 0, 1.74), 'stone');
      chunk(t, 1.34, 0.14, 1.2, STONE_L, fx, 0.7, 1.74, 0.04);
      painted(boxFaces(t, 1.1, 1.36, 0.5, STONE_D, fx, 0.84, 1.18, [0, 1, 4]), 'stone');
      plate(t, 0.86, 0.5, SOOT, fx, 0.84, 1.44);
      plate(t, 0.98, 0.66, SOOT, fx, 0.846, 1.8, 'y');
      for (let i = 0; i < 9; i++) lump(t, 0.12 + (i % 3) * 0.02, i % 3 === 1 ? DARK : COAL_HOT, fx - 0.36 + (i % 3) * 0.36 + (i > 5 ? 0.05 : 0), 0.88, 1.6 + Math.floor(i / 3) * 0.19, 0.7);
      const tongue = (x: number, w: number, up: number, z: number, c: Tone): void => {
        for (const s of [1, -1]) {
          poly(t, c, [[x - w, fy + 0.02, z], [x + w, fy + 0.02, z], [x + w * 0.8, fy + up * 0.45, z], [x - w * 0.8, fy + up * 0.45, z]], [0, 0, s]);
          poly(t, c, [[x - w * 0.8, fy + up * 0.45, z], [x + w * 0.8, fy + up * 0.45, z], [x + w * 0.1, fy + up, z]], [0, 0, s]);
        }
      };
      tongue(fx - 0.17, 0.12, 0.28, fz, EMBER);
      tongue(fx + 0.17, 0.12, 0.25, fz, EMBER);
      tongue(fx, 0.17, 0.42, fz + 0.012, EMBER);
      tongue(fx - 0.01, 0.11, 0.28, fz + 0.024, FLAME);
      // The anvil on its stump, outside in the light (stationWork3d.ts townSparks strikes here).
      round(t, 0.25, 0.3, 0.42, WOOD, ANVIL.x, 0, ANVIL.z, 9);
      lid(t, 0.21, WOOD_L, ANVIL.x, 0.426, ANVIL.z, 9);
      chunk(t, 0.36, 0.1, 0.26, IRON, ANVIL.x, 0.42, ANVIL.z, 0.04);
      stick(t, 0.2, 0.12, 0.16, IRON, ANVIL.x, 0.51, ANVIL.z);
      block(t, 0.5, 0.17, 0.25, STEEL, ANVIL.x + 0.05, 0.62, ANVIL.z);
      const horn = tube(t, 0.015, 0.1, 0.26, STEEL, 0, 0, 0, 6);
      horn.rotation.z = Math.PI / 2;
      horn.position.set(ANVIL.x - 0.32, 0.71, ANVIL.z);
      // The water butt and a bin of coal.
      cask(t, 0.6, 0, 3.0, 0.29, 0.64);
      lid(t, 0.25, BLUE, 0.6, 0.65, 3.0);
      crate(t, 0.8, 0.4, 0.62, 1.1, 0, 3.62, DARK);
      for (const [x, z] of [[0.94, 3.54], [1.26, 3.58], [1.1, 3.74]] as const) lump(t, 0.16, DARK, x, 0.4, z);
      lampOf(t, 'square_anvil', 1.2);
    },
    snow(t) {
      roofSnow(t, SMITHY, 0.84, 6);
      plate(t, 0.3, 0.7, SNOW, CHIMNEY.x - 0.22, 4.16, CHIMNEY.z, 'y');
    },
  },
  /** Pim: a teal wagon under a round wooden roof, its side folded open on one claw cabinet full of soft toys. */
  odd_shelf: {
    tall: 1.4,
    top(t) {
      const n = 6;
      const arc = (k: number, x: number, r = 1): V3 => {
        const a = (k / n) * Math.PI;
        return [x, 1.98 + Math.sin(a) * 0.6 * r, 0.75 + Math.cos(a) * 0.8 * r];
      };
      const xs = steps(5, -0.02, 2.22);
      skin(t, Array.from({ length: n + 1 }, (_, k) => xs.map((x) => arc(k, x))), (_r, c) => (c % 2 ? WOOD : WOOD_L), [1.1, 1.6, 0.75]);
      for (const [x, o] of [[0.12, -1], [2.08, 1]] as const) for (let k = 0; k < n; k++) poly(t, TEAL, [arc(k, x, 0.95), arc(k + 1, x, 0.95), [x, 1.9, 0.75]], [o, 0, 0]);
      for (const x of [-0.02, 2.22]) for (let k = 0; k < n; k++) beam(t, arc(k, x), arc(k + 1, x), 0.09, WOOD_D);
      for (const s of [-1, 1]) beam(t, [-0.05, 1.97, 0.75 + s * 0.81], [2.25, 1.97, 0.75 + s * 0.81], 0.1, WOOD_D);
    },
    body(t) {
      const [x0, x1, z0, z1] = [0.14, 2.06, 0.12, 1.42];
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      // Closed back and ends, the long side open from the counter up.
      painted(boxFaces(t, x1 - x0, 1.52, 0.07, TEAL, mx, 0.46, z0, [4, 5]), 'planks');
      for (const x of [x0, x1]) painted(boxFaces(t, 0.07, 1.52, z1 - z0, TEAL, x, 0.46, mz, [0, 1]), 'planks');
      painted(boxFaces(t, x1 - x0, 0.42, 0.08, TEAL, mx, 0.46, z1, [4, 5]), 'planks');
      for (const x of [x0, x1]) for (const z of [z0, z1]) stick(t, 0.13, 1.52, 0.13, WOOD_D, x, 0.44, z);
      block(t, x1 - x0 + 0.1, 0.1, z1 - z0 + 0.1, WOOD_D, mx, 0.38, mz);
      block(t, x1 - x0 + 0.16, 0.09, 0.4, WOOD_L, mx, 0.86, z1 + 0.06);
      plate(t, x1 - x0, 0.98, TEAL_D, mx, 0.9, z0 + 0.05);
      // The cabinet: a pale pane behind, four posts, a red cap, the claw over the toys.
      const cx = mx;
      const pane = shade('#d6e3ea');
      block(t, 1.3, 0.08, 0.72, RED, cx, 0.95, 1.1);
      plate(t, 1.22, 0.9, pane, cx, 1.0, 0.78);
      for (const s of [-1, 1]) for (const z of [0.8, 1.42]) stick(t, 0.07, 0.84, 0.07, BRASS, cx + s * 0.61, 1.0, z);
      block(t, 1.3, 0.1, 0.72, RED, cx, 1.82, 1.1);
      stick(t, 0.05, 0.3, 0.05, IRON, cx + 0.05, 1.54, 1.2);
      block(t, 0.2, 0.08, 0.16, IRON, cx + 0.05, 1.48, 1.2);
      for (const s of [-1, 1]) beam(t, [cx + 0.05 + s * 0.08, 1.5, 1.2], [cx + 0.05 + s * 0.15, 1.3, 1.2], 0.05, IRON);
      for (const [x, z, c, r] of [[-0.4, 1.2, shade('#b98a62'), 0.17], [0.0, 1.12, shade('#e9dccb'), 0.16], [0.4, 1.2, shade('#8aa06a'), 0.17], [0.2, 0.98, shade('#c77f86'), 0.15]] as const) {
        lump(t, r, c, cx + x, 1.02 + r * 0.7, z);
        for (const s of [-1, 1]) lump(t, r * 0.38, c, cx + x + s * r * 0.62, 1.02 + r * 1.55, z);
      }
      // Two big wheels in front, two behind, the shaft on its prop.
      for (const x of [0.5, 1.7]) {
        bigWheel(t, x, z1 + 0.22, 0.42, true);
        bigWheel(t, x, z0 - 0.02, 0.42, false);
      }
      for (const z of [0.5, 1.05]) beam(t, [0.1, 0.42, z], [-0.28, 0.2, z], 0.08, WOOD);
      lampOf(t, 'odd_shelf', 1.2);
      beam(t, [0.1, 1.95, 1.4], [0.02, 1.95, 1.7], 0.05, IRON);
    },
    snow(t) {
      const n = 4;
      const rows = Array.from({ length: n + 1 }, (_, k) => {
        const a = (0.2 + (0.6 * k) / n) * Math.PI;
        return [0.0, 0.75, 1.5, 2.2].map((x, i) => [x, 2.03 + Math.sin(a) * 0.6, 0.75 + Math.cos(a) * 0.8 * (k % n === 0 ? 1 + (i % 2) * 0.14 : 1)] as V3);
      });
      skin(t, rows, () => SNOW, [1.1, 1.5, 0.75]);
    },
  },
  /** Tilly: one long low table under white linen, one tidy pyramid of brown parcels. */
  parcel_counter: {
    tall: 1.1,
    top() {},
    body(t) {
      const [x0, x1, z0, z1] = [0.2, 2.94, 0.36, 1.36];
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [z0 + 0.1, z1 - 0.1]) stick(t, 0.13, 0.5, 0.13, WOOD, x, 0, z);
      block(t, x1 - x0, 0.09, z1 - z0, CLOTH, mx, 0.55, mz);
      const edge: V3[] = [...steps(6, x0, x1).map((x) => [x, 0.56, z1 + 0.01] as V3), ...steps(3, z1, z0).slice(1).map((z) => [x1 + 0.01, 0.56, z] as V3), ...steps(6, x1, x0).slice(1).map((x) => [x, 0.56, z0 - 0.01] as V3), ...steps(3, z0, z1).slice(1).map((z) => [x0 - 0.01, 0.56, z] as V3)];
      lobes(t, edge, 0.3, (i) => (i % 2 ? CLOTH : CLOTH_D), [mx, 0, mz]);
      const y = 0.64;
      for (let i = 0; i < 4; i++) parcel(t, 0.5, 0.32, 0.46, 0.66 + i * 0.6, y, 1.04, [0.04, -0.05, 0.03, -0.03][i]);
      for (let i = 0; i < 3; i++) parcel(t, 0.52, 0.3, 0.34, 0.92 + i * 0.62, y, 0.58, 0);
      for (let i = 0; i < 3; i++) parcel(t, 0.48, 0.3, 0.46, 0.96 + i * 0.6, y + 0.32, 0.92, [-0.05, 0.04, 0.05][i]);
      for (let i = 0; i < 2; i++) parcel(t, 0.46, 0.28, 0.42, 1.26 + i * 0.6, y + 0.62, 0.88, [0.06, -0.08][i]);
      parcel(t, 0.42, 0.26, 0.38, 1.56, y + 0.9, 0.88, 0.2);
    },
    snow(t) {
      heap(t, 0.16, 0, 0.3, 0.3, 0.1);
      heap(t, 3.0, 0, 0.3, 0.22, 0.08);
    },
  },
  /** Morwen: the longest cloth of the market, blue and white, high on its posts; under and before it round tables only. */
  hook_kettle: {
    tall: 0.8,
    top(t) {
      const xs = steps(9, -0.1, 4.1);
      const sag = (x: number): number => -0.07 * Math.sin((((x + 0.1) / 4.2) * 2 * Math.PI) % Math.PI);
      const rows = pulled([[-0.12, 2.42], [0.3, 2.78], [1.05, 2.62], [1.82, 2.28]], xs, sag);
      const c = (i: number): Tone => (i % 2 ? CLOTH : BLUE);
      skin(t, rows, (_r, i) => c(i), [2, 1.4, 0.8]);
      for (const k of [0, 3]) lobes(t, rows[k]!, 0.26, c, [2, 1.4, 0.8]);
    },
    body(t) {
      for (const x of [0.2, 3.8]) {
        for (const [z, h] of [[0.26, 2.54], [1.68, 2.14]] as const) {
          chunk(t, 0.32, 0.18, 0.32, STONE, x, 0, z, 0.04);
          stick(t, 0.16, h - 0.1, 0.16, WOOD, x, 0.12, z);
        }
        beam(t, [x, 2.5, 0.26], [x, 2.1, 1.68], 0.1, WOOD_D);
      }
      for (const [z, y] of [[0.26, 2.52], [1.68, 2.12]] as const) beam(t, [0.1, y, z], [3.9, y, z], 0.11, WOOD_D);
      table(t, 1.02, 0.88, 0.66);
      table(t, 2.86, 0.9, 0.72, 0.72);
      table(t, 3.16, 2.34, 0.6, 0.6);
      table(t, 0.62, 2.3, 0.5, 0.56);
      stool(t, 2.36, 2.02, 0.38);
      lampOf(t, 'hook_kettle');
    },
    snow(t) {
      const xs = steps(6, 0.0, 4.0);
      skin(t, [xs.map((x, i) => [x, 2.6 + (i % 2) * 0.05, 0.06 + (i % 2) * 0.05] as V3), xs.map((x) => [x, 2.84, 0.32] as V3), xs.map((x, i) => [x, 2.72 - (i % 3) * 0.045, 0.72 + (i % 3) * 0.17] as V3)], () => SNOW, [2, 1.4, 0.5]);
    },
  },
  /** Ned: a bare wooden rack with six big lanterns. */
  tinker_rack: {
    tall: 2.1,
    top() {},
    body(t) {
      const z = 0.8;
      for (const x of [0.2, 2.1]) {
        chunk(t, 0.3, 0.2, 0.86, WOOD_D, x, 0, z, 0.05);
        stick(t, 0.17, 2.32, 0.17, WOOD, x, 0.14, z);
        for (const s of [-1, 1]) beam(t, [x, 0.72, z], [x, 0.14, z + s * 0.36], 0.1, WOOD);
        chunk(t, 0.24, 0.14, 0.24, WOOD_L, x, 2.44, z, 0.05);
      }
      for (const y of [2.22, 1.24, 0.34]) block(t, 2.24, 0.13, 0.13, WOOD_L, 1.15, y, z);
      for (const y of [2.22, 1.24]) for (const x of [0.6, 1.15, 1.7]) lantern(t, x, y, z, 1.85, IRON, 0.07);
    },
    snow(t) {
      block(t, 2.2, 0.06, 0.15, SNOW, 1.15, 2.35, 0.8);
      heap(t, 0.1, 0, 0.3, 0.26, 0.09);
    },
  },
  /** Hessa: three big plain rugs over a high rope between two poles, rolled ones on a low bench before them. */
  bolt_bobbin: {
    tall: 2,
    top() {},
    body(t) {
      const z = 0.34;
      for (const x of [0.14, 2.86]) {
        chunk(t, 0.36, 0.22, 0.36, STONE, x, 0, z, 0.05);
        stick(t, 0.17, 2.5, 0.17, WOOD, x, 0.16, z);
        chunk(t, 0.25, 0.14, 0.25, WOOD_L, x, 2.62, z, 0.05);
      }
      lying(t, 0.06, 2.9, WOOD_L, 1.5, 2.44, z, 'x', 6);
      rug(t, 0.3, 1.06, 0.5, 2.48, z, [[0.2, PLUM], [0.12, CLOTH], [0.32, PLUM], [0.12, CLOTH], [0.19, PLUM], [0.05, CLOTH]], 0.2);
      rug(t, 1.14, 1.92, 0.36, 2.48, z, [[0.42, CRIMSON], [0.16, CLOTH], [0.37, CRIMSON], [0.05, CLOTH]], 2.1);
      rug(t, 2.0, 2.7, 0.58, 2.48, z, [[0.12, CLOTH], [0.3, PLUM], [0.24, CRIMSON], [0.29, PLUM], [0.05, CLOTH]], 3.7);
      for (const x of [0.42, 1.42]) block(t, 0.12, 0.26, 0.56, WOOD_D, x, 0, 1.3);
      block(t, 1.4, 0.09, 0.66, WOOD_L, 0.92, 0.26, 1.3);
      bolt(t, 0.92, 0.35, 1.13, 1.16, 0.155, CRIMSON);
      bolt(t, 0.92, 0.35, 1.45, 1.16, 0.155, PLUM);
      bolt(t, 0.92, 0.62, 1.29, 1.1, 0.15, CLOTH_D);
    },
    snow(t) {
      for (const x of [0.14, 2.86]) plate(t, 0.18, 0.18, SNOW, x, 2.775, 0.34, 'y');
      heap(t, 0.2, 0, 0.86, 0.26, 0.09);
    },
  },
};

/** All of a stall that stands under its roof. */
export const buildStallBody = (t: T, id: StallId): void => STALL_MODELS[id].body(t);
export const buildStallTop = (t: T, id: StallId): void => STALL_MODELS[id].top(t);
/** A stall, whole (stallBake.ts bakes it for the game). */
export function buildStall(t: T, id: StallId): void {
  buildStallBody(t, id);
  buildStallTop(t, id);
}

/** WREN, the Midwinter seller (squareFestival3d.ts): the tiniest place, one doll wide: a steep fir-green point, a few coloured lights, red gifts. */
export function giftHut(t: T, lights: readonly THREE.Material[], snow: boolean): void {
  const [cx, cz] = [1.3, 0.9];
  const FIR = shade('#3d7a4c');
  const FIR_D = shade('#326541');
  const tip: V3 = [cx, 3.0, cz];
  const at = (r: number, y: number, k: number): V3 => [cx + [1, 1, -1, -1][k % 4]! * r, y, cz + [-1, 1, 1, -1][k % 4]! * r];
  for (let k = 0; k < 4; k++) {
    stick(t, 0.13, 1.75, 0.13, WOOD, at(0.5, 0, k)[0], 0, at(0.5, 0, k)[2]);
    const out: V3 = [[1, 0, -1, 0][k]!, 0.5, [0, 1, 0, -1][k]!];
    painted(poly(t, k % 2 ? FIR : FIR_D, [at(0.76, 1.78, k), at(0.76, 1.78, k + 1), at(0.3, 2.42, k + 1), at(0.3, 2.42, k)], out), 'tiles');
    painted(poly(t, k % 2 ? FIR : FIR_D, [at(0.3, 2.42, k), at(0.3, 2.42, k + 1), tip], out), 'tiles');
    beam(t, at(0.77, 1.76, k), at(0.77, 1.76, k + 1), 0.09, WOOD_L);
    for (let i = 0; i < 3; i++) {
      const [a, b] = [at(0.79, 1.62, k), at(0.79, 1.62, k + 1)];
      const u = (i + 0.5) / 3;
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), lights[(k * 3 + i) % lights.length]!);
      m.position.set(a[0] + (b[0] - a[0]) * u, 1.62 - (i === 1 ? 0.05 : 0), a[2] + (b[2] - a[2]) * u);
      t.add(m);
    }
    if (snow) poly(t, SNOW, [at(0.62, 2.03, k), at(0.6, 2.06, k + 1), [tip[0], 3.06, tip[2]]], out);
  }
  painted(boxFaces(t, 1.02, 0.66, 0.9, WOOD, cx, 0, cz, [0, 1, 4, 5]), 'planks');
  block(t, 1.24, 0.1, 1.14, WOOD_L, cx, 0.66, cz);
  const gift = (w: number, h: number, x: number, y: number, z: number, c: Tone): void => {
    block(t, w, h, w * 0.9, c, x, y, z);
    boxFaces(t, w * 0.2, h + 0.01, w * 0.9 + 0.02, CLOTH, x, y, z, [2, 4, 5]);
    boxFaces(t, w + 0.02, h + 0.01, w * 0.2, CLOTH, x, y, z, [0, 1, 2]);
  };
  gift(0.42, 0.36, cx - 0.26, 0.76, cz + 0.22, RED);
  gift(0.34, 0.28, cx + 0.26, 0.76, cz + 0.28, CRIMSON);
  gift(0.38, 0.32, cx + 0.2, 0.76, cz - 0.24, RED);
  gift(0.44, 0.38, 0.5, 0, 1.62, RED);
}
/** Its seller's spot and height for a tap (the festival stall's frame). */
export const GIFT_HUT = { stand: { x: 2.5, z: 1.45 }, box: { x0: 0.5, x1: 2.1, z0: 0.1, z1: 1.9, h: 2.4 } } as const;
