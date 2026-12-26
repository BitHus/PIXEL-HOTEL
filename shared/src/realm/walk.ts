// REALM WALKING (B1 S1; moved from the /voxel.html prototype path.ts + move.ts). Two parts, both pure:
// - TAP-WALK: a stand spot is a cell with a solid block under it and two free cells (the avatar is about 1.3 blocks tall). A step goes
//   to one of the 8 neighbours: level, ONE block up (a hop, needs head room) or down up to REALM_MAX_DROP; diagonals only on the level
//   and never past a corner. Lava is never stood in; hot spots (next to lava) cost more. findRealmPath = A* over these steps.
// - FREE MOVEMENT (stick and keys): the body is a small square (REALM_BODY_R each way) at a stand level y; it moves per axis (WALL
//   SLIDE), walks up a one-block step by itself (AUTO HOP, needs head room; off with noHop), steps off a ledge of up to REALM_MAX_DROP
//   (LEDGE STOP: with ledgeStop on and a soft push only REALM_LEDGE_SOFT_DROP), and a deeper drop, lava or a two-high wall stops it.
// - SWIM (26 Dec): a body floats in the TOP water cell of a column (its level y = that cell), however deep the water is; it never goes under.
//   It climbs a bank of up to REALM_SWIM_CLIMB blocks. `standable` stays dry ground only: spawns, banks and drops never use water.
import { REALM_BODY_R, REALM_LEDGE_PUSH, REALM_LEDGE_SOFT_DROP, REALM_MAX_DROP, REALM_SWIM_CLIMB, REALM_SWIM_SPEED } from '../config/realm.ts';
import { getCell, inside, isLava, isRealmWater, isSolid, isStandTop, R_AIR, type RealmCell, type RealmGrid } from './grid.ts';
import { withWonder } from './gen4/wonders.ts';
import { nearLava } from './terrain.ts';

const MAX_NODES = 8000;
const HOT_COST = 4;
/** The longest piece one move is cut into (no tunnelling through a block on a slow frame). */
const SUB_STEP = 0.2;

/**
 * WG2 TRUNK HOOK: the trunk cells of the realm's trees ("x,y,z", trees.ts realmTreeTrunkCells) carried on the grid object, so the walk
 * (standable, fits: tap-walk and the grounded stick) treats a trunk as solid. The grid's cells stay untouched (codec, golden hash).
 */
export type TrunkGrid = RealmGrid & { trunks?: ReadonlySet<string> };

/** Sets (or clears, null) the trunk cells the walk treats as solid on this grid; returns the grid. */
export function setRealmTrunks<G extends RealmGrid>(g: G, cells: ReadonlySet<string> | null): G {
  const all = withWonder(cells, g); // a wild world's wonder (gen4/wonders.ts)
  (g as TrunkGrid).trunks = all && all.size > 0 ? all : undefined;
  return g;
}

/** A tree trunk fills (x, y, z) on this grid (see setRealmTrunks). */
export const trunkAt = (g: RealmGrid, x: number, y: number, z: number): boolean => (g as TrunkGrid).trunks?.has(`${x},${y},${z}`) === true;

export function standable(g: RealmGrid, x: number, y: number, z: number): boolean {
  return y >= 1 && inside(g, x, y, z) && isStandTop(g, x, y - 1, z) && getCell(g, x, y, z) === R_AIR && getCell(g, x, y + 1, z) === R_AIR && !trunkAt(g, x, y, z) && !trunkAt(g, x, y + 1, z);
}

/** The top water cell of a column, with air over it: water carries a swimmer here. */
export const isSwimCell = (g: RealmGrid, x: number, y: number, z: number): boolean => isRealmWater(g, x, y, z) && !isRealmWater(g, x, y + 1, z);

/** A tap-walk may swim through (x, y, z): the top water cell with a free cell over it. */
export const swimmable = (g: RealmGrid, x: number, y: number, z: number): boolean => y >= 1 && inside(g, x, y, z) && isSwimCell(g, x, y, z) && getCell(g, x, y + 1, z) === R_AIR && !trunkAt(g, x, y, z) && !trunkAt(g, x, y + 1, z);

/** The body (its middle) is swimming. */
export const swimming = (g: RealmGrid, b: RealmBody): boolean => isSwimCell(g, Math.floor(b.x), b.y, Math.floor(b.z));

