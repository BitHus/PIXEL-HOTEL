// TM6 / TM10 TOWN CITY (docs/PLAN-TOWN-CITY.md 7): the STREET PROPS of the town data (stalls.json square.town.props): the plaza's ring
// of stone planters, the gate yard's hay stack, hand cart and trough, the craft yard's log cart and timber stack, barrels and crates in
// corners, the drying nets on the quay, the apple cart, the well; and the WASHING LINES between houses (town.lines). Every prop is a
// blocking data piece of whole cells (shared square.ts), built here inside its footprint so nobody walks through it. Low poly on
// purpose (boxes, 6 and 8-sided rounds); all baked into the town's quadrant meshes. Original code-built art. No rules here.
import * as THREE from 'three';
import { TOWN, type PaletteName, type TownLine, type TownProp } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { painted } from '../nature/paint3d.ts';
import { bush } from '../nature/plants3d.ts';
import { arrowBoard, bellyBarrel, framedCrate, IRON, STONE, STONE_LIGHT, tileRoof, timberBench, timberPost, WOOD, WOOD_DARK, WOOD_LIGHT } from './streetPieces3d.ts';
import { ivy, NATURE_KINDS, natureLook, posyLeaves, wheel } from './townNature3d.ts';
import { boxFaces, cone, material, plate, poly, shell, STRAW, tint, type Tone, tube } from './townPieces3d.ts';
import { pillow } from './snowCap3d.ts';
import { seasonLeaf, seasonTint, townSeason } from './townSeason3d.ts';

type P = THREE.Object3D;

/** A banded barrel standing at (x, z). */
export function barrel(p: P, x: number, z: number, s = 1, wood: PaletteName = 'oak'): void {
  bellyBarrel(p, x, z, s, wood === 'oak' ? WOOD : WOOD_DARK);
}

/** A framed crate, optionally heaped with round produce. */
export function crate(p: P, x: number, y: number, z: number, s = 0.5, fill: PaletteName | null = null): void {
  framedCrate(p, x, y, z, s, s * 0.8, s * 0.9);
  if (!fill) return;
  plate(p, s - 0.1, s * 0.9 - 0.1, fill, x, y + s * 0.8 + 0.005, z, 'y');
  for (let i = 0; i < 3; i++) ball(p, s * 0.17, fill, x + (i - 1) * s * 0.26, y + s * 0.86, z + ((i % 2) - 0.5) * s * 0.3, 0);
}

/** A tied sack: a full belly, a tight neck, the cloth standing out above the string. */
export function sack(p: P, x: number, y: number, z: number, tone: PaletteName = 'sand', s = 1): void {
  painted(tube(p, 0.21 * s, 0.19 * s, 0.24 * s, tone, x, y, z, 5), 'none');
  painted(tube(p, 0.05 * s, 0.21 * s, 0.2 * s, tone, x, y + 0.24 * s, z, 5), 'none');
  painted(cone(p, 0.12 * s, 0.13 * s, tone, x, y + 0.42 * s, z, 5), 'none').rotation.x = Math.PI;
}

/** The same faces seen from inside (a shaft). */
function insideOut(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const o = g.toNonIndexed();
  for (const name of ['position', 'normal'] as const) {
    const a = o.getAttribute(name).array as Float32Array;
    for (let i = 0; i < a.length; i += 9) for (let c = 0; c < 3; c++) [a[i + 3 + c], a[i + 6 + c]] = [a[i + 6 + c]!, a[i + 3 + c]!];
    if (name === 'normal') for (let i = 0; i < a.length; i++) a[i] = -a[i]!;
  }
  g.dispose();
  // Its parameters are gone on purpose: the bake must not make a plain cylinder of it again.
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'] as const) out.setAttribute(name, o.getAttribute(name));
  return out;
}

