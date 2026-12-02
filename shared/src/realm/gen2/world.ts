// GEN 2 WORLD BUILDER (docs/PLAN-WORLD-GAMEPLAY.md 1.2, RESEARCH-ONE-WORLD-DESIGN R1-R9): one pure, integer-only build per seed of a
// designed 96 x 96 island. Build order: template + mirror -> island mask (squircle falloff, a sea ring, a noisy coast, optional cove)
// -> the flat HOMESTEAD pad -> water (a lake of circles, a river from the spring on the highest hill to the sea or the lake) -> terraced
// hills (template blobs + noise wavelengths 40 and 16; at most +2 within 16 of the door; the pad blends over 5 columns; banks step up
// from the water; every land step is 1 block) -> sites (shaft house, the GATE at the road's end, one landmark per region, the far lava
// vent) -> paths 2 wide from the porch to every site (lowest cost, 1-block steps, a plank bridge where one crosses the river) ->
// regions (meadow + 3 of 5 themes) -> tree SPOTS in groves (entities: shared/src/realm/trees.ts places them), boulders, flowers -> a
// CHECK pass (every place reachable on foot with 1-block steps, no lava within 16 of the door; else the next detail seed, at most
// REALM_GEN2_TRIES). Cached per seed: the cache only saves work.
import {
  REALM_GEN2_HILL_MAX,
  REALM_GEN2_TRIES,
  REALM_GROUND_Y as GY,
  REALM_H,
  REALM_HOME_HILL_MAX,
  REALM_HOME_HILL_R,
  REALM_ISLAND_CLAIM,
  REALM_ISLAND_H,
  REALM_ISLAND_SEA,
  REALM_ISLAND_W,
  REALM_ISLAND_WOBBLE,
  REALM_PAD_BLEND,
  REALM_SHAFT_PLOT,
  REALM_TREE_DOOR_GAP,
} from '../../config/realm.ts';
import { R2_BRICK, R2_CLAY, R2_COBBLE, R2_FENCE, R2_HEATH, R2_MOSS, R2_PATH, R2_PLANKS, R2_SAND, R2_THATCH, R2_TILLED, R_AIR, R_BEDROCK, R_DIRT, R_GRASS, R_LAVA, R_STONE, R_WATER } from '../grid.ts';
import type { RealmPlot } from '../plots.ts';
import { dist2, idiv, IHeap, ihash, inoise, irng, isqrt } from './imath.ts';
import { absRect, absX, absZ, DOOR, HOMESTEAD, pickLayout } from './layout.ts';

export type RegionTheme = 'meadow' | 'birchwood' | 'pine' | 'marsh' | 'heath' | 'orchard';
export const REGION_THEMES: readonly RegionTheme[] = ['birchwood', 'pine', 'marsh', 'heath', 'orchard'];
/** Tree kinds = shared/data/trees.json ids (the orchard grows oaks until WG11 brings fruit trees). */
export type TreeKind = 'oak' | 'birch' | 'pine' | 'willow' | 'rowan';
export type SiteKind = 'shaft' | 'gate' | 'standing_stones' | 'ruined_mill' | 'watch_ruin' | 'cairn' | 'lava_vent' | 'well' | 'dock' | 'signpost';
export const LANDMARK_OF: Readonly<Record<Exclude<RegionTheme, 'meadow'>, SiteKind>> = {
  birchwood: 'standing_stones',
  pine: 'watch_ruin',
  marsh: 'cairn',
  heath: 'standing_stones',
  orchard: 'ruined_mill',
};
const SITE_SIZE: Partial<Record<SiteKind, [number, number]>> = {
  shaft: [REALM_SHAFT_PLOT, REALM_SHAFT_PLOT],
  gate: [5, 3],
  standing_stones: [5, 5],
  ruined_mill: [5, 5],
  watch_ruin: [3, 3],
  cairn: [3, 3],
  lava_vent: [3, 3],
};

/** A tree spot: an entity position (trees.ts keys it by its HOST block x,y,z: y = the ground block), grove -1 = a lone tree, -2 = a homestead framing tree. */
export interface TreeSpot {
  x: number;
  z: number;
  y: number;
  kind: TreeKind;
  grove: number;
  giant: boolean;
}
export interface Site {
  kind: SiteKind;
  plot: RealmPlot;
  /** Where its path ends (outside the plot). */
  door: { x: number; z: number };
  /** Its ground height above REALM_GROUND_Y. */
  level: number;
  theme?: RegionTheme;
}
export interface Piece {
  kind: string;
  x: number;
  z: number;
  y: number;
}
export interface World2 {
  seed: number;
  /** The detail try the check pass accepted (0 = the first). */
  attempt: number;
  template: string;
  mirror: 1 | -1;
  w: number;
  d: number;
  /** Per column (z * w + x): the top solid block's y, its kind, the kind of the two layers under it, the water cells above it. */
  top: Int16Array;
  topKind: Uint8Array;
  under: Uint8Array;
  water: Uint8Array;
  /** Cells set by stamps (key (y * d + z) * w + x): blocks above the ground, bridge decks, the well's water, the vent's lava. */
  over: Map<number, number>;
  /** Per column: 0 sea, 1 land, 2 lake, 3 river. */
  surface: Uint8Array;
  /** Per column: the region index into `regions` (0 = the home meadow). */
  region: Uint8Array;
  regions: { theme: RegionTheme; x: number; z: number }[];
  /** Per column: 1 path, 2 cobble (porch). */
  path: Uint8Array;
  door: { x: number; z: number };
  tavern: RealmPlot;
  pond: RealmPlot;
  shaft: RealmPlot;
  field: RealmPlot;
  claim: RealmPlot;
  sites: Site[];
  trees: TreeSpot[];
  pieces: Piece[];
  /** The check pass: names of places it could not reach, and lava near home. */
  check: { unreachable: string[]; lavaNearHome: boolean };
}

