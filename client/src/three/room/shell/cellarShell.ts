// TAVERN LOOK 13 DEC, SLICE 4 THE CELLAR (docs/PLAN-TAVERN-LOOK-10DEC.md C1-C7): the cellar gets a vault look for free, built from the
// room's size, level and doors alone: stone RIBS (pilasters with a springing arch drawn on the wall between them), THE GREAT CASK built
// into the back wall (one per room level), arched CANDLE NICHES with lime streaks, a BOTTLE RACK high in one bay, a lantern on an iron
// hook by the stair door, moss low in the back corners, cobwebs high, an iron ring on a rib, a wet patch and a drain grate in the floor.
// It never takes a cell (S2): every part is in the wall (at most SHELL_DEPTH into the room),
// outward through it, above head height or a flat floor decal. Look only: no rule, cell, nav or save.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { cyl, hex } from '../../kit.ts';
import { BEAM, BOARD, IRON, STONE, STONE_DARK, STONE_LIT } from './tones.ts';
import { archTop, cord, disc, lump, slab, wallFrame, YieldBatch } from './shellKit.ts';

export type CellarWall = 'north' | 'west' | 'east' | 'south';
export type BayUse = 'cask' | 'niche' | 'rack' | 'alcove' | 'plain';

/** A bay between two ribs: wall, its span along the wall (world x for north / south, world z for west / east) and what it holds. */
export interface CellarBay {
  wall: CellarWall;
  a: number;
  b: number;
  use: BayUse;
}

export interface CellarLayout {
  /** Rib centres per wall (along-wall coordinate). */
  ribs: { wall: CellarWall; at: number }[];
  bays: CellarBay[];
  /** The stair lantern's along-wall spot on the north wall (beside the Inn door), or null without a door there. */
  lantern: number | null;
  /** 24 DEC: the vault's lines on the floor, from pillar to pillar: x of the lines north to south, z of those west to east (flat, walkable). */
  bands: { x: number[]; z: number[] };
  /** T13C-1: a cobweb in the north-west / north-east corner (false where a wall item hangs there). */
  webs: [boolean, boolean];
}

/** How far a corner cobweb reaches along the north wall (units). */
const WEB_REACH = 0.6;

/** Rib (pilaster) width and the least inner width of a bay that holds anything. */
export const RIB_W = 0.42;
/** A pillar's middle keeps this far from a door or a wall item: its capital never reaches it. */
const RIB_INSET = 0.27;
/** The great cask's diameter and the least inner bay width it needs. */
export const CASK_D = 1.7;
const CASK_BAY = CASK_D + 0.1;
const BAY_MIN = 1.0;
/** The bay length the ribs aim for (units). */
const BAY_AIM = 2.9;

/** SAVE 92: the side walls of the 16 x 12 cellar: a narrow bay by the back corner, then three of 3 cells whose middle is a cell line, so two casks stand under each arch. */
const SIDE_RIBS = [RIB_W / 2, 2.5, 5.5, 8.5, 12 - RIB_W / 2] as const;
const BIG = 12;

/** The free stretches of a wall [a, b] (along-wall), with the gaps of `doors` (each [a, b]) cut out and kept clear by DOOR_GAP. */
function stretches(len: number, doors: readonly [number, number][]): { a: number; b: number; aCorner: boolean; bCorner: boolean }[] {
  const out: { a: number; b: number; aCorner: boolean; bCorner: boolean }[] = [];
  let at = 0;
  let corner = true;
  for (const [d0, d1] of [...doors].sort((p, q) => p[0] - q[0])) {
    if (d0 > at) {
      out.push({ a: at, b: d0, aCorner: corner, bCorner: false });
      corner = false;
    } else if (d0 <= 0) corner = false;
    at = Math.max(at, d1);
  }
  if (len > at) out.push({ a: at, b: len, aCorner: corner, bCorner: true });
  return out;
}

/**
 * The cellar's ribs and bays (pure). w, h = the room in cells; level 1..3; northDoors / southDoors = door spans [x0, x1] on those walls
 * (the stair door and the front opening). Ribs stand at the corners and every ~BAY_AIM along each free stretch, inset from doors. Uses:
 * `level` great casks (north bays farthest from the stair first, the third on the west wall), one bottle rack on a north bay (with a niche
 * under it), then niches on the west and east bays until 3 (level 1) or 4 (levels 2-3); the rest are plain.
 */