/** A two-wheeled cart bed (2 x 1 cells centred on x, z) with shafts; `load` fills it. */
function cart(p: P, x: number, z: number, load: (bedY: number) => void): void {
  box(p, 1.3, 0.08, 0.7, 'oak', x - 0.1, 0.42, z, 0);
  for (const s of [-1, 1]) box(p, 1.3, 0.24, 0.05, 'walnut', x - 0.1, 0.5, z + s * 0.35, 0);
  box(p, 0.05, 0.24, 0.7, 'walnut', x - 0.75, 0.5, z, 0);
  for (const s of [-1, 1]) wheel(p, x - 0.15, 0.3, z + s * 0.44, 0.3);
  for (const s of [-1, 1]) {
    const shaft = box(p, 0.6, 0.05, 0.05, 'walnut', 0, 0, 0, 0);
    shaft.position.set(x + 0.8, 0.36, z + s * 0.28);
    shaft.rotation.z = -0.35;
  }
  box(p, 0.07, 0.3, 0.07, 'walnut', x - 0.7, 0, z, 0);
  load(0.5);
}

const SUMMER_BLOOMS: readonly PaletteName[] = ['red', 'butter', 'orchid', 'white', 'orange', 'rose'];
/** SQ6: the blooms of this visit's season (summer = as drawn). */
const blooms = (): readonly PaletteName[] => (townSeason() === 'summer' ? SUMMER_BLOOMS : seasonTint().blooms);

/** A straw bale (l along x) on its foot at (x, y, z): full round edges, two ropes that press into it. 58 triangles. */
export function bale(p: P, l: number, h: number, d: number, x: number, y: number, z: number): void {
  const c = 0.13;
  // Three rings of eight corners: the foot, the shoulder, the top.
  const ring = (inset: number, up: number): [number, number, number][] => {
    const [a, b] = [l / 2 - inset, d / 2 - inset];
    return [[a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c], [-a + c, b]].map(([px, pz]) => [x + px!, y + up, z + pz!]);
  };
  const rows = [ring(0.05, 0), ring(0, 0.16), ring(0, h - 0.14), ring(0.11, h)];
  for (let r = 0; r + 1 < rows.length; r++)
    for (let i = 0; i < 8; i++) {
      const [q0, q1, q2, q3] = [rows[r]![i]!, rows[r]![(i + 1) % 8]!, rows[r + 1]![(i + 1) % 8]!, rows[r + 1]![i]!];
      painted(poly(p, STRAW, [q0, q1, q2, q3], [q0[0] + q1[0] - 2 * x, r === 2 ? 0.6 : 0, q0[2] + q1[2] - 2 * z]), 'thatch');
    }
  const t = rows[3]!;
  for (const q of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]] as const) painted(poly(p, STRAW, q.map((i) => t[i]!), [0, 1, 0]), 'thatch');
  for (const s of [-1, 1]) painted(boxFaces(p, 0.07, h + 0.015, d + 0.03, tint('walnut', 'tan', 0.45), x + s * l * 0.22, y, z, [2, 4, 5]), 'none');
}

