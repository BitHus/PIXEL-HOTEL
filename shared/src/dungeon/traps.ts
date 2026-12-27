// D17 CRYPT 3: TRAPS WITH A WARNING (ROADMAP D17, docs/PLAN-DEPTH-14DEC.md C4). Pure rules; run.ts places them, step.ts ticks them.
// - Only a crypt LIFE run started with TRAPS_ENABLED (run.traps: this floor's traps; missing = none, older runs play as before).
// - Two kinds: a SPIKE PLATE (one floor block; prefers corridors) and a DART WALL (a slit in a room wall that shoots straight across
//   the room, TRAP_DART_MIN_BLOCKS..TRAP_DART_MAX_BLOCKS floor blocks). Neither is solid: nav and enemies do not change.
// - Every trap fires once per TRAP_PERIOD_MS at its own offset (a whole number of ticks) and BLINKS for TRAP_WARN_MS before. Firing is
//   a pure function of the run time (no state, no rng): a plate hurts the player standing on its block at that moment, a dart the player
//   within TRAP_DART_HIT_PX of its line; the roll's safe window makes it miss ('dodged'). Fixed damage; traps never hurt enemies.
// - NEVER UNAVOIDABLE: never in the spawn room or within TRAP_SPAWN_SAFE_BLOCKS of the spawn, never in the Bone King's arena, never at
//   the exit, a chest, a prop, an enemy, a breakable, the shrine or the landmark; every block of a dart line has a free floor block
//   beside the line (one step aside is enough); a plate is one block (one step off). The warning is longer than a step (tested).
// - Placement uses its own rng (floorRng(seed ^ SALT, 7000 + floor)): the layout's, fight's and breakables' rolls stay as they are.

import {
  DUNGEON_BLOCK,
  DUNGEON_TICK_MS,
  TRAP_DART_DAMAGE,
  TRAP_DART_HIT_PX,
  TRAP_DART_MAX_BLOCKS,
  TRAP_DART_MIN_BLOCKS,
  TRAP_DARTS_PER_FLOOR,
  TRAP_EXIT_SAFE_BLOCKS,
  TRAP_PERIOD_MS,
  TRAP_SPAWN_SAFE_BLOCKS,
  TRAP_SPIKE_DAMAGE,
  TRAP_SPIKES_PER_FLOOR,
  TRAP_SPIKES_UP_MS,
  TRAP_WARN_MS,
  TRAPS_ENABLED,
} from '../config.ts';
import type { Point, Rng } from '../types.ts';
import { isDodgeSafe } from './combat.ts';
import { tierTraps } from './cryptTiers.ts';
import { floorLandmark } from './landmarkWake.ts';
import { floorRng, type FloorPlan } from './layoutCommon.ts';
import type { DungeonRun, SmashState } from './run.ts';
import type { ShrineState } from './shrine.ts';

const U = DUNGEON_BLOCK;
const TICK = DUNGEON_TICK_MS;
/** The traps' own rng salt. */
const SALT = 0x7a9b5;
/** A trap's hit uses this enemy id (negative: never a real enemy; the ward and Iron Skin see it as a hit like any other). */
export const TRAP_ID_BASE = -1000;

export type TrapKind = 'spikes' | 'darts';

/** One trap. spikes: (c, r) = the plate block. darts: (c, r) = the wall block with the slit, (dc, dr) = the way it shoots (one axis),
 *  len = floor blocks it crosses. offsetMs: it fires at run times t with (t + offsetMs) % TRAP_PERIOD_MS === 0. */
export interface Trap {
  id: number;
  kind: TrapKind;
  c: number;
  r: number;
  dc?: number;
  dr?: number;
  len?: number;
  offsetMs: number;
}

/** This floor's traps (DungeonRun.traps; fixed for the floor, never changed). */
export interface TrapState {
  floor: number;
  items: Trap[];
}

/** What a trap looks like at run time t: idle, warn (blinking: it fires soon), up (spikes just sprang / the dart just flew). */
export type TrapLook = 'idle' | 'warn' | 'up';

const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** ms since the trap's last firing at run time t (0 = it fires now). */
export function trapPhaseMs(trap: Pick<Trap, 'offsetMs'>, t: number): number {
  return mod(t + trap.offsetMs, TRAP_PERIOD_MS);
}

export function trapLook(trap: Pick<Trap, 'offsetMs'>, t: number): TrapLook {
  const ph = trapPhaseMs(trap, t);
  if (ph >= TRAP_PERIOD_MS - TRAP_WARN_MS) return 'warn';
  if (ph < TRAP_SPIKES_UP_MS) return 'up';
  return 'idle';
}

/** 0..1 how near the firing is while warning (for the blink speed), else 0. */
export function trapWarnProgress(trap: Pick<Trap, 'offsetMs'>, t: number): number {
  const ph = trapPhaseMs(trap, t);
  const from = TRAP_PERIOD_MS - TRAP_WARN_MS;
  return ph >= from ? (ph - from) / TRAP_WARN_MS : 0;
}

