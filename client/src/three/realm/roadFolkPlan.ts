// LW9 GUESTS ON THE PATH + ROAD FOLK, the PURE part (docs/PLAN-LIVELY-WORLDS-4DEC.md LW9): WHO is seen on the road, WHERE and WHEN.
// (1) WALKERS: the guests the tavern rule is about to let in are shown walking the road to the tavern door. Nothing is decided here:
//     the walkers are a picture of the tavern's own guest timer (TavernState.nextGuestInMs, read-only through TavernView.arrival). A
//     walker's distance from the door is the time left x the walk speed, so the last one reaches the door the moment the rule lets the
//     guests in. Their ids are the ids those guests will get (so their looks match); how MANY walk is a look (a hash of seed + id by the
//     rule's own group weights), never more than the free places and never more than ROAD_WALKERS_MAX. Closed sign, a night's last round,
//     no free place, no road = nobody walks.
// (2) ROAD FOLK: a carter with a hand cart at a road stop (beside the signpost, else at the roadside outside the claim) and an angler on
//     the dock (else on a pond bank). Fixed per land, each with a tiny idle loop and a calm line on a tap.
// Every spot is checked against the LIVE land: route columns are path columns of the seed's world with room to stand, a stop is a free
// column with head room, so nobody ever stands or walks inside a block the player built. Reduced motion (`still`) = walkers stand at
// whole steps of the road and the folk do not move. No three.js, no clock, no rng: seed, land and time come in. The 3D side is
// realmRoadFolk3d.ts.
import { GUEST_GROUP_WEIGHTS, getCell, inPlot, R2_PLANKS, R_AIR, R_WATER, type RealmGrid, type RealmPlot, type RealmRoadWorld, topSolid } from '@pixel-hotel/shared';
import { BOX_TRIS, type BoxPart } from './boxBatch.ts';
import { critterHash } from './critterPlan.ts';

/** Never more than this many walkers on the road. */
export const ROAD_WALKERS_MAX = 3;
/** How fast a walker goes (blocks per second; the tavern's guests walk 72 px/s = 2.25 cells/s). */
export const ROAD_WALK_SPEED = 2.2;
/** A walker is shown at most this long before the guests come in (the rest of a longer road is never walked). */
export const ROAD_WALK_MAX_MS = 20_000;
/** The members of a pair or group keep this far apart along the road (blocks). */
export const ROAD_GROUP_GAP = 1.3;
/** A road shorter than this (columns) shows no walkers (the player walled the door in, or a land without a road). */
export const ROAD_MIN_LEN = 6;
/** Reduced motion: walkers stand at whole steps of this many ms (no walking shown). */
export const ROAD_STILL_STEP_MS = 5_000;
/** A walker fades in over this long when it first shows (ms; reduced motion = at once). */
export const ROAD_APPEAR_MS = 400;
/** A figure nearer than this (blocks) to the avatar may be drawn as a full blocky figure; farther = the low-detail box figure. */
export const ROAD_FULL_R = 11;
/** ... and a full figure stays full until this far (no flicker at the edge). */
export const ROAD_FULL_KEEP_R = 13;
/**
 * Full blocky figures at once per quality tier (the nearest wins); every other figure is the box figure. Low draws nobody. MEDIUM (the
 * phone tier the life layer budget is written for: +6 calls / +2,500 tris for the WHOLE layer) draws box figures only; High may show
 * the ONE nearest figure as the game's own doll (measured: 3 to 5 calls, 1,100 to 1,720 triangles). OWNER / MANAGER NUMBER.
 */
export const ROAD_FULL_MAX: Readonly<Record<'low' | 'medium' | 'high', number>> = { low: 0, medium: 0, high: 1 };
/** A tap within this many px of a road folk's chest counts ... */
export const ROAD_TAP_PX = 40;
/** ... when the avatar stands within this many blocks (a calm talk, not a shout). */
export const ROAD_TALK_R = 6;

/** What a column offers a figure: where it stands (top solid + 1; -1 = no room), water on top, a plank deck. */
export interface RoadColumn {
  stand: number;
  wet: boolean;
  planks: boolean;
}
export type RoadLand = (x: number, z: number) => RoadColumn;

