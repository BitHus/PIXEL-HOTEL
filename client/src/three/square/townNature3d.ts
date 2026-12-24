// VILLAGE IN NATURE 22 DEC (owner: "a village inside nature ... winding dirt paths, grass in shades, many trees and bushes, fences"): what grows and
// lives in the castle town, built from the shared kit nature/plants3d.ts: the data's trees, gardens, flower beds, the horse with its cart and the
// donkey (props of stalls.json square.town.props; each blocks its cells), tufts and flowers strewn over the open grass (looks only, you walk
// through them) and the FOREST RING just outside the walls, open where the roads run out. All baked with the town. No rules here.
import * as THREE from 'three';
import { isCanalWater, squareScene, BUILD_CELL, TOWN, TOWN_ROADS, townGround, squareLookup, type PaletteName, type TownProp } from '@pixel-hotel/shared';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { addSoup, bloomsOn, bush, fence, flowers, footBlot, grass, log, rock, shade, stump, tree, type NatureLook, type TreeKind } from '../nature/plants3d.ts';
import { leafDome, leafTone, type LeafTone, type Soup } from '../nature/foliage.ts';
import { painted } from '../nature/paint3d.ts';
import { windingLine } from '../nature/groundPaint.ts';
import { IRON, WOOD, WOOD_LIGHT } from './streetPieces3d.ts';
import { boxFaces, cone, plate, poly, shell, tube } from './townPieces3d.ts';
import { seasonLeaf, seasonTint, townSeason } from './townSeason3d.ts';

type P = THREE.Object3D;
type Kind = (p: P, x: number, z: number, w: number, d: number, seed: number, snow: boolean) => void;

const SUMMER_BLOOMS: readonly PaletteName[] = ['red', 'butter', 'orchid', 'white', 'orange', 'rose'];
export const natureLook = (snow: boolean): NatureLook => ({ snow, leaf: seasonLeaf, blooms: townSeason() === 'summer' ? SUMMER_BLOOMS : seasonTint().blooms });

const treeKind = (kind: TreeKind, s: number): Kind => (p, x, z, _w, _d, seed, snow) => tree(p, kind, x, z, s * (0.92 + hash2(seed, 1, 5) * 0.18), seed, natureLook(snow));

/** A four-legged friend standing along +x: `s` size, the coat, the mane. Soft boxes like our dolls: body, chest, neck, head, ears, tail. */
function beast(p: P, x: number, z: number, s: number, coat: PaletteName, dark: PaletteName, ears: number, dip = 0): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  p.add(g);
  const muzzle = shade(coat, 'cream', 0.45);
  const soft = (w: number, h: number, d: number, c: PaletteName | THREE.Material, bx: number, by: number, bz: number): THREE.Mesh => {
    // One rounding step (108 triangles a piece): kit.box's two steps are for things you see up close.
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.3), typeof c === 'string' ? mat(c) : c);
    m.position.set(bx, by + h / 2, bz);
    m.castShadow = true;
    g.add(m);
    return painted(m, 'none');
  };
  const tone = (c: THREE.Color): THREE.Material => new THREE.MeshStandardMaterial({ color: c });
  soft(1.02, 0.52, 0.46, coat, 0, 0.62, 0);
  soft(0.34, 0.5, 0.42, coat, 0.38, 0.68, 0);
  for (const [lx, lz] of [[-0.38, -0.14], [-0.38, 0.14], [0.4, -0.14], [0.4, 0.14]] as const) {
    painted(shell(g, 0.15, 0.66, 0.15, coat, lx, 0, lz), 'none');
    painted(shell(g, 0.18, 0.14, 0.18, dark, lx, 0, lz), 'none');
  }
  const neck = soft(0.3, 0.62, 0.28, coat, 0.58, 0.92 - dip, 0);
  neck.rotation.z = -0.55 - dip;
  const mane = soft(0.12, 0.62, 0.12, dark, 0.47, 1.0 - dip, 0);
  mane.rotation.z = -0.55 - dip;
  soft(0.44, 0.27, 0.26, coat, 0.86, 1.3 - dip * 2, 0);
  soft(0.18, 0.2, 0.22, tone(muzzle), 1.1, 1.28 - dip * 2, 0);
  for (const s2 of [-1, 1]) {
    painted(cone(g, 0.07, ears, coat, 0.72, 1.55 - dip * 2, s2 * 0.09, 4), 'none');
    painted(plate(g, 0.06, 0.07, 'outline', 0.9, 1.42 - dip * 2, s2 * 0.142), 'none').rotation.y = s2 < 0 ? Math.PI : 0;
  }
  const tail = soft(0.1, 0.5, 0.12, dark, -0.56, 0.56, 0);
  tail.rotation.z = -0.22;
}