/** The run time the trap fires inside (from, to], or null. */
export function trapFiresIn(trap: Pick<Trap, 'offsetMs'>, from: number, to: number): number | null {
  const k = Math.floor((to + trap.offsetMs) / TRAP_PERIOD_MS);
  const at = k * TRAP_PERIOD_MS - trap.offsetMs;
  return at > from && at <= to ? at : null;
}

/** A dart's line (world px): from the wall face to the far side of its last floor block. */
export function dartLine(trap: Pick<Trap, 'c' | 'r' | 'dc' | 'dr' | 'len'>): { x1: number; y1: number; x2: number; y2: number } {
  const dc = trap.dc ?? 0;
  const dr = trap.dr ?? 0;
  const cx = (trap.c + 0.5) * U;
  const cy = (trap.r + 0.5) * U;
  const far = U / 2 + (trap.len ?? 0) * U;
  return { x1: cx + (dc * U) / 2, y1: cy + (dr * U) / 2, x2: cx + dc * far, y2: cy + dr * far };
}

/** The floor blocks a trap covers (a plate: its block; a dart: its line). */
export function trapCells(trap: Pick<Trap, 'kind' | 'c' | 'r' | 'dc' | 'dr' | 'len'>): { c: number; r: number }[] {
  if (trap.kind === 'spikes') return [{ c: trap.c, r: trap.r }];
  const out: { c: number; r: number }[] = [];
  for (let i = 1; i <= (trap.len ?? 0); i++) out.push({ c: trap.c + (trap.dc ?? 0) * i, r: trap.r + (trap.dr ?? 0) * i });
  return out;
}

function distToSeg(p: Point, l: { x1: number; y1: number; x2: number; y2: number }): number {
  const vx = l.x2 - l.x1;
  const vy = l.y2 - l.y1;
  const len2 = vx * vx + vy * vy || 1;
  const k = Math.max(0, Math.min(1, ((p.x - l.x1) * vx + (p.y - l.y1) * vy) / len2));
  return Math.hypot(p.x - (l.x1 + vx * k), p.y - (l.y1 + vy * k));
}

/** True when a trap firing now would hit a player at p. */
export function trapReaches(trap: Trap, p: Point): boolean {
  if (trap.kind === 'spikes') return Math.floor(p.x / U) === trap.c && Math.floor(p.y / U) === trap.r;
  return distToSeg(p, dartLine(trap)) <= TRAP_DART_HIT_PX;
}

const perFloor = (list: readonly number[], floor: number): number => list[Math.min(list.length - 1, Math.max(0, floor - 1))] ?? 0;

/**
 * The floor's traps (empty when switched off). Pure: the same plan, breakables, shrine and rng give the same traps.
 */