const W = REALM_ISLAND_W;
const D = REALM_ISLAND_H;
const N = W * D;
const SEA = 0;
const LAND = 1;
const LAKE = 2;
const RIVER = 3;
const DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const at = (x: number, z: number): number => z * W + x;
const inFoot = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < W && z < D;
const inRect = (r: RealmPlot, x: number, z: number): boolean => x >= r.x0 && x < r.x0 + r.w && z >= r.z0 && z < r.z0 + r.d;
const grow = (r: RealmPlot, m: number): RealmPlot => ({ x0: r.x0 - m, z0: r.z0 - m, w: r.w + 2 * m, d: r.d + 2 * m });
const rectsMeet = (a: RealmPlot, b: RealmPlot): boolean => a.x0 < b.x0 + b.w && b.x0 < a.x0 + a.w && a.z0 < b.z0 + b.d && b.z0 < a.z0 + a.d;
const cheb = (r: RealmPlot, x: number, z: number): number => Math.max(r.x0 - x, x - (r.x0 + r.w - 1), r.z0 - z, z - (r.z0 + r.d - 1), 0);

/** Multi-source 4-neighbour BFS distance over cells where `walk` holds (sources get 0). */
function bfs(sources: number[], walk: (i: number) => boolean): Int32Array {
  const dist = new Int32Array(N).fill(1 << 20);
  const q: number[] = [];
  for (const s of sources) {
    dist[s] = 0;
    q.push(s);
  }
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!;
    const x = i % W;
    const z = (i - x) / W;
    for (const [dx, dz] of DIRS) {
      const nx = x + dx;
      const nz = z + dz;
      if (!inFoot(nx, nz)) continue;
      const j = at(nx, nz);
      if (dist[j]! <= dist[i]! + 1 || !walk(j)) continue;
      dist[j] = dist[i]! + 1;
      q.push(j);
    }
  }
  return dist;
}

/** Integer line cells from a to b (Bresenham). */
function line(ax: number, az: number, bx: number, bz: number): [number, number][] {
  const out: [number, number][] = [];
  const dx = Math.abs(bx - ax);
  const dz = -Math.abs(bz - az);
  const sx = ax < bx ? 1 : -1;
  const sz = az < bz ? 1 : -1;
  let err = dx + dz;
  let x = ax;
  let z = az;
  for (;;) {
    out.push([x, z]);
    if (x === bx && z === bz) break;
    const e2 = 2 * err;
    if (e2 >= dz) {
      err += dz;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      z += sz;
    }
  }
  return out;
}

