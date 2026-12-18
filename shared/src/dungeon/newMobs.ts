// 3.2b NEW MONSTERS (PLAN-CONTROLS-MOBS part B; config/newMobs.ts): the Wickling (exploder, EASY) and the Tomb Ram (charger, HARD),
// run by step.ts in its 100 ms ticks. Only a crypt run started with the flag (run.mobs, ?mobs=1) has them, so a run without them never
// reaches this file and live drops, gold and gems stay as they are.
// - WICKLING: chases like a slime; within ATTACK_REACH its flame grows for its wind-up, then it BURSTS: the player is hit when within
//   WICKLING_BURST_PX of it (a roll's safe window = 'dodged'), and the Wickling is gone (no xp, no drop, no gems: only a kill pays).
// - TOMB RAM: walks slowly; within RAM_CHARGE_RANGE_PX with a free line it PAWS for its wind-up with a LANE locked at the start
//   (Enemy.aim), then CHARGES straight at RAM_CHARGE_SPEED_PX_S, up to RAM_CHARGE_MAX_PX or the first wall / solid prop. It hits the
//   player at most ONCE per charge when it passes within RAM_HIT_PX (the safe window dodges). A charge into a wall = DAZED RAM_DAZE_MS.
// - The spawn (applyNewMobs): the floor's usual plan, then THIS file's own rng turns a few enemies into these kinds. No enemy is added.
// No rng but the damage rolls, so the same run, inputs and rng give the same run.

import {
  ATTACK_REACH, DUNGEON_TICK_MS, ENEMIES, NEW_MOBS_ENABLED, NEW_MOBS_RAMS_PER_FLOOR, NEW_MOBS_WICKLINGS_PER_FLOOR,
  RAM_CHARGE_RANGE_PX, RAM_CHARGE_SPEED_PX_S, RAM_DAZE_MS, RAM_HIT_PX, RAM_WALL_STOP_PX, RAM_ROOM_MIN_BLOCKS, type EnemyKind,
} from '../config.ts';
import { lineOfSight, type NavGrid } from '../nav.ts';
import { rngInt } from '../rng.ts';
import { enemyWindupOf } from '../skillRules.ts';
import type { Point, Rng } from '../types.ts';
import { isDodgeSafe } from './combat.ts';
import { elderHit, ramChargeMaxPx, wicklingBurstPx } from './elders.ts';
import { blockAt } from './grid.ts';
import { floorRng, makeEnemy, type FloorPlan } from './layoutCommon.ts';
import { distToSegment, rayEnd } from './ranged.ts';
import type { BlockRect, DungeonRun, Enemy } from './run.ts';

const TICK = DUNGEON_TICK_MS;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The flag of ONE page (the dodgeEnemiesOnOf pattern): `?mobs=1` on, `?mobs=0` off, anything else = the config value. */
export function newMobsOnOf(query: string | null, flag: boolean = NEW_MOBS_ENABLED): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag;
}

/** The kinds this file moves (step.ts hands them over). */
export function isNewMobKind(kind: EnemyKind): boolean {
  return kind === 'wickling' || kind === 'tomb_ram';
}

const perFloor = (list: readonly number[], n: number): number => list[Math.min(list.length, Math.max(1, n)) - 1] ?? 0;
const CHANGE_WICK: readonly EnemyKind[] = ['slime', 'bat', 'skeleton'];
const CHANGE_RAM: readonly EnemyKind[] = ['skeleton', 'slime', 'bat'];

/** The plan with this floor's Wicklings and Tomb Rams (own rng: the layout's rolls stay). The plan given is not changed. */
export function applyNewMobs(plan: FloorPlan, seed: number, n: number): FloorPlan {
  const rng = floorRng(seed ^ 0x3b2b0b, n + 2000);
  const rooms = plan.map.rooms;
  const roomOf = (e: Enemy): BlockRect | null => {
    const b = blockAt(e);
    return rooms.find((r) => b.c >= r.x && b.c < r.x + r.w && b.r >= r.y && b.r < r.y + r.h) ?? null;
  };
  const pool = plan.enemies.filter((e) => !e.mimic && (CHANGE_WICK.includes(e.kind) || CHANGE_RAM.includes(e.kind)));
  /** One enemy of the most wanted kind first (the list's order), among those that pass `ok`. */
  const take = (kinds: readonly EnemyKind[], ok: (e: Enemy) => boolean): Enemy | null => {
    for (const k of kinds) {
      const list = pool.filter((e) => e.kind === k && ok(e));
      if (list.length === 0) continue;
      const e = list[Math.floor(rng() * list.length)]!;
      pool.splice(pool.indexOf(e), 1);
      return e;
    }
    return null;
  };
  const changed = new Map<number, EnemyKind>();
  // The ram first: it needs a big room; a wickling fits anywhere.
  for (let i = 0; i < perFloor(NEW_MOBS_RAMS_PER_FLOOR, n); i++) {
    const e = take(CHANGE_RAM, (x) => {
      const room = roomOf(x);
      return !!room && Math.min(room.w, room.h) >= RAM_ROOM_MIN_BLOCKS;
    });
    if (e) changed.set(e.id, 'tomb_ram');
  }
  for (let i = 0; i < perFloor(NEW_MOBS_WICKLINGS_PER_FLOOR, n); i++) {
    const e = take(CHANGE_WICK, () => true);
    if (e) changed.set(e.id, 'wickling');
  }
  const enemies = plan.enemies.map((e) => {
    const kind = changed.get(e.id);
    return kind ? makeEnemy(e.id, kind, n, e.x, e.y) : e;
  });
  return { ...plan, enemies };
}