export function planTraps(plan: FloorPlan, smash: SmashState | undefined, shrine: ShrineState | undefined, floor: number, rng: Rng, more = { spikes: 0, darts: 0 }): TrapState {
  const out: TrapState = { floor, items: [] };
  if (!TRAPS_ENABLED) return out;
  const map = plan.map;
  const cols = map.cols;
  const key = (c: number, r: number): number => r * cols + c;
  const isFloor = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < map.rows && map.blocks[key(c, r)] === 'floor';
  const inRect = (c: number, r: number, rc: { x: number; y: number; w: number; h: number }): boolean => c >= rc.x && c < rc.x + rc.w && r >= rc.y && r < rc.y + rc.h;
  // Rooms a trap never touches: the spawn room and the arena (the arena theme, or a room holding the king).
  const banned = map.rooms.filter((rc, i) => {
    if (i === 0 || map.roomInfo?.[i]?.theme === 'arena') return true;
    return plan.enemies.some((e) => e.kind === 'bone_king' && inRect(Math.floor(e.x / U), Math.floor(e.y / U), rc));
  });
  const spawn = { c: Math.floor(map.spawn.x / U), r: Math.floor(map.spawn.y / U) };
  const taken = new Set<number>();
  const cellOf = (p: Point): number => key(Math.floor(p.x / U), Math.floor(p.y / U));
  for (const d of map.decor ?? []) taken.add(key(d.c, d.r));
  for (const b of map.chestBlocks ?? []) taken.add(key(b.c, b.r));
  for (const ch of plan.chests) taken.add(cellOf(ch));
  for (const e of plan.enemies) taken.add(cellOf(e));
  for (const b of smash?.items ?? []) taken.add(cellOf(b));
  if (shrine) taken.add(cellOf(shrine));
  const lm = floorLandmark(map);
  const cheb = (c: number, r: number, o: { c: number; r: number }): number => Math.max(Math.abs(c - o.c), Math.abs(r - o.r));
  const ok = (c: number, r: number): boolean =>
    isFloor(c, r) &&
    !taken.has(key(c, r)) &&
    !banned.some((rc) => inRect(c, r, rc)) &&
    cheb(c, r, spawn) >= TRAP_SPAWN_SAFE_BLOCKS &&
    cheb(c, r, map.exit) > TRAP_EXIT_SAFE_BLOCKS &&
    !(lm && cheb(c, r, lm) <= 2);
  const used: { c: number; r: number }[] = [];
  const clear = (cells: { c: number; r: number }[]): boolean => cells.every((a) => used.every((b) => cheb(a.c, a.r, b) >= 3));
  const offset = (): number => Math.floor(rng() * (TRAP_PERIOD_MS / TICK)) * TICK;
  let id = 1;

  // DART WALLS: a wall block beside a room's edge, shooting straight across the room.
  const darts: Trap[] = [];
  map.rooms.forEach((rc) => {
    if (banned.includes(rc)) return;
    const sides: [number, number, number, number][] = []; // wall c, r, dc, dr
    for (let r = rc.y; r < rc.y + rc.h; r++) sides.push([rc.x - 1, r, 1, 0], [rc.x + rc.w, r, -1, 0]);
    for (let c = rc.x; c < rc.x + rc.w; c++) sides.push([c, rc.y - 1, 0, 1], [c, rc.y + rc.h, 0, -1]);
    for (const [wc, wr, dc, dr] of sides) {
      if (wc < 0 || wr < 0 || wc >= cols || wr >= map.rows || map.blocks[key(wc, wr)] !== 'wall') continue;
      if ((map.decor ?? []).some((d) => d.c === wc && d.r === wr)) continue; // a real wall, never a solid prop
      let len = 0;
      while (len < TRAP_DART_MAX_BLOCKS && isFloor(wc + dc * (len + 1), wr + dr * (len + 1))) len++;
      if (len < TRAP_DART_MIN_BLOCKS) continue;
      const t: Trap = { id: 0, kind: 'darts', c: wc, r: wr, dc, dr, len, offsetMs: 0 };
      const cells = trapCells(t);
      if (!cells.every((x) => ok(x.c, x.r))) continue;
      // One step aside from every block of the line is free floor (never unavoidable).
      if (!cells.every((x) => isFloor(x.c + dr, x.r + dc) || isFloor(x.c - dr, x.r - dc))) continue;
      darts.push(t);
    }
  });
  for (let n = perFloor(TRAP_DARTS_PER_FLOOR, floor) + more.darts; n > 0 && darts.length > 0; n--) {
    const i = Math.floor(rng() * darts.length);
    const t = darts.splice(i, 1)[0]!;
    if (!clear(trapCells(t))) {
      n++;
      continue;
    }
    out.items.push({ ...t, id: id++, offsetMs: offset() });
    used.push(...trapCells(t), { c: t.c, r: t.r });
  }

  // SPIKE PLATES: corridor blocks first, else room blocks.
  const corridor: { c: number; r: number }[] = [];
  for (const l of map.links ?? []) for (const x of l.cells) if (ok(x.c, x.r) && !corridor.some((y) => y.c === x.c && y.r === x.r)) corridor.push(x);
  const room: { c: number; r: number }[] = [];
  map.rooms.forEach((rc) => {
    for (let r = rc.y; r < rc.y + rc.h; r++) for (let c = rc.x; c < rc.x + rc.w; c++) if (ok(c, r)) room.push({ c, r });
  });
  for (let n = perFloor(TRAP_SPIKES_PER_FLOOR, floor) + more.spikes; n > 0; n--) {
    const pool = corridor.filter((x) => clear([x]));
    const from = pool.length > 0 ? pool : room.filter((x) => clear([x]));
    if (from.length === 0) break;
    const x = from[Math.floor(rng() * from.length)]!;
    out.items.push({ id: id++, kind: 'spikes', c: x.c, r: x.r, offsetMs: offset() });
    used.push(x);
  }
  return out;
}

/** The traps of floor `floor` of a run (its own rng from the run seed and the floor; run.ts / step.ts call this). */
export function floorTraps(seed: number, floor: number, plan: FloorPlan, smash: SmashState | undefined, shrine: ShrineState | undefined, tier = 0): TrapState {
  return planTraps(plan, smash, shrine, floor, floorRng((seed ^ SALT) >>> 0, 7000 + floor), tierTraps(tier));
}

/** One tick (ending at r.timeMs) of this floor's traps: a firing trap hurts the player it reaches (event 'trap_fire'; a roll = 'dodged'). */
export function trapTick(r: DungeonRun, hurt: (raw: number, by: string, enemyId: number) => void): void {
  const traps = r.traps;
  if (!traps || traps.floor !== r.floor) return;
  const now = r.timeMs;
  const p = r.player;
  for (const t of traps.items) {
    const at = trapFiresIn(t, now - TICK, now);
    if (at === null) continue;
    const reach = trapReaches(t, p);
    const safe = reach && isDodgeSafe(p, at);
    r.events.push({ t: 'trap_fire', id: t.id, kind: t.kind, hit: reach && !safe });
    if (!reach) continue;
    if (safe) r.events.push({ t: 'dodged', enemyId: TRAP_ID_BASE - t.id });
    else hurt(t.kind === 'spikes' ? TRAP_SPIKE_DAMAGE : TRAP_DART_DAMAGE, t.kind === 'spikes' ? 'spike_trap' : 'dart_trap', TRAP_ID_BASE - t.id);
  }
}
