// D25 LITTLE SECRETS: DUCKS IN YOUR POND (IDEAS F5-8, look only). Build a pond on your land (bucket water, no natural water joined to
// it) with at least LAND_DUCK_MIN_SURFACE surface columns (the same size that lets you fish it) and a little while later ducks waddle up
// to its bank and hop in, one by one: a pair on a small pond, a mother and two ducklings on a big one. They paddle about over the water
// only, and paddle away from you when you come close. Pure part (the 3D part is landDucks3d.ts): no rng (hashes), no save, no reward.
import { getCell, isSolid, R_WATER, REALM_FISH_MIN_SURFACE, REALM_POND_WATER_TOP, type RealmCell, type RealmGrid, waterBodyAt } from '@pixel-hotel/shared';
import { type CritterPart, critterHash } from './critterPlan.ts';

/** A built pond needs this many surface columns before ducks come (= the size that can be fished). */
export const LAND_DUCK_MIN_SURFACE = REALM_FISH_MIN_SURFACE;
/** From this many surface columns a third duck (a duckling) comes too. */
export const LAND_DUCK_THREE_SURFACE = 12;
/** The first duck reaches the bank this long after the pond is there (ms), each next one LAND_DUCK_GAP_MS later. */
export const LAND_DUCK_ARRIVE_MS = 2500;
export const LAND_DUCK_GAP_MS = 1100;
/** A duck stands on the bank this long before it hops in, and the hop takes LAND_DUCK_HOP_MS (ms). */
export const LAND_DUCK_BANK_MS = 900;
export const LAND_DUCK_HOP_MS = 650;
/** Swim speed (cells / s) and the rest between two paddles (ms, min and spread). */
export const LAND_DUCK_SPEED = 0.55;
export const LAND_DUCK_REST_MS = 1500;
export const LAND_DUCK_REST_SPREAD_MS = 3000;
/** How far a paddle goes at most (cells, each axis). */
export const LAND_DUCK_REACH = 3;
/** The avatar this near (cells) makes a resting duck paddle away. */
export const LAND_DUCK_SHY_R = 1.8;
/** The hop's height (cells). */
export const LAND_DUCK_HOP_UP = 0.45;

/** A built pond: its id (lowest surface key) and its surface cells (the top water cell of every column). */
export interface LandPond {
  id: string;
  surface: readonly RealmCell[];
}

const colKey = (x: number, z: number): string => `${x},${z}`;

/**
 * The pond the ducks come to: of the bodies holding PLACED water (`water` = RealmState.water keys "x,y,z"), the largest that has no
 * natural water in it, is not capped and has at least LAND_DUCK_MIN_SURFACE surface columns (ties: the lower id). Null = none.
 */
export function builtPond(water: readonly string[] | undefined, g: RealmGrid): LandPond | null {
  if (!water || water.length === 0) return null;
  const realm = { water: [...water] };
  const seen = new Set<string>();
  let best: LandPond | null = null;
  for (const k of water) {
    if (seen.has(k)) continue;
    const p = k.split(',').map(Number);
    if (p.length !== 3 || p.some((n) => !Number.isFinite(n))) continue;
    const body = waterBodyAt(realm, g, { x: p[0]!, y: p[1]!, z: p[2]! });
    if (!body) continue;
    for (const c of body.cells) seen.add(c);
    if (body.natural || body.capped || body.surface.length < LAND_DUCK_MIN_SURFACE) continue;
    const surface = [...body.surface].sort((a, b) => a.x - b.x || a.z - b.z);
    const id = `${surface[0]!.x},${surface[0]!.y},${surface[0]!.z}`;
    if (!best || surface.length > best.surface.length || (surface.length === best.surface.length && id < best.id)) best = { id, surface };
  }
  return best;
}

/** How many ducks a pond gets. */
export const duckCountOf = (pond: LandPond): number => (pond.surface.length >= LAND_DUCK_THREE_SURFACE ? 3 : 2);

/** Where a duck stands on the bank: dry ground right beside a surface cell (solid at its height, air above, no water above). */
export function pondBanks(g: RealmGrid, pond: LandPond): { x: number; y: number; z: number; to: RealmCell }[] {
  const cols = new Set(pond.surface.map((c) => colKey(c.x, c.z)));
  const out: { x: number; y: number; z: number; to: RealmCell }[] = [];
  for (const c of pond.surface) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = c.x + dx;
      const nz = c.z + dz;
      if (cols.has(colKey(nx, nz))) continue;
      if (!isSolid(g, nx, c.y, nz) || isSolid(g, nx, c.y + 1, nz) || getCell(g, nx, c.y + 1, nz) === R_WATER) continue;
      out.push({ x: nx + 0.5, y: c.y + 1, z: nz + 0.5, to: c });
    }
  }
  return out;
}

