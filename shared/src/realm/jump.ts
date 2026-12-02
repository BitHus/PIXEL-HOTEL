// REALM JUMP (W-B3 = DC11 AIRBORNE BUILD; RESEARCH-DEEP-CUBIC-CASTLES G1/G3/G4, owner Q52): the stick body with a real vertical motion.
// - Grounded it walks with moveStep (wall slide, auto hop 1 up, ledge stop, REALM_MAX_DROP: unchanged); walking off a ledge now FALLS
//   (gravity) instead of snapping down, and a Jump within REALM_COYOTE_MS after leaving the edge still fires (COYOTE).
// - JUMP: take-off speed sqrt(2 g apex) = apex REALM_JUMP_APEX above the take-off level; a press up to REALM_JUMP_BUFFER_MS before
//   landing fires on landing (BUFFER). In the air the body moves per axis (wall slide), bumps its head, lands on the first floor.
//   The air never takes the body's middle out of the window and never drops it into lava or pond water; a fall after WALKING off keeps
//   the old drop limits (REALM_MAX_DROP, the soft-push ledge stop), a real jump may come down anywhere (no fall damage).
// - AIRBORNE BUILD (the tower move): in the air the place target is the cell under the feet, once the feet are fully above it, one place
//   per jump, only into free air next to a solid (the 'support' rule stays: placeable).
// - G3: the auto-hop pause after a place only when the place was made standing still (hopPauseOn).
// Pure: time comes in as dtMs, no rng. The body is 2 cells tall (like fits); at a fractional height it covers 3 rows.
import {
  REALM_COYOTE_MS,
  REALM_FALL_MAX,
  REALM_GRAVITY,
  REALM_HOP_PAUSE_MS,
  REALM_JUMP_APEX,
  REALM_JUMP_BUFFER_MS,
  REALM_LEDGE_PUSH,
  REALM_LEDGE_SOFT_DROP,
  REALM_MAX_DROP,
} from '../config/realm.ts';
import { getCell, inside, isLava, isRealmWater, isSolid, R_AIR, type RealmCell, type RealmGrid } from './grid.ts';
import { placeable, type RealmTarget } from './target.ts';
import { bodyColumns, moveStep, type MoveOpts, type RealmBody } from './walk.ts';

/** The longest tick (ms): a slow frame is cut into ticks, so a fall never skips a row (20 blocks/s x 16 ms = 0.32 block). */
const TICK_MS = 16;
/** The longest horizontal piece per try (like moveStep's sub step). */
const SUB_STEP = 0.2;
const EPS = 1e-6;

/** The take-off speed (blocks/s) for the apex. */
export const REALM_JUMP_SPEED = Math.sqrt(2 * REALM_GRAVITY * REALM_JUMP_APEX);

export interface RealmMotion {
  /** The middle of the body (blocks). */
  x: number;
  z: number;
  /** The feet height (blocks): a whole number = the stand level while grounded. */
  h: number;
  /** Vertical speed (blocks/s, up is +). */
  vy: number;
  grounded: boolean;
  /** The level it last stood on (the walk-off drop limit counts from here). */
  base: number;
  /** True while in the air from a real jump (no drop limit); false = walked off (the old limits hold). */
  fromJump: boolean;
  /** ms since it walked off the edge (COYOTE); Infinity once it jumped. */
  offMs: number;
  /** ms since an unused Jump press (BUFFER); Infinity = none. */
  bufMs: number;
  /** The airborne place of this jump is used (one per jump). */
  placed: boolean;
}

export interface MotionStep {
  m: RealmMotion;
  /** A jump took off this step. */
  jumped: boolean;
  /** It came down on a floor this step. */
  landed: boolean;
}

/** A grounded motion standing at this body. */
export function motionOf(b: RealmBody): RealmMotion {
  return { x: b.x, z: b.z, h: b.y, vy: 0, grounded: true, base: b.y, fromJump: false, offMs: 0, bufMs: Infinity, placed: false };
}

/** The body for the walk rules, the reach and the API: the level is the row the feet are in. */
export function bodyOfMotion(m: RealmMotion): RealmBody {
  return { x: m.x, y: Math.floor(m.h + EPS), z: m.z };
}