export function cellarLayout(
  w: number,
  h: number,
  level: number,
  northDoors: readonly [number, number][],
  southDoors: readonly [number, number][],
  items: Partial<Record<CellarWall, readonly [number, number][]>> = {},
): CellarLayout {
  const ribs: CellarLayout['ribs'] = [];
  const bays: CellarBay[] = [];
  // T13C-1: the player's wall items are gaps like doors: no rib, arch, cask, niche or rack is built across one (the shell gives way).
  const gaps = (wall: CellarWall, doors: readonly [number, number][]): [number, number][] => [...doors, ...(items[wall] ?? [])];
  const walls: [CellarWall, number, readonly [number, number][]][] = [['north', w, gaps('north', northDoors)], ['west', h, gaps('west', [])], ['east', h, gaps('east', [])], ['south', w, gaps('south', southDoors)]];
  // The front pillars stand opposite the back ones: the bays read as one vault. Its lines on the floor join them.
  const opposite = ribLine(w, northDoors);
  for (const [wall, len, doors] of walls) {
    if (wall === 'south' && !doors.length) {
      const line = [RIB_W / 2, ...opposite.slice(opposite[0]! < 0.5 ? 1 : 0)];
      for (const at of line) ribs.push({ wall, at });
      for (let i = 1; i < line.length; i++) bays.push({ wall, a: line[i - 1]!, b: line[i]!, use: 'plain' });
      continue;
    }
    for (const s of stretches(len, doors)) {
      const a = s.a + (s.aCorner ? RIB_W / 2 : RIB_INSET);
      const b = s.b - (s.bCorner ? RIB_W / 2 : RIB_INSET);
      if (b - a < BAY_MIN + RIB_W) {
        // Too short for a bay: one rib at the corner end only (a stub of wall beside a door).
        // (T13C-1: only when the rib's impost fits before the gap, so it never cuts into a wall item or a door.)
        const half = (RIB_W + 0.1) / 2;
        if (s.aCorner && a + half <= s.b + 1e-9) ribs.push({ wall, at: a });
        else if (s.bCorner && b - half >= s.a - 1e-9) ribs.push({ wall, at: b });
        continue;
      }
      if (len === BIG && s.aCorner && s.bCorner && (wall === 'west' || wall === 'east')) {
        for (const at of SIDE_RIBS) ribs.push({ wall, at });
        for (let i = 1; i < SIDE_RIBS.length; i++) bays.push({ wall, a: SIDE_RIBS[i - 1]!, b: SIDE_RIBS[i]!, use: 'plain' });
        continue;
      }
      const n = Math.max(1, Math.round((b - a) / BAY_AIM));
      for (let i = 0; i <= n; i++) ribs.push({ wall, at: a + ((b - a) * i) / n });
      // The south wall is the front (cut away most of the time): ribs only, no props.
      if (wall === 'south') continue;
      for (let i = 0; i < n; i++) bays.push({ wall, a: a + ((b - a) * i) / n, b: a + ((b - a) * (i + 1)) / n, use: 'plain' });
    }
  }
  const inner = (x: CellarBay): number => x.b - x.a - RIB_W;
  const door = northDoors[0] ?? null;
  const far = (x: CellarBay): number => (door ? Math.abs((x.a + x.b) / 2 - (door[0] + door[1]) / 2) : (x.a + x.b) / 2);
  const north = bays.filter((x) => x.wall === 'north' && inner(x) >= BAY_MIN).sort((p, q) => far(q) - far(p));
  // Casks: north bays far from the stair first, keeping one north bay for the rack; then the west wall's northmost bay.
  let casks = Math.max(1, Math.min(3, level));
  for (const x of north.slice(0, Math.max(1, north.length - 1))) {
    if (casks > 0 && inner(x) >= CASK_BAY) {
      x.use = 'cask';
      casks--;
    }
  }
  const westEast = bays.filter((x) => (x.wall === 'west' || x.wall === 'east') && inner(x) >= BAY_MIN).sort((p, q) => (p.wall === q.wall ? p.a - q.a : p.wall === 'west' ? -1 : 1));
  for (const x of westEast) {
    if (casks > 0 && x.wall === 'west' && inner(x) >= CASK_BAY) {
      x.use = 'cask';
      casks--;
    }
  }
  const rack = north.find((x) => x.use === 'plain');
  if (rack) rack.use = 'rack';
  // Candle niches: west and east in turn, so no side of the bigger cellar lies in the dark.
  let niches = (rack ? 1 : 0);
  const want = level >= 2 && h < BIG ? 6 : 5;
  const side = (s: CellarWall): CellarBay[] => westEast.filter((x) => x.wall === s && x.use === 'plain');
  const inTurn = side('east').flatMap((x, i) => [x, side('west')[i]]).concat(side('west').slice(side('east').length)).filter((x) => x !== undefined);
  // SAVE 92: in the big cellar the candles keep to the narrow bays and the wall over the loam bed; the wide arches stay open for casks.
  const order = h < BIG ? inTurn : [...side('west').filter((x) => x.b < 9), ...side('east').filter((x) => x.b < 3), ...inTurn];
  for (const x of order) {
    if (niches >= want) break;
    if (x.use === 'plain') {
      x.use = 'niche';
      niches++;
    }
  }
  if (h >= BIG) for (const x of bays) if (x.use === 'plain' && x.wall !== 'south' && inner(x) >= 2) x.use = 'alcove';
  // The lantern hangs on the rib just east of the stair door.
  const lantern = door ? (ribs.filter((r) => r.wall === 'north' && r.at > door[1]).sort((p, q) => p.at - q.at)[0]?.at ?? null) : null;
  // The cobwebs in the two north corners (static, high): none where a wall item hangs in that corner.
  const cornerFree = (c0: number, c1: number): boolean => !(items.north ?? []).some(([a, b]) => a < c1 && b > c0);
  const inside = (list: number[], len: number): number[] => list.filter((at) => at > 0.5 && at < len - 0.5);
  return { ribs, bays, lantern, bands: { x: inside(opposite, w), z: inside(h === BIG ? [...SIDE_RIBS] : ribLine(h, []), h) }, webs: [cornerFree(0, WEB_REACH), cornerFree(w - WEB_REACH, w)] };
}

