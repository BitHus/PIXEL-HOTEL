// ELEVEN STALLS FROM ELEVEN SHEETS (24 Dec, Desktop/Bladen/v2-kraam.png and kraam-<id>.png): each stall has its own roof outline and a few big
// goods of its own trade; the frame they share is stallKit3d.ts. Taken from the sheets: the outline, the roof, the two or three goods that
// read at phone distance. Left out on purpose: the orange cast, small clutter, and what makes no sense on a counter (a chair, a table).
// Finished on all sides: the stock bench at the back shows the same trade from behind. Looks only: nothing is sold from these pieces.
import * as THREE from 'three';
import { barGeometry, metalMaterial } from '../models/metals3d.ts';
import { STALL_W, type StallId } from '@pixel-hotel/shared';
import { painted } from '../nature/paint3d.ts';
import { tileTone } from './roofTone.ts';
import { boxFaces, disc, plate, poly, tube, type Tone } from './townPieces3d.ts';
import { ANVIL, FIRE, MOUTH } from './stallMarks.ts';
import { roofLook, type RoofLook } from './stallRoofs3d.ts';
import {
  beam, BENCH_TOP, block, BRASS, BURLAP, chunk, CLAY, CLAY_D, CLOTH, CLOTH_D, COUNTER_TOP as TOP, crate, DARK, frame, GLASS, hoop, IRON, lantern, LEAF, LEAF_D, lid, lobes, lump, lying,
  PAPER, POST_LAMP, postLantern, round, shade, signArm, skin, stick, STONE, STONE_D, STONE_L, WOOD, WOOD_D, WOOD_L, type T, type V3,
} from './stallKit3d.ts';

export interface StallModel extends RoofLook {
  /** Everything but the roof: frame, counter, goods, stock bench and what stands in the yard column. */
  body(t: T): void;
  build(t: T): void;
}

const W = STALL_W;
const MID: V3 = [1.5, 1.6, 0.6];
/** Where every roof ends in front: far enough back to look under it at the seller's face from 30 degrees. */
const EDGE = 1.48;
const badge = (y = 2.2, back = -0.3): Pick<RoofLook, 'back'> => ({
  back: { y: y + 0.12, z: back - 0.05 },
});
const steps = (n: number, a: number, b: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** A closed ring round (cx, cz); `sq` pushes it out toward the corners (0 = an oval, 0.3 = nearly a rectangle). */
const ring = (n: number, cx: number, cz: number, rx: number, rz: number, y: number | ((a: number) => number), sq = 0): V3[] =>
  Array.from({ length: n + 1 }, (_, k) => {
    const a = (((k % n) + 0.5) / n) * Math.PI * 2;
    const f = 1 + sq * Math.sin(2 * a) ** 2;
    return [cx + Math.sin(a) * rx * f, typeof y === 'number' ? y : y(a), cz + Math.cos(a) * rz * f] as V3;
  });
/** A profile (z, y) pulled along x; `sag` lowers the middle. */
const pulled = (profile: readonly (readonly [number, number])[], xs: readonly number[], dy: (x: number) => number = () => 0): V3[][] => profile.map(([z, y]) => xs.map((x) => [x, y + dy(x), z] as V3));

/** The height of a roof whose profile (z, y) is pulled along x. */
const onProfile = (prof: readonly (readonly [number, number])[], dy: (x: number) => number = () => 0) => (x: number, z: number): number => {
  const i = Math.max(1, Math.min(prof.length - 1, prof.findIndex(([q]) => q >= z)));
  const [a, b] = [prof[i - 1]!, prof[i]!];
  return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]) + dy(x);
};
/** Midwinter: a soft strip of snow along a ridge (at zr), its two lower edges uneven; it lies ON the roof it is given. */
function snowRidge(t: T, x0: number, x1: number, zr: number, top: number, roof: (x: number, z: number) => number, reach = 0.3): void {
  const n = 6;
  const xs = steps(n, x0, x1);
  const low = (s: number): V3[] => xs.map((x, i) => {
    const z = zr + s * reach * [0.72, 1, 0.62, 0.9, 1.12][(i * 2 + (s > 0 ? 1 : 0)) % 5]!;
    return [x, roof(x, z) + 0.035, z];
  });
  skin(t, [low(-1), xs.map((x, i) => [x, Math.max(roof(x, zr), top) + (i === 0 || i === n ? 0.02 : 0.06), zr]), low(1)], () => SNOW, [1.5, 0, zr]);
}
/** Snow on ONE slope from its top edge (z0, y0) down, `steep` = how far it falls a step. */
function snowSlope(t: T, x0: number, x1: number, z0: number, y0: number, s: 1 | -1, steep: number, reach = 0.3): void {
  const xs = steps(4, x0, x1);
  const lo = xs.map((x, i) => {
    const d = reach * [0.7, 1, 0.6, 1.1][(i + (s > 0 ? 1 : 0)) % 4]!;
    return [x, y0 - d * steep + 0.035, z0 + s * d] as V3;
  });
  skin(t, [xs.map((x) => [x, y0 + 0.035, z0] as V3), lo], () => SNOW, [1.5, 0, z0 - s]);
}
const GREEN = shade('#587c4a');
const RED = shade('#9a4240');
const VAT = shade('#b8763f');
const VAT_D = shade('#a56736');
const PLUM = shade('#6b4560');
const PLUM_D = shade('#573850');
const NAVY = shade('#3c5478');
const FORGE = shade('#8f9399');
const FORGE_L = shade('#b5b2ae');
const FORGE_M = shade('#9da1a6');
const FORGE_D = shade('#7f838b');
const ANVIL_TOP = shade('#8f949e');
const STONE_PALE = shade('#a7a5a4');
const HOLLOW = shade('#2c1b19');
const LEATHER = shade('#7c3b3f');
const BRICK = shade('#b0583f');
const STEEL = shade('#a0a8b8');
const EMBER = shade('#f07a2c', 0.6);
const FLAME = shade('#ffd06a', 0.6);
const COAL_HOT = shade('#c8432a');
const TEAL = shade('#4b827a');
const TEAL_D = shade('#3e6e68');
const GOLD = shade('#c29a4c');
const GOLD_D = shade('#99743a');
const SKY = shade('#6a93ab');
const SKY_D = shade('#577f98');
const RUST_D = shade('#975233');
const ROSE = shade('#a5645c');
const ROSE_D = shade('#8a4a48');
const SNOW = shade('#ffffff');

// ---- goods used by more than one stall ----

/** An open sack with a heap of seeds in it. */
function sack(t: T, x: number, y: number, z: number, seeds: Tone, s = 1): void {
  tube(t, 0.22 * s, 0.25 * s, 0.26 * s, BURLAP, x, y, z, 7);
  tube(t, 0.21 * s, 0.25 * s, 0.08 * s, CLOTH_D, x, y + 0.23 * s, z, 7);
  round(t, 0.08 * s, 0.2 * s, 0.09 * s, seeds, x, y + 0.29 * s, z, 7);
}
/** A parcel with a cream ribbon crosswise. */
function parcel(t: T, w: number, h: number, d: number, x: number, y: number, z: number, paper: Tone = PAPER, turn = 0): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  block(g, w, h, d, paper, 0, 0, 0);
  block(g, 0.05, h + 0.008, d + 0.016, CLOTH, 0, 0, 0);
  block(g, w + 0.016, h + 0.008, 0.05, CLOTH, 0, 0, 0);
  t.add(g);
}
/** Sides of what must read as round next to a doll (27 Dec: eight looked like a nut). */
const CASK_N = 12;
/** A cask standing up with two iron hoops. */
function cask(t: T, x: number, y: number, z: number, r: number, h: number): void {
  tube(t, r * 1.06, r * 0.94, h / 2, WOOD, x, y, z, CASK_N);
  tube(t, r * 0.94, r * 1.06, h / 2, WOOD, x, y + h / 2, z, CASK_N);
  lid(t, r * 0.93, WOOD_L, x, y + h, z, CASK_N);
  for (const k of [0.14, 0.72]) tube(t, r * 1.08, r * 1.08, h * 0.12, IRON, x, y + h * k, z, CASK_N);
}
/** A brass tap: a stem, a spout and a cross handle, its spout to the front. */
function tap(t: T, x: number, y: number, z: number, s = 1): void {
  stick(t, 0.08 * s, 0.3 * s, 0.08 * s, BRASS, x, y, z);
  block(t, 0.09 * s, 0.09 * s, 0.26 * s, BRASS, x, y + 0.22 * s, z + 0.08 * s);
  stick(t, 0.07 * s, 0.1 * s, 0.07 * s, BRASS, x, y + 0.13 * s, z + 0.18 * s);
  block(t, 0.24 * s, 0.06 * s, 0.07 * s, BRASS, x, y + 0.34 * s, z);
}
/** A wide-brimmed hat lying on y. */
function hat(t: T, x: number, y: number, z: number, felt: Tone, band: Tone, s = 1): void {
  round(t, 0.2 * s, 0.24 * s, 0.035, felt, x, y, z, 8);
  round(t, 0.1 * s, 0.13 * s, 0.15 * s, felt, x, y + 0.035, z, 7);
  tube(t, 0.137 * s, 0.137 * s, 0.045, band, x, y + 0.04, z, 7);
}
/** A mug with a handle. */
function mug(t: T, x: number, y: number, z: number, c: Tone, s = 1): void {
  tube(t, 0.085 * s, 0.085 * s, 0.19 * s, c, x, y, z, 7);
  lid(t, 0.084 * s, CLOTH, x, y + 0.17 * s, z, 7);
  stick(t, 0.05 * s, 0.11 * s, 0.035 * s, c, x + 0.11 * s, y + 0.04 * s, z);
}
/** A folded pile of cloth. */
function folded(t: T, x: number, y: number, z: number, tones: readonly Tone[], w = 0.46): void {
  tones.forEach((c, i) => block(t, w - (i % 2) * 0.04, 0.085, 0.36 - (i % 2) * 0.03, c, x, y + i * 0.085, z));
}
/** A roll of cloth lying front to back; its wound end looks to the front (1) or the back (-1), where you stand. */
function roll(t: T, x: number, y: number, z: number, c: Tone, side: 1 | -1, r = 0.15): void {
  lying(t, r, 0.44, c, x, y + r, z, 'z', 12);
  lid(t, r * 0.62, CLOTH, x, y + r, z + side * 0.226, 9).rotation.x = (side * Math.PI) / 2;
  lid(t, r * 0.3, c, x, y + r, z + side * 0.232, 7).rotation.x = (side * Math.PI) / 2;
}

const GABLE_RISE = 3.02;
/** Two slopes over a ridge along x with a timber truss in both open ends. */
function truss(t: T, rise: number, x0: number, x1: number, zr: number): void {
  for (const x of [x0, x1]) {
    beam(t, [x, 2.2, -0.2], [x, rise - 0.04, zr], 0.11, WOOD);
    beam(t, [x, 2.2, EDGE - 0.1], [x, rise - 0.04, zr], 0.11, WOOD);
    stick(t, 0.12, rise - 2.2, 0.12, WOOD_L, x, 2.14, zr);
  }
}