function build(seed: number, attempt: number): World2 {
  const salt = (seed + Math.imul(attempt, 0x9e3779b1)) | 0;
  const { template: T, mirror: m } = pickLayout(seed);
  const rng = irng(salt ^ 0x5a17);
  const door = { x: DOOR.x, z: DOOR.z };
  const pad = absRect(m, HOMESTEAD.pad);
  const tavern = absRect(m, HOMESTEAD.tavern);
  const pond = absRect(m, HOMESTEAD.pond);
  const field = absRect(m, HOMESTEAD.field);
  const well = absRect(m, HOMESTEAD.well);
  const bed = absRect(m, HOMESTEAD.bed);
  const porch = absRect(m, HOMESTEAD.porch);
  const P = (c: readonly [number, number]): { x: number; z: number } => ({ x: absX(m, c[0]), z: absZ(c[1]) });

  // 1. THE ISLAND: a squircle inside the sea ring, its coast pulled in by integer noise, a cove cut when the template has one.
  const surface = new Uint8Array(N);
  const half = Math.floor(Math.min(W, D) / 2) - REALM_ISLAND_SEA;
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const X = 2 * x + 1 - W;
      const Z = 2 * z + 1 - D;
      const wob = idiv(inoise(x, z, 14, salt ^ 0x11) * (REALM_ISLAND_WOBBLE + 1), 1024);
      const R = 2 * (half - wob);
      let land = X * X * X * X + Z * Z * Z * Z <= R * R * R * R;
      if (T.cove && dist2(x, z, absX(m, T.cove.x), absZ(T.cove.z)) <= T.cove.r * T.cove.r) land = false;
      if (cheb(pad, x, z) <= REALM_PAD_BLEND) land = true;
      surface[at(x, z)] = land ? LAND : SEA;
    }
  // Only the land joined to the door stays (no stray islets).
  const joined = bfs([at(door.x, door.z)], (j) => surface[j] !== SEA);
  for (let i = 0; i < N; i++) if (surface[i] === LAND && joined[i]! >= 1 << 20) surface[i] = SEA;
  const seaCells: number[] = [];
  const landCells: number[] = [];
  for (let i = 0; i < N; i++) (surface[i] === SEA ? seaCells : landCells).push(i);
  const coastDist = bfs(seaCells, (j) => surface[j] !== SEA);
  const seaDist = bfs(landCells, (j) => surface[j] === SEA);

  // 2-3. WATER: the lake (circles, depth up to 3) and the river (a plus-shaped brush along the template line), never in the pad.
  const depth = new Uint8Array(N);
  const padKeep = (x: number, z: number): boolean => cheb(pad, x, z) <= 1;
  for (const c of T.lake) {
    const cx = absX(m, c.x);
    const cz = absZ(c.z);
    for (let z = cz - c.r - 1; z <= cz + c.r + 1; z++)
      for (let x = cx - c.r - 1; x <= cx + c.r + 1; x++) {
        if (!inFoot(x, z) || surface[at(x, z)] === SEA || padKeep(x, z)) continue;
        const d2 = dist2(x, z, cx, cz);
        const edge = c.r * c.r + idiv((inoise(x, z, 5, salt ^ 0x22) - 384) * c.r, 1024);
        if (d2 > edge) continue;
        const dep = 1 + (d2 <= (c.r - 2) * (c.r - 2) ? 1 : 0) + (c.r >= 4 && d2 <= (c.r - 3) * (c.r - 3) ? 1 : 0);
        const i = at(x, z);
        surface[i] = LAKE;
        depth[i] = Math.max(depth[i]!, dep);
      }
  }
  const pts = T.river.map(([rx, rz], k) => {
    const inner = k > 0 && k < T.river.length - 1;
    return [absX(m, rx) + (inner ? (ihash(k, 1, salt ^ 0x33) % 3) - 1 : 0), absZ(rz) + (inner ? (ihash(k, 2, salt ^ 0x33) % 3) - 1 : 0)] as [number, number];
  });
  for (let k = 0; k + 1 < pts.length; k++)
    for (const [lx, lz] of line(pts[k]![0], pts[k]![1], pts[k + 1]![0], pts[k + 1]![1]))
      for (const [bx, bz] of [[0, 0], ...DIRS] as [number, number][]) {
        const x = lx + bx;
        const z = lz + bz;
        if (!inFoot(x, z) || padKeep(x, z) || inRect(grow(tavern, 2), x, z)) continue;
        const i = at(x, z);
        if (surface[i] !== LAND) continue;
        surface[i] = RIVER;
        depth[i] = 1;
      }
  const fresh: number[] = [];
  for (let i = 0; i < N; i++) if (surface[i] === LAKE || surface[i] === RIVER) fresh.push(i);
  const waterDist = bfs(fresh, (j) => surface[j] === LAND);
  const dry = (i: number): boolean => surface[i] === LAND;

  // 4. HEIGHT: terraced hills, capped near home, the pad flat, banks stepping up from the water, beaches flat; then 1-block steps.
  const h = new Int8Array(N);
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const i = at(x, z);
      if (!dry(i)) continue;
      const n = inoise(x, z, 40, salt ^ 0x41) * 100 + inoise(x, z, 16, salt ^ 0x42) * 35;
      let v = Math.max(0, idiv((n - 75000) * 3, 63000));
      for (const b of T.hills) {
        const d2 = dist2(x, z, absX(m, b.x), absZ(b.z));
        if (d2 > (b.r + 3) * (b.r + 3)) continue;
        const dist = isqrt(d2) + idiv((inoise(x, z, 16, salt ^ 0x43) - 512) * 2, 512);
        v = Math.max(v, b.h - idiv(Math.max(0, dist), b.step));
      }
      v = Math.min(v, REALM_GEN2_HILL_MAX);
      if (dist2(x, z, door.x, door.z) <= REALM_HOME_HILL_R * REALM_HOME_HILL_R) v = Math.min(v, REALM_HOME_HILL_MAX);
      v = Math.min(v, idiv(cheb(pad, x, z) * REALM_HOME_HILL_MAX, REALM_PAD_BLEND));
      if (waterDist[i]! <= 4) v = Math.min(v, Math.max(0, waterDist[i]! - 1));
      if (coastDist[i]! <= 2 && v < 2) v = 0;
      h[i] = v;
    }
  const slopeLimit = (): void => {
    for (let changed = true; changed; ) {
      changed = false;
      for (let i = 0; i < N; i++) {
        if (!dry(i)) continue;
        const x = i % W;
        const z = (i - x) / W;
        for (const [dx, dz] of DIRS) {
          if (!inFoot(x + dx, z + dz)) continue;
          const j = at(x + dx, z + dz);
          if (dry(j) && h[i]! > h[j]! + 1) {
            h[i] = h[j]! + 1;
            changed = true;
          }
        }
      }
    }
  };
  slopeLimit();

  // 5. SITES: the shaft house, the gate, one landmark per region, the lava vent. Each is flattened to its lowest column.
  const sites: Site[] = [];
  const themes = [...REGION_THEMES];
  const trng = irng(seed ^ 0x7e3e);
  for (let k = themes.length - 1; k > 0; k--) {
    const j = trng.int(k + 1);
    [themes[k], themes[j]] = [themes[j]!, themes[k]!];
  }
  const regions: World2['regions'] = [{ theme: 'meadow', x: door.x, z: door.z }, ...T.regions.map(([rx, rz], k) => ({ theme: themes[k]!, x: absX(m, rx), z: absZ(rz) }))];
  const homeBlock = [tavern, pond, field, well];
  const siteOk = (r: RealmPlot, kind: SiteKind, minDoor2: number): boolean => {
    const cx = r.x0 + (r.w >> 1);
    const cz = r.z0 + (r.d >> 1);
    if (dist2(cx, cz, door.x, door.z) < minDoor2) return false;
    if (rectsMeet(grow(r, 2), pad)) return false;
    for (const s of sites) {
      if (rectsMeet(grow(r, 3), s.plot)) return false;
      if (kind !== 'shaft' && kind !== 'gate' && s.kind !== 'shaft' && s.kind !== 'gate' && dist2(cx, cz, s.plot.x0 + (s.plot.w >> 1), s.plot.z0 + (s.plot.d >> 1)) < 100) return false;
    }
    let lo = 99;
    let hi = -99;
    for (let z = r.z0 - 1; z < r.z0 + r.d + 1; z++)
      for (let x = r.x0 - 1; x < r.x0 + r.w + 1; x++) {
        if (!inFoot(x, z)) return false;
        const i = at(x, z);
        if (!dry(i) || coastDist[i]! < 3 || waterDist[i]! < 2) return false;
        if (inRect(r, x, z)) {
          lo = Math.min(lo, h[i]!);
          hi = Math.max(hi, h[i]!);
        }
      }
    return hi - lo <= 1;
  };
  const place = (kind: SiteKind, ax: number, az: number, radius: number, minDoor2: number, theme?: RegionTheme): Site | null => {
    const [w, d] = SITE_SIZE[kind]!;
    for (const rad of [radius, radius * 2]) {
      const cands: [number, number, number][] = [];
      for (let dz = -rad; dz <= rad; dz++)
        for (let dx = -rad; dx <= rad; dx++) cands.push([(dx * dx + dz * dz) * 1024 + (ihash(ax + dx, az + dz, salt ^ 0x51) & 1023), ax + dx - (w >> 1), az + dz - (d >> 1)]);
      cands.sort((a, b) => a[0] - b[0]);
      for (const [, x0, z0] of cands) {
        const r = { x0, z0, w, d };
        if (!siteOk(r, kind, minDoor2)) continue;
        let lo = 99;
        for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) lo = Math.min(lo, h[at(x, z)]!);
        for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) h[at(x, z)] = lo;
        const s: Site = { kind, plot: r, door: { x: 0, z: 0 }, level: lo, ...(theme ? { theme } : {}) };
        sites.push(s);
        return s;
      }
    }
    return null;
  };
  place('shaft', absX(m, T.shaft.x), absZ(T.shaft.z), 6, 12 * 12);
  // The gate: from its anchor toward the door, the first column well inland.
  {
    const ga = line(absX(m, T.gate.x), absZ(T.gate.z), door.x, door.z).find(([x, z]) => inFoot(x, z) && dry(at(x, z)) && coastDist[at(x, z)]! >= 4) ?? [door.x, door.z + 20];
    place('gate', ga[0], ga[1], 5, 20 * 20);
  }
  for (const rg of regions.slice(1)) place(LANDMARK_OF[rg.theme as Exclude<RegionTheme, 'meadow'>], rg.x, rg.z, 8, 20 * 20, rg.theme);
  {
    // The vent: the far land column (>= 30 from the door) with the best hash that fits.
    let best: [number, number, number] | null = null;
    for (const i of landCells) {
      const x = i % W;
      const z = (i - x) / W;
      if (dist2(x, z, door.x, door.z) < 30 * 30 || !dry(i)) continue;
      const k = ihash(x, z, salt ^ 0x77);
      if (!best || k < best[0]) {
        const r = { x0: x - 1, z0: z - 1, w: 3, d: 3 };
        if (siteOk(r, 'lava_vent', 30 * 30)) best = [k, x, z];
      }
    }
    if (best) place('lava_vent', best[1], best[2], 0, 30 * 30);
  }
  slopeLimit();
  const shaftSite = sites.find((s) => s.kind === 'shaft');
  const shaft = shaftSite ? shaftSite.plot : { x0: door.x + 12, z0: door.z - 2, w: REALM_SHAFT_PLOT, d: REALM_SHAFT_PLOT };

  // Blocked for paths: the homestead pieces and the sites (the gate only at its posts).
  const blocked = new Uint8Array(N);
  const block = (r: RealmPlot): void => {
    for (let z = r.z0; z < r.z0 + r.d; z++) for (let x = r.x0; x < r.x0 + r.w; x++) if (inFoot(x, z)) blocked[at(x, z)] = 1;
  };
  for (const r of homeBlock) block(r);
  const sign = P(HOMESTEAD.signpost);
  blocked[at(sign.x, sign.z)] = 1;
  for (const s of sites)
    if (s.kind === 'gate') {
      blocked[at(s.plot.x0, s.plot.z0 + 1)] = 1;
      blocked[at(s.plot.x0 + s.plot.w - 1, s.plot.z0 + 1)] = 1;
    } else block(s.plot);

  // Site doors: the column outside the plot on the side facing the home door (another side when that one is not open).
  const open = (x: number, z: number): boolean => inFoot(x, z) && dry(at(x, z)) && !blocked[at(x, z)];
  for (const s of sites) {
    const r = s.plot;
    const cx = r.x0 + (r.w >> 1);
    const cz = r.z0 + (r.d >> 1);
    if (s.kind === 'gate') {
      s.door = { x: cx, z: cz };
      continue;
    }
    const faces: [number, number][] = [
      [cx, r.z0 - 1],
      [cx, r.z0 + r.d],
      [r.x0 - 1, cz],
      [r.x0 + r.w, cz],
    ];
    faces.sort((a, b) => dist2(a[0], a[1], door.x, door.z) - dist2(b[0], b[1], door.x, door.z));
    const f = faces.find(([x, z]) => open(x, z)) ?? faces[0]!;
    s.door = { x: f[0], z: f[1] };
  }

  // The dock: the lake's shore column nearest the door, a 3-cell plank pier out over the water.
  const over = new Map<number, number>();
  const put = (x: number, y: number, z: number, k: number): void => {
    if (inFoot(x, z) && y >= 1 && y < REALM_H) over.set((y * D + z) * W + x, k);
  };
  {
    let best: [number, number, number, number, number] | null = null;
    for (const i of fresh) {
      if (surface[i] !== LAKE) continue;
      const x = i % W;
      const z = (i - x) / W;
      for (const [dx, dz] of DIRS) {
        const sx = x - dx;
        const sz = z - dz;
        if (!open(sx, sz) || h[at(sx, sz)] !== 0 || cheb(pad, sx, sz) <= 1) continue;
        const k = dist2(sx, sz, door.x, door.z) * 1024 + (ihash(sx, sz, salt ^ 0x61) & 1023);
        if (!best || k < best[0]) best = [k, sx, sz, dx, dz];
      }
    }
    if (best) {
      const [, sx, sz, dx, dz] = best;
      for (let k = 1; k <= 3; k++) {
        const x = sx + dx * k;
        const z = sz + dz * k;
        if (!inFoot(x, z) || surface[at(x, z)] !== LAKE) break;
        put(x, GY, z, R2_PLANKS);
      }
      sites.push({ kind: 'dock', plot: { x0: sx, z0: sz, w: 1, d: 1 }, door: { x: sx, z: sz }, level: 0 });
    }
  }
  sites.push({ kind: 'well', plot: well, door: P(HOMESTEAD.wellDoor), level: 0 });
  sites.push({ kind: 'signpost', plot: { x0: sign.x, z0: sign.z, w: 1, d: 1 }, door: { x: sign.x, z: sign.z }, level: 0 });

  // 6. PATHS: from the porch network to each place (nearest first), lowest cost with 1-block steps, 2 wide, a bridge over the river.
  const path = new Uint8Array(N);
  for (let z = porch.z0; z < porch.z0 + porch.d; z++) for (let x = porch.x0; x < porch.x0 + porch.w; x++) path[at(x, z)] = 2;
  const stand = (i: number): number => (surface[i] === RIVER ? 0 : h[i]!);
  const passable = (i: number): boolean => (surface[i] === LAND || surface[i] === RIVER) && !blocked[i];
  const ends: { name: string; x: number; z: number }[] = [
    ...sites.filter((s) => s.kind !== 'signpost' && s.kind !== 'lava_vent').map((s) => ({ name: s.kind === 'gate' || s.kind === 'shaft' || s.kind === 'dock' || s.kind === 'well' ? s.kind : `${s.kind}:${s.theme ?? ''}`, x: s.door.x, z: s.door.z })),
    { name: 'field', ...P(HOMESTEAD.fieldDoor) },
    { name: 'pond', ...P(HOMESTEAD.pondDoor) },
  ];
  ends.sort((a, b) => dist2(a.x, a.z, door.x, door.z) - dist2(b.x, b.z, door.x, door.z));
  const cost = new Int32Array(N);
  const prev = new Int32Array(N);
  for (const e of ends) {
    const goal = at(e.x, e.z);
    if (path[goal]) continue;
    cost.fill(1 << 30);
    prev.fill(-1);
    const heap = new IHeap();
    for (let i = 0; i < N; i++)
      if (path[i]) {
        cost[i] = 0;
        heap.push(0, i);
      }
    let found = false;
    while (heap.size > 0) {
      const i = heap.pop();
      if (i === goal) {
        found = true;
        break;
      }
      const x = i % W;
      const z = (i - x) / W;
      for (const [dx, dz] of DIRS) {
        if (!inFoot(x + dx, z + dz)) continue;
        const j = at(x + dx, z + dz);
        if (j !== goal && !passable(j)) continue;
        if (j === goal && !dry(j)) continue;
        const dh = Math.abs(stand(j) - stand(i));
        if (dh > 1) continue;
        const c = cost[i]! + (path[j] ? 3 : 10) + dh * 12 + (coastDist[j]! <= 2 ? 8 : 0) + (surface[j] === RIVER ? 40 : 0);
        if (c >= cost[j]!) continue;
        cost[j] = c;
        prev[j] = i;
        heap.push(c, j);
      }
    }
    if (!found) continue;
    const line2: number[] = [];
    for (let i = goal; i >= 0 && !path[i]; i = prev[i]!) line2.push(i);
    for (let k = 0; k < line2.length; k++) {
      const i = line2[k]!;
      path[i] = 1;
      const nxt = k + 1 < line2.length ? line2[k + 1]! : prev[i]!;
      if (nxt < 0) continue;
      const alongZ = Math.abs(nxt - i) === W;
      const x = i % W;
      const z = (i - x) / W;
      const sx = alongZ ? x + 1 : x;
      const sz = alongZ ? z : z + 1;
      if (!inFoot(sx, sz)) continue;
      const s = at(sx, sz);
      if (passable(s) && stand(s) === stand(i) && !path[s]) path[s] = 1;
    }
  }
  for (let i = 0; i < N; i++)
    if (path[i] && surface[i] === RIVER) {
      const x = i % W;
      put(x, GY, (i - x) / W, R2_PLANKS);
    }

  // 7. REGIONS: the meadow round home, else the nearest region centre (dithered borders).
  const region = new Uint8Array(N);
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      if (dist2(x, z, door.x, door.z) < 18 * 18) continue;
      let best = 0;
      let bestD = 1 << 30;
      for (let k = 1; k < regions.length; k++) {
        const dd = dist2(x, z, regions[k]!.x, regions[k]!.z) + (ihash(x, z, salt ^ 0x79 ^ k) & 63);
        if (dd < bestD) {
          bestD = dd;
          best = k;
        }
      }
      region[at(x, z)] = best;
    }

  // Columns: top, kinds, water.
  const top = new Int16Array(N);
  const topKind = new Uint8Array(N);
  const under = new Uint8Array(N);
  const water = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const s = surface[i]!;
    if (s === SEA) {
      const dep = seaDist[i]! <= 2 ? 1 : 2;
      top[i] = GY - dep;
      water[i] = dep;
      topKind[i] = R2_SAND;
      under[i] = R2_SAND;
      continue;
    }
    if (s === LAKE || s === RIVER) {
      top[i] = GY - depth[i]!;
      water[i] = depth[i]!;
      topKind[i] = R2_CLAY;
      under[i] = R2_CLAY;
      continue;
    }
    top[i] = GY + h[i]!;
    const theme = regions[region[i]!]!.theme;
    const beach = coastDist[i]! <= 2 && h[i] === 0;
    topKind[i] = path[i] === 2 ? R2_COBBLE : path[i] ? R2_PATH : beach ? R2_SAND : theme === 'heath' ? R2_HEATH : theme === 'marsh' ? R2_MOSS : theme === 'pine' && h[i]! >= 3 ? R_STONE : R_GRASS;
    under[i] = beach ? R2_SAND : waterDist[i]! <= 2 ? R2_CLAY : R_DIRT;
  }
  const b = (x: number, z: number): number => top[at(x, z)]! + 1;
  const setTop = (x: number, z: number, k: number): void => {
    topKind[at(x, z)] = k;
  };

  // 8. STAMPS: the field (fence + bed), the well, the signpost, the sites.
  {
    const gate = HOMESTEAD.fieldGate.map(P);
    for (let z = field.z0; z < field.z0 + field.d; z++)
      for (let x = field.x0; x < field.x0 + field.w; x++) {
        const edge = x === field.x0 || z === field.z0 || x === field.x0 + field.w - 1 || z === field.z0 + field.d - 1;
        if (edge && !gate.some((g) => g.x === x && g.z === z)) put(x, b(x, z), z, R2_FENCE);
      }
    for (let z = bed.z0; z < bed.z0 + bed.d; z++) for (let x = bed.x0; x < bed.x0 + bed.w; x++) setTop(x, z, R2_TILLED);
    const cx = well.x0 + 1;
    const cz = well.z0 + 1;
    for (let z = well.z0; z < well.z0 + 3; z++) for (let x = well.x0; x < well.x0 + 3; x++) if (x !== cx || z !== cz) put(x, b(x, z), z, R2_BRICK);
    put(cx, top[at(cx, cz)]!, cz, R_WATER);
    const y0 = b(cx, cz);
    for (const x of [cx - 1, cx + 1]) {
      put(x, y0 + 1, cz, R2_PLANKS);
      put(x, y0 + 2, cz, R2_PLANKS);
    }
    for (let x = cx - 1; x <= cx + 1; x++) put(x, y0 + 3, cz, R2_THATCH);
    put(sign.x, b(sign.x, sign.z), sign.z, R2_FENCE);
    put(sign.x, b(sign.x, sign.z) + 1, sign.z, R2_PLANKS);
  }
  for (const s of sites) {
    const r = s.plot;
    const y0 = GY + s.level + 1;
    const cx = r.x0 + (r.w >> 1);
    const cz = r.z0 + (r.d >> 1);
    const hs = (x: number, z: number): number => ihash(x, z, salt ^ 0x91);
    const facingDoor = (x: number, z: number): boolean => Math.abs(x - s.door.x) + Math.abs(z - s.door.z) === 1;
    if (s.kind === 'standing_stones') {
      for (const [dx, dz] of [
        [0, 1],
        [1, 4],
        [4, 3],
        [3, 0],
      ] as const) {
        const x = r.x0 + dx;
        const z = r.z0 + dz;
        for (let k = 0; k < 2 + (hs(x, z) & 1); k++) put(x, y0 + k, z, R_STONE);
      }
      put(cx, y0, cz, R2_COBBLE);
    } else if (s.kind === 'ruined_mill') {
      for (let z = r.z0; z < r.z0 + r.d; z++)
        for (let x = r.x0; x < r.x0 + r.w; x++) {
          setTop(x, z, R2_COBBLE);
          const edge = x === r.x0 || z === r.z0 || x === r.x0 + r.w - 1 || z === r.z0 + r.d - 1;
          if (!edge || facingDoor(x, z)) continue;
          const corner = (x === r.x0 || x === r.x0 + r.w - 1) && (z === r.z0 || z === r.z0 + r.d - 1);
          const hh = corner ? 3 : hs(x, z) % 4;
          for (let k = 0; k < hh; k++) put(x, y0 + k, z, corner ? R_STONE : R2_PLANKS);
          if (!corner && hh === 3) put(x, y0 + 3, z, R2_THATCH);
        }
    } else if (s.kind === 'watch_ruin') {
      for (let z = r.z0; z < r.z0 + 3; z++)
        for (let x = r.x0; x < r.x0 + 3; x++) {
          setTop(x, z, R2_COBBLE);
          if ((x === cx && z === cz) || facingDoor(x, z)) continue;
          for (let k = 0; k < 2 + (hs(x, z) % 3); k++) put(x, y0 + k, z, R2_COBBLE);
        }
    } else if (s.kind === 'cairn') {
      for (let k = 0; k < 3; k++) put(cx, y0 + k, cz, R_STONE);
      for (const [dx, dz] of DIRS) put(cx + dx, y0, cz + dz, R2_COBBLE);
    } else if (s.kind === 'gate') {
      for (const x of [r.x0, r.x0 + r.w - 1]) for (let k = 0; k < 3; k++) put(x, y0 + k, r.z0 + 1, R_STONE);
      for (let x = r.x0; x < r.x0 + r.w; x++) put(x, y0 + 3, r.z0 + 1, R2_PLANKS);
    } else if (s.kind === 'lava_vent') {
      for (let z = r.z0; z < r.z0 + 3; z++) for (let x = r.x0; x < r.x0 + 3; x++) if (x !== cx || z !== cz) put(x, y0, z, R_STONE);
      setTop(cx, cz, R_LAVA);
    }
  }

  // 9. TREE SPOTS (entities), boulders and flowers.
  const treeAt = new Uint8Array(N);
  const noTree = new Uint8Array(N);
  const siteCell = new Uint8Array(N);
  for (const s of sites) for (let z = s.plot.z0; z < s.plot.z0 + s.plot.d; z++) for (let x = s.plot.x0; x < s.plot.x0 + s.plot.w; x++) if (inFoot(x, z)) siteCell[at(x, z)] = 1;
  for (let i = 0; i < N; i++)
    if (blocked[i] || path[i] || siteCell[i]) {
      const x = i % W;
      const z = (i - x) / W;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (inFoot(x + dx, z + dz)) noTree[at(x + dx, z + dz)] = 1;
    }
  const occupied = (x: number, z: number): boolean => {
    const y = b(x, z);
    return over.has((y * D + z) * W + x) || over.has(((y + 1) * D + z) * W + x);
  };
  const near = (x: number, z: number, r: number): boolean => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (inFoot(x + dx, z + dz) && treeAt[at(x + dx, z + dz)]) return true;
    return false;
  };
  const treeOk = (x: number, z: number): boolean => {
    if (!inFoot(x, z)) return false;
    const i = at(x, z);
    return dry(i) && coastDist[i]! >= 3 && !noTree[i] && cheb(pad, x, z) > 0 && dist2(x, z, door.x, door.z) >= REALM_TREE_DOOR_GAP * REALM_TREE_DOOR_GAP && !occupied(x, z) && topKind[i] !== R_LAVA;
  };
  const kindAt = (x: number, z: number): TreeKind => {
    const i = at(x, z);
    switch (regions[region[i]!]!.theme) {
      case 'birchwood':
        return 'birch';
      case 'pine':
        return 'pine';
      case 'marsh':
        return waterDist[i]! <= 3 ? 'willow' : 'oak';
      case 'heath':
        return 'rowan';
      default:
        return 'oak';
    }
  };
  const trees: TreeSpot[] = [];
  const addTree = (x: number, z: number, grove: number, giant = false): void => {
    treeAt[at(x, z)] = 1;
    trees.push({ x, z, y: top[at(x, z)]!, kind: kindAt(x, z), grove, giant });
  };
  for (const t of HOMESTEAD.trees) {
    const p = P(t);
    if (dry(at(p.x, p.z)) && !blocked[at(p.x, p.z)] && !path[at(p.x, p.z)]) addTree(p.x, p.z, -2);
  }
  const order = T.groves.map((_, k) => k);
  for (let k = order.length - 1; k > 0; k--) {
    const j = rng.int(k + 1);
    [order[k], order[j]] = [order[j]!, order[k]!];
  }
  const groveCount = 5 + rng.int(3);
  let grove = 0;
  for (const gi of order) {
    if (grove >= groveCount) break;
    const [gx, gz, gr] = T.groves[gi]!;
    const cx = absX(m, gx) + rng.int(5) - 2;
    const cz = absZ(gz) + rng.int(5) - 2;
    const r = Math.max(4, Math.min(7, gr));
    if (dist2(cx, cz, door.x, door.z) < 12 * 12) continue;
    const want = 6 + rng.int(9);
    let got = 0;
    for (let tries = 0; tries < 90 && got < want; tries++) {
      const dx = rng.int(2 * r + 1) - r;
      const dz = rng.int(2 * r + 1) - r;
      if (dx * dx + dz * dz > r * r) continue;
      const x = cx + dx;
      const z = cz + dz;
      if (!treeOk(x, z) || near(x, z, 1)) continue;
      addTree(x, z, grove, got === 0 && grove < 2);
      got++;
    }
    if (got > 0) grove++;
  }
  const lone = 8 + rng.int(7);
  for (let tries = 0, got = 0; tries < 300 && got < lone; tries++) {
    const x = rng.int(W);
    const z = rng.int(D);
    if (!treeOk(x, z) || near(x, z, 5)) continue;
    addTree(x, z, -1);
    got++;
  }
  const rocks = 8 + rng.int(6);
  for (let tries = 0, got = 0; tries < 300 && got < rocks; tries++) {
    const x = rng.int(W);
    const z = rng.int(D);
    if (!treeOk(x, z) || dist2(x, z, door.x, door.z) < 14 * 14 || near(x, z, 1)) continue;
    put(x, b(x, z), z, R_STONE);
    if ((rng.u32() & 3) === 0 && treeOk(x + 1, z) && !near(x + 1, z, 1) && h[at(x + 1, z)] === h[at(x, z)]) put(x + 1, b(x + 1, z), z, R_STONE);
    got++;
  }
  const pieces: Piece[] = HOMESTEAD.pieces.map((p) => {
    const q = P([p.x, p.z]);
    return { kind: p.kind, x: q.x, z: q.z, y: inRect(pond, q.x, q.z) ? GY : b(q.x, q.z) };
  });
  const colours = ['flowers_red', 'flowers_yellow', 'flowers_violet', 'flowers_white'];
  for (let patch = 0, tries = 0; patch < 6 && tries < 200; tries++) {
    const x = rng.int(W);
    const z = rng.int(D);
    if (!treeOk(x, z) || dist2(x, z, door.x, door.z) < 8 * 8) continue;
    const kind = colours[rng.int(colours.length)]!;
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++)
        if (dx * dx + dz * dz <= 4 && treeOk(x + dx, z + dz) && !treeAt[at(x + dx, z + dz)] && (ihash(x + dx, z + dz, salt ^ 0xf1) & 7) < 5)
          pieces.push({ kind, x: x + dx, z: z + dz, y: b(x + dx, z + dz) });
    patch++;
  }

  // 10. CHECK: every place reachable on foot from the door with 1-block steps; no lava within 16 of the door.
  const standY = (i: number): number => {
    const x = i % W;
    const z = (i - x) / W;
    if (surface[i] === LAND) return topKind[i] === R_LAVA ? -1 : top[i]! + 1;
    return over.get((GY * D + z) * W + x) === R2_PLANKS ? GY + 1 : -1;
  };
  const walkable = (i: number): boolean => {
    const y = standY(i);
    if (y < 0 || treeAt[i]) return false;
    const x = i % W;
    const z = (i - x) / W;
    return !over.has((y * D + z) * W + x) && !over.has(((y + 1) * D + z) * W + x);
  };
  const reach = new Uint8Array(N);
  const q = [at(door.x, door.z)];
  reach[q[0]!] = 1;
  for (let k = 0; k < q.length; k++) {
    const i = q[k]!;
    const x = i % W;
    const z = (i - x) / W;
    for (const [dx, dz] of DIRS) {
      if (!inFoot(x + dx, z + dz)) continue;
      const j = at(x + dx, z + dz);
      if (reach[j] || !walkable(j) || Math.abs(standY(j) - standY(i)) > 1) continue;
      reach[j] = 1;
      q.push(j);
    }
  }
  const unreachable = ends.filter((e) => !reach[at(e.x, e.z)]).map((e) => e.name);
  let lavaNearHome = false;
  for (let i = 0; i < N; i++) {
    const x = i % W;
    if (topKind[i] === R_LAVA && dist2(x, (i - x) / W, door.x, door.z) <= 16 * 16) lavaNearHome = true;
  }
  const claimX0 = Math.floor((W - REALM_ISLAND_CLAIM) / 2);
  const claimZ0 = Math.floor((D - REALM_ISLAND_CLAIM) / 2);
  return {
    seed,
    attempt,
    template: T.id,
    mirror: m,
    w: W,
    d: D,
    top,
    topKind,
    under,
    water,
    over,
    surface,
    region,
    regions,
    path,
    door,
    tavern,
    pond,
    shaft,
    field,
    claim: { x0: claimX0, z0: claimZ0, w: REALM_ISLAND_CLAIM, d: REALM_ISLAND_CLAIM },
    sites,
    trees,
    pieces,
    check: { unreachable, lavaNearHome },
  };
}