const BUILD: Record<string, (p: P, x: number, z: number, w: number, d: number, seed: number, snow: boolean) => void> = {
  // VILLAGE 22 DEC: trees, gardens, flower beds, the horse cart and the donkey (townNature3d.ts, from the shared nature kit).
  ...NATURE_KINDS,
  /** SQ4: the cells under the castle gate's drum towers and the guest wing: castleFront3d.ts draws them, the prop only blocks. */
  castle() {},
  /** A round stone tub with a clipped bush and blooms (the plaza's ring). SQ1 PLAZA DRESS: the tub's lip is an open ring, the soil a disc,
   * the blooms plates (96 triangles, was 160), and a low FLOWER BED hugs its foot: a soil ring with six leafy tufts and their blooms. */
  planter(p, x, z, _w, _d, seed, snow) {
    const BLOOMS = blooms();
    cyl(p, 0.42, 0.34, 0.42, 'silver', x, 0, z, 8);
    tube(p, 0.45, 0.45, 0.07, 'steel', x, 0.42, z, 8);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.42, 8).rotateX(-Math.PI / 2), mat('walnut'));
    soil.position.set(x, 0.47, z);
    p.add(soil);
    ball(p, 0.34, snow ? 'white' : seasonLeaf('green'), x, 0.78, z, 0);
    ball(p, 0.22, snow ? 'white' : seasonLeaf('forest'), x + 0.12, 1.02, z - 0.05, 0);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + seed;
      if (!snow || i % 2 === 0) plate(p, 0.14, 0.14, BLOOMS[(seed + i) % BLOOMS.length]!, x + Math.cos(a) * 0.26, 0.98 + (i % 2) * 0.1, z + Math.sin(a) * 0.26, 'y');
    }
    // The bed round its foot (a ring of soil a hair over the paving; snow covers it in Midwinter).
    const bed = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.72, 6, 1).rotateX(-Math.PI / 2), mat(snow ? 'white' : 'walnut'));
    bed.position.set(x, 0.012, z);
    bed.receiveShadow = true;
    p.add(bed);
    if (snow) return;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + seed * 0.7;
      const tx = x + Math.cos(a) * 0.57;
      const tz = z + Math.sin(a) * 0.57;
      cone(p, 0.1, 0.18, seasonLeaf(i % 2 ? 'forest' : 'green'), tx, 0.01, tz, 3);
      plate(p, 0.1, 0.1, BLOOMS[(seed + i * 2) % BLOOMS.length]!, tx, 0.2, tz, 'y');
    }
  },
  /** Owner 4 Dec (less bare ground): a plank bench along its footprint (w cells), a back rail on the north side. */
  bench(p, x, z, w, _d, _seed, snow) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    p.add(g);
    timberBench(g, Math.max(1, w) - 0.16, 0.45, snow);
  },
  /** Two clay flower pots, one tall and one low. */
  pots(p, x, z, _w, _d, seed, snow) {
    const look = natureLook(snow);
    for (const [dx, dz, s] of [[-0.2, 0.08, 1], [0.2, -0.1, 0.72]] as const) {
      painted(tube(p, 0.22 * s, 0.14 * s, 0.36 * s, s === 1 ? 'rust' : 'clay', x + dx, 0, z + dz, 6), 'none');
      posyLeaves(p, x + dx, 0.34 * s, z + dz, 0.27 * s, seed + (s === 1 ? 0 : 3), look, 3);
    }
  },
  /** A stack of round logs between two stakes, bark outside and pale ends (28 Dec: it was four straight planks). */
  woodpile(p, x, z, _w, _d, seed, snow) {
    for (const s of [-1, 1]) boxFaces(p, 0.07, 0.72, 0.07, 'walnut', x, 0, z + s * 0.36, [0, 1, s > 0 ? 4 : 5]);
    const R = 0.125;
    [3, 2, 1].forEach((n, row) => {
      for (let i = 0; i < n; i++) {
        const [cy, cz, k] = [R + row * 0.21, z + (i - (n - 1) / 2) * 0.235, seed + i * 3 + row * 5];
        const [a, b] = [x - 0.36 - (k % 3) * 0.025, x + 0.36 + (k % 4) * 0.02];
        const at = (q: number, u: number): readonly [number, number, number] => { const t = (q / 5) * Math.PI * 2 + 0.3 * (k % 3); return [u, cy + Math.cos(t) * R, cz + Math.sin(t) * R]; };
        for (let q = 0; q < 5; q++) {
          if (row === 0 && i === 1) break; // the middle log below: the others lie over its bark
          const t = ((q + 0.5) / 5) * Math.PI * 2 + 0.3 * (k % 3);
          if (Math.cos(t) < -0.45) continue; // its underside
          painted(poly(p, tint('walnut', 'oak', 0.25 + (k % 3) * 0.2), [at(q, a), at(q + 1, a), at(q + 1, b), at(q, b)], [0, Math.cos(t), Math.sin(t)]), 'planks');
        }
        for (const [u, s] of [[a, -1], [b, 1]] as const) {
          const tone = tint('sand', 'tan', 0.3 + (k % 3) * 0.2);
          poly(p, tone, [at(0, u), at(1.25, u), at(2.5, u), at(3.75, u)], [s, 0, 0]);
        }
      }
    });
    if (snow) pillow(p, 0.8, 0.5, 0.17, x, 0.6, z, seed);
  },
  /** A small round tavern table with two mugs and a stool. */
  table(p, x, z) {
    cyl(p, 0.36, 0.36, 0.06, 'oak', x - 0.08, 0.6, z, 8);
    cyl(p, 0.07, 0.1, 0.6, 'walnut', x - 0.08, 0, z, 5);
    for (const [dx, dz] of [[-0.2, 0.08], [0.06, -0.12]] as const) box(p, 0.1, 0.14, 0.1, 'gold', x + dx, 0.66, z + dz, 0);
    cyl(p, 0.14, 0.14, 0.36, 'walnut', x + 0.36, 0, z + 0.28, 5);
  },
  /** A signpost at a street corner: two arrow boards. */
  signpost(p, x, z, _w, _d, seed) {
    timberPost(p, x, z, 1.96);
    arrowBoard(p, 0.62, 0.24, x + 0.02, 1.68, z + 0.11, seed % 2 ? -0.25 : 0.25);
    arrowBoard(p, 0.55, 0.22, x + 0.11, 1.38, z - 0.02, -Math.PI / 2, WOOD);
  },
  /** A low bush at a wall's foot. */
  shrub: (p, x, z, _w, _d, seed, snow) => bush(p, x - 0.08, z - 0.05, 0.78, seed, natureLook(snow)),
  /** Three tied straw bales (27 Dec sheet): two side by side, one across them, snow on the top one; a pitchfork leans on them. */
  hay(p, x, z, w, d, _seed, snow) {
    const long = w >= d;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (!long) g.rotation.y = Math.PI / 2;
    p.add(g);
    const wide = Math.min(w, d) >= 2;
    const [L, W, H] = [Math.min(1.5, Math.max(w, d) - 0.2), 0.86, 0.6];
    if (wide) for (const s of [-1, 1]) bale(g, L, H, W, 0, 0, s * 0.45);
    else bale(g, L, H, W, 0, 0, 0);
    const top = new THREE.Group();
    top.position.set(0.05, H - 0.02, 0);
    top.rotation.y = wide ? 1.35 : 0.12;
    g.add(top);
    bale(top, L * 0.9, H, W * 0.95, 0, 0, 0);
    if (snow) pillow(top, L * 0.98, W * 1.04, 0.28, 0, H - 0.02, 0, 4);
    const fork = box(g, 0.05, 1.3, 0.05, 'walnut', 0, 0, 0, 0);
    fork.position.set(Math.max(w, d) / 2 - 0.2, 0.65, -Math.min(w, d) / 2 + 0.2);
    fork.rotation.z = 0.2;
  },
  /** The gate yard's hand cart with sacks. */
  handcart(p, x, z) {
    cart(p, x, z, (y) => {
      sack(p, x - 0.45, y, z - 0.1, 'sand');
      sack(p, x - 0.05, y, z + 0.12, 'tan');
      sack(p, x + 0.3, y, z - 0.08, 'sand', 0.9);
    });
  },
  /** The apple cart of the market: heaped red and green fruit. */
  cart(p, x, z) {
    cart(p, x, z, (y) => {
      box(p, 1.2, 0.1, 0.62, 'red', x - 0.1, y, z, 0);
      for (let i = 0; i < 9; i++) ball(p, 0.1, i % 3 === 0 ? 'lime' : i % 3 === 1 ? 'red' : 'crimson', x - 0.6 + (i % 5) * 0.25, y + 0.14 + (i > 4 ? 0.08 : 0), z - 0.2 + ((i * 7) % 5) * 0.1, 0);
    });
  },
  /** The craft yard's log cart: three trunks chained on a long bed. */
  logcart(p, x, z) {
    cart(p, x, z, (y) => {
      for (const [dz, dy] of [[-0.18, 0], [0.18, 0], [0, 0.24]] as const) {
        const log = cyl(p, 0.15, 0.15, 1.5, 'walnut', 0, 0, 0, 6);
        log.rotation.z = Math.PI / 2;
        log.position.set(x - 0.1, y + 0.16 + dy, z + dz);
        const end = cyl(p, 0.11, 0.11, 0.02, 'sand', 0, 0, 0, 6);
        end.rotation.z = Math.PI / 2;
        end.position.set(x + 0.66, y + 0.16 + dy, z + dz);
      }
    });
  },
  /** A stack of sawn timber on two bearers. */
  timber(p, x, z, w) {
    for (const s of [-1, 1]) box(p, 0.12, 0.1, 0.8, 'walnut', x + s * (w / 2 - 0.4), 0, z, 0);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - (k === 2 ? 1 : 0); i++) box(p, w - 0.3, 0.14, 0.22, (i + k) % 2 ? 'oak' : 'tan', x + (k % 2) * 0.06, 0.1 + k * 0.15, z - 0.26 + i * 0.26 + (k === 2 ? 0.13 : 0), 0);
  },
  barrels(p, x, z, _w, _d, seed) {
    barrel(p, x - 0.2, z - 0.15);
    barrel(p, x + 0.22, z + 0.18, 0.85, seed % 2 ? 'walnut' : 'oak');
  },
  crates(p, x, z, w, d, seed) {
    const n = Math.max(1, Math.round(w * d));
    for (let i = 0; i < n; i++) {
      const cx = x - w / 2 + 0.5 + (i % Math.max(1, Math.round(w)));
      const cz = z - d / 2 + 0.5 + Math.floor(i / Math.max(1, Math.round(w)));
      // Two on the ground beside each other, now and then a third across them.
      crate(p, cx - 0.23, 0, cz + 0.06, 0.46, (seed + i) % 3 === 0 ? 'orange' : null);
      crate(p, cx + 0.25, 0, cz - 0.04, 0.44);
      if ((seed + i) % 2 === 0) crate(p, cx + 0.02, 0.37, cz + 0.02, 0.4, 'lime');
    }
  },
  /** Fishing nets drying on a rack, floats, a tub. */
  nets(p, x, z, w, d) {
    for (const s of [-1, 1]) for (const t of [-1, 1]) box(p, 0.08, 1.5, 0.08, 'walnut', x + s * (w / 2 - 0.2), 0, z + t * (d / 2 - 0.25), 0);
    for (const t of [-1, 1]) box(p, w - 0.3, 0.06, 0.06, 'walnut', x, 1.44, z + t * (d / 2 - 0.25), 0);
    const net = plate(p, w - 0.4, d - 0.3, 'steel', x, 1.42, z, 'y');
    net.rotation.z = 0;
    for (let i = 0; i < 4; i++) plate(p, w - 0.5, 0.06, 'navy', x, 1.43, z - d / 2 + 0.4 + i * ((d - 0.8) / 3), 'y');
    for (const s of [-1, 1]) {
      const fall = plate(p, w - 0.5, 0.7, 'steel', x, 0.72, z + s * (d / 2 - 0.24));
      if (s < 0) fall.rotation.y = Math.PI;
    }
    for (let i = 0; i < 4; i++) ball(p, 0.09, i % 2 ? 'red' : 'white', x - 0.5 + i * 0.33, 0.7, z + (d / 2 - 0.22), 0);
    cyl(p, 0.3, 0.26, 0.3, 'oak', x, 0, z, 8);
    cyl(p, 0.26, 0.26, 0.02, 'sky', x, 0.28, z, 8);
  },
  /** Dyers' tubs: two round vats of colour and a cloth over a rail. */
  tubs(p, x, z, _w, d, seed) {
    const dyes: PaletteName[] = ['orchid', 'sky', 'crimson', 'butter', 'lime'];
    for (const s of [-1, 1]) {
      const tz = z + s * (d / 2 - 0.5);
      cyl(p, 0.36, 0.32, 0.46, 'oak', x, 0, tz, 8);
      cyl(p, 0.375, 0.375, 0.05, 'night', x, 0.3, tz, 8);
      cyl(p, 0.3, 0.3, 0.02, dyes[(seed + (s > 0 ? 1 : 0)) % dyes.length]!, x, 0.45, tz, 8);
    }
    box(p, 0.06, 1.2, 0.06, 'walnut', x - 0.38, 0, z, 0);
    box(p, 0.06, 1.2, 0.06, 'walnut', x + 0.38, 0, z, 0);
    box(p, 0.86, 0.05, 0.05, 'walnut', x, 1.18, z, 0);
    for (const s of [1, -1]) {
      const c = plate(p, 0.6, 0.6, dyes[(seed + 2) % dyes.length]!, x, 0.56, z + s * 0.03);
      if (s < 0) c.rotation.y = Math.PI;
    }
  },
  /** A stone trough with water. */
  trough(p, x, z) {
    for (const s of [-1, 1]) {
      painted(shell(p, 0.22, 0.24, 0.56, STONE, x + s * 0.38, 0, z), 'none');
      painted(shell(p, 0.26, 0.2, 0.6, STONE_LIGHT, x + s * 0.37, 0.24, z), 'none');
      painted(boxFaces(p, 0.52, 0.32, 0.07, WOOD, x, 0.08, z + s * 0.2, [2, 4, 5]), 'planks');
    }
    plate(p, 0.52, 0.36, 'sky', x, 0.34, z, 'y');
  },
  /** A round fieldstone well: an open shaft with water, a windlass with rope, crank and bucket, a red tiled roof, ivy (2 x 2 cells). */
  well(p, x, z, _w, _d, seed, snow) {
    const N = 10;
    painted(tube(p, 0.74, 0.8, 0.56, STONE, x, 0, z, N), 'stone');
    painted(tube(p, 0.8, 0.8, 0.14, STONE_LIGHT, x, 0.56, z, N), 'none');
    const flat = (r0: number, r1: number, y: number, tone: Tone): void => {
      const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, N, 1, Math.PI / 4).rotateX(-Math.PI / 2), material(tone));
      m.position.set(x, y, z);
      m.receiveShadow = true;
      p.add(painted(m, 'none'));
    };
    flat(0.54, 0.8, 0.7, snow ? 'white' : STONE_LIGHT);
    flat(0.54, 0.6, 0.56, STONE_LIGHT); // closes the coping's inner foot
    flat(0, 0.56, 0.34, snow ? 'silver' : tint('sky', 'navy', 0.45));
    // The shaft's inside: the same tube turned inside out.
    const inside = painted(tube(p, 0.55, 0.55, 0.38, tint('slate', 'dusk', 0.4), x, 0.33, z, N), 'none');
    inside.geometry = insideOut(inside.geometry as THREE.BufferGeometry);
    for (const s of [-1, 1]) painted(boxFaces(p, 0.13, 1.5, 0.13, WOOD, x + s * 0.68, 0.5, z, [0, 1, 4, 5]), 'planks');
    const lying = (r: number, len: number, dx: number, tone: Tone): void => {
      const m = painted(tube(p, r, r, len, tone, 0, 0, 0, 6), 'none');
      m.rotation.z = Math.PI / 2;
      m.position.set(x + dx, 1.42, z);
    };
    lying(0.055, 1.36, 0, WOOD_DARK);
    lying(0.1, 0.42, 0, tint('tan', 'cream', 0.3));
    boxFaces(p, 0.05, 0.26, 0.05, IRON, x + 0.8, 1.2, z, [0, 1, 4, 5]);
    boxFaces(p, 0.16, 0.05, 0.05, WOOD_LIGHT, x + 0.86, 1.18, z, [0, 2, 4, 5]);
    boxFaces(p, 0.03, 0.42, 0.03, tint('tan', 'cream', 0.3), x, 0.98, z, [0, 1, 4, 5]);
    painted(tube(p, 0.13, 0.1, 0.2, WOOD, x, 0.8, z, 6), 'none');
    const rim = painted(new THREE.Mesh(new THREE.CircleGeometry(0.12, 6, Math.PI / 4).rotateX(-Math.PI / 2), WOOD_DARK), 'none');
    rim.position.set(x, 0.98, z);
    p.add(rim);
    tileRoof(p, 1.72, 0.72, 0.6, x, 2.36, z, snow);
    if (!snow) for (const [a, y] of [[0.9, 0.52], [3.9, 0.42]] as const) ivy(p, x + Math.cos(a) * 0.76, y, z + Math.sin(a) * 0.76, seed);
  },
};