/** The land a figure reads from the LIVE realm grid: a column has room when two air cells are free over its top solid block. */
export function roadLandOf(g: RealmGrid): RoadLand {
  return (x, z) => {
    const t = topSolid(g, x, z);
    if (t < 0) return { stand: -1, wet: false, planks: false };
    const above = getCell(g, x, t + 1, z);
    if (above === R_WATER) return { stand: -1, wet: true, planks: false };
    if (above !== R_AIR || getCell(g, x, t + 2, z) !== R_AIR) return { stand: -1, wet: false, planks: false };
    return { stand: t + 1, wet: false, planks: getCell(g, x, t, z) === R2_PLANKS };
  };
}

/** What the plan reads of the seed's gen 2 world (shared realmRoadWorld): the path map, the door, the claim, the plots and the sites. */
export type RoadWorld = RealmRoadWorld;

export interface RoadPoint {
  x: number;
  y: number;
  z: number;
}
/** The road a walker takes: column centres from the far end to the door (the LAST point is the door column), and its length in blocks. */
export interface RoadRoute {
  pts: RoadPoint[];
  len: number;
}

const DIRS = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
] as const;

/**
 * The road to the door: a search from the door column over PATH columns of the world (path or porch cobble) that have room to stand on
 * the live land, 1-block steps at most. It ends at the land's gate when the road reaches it, else at the farthest path column. A block
 * on the road cuts it there (walkers never pass through a block); under ROAD_MIN_LEN columns = null.
 */
export function roadRouteOf(w: RoadWorld, land: RoadLand): RoadRoute | null {
  const at = (x: number, z: number): number => z * w.w + x;
  const inside = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < w.w && z < w.d;
  const start = at(w.door.x, w.door.z);
  if (!inside(w.door.x, w.door.z) || !w.path[start] || land(w.door.x, w.door.z).stand < 0) return null;
  const dist = new Int32Array(w.w * w.d).fill(-1);
  const prev = new Int32Array(w.w * w.d).fill(-1);
  const stand = new Map<number, number>([[start, land(w.door.x, w.door.z).stand]]);
  const queue = [start];
  dist[start] = 0;
  let far = start;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    const x = i % w.w;
    const z = (i - x) / w.w;
    if (dist[i]! > dist[far]!) far = i;
    for (const [dx, dz] of DIRS) {
      const nx = x + dx;
      const nz = z + dz;
      if (!inside(nx, nz)) continue;
      const j = at(nx, nz);
      if (dist[j] !== -1 || !w.path[j]) continue;
      const s = land(nx, nz).stand;
      if (s < 0 || Math.abs(s - stand.get(i)!) > 1) continue;
      dist[j] = dist[i]! + 1;
      prev[j] = i;
      stand.set(j, s);
      queue.push(j);
    }
  }
  const gate = w.sites.find((s) => s.kind === 'gate');
  let end = far;
  if (gate) {
    // The road column at the gate (its door column or one beside it: the gate's posts stand on the road's edge), the nearest by road.
    let best = -1;
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        if (!inside(gate.door.x + dx, gate.door.z + dz)) continue;
        const j = at(gate.door.x + dx, gate.door.z + dz);
        if (dist[j]! >= ROAD_MIN_LEN && (best < 0 || dist[j]! < dist[best]!)) best = j;
      }
    if (best >= 0) end = best;
  }
  if (dist[end]! < ROAD_MIN_LEN) return null;
  const pts: RoadPoint[] = [];
  for (let i = end; i !== -1; i = prev[i]!) {
    const x = i % w.w;
    pts.push({ x: x + 0.5, y: stand.get(i)!, z: (i - x) / w.w + 0.5 });
  }
  return { pts, len: pts.length - 1 };
}

/** The point `d` blocks before the door along the route (0 = the door column), with the yaw of the walk there (toward the door; +z = 0). */
export function roadAt(r: RoadRoute, d: number): RoadPoint & { yaw: number } {
  const n = r.pts.length - 1;
  const f = Math.min(n, Math.max(0, n - d));
  const i = Math.min(n - 1, Math.floor(f));
  const a = r.pts[i]!;
  const b = r.pts[i + 1]!;
  const t = f - i;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}

/** How long the shown walk takes on this road (ms). A guest shown outside is inside within this time. */
export const roadWalkMs = (r: RoadRoute): number => Math.min(ROAD_WALK_MAX_MS, (r.len / ROAD_WALK_SPEED) * 1000);