/** Where a swimmer floats over water cell c (its column's surface), or null. */
export function swimOn(g: RealmGrid, c: RealmCell): RealmCell | null {
  if (!isRealmWater(g, c.x, c.y, c.z)) return null;
  let y = c.y;
  while (isRealmWater(g, c.x, y + 1, c.z)) y++;
  return swimmable(g, c.x, y, c.z) ? { x: c.x, y, z: c.z } : null;
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** The stand spots one step away from c, with the step's cost. `swim` = water too, at its slower pace. */
export function steps(g: RealmGrid, c: RealmCell, swim = false): { cell: RealmCell; cost: number }[] {
  const out: { cell: RealmCell; cost: number }[] = [];
  const ok = (x: number, y: number, z: number): boolean => standable(g, x, y, z) || (swim && swimmable(g, x, y, z));
  const pace = (x: number, y: number, z: number): number => (swim && isRealmWater(g, x, y, z) ? 1 / REALM_SWIM_SPEED : 1);
  const wet = swim && isSwimCell(g, c.x, c.y, c.z);
  for (const [dx, dz] of DIRS) {
    const nx = c.x + dx;
    const nz = c.z + dz;
    if (dx !== 0 && dz !== 0) {
      if (!ok(nx, c.y, nz) || !ok(c.x + dx, c.y, c.z) || !ok(c.x, c.y, c.z + dz)) continue;
      out.push({ cell: { x: nx, y: c.y, z: nz }, cost: Math.SQRT2 * pace(nx, c.y, nz) + (nearLava(g, nx, c.y, nz) ? HOT_COST : 0) });
      continue;
    }
    let to: RealmCell | null = null;
    if (ok(nx, c.y, nz)) to = { x: nx, y: c.y, z: nz };
    else if (ok(nx, c.y + 1, nz) && getCell(g, c.x, c.y + 2, c.z) === R_AIR) to = { x: nx, y: c.y + 1, z: nz };
    else if (wet && ok(nx, c.y + 2, nz) && getCell(g, c.x, c.y + 2, c.z) === R_AIR && getCell(g, c.x, c.y + 3, c.z) === R_AIR) to = { x: nx, y: c.y + 2, z: nz };
    else if (inside(g, nx, c.y, nz) && getCell(g, nx, c.y, nz) === R_AIR && getCell(g, nx, c.y + 1, nz) === R_AIR)
      for (let dy = 1; dy <= REALM_MAX_DROP; dy++) {
        if (standable(g, nx, c.y - dy, nz) || (swim && dy <= REALM_SWIM_CLIMB && swimmable(g, nx, c.y - dy, nz))) {
          to = { x: nx, y: c.y - dy, z: nz };
          break;
        }
        if (getCell(g, nx, c.y - dy, nz) !== R_AIR) break;
      }
    if (to) out.push({ cell: to, cost: pace(to.x, to.y, to.z) + Math.abs(to.y - c.y) * 0.3 + (nearLava(g, to.x, to.y, to.z) ? HOT_COST : 0) });
  }
  return out;
}

/**
 * A* from `from` to the first stand spot where `done` holds (h = the estimate toward `aim`). When nothing qualifies it walks to the
 * explored spot closest to `aim` (`reached` false). `swim` = through water too. Returns the cells including `from`.
 */
export function findRealmPath(g: RealmGrid, from: RealmCell, done: (c: RealmCell) => boolean, aim: RealmCell, swim = false): { path: RealmCell[]; reached: boolean } {
  const key = (c: RealmCell): number => (c.y * g.d + c.z) * g.w + c.x;
  const h = (c: RealmCell): number => Math.max(Math.abs(c.x - aim.x), Math.abs(c.z - aim.z)) + Math.abs(c.y - aim.y) * 0.5;
  const cost = new Map<number, number>([[key(from), 0]]);
  const prev = new Map<number, RealmCell>();
  const cells = new Map<number, RealmCell>([[key(from), from]]);
  const open = new Heap();
  open.push(h(from), key(from));
  const closed = new Set<number>();
  let best = from;
  let bestH = h(from);
  const build = (end: RealmCell): RealmCell[] => {
    const path = [end];
    let k = key(end);
    while (prev.has(k)) {
      const p = prev.get(k)!;
      path.push(p);
      k = key(p);
    }
    return path.reverse();
  };
  while (open.size > 0 && closed.size < MAX_NODES) {
    const k = open.pop();
    if (closed.has(k)) continue;
    closed.add(k);
    const c = cells.get(k)!;
    if (done(c)) return { path: build(c), reached: true };
    const hc = h(c);
    if (hc < bestH) {
      bestH = hc;
      best = c;
    }
    for (const s of steps(g, c, swim)) {
      const nk = key(s.cell);
      if (closed.has(nk)) continue;
      const ng = cost.get(k)! + s.cost;
      if (ng >= (cost.get(nk) ?? Infinity)) continue;
      cost.set(nk, ng);
      prev.set(nk, c);
      cells.set(nk, s.cell);
      open.push(ng + h(s.cell), nk);
    }
  }
  return { path: build(best), reached: false };
}

/** The stand spot on top of block b (the block itself is the floor), or null. */
export function standOn(g: RealmGrid, b: RealmCell): RealmCell | null {
  return standable(g, b.x, b.y + 1, b.z) ? { x: b.x, y: b.y + 1, z: b.z } : null;
}

/** A min-heap of (priority, key). */
class Heap {
  private readonly p: number[] = [];
  private readonly k: number[] = [];
  get size(): number {
    return this.p.length;
  }
  push(pri: number, key: number): void {
    const { p, k } = this;
    let i = p.length;
    p.push(pri);
    k.push(key);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (p[up]! <= pri) break;
      p[i] = p[up]!;
      k[i] = k[up]!;
      i = up;
    }
    p[i] = pri;
    k[i] = key;
  }
  pop(): number {
    const { p, k } = this;
    const top = k[0]!;
    const lp = p.pop()!;
    const lk = k.pop()!;
    const n = p.length;
    if (n === 0) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && p[c + 1]! < p[c]!) c++;
      if (p[c]! >= lp) break;
      p[i] = p[c]!;
      k[i] = k[c]!;
      i = c;
    }
    p[i] = lp;
    k[i] = lk;
    return top;
  }
}