/** Where the pillars of a wall with these doors stand (no wall items). */
function ribLine(len: number, doors: readonly [number, number][]): number[] {
  return stretches(len, doors).flatMap((s) => {
    const a = s.a + (s.aCorner ? RIB_W / 2 : RIB_INSET);
    const b = s.b - (s.bCorner ? RIB_W / 2 : RIB_INSET);
    if (b - a < BAY_MIN + RIB_W) return [];
    const n = Math.max(1, Math.round((b - a) / BAY_AIM));
    return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  });
}

export interface CellarShellParts {
  /** The wall groups by their outward normal: north (0,-1), west (-1,0), east (1,0), south (0,1), and the static group. */
  north: THREE.Group;
  west: THREE.Group;
  east: THREE.Group;
  south: THREE.Group;
  stat: THREE.Group;
  /** The world group (light pools, the candle tips' batch). */
  group: THREE.Group;
  /** TAVERN SLICE 5: the Low graphics tier drops the C5 cobwebs (plan section 7). */
  low?: boolean;
}

export interface CellarShell {
  /** Casks, niches, the rack, the ring and the moss (chunks tagged by wall): finish after the walls' mergeStatic. */
  yields: YieldBatch;
  /** The candle tips (unlit glow, one mesh), chunks tagged by wall like the niches they stand in. */
  tips: YieldBatch;
  /** The stair lantern's light and the niche wall's candle light (flicker in animate). */
  lights: THREE.PointLight[];
  /** The light pools on the floor (one mesh; dimmer by day). */
  pools: THREE.Mesh;
  /** 24 DEC: where the room's own three lamps hang in this vault: at the lanterns of the west, east and south wall (stage.ts addLamps). */
  lamps: [number, number][];
  /** R22-KITCHEN-2: the middle of the ledger board's slate (world units), beside the bottle rack; null when its bay is too narrow. */
  board: THREE.Vector3 | null;
}

/** The two lanterns' strength (world.ts lets them flicker). */
export const LANTERN_POWER = [4.2, 4.2] as const;

/** Unlit vertex colours: a candle tip glows the same by day and night (the windows' glass is lit the same way). */
const TIP_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** 24 DEC (sheet kelder): the house's own grey fieldstone (tones.ts); the only red stone is the ring of the stair door. */
const RIB = STONE;
const RIB_EDGE = STONE_LIT;
/** The vault's lines on the floor: dressed stone, a shade over the flags. */
const BAND = [new THREE.MeshStandardMaterial({ color: '#85848a', roughness: 0.95 }), new THREE.MeshStandardMaterial({ color: '#77767d', roughness: 0.95 })] as const;