/** Nothing pending: grounded and no buffered Jump (the client may stop stepping). */
export function motionIdle(m: RealmMotion): boolean {
  return m.grounded && !(m.bufMs <= REALM_JUMP_BUFFER_MS);
}

const open = (g: RealmGrid, x: number, y: number, z: number): boolean => !isSolid(g, x, y, z) && !isLava(g, x, y, z) && !isRealmWater(g, x, y, z);

/** The rows a body with its feet at h covers (2 cells tall: 2 rows at a whole height, 3 between). */
function rows(h: number): [number, number] {
  return [Math.floor(h + EPS), Math.ceil(h + 2 - EPS) - 1];
}

/** The body fits with its feet at height h (float): every covered cell open. */
export function fitsAtHeight(g: RealmGrid, x: number, z: number, h: number): boolean {
  const [lo, hi] = rows(h);
  for (const [cx, cz] of bodyColumns(x, z)) for (let y = lo; y <= hi; y++) if (!open(g, cx, y, cz)) return false;
  return true;
}

/** The body's middle column is inside the playable window. */
const middleInside = (g: RealmGrid, x: number, z: number): boolean => inside(g, Math.floor(x), 0, Math.floor(z));

/**
 * The air may take the body to (x, z) at height h: the middle inside the window, no covered column comes down into lava or water, and
 * (minLevel not null) at least one covered column has a floor at minLevel or higher.
 */
function airOk(g: RealmGrid, x: number, z: number, h: number, minLevel: number | null): boolean {
  if (!middleInside(g, x, z)) return false;
  const lo = Math.floor(h + EPS);
  let floorOk = minLevel === null;
  for (const [cx, cz] of bodyColumns(x, z)) {
    let y = lo - 1;
    while (y >= 0 && open(g, cx, y, cz)) y--;
    if (isLava(g, cx, y, cz) || isRealmWater(g, cx, y, cz)) return false;
    if (minLevel !== null && y + 1 >= minLevel) floorOk = true;
  }
  return floorOk;
}

/** The lowest stand level a walked-off fall may come down to (the moveStep limits), or null after a real jump (anywhere). */
function minLevelOf(m: RealmMotion, opts: MoveOpts): number | null {
  if (m.fromJump) return null;
  const soft = opts.ledgeStop === true && (opts.push ?? 1) < REALM_LEDGE_PUSH;
  return m.base - (soft ? Math.min(REALM_LEDGE_SOFT_DROP, REALM_MAX_DROP) : REALM_MAX_DROP);
}

function airAxis(g: RealmGrid, m: RealmMotion, dx: number, dz: number, minLevel: number | null): void {
  for (const k of [1, 0.5, 0.25]) {
    const nx = m.x + dx * k;
    const nz = m.z + dz * k;
    if (fitsAtHeight(g, nx, nz, m.h) && airOk(g, nx, nz, m.h, minLevel)) {
      m.x = nx;
      m.z = nz;
      return;
    }
  }
}

function land(m: RealmMotion, level: number, ev: MotionStep): void {
  m.h = level;
  m.vy = 0;
  m.grounded = true;
  m.base = level;
  m.fromJump = false;
  m.offMs = 0;
  m.placed = false;
  ev.landed = true;
}