/** The LOOK of the next group's size (1 to 4) by the rule's own weights: a hash of seed + the next guest id, no rng touched. */
export function roadGroupLook(seed: number, nextId: number): number {
  const total = GUEST_GROUP_WEIGHTS.reduce((a, b) => a + b, 0);
  let k = critterHash(seed, nextId, 0x9a11) * total;
  for (let n = 0; n < GUEST_GROUP_WEIGHTS.length; n++) {
    k -= GUEST_GROUP_WEIGHTS[n]!;
    if (k < 0) return n + 1;
  }
  return 1;
}

/** What the plan reads of the tavern (TavernView, read-only): the sign, the guest timer, the places still free for arriving guests. */
export interface RoadTavern {
  open: boolean;
  /** ms until the rule lets the next guests in, and the id the first of them gets. Null = unknown (no walkers). */
  arrival: { inMs: number; nextId: number } | null;
  /** How many guests the rule could still let in now (0 = full, or enough open orders while the player is away). */
  room: number;
  /** GUEST RAMP D: the ids of the guests on their way out now (the square walks them off once they are gone). Absent = unknown. */
  leaving?: number[];
}

/** A walker on the road now. */
export interface RoadWalker {
  /** The id its guest gets inside (the look seed: shared guestLook(id)). */
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Blocks left to the door; the stride follows it (no sliding feet). */
  dist: number;
  /** False = standing (reduced motion). */
  walking: boolean;
}

/**
 * The walkers at this moment. Pure in (seed, route, tavern): the same input = the same walkers. The LAST member of a group is exactly
 * `inMs x speed` from the door; the ones ahead of it have gone in already when they pass the door (so nobody is left outside when the
 * rule's timer fires). At most ROAD_WALKERS_MAX, at most `room`.
 */
export function roadWalkersOf(seed: number, route: RoadRoute | null, tavern: RoadTavern, still: boolean): RoadWalker[] {
  if (!route || !tavern.open || !tavern.arrival || tavern.room <= 0) return [];
  const { inMs, nextId } = tavern.arrival;
  if (!(inMs >= 0) || inMs > roadWalkMs(route)) return [];
  const n = Math.min(roadGroupLook(seed, nextId), Math.floor(tavern.room), ROAD_WALKERS_MAX);
  const ms = still ? Math.ceil(inMs / ROAD_STILL_STEP_MS) * ROAD_STILL_STEP_MS : inMs;
  const last = (ms / 1000) * ROAD_WALK_SPEED;
  const out: RoadWalker[] = [];
  for (let k = 0; k < n; k++) {
    const dist = last - (n - 1 - k) * ROAD_GROUP_GAP;
    if (dist <= 0 || dist > route.len) continue; // gone in already / not on the road yet
    const p = roadAt(route, dist);
    out.push({ id: nextId - k, x: p.x, y: p.y, z: p.z, yaw: p.yaw, dist, walking: !still });
  }
  return out;
}

export type RoadFolkKind = 'carter' | 'angler';
export const ROAD_FOLK_KINDS: readonly RoadFolkKind[] = ['carter', 'angler'];
/** The npcLines.json key of each road folk's talk lines. */
export const ROAD_FOLK_LINES = { carter: 'road_carter', angler: 'road_angler' } as const;

/** Where a road folk stands (block coords of its feet, facing), and the carter's cart beside it. */
export interface RoadFolkStop {
  kind: RoadFolkKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  cart?: { x: number; y: number; z: number; yaw: number };
}

const plotsOf = (w: RoadWorld): RealmPlot[] => [w.tavern, w.pond, w.field, w.shaft, ...w.sites.filter((s) => s.kind !== 'signpost' && s.kind !== 'gate').map((s) => s.plot)];

/**
 * The carter's stop: two free columns side by side off the road (he and his cart), level, dry, on no plot, the carter 4-next to a path
 * column he faces. First round the signpost; else the first such place along the road outside the claim. Null = no place (not drawn).
 */