/** A duck: 'away' (comes at `t`), 'bank' (stands there since `t`), 'hop' (since `t`), 'swim' (paddles from `from` to its cell, rests till `rest`). */
export interface LandDuck {
  i: number;
  chick: boolean;
  k: number;
  phase: 'away' | 'bank' | 'hop' | 'swim';
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  bank: { x: number; y: number; z: number } | null;
  /** The cell it paddles to (its centre is the goal). */
  to: RealmCell;
  rest: number;
  moves: number;
}

const centre = (c: RealmCell): { x: number; z: number } => ({ x: c.x + 0.5, z: c.z + 0.5 });
const waterY = (c: RealmCell): number => c.y + REALM_POND_WATER_TOP;

/** The ducks of a pond, coming at `now` (+ LAND_DUCK_ARRIVE_MS). `still` (reduced motion) = already on the water. Same input = same ducks. */
export function newDucks(pond: LandPond, banks: readonly { x: number; y: number; z: number; to: RealmCell }[], now: number, still: boolean): LandDuck[] {
  const n = duckCountOf(pond);
  const salt = pond.surface.length * 131 + pond.surface[0]!.x * 7 + pond.surface[0]!.z;
  const out: LandDuck[] = [];
  for (let i = 0; i < n; i++) {
    const k = critterHash(i, salt, 0xd0c);
    const b = banks.length > 0 ? banks[Math.floor(critterHash(salt, i, 0xba) * banks.length) % banks.length]! : null;
    const start = b ? b.to : pond.surface[Math.floor(k * pond.surface.length) % pond.surface.length]!;
    const c = centre(start);
    const onWater = still || !b;
    out.push({
      i,
      chick: n === 3 && i > 0,
      k,
      phase: onWater ? 'swim' : 'away',
      t: onWater ? now : now + LAND_DUCK_ARRIVE_MS + i * LAND_DUCK_GAP_MS,
      x: onWater ? c.x + (k - 0.5) * 0.4 : b!.x,
      y: onWater ? waterY(start) : b!.y,
      z: onWater ? c.z + (critterHash(i, salt, 0x2) - 0.5) * 0.4 : b!.z,
      yaw: k * Math.PI * 2,
      bank: b ? { x: b.x, y: b.y, z: b.z } : null,
      to: start,
      rest: now + i * 700,
      moves: 0,
    });
  }
  return out;
}

/** True when the straight paddle from (x, z) to the centre of `to` stays over the pond's surface columns. */
export function paddleClear(cols: ReadonlySet<string>, x: number, z: number, to: RealmCell): boolean {
  const c = centre(to);
  const len = Math.hypot(c.x - x, c.z - z);
  const steps = Math.max(1, Math.ceil(len / 0.25));
  for (let s = 0; s <= steps; s++) {
    const px = x + ((c.x - x) * s) / steps;
    const pz = z + ((c.z - z) * s) / steps;
    if (!cols.has(colKey(Math.floor(px), Math.floor(pz)))) return false;
  }
  return true;
}

/** The next cell a duck paddles to: a clear one within reach, picked by hash; `away` = the one farthest from the avatar. Null = stay. */
function nextCell(d: LandDuck, pond: LandPond, cols: ReadonlySet<string>, away: { x: number; z: number } | null): RealmCell | null {
  const cx = Math.floor(d.x);
  const cz = Math.floor(d.z);
  const cand = pond.surface.filter((c) => Math.abs(c.x - cx) <= LAND_DUCK_REACH && Math.abs(c.z - cz) <= LAND_DUCK_REACH && (c.x !== cx || c.z !== cz) && paddleClear(cols, d.x, d.z, c));
  if (cand.length === 0) return null;
  if (away) {
    let best = cand[0]!;
    let bestD = -1;
    for (const c of cand) {
      const dd = (c.x + 0.5 - away.x) ** 2 + (c.z + 0.5 - away.z) ** 2;
      if (dd > bestD) {
        best = c;
        bestD = dd;
      }
    }
    return best;
  }
  return cand[Math.floor(critterHash(d.i * 977 + d.moves, Math.floor(d.k * 1e6), 0x5a1) * cand.length) % cand.length]!;
}

/**
 * One step of the ducks at `now` (ms, `dtMs` since the last step) with the avatar at `me`. Away -> bank at its time; bank -> hop after
 * LAND_DUCK_BANK_MS; hop -> swim when it lands; a swimming duck paddles to its cell, rests, then picks the next (away from you when you
 * are within LAND_DUCK_SHY_R). `still` = nothing moves. Mutates the ducks.
 */