const cache = new Map<number, World2>();

/** The gen 2 world of a seed (pure; retried with the next detail seed while the check pass fails, at most REALM_GEN2_TRIES). */
export function world2(seed: number): World2 {
  const s = seed >>> 0;
  const hit = cache.get(s);
  if (hit) return hit;
  let w = build(s, 0);
  for (let k = 1; k < REALM_GEN2_TRIES && (w.check.unreachable.length > 0 || w.check.lavaNearHome); k++) w = build(s, k);
  if (cache.size > 8) cache.clear();
  cache.set(s, w);
  return w;
}

/** The base kind of one cell of a gen 2 world (palette index of REALM_BASE_PALETTE_2, or R_WATER). */
export function cell2(w: World2, x: number, y: number, z: number): number {
  if (y < 0) return R_BEDROCK;
  if (!inFoot(x, z) || y >= REALM_H) return R_AIR;
  if (y === 0) return R_BEDROCK;
  const o = w.over.get((y * D + z) * W + x);
  if (o !== undefined) return o;
  const i = at(x, z);
  const t = w.top[i]!;
  if (y > t) return y <= t + w.water[i]! ? R_WATER : R_AIR;
  if (y === t) return w.topKind[i]!;
  if (y >= t - 2) return w.under[i]!;
  return R_STONE;
}

/** The ground (top solid) y of a gen 2 column; water columns give their bed. Outside the footprint: -1. */
export function ground2(w: World2, x: number, z: number): number {
  return inFoot(x, z) ? w.top[at(x, z)]! : -1;
}
