// GEN 4 WORLD BUILDER (vault 'Eigen werelden en wereldslot', package B): the WILD worlds you seek and may lock. One pure, integer-only build
// per seed on the gen 2 footprint (96 x 96), in the gen 2 World2 shape, but NO houses, roads or home things: the tavern, shaft, field and
// pond plots are empty and there are no sites. The seed alone picks one of five KINDS that differ in shape and water:
//   island   a small crescent round a bay, wide beaches, one hill          valley  a river from coast to coast between two terraced walls
//   marsh    low ragged land broken by dozens of pools                     heights cliffs in steps of 3 with a mountain lake high up
//   dunes    long sand ridges with a steep lee side and one green oasis
// Each has a safe flat ARRIVAL, a LANDMARK of plain terrain blocks 8 to 10 columns up-screen of it (the first camera view looks to -x -z),
// and one FIND at least GEN4_FIND_MIN columns away: a terrain block under a loose stone in a patch that does not belong there (worldFindOf;
// punch.ts pays its seed once). Build order: land + water + height per kind -> arrival and landmark ground -> find spot -> TRAILS (lowest
// cost, 1-block steps, a stone ford through shallow water) -> water banks -> surface -> stamps -> trees and pieces -> the CHECK pass
// (landmark and find reachable on foot, every bank closed; else the next detail try). No lava: a world you can seek again would be an
// endless source of live cinder. Cached per seed: the cache only saves work.
import { REALM_GROUND_Y as GY, REALM_H, REALM_ISLAND_H, REALM_ISLAND_W } from '../../config/realm.ts';
import { dist2, idiv, IHeap, ihash, inoise, irng } from '../gen2/imath.ts';
import { type Piece, type RegionTheme, type TreeKind, type TreeSpot, type World2, world2 } from '../gen2/world.ts';
import { R2_CLAY, R2_COBBLE, R2_HEATH, R2_MOSS, R2_SAND, R2_TILLED, R2_BRICK, R4_HEDGE, R4_LOG, R_DIRT, R_GRASS, R_STONE, REALM_BASE_PALETTE_4, type RealmCell } from '../grid.ts';
import { GEN4_ARRIVAL_CLEAR, GEN4_FIND, GEN4_FIND_MIN, GEN4_SEA, GEN4_TRIES, WORLD_KINDS, type WorldKind } from './config.ts';

export interface WorldFind extends RealmCell {
  /** The seed it gives, once. */
  seed: (typeof GEN4_FIND)[WorldKind]['seed'];
  /** The terrain kind it hides as (a placed block at the cell has another kind, so it never pays again). */
  kind: string;
}
export interface World4 extends World2 {
  kind: WorldKind;
  /** The landmark: its middle column and every block of it. */
  landmark: { x: number; z: number; cells: RealmCell[] };
  find: WorldFind;
}

const W = REALM_ISLAND_W;
const D = REALM_ISLAND_H;
const N = W * D;
const SEA = 0;
const LAND = 1;
const LAKE = 2;
const RIVER = 3;
const FAR = 1 << 20;
const DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const at = (x: number, z: number): number => z * W + x;
const inFoot = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < W && z < D;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const xz = (i: number): [number, number] => [i % W, idiv(i, W)];

/** The kind of a seed (cheap: nothing is built). Plain seed % 5: worlds.ts offerSeeds builds seeds of a chosen kind on it. */
export const worldKindOf = (seed: number): WorldKind => WORLD_KINDS[(seed >>> 0) % WORLD_KINDS.length]!;

const THEME: Readonly<Record<WorldKind, RegionTheme>> = { island: 'meadow', valley: 'meadow', marsh: 'marsh', heights: 'pine', dunes: 'heath' };

/** 4-neighbour distance from `sources` over cells where `walk` holds. */
function bfs(sources: readonly number[], walk: (i: number) => boolean): Int32Array {
  const dist = new Int32Array(N).fill(FAR);
  const q = [...sources];
  for (const s of q) dist[s] = 0;
  for (let k = 0; k < q.length; k++) {
    const i = q[k]!;
    const [x, z] = xz(i);
    for (const [dx, dz] of DIRS) {
      if (!inFoot(x + dx, z + dz)) continue;
      const j = at(x + dx, z + dz);
      if (dist[j]! < FAR || !walk(j)) continue;
      dist[j] = dist[i]! + 1;
      q.push(j);
    }
  }
  return dist;
}

