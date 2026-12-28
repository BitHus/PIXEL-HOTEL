// L7 DODGE ENEMIES (owner 3 Dec; config/dodge.ts): the pure projectile and beam rules, run by step.ts in its 100 ms ticks. Only a run
// started with the flag has run.dodge and these enemy kinds, so a run without them never reaches this file.
// - ASH BOWMAN: keeps BOWMAN_KEEP_MIN..MAX px from the player (backs off, never through a wall), and with a free line within
//   BOWMAN_SHOOT_RANGE_PX it AIMS for its wind-up (Enemy.aim = the line on the floor; it follows the player until the last
//   BOWMAN_LOCK_MS, then stays: 'aim_lock'), then one arrow leaves along that line. Nearer than BOWMAN_CLOSE_PX it never aims.
// - ARROW (Shot): flies straight at ARROW_SPEED_PX_S; a wall or solid prop ends it (never through a wall); within ARROW_HIT_PX of the
//   player it hits once, unless the roll's safe window is on (isDodgeSafe): then it passes through and can never hit ('dodged').
// - LASER SENTINEL: never moves. With a free line to the player within SENTINEL_RANGE_PX it charges its wind-up with a thin warning
//   line along its ROW or COLUMN (the side the player is on most), then the beam burns BEAM_FIRE_MS. Killing it cuts the beam.
// - BEAM: a line from warnAt, it hurts from fireAt to endAt whoever stands within BEAM_HALF_PX of it, at most once per firing; the
//   roll's safe window counts as that once ('dodged'). Laser room eyes (BeamEmitter) fire the same beams on a rhythm from the clock.
// - Every tell (aim line, warning line) lasts at least its wind-up before any damage; run.dodge.slow makes them TELEGRAPH_SLOW_MULT longer.
// C-C 19 Dec D ELDERS (elders.ts): a Cinder Elder (bowman) hits one harder and rests shorter after a shot; a Watcher Elder (sentinel)
// hits one harder and its beam (and warning line) reaches further. Wind-ups (the tells) stay the kind's own.
// No rng but the damage rolls (when the arrow leaves / the charge starts), so the same run, inputs and rng give the same run.

import {
  ARROW_HIT_PX, ARROW_RANGE_PX, ARROW_SPEED_PX_S, BEAM_FIRE_MS, BEAM_HALF_PX, BOWMAN_CLOSE_PX, BOWMAN_KEEP_MAX_PX, BOWMAN_KEEP_MIN_PX,
  BOWMAN_LOCK_MS, BOWMAN_SHOOT_RANGE_PX, DUNGEON_TICK_MS, ENEMIES, ENEMY_CHASE_RANGE, ENEMY_REPATH_MS, LASER_ROOM_WAKE_PX,
  SENTINEL_RANGE_PX, TELEGRAPH_SLOW_MULT, type EnemyKind,
} from '../config.ts';
import { cellAt, findPath, isCellFree, lineOfSight, type NavGrid } from '../nav.ts';
import { rngInt } from '../rng.ts';
import { enemyWindupOf } from '../skillRules.ts';
import type { Point, Rng } from '../types.ts';
import { isDodgeSafe } from './combat.ts';
import { elderHit, elderRestMs, sentinelBeamPx } from './elders.ts';
import type { Beam, DodgeState, DungeonRun, Enemy } from './run.ts';

const TICK = DUNGEON_TICK_MS;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The enemy kinds this file moves (step.ts hands them over). */
export function isRangedKind(kind: EnemyKind): boolean {
  return kind === 'ash_bowman' || kind === 'laser_sentinel';
}

/** Who hurts from a distance: the kinds this file moves, and the Ink Spirit (foeMoves.ts moves that one). For who may stand together. */
export function shootsFromAfar(kind: EnemyKind): boolean {
  return isRangedKind(kind) || kind === 'ink_spirit';
}

export function newDodgeState(slow = false): DodgeState {
  return { shots: [], beams: [], emitters: [], nextId: 1, ...(slow ? { slow: true } : {}) };
}

/** The run's dodge state; a run that has a ranged enemy but no state (a hand-made or damaged save) gets an empty one. */
function stateOf(r: DungeonRun): DodgeState {
  if (!r.dodge) r.dodge = newDodgeState();
  return r.dodge;
}