function tick(g: RealmGrid, m: RealmMotion, dx: number, dz: number, dtMs: number, opts: MoveOpts, ev: MotionStep): void {
  // JUMP: grounded, or just walked off (coyote), with a press in the buffer.
  if (m.bufMs <= REALM_JUMP_BUFFER_MS && (m.grounded || (!m.fromJump && m.offMs <= REALM_COYOTE_MS))) {
    m.vy = REALM_JUMP_SPEED;
    m.grounded = false;
    m.fromJump = true;
    m.offMs = Infinity;
    m.bufMs = Infinity;
    m.placed = false;
    ev.jumped = true;
  }
  if (m.grounded) {
    if (dx !== 0 || dz !== 0) {
      const cur = { x: m.x, y: m.h, z: m.z };
      // Never out of the window (moveStep alone lets the middle hang over the edge): slide along it on the other axis.
      let b: RealmBody | undefined;
      for (const [ax, az] of [
        [dx, dz],
        [dx, 0],
        [0, dz],
      ] as const) {
        const t = moveStep(g, cur, ax, az, opts);
        if (middleInside(g, t.x, t.z)) {
          b = t;
          break;
        }
      }
      if (!b) {
        // pushing straight out of the window: stay
      } else if (b.y < m.h && fitsAtHeight(g, b.x, b.z, m.h)) {
        // Walked off a ledge (moveStep allowed the drop): fall from here, the old level is the base.
        m.x = b.x;
        m.z = b.z;
        m.grounded = false;
        m.fromJump = false;
        m.vy = 0;
        m.offMs = 0;
      } else {
        m.x = b.x;
        m.z = b.z;
        if (b.y !== m.h) m.base = b.y;
        m.h = b.y;
      }
    }
  } else {
    if (!fitsAtHeight(g, m.x, m.z, m.h)) {
      // A block appeared in the body (a place racing the fall): stand on top of it (settle's one level up), else where it is.
      const up = Math.floor(m.h + EPS) + 1;
      land(m, fitsAtHeight(g, m.x, m.z, up) ? up : Math.floor(m.h + EPS), ev);
      return;
    }
    if (Number.isFinite(m.offMs)) m.offMs += dtMs;
    const minLevel = minLevelOf(m, opts);
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUB_STEP));
    for (let i = 0; i < n; i++) {
      if (dx !== 0) airAxis(g, m, dx / n, 0, minLevel);
      if (dz !== 0) airAxis(g, m, 0, dz / n, minLevel);
    }
    const s = dtMs / 1000;
    const vy0 = m.vy;
    const vy1 = Math.max(vy0 - REALM_GRAVITY * s, -REALM_FALL_MAX);
    const nh = m.h + ((vy0 + vy1) / 2) * s; // exact for constant gravity: the apex is the asked one
    m.vy = vy1;
    if (fitsAtHeight(g, m.x, m.z, nh)) m.h = nh;
    else if (nh > m.h) {
      // Head bump: just under the blocking row, then fall.
      m.h = Math.max(m.h, rows(nh)[1] - 2);
      m.vy = 0;
    } else land(m, Math.floor(nh + EPS) + 1, ev);
  }
  if (Number.isFinite(m.bufMs)) m.bufMs += dtMs;
}

/**
 * Moves the motion by (dx, dz) blocks over dtMs (cut into ticks of at most TICK_MS) with gravity; `jump` = the Jump was pressed now.
 * opts = moveStep's (ledgeStop, push, noHop) for the grounded part and the walk-off drop limit in the air.
 */
export function stepMotion(g: RealmGrid, from: RealmMotion, dx: number, dz: number, dtMs: number, jump: boolean, opts: MoveOpts = {}): MotionStep {
  const ev: MotionStep = { m: { ...from }, jumped: false, landed: false };
  if (jump) ev.m.bufMs = 0;
  const dt = Math.max(0, dtMs);
  const n = Math.max(1, Math.ceil(dt / TICK_MS));
  for (let i = 0; i < n; i++) tick(g, ev.m, dx / n, dz / n, dt / n, opts, ev);
  return ev;
}

/**
 * AIRBORNE BUILD: the cell under the feet, once the feet are fully above it, while airborne and this jump's place is unused; only when a
 * block can go there (open, next to a solid: placeable). Null otherwise. The body to send to the API is bodyOfMotion (its level is above
 * the cell, so the 'avatar' rule passes).
 */
export function airPlaceTarget(g: RealmGrid, m: RealmMotion): RealmTarget | null {
  if (m.grounded || m.placed) return null;
  const b = bodyOfMotion(m);
  const cell: RealmCell = { x: Math.floor(m.x), y: b.y - 1, z: Math.floor(m.z) };
  if (cell.y < 1 || getCell(g, cell.x, cell.y, cell.z) !== R_AIR) return null;
  const n = placeable(g, cell, b);
  return n ? { ...cell, kind: 'place', n } : null;
}

/** G3: the auto hop pauses after a place only when it was made standing still, for REALM_HOP_PAUSE_MS. */
export function hopPauseOn(sincePlaceMs: number, placedStill: boolean): boolean {
  return placedStill && sincePlaceMs >= 0 && sincePlaceMs < REALM_HOP_PAUSE_MS;
}