/** One column of a kind's raw shape: its surface, ground height above GY, water depth. */
interface Col {
  s: number;
  h: number;
  depth: number;
}
const sea: Col = { s: SEA, h: 0, depth: 0 };
/** A dune ridge from windward to lee (a slow climb, then a drop of two). */
const RIDGE = [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 2, 0];

/** The raw shape at canonical (a, b); the arrival is near (54, 58), the landmark near (46, 50). */
function shapeOf(kind: WorldKind, a: number, b: number, salt: number, river: Int32Array, oasis: { a: number; b: number }): Col {
  const X = 2 * a + 1 - W;
  const Z = 2 * b + 1 - D;
  const land = (h: number): Col => ({ s: LAND, h, depth: 0 });
  const wob = (wl: number, amp: number, k: number): number => idiv(inoise(a, b, wl, salt ^ k) * amp, 1024);
  switch (kind) {
    case 'island': {
      const R = 2 * (37 - wob(14, 9, 0x11));
      if (X * X + Z * Z > R * R) return sea;
      // The bay: two circles bitten out of the side, open to the sea.
      const bay = 11 + wob(9, 4, 0x12);
      if (dist2(a, b, 68, 36) <= bay * bay || dist2(a, b, 79, 28) <= 12 * 12) return sea;
      const d2 = dist2(a, b, 36, 38);
      let h = 0;
      while (h < 6 && d2 < (18 - 3 * h) * (18 - 3 * h)) h++;
      return land(Math.max(h, idiv(Math.max(0, inoise(a, b, 13, salt ^ 0x13) - 620), 200)));
    }
    case 'valley': {
      const R = 2 * (45 - wob(12, 4, 0x21));
      if (X * X * X * X + Z * Z * Z * Z > R * R * R * R) return sea;
      const off = Math.abs(a - river[b]!);
      if (off <= 2) return { s: RIVER, h: 0, depth: off <= 1 ? 2 : 1 };
      // The walls climb to a broken crest, never to one flat table.
      const crest = 3 + wob(13, 8, 0x24);
      return land(clamp(Math.min(idiv(off * 8 - 88 + wob(15, 24, 0x22), 20), crest), 0, 9));
    }
    case 'marsh': {
      const R = 2 * (45 - wob(9, 18, 0x31));
      if (X * X + Z * Z > R * R) return sea;
      const n = inoise(a, b, 8, salt ^ 0x32) * 3 + inoise(a, b, 4, salt ^ 0x33);
      if (n > 2360) return { s: LAKE, h: 0, depth: n > 2900 ? 2 : 1 };
      return land(n < 1300 ? 1 : 0);
    }
    case 'heights': {
      const R = 2 * (40 - wob(10, 5, 0x41));
      if (Math.max(Math.abs(X), Math.abs(Z)) > R || Math.abs(X) + Math.abs(Z) > idiv(R * 3, 2)) return sea;
      // Steps of 3, rising away from the arrival corner.
      const v = idiv(inoise(a, b, 15, salt ^ 0x42) * 3, 2) + isum(54 - a, 58 - b) * 7;
      return land(1 + 3 * clamp(idiv(v - 540, 250), 0, 3));
    }
    case 'dunes': {
      const R = 43 - wob(18, 4, 0x51);
      if (X * X * 9 + Z * Z * 13 > 4 * R * R * 9) return sea;
      const o = dist2(a, b, oasis.a, oasis.b);
      const r = 5 + wob(5, 2, 0x52);
      if (o <= r * r) return { s: LAKE, h: 0, depth: o <= 9 ? 2 : 1 };
      const p = a + idiv(b, 2) + wob(22, 16, 0x53);
      const ridge = RIDGE[((p % RIDGE.length) + RIDGE.length) % RIDGE.length]!;
      const calm = o < 12 * 12 ? idiv(Math.max(0, o - 81), 20) : 9;
      return land(Math.min(ridge, calm, 1 + wob(26, 5, 0x54)));
    }
  }
}
const isum = (a: number, b: number): number => clamp(a, -20, 40) + clamp(b, -20, 40);