/** A spoked wheel standing across z. */
export function wheel(p: P, x: number, y: number, z: number, r: number): void {
  for (const s of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.76, r, 10, 1), new THREE.MeshStandardMaterial({ color: shade('walnut', 'outline', 0.25) }));
    ring.position.set(x, y, z + s * 0.045);
    if (s < 0) ring.rotation.y = Math.PI;
    p.add(ring);
    for (let i = 0; i < 3; i++) {
      const sp = plate(p, 0.06, r * 1.7, 'oak', 0, 0, 0);
      sp.position.set(x, y, z + s * 0.035);
      sp.rotation.set(0, s < 0 ? Math.PI : 0, (i * Math.PI) / 3);
    }
  }
  const tread = tube(p, r, r, 0.09, 'walnut', 0, 0, 0, 10);
  tread.position.set(x, y, z);
  tread.rotation.x = Math.PI / 2;
}

/** Leaves with a few blooms on them, sitting on (x, y, z): a pot, a planter, a basket. */
export function posyLeaves(p: P, x: number, y: number, z: number, r: number, seed: number, look: NatureLook, n = 3): void {
  const leaf = look.leaf && !look.snow ? look.leaf : (k: PaletteName): PaletteName => k;
  const out: Soup = { pos: [], nrm: [], col: [] };
  leafDome(out, x, y + r * 0.12, z, { rx: r, ry: r * 0.85, n: 5, yaw: seed, seed, open: true, snow: look.snow ? 0.85 : 0, droop: 0.3 }, leafTone(leaf('forest'), leaf('green'), leaf('lime')));
  addSoup(p, out);
  const B = look.snow ? (['red', 'crimson'] as const) : (look.blooms ?? SUMMER_BLOOMS);
  bloomsOn(p, x, y, z, r, seed, B, n);
}

/** A climbing plant against a wall. */
export function ivy(p: P, x: number, y: number, z: number, seed: number): void {
  const out: Soup = { pos: [], nrm: [], col: [] };
  for (const [dy, r] of [[0.1, 0.17], [-0.16, 0.13]] as const) leafDome(out, x, y + dy, z, { rx: r, ry: r, n: 5, yaw: seed + dy * 9, seed, open: true, droop: 0.6 }, leafTone('forest', 'green', 'lime'));
  addSoup(p, out);
}