/** A tell's length in this run: `ms`, or TELEGRAPH_SLOW_MULT times longer with the 'slower telegraphs' option. */
export function tellMs(r: Pick<DungeonRun, 'dodge'>, ms: number): number {
  return r.dodge?.slow ? Math.round((ms * TELEGRAPH_SLOW_MULT) / TICK) * TICK : ms;
}

/** The whole aim / charge time of a ranged enemy in this run (its kind's wind-up + the player's Parry, then the slow option). */
export function rangedWindupOf(r: Pick<DungeonRun, 'dodge' | 'player'>, kind: EnemyKind): number {
  return tellMs(r, enemyWindupOf(kind, r.player.skill));
}

const freeAt = (grid: NavGrid, x: number, y: number): boolean => {
  const c = cellAt(grid, { x, y });
  return isCellFree(grid, c.c, c.r);
};

/** The last free point of a ray from `from` along the unit direction (dx, dy), at most maxPx long: it stops before a wall or solid prop. */
export function rayEnd(grid: NavGrid, from: Point, dx: number, dy: number, maxPx: number): Point {
  const STEP = 2;
  let x = from.x;
  let y = from.y;
  for (let gone = 0; gone < maxPx; ) {
    const s = Math.min(STEP, maxPx - gone);
    if (!freeAt(grid, x + dx * s, y + dy * s)) break;
    x += dx * s;
    y += dy * s;
    gone += s;
  }
  return { x, y };
}

/** Distance from a point to the segment a-b (px). */
export function distToSegment(p: Point, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const l2 = vx * vx + vy * vy;
  const t = l2 <= 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / l2));
  return Math.hypot(p.x - (ax + vx * t), p.y - (ay + vy * t));
}

/** The floor line of an aiming bowman or charging sentinel (from the enemy to the first wall), or null when it is not aiming. For drawing. */
export function aimLineOf(r: Pick<DungeonRun, 'dodge'>, e: Pick<Enemy, 'x' | 'y' | 'aim' | 'windupMs' | 'kind' | 'elder'>, grid: NavGrid): { x1: number; y1: number; x2: number; y2: number } | null {
  if (!e.aim || e.windupMs <= 0) return null;
  const end = rayEnd(grid, e, e.aim.dx, e.aim.dy, e.kind === 'laser_sentinel' ? sentinelBeamPx(e) : ARROW_RANGE_PX);
  return { x1: e.x, y1: e.y, x2: end.x, y2: end.y };
}

/** 0 (the warning line just showed) to 1 (it burns) for a beam at run time `now`; burning = now >= fireAt. */
export function beamCharge(b: Pick<Beam, 'warnAt' | 'fireAt'>, now: number): number {
  return b.fireAt <= b.warnAt ? 1 : Math.max(0, Math.min(1, (now - b.warnAt) / (b.fireAt - b.warnAt)));
}

/** step.ts hurts the player with this (armor, Last stand, the death screen's name, the 'enemy_hit' event); `raw` = damage before armor. */
export type HurtFn = (raw: number, by: string, enemyId: number) => void;

/** One tick of a ranged enemy (instead of the melee enemyTick). */
export function rangedEnemyTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng): void {
  if (e.kind === 'laser_sentinel') sentinelTick(r, e, grid, rng);
  else bowmanTick(r, e, grid, rng);
}

function unitTo(from: Point, to: Point): { dx: number; dy: number } {
  const d = dist(from, to);
  return d > 1e-6 ? { dx: (to.x - from.x) / d, dy: (to.y - from.y) / d } : { dx: 0, dy: 1 };
}

function meet(r: DungeonRun, type: string, e: Enemy): void {
  if (!r.met.includes(type)) r.met.push(type);
  // BOOK ELDERS (19 Dec D): a Cinder / Watcher Elder that noticed the player is met (as step.ts noteElder; finishRun writes it).
  if (e.elder && !r.elderMet?.includes(e.kind)) r.elderMet = [...(r.elderMet ?? []), e.kind];
}

function bowmanTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng): void {
  const p = r.player;
  const stats = ENEMIES[e.kind];
  const dg = stateOf(r);
  if (e.windupMs > 0) {
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs > 0) {
      // The line follows the player, then stays for the last BOWMAN_LOCK_MS (also slower with the slow option).
      if (!e.aimLocked) {
        e.aim = unitTo(e, p);
        if (e.windupMs <= tellMs(r, BOWMAN_LOCK_MS)) {
          e.aimLocked = true;
          r.events.push({ t: 'aim_lock', enemyId: e.id });
        }
      }
      return;
    }
    const aim = e.aim ?? unitTo(e, p);
    const id = dg.nextId++;
    dg.shots.push({ id, ownerId: e.id, by: e.kind, x: e.x, y: e.y, dx: aim.dx, dy: aim.dy, speed: ARROW_SPEED_PX_S, damage: elderHit(e, rngInt(rng, stats.hitMin, stats.hitMax)), leftPx: ARROW_RANGE_PX });
    r.events.push({ t: 'shot', id, enemyId: e.id });
    delete e.aim;
    delete e.aimLocked;
    e.cooldownMs = elderRestMs(e);
    return;
  }
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  const d = dist(e, p);
  if (d > ENEMY_CHASE_RANGE) {
    e.path = [];
    return;
  }
  meet(r, 'skeleton', e);
  const sees = lineOfSight(grid, e, p);
  if (sees && e.cooldownMs === 0 && d >= BOWMAN_CLOSE_PX && d <= BOWMAN_SHOOT_RANGE_PX) {
    e.windupMs = rangedWindupOf(r, e.kind);
    e.aim = unitTo(e, p);
    delete e.aimLocked;
    e.path = [];
    r.events.push({ t: 'windup', enemyId: e.id, ms: e.windupMs });
    return;
  }
  const move = (stats.speed * TICK) / 1000;
  if (sees && d < BOWMAN_KEEP_MIN_PX) {
    // Back off: straight away, else along the wall (45 then 90 degrees to either side); cornered = it stands (weak up close).
    e.path = [];
    const away = unitTo(p, e);
    const a0 = Math.atan2(away.dy, away.dx);
    for (const turn of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2]) {
      const x = e.x + Math.cos(a0 + turn) * move;
      const y = e.y + Math.sin(a0 + turn) * move;
      if (!freeAt(grid, x, y)) continue;
      e.x = x;
      e.y = y;
      return;
    }
    return;
  }
  if (sees && d <= BOWMAN_KEEP_MAX_PX) {
    e.path = [];
    return;
  }
  if (sees) {
    e.path = [];
    const step = Math.min(move, d - BOWMAN_KEEP_MAX_PX);
    const to = unitTo(e, p);
    e.x += to.dx * step;
    e.y += to.dy * step;
    return;
  }
  e.repathMs -= TICK;
  if (e.path.length === 0 || e.repathMs <= 0) {
    e.path = findPath(grid, e, p)?.slice(1) ?? [];
    e.repathMs = ENEMY_REPATH_MS;
  }
  e.path = walkPath(e, e.path, move);
}

/** Moves a point along waypoints by up to `len` px; returns the waypoints left (as step.ts walk). */
function walkPath(pos: Point, path: Point[], len: number): Point[] {
  let left = len;
  let i = 0;
  while (i < path.length && left > 0) {
    const wp = path[i]!;
    const d = dist(pos, wp);
    if (d <= left) {
      pos.x = wp.x;
      pos.y = wp.y;
      left -= d;
      i++;
    } else {
      pos.x += ((wp.x - pos.x) / d) * left;
      pos.y += ((wp.y - pos.y) / d) * left;
      left = 0;
    }
  }
  return path.slice(i);
}

function sentinelTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng): void {
  const p = r.player;
  const stats = ENEMIES[e.kind];
  const dg = stateOf(r);
  if (e.windupMs > 0) {
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs === 0) {
      delete e.aim;
      e.cooldownMs = stats.attackEveryMs + BEAM_FIRE_MS;
    }
    return;
  }
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  if (dist(e, p) > SENTINEL_RANGE_PX || !lineOfSight(grid, e, p)) return;
  meet(r, 'skeleton', e);
  if (e.cooldownMs > 0) return;
  // Along its row or its column: the side the player is on most; if a wall is right there, the other axis.
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const row = { dx: dx >= 0 ? 1 : -1, dy: 0 };
  const col = { dx: 0, dy: dy >= 0 ? 1 : -1 };
  for (const dir of Math.abs(dx) >= Math.abs(dy) ? [row, col] : [col, row]) {
    const end = rayEnd(grid, e, dir.dx, dir.dy, sentinelBeamPx(e));
    if (dist(e, end) < 24) continue;
    const warn = rangedWindupOf(r, e.kind);
    const now = r.timeMs;
    const id = dg.nextId++;
    dg.beams.push({ id, ownerId: e.id, x1: e.x, y1: e.y, x2: end.x, y2: end.y, warnAt: now, fireAt: now + warn, endAt: now + warn + BEAM_FIRE_MS, damage: elderHit(e, rngInt(rng, stats.hitMin, stats.hitMax)) });
    e.windupMs = warn;
    e.aim = dir;
    r.events.push({ t: 'windup', enemyId: e.id, ms: warn });
    r.events.push({ t: 'beam_warn', id, ownerId: e.id, ms: warn });
    return;
  }
}