/** The landmark's blocks relative to its middle column (dy 0 = the first cell over the ground). */
function landmarkOf(kind: WorldKind, salt: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: (x: number, y: number, z: number) => number): void => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push([x, y, z, k(x, y, z)]);
  };
  const rough = (x: number, y: number, z: number): number => (ihash(x * 31 + y, z, salt ^ 0x61) % 5 === 0 ? R2_COBBLE : R_STONE);
  switch (kind) {
    case 'island': // a sea arch
      box(-4, -3, 0, 5, 0, 1, rough);
      box(2, 4, 0, 5, 0, 1, rough);
      box(-2, -2, 5, 5, 0, 1, rough);
      box(1, 1, 4, 5, 0, 1, rough);
      box(-4, 4, 6, 6, 0, 1, rough);
      box(-3, 3, 7, 7, 0, 1, () => R2_MOSS);
      break;
    case 'valley': // the leaning stone
      for (let y = 0; y <= 8; y++) box(-1 + idiv(y, 3), y < 7 ? 1 + idiv(y, 3) : 2, y, y, -1, y < 5 ? 1 : 0, (x, yy, z) => (yy === 8 ? R2_MOSS : rough(x, yy, z)));
      break;
    case 'marsh': // the old tree
      box(0, 1, 0, 6, 0, 1, () => R4_LOG);
      for (const [x, z] of [[-1, 0], [2, 1], [0, 2], [1, -1]] as const) box(x, x, 0, (x + z) & 1, z, z, () => R4_LOG);
      for (let y = 5; y <= 8; y++)
        for (let z = -4; z <= 5; z++)
          for (let x = -4; x <= 5; x++) {
            const d = (2 * x - 1) * (2 * x - 1) + (2 * z - 1) * (2 * z - 1);
            const r = y === 5 ? 0 : y === 6 ? 9 : y === 7 ? 7 : 4;
            const trunk = y <= 6 && x >= 0 && x <= 1 && z >= 0 && z <= 1;
            // The rim hangs down here and there.
            const hangs = y === 5 && d <= 81 && d > 45 && ihash(x, z, salt ^ 0x62) % 3 === 0;
            if (!trunk && (d <= r * r || hangs)) out.push([x, y, z, R4_HEDGE]);
          }
      break;
    case 'heights': // the balancing rock
      box(-1, 1, 0, 1, -1, 1, rough);
      box(0, 1, 2, 4, 0, 1, rough);
      box(-1, 2, 5, 5, -1, 2, rough);
      box(-2, 2, 6, 7, -1, 2, rough);
      box(-1, 1, 8, 8, 0, 1, () => R2_HEATH);
      break;
    case 'dunes': {
      // Three wind-worn towers in bands of colour.
      const band = (_x: number, y: number): number => [R2_CLAY, R2_SAND, R2_BRICK, R2_SAND][y % 4]!;
      box(-1, 1, 0, 6, -1, 1, band);
      box(-1, 0, 7, 9, -1, 0, band);
      box(3, 4, 0, 5, -1, 0, band);
      box(-1, 0, 0, 3, 3, 4, band);
      break;
    }
  }
  return out;
}