/** THE SMITH'S HEARTH (27 Dec, sheet Bladen/smidshaard.png): a plinth, a thick slab, a beehive of stone that runs into a square neck, an iron collar, the brick
 * chimney; in front a deep mouth under an arch of pale wedges, with a heap of coals; on the back bench the bellows. The same shape stands stone by stone in the
 * close look (art-src/blender/build_forge.py) and closes round this one: every size here is a hair smaller. */
function hearth(t: T): void {
  const [fx, fz] = [FIRE.x, 0.88];
  painted(chunk(t, 0.79, 0.71, 0.86, FORGE_D, fx, 0, fz, 0.02, 0.012), 'stone');
  chunk(t, 0.93, 0.125, 1.05, FORGE_L, fx, 0.7, fz + 0.035, 0.035);
  // The beehive: twelve sides, open where the mouth is.
  const p = (a: number, r: number, y: number, sq: number): V3 => {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const k = r * (Math.abs(s) ** sq + Math.abs(c) ** sq) ** (-1 / sq);
    return [fx + s * k, y, fz + c * k];
  };
  // Each patch a stone of its own tone (a painted pattern smears into stripes on a bent wall).
  const stones = (r: number, c: number): Tone => [FORGE, FORGE_D, FORGE_M][(r * 2 + c + (c >> 2)) % 3]!;
  const row = (r: number, y: number, sq: number, half = 0, n = 12): V3[] => steps(n, half, Math.PI * 2 - half).map((a) => p(a, r, y, sq));
  skin(t, [row(0.428, 0.82, 2.5, 0.7, 10), row(0.425, 1.13, 2.3, 0.62, 10), row(0.355, 1.33, 2.4, 0.3, 10)], stones, [fx, 1, fz]);
  skin(t, [row(0.36, 1.32, 2.4), row(0.245, 1.48, 3.4), row(0.205, 1.62, 6)], (r, c) => stones(r + 1, c), [fx, 1.2, fz]);
  block(t, 0.49, 0.105, 0.5, IRON, fx, 1.612, fz);
  painted(stick(t, 0.42, 1.7, 0.42, BRICK, fx, 1.71, fz), 'brick');
  chunk(t, 0.56, 0.17, 0.56, FORGE_L, fx, 3.4, fz, 0.05);
  lid(t, 0.15, DARK, fx, 3.576, fz, 6);
  // The mouth: a stone on each side and five wedges, their inner faces running back into the dark.
  const [y0, foot, ri, ro] = [FIRE.y, FIRE.y + 0.15, 0.285, 0.385];
  const q = (k: number, r: number, z: number): V3 => [fx - Math.cos((k / 5) * Math.PI) * r, foot + Math.sin((k / 5) * Math.PI) * r, z];
  const [z1, z2] = [MOUTH, MOUTH - 0.3];
  const row2 = (r: number, z: number): V3[] => [[fx - r, y0 - 0.01, z], ...steps(5, 0, 5).map((k) => q(k, r, z)), [fx + r, y0 - 0.01, z]];
  const [front, rim, back] = [row2(ri, z1), row2(ro, z1), row2(ro, z2)];
  for (let i = 0; i < 7; i++) {
    const c = i % 2 ? FORGE_L : STONE_PALE;
    poly(t, c, [front[i]!, front[i + 1]!, rim[i + 1]!, rim[i]!], [0, 0, 1]);
    const out: V3 = [rim[i]![0] + rim[i + 1]![0] - 2 * fx, i === 0 || i === 6 ? 0 : 0.4, 0];
    poly(t, c, [rim[i]!, rim[i + 1]!, back[i + 1]!, back[i]!], out);
    // Its inside: soot, seen from below the crown.
    const [a, b] = [row2(ri, 0.83)[i]!, row2(ri, 0.83)[i + 1]!];
    poly(t, HOLLOW, [front[i]!, front[i + 1]!, b, a], [-out[0], -out[1], 0]);
  }
  poly(t, HOLLOW, [[fx - ri, y0, 0.83], [fx + ri, y0, 0.83], [fx + ri, foot + 0.12, 0.83], [fx - ri, foot + 0.12, 0.83]], [0, 0, 1]);
  poly(t, HOLLOW, [[fx - ri, foot + 0.12, 0.83], [fx + ri, foot + 0.12, 0.83], [fx + 0.12, foot + ri, 0.83], [fx - 0.12, foot + ri, 0.83]], [0, 0, 1]);
  poly(t, HOLLOW, [[fx - ri, y0, 0.83], [fx + ri, y0, 0.83], [fx + ri, y0, z1 - 0.03], [fx - ri, y0, z1 - 0.03]], [0, 1, 0]);
  // The heap of coals, hot in the middle, and three tongues of fire on it (stalls3d.ts lets them flicker).
  for (const [x, z, r, c] of [[-0.15, 0.04, 0.07, DARK], [0.15, 0.03, 0.07, DARK], [0.01, 0.09, 0.085, COAL_HOT]] as const) lump(t, r, c, fx + x, y0 + 0.018, FIRE.z + z, 0.7);
  const tongue = (x: number, w: number, h: number, z: number, c: Tone): void => {
    const v = (dx: number, up: number): V3 => [x + dx * w, y0 + 0.03 + up * h, z];
    poly(t, c, [v(-0.6, 0), v(0.6, 0), v(1, 0.34), v(-1, 0.34)], [0, 0, 1]);
    poly(t, c, [v(-1, 0.34), v(1, 0.34), v(0.12, 1)], [0, 0, 1]);
  };
  tongue(fx - 0.13, 0.08, 0.23, FIRE.z + 0.004, EMBER);
  tongue(fx + 0.13, 0.08, 0.25, FIRE.z + 0.004, EMBER);
  tongue(fx, 0.12, 0.35, FIRE.z + 0.008, EMBER);
  tongue(fx, 0.07, 0.22, FIRE.z + 0.014, FLAME);
  // The bellows: two pear-shaped boards, red leather between, the nozzle in the hearth's side, on a block on the bench.
  const b = new THREE.Group();
  b.position.set(1.33, 0.98, 0.223);
  b.rotation.y = -0.41;
  t.add(b);
  const pear: [number, number][] = [[0.12, -0.05], [0.12, 0.05], [0.22, 0.135], [0.34, 0.14], [0.6, 0.04], [0.6, -0.04], [0.34, -0.14], [0.22, -0.135], [0.12, -0.05]];
  const edge = (y: number, k: number): V3[] => pear.map(([x, z]) => [x, y, z * k]);
  skin(b, [edge(-0.075, 0.86), edge(0.075, 1)], () => LEATHER, [0.33, 0, 0]);
  const rim2 = edge(0.075, 1.04);
  const top = edge(0.104, 1.04);
  skin(b, [rim2, top], () => WOOD, [0.33, 0.09, 0]);
  skin(b, [[top[0]!, top[7]!, top[6]!, top[5]!], [top[1]!, top[2]!, top[3]!, top[4]!]], () => WOOD_L, [0.33, 0, 0]);
  block(b, 0.2, 0.045, 0.045, WOOD_L, 0.05, 0.08, 0);
  const pipe = tube(b, 0.032, 0.05, 0.28, IRON, 0, 0, 0, 4);
  pipe.rotation.z = -Math.PI / 2;
  pipe.position.set(0.71, 0, 0);
  stick(b, 0.24, 0.29, 0.18, WOOD_D, 0.33, -0.36, 0);
}