export function carterStopOf(w: RoadWorld, land: RoadLand, route: RoadRoute | null): RoadFolkStop | null {
  const plots = plotsOf(w);
  const isPath = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < w.w && z < w.d && w.path[z * w.w + x]! > 0;
  const free = (x: number, z: number): number => {
    if (x < 0 || z < 0 || x >= w.w || z >= w.d || isPath(x, z) || plots.some((p) => inPlot(p, x, z))) return -1;
    const c = land(x, z);
    return c.planks ? -1 : c.stand;
  };
  const tryAt = (x: number, z: number, skip: (x: number, z: number) => boolean): RoadFolkStop | null => {
    const y = free(x, z);
    if (y < 0 || skip(x, z)) return null;
    const road = DIRS.find(([dx, dz]) => isPath(x + dx, z + dz) && land(x + dx, z + dz).stand === y);
    if (!road) return null;
    // The cart stands beside him along the road (never between him and the road).
    for (const [dx, dz] of DIRS) {
      if ((dx === road[0] && dz === road[1]) || (dx === -road[0] && dz === -road[1])) continue;
      if (free(x + dx, z + dz) !== y || skip(x + dx, z + dz)) continue;
      const yaw = Math.atan2(road[0], road[1]);
      return { kind: 'carter', x: x + 0.5, y, z: z + 0.5, yaw, cart: { x: x + dx + 0.5, y, z: z + dz + 0.5, yaw: Math.atan2(dx, dz) } };
    }
    return null;
  };
  const sign = w.sites.find((s) => s.kind === 'signpost');
  if (sign) {
    const onSign = (x: number, z: number): boolean => x === sign.door.x && z === sign.door.z;
    for (let r = 1; r <= 3; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const s = tryAt(sign.door.x + dx, sign.door.z + dz, onSign);
          if (s) return s;
        }
  }
  if (!route) return null;
  for (let i = route.pts.length - 1; i >= 0; i--) {
    const p = route.pts[i]!;
    const px = Math.floor(p.x);
    const pz = Math.floor(p.z);
    if (inPlot(w.claim, px, pz)) continue;
    for (const [dx, dz] of DIRS) {
      const s = tryAt(px + dx, pz + dz, (x, z) => inPlot(w.claim, x, z));
      if (s) return s;
    }
  }
  return null;
}

/**
 * The angler's stop: the end of the dock (the last plank with room to stand, facing out over the lake); else a dry column right beside
 * water at the dock or round the home pond (never the pond's own fishing spot, which is the player's), facing the water. Null = none.
 */
export function anglerStopOf(w: RoadWorld, land: RoadLand): RoadFolkStop | null {
  const dock = w.sites.find((s) => s.kind === 'dock');
  if (dock) {
    for (const [dx, dz] of DIRS) {
      let best: RoadFolkStop | null = null;
      for (let k = 1; k <= 3; k++) {
        const c = land(dock.door.x + dx * k, dock.door.z + dz * k);
        if (!c.planks || c.stand < 0) break;
        best = { kind: 'angler', x: dock.door.x + dx * k + 0.5, y: c.stand, z: dock.door.z + dz * k + 0.5, yaw: Math.atan2(dx, dz) };
      }
      if (best) return best;
    }
  }
  const bank = (x: number, z: number): RoadFolkStop | null => {
    const c = land(x, z);
    if (c.stand < 0 || (x >= 0 && z >= 0 && x < w.w && z < w.d && w.path[z * w.w + x]! > 0)) return null;
    const wet = DIRS.find(([dx, dz]) => land(x + dx, z + dz).wet);
    return wet ? { kind: 'angler', x: x + 0.5, y: c.stand, z: z + 0.5, yaw: Math.atan2(wet[0], wet[1]) } : null;
  };
  if (dock) {
    const s = bank(dock.door.x, dock.door.z);
    if (s) return s;
  }
  const p = w.pond;
  for (let z = p.z0 - 1; z <= p.z0 + p.d; z++)
    for (let x = p.x0 - 1; x <= p.x0 + p.w; x++) {
      const s = bank(x, z);
      if (s) return s;
    }
  return null;
}

/** Both road folk of a land (those that have a place). */
export function roadFolkOf(w: RoadWorld, land: RoadLand, route: RoadRoute | null): RoadFolkStop[] {
  return [carterStopOf(w, land, route), anglerStopOf(w, land)].filter((s): s is RoadFolkStop => s !== null);
}

/** Which line a road folk says on its n-th tap of the day (never the same twice in a row when there are two or more). */
export function roadFolkLineIndex(seed: number, kind: RoadFolkKind, day: number, tap: number, count: number): number {
  if (count <= 1) return 0;
  const first = Math.floor(critterHash(seed, day, kind === 'carter' ? 11 : 23) * count) % count;
  return (first + tap) % count;
}