export function stepDucks(ducks: LandDuck[], pond: LandPond, now: number, dtMs: number, me: { x: number; z: number } | null, still: boolean): void {
  if (still) return;
  const cols = new Set(pond.surface.map((c) => colKey(c.x, c.z)));
  for (const d of ducks) {
    if (d.phase === 'away') {
      if (now >= d.t) {
        d.phase = 'bank';
        d.t = now;
        if (d.bank) {
          const c = centre(d.to);
          d.yaw = Math.atan2(c.x - d.bank.x, c.z - d.bank.z);
        }
      }
      continue;
    }
    if (d.phase === 'bank') {
      if (now - d.t >= LAND_DUCK_BANK_MS) {
        d.phase = 'hop';
        d.t = now;
      }
      continue;
    }
    if (d.phase === 'hop') {
      if (now - d.t >= LAND_DUCK_HOP_MS) {
        const c = centre(d.to);
        d.phase = 'swim';
        d.x = c.x;
        d.z = c.z;
        d.y = waterY(d.to);
        d.rest = now + LAND_DUCK_REST_MS * 0.5;
      }
      continue;
    }
    const c = centre(d.to);
    const dx = c.x - d.x;
    const dz = c.z - d.z;
    const left = Math.hypot(dx, dz);
    const shy = !!me && Math.hypot(me.x - d.x, me.z - d.z) < LAND_DUCK_SHY_R;
    if (left > 0.02) {
      const step = Math.min(left, (LAND_DUCK_SPEED * (shy ? 1.6 : 1) * dtMs) / 1000);
      d.x += (dx / left) * step;
      d.z += (dz / left) * step;
      d.yaw = Math.atan2(dx, dz);
      if (left - step <= 0.02) d.rest = now + LAND_DUCK_REST_MS + critterHash(d.i, d.moves, 0x7e) * LAND_DUCK_REST_SPREAD_MS;
      continue;
    }
    if (now < d.rest && !shy) continue;
    const next = nextCell(d, pond, cols, shy ? me : null);
    d.moves++;
    if (next) {
      d.to = next;
      d.y = waterY(next);
    } else d.rest = now + LAND_DUCK_REST_MS;
  }
}

/** The look of a duck now: where, facing, a bob on the water, a head dip (dabbling), visible false = not here yet. */
export interface LandDuckPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  visible: boolean;
  head: number;
}

/** The pose at `now` (ms); `still` = reduced motion (no bob, no dip). */
export function duckPose(d: LandDuck, now: number, still: boolean): LandDuckPose {
  if (d.phase === 'away') return { x: d.x, y: d.y, z: d.z, yaw: d.yaw, visible: false, head: 0 };
  if (d.phase === 'bank' && d.bank) {
    const waddle = still ? 0 : Math.sin((now - d.t) / 70) * 0.12;
    return { x: d.bank.x, y: d.bank.y, z: d.bank.z, yaw: d.yaw + waddle, visible: true, head: 0 };
  }
  if (d.phase === 'hop' && d.bank) {
    const p = Math.min(1, Math.max(0, (now - d.t) / LAND_DUCK_HOP_MS));
    const c = centre(d.to);
    const wy = waterY(d.to) - 0.06;
    return {
      x: d.bank.x + (c.x - d.bank.x) * p,
      y: d.bank.y + (wy - d.bank.y) * p + Math.sin(p * Math.PI) * LAND_DUCK_HOP_UP,
      z: d.bank.z + (c.z - d.bank.z) * p,
      yaw: d.yaw,
      visible: true,
      head: 0,
    };
  }
  const ph = d.k * 40 + now / 1000;
  const bob = still ? 0 : Math.sin(ph * 2.4) * 0.018;
  // Now and then a resting duck dips its head under (dabbling).
  const dip = still || now < d.rest - 200 ? 0 : Math.max(0, Math.sin(ph * 0.8) - 0.9) / 0.1;
  return { x: d.x, y: d.y - 0.06 + bob, z: d.z, yaw: d.yaw, visible: true, head: dip };
}

/** The duck model: blocky, front = +z, waterline at y 0 (half the body under). Adults: a cream body and a green head; ducklings butter. */
export const LAND_DUCK_PARTS: readonly CritterPart[] = [
  { x: 0, y: 0.05, z: 0, sx: 0.26, sy: 0.16, sz: 0.38, pal: 'cream' },
  { x: 0, y: 0.13, z: -0.21, sx: 0.12, sy: 0.08, sz: 0.1, pal: 'cream', rx: -0.5 },
  { x: 0, y: 0.25, z: 0.15, sx: 0.15, sy: 0.15, sz: 0.15, pal: 'forest', role: 'head' },
  { x: 0, y: 0.23, z: 0.26, sx: 0.08, sy: 0.035, sz: 0.1, pal: 'orange', role: 'head' },
];
export const LAND_DUCKLING_PARTS: readonly CritterPart[] = [
  { x: 0, y: 0.03, z: 0, sx: 0.15, sy: 0.1, sz: 0.2, pal: 'butter' },
  { x: 0, y: 0.13, z: 0.08, sx: 0.1, sy: 0.1, sz: 0.1, pal: 'butter', role: 'head' },
  { x: 0, y: 0.12, z: 0.15, sx: 0.05, sy: 0.025, sz: 0.06, pal: 'orange', role: 'head' },
];
/** Room the ducks need in an instanced box mesh (3 ducks at most, the adult model is the larger). */
export const LAND_DUCK_PARTS_MAX = 3 * LAND_DUCK_PARTS.length;