export const STALL_MODELS: Readonly<Record<StallId, StallModel>> = {
  /** A green and cream cloth hung over a log, sagging in the middle, round lobes. */
  seed_barrow: {
    ...badge(),
    build(t) {
      const xs = steps(7, -0.18, W + 0.18);
      const sag = (x: number): number => -0.15 * (1 - ((x - 1.5) / 1.68) ** 2);
      const rows = pulled([[-0.3, 2.34], [0.0, 2.6], [0.42, 3.04], [0.85, 2.66], [EDGE, 2.38]], xs, sag);
      const c = (i: number): Tone => (i % 2 ? CLOTH : tileTone('moss'));
      skin(t, rows, (_r, i) => c(i), MID);
      lobes(t, rows[0]!, 0.24, c, MID);
      lobes(t, rows[4]!, 0.24, c, MID);
      lying(t, 0.12, W + 0.72, WOOD, 1.5, 2.95, 0.42, 'x', 8, WOOD_L);
      for (const x of [0.14, 2.86]) stick(t, 0.17, 0.72, 0.17, WOOD, x, 2.2, 0.42);
    },
    body(t) {
      frame(t);
      // Left: a chest of seed drawers with three seedlings on top.
      block(t, 0.74, 0.4, 0.4, WOOD, 0.62, TOP, 1.46);
      for (const x of [0.44, 0.8]) for (const y of [0.05, 0.22]) {
        plate(t, 0.31, 0.14, WOOD_L, x, TOP + y, 1.664);
        plate(t, 0.06, 0.06, BRASS, x, TOP + y + 0.04, 1.67);
      }
      block(t, 0.66, 0.05, 0.32, DARK, 0.62, TOP + 0.4, 1.46);
      for (const x of [0.4, 0.62, 0.84]) sprout(t, x, TOP + 0.45, 1.46, 1);
      sack(t, 1.34, TOP, 1.53, CLOTH);
      sack(t, 1.88, TOP, 1.55, DARK);
      sack(t, 2.42, TOP, 1.53, GOLD);
      // The scale under the front beam.
      stick(t, 0.035, 0.22, 0.035, BRASS, 2.42, 1.92, 1.3);
      block(t, 0.62, 0.05, 0.05, BRASS, 2.42, 1.88, 1.3);
      for (const s of [-1, 1]) {
        for (const d of [-1, 1]) beam(t, [2.42 + s * 0.28, 1.88, 1.3], [2.42 + s * 0.28 + d * 0.11, 1.62, 1.3], 0.016, BRASS);
        round(t, 0.14, 0.07, 0.06, BRASS, 2.42 + s * 0.28, 1.57, 1.3, 7);
      }
      // Behind: a tray of seedlings and two tied sacks.
      block(t, 0.9, 0.16, 0.36, WOOD, 0.78, BENCH_TOP, 0.14);
      block(t, 0.84, 0.02, 0.3, DARK, 0.78, BENCH_TOP + 0.15, 0.14);
      for (const x of [0.5, 0.78, 1.06]) sprout(t, x, BENCH_TOP + 0.16, 0.14, 1);
      for (const [x, k] of [[1.78, GREEN], [2.32, RED]] as const) {
        round(t, 0.16, 0.25, 0.36, BURLAP, x, BENCH_TOP, 0.14, 7);
        round(t, 0.15, 0.09, 0.12, k, x, BENCH_TOP + 0.35, 0.14, 7);
      }
      // The yard: a crate of clay pots.
      crate(t, 0.72, 0.42, 0.62, -0.48, 0, 1.4);
      for (const [x, z, s] of [[-0.62, 1.28, 1.15], [-0.33, 1.52, 0.95]] as const) {
        round(t, 0.13 * s, 0.09 * s, 0.24 * s, CLAY, x, 0.36, z, 7);
        round(t, 0.16 * s, 0.16 * s, 0.07 * s, CLAY, x, 0.36 + 0.22 * s, z, 7);
        lid(t, 0.11 * s, CLAY_D, x, 0.366 + 0.29 * s, z, 7);
      }
      round(t, 0.2, 0.15, 0.32, CLAY, -0.5, 0, 0.62, 7);
      round(t, 0.24, 0.24, 0.09, CLAY, -0.5, 0.3, 0.62, 7);
      lid(t, 0.19, DARK, -0.5, 0.396, 0.62, 7);
      sprout(t, -0.5, 0.39, 0.62, 1.7);
      postLantern(t);
    },
    snow(t) {
      snowRidge(t, 0.05, 2.95, 0.42, 3.24, onProfile([[-0.3, 2.34], [0.0, 2.6], [0.42, 3.04], [0.85, 2.66], [EDGE, 2.38]], (x) => -0.15 * (1 - ((x - 1.5) / 1.68) ** 2)));
    },
  },
  /** A red board roof with a saw blade for a ridge. */
  plank_peg: {
    ...badge(),
    build(t) {
      const xs = steps(9, -0.2, W + 0.2);
      const tone = (_r: number, i: number): Tone => tileTone('brown', i % 2 ? 0 : 0.14);
      const slopes: V3[][] = pulled([[-0.32, 2.2], [0.55, GABLE_RISE + 0.1], [EDGE + 0.05, 2.2]], xs);
      for (const k of [0, 1]) skin(t, [slopes[k]!, slopes[k + 1]!], tone, MID, 'planks');
      for (const k of [0, 2]) lobes(t, slopes[k]!, 0.09, (i) => tone(0, i + 1), MID, true);
      for (const x of [-0.2, W + 0.2]) for (const [z, y] of [[-0.32, 2.2], [EDGE + 0.05, 2.2]] as const) beam(t, [x, y - 0.04, z], [x, GABLE_RISE + 0.07, 0.55], 0.14, WOOD_L, 0.1);
      truss(t, GABLE_RISE, 0.14, 2.86, 0.55);
      // The saw teeth: straight up, then a long slant.
      block(t, W + 0.5, 0.1, 0.14, WOOD_L, 1.5, GABLE_RISE + 0.06, 0.55);
      for (let i = 0; i < 6; i++) {
        const x = 0 + i * 0.52;
        const y = GABLE_RISE + 0.15;
        for (const s of [-1, 1]) poly(t, WOOD_L, [[x, y, 0.55 + s * 0.06], [x + 0.5, y, 0.55 + s * 0.06], [x, y + 0.27, 0.55 + s * 0.06]], [0, 0, s]);
        poly(t, WOOD_L, [[x, y + 0.27, 0.49], [x, y + 0.27, 0.61], [x + 0.5, y, 0.61], [x + 0.5, y, 0.49]], [0.5, 1, 0]);
        poly(t, WOOD, [[x, y + 0.27, 0.49], [x, y + 0.27, 0.61], [x, y, 0.61], [x, y, 0.49]], [-1, 0, 0]);
      }
    },
    body(t) {
      frame(t);
      // A work bench: a thick board, a vice, a plane with two curls of wood.
      block(t, 1.24, 0.12, 0.6, WOOD, 2.18, TOP, 1.54);
      block(t, 0.24, 0.26, 0.14, WOOD_D, 2.6, TOP - 0.16, 1.92);
      lying(t, 0.035, 0.3, WOOD_L, 2.66, TOP - 0.02, 2.0, 'x', 5);
      block(t, 0.46, 0.14, 0.19, RED, 2.12, TOP + 0.11, 1.52);
      beam(t, [2.1, TOP + 0.2, 1.52], [2.02, TOP + 0.42, 1.52], 0.05, STONE_L, 0.12);
      lump(t, 0.07, WOOD_D, 2.27, TOP + 0.28, 1.52);
      tube(t, 0.08, 0.08, 0.1, WOOD_L, 1.76, TOP + 0.1, 1.62, 6);
      // Left: a low rack of standing boards, every one its own length and wood.
      for (const x of [0.3, 1.02]) block(t, 0.1, 0.4, 0.36, WOOD, x, TOP, 1.5);
      for (const z of [1.36, 1.64]) block(t, 0.66, 0.1, 0.06, WOOD_L, 0.66, TOP + 0.2, z);
      ([[0.42, 0.56, WOOD_L, 0.05], [0.57, 0.72, PAPER, 0.03], [0.73, 0.5, WOOD, -0.04], [0.88, 0.64, WOOD_L, -0.06]] as const).forEach(([x, h, c, a]) => {
        block(t, 0.12, h, 0.2, c, x, TOP, 1.5).rotation.z = a;
      });
      // Behind: a stack of planks and a hand saw on it.
      for (let i = 0; i < 4; i++) block(t, 2.1 - (i % 3) * 0.22, 0.09, 0.42 - (i % 2) * 0.05, i % 2 ? WOOD_L : PAPER, 1.45 + ((i % 3) - 1) * 0.08, BENCH_TOP + i * 0.095, 0.14);
      const saw = block(t, 0.62, 0.16, 0.025, STONE_L, 1.2, BENCH_TOP + 0.4, 0.14);
      saw.rotation.z = 0.12;
      block(t, 0.15, 0.2, 0.06, RED, 1.56, BENCH_TOP + 0.42, 0.14);
      // The yard: a chair and a stool on the ground, boards leaning on the post.
      const cx = 3.5;
      const cz = 1.42;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) stick(t, 0.09, sz < 0 ? 1.0 : 0.42, 0.09, WOOD_L, cx + sx * 0.23, 0, cz + sz * 0.22);
      block(t, 0.58, 0.08, 0.56, WOOD, cx, 0.42, cz);
      block(t, 0.56, 0.15, 0.08, WOOD, cx, 0.88, cz - 0.22);
      for (const s of [-1, 0, 1]) stick(t, 0.07, 0.4, 0.04, WOOD_L, cx + s * 0.13, 0.5, cz - 0.22);
      for (let i = 0; i < 4; i++) beam(t, [3.2 + i * 0.19, 0, 0.62], [3.14 + i * 0.17, 1.5 + (i % 2) * 0.24, 0.22], 0.06, i % 2 ? WOOD_L : PAPER, 0.17);
      postLantern(t);
    },
    snow(t) {
      // Between the saw teeth and the boards, on both slopes.
      for (const s of [-1, 1] as const) snowSlope(t, 0, W, 0.55, 3.17, s, 0.95);
    },
  },
  /** Half a giant barrel lying over the stall, three iron hoops round it. */
  hoop_stave: {
    ...badge(2.24, -0.36),
    build(t) {
      const xs = [-0.32, 0.5, 1.5, 2.5, W + 0.32];
      const R = (x: number): number => 0.98 - 0.2 * ((x - 1.5) / 1.82) ** 2;
      const n = 8;
      const arc = (x: number, k: number, f = 1): V3 => {
        const a = (k / n) * Math.PI;
        return [x, 2.18 + Math.sin(a) * R(x) * f * 1.06, 0.6 + Math.cos(a) * R(x) * f];
      };
      const rows = Array.from({ length: n + 1 }, (_, k) => xs.map((x) => arc(x, k)));
      for (let k = 0; k < n; k++) skin(t, [rows[k]!, rows[k + 1]!], () => tileTone('brown', k % 2 ? 0 : 0.12), [1.5, 2.1, 0.6]);
      for (const x of [0.34, 1.5, 2.66]) skin(t, Array.from({ length: n + 1 }, (_, k) => [arc(x - 0.09, k, 1.035), arc(x + 0.09, k, 1.035)]), () => IRON, [1.5, 2.1, 0.6]);
      // The two heads, set back a little inside a pale rim.
      for (const [x, s] of [[-0.32, -1], [W + 0.32, 1]] as const) {
        for (let k = 0; k < n; k++) poly(t, WOOD_L, [arc(x, k), arc(x, k + 1), arc(x, k + 1, 0.86), arc(x, k, 0.86)], [s, 0, 0]);
        for (let k = 0; k < n; k++) poly(t, WOOD_D, [arc(x, k, 0.87), arc(x, k + 1, 0.87), [x, 2.18, 0.6]], [s, 0, 0]);
      }
      for (const z of [-0.36, EDGE + 0.06]) block(t, W + 0.3, 0.12, 0.09, WOOD_D, 1.5, 2.1, z);
    },
    body(t) {
      frame(t, { h: [2.2, 2.2] });
      // A big cask with a tap, a small one, a tap on its stand, a little iron stove.
      cask(t, 0.55, TOP, 1.5, 0.3, 0.66);
      tap(t, 0.55, TOP + 0.02, 1.84, 0.8);
      cask(t, 1.14, TOP, 1.56, 0.18, 0.34);
      block(t, 0.2, 0.06, 0.2, WOOD_D, 1.86, TOP, 1.54);
      tap(t, 1.86, TOP + 0.06, 1.54, 1.15);
      block(t, 0.52, 0.5, 0.44, IRON, 2.46, TOP + 0.06, 1.5);
      block(t, 0.6, 0.06, 0.52, DARK, 2.46, TOP + 0.56, 1.5);
      for (const x of [2.26, 2.66]) stick(t, 0.07, 0.07, 0.36, DARK, x, TOP, 1.5);
      plate(t, 0.3, 0.24, DARK, 2.46, TOP + 0.2, 1.725);
      plate(t, 0.22, 0.12, CLAY, 2.46, TOP + 0.24, 1.73);
      round(t, 0.08, 0.08, 0.62, IRON, 2.46, TOP + 0.6, 1.42, 7);
      // Behind: three casks lying on their side.
      for (const x of [0.78, 1.5, 2.22]) {
        lying(t, 0.25, 0.5, WOOD, x, BENCH_TOP + 0.26, 0.14, 'z', 12, WOOD_L);
        for (const z of [0.0, 0.28]) {
          const h = tube(t, 0.262, 0.262, 0.06, IRON, 0, 0, 0, 12);
          h.rotation.x = Math.PI / 2;
          h.position.set(x, BENCH_TOP + 0.26, z);
        }
      }
      // The yard: a cask, new staves and three hoops against it.
      cask(t, 3.52, 0, 0.62, 0.32, 0.8);
      hoop(t, 0.33, IRON, 3.44, 0.32, 1.18, 0.28, 0.09, 12);
      hoop(t, 0.26, STONE_D, 3.6, 0.25, 1.36, 0.28, 0.09, 12);
      postLantern(t);
    },
    snow(t) {
      snowRidge(t, -0.1, 3.1, 0.6, 0, (x, z) => 2.18 + Math.sqrt(Math.max(0, 1 - ((z - 0.6) / (0.98 - 0.2 * ((x - 1.5) / 1.82) ** 2)) ** 2)) * (0.98 - 0.2 * ((x - 1.5) / 1.82) ** 2) * 1.06 + 0.02, 0.34);
    },
  },
  /** A heavy slate roof on four stone piers, a hoist with a cut block at the corner. */
  chip_chisel: {
    ...badge(2.14),
    build(t) {
      // Three courses a side, each lying on the one below it.
      for (const s of [-1, 1])
        for (let k = 0; k < 3; k++) {
          const zr = 0.58;
          const run = (EDGE - zr + 0.02) / 3;
          const z = (u: number): number => zr + s * run * u;
          const y = (u: number): number => 3.0 - u * 0.29;
          const [u0, u1] = [k - 0.12, k + 1];
          const e = 0.24 + (k % 2) * 0.05;
          const xs = steps(6, -e, W + e).map((x, i) => (i === 0 || i === 6 ? x : x + (k % 2) * 0.22 - 0.11));
          const lift = 0.09;
          for (let i = 0; i < 6; i++) {
            const c = [tileTone('slate'), tileTone('slate', -0.07), tileTone('slate', 0.1)][(i + k * 2 + (s > 0 ? 1 : 0)) % 3]!;
            const [a, b] = [xs[i]!, xs[i + 1]!];
            poly(t, c, [[a, y(u0) + 0.02, z(u0)], [b, y(u0) + 0.02, z(u0)], [b, y(u1) + lift, z(u1)], [a, y(u1) + lift, z(u1)]], [0, 1, s]);
          }
          poly(t, tileTone('slate', 0.3), [[-e, y(u1) + lift, z(u1)], [W + e, y(u1) + lift, z(u1)], [W + e, y(u1) - 0.02, z(u1)], [-e, y(u1) - 0.02, z(u1)]], [0, 0, s]);
          for (const [x, o] of [[-e, -1], [W + e, 1]] as const) poly(t, tileTone('slate', 0.3), [[x, y(u0) + 0.02, z(u0)], [x, y(u1) + lift, z(u1)], [x, y(u1) - 0.05, z(u1)], [x, y(u0) - 0.12, z(u0)]], [o, 0, 0]);
        }
      for (let i = 0; i < 5; i++) chunk(t, 0.68, 0.17, 0.3, tileTone('slate', i % 2 ? 0 : -0.07), 0.12 + i * 0.69, 2.98 + (i % 2) * 0.012, 0.58);
      truss(t, 2.95, 0.12, 2.88, 0.58);
    },
    body(t) {
      frame(t, { stone: true, h: [2.14, 2.14] });
      // The hoist: a beam out of the right front pier, a block on its rope over the counter's end.
      beam(t, [2.7, 1.98, 1.0], [2.7, 2.02, 2.02], 0.14, WOOD_L);
      beam(t, [2.7, 1.5, 1.42], [2.7, 1.94, 1.8], 0.09, WOOD);
      stick(t, 0.035, 0.46, 0.035, CLOTH_D, 2.7, 1.5, 1.92);
      chunk(t, 0.34, 0.3, 0.3, STONE_L, 2.7, 1.2, 1.92, 0.04);
      lying(t, 0.13, 0.1, WOOD, 2.7, 1.86, 1.92, 'x', 8, WOOD_L);
      stick(t, 0.05, 0.31, 0.31, CLOTH_D, 2.7, 1.2, 1.92);
      // The counter: grey blocks, red bricks, a block at work with its mallet and chisel.
      chunk(t, 0.36, 0.3, 0.36, STONE, 0.5, TOP, 1.5, 0.04);
      chunk(t, 0.34, 0.28, 0.34, STONE_L, 0.48, TOP + 0.3, 1.48, 0.04).rotation.y = 0.12;
      chunk(t, 0.32, 0.27, 0.34, STONE, 0.88, TOP, 1.52, 0.04);
      for (const [x, y] of [[1.28, 0], [1.56, 0], [1.42, 0.14]] as const) chunk(t, 0.26, 0.14, 0.3, y ? CLAY : CLAY_D, x, TOP + y, 1.56, 0.03);
      chunk(t, 0.42, 0.28, 0.38, STONE_L, 2.16, TOP, 1.48, 0.05);
      beam(t, [2.1, TOP + 0.28, 1.5], [2.32, TOP + 0.5, 1.42], 0.045, IRON);
      lying(t, 0.08, 0.24, WOOD_L, 1.98, TOP + 0.34, 1.52, 'z', 7);
      // Behind: a stair of rough blocks.
      ([[0.72, 0.3, STONE], [1.14, 0.46, STONE_L], [1.56, 0.3, CLAY], [1.98, 0.5, STONE], [2.36, 0.26, STONE_L]] as const).forEach(([x, h, c]) => chunk(t, 0.38, h, 0.36, c, x, BENCH_TOP, 0.14, 0.04));
      // The yard: a pallet with cut blocks.
      for (const z of [1.02, 1.62]) block(t, 0.86, 0.1, 0.16, WOOD_D, -0.5, 0, z);
      block(t, 0.88, 0.05, 0.86, WOOD_L, -0.5, 0.1, 1.32);
      chunk(t, 0.4, 0.36, 0.38, STONE, -0.72, 0.15, 1.36, 0.04);
      chunk(t, 0.38, 0.34, 0.38, STONE, -0.29, 0.15, 1.3, 0.04);
      chunk(t, 0.38, 0.32, 0.36, STONE_L, -0.52, 0.51, 1.32, 0.04).rotation.y = 0.2;
      crate(t, 0.6, 0.34, 0.5, -0.5, 0, 0.44, CLAY_D);
      block(t, 0.26, 0.13, 0.36, CLAY, -0.62, 0.28, 0.44);
      block(t, 0.24, 0.12, 0.36, CLAY, -0.34, 0.28, 0.44);
      postLantern(t);
    },
    snow(t) {
      snowRidge(t, -0.1, 3.1, 0.58, 3.12, (_x, z) => 3.06 - Math.abs(z - 0.58) * 0.94, 0.36);
    },
  },
  /** The roof is a hat: a wide wavy brim, a gold band, the point bent over with a tassel. */
  loose_thread: {
    ...badge(2.12, -0.38),
    build(t) {
      const n = 12;
      const C: V3 = [1.5, 2.1, 0.58];
      const wave = (y: number) => (a: number): number => y + Math.sin(a * 6) * 0.05;
      const eave = ring(n, 1.5, 0.56, 1.78, 0.98, wave(2.3), 0.2);
      const cone = (r: number, y: number, dx: number, dy = 0): V3[] => ring(n, 1.5 + dx, 0.56, r, r * 0.86, y).map(([x, yy, z]) => [x, yy + dy * (x - 1.5 - dx), z]);
      const rows = [eave, ring(n, 1.5, 0.56, 1.2, 0.76, 2.5, 0.08), cone(0.78, 2.72, 0), cone(0.72, 2.88, 0.0), cone(0.5, 3.22, 0.06, -0.1), cone(0.33, 3.52, 0.24, -0.35), cone(0.18, 3.62, 0.56, -0.8)];
      const tip: V3 = [2.42, 3.42, 0.56];
      rows.push(rows[6]!.map(() => tip));
      const mid = (r: number): V3 => [0, 1, 2].map((k) => (rows[r]!.slice(1).reduce((s, p) => s + p[k]!, 0) + rows[r + 1]!.slice(1).reduce((s, p) => s + p[k]!, 0)) / (2 * n)) as V3;
      skin(t, rows, (r, c) => (r === 2 ? CLOTH : tileTone('brick', r < 2 && c % 2 ? 0.14 : 0)), (r) => (r < 2 ? C : mid(r)));
      lobes(t, eave, 0.2, (i) => (i % 2 ? CLOTH : tileTone('brick')), C);
      stick(t, 0.035, 0.16, 0.035, GOLD, tip[0], tip[1] - 0.14, tip[2]);
      lump(t, 0.09, GOLD, tip[0], tip[1] - 0.18, tip[2]);
      round(t, 0.05, 0.12, 0.24, GOLD_D, tip[0], tip[1] - 0.46, tip[2], 6);
    },
    body(t) {
      frame(t);
      // Left: a tree of hats.
      stick(t, 0.07, 0.9, 0.07, WOOD_D, 0.56, TOP, 1.48);
      hat(t, 0.56, TOP + 0.02, 1.5, SKY_D, CLOTH, 1.5);
      hat(t, 0.56, TOP + 0.4, 1.5, CLOTH, RED, 1.35);
      hat(t, 0.56, TOP + 0.76, 1.5, GREEN, GOLD, 1.2);
      folded(t, 1.42, TOP, 1.54, [PLUM, CLOTH, GOLD, PLUM_D, CLOTH_D]);
      // Right: a tunic on a stand.
      round(t, 0.13, 0.16, 0.05, WOOD_D, 2.36, TOP, 1.5, 7);
      stick(t, 0.05, 0.26, 0.05, WOOD_D, 2.36, TOP, 1.5);
      const red = shade('#9c3b52');
      round(t, 0.15, 0.24, 0.32, red, 2.36, TOP + 0.2, 1.5, 7);
      round(t, 0.13, 0.2, 0.26, red, 2.36, TOP + 0.52, 1.5, 7);
      tube(t, 0.175, 0.175, 0.06, BRASS, 2.36, TOP + 0.49, 1.5, 7);
      for (const s of [-1, 1]) beam(t, [2.36 + s * 0.13, TOP + 0.74, 1.5], [2.36 + s * 0.31, TOP + 0.44, 1.52], 0.12, CLOTH);
      lump(t, 0.06, WOOD_L, 2.36, TOP + 0.85, 1.5);
      // A runner over the counter's front.
      plate(t, 0.36, 0.5, CLOTH, 1.92, 0.34, 1.872);
      for (const x of [1.82, 2.02]) plate(t, 0.06, 0.5, PLUM, x, 0.34, 1.876);
      // Behind: a rail of tunics.
      for (const x of [0.5, 2.5]) stick(t, 0.07, 1.0, 0.07, WOOD_D, x, BENCH_TOP, 0.14);
      lying(t, 0.035, 2.12, WOOD_L, 1.5, BENCH_TOP + 0.96, 0.14, 'x', 5);
      ([SKY_D, CLOTH, red, GOLD, GREEN] as const).forEach((c, i) => {
        const x = 0.82 + i * 0.34;
        block(t, 0.25, 0.6, 0.14, c, x, BENCH_TOP + 0.2, 0.14);
        block(t, 0.31, 0.14, 0.15, c, x, BENCH_TOP + 0.72, 0.14);
      });
      // The yard: a crate with two pairs of clogs, a round hat box.
      crate(t, 0.82, 0.32, 0.56, -0.48, 0, 1.42);
      for (const [x, c] of [[-0.72, CLAY], [-0.54, CLAY], [-0.34, CLOTH_D], [-0.17, CLOTH_D]] as const) {
        const s = lump(t, 0.13, c, x, 0.36, 1.46, 0.75);
        s.scale.set(0.62, 0.7, 1.45);
      }
      round(t, 0.3, 0.3, 0.3, CLOTH, -0.5, 0, 0.58, 9);
      round(t, 0.325, 0.325, 0.09, PLUM, -0.5, 0.3, 0.58, 9);
      round(t, 0.22, 0.22, 0.2, ROSE, -0.5, 0.39, 0.58, 8);
      round(t, 0.24, 0.24, 0.07, CLOTH, -0.5, 0.59, 0.58, 8);
      postLantern(t);
    },
    snow(t) {
      // A drift on the brim, round the foot of the crown.
      const at = (rx: number, rz: number, y: number, uneven: number): V3[] => ring(12, 1.5, 0.56, rx, rz, y).map(([x, yy, z], k) => {
        const f = 1 + uneven * [0, 0.5, 0.15, 0.8, 0.3, 0.6][(k % 12) % 6]!;
        return [1.5 + (x - 1.5) * f, yy - (f - 1) * 0.36, 0.56 + (z - 0.56) * f];
      });
      skin(t, [at(0.9, 0.66, 2.67, 0.35), at(0.77, 0.66, 2.79, 0)], () => SNOW, [1.5, 2.1, 0.56]);
    },
  },
  /** The smithy: a low broad navy hip roof with a ridge cap and seams, a brick chimney through it; under it the stone forge with its fire, the
   * tool rack, the anvil on its stump before the forge (Desktop/Bladen/kraam-square_anvil.png). */
  square_anvil: {
    ...badge(2.16),
    build(t) {
      const box4 = (x0: number, x1: number, z0: number, z1: number, y: number): V3[] => {
        const f = steps(4, x0, x1);
        const s = steps(2, z1, z0);
        return [...f.map((x) => [x, y, z1] as V3), ...s.slice(1).map((z) => [x1, y, z] as V3), ...[...f].reverse().slice(1).map((x) => [x, y, z0] as V3), ...[...s].reverse().slice(1).map((z) => [x0, y, z] as V3)];
      };
      const lo = box4(-0.34, W + 0.34, -0.36, EDGE + 0.06, 2.3);
      const hi = box4(0.72, 2.28, 0.36, 0.8, 2.92);
      // Flat sides with crisp corners: each side is a sheet of its own.
      for (const [a, b] of [[0, 4], [4, 6], [6, 10], [10, 12]] as const) skin(t, [lo.slice(a, b + 1), hi.slice(a, b + 1)], () => tileTone('slate'), MID, 'planks');
      // The seams between the boards (a thin dark line, a hair above the roof) and a pale batten on the four hips.
      for (let i = 0; i < 12; i++) {
        const hip = i === 0 || i === 4 || i === 6 || i === 10;
        const [a, b] = [lo[i]!, hi[i]!];
        if (hip) {
          beam(t, [a[0], a[1] + 0.01, a[2]], [b[0], b[1] + 0.01, b[2]], 0.09, tileTone('slate', 0.25));
          continue;
        }
        const wide = 0.025;
        const [dx, dz] = i < 4 || (i > 6 && i < 10) ? [wide, 0] : [0, wide];
        const up = (p: V3, s: number): V3 => [p[0] + dx * s, p[1] + 0.014, p[2] + dz * s];
        poly(t, tileTone('slate', 0.4), [up(a, -1), up(a, 1), up(b, 1), up(b, -1)], [0, 1, 0]);
      }
      lobes(t, lo, 0.15, () => tileTone('slate', 0.12), MID, true);
      chunk(t, 1.72, 0.15, 0.58, tileTone('slate', 0.25), 1.5, 2.87, 0.58, 0.05);
    },
    body(t) {
      frame(t, { counter: [1.0, 2.12] });
      hearth(t);
      // Before it: the anvil on its stump (stationWork3d.ts townSparks strikes here): a broad foot, a waist, the face, the horn to the right as close by.
      round(t, 0.25, 0.3, 0.42, WOOD, ANVIL.x, 0, ANVIL.z, 8);
      lid(t, 0.21, WOOD_L, ANVIL.x, 0.426, ANVIL.z, 8);
      chunk(t, 0.24, 0.13, 0.16, IRON, ANVIL.x, 0.42, ANVIL.z, 0.05, 0.07);
      const waist = tube(t, 0.18, 0.1, 0.12, IRON, ANVIL.x - 0.04, 0.53, ANVIL.z, 4);
      waist.scale.z = 0.62;
      block(t, 0.52, 0.15, 0.24, ANVIL_TOP, ANVIL.x - 0.07, 0.64, ANVIL.z);
      const horn = tube(t, 0.012, 0.085, 0.26, ANVIL_TOP, 0, 0, 0, 5);
      horn.rotation.z = -Math.PI / 2;
      horn.position.set(ANVIL.x + 0.32, 0.72, ANVIL.z);
      // Left: a low bench, on it the leaning rack: two picks above, three hammers below; boarded at the back.
      painted(boxFaces(t, 0.96, 0.42, 0.5, WOOD, 0.54, 0, 1.55, [0, 1, 4, 5]), 'planks');
      block(t, 1.04, 0.1, 0.62, WOOD_L, 0.53, 0.42, 1.54);
      const rack = new THREE.Group();
      rack.position.set(0.58, 0.52, 1.66);
      rack.rotation.x = -0.24;
      t.add(rack);
      painted(boxFaces(rack, 0.72, 1.0, 0.04, WOOD_D, 0, 0.06, -0.05, [4, 5]), 'planks');
      for (const s of [-1, 1]) block(rack, 0.1, 1.14, 0.12, WOOD_L, s * 0.4, 0, -0.02);
      for (const [y, h] of [[0.0, 0.12], [0.5, 0.08], [1.0, 0.08]] as const) block(rack, 0.74, h, 0.1, WOOD, 0, y, 0);
      for (const x of [-0.21, 0.21]) {
        stick(rack, 0.07, 0.68, 0.06, WOOD_L, x, 0.52, 0.07);
        block(rack, 0.11, 0.13, 0.12, IRON, x, 1.06, 0.08);
        for (const s of [-1, 1]) {
          const arm = tube(rack, 0.012, 0.09, 0.27, STEEL, 0, 0, 0, 5);
          arm.position.set(x + s * 0.14, 1.09, 0.08);
          arm.rotation.z = -s * 1.95;
        }
      }
      for (const x of [-0.24, 0, 0.24]) {
        stick(rack, 0.06, 0.36, 0.05, WOOD_L, x, 0.06, 0.07);
        block(rack, 0.19, 0.13, 0.13, x ? IRON : STEEL, x, 0.36, 0.09);
      }
      // On the counter: a bar of iron and a bar of copper; behind, on the back bench, his stock of bars.
      const bar = (metal: 'iron' | 'copper', x: number, y: number, z: number, turn: number): void => {
        const m = new THREE.Mesh(barGeometry(metal), metalMaterial(metal));
        m.position.set(x, y, z);
        m.rotation.y = turn;
        t.add(m);
      };
      bar('iron', 1.84, TOP, 1.62, -0.2);
      bar('copper', 1.3, TOP, 1.6, 0.25);
      for (const [x, c] of [[0.6, 'iron'], [1.1, 'copper']] as const) bar(c, x, BENCH_TOP, 0.14, Math.PI / 2);
      // The yard: a coal bin and three logs.
      crate(t, 0.76, 0.36, 0.62, -0.48, 0, 1.44, DARK);
      for (const [x, z] of [[-0.64, 1.36], [-0.34, 1.4], [-0.48, 1.6]] as const) lump(t, 0.15, DARK, x, 0.36, z);
      for (const [x, y] of [[-0.66, 0.16], [-0.34, 0.16], [-0.5, 0.42]] as const) lying(t, 0.16, 0.6, WOOD_D, x, y, 0.5, 'z', 6, WOOD_L);
      // His lantern hangs a little to the side, so it never hides the fire.
      beam(t, [2.86, 2.02, 1.24], [3.24, 2.0, 1.56], 0.06, WOOD_D);
      lantern(t, 3.22, POST_LAMP.y, 1.53, 1.15);
    },
    snow(t) {
      block(t, 1.78, 0.06, 0.64, SNOW, 1.5, 3.02, 0.58);
      for (const s of [-1, 1] as const) snowSlope(t, 0.76, 2.24, 0.58 + s * 0.28, 3.0, s, 0.9, 0.26);
    },
  },
  /** A lopsided teal roof with a cockerel vane and a little lamp turret; a claw cabinet full of soft toys. */
  odd_shelf: {
    ...badge(2.12),
    build(t) {
      const p: [number, number][] = [[-0.42, 2.34], [-0.08, 2.62], [0.28, 3.1], [0.56, 3.34], [1.1, 3.04], [1.8, 2.72], [2.6, 2.46], [W + 0.42, 2.38]];
      const rows = p.map(([x, y]) => [-0.34, 0.27, 0.88, EDGE + 0.02].map((z) => [x, y, z] as V3));
      skin(t, rows, (_r, c) => tileTone('moss', c % 2 ? 0.14 : 0), [1.2, 1.8, 0.58], 'planks');
      for (const [z, s] of [[EDGE + 0.02, 1], [-0.34, -1]] as const) {
        for (let i = 0; i + 1 < p.length; i++) {
          const [[x0, y0], [x1, y1]] = [p[i]!, p[i + 1]!];
          poly(t, tileTone('moss', 0.25), [[x0, y0, z], [x1, y1, z], [x1, y1 - 0.13, z], [x0, y0 - 0.13, z]], [0, 0, s]);
          // The boarded gable under it.
          const g = z - s * 0.16;
          if (i > 0 && i < 6) poly(t, i % 2 ? WOOD : shade('#84614a'), [[x0, y0 - 0.02, g], [x1, y1 - 0.02, g], [x1, 2.2, g], [x0, 2.2, g]], [0, 0, s]);
        }
        const back = s < 0 ? Math.PI : 0;
        const g = z - s * 0.15;
        disc(t, 0.27, WOOD_L, 0.6, 2.72, g + s * 0.006, 10).rotation.y = back;
        disc(t, 0.2, CLOTH, 0.6, 2.72, g + s * 0.012, 10).rotation.y = back;
        for (const [w, h] of [[0.4, 0.045], [0.045, 0.4]] as const) plate(t, w, h, WOOD_D, 0.6, 2.72 - h / 2, g + s * 0.018).rotation.y = back;
      }
      // The ridge end, the vane: an arrow and a cockerel cut from sheet brass (both sides).
      lying(t, 0.12, EDGE + 0.56, WOOD_L, 0.56, 3.3, 0.58, 'z', 7);
      stick(t, 0.05, 0.42, 0.05, BRASS, 0.56, 3.36, 0.58);
      block(t, 0.86, 0.05, 0.05, BRASS, 0.56, 3.6, 0.58);
      for (const s of [1, -1]) {
        const z = 0.58 + s * 0.02;
        const o: V3 = [0, 0, s];
        poly(t, BRASS, [[1.14, 3.625, z], [0.94, 3.74, z], [0.94, 3.51, z]], o);
        poly(t, BRASS, [[0.12, 3.74, z], [0.3, 3.625, z], [0.12, 3.51, z]], o);
        poly(t, BRASS, [[0.4, 3.78, z], [0.72, 3.78, z], [0.78, 4.0, z], [0.4, 3.92, z]], o);
        poly(t, BRASS, [[0.4, 3.8, z], [0.46, 3.92, z], [0.28, 4.08, z], [0.24, 3.94, z]], o);
        poly(t, BRASS, [[0.66, 3.95, z], [0.78, 3.95, z], [0.82, 4.12, z], [0.68, 4.12, z]], o);
        poly(t, RED, [[0.68, 4.12, z], [0.82, 4.12, z], [0.76, 4.2, z]], o);
      }
      // The turret.
      round(t, 0.24, 0.3, 0.2, WOOD_L, 2.5, 2.42, 0.58);
      tube(t, 0.18, 0.18, 0.2, GLASS, 2.5, 2.62, 0.58);
      for (let k = 0; k < 4; k++) stick(t, 0.05, 0.2, 0.05, WOOD_D, 2.5 + Math.sin(k * 1.571 + 0.78) * 0.19, 2.62, 0.58 + Math.cos(k * 1.571 + 0.78) * 0.19);
      round(t, 0.12, 0.29, 0.17, TEAL, 2.5, 2.82, 0.58);
    },
    body(t) {
      frame(t, { counter: [0.98, 2.95] });
      // The claw cabinet: an oak bin with a tray, an open case, an oak head with iron nails, an iron claw on a hemp rope (28 Dec: no arcade marquee).
      const cx = 0.6;
      block(t, 0.84, 0.86, 0.68, WOOD, cx, 0, 1.52);
      block(t, 0.9, 0.12, 0.76, WOOD_D, cx, 0, 1.52);
      block(t, 0.92, 0.1, 0.78, WOOD_L, cx, 0.8, 1.53);
      plate(t, 0.42, 0.3, BRASS, cx, 0.2, 1.866);
      plate(t, 0.32, 0.2, DARK, cx, 0.25, 1.872);
      block(t, 0.36, 0.07, 0.12, WOOD_L, cx - 0.12, 0.66, 1.9);
      stick(t, 0.03, 0.12, 0.03, IRON, cx - 0.18, 0.73, 1.9);
      lump(t, 0.06, WOOD_D, cx - 0.18, 0.88, 1.9);
      for (const x of [-0.38, 0.38]) for (const z of [1.24, 1.84]) stick(t, 0.07, 0.86, 0.07, WOOD_L, cx + x, 0.9, z);
      const pane = shade('#bdb6a4');
      plate(t, 0.7, 0.86, pane, cx, 0.9, 1.27);
      plate(t, 0.7, 0.86, pane, cx, 0.9, 1.23).rotation.y = Math.PI;
      block(t, 0.92, 0.24, 0.76, WOOD_D, cx, 1.74, 1.53);
      for (let i = 0; i < 3; i++) for (const s of [1, -1]) disc(t, 0.06, IRON, cx - 0.28 + i * 0.28, 1.87, 1.53 + s * 0.386, 6).rotation.y = s < 0 ? Math.PI : 0;
      stick(t, 0.05, 0.16, 0.05, BURLAP, cx, 1.58, 1.54);
      block(t, 0.16, 0.07, 0.12, IRON, cx, 1.52, 1.54);
      for (const s of [-1, 1]) beam(t, [cx + s * 0.06, 1.54, 1.54], [cx + s * 0.11, 1.36, 1.54], 0.035, IRON);
      const toy = (x: number, z: number, c: Tone, r: number, ears: Tone | null): void => {
        lump(t, r, c, x, 0.9 + r * 0.8, z);
        if (ears) for (const s of [-1, 1]) block(t, 0.045, 0.13, 0.04, ears, x + s * 0.055, 0.9 + r * 1.55, z);
      };
      toy(cx - 0.2, 1.66, CLOTH, 0.2, CLOTH);
      toy(cx + 0.19, 1.68, shade('#7d8a5c'), 0.19, null);
      toy(cx, 1.44, shade('#8a6248'), 0.21, shade('#8a6248'));
      // The counter: a teal runner, a crystal ball, a crystal under a brass ring.
      plate(t, 0.6, 0.34, TEAL, 1.74, 0.5, 1.872);
      plate(t, 0.6, 0.06, CLOTH, 1.74, 0.46, 1.876);
      block(t, 0.6, 0.015, 0.5, TEAL, 1.74, TOP, 1.6);
      round(t, 0.1, 0.15, 0.09, WOOD_D, 1.74, TOP + 0.01, 1.58, 7);
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), shade('#a9a0bd'));
      orb.position.set(1.74, TOP + 0.25, 1.58);
      t.add(orb);
      round(t, 0.2, 0.22, 0.07, WOOD_D, 2.42, TOP, 1.54);
      for (const [dx, h, r] of [[0, 0.38, 0.08], [-0.11, 0.24, 0.065], [0.11, 0.28, 0.065]] as const) round(t, 0.012, r, h, shade('#76598f'), 2.42 + dx, TOP + 0.07, 1.54, 5);
      // Behind: two crooked shelves with a shell, books, a jar and a globe; you see them from both sides.
      for (const x of [1.72, 2.62]) stick(t, 0.08, 1.24, 0.08, WOOD_D, x, BENCH_TOP, 0.12);
      for (const [y, a] of [[0.36, 0.06], [0.84, -0.07]] as const) block(t, 1.16, 0.06, 0.34, WOOD_L, 2.17, BENCH_TOP + y, 0.14).rotation.z = a;
      lump(t, 0.15, CLOTH_D, 1.92, BENCH_TOP + 0.54, 0.14, 0.9);
      ([GREEN, RED, NAVY] as const).forEach((c, i) => block(t, 0.09, 0.3, 0.24, c, 2.3 + i * 0.1, BENCH_TOP + 0.44, 0.14));
      round(t, 0.12, 0.13, 0.17, SKY, 2.42, BENCH_TOP + 0.89, 0.14, 7);
      round(t, 0.05, 0.05, 0.1, WOOD_L, 2.42, BENCH_TOP + 1.06, 0.14, 6);
      round(t, 0.04, 0.1, 0.08, BRASS, 1.92, BENCH_TOP + 0.92, 0.14, 6);
      lump(t, 0.13, BRASS, 1.92, BENCH_TOP + 1.12, 0.14);
      block(t, 0.8, 0.34, 0.36, TEAL_D, 0.72, BENCH_TOP, 0.14);
      block(t, 0.84, 0.08, 0.4, BRASS, 0.72, BENCH_TOP + 0.3, 0.14);
      // The yard: a leafy plant in a pot, a crate of maps.
      round(t, 0.24, 0.17, 0.34, CLAY, -0.5, 0, 1.42);
      round(t, 0.28, 0.28, 0.1, CLAY_D, -0.5, 0.32, 1.42);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047;
        const g = new THREE.Group();
        g.position.set(-0.5, 0.42, 1.42);
        g.rotation.y = a;
        poly(g, k % 2 ? LEAF : LEAF_D, [[-0.03, 0, 0.02], [0.03, 0, 0.02], [0.15, 0.4, 0.2], [-0.15, 0.4, 0.2]], [0, 1, 0.2]);
        poly(g, k % 2 ? LEAF : LEAF_D, [[-0.15, 0.4, 0.2], [0.15, 0.4, 0.2], [0, 0.3, 0.44]], [0, 1, 0.2]);
        poly(g, LEAF_D, [[-0.03, 0, 0.02], [0.03, 0, 0.02], [0.15, 0.4, 0.2], [-0.15, 0.4, 0.2]], [0, -1, -0.2]);
        t.add(g);
      }
      crate(t, 0.56, 0.38, 0.5, -0.46, 0, 0.5);
      for (const [x, z, h] of [[-0.58, 0.42, 0.5], [-0.36, 0.56, 0.62], [-0.34, 0.38, 0.42]] as const) round(t, 0.08, 0.08, h, CLOTH, x, 0.14, z, 6);
      // The lantern at the right corner.
      beam(t, [2.86, 2.06, 1.24], [2.86, 2.1, 1.72], 0.06, WOOD_D);
      lantern(t, 2.86, 2.08, 1.68, 1.15, BRASS);
    },
    snow(t) {
      const zs = steps(6, -0.3, EDGE - 0.04);
      const y = (x: number): number => (x < 0.56 ? 3.34 - (0.56 - x) * 0.86 : 3.34 - (x - 0.56) * 0.555);
      const low = (s: number): V3[] => zs.map((z, i) => {
        const x = 0.56 + s * [0.3, 0.42, 0.26, 0.38][(i + (s > 0 ? 1 : 0)) % 4]!;
        return [x, y(x) + 0.04, z];
      });
      skin(t, [low(-1), zs.map((z) => [0.56, 3.46, z] as V3), low(1)], () => SNOW, [0.56, 0, 0.58]);
    },
  },
  /** A mustard cloth in broad light and dark panels over the stall (25 Dec: no envelope flap and seal any more, no symbols on things). */
  parcel_counter: {
    ...badge(2.1),
    build(t) {
      const prof: [number, number][] = [[-0.32, 2.24], [-0.22, 2.62], [0.2, 2.92], [0.78, 2.94], [1.24, 2.7], [EDGE, 2.24]];
      const xs = [-0.34, 0.02, 0.76, 1.5, 2.24, 2.98, W + 0.34];
      const dy = (x: number): number => 0.1 * Math.abs((x - 1.5) / 1.5) ** 2 - (Math.abs(x - 1.5) > 1.7 ? 0.36 : 0);
      const rows = pulled(prof, xs, dy);
      skin(t, rows, (_r, c) => (c % 2 ? CLOTH : tileTone('brown')), MID);
      for (const k of [0, 5]) lobes(t, rows[k]!, 0.1, () => tileTone('brown', 0.14), MID, true);
    },
    body(t) {
      frame(t);
      parcel(t, 0.52, 0.36, 0.42, 0.62, TOP, 1.52);
      parcel(t, 0.42, 0.22, 0.36, 1.42, TOP, 1.58, CLOTH_D, 0.1);
      parcel(t, 0.52, 0.3, 0.4, 2.3, TOP, 1.52, PAPER, -0.08);
      parcel(t, 0.3, 0.2, 0.28, 2.28, TOP + 0.3, 1.52, CLOTH_D, 0.2);
      for (const [x, y, s] of [[0.62, TOP + 0.36, 1], [1.42, TOP + 0.22, 0.8], [2.28, TOP + 0.5, 0.7]] as const) bow(t, x, y, 1.54, s);
      // The post bell at the left front post.
      beam(t, [0.14, 2.0, 1.24], [0.14, 2.0, 0.92], 0.05, BRASS);
      beam(t, [0.23, 1.86, 1.24], [0.5, 1.86, 1.24], 0.05, BRASS);
      round(t, 0.05, 0.14, 0.2, BRASS, 0.48, 1.62, 1.24);
      lump(t, 0.045, IRON, 0.48, 1.6, 1.24);
      // Behind: pigeon holes, open to both sides, with letters and small parcels.
      const z = 0.14;
      for (const x of [0.66, 1.22, 1.78, 2.34]) block(t, 0.06, 0.92, 0.34, WOOD_D, x, BENCH_TOP, z);
      for (const y of [0, 0.44, 0.88]) block(t, 1.8, 0.05, 0.38, y > 0.8 ? WOOD_L : WOOD, 1.5, BENCH_TOP + y, z);
      ([[0.94, 0.05, PAPER, 0.3], [1.5, 0.05, CLOTH, 0.2], [2.06, 0.05, PAPER, 0.24], [0.94, 0.49, CLOTH, 0.16], [2.06, 0.49, CLOTH_D, 0.28]] as const).forEach(([x, y, c, h]) => block(t, 0.36, h, 0.26, c, x, BENCH_TOP + y, z));
      // The yard: a hand truck with two parcels.
      for (const s of [-1, 1]) {
        beam(t, [3.5 + s * 0.24, 0.16, 1.42], [3.5 + s * 0.24, 1.2, 1.0], 0.07, WOOD_L);
        lying(t, 0.18, 0.08, IRON, 3.5 + s * 0.34, 0.18, 1.32, 'x', 9, WOOD_L);
      }
      for (const [y, zz] of [[0.6, 1.24], [1.06, 1.06]] as const) block(t, 0.5, 0.06, 0.06, WOOD, 3.5, y, zz);
      block(t, 0.58, 0.06, 0.44, WOOD, 3.5, 0.12, 1.58);
      parcel(t, 0.5, 0.36, 0.38, 3.5, 0.18, 1.6);
      parcel(t, 0.38, 0.28, 0.32, 3.5, 0.54, 1.56, CLOTH_D, 0.12);
      parcel(t, 0.56, 0.46, 0.5, 3.48, 0, 0.44, PAPER, 0.08);
      postLantern(t);
    },
    snow(t) {
      snowRidge(t, 0.1, 2.9, 0.16, 0, (x, z) => onProfile([[-0.32, 2.24], [-0.22, 2.62], [0.2, 2.92], [0.78, 2.94]])(x, z) + 0.1 * Math.abs((x - 1.5) / 1.5) + 0.02, 0.26);
    },
  },
  /** A blue sail cloth on a rod under one bent beam that swings down from a tall post; the kettle on its hook. */
  hook_kettle: {
    ...badge(2.12),
    build(t) {
      const rod = (x: number): number => 2.98 - 0.13 * x;
      const xs = steps(8, -0.12, W + 0.2);
      const wave = (x: number): number => Math.sin(x * 3.9) * 0.05;
      const rows: V3[][] = [
        xs.map((x) => [x, 2.32 + wave(x + 0.8), -0.32]),
        xs.map((x) => [x, rod(x) - 0.22, 0.12]),
        xs.map((x) => [x, rod(x), 0.4]),
        xs.map((x) => [x, rod(x) - 0.3, 0.9]),
        xs.map((x) => [x, 2.34 + wave(x), EDGE]),
      ];
      skin(t, rows, (_r, c) => (c % 2 ? CLOTH : tileTone('slate')), MID);
      for (const k of [0, 4]) {
        lobes(t, rows[k]!, 0.12, (i) => (i % 2 ? CLOTH : tileTone('slate')), MID, true);
        lobes(t, rows[k]!.map(([x, y, z]) => [x, y - 0.12, z]), 0.09, () => tileTone('slate', 0.12), MID, true);
      }
      // The tall post, the bent beam and the loops that carry the cloth.
      stick(t, 0.2, 1.24, 0.2, WOOD, -0.14, 2.2, 0.4);
      stick(t, 0.2, 2.2, 0.2, WOOD, -0.14, 0, 0.4);
      block(t, 0.32, 0.2, 0.32, WOOD_D, -0.14, 0, 0.4);
      lump(t, 0.19, WOOD_L, -0.14, 3.56, 0.4);
      const bent: V3[] = [[-0.14, 3.2, 0.4], [0.5, 3.42, 0.4], [1.2, 3.36, 0.4], [1.95, 3.04, 0.4], [2.6, 2.78, 0.4], [3.34, 2.66, 0.4]];
      for (let i = 0; i + 1 < bent.length; i++) beam(t, bent[i]!, bent[i + 1]!, 0.15, WOOD_L);
      lump(t, 0.12, WOOD, 3.34, 2.66, 0.4);
      stick(t, 0.1, 0.36, 0.1, WOOD_D, 1.2, 2.94, 0.4);
      for (const x of [0.32, 0.94, 1.86, 2.5]) block(t, 0.13, 0.05, 0.3, CLOTH, x, rod(x) - 0.01, 0.4);
      stick(t, 0.17, 0.42, 0.17, WOOD, 2.86, 2.2, 0.4);
    },
    body(t) {
      frame(t, { counter: [0.05, 2.12] });
      // Mugs on the counter, three more on a rail over them.
      for (const x of [0.4, 0.74, 1.08]) mug(t, x, TOP, 1.6, WOOD, 1.25);
      for (const x of [0.4, 0.74, 1.08]) for (const y of [0.03, 0.15]) tube(t, 0.112, 0.112, 0.03, IRON, x, TOP + y, 1.6, 7);
      for (const x of [0.28, 1.22]) stick(t, 0.06, 0.8, 0.06, WOOD_D, x, TOP, 1.34);
      block(t, 1.08, 0.06, 0.07, WOOD_D, 0.75, TOP + 0.76, 1.34);
      for (const x of [0.5, 0.75, 1.0]) mug(t, x, TOP + 0.5, 1.34, CLOTH, 1.05);
      round(t, 0.2, 0.17, 0.12, CLOTH_D, 1.72, TOP, 1.56);
      lid(t, 0.16, CLAY, 1.72, TOP + 0.124, 1.56);
      // Right: the big black kettle on its hook over a low stool.
      stick(t, 0.05, 0.42, 0.05, IRON, 2.5, 1.72, 1.24);
      tube(t, 0.3, 0.3, 0.12, IRON, 2.5, 1.3, 1.24, 9);
      tube(t, 0.3, 0.16, 0.2, IRON, 2.5, 1.1, 1.24, 9);
      round(t, 0.22, 0.3, 0.1, IRON, 2.5, 1.42, 1.24, 9);
      round(t, 0.25, 0.25, 0.05, STONE_D, 2.5, 1.52, 1.24, 9);
      for (const s of [-1, 1]) beam(t, [2.5 + s * 0.27, 1.5, 1.24], [2.5 + s * 0.04, 1.8, 1.24], 0.04, STONE_D);
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) beam(t, [2.52 + dx * 0.2, 0, 1.54 + dz * 0.18], [2.52 + dx * 0.12, 0.5, 1.54 + dz * 0.11], 0.075, WOOD_L);
      round(t, 0.24, 0.24, 0.09, WOOD, 2.52, 0.48, 1.54, 9);
      // Behind: two kegs with taps, a stack of plates.
      for (const x of [0.66, 1.32]) {
        lying(t, 0.26, 0.5, WOOD, x, BENCH_TOP + 0.27, 0.14, 'z', 12, WOOD_L);
        for (const zz of [0.0, 0.28]) {
          const h = tube(t, 0.272, 0.272, 0.06, IRON, 0, 0, 0, 12);
          h.rotation.x = Math.PI / 2;
          h.position.set(x, BENCH_TOP + 0.27, zz);
        }
        block(t, 0.07, 0.07, 0.12, BRASS, x, BENCH_TOP + 0.12, -0.15);
      }
      for (let i = 0; i < 3; i++) round(t, 0.2, 0.15, 0.07, i % 2 ? SKY : CLOTH, 2.0, BENCH_TOP + i * 0.07, 0.14);
      mug(t, 2.42, BENCH_TOP, 0.14, WOOD, 1.3);
      postLantern(t);
    },
    snow(t) {
      snowRidge(t, 0.1, 3.0, 0.4, 0, (x, z) => 2.98 - 0.13 * x - (z < 0.4 ? (0.4 - z) * 0.79 : (z - 0.4) * 0.6) + 0.02, 0.3);
    },
  },
  /** A burnt orange pyramid of cloth on four posts, lanterns hung all round. */
  tinker_rack: {
    ...badge(2.12, -0.36),
    build(t) {
      const sq = (rx: number, rz: number, y: number, mid = 0): V3[] => {
        const p: V3[] = [];
        const c: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
        c.forEach(([sx, sz], i) => {
          const n = c[(i + 1) % 4]!;
          p.push([1.5 + sx * rx, y, 0.56 + sz * rz], [1.5 + ((sx + n[0]) / 2) * rx, y - mid, 0.56 + ((sz + n[1]) / 2) * rz]);
        });
        return [...p, p[0]!];
      };
      const rows = [sq(1.78, 0.94, 2.38, 0.1), sq(1.14, 0.6, 2.62), sq(0.6, 0.34, 2.98), sq(0.22, 0.15, 3.48)];
      for (let s = 0; s < 4; s++) skin(t, rows.map((r) => r.slice(s * 2, s * 2 + 3)), (_r, c) => (c ? CLOTH : tileTone('brick')), [1.5, 1.6, 0.56]);
      lobes(t, rows[0]!, 0.13, (i) => (i % 2 ? CLOTH : tileTone('brick')), [1.5, 1.6, 0.56], true);
      round(t, 0.2, 0.26, 0.2, WOOD_L, 1.5, 3.44, 0.56);
    },
    body(t) {
      frame(t, { braces: false });
      // Lanterns under the beams: five in front, one at each side, three behind.
      ([[0.62, 1.0], [1.06, 0.8], [1.5, 1.2], [1.94, 0.8], [2.38, 1.0]] as const).forEach(([x, s]) => lantern(t, x, 2.13, 1.3, s, BRASS));
      ([[0.8, 0.9], [2.2, 0.9]] as const).forEach(([x, s]) => lantern(t, x, 2.13, 0.06, s, BRASS));
      for (const x of [-0.02, 3.02]) lantern(t, x, 2.13, 0.68, 1, BRASS);
      // On the counter: two big ones and a copper pot.
      for (const [x, s] of [[0.56, 1.5], [2.44, 1.7]] as const) {
        round(t, 0.13 * s, 0.13 * s, 0.05, BRASS, x, TOP, 1.54, 6);
        tube(t, 0.09 * s, 0.11 * s, 0.24 * s, GLASS, x, TOP + 0.05, 1.54, 6);
        for (let k = 0; k < 3; k++) stick(t, 0.025, 0.24 * s, 0.025, IRON, x + Math.sin(k * 2.09) * 0.108 * s, TOP + 0.05, 1.54 + Math.cos(k * 2.09) * 0.108 * s);
        round(t, 0.03, 0.15 * s, 0.11 * s, BRASS, x, TOP + 0.05 + 0.24 * s, 1.54, 6);
      }
      round(t, 0.17, 0.13, 0.22, CLAY, 1.42, TOP, 1.56);
      lid(t, 0.14, CLAY_D, 1.42, TOP + 0.226, 1.56);
      beam(t, [1.58, TOP + 0.17, 1.56], [1.86, TOP + 0.24, 1.6], 0.045, IRON);
      // Behind: copper pans on hooks and a tool chest.
      block(t, 1.1, 0.36, 0.38, RUST_D, 0.96, BENCH_TOP, 0.14);
      block(t, 1.14, 0.09, 0.42, WOOD_L, 0.96, BENCH_TOP + 0.34, 0.14);
      for (const x of [0.6, 1.32]) block(t, 0.08, 0.44, 0.43, BRASS, x, BENCH_TOP, 0.14);
      for (const [x, r] of [[1.88, 0.2], [2.38, 0.16]] as const) {
        round(t, r, r * 0.85, r * 1.5, CLAY, x, BENCH_TOP, 0.14);
        lid(t, r * 0.84, CLAY_D, x, BENCH_TOP + r * 1.5 + 0.006, 0.14);
      }
      // The yard: two garden lamp posts (taller than a doll: no toy sizes) and a coat stand on their feet.
      for (const [x, z, h] of [[3.34, 1.62, 2.0], [3.72, 1.2, 1.66]] as const) {
        round(t, 0.1, 0.18, 0.12, WOOD_D, x, 0, z, 6);
        stick(t, 0.07, h, 0.07, WOOD_D, x, 0.1, z);
        round(t, 0.12, 0.08, 0.05, IRON, x, h + 0.08, z, 6);
        tube(t, 0.12, 0.09, 0.24, GLASS, x, h + 0.13, z, 6);
        round(t, 0.03, 0.17, 0.13, IRON, x, h + 0.37, z, 6);
      }
      round(t, 0.08, 0.2, 0.12, WOOD, 3.46, 0, 0.5, 6);
      stick(t, 0.08, 1.56, 0.08, WOOD, 3.46, 0.1, 0.5);
      lump(t, 0.08, WOOD_L, 3.46, 1.7, 0.5);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.571 + 0.4;
        beam(t, [3.46, 1.32, 0.5], [3.46 + Math.sin(a) * 0.26, 1.5, 0.5 + Math.cos(a) * 0.26], 0.05, WOOD_L);
      }
    },
    snow(t) {
      // Square like the roof under it: every point lies a little over the cloth.
      const n = 12;
      const edge = Array.from({ length: n + 1 }, (_, k): V3 => {
        const a = (((k % n) + 0.5) / n) * Math.PI * 2;
        const q = [0.4, 0.54, 0.44][(k % n) % 3]! / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
        const f = q * Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
        return [1.5 + Math.sin(a) * q, 3.55 - (f - 0.2) * 1.3, 0.56 + Math.cos(a) * q * 0.62];
      });
      skin(t, [edge, edge.map(() => [1.5, 3.72, 0.56] as V3)], () => SNOW, [1.5, 0, 0.56]);
    },
  },
  /** A pavilion of patched flax canvas with a madder border (28 Dec: were pink party stripes), a pennant beside it, rolls of cloth on the counter. */
  bolt_bobbin: {
    ...badge(2.08, -0.4),
    build(t) {
      const n = 16;
      const C: V3 = [1.5, 1.7, 0.56];
      const eave = ring(n, 1.5, 0.56, 1.72, 0.94, 2.36, 0.22);
      const rows = [eave, ring(n, 1.5, 0.56, 1.0, 0.56, 2.66, 0.1), ring(n, 1.5, 0.56, 0.42, 0.28, 3.06), ring(n, 1.5, 0.56, 0.1, 0.09, 3.42)];
      const flax = [shade('#d2c09a'), shade('#c8b48c'), shade('#d8c8a6')] as const;
      const patch = shade('#a98c68');
      skin(t, rows, (r, i) => (r === 0 ? tileTone('moss') : (r === 1 && i % 7 === 2) || (r === 2 && i === 12) ? patch : flax[(i * 2 + r) % 3]!), C);
      lobes(t, eave, 0.25, (i) => (i % 2 ? flax[1] : tileTone('moss')), C);
      round(t, 0.09, 0.13, 0.12, WOOD, 1.5, 3.4, 0.56);
      lump(t, 0.16, WOOD_L, 1.5, 3.62, 0.56);
      // The pennant on its own pole behind the right post.
      stick(t, 0.11, 3.36, 0.11, WOOD, 3.12, 0, 0.12);
      lump(t, 0.1, WOOD_L, 3.12, 3.42, 0.12);
      lying(t, 0.045, 0.6, WOOD, 3.38, 3.2, 0.12, 'x', 5, WOOD_L);
      for (const s of [1, -1]) {
        const z = 0.12 + s * 0.012;
        poly(t, tileTone('moss'), [[3.22, 3.18, z], [3.62, 3.18, z], [3.62, 2.56, z], [3.42, 2.7, z]], [0, 0, s]);
        poly(t, tileTone('moss'), [[3.22, 3.18, z], [3.42, 2.7, z], [3.22, 2.56, z]], [0, 0, s]);
        poly(t, CLOTH, [[3.22, 3.06, z + s * 0.006], [3.62, 3.06, z + s * 0.006], [3.62, 2.98, z + s * 0.006], [3.22, 2.98, z + s * 0.006]], [0, 0, s]);
      }
    },
    body(t) {
      frame(t, { braces: false });
      // Right: a pile of rolls, their ends to the customer.
      const violet = shade('#6c5673');
      ([[1.86, 0, violet], [2.17, 0, GOLD], [2.48, 0, ROSE_D], [2.02, 0.25, ROSE], [2.33, 0.25, CLOTH_D]] as const).forEach(([x, y, c]) => roll(t, x, TOP + y, 1.52, c, 1));
      // Left: a rug over a rail, a row of standing rolls.
      block(t, 0.62, 0.02, 0.6, ROSE_D, 0.6, TOP, 1.56);
      plate(t, 0.62, 0.48, ROSE_D, 0.6, 0.36, 1.874);
      plate(t, 0.42, 0.34, CLOTH, 0.6, 0.44, 1.878);
      plate(t, 0.28, 0.22, ROSE_D, 0.6, 0.5, 1.882);
      ([SKY_D, CLOTH, GOLD] as const).forEach((c, i) => {
        round(t, 0.09, 0.09, 0.46 + (i % 2) * 0.1, c, 0.4 + i * 0.21, TOP + 0.02, 1.46 + (i % 2) * 0.08, 10);
      });
      // A curtain gathered to the right front post.
      skin(t, [[2.12, 2.14, 0.04], [2.42, 1.86, 0.06], [2.72, 1.5, 0.04], [2.62, 1.3, 0.03]].map(([x, y, w]) => [[x!, y!, 1.22], [(x! + 2.8) / 2, y! - 0.02, 1.22 + w! * 2], [2.8, y!, 1.22]] as V3[]), (_r, c) => (c ? CLOTH_D : CLOTH), [2.4, 1.8, 0.4]);
      skin(t, [[2.12, 2.14], [2.42, 1.86], [2.72, 1.5], [2.62, 1.3]].map(([x, y]) => [[x!, y!, 1.21], [2.8, y!, 1.21]] as V3[]), () => CLOTH_D, [2.4, 1.8, 2.4]);
      // Behind: bolts lying in two rows.
      ([[0.62, ROSE], [0.95, SKY_D], [1.28, GOLD], [1.61, CLOTH_D], [1.94, violet]] as const).forEach(([x, c], i) => {
        roll(t, x, BENCH_TOP, 0.14, c, -1, 0.155);
        if (i % 2 === 0 && i < 4) roll(t, x + 0.165, BENCH_TOP + 0.26, 0.14, [CLOTH_D, violet, ROSE_D][i / 2]!, -1);
      });
      // The yard: a giant bobbin of thread, a crate of bolts.
      round(t, 0.42, 0.42, 0.11, WOOD_L, 3.5, 0, 1.4, 16);
      tube(t, 0.32, 0.32, 0.56, ROSE, 3.5, 0.11, 1.4, 14);
      for (const y of [0.24, 0.4, 0.55]) tube(t, 0.328, 0.328, 0.025, ROSE_D, 3.5, y, 1.4, 14);
      round(t, 0.42, 0.42, 0.11, WOOD_L, 3.5, 0.67, 1.4, 16);
      lid(t, 0.12, DARK, 3.5, 0.786, 1.4, 10);
      crate(t, 0.62, 0.34, 0.48, 3.5, 0, 0.52);
      for (const [x, c, h] of [[3.32, CLOTH, 0.62], [3.52, violet, 0.72], [3.7, GOLD, 0.56]] as const) round(t, 0.09, 0.09, h, c, x, 0.12, 0.52, 10);
      postLantern(t);
    },
    snow(t) {
      const n = 12;
      const at = (f: number, y: number): V3[] => ring(n, 1.5, 0.56, 0.56 * f, 0.36 * f, y);
      const low = at(1, 2.98).map(([x, y, z], k) => {
        const f = [1, 1.3, 1.08, 1.4][(k % n) % 4]!;
        return [1.5 + (x - 1.5) * f, y - (f - 1) * 0.36 + 0.05, 0.56 + (z - 0.56) * f] as V3;
      });
      skin(t, [low, at(0.24, 3.43)], () => SNOW, [1.5, 1.7, 0.56]);
    },
  },
};