/** Builds the cellar shell into the given groups (w, h in cells). */
export function buildCellarShell(w: number, h: number, lay: CellarLayout, p: CellarShellParts): CellarShell {
  const frames: Record<CellarWall, THREE.Group> = {
    north: wallFrame(p.north, 0, -1, 0, 0), // local x = world x
    west: wallFrame(p.west, -1, 0, 0, 0), // local x = -world z
    east: wallFrame(p.east, 1, 0, w, 0), // local x = world z
    south: wallFrame(p.south, 0, 1, 0, h), // local x = -world x
  };
  const local = (wall: CellarWall, s: number): number => (wall === 'west' || wall === 'south' ? -s : s);
  const yields = new YieldBatch();
  const tips = new YieldBatch(TIP_MAT);
  const poolSpots: [number, number, number, number][] = [];
  let board: THREE.Vector3 | null = null;
  const toWorld = (wall: CellarWall, s: number, into: number): [number, number] =>
    wall === 'north' ? [s, into] : wall === 'south' ? [s, h - into] : wall === 'west' ? [into, s] : [w - into, s];

  // C1 the ribs: plinth, shaft, impost; a springing arch on the wall between two ribs of a bay.
  for (const r of lay.ribs) rib(frames[r.wall], local(r.wall, r.at));
  for (const b of lay.bays) arch(frames[b.wall], local(b.wall, b.a), local(b.wall, b.b));
  for (const b of lay.bays) {
    const f = frames[b.wall];
    const mid = local(b.wall, (b.a + b.b) / 2);
    if (b.use === 'cask') {
      cask(yields.chunk(f, b.wall), f, mid);
      // 24 DEC: the great cask stood in the dark: two candle stubs burn on its back, their light lies on the floor before it (no real light).
      const wax = yields.chunk(f, b.wall);
      const tip = tips.chunk(f, b.wall);
      for (const [dx, h0, r] of [[-0.24, 0.065, 0.055], [0.2, 0.045, 0.05]] as const) {
        const top = 0.12 + CASK_D / 2 + Math.sqrt((CASK_D / 2) ** 2 - dx * dx) - 0.02;
        cyl(wax, r, r * 1.15, h0, 'cream', mid + dx, top, 0.1, 8);
        lump(tip, 0.028, 0.055, 0.028, 'butter', mid + dx, top + h0 + 0.045, 0.1);
      }
      poolSpots.push([...toWorld(b.wall, (b.a + b.b) / 2, 0.7), 1.2, 0.08]);
      const [x, z] = toWorld(b.wall, (b.a + b.b) / 2 + 0.28, 0.42);
      // The drip under the tap: a small dark puddle on the floor (a decal).
      const pud = cyl(p.stat, 0.2, 0.2, 0.006, 'outline', x, 0.002, z, 10);
      pud.scale.set(1.3, 1, 0.8);
      pud.castShadow = false;
    } else if (b.use === 'alcove') alcove(f, mid, (b.b - b.a - RIB_W) / 2);
    else if (b.use === 'niche' || b.use === 'rack') {
      niche(yields.chunk(f, b.wall), tips.chunk(f, b.wall), mid);
      const [x, z] = toWorld(b.wall, (b.a + b.b) / 2, 0.55);
      poolSpots.push([x, z, 1.1, 0.08]);
      if (b.use === 'rack') {
        const free = b.b - b.a - RIB_W - 0.2;
        if (free < BOARD_W + 0.8) rack(yields.chunk(f, b.wall), mid, Math.min(1.4, free));
        else {
          // R22-KITCHEN-2: the cellar's ledger board hangs left of a shorter bottle rack, over the keg rack it is about.
          const x0 = mid - free / 2;
          ledgerBoard(yields.chunk(f, b.wall), x0 + BOARD_W / 2);
          rack(yields.chunk(f, b.wall), x0 + BOARD_W + 0.08 + (free - BOARD_W - 0.08) / 2, free - BOARD_W - 0.08);
          board = new THREE.Vector3((b.a + b.b) / 2 - free / 2 + BOARD_W / 2, BOARD_Y + BOARD_H / 2, BOARD_FACE);
        }
      }
    }
  }
  // C5 damp: moss low in the two back corners, cobwebs high, an iron ring with a short chain on an east rib.
  const moss = yields.chunk(frames.north, 'north');
  for (const [x, s] of [[0.42, 1], [w - 0.42, -1]] as const) {
    lump(moss, 0.3, 0.12, 0.05, 'pine', x, 0.1, 0.03);
    lump(moss, 0.18, 0.08, 0.04, 'forest', x + s * 0.2, 0.22, 0.04);
    lump(moss, 0.12, 0.06, 0.035, 'pine', x - s * 0.15, 0.3, 0.035);
  }
  if (lay.webs[0] && !p.low) web(frames.north, 0.02, 1);
  if (lay.webs[1] && !p.low) web(frames.north, w - 0.02, -1);
  const eastRib = lay.ribs.filter((r) => r.wall === 'east').sort((a, b) => a.at - b.at)[1];
  if (eastRib) {
    const c = yields.chunk(frames.east, 'east');
    const x = local('east', eastRib.at);
    slab(c, 0.08, 0.08, 0.27, 'dusk', x, 1.18, 0.135);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 4, 10), new THREE.MeshStandardMaterial({ color: hex('dusk') }));
    ring.position.set(x, 1.05, 0.27);
    c.add(ring);
    for (let i = 0; i < 3; i++) slab(c, 0.035, 0.08, 0.02, 'dusk', x, 0.78 + i * 0.07, 0.28);
  }
  // C4 the stair lantern on an iron hook beside the stair door, and its warm light.
  const lights: THREE.PointLight[] = [];
  /** A hanging lantern on a pillar: iron hook, cage, lit glass, its own pool of light on the floor. */
  const lantern = (wall: CellarWall, at: number): void => {
    const c = yields.chunk(frames[wall], wall);
    const x = local(wall, at);
    slab(c, 0.04, 0.04, 0.24, 'dusk', x, 1.88, 0.12);
    cord(c, x, 1.88, 1.7, 0.21, 'dusk');
    slab(c, 0.22, 0.04, 0.2, 'outline', x, 1.67, 0.19);
    for (const dx of [-0.085, 0.085]) slab(c, 0.025, 0.24, 0.025, 'outline', x + dx, 1.44, 0.275); // the back bars are never seen
    slab(c, 0.22, 0.04, 0.2, 'outline', x, 1.4, 0.19);
    // The lantern's glass glows (a tip, unlit).
    slab(tips.chunk(frames[wall], wall), 0.14, 0.2, 0.16, 'butter', x, 1.45, 0.19);
    poolSpots.push([...toWorld(wall, at, 1.1), 2.1, 0.09]);
  };
  // 24 DEC (sheet kelderlicht): the light hangs a step into the room and falls off slowly: a wide warm pool, never one hot spot on the wall.
  const real = (at: number, power: number): void => {
    const l = new THREE.PointLight('#ffdcb8', power, 9, 1.05);
    l.position.set(at, 1.75, 1.35);
    p.stat.add(l);
    lights.push(l);
  };
  if (lay.lantern !== null) {
    lantern('north', lay.lantern);
    real(lay.lantern, LANTERN_POWER[0]);
  }
  // The second (and last) real light of the shell: a lantern on the back pillar farthest from the stair, so the far half is lit too.
  const farRib = lay.ribs.filter((r) => r.wall === 'north' && r.at < w - 1 && (lay.lantern === null || r.at > lay.lantern + 1.5)).sort((a, b) => b.at - a.at)[0];
  if (farRib) {
    lantern('north', farRib.at);
    real(farRib.at, LANTERN_POWER[1]);
  }
  // One lantern each on the west, east and south wall; the room's three lamps burn there (no light more than before).
  const lamps: [number, number][] = [];
  for (const [wall, aim, back] of [['west', h * 0.7, w * 0.12], ['east', h * 0.66, w * 0.88], ['south', w * 0.5, h * 0.86]] as const) {
    const r = lay.ribs.filter((k) => k.wall === wall && k.at > 1).sort((p1, p2) => Math.abs(p1.at - aim) - Math.abs(p2.at - aim))[0];
    if (r) lantern(wall, r.at);
    lamps.push(wall === 'south' ? [r?.at ?? aim, back] : [back, r?.at ?? aim]);
  }
  // 24 DEC (sheet kelder): the vault's lines on the floor: courses of dressed stone from pillar to pillar, a square stone where two meet.
  // Flat decals (walkable, take no cell); each direction at its own height, so nothing flickers.
  const flat = (x: number, z: number, sx: number, sz: number, y: number, k: number): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), BAND[k % 2]!);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    p.stat.add(m);
  };
  const course = (len: number, put: (at: number, size: number, k: number) => void): void => {
    const n = Math.round(len / 0.85);
    for (let i = 0; i < n; i++) put(((i + 0.5) * len) / n, len / n - 0.03, i);
  };
  for (const x of lay.bands.x) course(h, (at, size, k) => flat(x, at, 0.34, size, 0.007, k));
  for (const z of lay.bands.z) course(w, (at, size, k) => flat(at, z, size, 0.34, 0.01, k));
  for (const x of lay.bands.x) for (const z of lay.bands.z) flat(x, z, 0.46, 0.46, 0.013, 0);
  // A drain grate in the middle of a front bay.
  const [gx, gz] = [((lay.bands.x[0] ?? w * 0.3) + (lay.bands.x[1] ?? w * 0.6)) / 2, h - 1.3];
  slab(p.stat, 0.46, 0.008, 0.46, STONE_DARK, gx, 0, gz).castShadow = false;
  slab(p.stat, 0.36, 0.011, 0.36, 'ink', gx, 0, gz).castShadow = false;
  for (let i = 0; i < 4; i++) slab(p.stat, 0.36, 0.015, 0.035, IRON, gx, 0, gz - 0.13 + i * 0.087).castShadow = false;
  // Small parts cast no shadow (the proxy budget): only the ribs and arches do.
  for (const fr of Object.values(frames))
    fr.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData.dynamic) return;
      const g = o.geometry as THREE.BufferGeometry;
      g.computeBoundingBox();
      const sz = g.boundingBox!.getSize(new THREE.Vector3()).multiply(o.scale);
      if (Math.max(sz.x, sz.y, sz.z) < 0.7) o.castShadow = false;
    });
  // L1 light pools: one additive mesh for every pool (lantern and niches).
  const geos = poolSpots.map(([x, z, r]) => pool(r, 14).translate(x, 0.014, z));
  const strength = poolSpots.map(([, , , s]) => s);
  const pools = new THREE.Mesh(mergePools(geos, strength), new THREE.MeshBasicMaterial({ color: '#e0b48a', vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pools.renderOrder = 1;
  pools.raycast = () => {};
  p.group.add(pools);
  return { yields, tips, lights, lamps, pools, board };
}

/** A flat disc facing up, vertex alpha 1 at the centre to 0 at the rim (world.ts poolDisc; a copy: world.ts imports this file). */
function pool(r: number, segments: number): THREE.BufferGeometry {
  const pos: number[] = [0, 0, 0];
  const col: number[] = [1, 1, 1, 1];
  const idx: number[] = [];
  for (let s = 0; s <= segments; s++) {
    const a = (s / segments) * Math.PI * 2;
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    col.push(1, 1, 1, 0);
  }
  for (let s = 1; s <= segments; s++) idx.push(0, s + 1, s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

/** The pools' discs as one geometry, each disc's vertex alpha scaled by its strength. */
function mergePools(geos: THREE.BufferGeometry[], strength: number[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  geos.forEach((g, k) => {
    const base = pos.length / 3;
    const P = g.attributes.position as THREE.BufferAttribute;
    const C = g.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      // Additive: colour times alpha is what adds; keep alpha in the colour so the rim fades to nothing.
      const a = C.getW(i) * strength[k]!;
      col.push(a, a, a, 1);
    }
    const I = g.index!;
    for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i));
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  out.setIndex(idx);
  return out;
}

/** C1 a pillar half in the wall: a base, a shaft of stacked blocks in turn wide and narrow, a capital under the arch, the wall above it. */
function rib(f: THREE.Group, x: number): void {
  slab(f, RIB_W + 0.1, 0.24, 0.27, STONE_DARK, x, 0, 0.125);
  slab(f, RIB_W + 0.02, 0.07, 0.24, RIB_EDGE, x, 0.24, 0.11);
  for (let k = 0; k < 4; k++) slab(f, k % 2 ? RIB_W - 0.05 : RIB_W, 0.255, k % 2 ? 0.17 : 0.19, k % 2 ? STONE_DARK : RIB, x, 0.31 + k * 0.265, k % 2 ? 0.075 : 0.085);
  slab(f, RIB_W + 0.02, 0.07, 0.23, RIB, x, 1.37, 0.105);
  slab(f, RIB_W + 0.1, 0.12, 0.27, RIB_EDGE, x, 1.44, 0.125);
  slab(f, RIB_W - 0.08, WALL_TOP - 1.56, 0.14, RIB, x, 1.56, 0.06);
}
/** Where the wall's coping begins (world.ts WALL_H less the coping). */
const WALL_TOP = 2.18;

/** C1 the arch from capital to capital: six wedge stones on an ellipse and a proud keystone; the wall inside it lies in its shade. */
function arch(f: THREE.Group, a: number, b: number): void {
  const x0 = Math.min(a, b) + RIB_W / 2 - 0.06;
  const x1 = Math.max(a, b) - RIB_W / 2 + 0.06;
  const cx = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const y0 = 1.54;
  const rise = Math.min(0.5, half * 0.6);
  const N = 6;
  const pt = (t: number, out: number): [number, number] => [cx - (half + out) * Math.cos(t), y0 + (rise + out) * Math.sin(t)];
  for (let i = 0; i < N; i++) {
    const [ax, ay] = pt((Math.PI * i) / N, 0);
    const [bx, by] = pt((Math.PI * (i + 1)) / N, 0);
    const len = Math.hypot(bx - ax, by - ay);
    const m = slab(f, len + 0.03, 0.18, 0.15, i % 2 ? STONE_DARK : RIB, 0, 0, 0.07);
    m.position.set((ax + bx) / 2, (ay + by) / 2, 0.065);
    m.rotation.z = Math.atan2(by - ay, bx - ax);
  }
  slab(f, 0.2, 0.25, 0.19, RIB_EDGE, cx, y0 + rise - 0.13, 0.085);
}

/** C2 THE GREAT CASK: a huge barrel half set into the wall (its hooped belly comes out), a chime ring round the head, a tap, chalk and a seal. */
function cask(c: THREE.Group, f: THREE.Group, x: number): void {
  const R = CASK_D / 2;
  const cy = R + 0.12;
  // The recess shadow and the oak cradle the cask lies in (cradle in the wall batch: it casts).
  disc(c, R + 0.1, 0.02, 'outline', x, cy, 0.01, 16);
  for (const s of [-1, 1]) slab(f, 0.32, 0.34, 0.26, BEAM, x + s * R * 0.62, 0, 0.13);
  slab(f, CASK_D * 0.95, 0.08, 0.26, BEAM, x, 0, 0.13);
  // T14-5 (artist 17 Dec): the flat head with upright boards and a cross bar under the bay's arch read as a SECOND DOOR. It is a barrel
  // now: a hooped belly comes out of the wall, an iron chime ring rims the head, the head boards run across, no bar; a fat tap.
  // The belly and its hoops are open rings (SAVE 92): the wall and the head close them, their end faces were never seen.
  const ring = (r: number, d: number, m: THREE.Material, z: number): void => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 20, 1, true).rotateX(Math.PI / 2), m);
    o.position.set(x, cy, z);
    o.castShadow = o.receiveShadow = true;
    c.add(o);
  };
  ring(R, 0.16, BEAM, 0.08);
  for (const z of [0.04, 0.12]) ring(R + 0.025, 0.035, IRON, z);
  disc(c, R - 0.06, 0.04, BOARD, x, cy, 0.17, 20);
  const chime = new THREE.Mesh(new THREE.TorusGeometry(R - 0.04, 0.055, 3, 18), IRON);
  chime.position.set(x, cy, 0.19);
  c.add(chime);
  // Head boards: dark seams across the head, their length the chord at that height.
  for (const dy of [-0.48, -0.24, 0, 0.24, 0.48]) {
    const cw = 2 * Math.sqrt(Math.max(0, (R - 0.1) ** 2 - dy * dy));
    slab(c, cw, 0.018, 0.01, BEAM, x, cy + dy, 0.195);
  }
  // The tap (dull pewter, plan T1) on a bung block. No seal, no chalk marks (owner 24 Dec: nothing carries a mark).
  slab(c, 0.16, 0.14, 0.05, BEAM, x + 0.28, 0.36, 0.2);
  const spout = cyl(c, 0.045, 0.055, 0.1, 'steel', x + 0.28, 0, 0, 6);
  spout.rotation.x = Math.PI / 2;
  spout.position.set(x + 0.28, 0.43, 0.245);
  slab(c, 0.035, 0.16, 0.035, 'steel', x + 0.28, 0.45, 0.265);
}

/** SAVE 92 AN OPEN ARCH: the wall lies back in shadow between two pillars, a pale sill along the floor. Casks go in front of it (shared cellarCaskBeds). */
const HOLLOW = [new THREE.MeshStandardMaterial({ color: '#55535a', roughness: 1 }), new THREE.MeshStandardMaterial({ color: '#605e65', roughness: 1 })] as const;
function alcove(f: THREE.Group, x: number, half: number): void {
  const rise = Math.min(0.5, half * 0.6);
  // Courses of big dark stones; those under the arch get shorter.
  const H = 0.47;
  for (let k = 0; k < 4; k++) {
    const y = k * H;
    const over = Math.max(0, y + H - 1.42) / rise;
    const hw = half * Math.sqrt(Math.max(0, 1 - over * over));
    if (hw < 0.2) break;
    const n = k % 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const w = (2 * hw) / n;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, H - 0.02), HOLLOW[(i + k) % 2]!); // flat: only its face is ever seen
      m.position.set(x - hw + w * (i + 0.5), y + H / 2, 0.016);
      m.receiveShadow = true;
      f.add(m);
    }
  }
  slab(f, half * 2, 0.07, 0.12, RIB_EDGE, x, 0, 0.06).castShadow = false;
}