// ---------- Free movement ----------

export interface RealmBody {
  /** Middle of the body in blocks (x right, z toward the camera at the start view). */
  x: number;
  z: number;
  /** The stand level: the feet are in block row y. */
  y: number;
}

export interface MoveOpts {
  /** LEDGE STOP on: a soft push (under REALM_LEDGE_PUSH) never takes a drop deeper than REALM_LEDGE_SOFT_DROP. */
  ledgeStop?: boolean;
  /** How hard the stick is pushed (0..1; keys = 1). */
  push?: number;
  /** No auto hop (the client sets it for REALM_HOP_PAUSE_MS after a place). */
  noHop?: boolean;
}

/** The block columns the body covers at (x, z). */
export function bodyColumns(x: number, z: number): [number, number][] {
  const out: [number, number][] = [];
  const x0 = Math.floor(x - REALM_BODY_R);
  const x1 = Math.floor(x + REALM_BODY_R - 1e-6);
  const z0 = Math.floor(z - REALM_BODY_R);
  const z1 = Math.floor(z + REALM_BODY_R - 1e-6);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) out.push([cx, cz]);
  return out;
}

/** The cells (at the feet level) the body covers: a block may not be placed in them or one above. */
export function bodyCells(b: RealmBody): RealmCell[] {
  return bodyColumns(b.x, b.z).map(([x, z]) => ({ x, y: b.y, z }));
}

const open = (g: RealmGrid, x: number, y: number, z: number): boolean => !isSolid(g, x, y, z) && !isLava(g, x, y, z) && (!isRealmWater(g, x, y, z) || isSwimCell(g, x, y, z)) && !trunkAt(g, x, y, z);

/** The body fits at (x, z) on level y: two free cells (no block, no lava) in every column it covers. */
export function fits(g: RealmGrid, x: number, z: number, y: number): boolean {
  for (const [cx, cz] of bodyColumns(x, z)) if (!open(g, cx, y, cz) || !open(g, cx, y + 1, cz)) return false;
  return true;
}

/** Something to stand on under at least one covered column (standing on an edge is fine). */
function supported(g: RealmGrid, x: number, z: number, y: number): boolean {
  for (const [cx, cz] of bodyColumns(x, z)) if (isStandTop(g, cx, y - 1, cz) || isSwimCell(g, cx, y, cz)) return true; // S4: never on a post; water floats it
  return false;
}

/** Water holds the body up at level y in one of its columns. */
function floats(g: RealmGrid, x: number, z: number, y: number): boolean {
  return bodyColumns(x, z).some(([cx, cz]) => isSwimCell(g, cx, y, cz));
}