/** The idle loop of a road folk at `t` seconds: a slow breath, a small turn of the head / body, the angler's rod bob. Still = all 0. */
export function roadFolkIdle(kind: RoadFolkKind, t: number, still: boolean): { bob: number; turn: number; rod: number } {
  if (still) return { bob: 0, turn: 0, rod: 0 };
  const s = t * (kind === 'carter' ? 0.9 : 0.7);
  return { bob: Math.sin(s * 2) * 0.012, turn: Math.sin(s * 0.6) * 0.18, rod: kind === 'angler' ? Math.sin(s * 1.7) * 0.06 : 0 };
}

/** Who is drawn as a FULL blocky figure: the nearest `max` within ROAD_FULL_R (a figure that was full stays until ROAD_FULL_KEEP_R). */
export function roadFullPick(figs: readonly { key: string; d: number }[], wasFull: ReadonlySet<string>, max: number): Set<string> {
  const ok = figs.filter((f) => f.d <= (wasFull.has(f.key) ? ROAD_FULL_KEEP_R : ROAD_FULL_R));
  ok.sort((a, b) => Number(wasFull.has(b.key)) - Number(wasFull.has(a.key)) || a.d - b.d || (a.key < b.key ? -1 : 1));
  return new Set(ok.slice(0, Math.max(0, max)).map((f) => f.key));
}

/** The colours of a low-detail box figure (Endesga names from the figure's look). */
export interface BoxFigureLook {
  skin: BoxPart['pal'];
  top: BoxPart['pal'];
  legs: BoxPart['pal'];
  shoes: BoxPart['pal'];
  hat: BoxPart['pal'] | null;
}

/** The doll's measures the box figure is cut from (people/blocky/proportions.ts; passed in so this file stays free of three.js). */
export interface BoxFigureSize {
  hipY: number;
  legX: number;
  legW: number;
  torsoW: number;
  torsoH: number;
  torsoD: number;
  headW: number;
  headH: number;
  headD: number;
  armX: number;
  armW: number;
  upper: number;
  fore: number;
}

/** Boxes of one low-detail figure (head, torso, two arms, two legs; a hat when worn). */
export const BOX_FIGURE_PARTS = 6;
export const BOX_FIGURE_PARTS_HAT = 7;

/**
 * The LOW-DETAIL figure: six boxes (seven with a hat) in the doll's proportions and the look's colours, feet at y 0, front = +z.
 * `swing` = the stride angle (radians; legs and arms swing against each other), `bob` lifts the body, `turn` turns the head.
 */
export function boxFigureParts(P: BoxFigureSize, L: BoxFigureLook, swing = 0, bob = 0, turn = 0): BoxPart[] {
  const arm = P.upper + P.fore;
  const top = P.hipY + bob;
  const leg = (side: number, a: number): BoxPart => ({ x: side * P.legX, y: P.hipY / 2 + 0.01, z: Math.sin(a) * P.hipY * 0.5, sx: P.legW, sy: P.hipY, sz: P.legW, pal: L.legs, rx: -a });
  const hand = (side: number, a: number): BoxPart => ({ x: side * (P.armX + P.armW * 0.3), y: top + P.torsoH - 0.06 - arm / 2, z: Math.sin(a) * arm * 0.5, sx: P.armW, sy: arm, sz: P.armW, pal: L.top, rx: -a });
  const out: BoxPart[] = [
    leg(-1, swing),
    leg(1, -swing),
    { x: 0, y: top + P.torsoH / 2, z: 0, sx: P.torsoW, sy: P.torsoH, sz: P.torsoD, pal: L.top },
    hand(-1, -swing * 0.8),
    hand(1, swing * 0.8),
    { x: 0, y: top + P.torsoH + P.headH / 2 - 0.01, z: 0, sx: P.headW, sy: P.headH, sz: P.headD, pal: L.skin, ry: turn },
  ];
  if (L.hat) out.push({ x: 0, y: top + P.torsoH + P.headH + 0.03, z: 0, sx: P.headW * 1.08, sy: 0.1, sz: P.headD * 1.08, pal: L.hat, ry: turn });
  return out;
}