/** C3 a candle niche: a dark arched recess in a stone frame, a sill, a fat candle with wax runs, a lime streak below. */
function niche(c: THREE.Group, tip: THREE.Group, x: number): void {
  const y = 0.85;
  archTop(c, 0.29, 0.03, RIB_EDGE, x, y + 0.42, 0.012);
  slab(c, 0.58, 0.42, 0.03, RIB_EDGE, x, y, 0.0);
  slab(c, 0.42, 0.42, 0.02, 'outline', x, y, 0.025);
  archTop(c, 0.21, 0.02, 'outline', x, y + 0.42, 0.035);
  slab(c, 0.62, 0.06, 0.16, RIB, x, y - 0.06, 0.08);
  cyl(c, 0.07, 0.075, 0.17, 'cream', x, y, 0.1, 8);
  cyl(c, 0.05, 0.06, 0.07, 'cream', x + 0.13, y, 0.09, 6);
  slab(c, 0.025, 0.09, 0.01, 'cream', x + 0.03, y - 0.08, 0.165);
  slab(c, 0.05, 0.4, 0.008, 'steel', x - 0.06, y - 0.48, 0.004);
  slab(c, 0.035, 0.22, 0.008, 'steel', x + 0.05, y - 0.3, 0.004);
  // The candle tips: a butter flame with an orange heart (unlit, they glow).
  lump(tip, 0.03, 0.06, 0.03, 'butter', x, y + 0.23, 0.1);
  lump(tip, 0.022, 0.035, 0.022, 'butter', x + 0.13, y + 0.11, 0.09);
}