/** The level the body stands on after moving from `from` to (x, z), or null when the move is blocked. */
export function levelAt(g: RealmGrid, from: RealmBody, x: number, z: number, opts: MoveOpts = {}): number | null {
  const y = from.y;
  if (fits(g, x, z, y)) {
    if (supported(g, x, z, y)) return y;
    const soft = opts.ledgeStop === true && (opts.push ?? 1) < REALM_LEDGE_PUSH;
    const maxDrop = soft ? Math.min(REALM_LEDGE_SOFT_DROP, REALM_MAX_DROP) : REALM_MAX_DROP;
    for (let d = 1; d <= REALM_MAX_DROP; d++) {
      if (!fits(g, x, z, y - d)) return null;
      if (supported(g, x, z, y - d)) return d <= (floats(g, x, z, y - d) ? Math.min(maxDrop, REALM_SWIM_CLIMB) : maxDrop) ? y - d : null;
    }
    return null;
  }
  if (opts.noHop) return null;
  // A one-block step: head room where it stands, and the body fits one higher with something under it.
  if (fits(g, from.x, from.z, y + 1) && fits(g, x, z, y + 1) && supported(g, x, z, y + 1)) return y + 1;
  // SWIM: out of the water onto a bank two high.
  if (floats(g, from.x, from.z, y) && fits(g, from.x, from.z, y + 1) && fits(g, from.x, from.z, y + 2) && fits(g, x, z, y + 2) && supported(g, x, z, y + 2)) return y + 2;
  return null;
}

/**
 * A body taken over from a path can overlap a block (halfway down a step): one level up, else the middle of its cell. Without this the
 * "stuck body moves freely" rule of moveStep would let the stick walk through that wall.
 */
export function settle(g: RealmGrid, b: RealmBody): RealmBody {
  if (fits(g, b.x, b.z, b.y)) return b;
  const up = swimOn(g, { x: Math.floor(b.x), y: b.y, z: Math.floor(b.z) }); // under water: up to the surface
  if (up && fits(g, b.x, b.z, up.y)) return { ...b, y: up.y };
  if (fits(g, b.x, b.z, b.y + 1) && supported(g, b.x, b.z, b.y + 1)) return { ...b, y: b.y + 1 };
  const mid = { x: Math.floor(b.x) + 0.5, y: b.y, z: Math.floor(b.z) + 0.5 };
  return fits(g, mid.x, mid.z, mid.y) ? mid : b;
}

/** The stand cell a tap-walk starts from: the middle's cell, or (hanging over a ledge) the nearest covered column that holds it up. */
export function standCell(g: RealmGrid, b: RealmBody): RealmCell {
  let best = { x: Math.floor(b.x), y: b.y, z: Math.floor(b.z) };
  if (isSolid(g, best.x, b.y - 1, best.z) || isSwimCell(g, best.x, b.y, best.z)) return best;
  let bestD = Infinity;
  for (const [x, z] of bodyColumns(b.x, b.z)) {
    const d = Math.hypot(x + 0.5 - b.x, z + 0.5 - b.z);
    if (d < bestD && (isSolid(g, x, b.y - 1, z) || isSwimCell(g, x, b.y, z))) {
      bestD = d;
      best = { x, y: b.y, z };
    }
  }
  return best;
}

function tryAxis(g: RealmGrid, b: RealmBody, dx: number, dz: number, opts: MoveOpts): RealmBody {
  // Blocked: try a half and a quarter so the body ends close to the wall (no visible gap).
  for (const k of [1, 0.5, 0.25]) {
    const nx = b.x + dx * k;
    const nz = b.z + dz * k;
    const y = levelAt(g, b, nx, nz, opts);
    if (y !== null) return { x: nx, y, z: nz };
  }
  return b;
}

/** Moves the body by (dx, dz) blocks with wall slide, auto hop and step-off. A body stuck in a block (one was placed in it) moves freely. */
export function moveStep(g: RealmGrid, b: RealmBody, dx: number, dz: number, opts: MoveOpts = {}): RealmBody {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUB_STEP));
  const sx = dx / n;
  const sz = dz / n;
  let cur: RealmBody = { ...b };
  for (let i = 0; i < n; i++) {
    if (!fits(g, cur.x, cur.z, cur.y)) {
      cur = { x: cur.x + sx, y: cur.y, z: cur.z + sz };
      continue;
    }
    if (sx !== 0) cur = tryAxis(g, cur, sx, 0, opts);
    if (sz !== 0) cur = tryAxis(g, cur, 0, sz, opts);
  }
  return cur;
}