/** One street prop of the data inside its footprint (unknown kinds become a plain crate so the blocked cell is never empty). */
export function townProp(p: P, prop: TownProp, index: number, snow = false): void {
  const w = prop.w ?? 1;
  const d = prop.d ?? 1;
  const x = prop.col + w / 2;
  const z = prop.row + d / 2;
  (BUILD[prop.kind] ?? BUILD.crates!)(p, x, z, w, d, index + prop.col * 3 + prop.row, snow);
}

export const PROP_KINDS: readonly string[] = Object.keys(BUILD);

/** A washing line: a rope that sags between two points above head height, with five or six cloths. */
export function washingLine(p: P, line: TownLine, index: number): void {
  const [x0, z0] = line.from;
  const [x1, z1] = line.to;
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.5) return;
  const yaw = Math.atan2(x1 - x0, z1 - z0);
  const g = new THREE.Group();
  g.position.set(x0, 0, z0);
  g.rotation.y = yaw; // local +z runs along the line
  const top = 2.75;
  const sag = 0.22;
  const n = Math.max(3, Math.round(len / 0.55));
  // 28 DEC (audit: "flat squares, like sticky notes"): linen shirts, breeches, an apron, a sheet and stockings in washed-out dyes.
  const dyes: Tone[] = [tint('cream', 'sand', 0.25), tint('crimson', 'silver', 0.42), tint('white', 'silver', 0.3), tint('navy', 'silver', 0.45), tint('sand', 'tan', 0.35), tint('forest', 'silver', 0.35)];
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    const y0 = top - Math.sin(u0 * Math.PI) * sag;
    const y1 = top - Math.sin(u1 * Math.PI) * sag;
    const seg = boxFaces(g, 0.03, 0.03, Math.hypot(len / n, y1 - y0), 'tan', 0, 0, 0, [0, 1, 2]);
    seg.position.set(0, (y0 + y1) / 2, ((u0 + u1) / 2) * len);
    seg.rotation.x = -Math.atan2(y1 - y0, len / n);
    if (i === 0 || i === n - 1) continue;
    const [yt, zm] = [(y0 + y1) / 2, ((u0 + u1) / 2) * len];
    const dye = dyes[(index * 2 + i) % dyes.length]!;
    // One flat piece of cloth, both sides: corners as [along the line, down from it].
    const cloth = (pts: readonly (readonly [number, number])[], tone = dye): void => {
      for (const s of [1, -1]) {
        const m = poly(g, tone, pts.map(([z, d]) => [s * 0.004 + Math.max(0, d - 0.1) * 0.12, yt - d, zm + z] as const), [s, 0, 0]);
        m.castShadow = s === 1;
        m.name = 'cloth';
      }
    };
    const kind = (index + i) % 5;
    if (kind === 0) { cloth([[-0.15, 0.02], [0.15, 0.02], [0.17, 0.5], [-0.17, 0.48]]); for (const s of [-1, 1]) cloth([[s * 0.15, 0.02], [s * 0.15, 0.17], [s * 0.27, 0.36], [s * 0.31, 0.27]]); }
    else if (kind === 1) for (const s of [-1, 1]) cloth([[0, 0.02], [s * 0.15, 0.02], [s * 0.19, 0.52], [s * 0.05, 0.5]]);
    else if (kind === 2) cloth([[-0.23, 0.02], [0.23, 0.02], [0.22, 0.66], [-0.24, 0.62]], dyes[2]!);
    else if (kind === 3) for (const s of [-1, 1]) { cloth([[s * 0.1 - 0.045, 0.02], [s * 0.1 + 0.045, 0.02], [s * 0.1 + 0.05, 0.36], [s * 0.1 - 0.04, 0.36]]); cloth([[s * 0.1 - 0.04, 0.27], [s * 0.1 + 0.05, 0.27], [s * 0.1 + 0.13, 0.4], [s * 0.1 - 0.04, 0.36]]); }
    else cloth([[-0.11, 0.02], [0.11, 0.02], [0.2, 0.46], [-0.2, 0.48]]);
  }
  p.add(g);
}

/** Every prop and washing line of the town data. */
export function townProps(p: P, snow = false, props: readonly TownProp[] = TOWN.props): void {
  props.forEach((prop, i) => townProp(p, prop, i, snow)); // W1b: the big world passes its props (tapstraat.ts tapProps: two moved aside)
  TOWN.lines.forEach((l, i) => washingLine(p, l, i));
}