/** One tick of the laser room eyes, the beams and the arrows (after the enemies moved). */
export function tickDodge(r: DungeonRun, grid: NavGrid, hurt: HurtFn): void {
  const dg = r.dodge;
  if (!dg) return;
  const p = r.player;
  const now = r.timeMs;

  // Laser room eyes: a new beam on the eye's beat (from the run clock: no state), only while the player is near.
  for (const em of dg.emitters ?? []) {
    if (em.periodMs <= 0 || now < em.offsetMs || (now - em.offsetMs) % em.periodMs !== 0) continue;
    if (distToSegment(p, em.x1, em.y1, em.x2, em.y2) > LASER_ROOM_WAKE_PX || dg.beams.some((b) => b.ownerId === -em.id)) continue;
    const warn = tellMs(r, em.warnMs);
    const id = dg.nextId++;
    dg.beams.push({ id, ownerId: -em.id, x1: em.x1, y1: em.y1, x2: em.x2, y2: em.y2, warnAt: now, fireAt: now + warn, endAt: now + warn + em.fireMs, damage: em.damage });
    r.events.push({ t: 'beam_warn', id, ownerId: -em.id, ms: warn });
  }

  // Beams: cut when the sentinel died; burning from fireAt (announced once) to endAt; one hit at most.
  const beams: Beam[] = [];
  for (const b of dg.beams) {
    if (b.ownerId > 0 && !r.enemies.some((e) => e.id === b.ownerId)) {
      r.events.push({ t: 'beam_end', id: b.id, cut: true });
      continue;
    }
    if (now >= b.endAt) {
      r.events.push({ t: 'beam_end', id: b.id, cut: false });
      continue;
    }
    beams.push(b);
    if (now < b.fireAt) continue;
    if (now - TICK < b.fireAt) r.events.push({ t: 'beam_fire', id: b.id });
    if (b.hit || p.hp <= 0 || distToSegment(p, b.x1, b.y1, b.x2, b.y2) > BEAM_HALF_PX) continue;
    b.hit = true;
    if (isDodgeSafe(p, now)) r.events.push({ t: 'dodged', enemyId: b.ownerId });
    else hurt(b.damage, b.ownerId > 0 ? 'laser_sentinel' : 'laser', b.ownerId);
  }
  dg.beams = beams;

  // Arrows: small steps, so a wall is never jumped.
  const STEP = 2;
  dg.shots = dg.shots.filter((s) => {
    let left = (s.speed * TICK) / 1000;
    while (left > 1e-9) {
      const len = Math.min(STEP, left);
      left -= len;
      const x = s.x + s.dx * len;
      const y = s.y + s.dy * len;
      if (!freeAt(grid, x, y)) {
        r.events.push({ t: 'shot_end', id: s.id, why: 'wall' });
        return false;
      }
      s.x = x;
      s.y = y;
      s.leftPx -= len;
      if (!s.spent && p.hp > 0 && dist(p, s) <= ARROW_HIT_PX) {
        if (isDodgeSafe(p, now)) {
          s.spent = true;
          r.events.push({ t: 'dodged', enemyId: s.ownerId });
        } else {
          hurt(s.damage, s.by, s.ownerId);
          r.events.push({ t: 'shot_end', id: s.id, why: 'hit' });
          return false;
        }
      }
      if (s.leftPx <= 0) {
        r.events.push({ t: 'shot_end', id: s.id, why: 'range' });
        return false;
      }
    }
    return true;
  });
}

/** Going down the stairs: nothing of the old floor flies on; the new floor brings its own eyes. */
export function resetDodge(dg: DodgeState, emitters: DodgeState['emitters']): DodgeState {
  return { ...dg, shots: [], beams: [], emitters };
}