/** What a stall shows on top: its own roof when open, the plain cloth awning while it is still setting up. */
export const stallRoof = (id: StallId, open: boolean): RoofLook => (open ? STALL_MODELS[id] : roofLook('lean'));

/** All of an open stall that stands under its roof: frame, goods, the emblem sign's iron arm. */
export function buildStallBody(t: T, id: StallId): void {
  STALL_MODELS[id].body(t);
  signArm(t);
}
/** Its roof, and the little board behind the badge at the back. */
export function buildStallTop(t: T, id: StallId): void {
  const s = STALL_MODELS[id];
  s.build(t);
  block(t, 0.42, 0.46, 0.03, WOOD_D, W / 2, s.back.y - 0.23, s.back.z + 0.018);
}
/** An open stall, whole (stallBake.ts bakes it for the game). */
export function buildStall(t: T, id: StallId): void {
  buildStallBody(t, id);
  buildStallTop(t, id);
}

/** Two leaves on a stem. */
function sprout(t: T, x: number, y: number, z: number, s: number): void {
  stick(t, 0.03 * s, 0.1 * s, 0.03 * s, LEAF, x, y, z);
  for (const d of [-1, 1]) {
    const p: V3[] = [[x, y + 0.09 * s, z], [x + d * 0.07 * s, y + 0.19 * s, z + 0.055 * s], [x + d * 0.17 * s, y + 0.19 * s, z], [x + d * 0.07 * s, y + 0.15 * s, z - 0.055 * s]];
    poly(t, LEAF, p, [0, 1, 0]);
    poly(t, LEAF_D, p, [0, -1, 0]);
  }
}
/** A ribbon bow. */
function bow(t: T, x: number, y: number, z: number, s: number): void {
  for (const d of [-1, 1]) block(t, 0.13 * s, 0.09 * s, 0.07 * s, CLOTH, x + d * 0.08 * s, y + 0.01, z).rotation.z = d * 0.5;
}