/** The nature kinds of the town's props (townProps3d.ts adds them to its own). */
export const NATURE_KINDS: Readonly<Record<string, Kind>> = {
  oak: treeKind('oak', 1),
  birch: treeKind('birch', 1),
  apple: treeKind('apple', 0.95),
  pine: treeKind('pine', 1),
  bush: (p, x, z, _w, _d, seed, snow) => bush(p, x, z, 1, seed, natureLook(snow), seed % 2 === 0),
  rock: (p, x, z, _w, _d, seed, snow) => rock(p, x, z, 0.85, seed, natureLook(snow)),
  stump: (p, x, z, _w, _d, seed, snow) => stump(p, x, z, 1 + (seed % 3) * 0.08, natureLook(snow)),
  log: (p, x, z, w, _d, _seed, snow) => log(p, x, z, w - 0.25, 0.16, natureLook(snow)),
  /** A flower planter on the plaza (24 Dec sheet): a splayed timber box with iron corners, full of leaves and blooms (1 or 2 cells long). */
  posy(p, x, z, w, d, seed, snow) {
    const look = natureLook(snow);
    const along = w >= d;
    const [len, wide] = [Math.max(w, d) - 0.22, Math.min(w, d) - 0.36];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (!along) g.rotation.y = Math.PI / 2;
    p.add(g);
    // The box is wider at its rim than at its foot.
    const h = 0.42;
    const [a, b] = [len / 2, wide / 2];
    const c = 0.86;
    painted(poly(g, WOOD, [[-a * c, 0.05, b * c], [a * c, 0.05, b * c], [a, h, b], [-a, h, b]], [0, 0, 1]), 'planks');
    painted(poly(g, WOOD, [[-a * c, 0.05, -b * c], [a * c, 0.05, -b * c], [a, h, -b], [-a, h, -b]], [0, 0, -1]), 'planks');
    for (const s of [-1, 1]) {
      painted(poly(g, WOOD, [[s * a * c, 0.05, -b * c], [s * a * c, 0.05, b * c], [s * a, h, b], [s * a, h, -b]], [s, 0, 0]), 'planks');
      // A thick end board with iron on it: the feet the box stands on.
      painted(shell(g, 0.1, h + 0.05, wide + 0.06, WOOD_LIGHT, s * (a - 0.1), 0, 0), 'planks');
      painted(boxFaces(g, 0.045, h + 0.055, wide + 0.075, IRON, s * (a - 0.1), 0, 0, [2, 4, 5]), 'none');
    }
    plate(g, len, wide, snow ? 'white' : 'walnut', 0, h - 0.03, 0, 'y');
    const n = len > 1 ? 3 : 2;
    for (let i = 0; i < n; i++) posyLeaves(g, ((i + 0.5) / n - 0.5) * (len - 0.1), h - 0.05, (i % 2 ? -0.05 : 0.05), n === 3 ? 0.34 : 0.29, seed + i * 2, look, 3);
  },
  /** A fenced vegetable garden: dark beds with cabbages, carrots and beans, a rail fence with an open corner. Under snow: white rows. */
  garden(p, x, z, w, d, seed, snow) {
    const look = natureLook(snow);
    const [x0, x1, z0, z1] = [x - w / 2 + 0.12, x + w / 2 - 0.12, z - d / 2 + 0.12, z + d / 2 - 0.12];
    fence(p, x0, z0, x1, z0, look);
    fence(p, x0, z0, x0, z1, look);
    fence(p, x1, z0, x1, z1, look);
    fence(p, x0, z1, x1 - 0.95, z1, look);
    const g: Soup[] = [];
    const rows = Math.max(2, Math.round((d - 0.5) / 0.6));
    for (let r = 0; r < rows; r++) {
      const rz = z0 + 0.42 + (r * (d - 1.05)) / Math.max(1, rows - 1);
      const bed = painted(shell(p, w - 0.7, 0.11, 0.38, shadeMat('walnut', 'outline', 0.2), x, 0, rz), 'none');
      bed.castShadow = false;
      if (snow) plate(p, w - 0.76, 0.28, 'white', x, 0.12, rz, 'y');
      const n = Math.round((w - 0.8) / 0.62);
      for (let i = 0; i < n; i++) {
        const px = x - (w - 1.0) / 2 + (i * (w - 1.0)) / Math.max(1, n - 1);
        const kind = (seed + r) % 3;
        const at = { pos: [], nrm: [], col: [] } as Soup;
        const put = (rx: number, ry: number, y: number, leaves: number, tone: LeafTone): void => leafDome(at, px, y, rz, { rx, ry, n: leaves, yaw: i * 1.3 + r, seed: seed + i + r * 5, open: true, droop: 0.25, snow: snow ? 0.6 : 0 }, tone);
        if (kind === 0) put(0.24, 0.27, 0.15, 5, leafTone('green', 'lime', 'lime')); // cabbage
        else if (kind === 1) put(0.18, 0.34, 0.12, 4, leafTone('forest', 'green', 'lime')); // carrots: bushy tops
        else put(0.16, 0.5, 0.13, 4, leafTone('pine', seasonLeaf('forest'), seasonLeaf('green'))); // beans
        g.push(at);
      }
    }
    for (const at of g) addSoup(p, at);
  },
  /** A brown horse in front of a two-wheeled cart with straw and sacks (3 x 1 cells, the horse to the east). */
  horsecart(p, x, z, w, _d, _seed, snow) {
    const x0 = x - w / 2;
    beast(p, x0 + 2.12, z, 0.72, 'rust', 'outline', 0.14);
    for (const s of [-1, 1]) {
      const shaft = shell(p, 1.55, 0.06, 0.06, 'oak', x0 + 1.72, 0.56, z + s * 0.24);
      shaft.rotation.z = 0.03;
      wheel(p, x0 + 0.72, 0.36, z + s * 0.44, 0.36);
      shell(p, 1.2, 0.26, 0.05, 'oak', x0 + 0.72, 0.6, z + s * 0.36);
    }
    shell(p, 1.24, 0.08, 0.74, 'walnut', x0 + 0.72, 0.52, z);
    for (const s of [-1, 1]) shell(p, 0.05, 0.26, 0.74, 'oak', x0 + 0.72 + s * 0.6, 0.6, z);
    painted(shell(p, 0.62, 0.36, 0.6, snow ? 'white' : 'butter', x0 + 0.42, 0.6, z), 'thatch');
    for (const [dx, dz, c] of [[0.88, -0.14, 'sand'], [1.1, 0.14, 'tan'], [0.94, 0.18, 'cream']] as const) {
      painted(tube(p, 0.1, 0.17, 0.3, c, x0 + dx, 0.6, z + dz, 6), 'none');
      painted(cone(p, 0.12, 0.12, c, x0 + dx, 0.88, z + dz, 5), 'none');
    }
    // The harness: a red collar and a blanket.
    painted(shell(p, 0.08, 0.46, 0.4, 'crimson', x0 + 2.46, 0.46, z), 'none');
    painted(shell(p, 0.34, 0.03, 0.37, 'navy', x0 + 2.06, 0.83, z), 'none');
  },
  /** A grey donkey nosing at its hay, two baskets on its back. */
  donkey(p, x, z, _w, _d, seed, snow) {
    beast(p, x - 0.25, z, 0.62, 'steel', 'dusk', 0.3, 0.12);
    for (const s of [-1, 1]) {
      painted(shell(p, 0.32, 0.26, 0.16, 'oak', x - 0.3, 0.46, z + s * 0.22), 'thatch');
      plate(p, 0.26, 0.12, seed % 2 ? 'lime' : 'orange', x - 0.3, 0.73, z + s * 0.22, 'y');
    }
    painted(cone(p, 0.26, 0.24, snow ? 'white' : 'butter', x + 0.68, 0, z, 6), 'thatch');
  },
};