/** R22-KITCHEN-2 THE LEDGER BOARD: a framed slate over the keg rack; the chalk on it is live (tavern/ledgerBoard3d.ts). */
export const BOARD_W = 0.82;
export const BOARD_H = 0.62;
const BOARD_Y = 1.42;
/** The slate's front, from the wall (world units). */
const BOARD_FACE = 0.085;
function ledgerBoard(c: THREE.Group, x: number): void {
  slab(c, BOARD_W, BOARD_H, 0.05, 'clay', x, BOARD_Y, 0.03);
  slab(c, BOARD_W - 0.1, BOARD_H - 0.1, 0.02, 'night', x, BOARD_Y + 0.05, 0.06);
  slab(c, BOARD_W, 0.035, 0.12, 'oak', x, BOARD_Y - 0.02, 0.09);
  // A stub of chalk and a cloth on the ledge.
  slab(c, 0.09, 0.025, 0.025, 'cream', x + 0.2, BOARD_Y + 0.016, 0.12);
  slab(c, 0.13, 0.03, 0.06, 'crimson', x - 0.24, BOARD_Y + 0.016, 0.115);
}

/** C6 a bottle rack high in a bay: an oak frame with diagonal laths and bottle ends in green, crimson and brown glass. */
function rack(c: THREE.Group, x: number, wdt: number): void {
  const y0 = 1.42;
  const hgt = 0.62;
  const d = 0.24;
  slab(c, wdt, 0.05, d, BEAM, x, y0, d / 2);
  slab(c, wdt, 0.05, d, BEAM, x, y0 + hgt, d / 2);
  for (const s of [-1, 1]) slab(c, 0.05, hgt, d, BEAM, x + (s * (wdt - 0.05)) / 2, y0, d / 2);
  const glass: PaletteName[] = ['forest', 'crimson', 'pine', 'oak', 'forest', 'plum'];
  const cols = Math.max(3, Math.floor(wdt / 0.17));
  let k = 0;
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < cols; i++) {
      if ((i * 5 + r * 3) % 7 === 3) continue; // a few empty holes
      const bx = x - wdt / 2 + 0.1 + (i + (r % 2) * 0.5) * ((wdt - 0.2) / cols);
      if (bx > x + wdt / 2 - 0.08) continue;
      disc(c, 0.055, 0.03, glass[k++ % glass.length]!, bx, y0 + 0.13 + r * 0.18, d - 0.02, 6);
      disc(c, 0.02, 0.03, 'outline', bx, y0 + 0.13 + r * 0.18, d - 0.005, 4);
    }
}

/** C5 a cobweb in a top corner: threads fanning from the corner and two sagging cross threads (x = the corner, s = into the wall's length). */
export function web(f: THREE.Group, x: number, s: number): void {
  const top = 2.24;
  for (const [len, ang] of [[0.42, -0.25], [0.5, -0.75], [0.42, -1.25]] as const) {
    const m = slab(f, len, 0.012, 0.01, 'silver', 0, 0, 0.05);
    m.position.set(x + (s * Math.cos(ang) * len) / 2, top + (Math.sin(ang) * len) / 2, 0.05);
    m.rotation.z = s > 0 ? ang : -ang;
    m.castShadow = false;
  }
  for (const r of [0.18, 0.32]) {
    const m = slab(f, r * 1.05, 0.01, 0.01, 'silver', 0, 0, 0.05);
    m.position.set(x + s * r * 0.62, top - r * 0.62, 0.05);
    m.rotation.z = s > 0 ? -Math.PI / 4 : Math.PI / 4;
    m.castShadow = false;
  }
}