function build(seed: number, attempt: number): World4 {
  const kind = worldKindOf(seed);
  const salt = (seed + Math.imul(attempt + 1, 0x9e3779b1)) | 0;
  const rng = irng(salt ^ 0x4e44);
  // Mirroring over the diagonal keeps the landmark up-screen of the arrival.
  const flip = (ihash(seed, 9, 0x4b2d) & 1) === 1;
  const spot = (a: number, b: number): { x: number; z: number } => (flip ? { x: b, z: a } : { x: a, z: b });
  const door = spot(53 + rng.int(3), 57 + rng.int(3));
  const lm = { x: door.x - 6 - rng.int(2), z: door.z - 6 - rng.int(2) };
  const lake = { a: 28 + rng.int(6), b: 60 + rng.int(5) };
  const oasis = { a: 24 + rng.int(8), b: 38 + rng.int(10) };

  // 1. LAND, WATER, HEIGHT (raw).
  const river = new Int32Array(Math.max(W, D));
  for (let b = 0; b < river.length; b++) river[b] = 66 + idiv((inoise(b, 7, 17, salt ^ 0x23) - 512) * 15, 1024);
  const surface = new Uint8Array(N);
  const h = new Int16Array(N);
  const depth = new Uint8Array(N);
  /** The height of a water surface above GY (only the mountain lake lies high). */
  const level = new Uint8Array(N);
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      if (Math.min(x, z, W - 1 - x, D - 1 - z) < GEN4_SEA) continue;
      const c = flip ? shapeOf(kind, z, x, salt, river, oasis) : shapeOf(kind, x, z, salt, river, oasis);
      const i = at(x, z);
      surface[i] = c.s;
      h[i] = c.h;
      depth[i] = c.depth;
    }
  const disc = (cx: number, cz: number, r: number, f: (i: number, d2: number) => void): void => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r + 1 && inFoot(cx + dx, cz + dz)) f(at(cx + dx, cz + dz), dx * dx + dz * dz);
  };
  const setLand = (i: number, v: number): void => {
    surface[i] = LAND;
    h[i] = v;
    depth[i] = 0;
    level[i] = 0;
  };

  // 2. ARRIVAL and LANDMARK GROUND: flat discs, open ground between them, and low ground on the camera's side of the arrival.
  const home = kind === 'heights' ? 1 : 0;
  const lmH = home + (kind === 'marsh' ? 0 : 1);
  const lane = (x: number, z: number): boolean => {
    const u = door.x - x + (door.z - z);
    return u >= -16 && u <= 20 && Math.abs(door.x - x - (door.z - z)) <= 8;
  };
  for (let i = 0; i < N; i++) {
    const [x, z] = xz(i);
    if (!lane(x, z) || surface[i] === SEA) continue;
    const u = door.x - x + (door.z - z);
    if (surface[i] === LAND) h[i] = Math.min(h[i]!, u < 0 ? home + idiv(-u, 6) : home + 1);
  }
  disc(lm.x, lm.z, 5, (i) => setLand(i, lmH));
  disc(door.x, door.z, 4, (i) => setLand(i, home));

  // 3. THE MOUNTAIN LAKE (heights): a closed bowl on a high step, its shore flat.
  const shore = new Uint8Array(N);
  if (kind === 'heights') {
    const c = spot(lake.a, lake.b);
    const S = 4 + 3 * rng.int(2);
    disc(c.x, c.z, 7, (i, d2) => {
      setLand(i, S);
      shore[i] = 1;
      if (d2 > 20 + (ihash(i, 1, salt ^ 0x44) % 7)) return;
      surface[i] = LAKE;
      depth[i] = d2 <= 6 ? 3 : 2;
      level[i] = S;
    });
  }

  // Only the land joined to the arrival stays (over fresh water too).
  const joined = bfs([at(door.x, door.z)], (j) => surface[j] !== SEA);
  for (let i = 0; i < N; i++) if (joined[i]! >= FAR) surface[i] = SEA;
  const cellsOf = (f: (s: number) => boolean): number[] => Array.from({ length: N }, (_, i) => i).filter((i) => f(surface[i]!));
  const coastDist = bfs(cellsOf((s) => s === SEA), (j) => surface[j] !== SEA);
  const waterDist = bfs(cellsOf((s) => s === LAKE || s === RIVER), (j) => surface[j] === LAND);
  // Beaches: the island's and the dunes' coast runs flat into the sea; every fresh bank starts at the water line.
  for (let i = 0; i < N; i++) {
    if (surface[i] !== LAND || shore[i]) continue;
    if (kind === 'island') h[i] = Math.min(h[i]!, Math.max(0, idiv(coastDist[i]! - 3, 2)));
    if (kind === 'dunes') h[i] = Math.min(h[i]!, Math.max(0, coastDist[i]! - 2));
    if (kind === 'valley' && waterDist[i]! <= 4) h[i] = 0;
  }

  // 4. THE FIND: far from the arrival, in a place that suits the kind.
  const blocked = new Uint8Array(N);
  disc(lm.x, lm.z, 5, (i) => {
    blocked[i] = 1;
  });
  const suits = (i: number): boolean => {
    switch (kind) {
      case 'island':
        return coastDist[i]! <= 4; // on a far beach
      case 'valley':
        return h[i]! >= 4; // up on the valley wall
      case 'marsh':
        return waterDist[i]! <= 2; // at the edge of a pool
      case 'heights':
        return h[i]! >= 7 && waterDist[i]! > 3; // on the highest step
      case 'dunes':
        return h[i]! <= 1 && waterDist[i]! > 10; // down between two ridges
    }
  };
  let fx = -1;
  let fz = -1;
  for (const strict of [true, false]) {
    let best = Number.POSITIVE_INFINITY;
    for (let z = 2; z < D - 2; z++)
      for (let x = 2; x < W - 2; x++) {
        const i = at(x, z);
        if (surface[i] !== LAND || blocked[i] || shore[i] || coastDist[i]! < 3 || waterDist[i]! < 2 || dist2(x, z, door.x, door.z) < GEN4_FIND_MIN * GEN4_FIND_MIN) continue;
        if (DIRS.some(([dx, dz]) => surface[at(x + dx, z + dz)] !== LAND) || (strict && !suits(i))) continue;
        const k = ihash(x, z, salt ^ 0x71);
        if (k < best) {
          best = k;
          fx = x;
          fz = z;
        }
      }
    if (fx >= 0) break;
  }
  const none = fx < 0;
  if (none) {
    fx = door.x;
    fz = door.z;
  }
  const fH = h[at(fx, fz)]!;
  // Its patch is flat and no trail runs over it: the walk ends at the patch's edge nearest the arrival.
  let edge: [number, number] = [fx, fz];
  if (!none) {
    disc(fx, fz, 2, (i) => setLand(i, fH));
    disc(fx, fz, 1, (i) => {
      blocked[i] = 1;
    });
    const far = (dx: number, dz: number): number => dist2(fx + 2 * dx, fz + 2 * dz, door.x, door.z);
    const [ex, ez] = [...DIRS].sort((p, r) => far(...p) - far(...r))[0]!;
    edge = [fx + 2 * ex, fz + 2 * ez];
  }

  // 5. TRAILS: from the arrival (then from any trail) to the landmark, the find and a few far corners: lowest cost, every step 1 block.
  const trail = new Uint8Array(N);
  const homeI = at(door.x, door.z);
  disc(door.x, door.z, 3, (i) => {
    trail[i] = 1;
  });
  const walkTo = (gx: number, gz: number): void => {
    const goal = at(gx, gz);
    if (trail[goal]) return;
    const cost = new Int32Array(N).fill(1 << 30);
    const prev = new Int32Array(N).fill(-1);
    const heap = new IHeap();
    for (let i = 0; i < N; i++)
      if (trail[i]) {
        cost[i] = 0;
        heap.push(0, i);
      }
    const done = new Uint8Array(N);
    while (heap.size > 0) {
      const i = heap.pop();
      if (i === goal) break;
      if (done[i]) continue;
      done[i] = 1;
      const [x, z] = xz(i);
      for (const [dx, dz] of DIRS) {
        if (!inFoot(x + dx, z + dz)) continue;
        const j = at(x + dx, z + dz);
        if (surface[j] === SEA || level[j]! > 0 || ((blocked[j] || shore[j]) && j !== goal)) continue;
        const step = Math.abs((surface[j] === LAND ? h[j]! : 0) - (surface[i] === LAND ? h[i]! : 0));
        const c = cost[i]! + 8 + (ihash(j, 3, salt ^ 0x72) & 7) + step * 14 + (surface[j] === LAND ? 0 : 50) + (coastDist[j]! <= 1 ? 30 : 0);
        if (c >= cost[j]!) continue;
        cost[j] = c;
        prev[j] = i;
        heap.push(c, j);
      }
    }
    if (prev[goal]! < 0) return;
    const line: number[] = [];
    for (let i = goal; i >= 0; i = prev[i]!) {
      line.push(i);
      if (trail[i]) break;
    }
    line.reverse();
    // Heights with steps of at most 1 that keep both ends: cut down to the slope from below, never under the slope the ends need.
    const n = line.length - 1;
    const raw = line.map((i) => (surface[i] === LAND ? h[i]! : 0));
    const t = [...raw];
    for (let k = 1; k <= n; k++) t[k] = Math.min(t[k]!, t[k - 1]! + 1);
    for (let k = n - 1; k >= 0; k--) t[k] = Math.min(t[k]!, t[k + 1]! + 1);
    line.forEach((i, k) => {
      const v = Math.max(t[k]!, raw[0]! - k, raw[n]! - (n - k));
      if (trail[i] || i === goal) {
        trail[i] = 1;
        return;
      }
      const wet = surface[i] !== LAND;
      setLand(i, v);
      trail[i] = wet ? 2 : 1;
      const [x, z] = xz(i);
      const [nx] = xz(line[Math.min(n, k + 1)]!);
      const s = nx === x ? (x + 1 < W ? i + 1 : i) : z + 1 < D ? i + W : i;
      if (surface[s] === SEA || trail[s] || blocked[s] || shore[s] || line.includes(s)) return;
      setLand(s, v);
      trail[s] = wet ? 2 : 1;
    });
  };
  /** The nearest free land column to a canonical point (null = none within 8). */
  const landNear = (a: number, b: number): number | null => {
    const p = spot(a, b);
    let best: [number, number] | null = null;
    disc(p.x, p.z, 8, (i, d2) => {
      if (surface[i] === LAND && !blocked[i] && !shore[i] && coastDist[i]! >= 2 && (!best || d2 < best[0])) best = [d2, i];
    });
    return best ? best[1] : null;
  };
  // The landmark's near edge.
  const foot = { x: lm.x + 4, z: lm.z + 4 };
  walkTo(foot.x, foot.z);
  if (!none) walkTo(...edge);
  const corners: Record<WorldKind, [number, number][]> = {
    island: [[36, 38]],
    valley: [[80, 70], [22, 24], [80, 22]],
    marsh: [[22, 30], [70, 22], [24, 70], [76, 62]],
    heights: [[30, 30], [66, 28], [lake.a + 8, lake.b], [70, 66]],
    dunes: [[oasis.a + 8, oasis.b], [74, 36], [20, 62]],
  };
  for (const [a, b] of corners[kind]) {
    const i = landNear(a, b);
    if (i !== null) walkTo(...xz(i));
  }

  // 6. BANKS: land beside water stands at its surface or higher, so every body stays put.
  for (let i = 0; i < N; i++) {
    if (surface[i] === LAND) continue;
    const [x, z] = xz(i);
    for (const [dx, dz] of DIRS) if (inFoot(x + dx, z + dz) && surface[at(x + dx, z + dz)] === LAND) h[at(x + dx, z + dz)] = Math.max(h[at(x + dx, z + dz)]!, level[i]!);
  }
  const coast = bfs(cellsOf((s) => s === SEA), (j) => surface[j] !== SEA);
  const seaDist = bfs(cellsOf((s) => s !== SEA), (j) => surface[j] === SEA);
  const fresh = bfs(cellsOf((s) => s === LAKE || s === RIVER), (j) => surface[j] === LAND);

  // 7. SURFACE.
  const top = new Int16Array(N);
  const topKind = new Uint8Array(N);
  const under = new Uint8Array(N);
  const water = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const [x, z] = xz(i);
    if (surface[i] === SEA) {
      water[i] = seaDist[i]! <= 2 ? 1 : 2;
      top[i] = GY - water[i]!;
      topKind[i] = kind === 'heights' ? R_STONE : R2_SAND;
      under[i] = topKind[i]!;
      continue;
    }
    if (surface[i] !== LAND) {
      water[i] = depth[i]!;
      top[i] = GY + level[i]! - depth[i]!;
      topKind[i] = kind === 'heights' ? R_STONE : kind === 'dunes' ? R2_SAND : R2_CLAY;
      under[i] = topKind[i]!;
      continue;
    }
    const v = h[i]!;
    top[i] = GY + v;
    const patch = inoise(x, z, 7, salt ^ 0x81);
    const speck = ihash(x, z, salt ^ 0x82) & 7;
    let k = R_GRASS;
    let u = R_DIRT;
    switch (kind) {
      case 'island':
        if (coast[i]! <= 4 && v <= 1) k = u = R2_SAND;
        else if (v >= 5) k = u = R_STONE;
        break;
      case 'valley':
        if (coast[i]! <= 1 || v >= 8 || (v >= 5 && patch < 330)) k = u = R_STONE;
        else if (fresh[i]! <= 1 && speck < 3) k = R2_SAND;
        else if (v >= 4 && patch > 480) k = R2_HEATH;
        break;
      case 'marsh':
        k = fresh[i]! <= 1 && speck < 3 ? R2_TILLED : patch > 640 ? R_GRASS : R2_MOSS;
        break;
      case 'heights':
        u = R_STONE;
        k = v <= 1 ? R_GRASS : v >= 7 || patch < 420 ? R_STONE : patch > 660 ? R2_HEATH : R_GRASS;
        if (k === R_STONE && speck === 0) k = R2_COBBLE;
        break;
      case 'dunes':
        k = fresh[i]! <= 3 || (fresh[i]! <= 5 && speck < 4) ? R_GRASS : R2_SAND;
        u = R2_SAND;
        break;
    }
    if (trail[i] === 2) k = R2_COBBLE;
    topKind[i] = k;
    under[i] = u;
  }

  // 8. STAMPS: the landmark, the find under its loose stone.
  const over = new Map<number, number>();
  const put = (x: number, y: number, z: number, k: number): void => {
    if (inFoot(x, z) && y >= 1 && y < REALM_H) over.set((y * D + z) * W + x, k);
  };
  const cells: RealmCell[] = [];
  for (const [dx, dy, dz, k] of landmarkOf(kind, salt)) {
    const c = { x: lm.x + dx, y: GY + lmH + 1 + dy, z: lm.z + dz };
    put(c.x, c.y, c.z, k);
    cells.push(c);
  }
  const F = GEN4_FIND[kind];
  const idx = (k: string): number => REALM_BASE_PALETTE_4.indexOf(k);
  if (!none) {
    for (const [dx, dz] of DIRS) topKind[at(fx + dx, fz + dz)] = idx(F.ring);
    topKind[at(fx, fz)] = idx(F.kind);
    put(fx, GY + h[at(fx, fz)]! + 1, fz, idx(F.cap));
  }

  // 9. TREES, loose rocks and small plants, never on a trail, in the view lane or by the landmark and the find.
  const busy = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const [x, z] = xz(i);
    if (surface[i] !== LAND || trail[i] || blocked[i] || coast[i]! < 3 || dist2(x, z, door.x, door.z) < GEN4_ARRIVAL_CLEAR * GEN4_ARRIVAL_CLEAR || lane(x, z)) busy[i] = 1;
  }
  disc(fx, fz, 3, (i) => {
    busy[i] = 1;
  });
  const trees: TreeSpot[] = [];
  const grows = (i: number, x: number, z: number): TreeKind | null => {
    const grove = inoise(x, z, 11, salt ^ 0x91);
    switch (kind) {
      case 'island':
        return topKind[i] === R_GRASS && grove > 420 ? (grove > 640 ? 'birch' : 'oak') : null;
      case 'valley':
        return grove < 480 || topKind[i] === R_STONE ? null : h[i]! >= 4 ? 'pine' : fresh[i]! <= 3 ? 'willow' : 'oak';
      case 'marsh':
        return fresh[i]! <= 3 && grove > 380 ? 'willow' : null;
      case 'heights':
        return topKind[i] === R_STONE || topKind[i] === R2_COBBLE || grove < 380 ? null : h[i]! >= 4 ? 'pine' : 'rowan';
      case 'dunes':
        return fresh[i]! >= 2 && fresh[i]! <= 5 && topKind[i] === R_GRASS ? 'rowan' : null;
    }
  };
  const want = { island: 16, valley: 34, marsh: 24, heights: 18, dunes: 7 }[kind];
  for (let tries = 0; tries < 4000 && trees.length < want; tries++) {
    const x = 2 + rng.int(W - 4);
    const z = 2 + rng.int(D - 4);
    const i = at(x, z);
    const tk = busy[i] ? null : grows(i, x, z);
    if (!tk) continue;
    trees.push({ x, z, y: top[i]!, kind: tk, grove: 0, giant: false });
    disc(x, z, 1, (j) => {
      busy[j] = 1;
    });
  }
  const rocks = { island: 5, valley: 7, marsh: 0, heights: 14, dunes: 4 }[kind];
  for (let tries = 0, got = 0; tries < 800 && got < rocks; tries++) {
    const i = at(2 + rng.int(W - 4), 2 + rng.int(D - 4));
    if (busy[i]) continue;
    const [x, z] = xz(i);
    put(x, top[i]! + 1, z, R_STONE);
    busy[i] = 1;
    got++;
  }
  const small = { island: ['tuft', 'pebbles', 'flowers_white'], valley: ['flowers_yellow', 'flowers_violet', 'flowers_red', 'tuft'], marsh: ['tuft', 'tuft', 'flowers_white'], heights: ['pebbles', 'tuft', 'flowers_violet'], dunes: ['pebbles'] }[kind];
  const pieces: Piece[] = [];
  for (let i = 0; i < N; i++) {
    const [x, z] = xz(i);
    const r = ihash(x, z, salt ^ 0xa1);
    if (kind === 'marsh' && surface[i] === LAKE && DIRS.some(([dx, dz]) => surface[at(x + dx, z + dz)] === LAND) && r % 5 === 0) pieces.push({ kind: 'reeds', x, z, y: GY });
    if (busy[i] || inoise(x, z, 6, salt ^ 0xa2) < 600 || r % 5 !== 0) continue;
    pieces.push({ kind: small[(r >>> 8) % small.length]!, x, z, y: top[i]! + 1 });
  }

  // 10. CHECK: on foot from the arrival with 1-block steps, trees and rocks in the way; the water's banks closed.
  const treeAt = new Set(trees.map((t) => at(t.x, t.z)));
  const free = (i: number): boolean => {
    const y = top[i]! + 1;
    return surface[i] === LAND && !treeAt.has(i) && !over.has(y * N + i) && !over.has((y + 1) * N + i);
  };
  const reach = new Uint8Array(N);
  const q = [homeI];
  reach[homeI] = 1;
  for (let k = 0; k < q.length; k++) {
    const [x, z] = xz(q[k]!);
    for (const [dx, dz] of DIRS) {
      if (!inFoot(x + dx, z + dz)) continue;
      const j = at(x + dx, z + dz);
      if (reach[j] || !free(j) || Math.abs(top[j]! - top[q[k]!]!) > 1) continue;
      reach[j] = 1;
      q.push(j);
    }
  }
  const unreachable: string[] = [];
  if (!reach[at(foot.x, foot.z)]) unreachable.push('landmark');
  if (none || !DIRS.some(([dx, dz]) => reach[at(fx + dx, fz + dz)])) unreachable.push('find');
  if (q.length < 700) unreachable.push('land');
  for (let i = 0; i < N; i++) {
    if (surface[i] === LAND) continue;
    const [x, z] = xz(i);
    const y = top[i]! + water[i]!;
    if (DIRS.some(([dx, dz]) => inFoot(x + dx, z + dz) && top[at(x + dx, z + dz)]! + water[at(x + dx, z + dz)]! < y)) unreachable.push('bank');
  }
  const empty = { x0: door.x, z0: door.z, w: 0, d: 0 };
  return {
    seed,
    attempt,
    kind,
    template: kind,
    mirror: flip ? -1 : 1,
    w: W,
    d: D,
    top,
    topKind,
    under,
    water,
    over,
    surface,
    region: new Uint8Array(N),
    regions: [{ theme: THEME[kind], x: door.x, z: door.z }],
    path: new Uint8Array(N),
    door,
    tavern: { ...empty },
    pond: { ...empty },
    shaft: { ...empty },
    field: { ...empty },
    claim: { x0: 0, z0: 0, w: W, d: D },
    sites: [],
    trees,
    pieces,
    check: { unreachable, lavaNearHome: false },
    landmark: { x: lm.x, z: lm.z, cells },
    find: { x: fx, y: GY + h[at(fx, fz)]!, z: fz, seed: F.seed, kind: F.kind },
  };
}

const cache = new Map<number, World4>();

/** The gen 4 world of a seed (pure; retried with the next detail while the check pass fails, at most GEN4_TRIES). */
export function world4(seed: number): World4 {
  const s = seed >>> 0;
  const hit = cache.get(s);
  if (hit) return hit;
  let w = build(s, 0);
  for (let k = 1; k < GEN4_TRIES && w.check.unreachable.length > 0; k++) w = build(s, k);
  if (cache.size > 8) cache.clear();
  cache.set(s, w);
  return w;
}

/** The island-shaped world of a generator that has one (gen 2 the home island, gen 4 a wild world). Guard with grid.ts islandGen. */
export const worldOf = (gen: number, seed: number): World2 => (gen === 4 ? world4(seed) : world2(seed));

/** The hidden find of a land (null on any generator without one). */
export const worldFindOf = (land: { gen: number; seed: number }): WorldFind | null => (land.gen === 4 ? world4(land.seed).find : null);