const mats = new Map<string, THREE.MeshStandardMaterial>();
function shadeMat(a: PaletteName, b: PaletteName, t: number): THREE.MeshStandardMaterial {
  const k = `${a}${b}${t}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: shade(a, b, t) })));
  return m;
}

/** Tufts of tall grass, wild flowers and a few ferny bushes strewn over the open grass of the town (never on a path, a stall front, a door or
 * a piece). You walk through them. Returns how many patches it made. */
export function townGreens(p: P, props: readonly TownProp[] = TOWN.props, snow = false): number {
  const look = natureLook(snow);
  const taken = new Set<string>();
  const block = (c0: number, r0: number, w: number, d: number, m = 0): void => {
    for (let c = Math.floor(c0) - m; c < c0 + w + m; c++) for (let r = Math.floor(r0) - m; r < r0 + d + m; r++) taken.add(`${c},${r}`);
  };
  for (const b of TOWN.buildings) block(b.col, b.row, b.w, b.d);
  for (const q of props) if (!['oak', 'birch', 'apple', 'pine'].includes(q.kind)) block(q.col, q.row, q.w ?? 1, q.d ?? 1);
  for (const it of squareScene().items) {
    const t = squareLookup(it.typeId);
    const [w, d] = [Math.ceil(t.w / BUILD_CELL), Math.ceil(t.d / BUILD_CELL)];
    if (it.typeId.startsWith('sq_prop') || it.typeId.startsWith('town_')) continue;
    // Stalls keep their fronts clear (two rows).
    block(Math.round(it.x / BUILD_CELL - w / 2), Math.round(it.y / BUILD_CELL) - d, w, d + (it.typeId === 'square_stall' ? 2 : 1));
  }
  let n = 0;
  for (let r = 1; r < 36; r++)
    for (let c = 0; c < 48; c++) {
      const k = townGround(c, r);
      if (k === 'street' || k === 'plaza' || k === 'bridge' || k === 'water' || taken.has(`${c},${r}`)) continue;
      const h = hash2(c, r, 77);
      const [x, z] = [c + 0.25 + hash2(r, c, 78) * 0.5, r + 0.25 + hash2(c + 3, r, 79) * 0.5];
      const bank = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => isCanalWater(c + dc!, r + dr!));
      if (h < (bank ? 0.45 : 0.17)) grass(p, x, z, bank ? 1.35 : 1.1, c * 31 + r, look, bank ? 7 : 5);
      else if (h < (bank ? 0.6 : 0.3) && !snow) flowers(p, x, z, 0.42, c * 7 + r, look, 4);
      else continue;
      n++;
    }
  return n;
}

/** One tree of the forest ring. */
export interface ForestSpot {
  x: number;
  z: number;
  s: number;
  kind: TreeKind | 'bush';
}
/** The outer ring's terraced fields below the south wall (ringPlaces3d.ts terraces), with room round them. */
const FIELDS: readonly (readonly [number, number, number, number])[] = [[8.2, 37.7, 21.6, 47], [32, 37.7, 51.4, 47]];
/** THE FOREST RING: real wood just outside the walls of a w x h town, west, east and south, open for the roads that run out. Pure and stable. */
export function forestSpots(w: number, h: number): ForestSpot[] {
  const roads = TOWN_ROADS.map((r) => ({ pts: windingLine(r.pts), w: r.w }));
  const out: ForestSpot[] = [];
  const canal = TOWN.canal?.pts.at(-1)?.[0] ?? -99;
  const step = 2.25;
  for (let gz = -1; gz <= h + 11; gz += step)
    for (let gx = -7.9; gx <= w + 7.9; gx += step) {
      const [i, j] = [Math.round(gx / step), Math.round(gz / step)];
      const x = gx + (hash2(i, j, 61) - 0.5) * 1.3;
      const z = gz + (hash2(j, i, 62) - 0.5) * 1.3;
      const out0 = Math.max(-x, x - w, z - h);
      if (out0 < 2.15) continue;
      const south = z > h + 1.4;
      if (south && z > h + 7.4) continue;
      // Clear of the roads, the canal's way out and the gate's view.
      if (roads.some((r) => r.pts.some(([rx, rz]) => Math.hypot(rx - x, rz - z) < r.w / 2 + 1.35))) continue;
      if (south && Math.abs(x - canal) < 2.6) continue;
      if (FIELDS.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
      const pick = hash2(i, j, 63);
      if (pick < 0.22) continue; // small clearings
      const kind = pick < 0.32 ? 'bush' : pick < 0.62 ? 'pine' : pick < 0.86 ? 'oak' : 'birch';
      out.push({ x, z, kind, s: 0.95 + hash2(j, i, 64) * 0.45 });
    }
  return out;
}

/** The ring is baked in this many stretches: west (north, south), east (the same), south (west, middle, east). */
export const FOREST_PARTS = 7;
const partOf = (x: number, z: number, w: number, h: number): number => {
  if (z > h + 1.4) return 4 + Math.max(0, Math.min(2, Math.floor((x / w) * 3)));
  return (x < 0 ? 0 : 2) + (z < h / 2 ? 0 : 1);
};

/** Builds stretch `part` of the forest ring (trees, bushes, rocks, stumps) into `p`. */
export function townForest(p: P, w: number, h: number, part: number, snow = false): void {
  const look = natureLook(snow);
  forestSpots(w, h).forEach((t, i) => {
    if (partOf(t.x, t.z, w, h) !== part) return;
    if (t.kind === 'bush') bush(p, t.x, t.z, 1.15, i, look, i % 3 === 0);
    else tree(p, t.kind, t.x, t.z, t.s, i + 3, look, true);
    footBlot(p, t.x, t.z, t.kind === 'bush' ? 0.7 : 1.05 * t.s, snow);
    if (i % 9 === 4) rock(p, t.x + 0.9, t.z + 0.5, 0.8, i, look);
    if (i % 13 === 6) stump(p, t.x - 1, t.z + 0.6, 1, look);
  });
}