/** The carter's hand cart: bed, four side boards, two wheels, two handles, a sack and a small keg. Front (the handles) = +z, wheels on y 0. */
export const CART_PARTS: readonly BoxPart[] = [
  { x: 0, y: 0.34, z: 0, sx: 0.62, sy: 0.06, sz: 0.8, pal: 'oak' },
  { x: -0.31, y: 0.45, z: 0, sx: 0.05, sy: 0.18, sz: 0.8, pal: 'walnut' },
  { x: 0.31, y: 0.45, z: 0, sx: 0.05, sy: 0.18, sz: 0.8, pal: 'walnut' },
  { x: 0, y: 0.45, z: -0.4, sx: 0.62, sy: 0.18, sz: 0.05, pal: 'walnut' },
  { x: -0.37, y: 0.2, z: -0.08, sx: 0.06, sy: 0.4, sz: 0.4, pal: 'outline', rx: Math.PI / 4 },
  { x: 0.37, y: 0.2, z: -0.08, sx: 0.06, sy: 0.4, sz: 0.4, pal: 'outline', rx: Math.PI / 4 },
  { x: -0.27, y: 0.3, z: 0.58, sx: 0.05, sy: 0.05, sz: 0.5, pal: 'oak', rx: 0.25 },
  { x: 0.27, y: 0.3, z: 0.58, sx: 0.05, sy: 0.05, sz: 0.5, pal: 'oak', rx: 0.25 },
  { x: -0.1, y: 0.5, z: -0.14, sx: 0.3, sy: 0.24, sz: 0.34, pal: 'sand' },
  { x: 0.13, y: 0.5, z: 0.2, sx: 0.24, sy: 0.26, sz: 0.24, pal: 'clay' },
];

/** The angler's rod on a box figure (a full figure holds the game's own rod): the pole and the line down to the water. */
export const ROD_PARTS: readonly BoxPart[] = [
  { x: 0.3, y: 0.62, z: 0.5, sx: 0.03, sy: 0.03, sz: 1.0, pal: 'walnut', rx: -0.45 },
  { x: 0.3, y: 0.35, z: 0.96, sx: 0.015, sy: 0.95, sz: 0.015, pal: 'white' },
];

/** The most boxes the layer draws: every figure as a box figure with a hat, the cart and the rod. */
export const ROAD_PARTS_MAX = (ROAD_WALKERS_MAX + ROAD_FOLK_KINDS.length) * BOX_FIGURE_PARTS_HAT + CART_PARTS.length + ROD_PARTS.length;
/**
 * LW9's share of the life layer. The box parts ride in the critters' instanced mesh (boxBatch.ts), so they add NO draw call; `tris` is
 * their worst case. A full blocky figure near the avatar is the game's own baked figure (people/blocky: one cached geometry per look,
 * the shared figure materials, its contact shadow, a held rod) and costs up to `fullCalls` calls / `fullTris` triangles EACH (see
 * ROAD_FULL_MAX); a talk bubble is one more call while it shows.
 */
export const ROAD_BUDGET = { calls: 0, tris: ROAD_PARTS_MAX * BOX_TRIS, fullCalls: 5, fullTris: 2000 } as const;
/** The layer's worst case per quality tier: the box parts + that tier's full figures (the 3D test counts the real meshes against it). */
export const ROAD_LAYER_BUDGET: Readonly<Record<'low' | 'medium' | 'high', { calls: number; tris: number }>> = {
  low: { calls: 0, tris: 0 },
  medium: { calls: ROAD_BUDGET.calls + ROAD_FULL_MAX.medium * ROAD_BUDGET.fullCalls, tris: ROAD_BUDGET.tris + ROAD_FULL_MAX.medium * ROAD_BUDGET.fullTris },
  high: { calls: ROAD_BUDGET.calls + ROAD_FULL_MAX.high * ROAD_BUDGET.fullCalls, tris: ROAD_BUDGET.tris + ROAD_FULL_MAX.high * ROAD_BUDGET.fullTris },
};

/** Box triangles of a layer with `walkers` walkers and `folk` road folk all drawn as box figures (the worst case of the far view). */
export const roadBoxTris = (walkers: number, folk: number): number => (Math.min(walkers, ROAD_WALKERS_MAX) * BOX_FIGURE_PARTS_HAT + Math.min(folk, 2) * BOX_FIGURE_PARTS_HAT + (folk > 0 ? CART_PARTS.length + ROD_PARTS.length : 0)) * BOX_TRIS;