export interface NewMobHooks {
  /** The hit lands (armor, skills, the death screen's name). */
  hurt: (raw: number, by: string, enemyId: number) => void;
  /** The usual chase toward the player (step.ts); called when this file does not move the enemy itself. */
  chase: () => void;
}

/** One tick of a Wickling or a Tomb Ram. */
export function newMobTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng, h: NewMobHooks): void {
  if (e.kind === 'wickling') wicklingTick(r, e, rng, h);
  else ramTick(r, e, grid, rng, h);
}

function wicklingTick(r: DungeonRun, e: Enemy, rng: Rng, h: NewMobHooks): void {
  const p = r.player;
  if (e.windupMs > 0) {
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs > 0) return;
    // The burst: it is gone, whatever it hit.
    const near = dist(e, p) <= wicklingBurstPx(e); // C-C: a Tallow Elder's burst reaches further
    const safe = near && isDodgeSafe(p, r.timeMs);
    r.enemies = r.enemies.filter((x) => x.id !== e.id);
    if (p.targetEnemyId === e.id) {
      p.targetEnemyId = null;
      p.pendingHit = false;
      p.attackHold = false;
    }
    if (safe) r.events.push({ t: 'dodged', enemyId: e.id });
    else if (near) h.hurt(elderHit(e, rngInt(rng, ENEMIES.wickling.hitMin, ENEMIES.wickling.hitMax)), 'wickling', e.id);
    r.events.push({ t: 'burst', enemyId: e.id, x: e.x, y: e.y, hit: near && !safe });
    return;
  }
  if (dist(e, p) <= ATTACK_REACH) {
    e.windupMs = enemyWindupOf('wickling', p.skill);
    e.path = [];
    r.events.push({ t: 'windup', enemyId: e.id, ms: e.windupMs });
    return;
  }
  h.chase();
}

function ramTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng, h: NewMobHooks): void {
  const p = r.player;
  const stats = ENEMIES.tomb_ram;
  if ((e.dazedMs ?? 0) > 0) {
    e.dazedMs = Math.max(0, (e.dazedMs ?? 0) - TICK);
    return;
  }
  if (e.charge && e.aim) {
    // The charge: small sub-steps so a fast ram never jumps over the player; the end point was found at the start (rayEnd).
    const run = Math.min(e.charge.leftPx, (RAM_CHARGE_SPEED_PX_S * TICK) / 1000);
    let hitNow = e.charge.hit;
    const ax = e.x;
    const ay = e.y;
    e.x += e.aim.dx * run;
    e.y += e.aim.dy * run;
    if (!hitNow && distToSegment(p, ax, ay, e.x, e.y) <= RAM_HIT_PX) {
      hitNow = true;
      if (isDodgeSafe(p, r.timeMs)) r.events.push({ t: 'dodged', enemyId: e.id });
      else h.hurt(elderHit(e, rngInt(rng, stats.hitMin, stats.hitMax)), 'tomb_ram', e.id); // C-C: an elder hits one harder
    }
    const left = e.charge.leftPx - run;
    if (left > 0.01) {
      e.charge = { ...e.charge, leftPx: left, hit: hitNow };
      return;
    }
    const wall = e.charge.wall;
    delete e.charge;
    delete e.aim;
    e.cooldownMs = stats.attackEveryMs;
    if (wall) {
      e.dazedMs = RAM_DAZE_MS;
      r.events.push({ t: 'dazed', enemyId: e.id, ms: RAM_DAZE_MS });
    }
    return;
  }
  if (e.windupMs > 0 && e.aim) {
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs > 0) return;
    const max = ramChargeMaxPx(e); // C-C: a Barrow Elder's charge runs longer
    const end = rayEnd(grid, e, e.aim.dx, e.aim.dy, max);
    const free = dist(e, end);
    const wall = free < max - 1;
    e.charge = { leftPx: wall ? Math.max(0, free - RAM_WALL_STOP_PX) : free, wall, hit: false };
    r.events.push({ t: 'charge', enemyId: e.id });
    return;
  }
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  const d = dist(e, p);
  if (e.cooldownMs === 0 && d <= RAM_CHARGE_RANGE_PX && d > 0.5 && lineOfSight(grid, e, p)) {
    // The lane is locked now: step out of it.
    e.aim = { dx: (p.x - e.x) / d, dy: (p.y - e.y) / d };
    e.windupMs = enemyWindupOf('tomb_ram', p.skill);
    e.path = [];
    r.events.push({ t: 'windup', enemyId: e.id, ms: e.windupMs });
    return;
  }
  h.chase();
}

/** The red lane of a pawing or charging Tomb Ram (from it to where the charge stops), or null. For drawing. */
export function ramLaneOf(e: Pick<Enemy, 'kind' | 'x' | 'y' | 'aim' | 'windupMs' | 'charge' | 'elder'>, grid: NavGrid): { x1: number; y1: number; x2: number; y2: number } | null {
  if (e.kind !== 'tomb_ram' || !e.aim || (e.windupMs <= 0 && !e.charge)) return null;
  const end = e.charge ? { x: e.x + e.aim.dx * e.charge.leftPx, y: e.y + e.aim.dy * e.charge.leftPx } : rayEnd(grid, e, e.aim.dx, e.aim.dy, ramChargeMaxPx(e));
  return { x1: e.x, y1: e.y, x2: end.x, y2: end.y };
}
