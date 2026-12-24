// Q9 DODGE + Q10 ATTACK BUTTON (owner 1 Dec, PLAN-CONTROLS-MOBS A6): pure helpers used by step.ts, crypt and dig mine alike.
// - DODGE: a roll of DODGE_DIST_PX over DODGE_ROLL_MS in a straight line (it stops at a wall); while DODGE_SAFE_MS from its start runs no
//   enemy hit lands ('dodged'). Times are exact (the input's run time), the roll is spread over the 100 ms ticks it overlaps, so the
//   same inputs give the same run. One roll per DODGE_COOLDOWN_MS (from the start). No walking or hitting during the roll.
// - ATTACK: the button picks the enemy given, else the nearest within ATTACK_AUTO_REACH; it is one hit (the click_enemy rule: walk
//   in to PLAYER_ATTACK_REACH, one hit if the cooldown is ready). HOLD repeats at the weapon cooldown, exact (not rounded to ticks),
//   until attack_release, a walk, or the target's death.

import { ACTION_CONE_DEG, ACTION_USE_REACH, ATTACK_AUTO_REACH, DODGE_COOLDOWN_MS, DODGE_DIST_PX, DODGE_ROLL_MS, DODGE_SAFE_MS, DUNGEON_TICK_MS } from '../config.ts';
import { cellAt, isCellFree, type NavGrid } from '../nav.ts';
import type { Point } from '../types.ts';
import { blockCenter, isFloorBlock } from './grid.ts';
import { type GroundPouch, pouchInReach } from './minePouch.ts';
import type { Chest, DungeonRun, Enemy, RunPlayer } from './run.ts';

const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** A foe the attack button may pick and a blow may hit: alive, not hidden (a mite that is still a rock, a worm under the floor), not the harmless beetle. */
export function isFoe(e: Pick<Enemy, 'hp' | 'kind' | 'hid'>): boolean {
  return e.hp > 0 && !e.hid && e.kind !== 'glint_beetle';
}

/** True while a roll is going at run time `now` (ms). */
export function isRolling(p: Pick<RunPlayer, 'roll'>, now: number): boolean {
  return !!p.roll && now < p.roll.at + DODGE_ROLL_MS;
}

/** True when an enemy hit landing at run time `t` falls inside the roll's safe window. */
export function isDodgeSafe(p: Pick<RunPlayer, 'roll'>, t: number): boolean {
  return !!p.roll && t >= p.roll.at && t < p.roll.at + DODGE_SAFE_MS;
}

/** True when a dodge may start at run time `now`. */
export function canDodge(p: Pick<RunPlayer, 'dodgeReadyAt'>, now: number): boolean {
  return now >= (p.dodgeReadyAt ?? 0);
}

/** 0 (just rolled) to 1 (ready) for the client's button ring. */
export function dodgeReadyProgress(p: Pick<RunPlayer, 'dodgeReadyAt' | 'dodgeCooldownMs'>, now: number): number {
  const left = (p.dodgeReadyAt ?? 0) - now;
  return left <= 0 ? 1 : Math.max(0, 1 - left / (p.dodgeCooldownMs ?? DODGE_COOLDOWN_MS)); // D23 'swift_roll'
}

/** The roll's unit direction: the one asked for, else along the walk, else away from the nearest enemy (a winding-up one first), else down. */
export function dodgeDirection(r: Pick<DungeonRun, 'player' | 'enemies'>, dx = 0, dy = 0): Point {
  const unit = (x: number, y: number): Point | null => {
    const l = Math.hypot(x, y);
    return l > 1e-6 ? { x: x / l, y: y / l } : null;
  };
  const p = r.player;
  const asked = unit(dx, dy);
  if (asked) return asked;
  const next = p.path[0];
  const walk = next ? unit(next.x - p.x, next.y - p.y) : null;
  if (walk) return walk;
  const near = r.enemies.filter(isFoe).sort((a, b) => Number(b.windupMs > 0) - Number(a.windupMs > 0) || dist(a, p) - dist(b, p))[0];
  const away = near ? unit(p.x - near.x, p.y - near.y) : null;
  return away ?? { x: 0, y: 1 };
}

/** Starts a roll at run time `now` (false = still on cooldown). Clears the walk and a waiting hit; a held attack stays held. */
export function startDodge(r: DungeonRun, now: number, dx?: number, dy?: number): boolean {
  const p = r.player;
  if (!canDodge(p, now)) return false;
  const d = dodgeDirection(r, dx, dy);
  p.roll = { at: now, dx: d.x, dy: d.y };
  p.dodgeReadyAt = now + (p.dodgeCooldownMs ?? DODGE_COOLDOWN_MS); // D23 'swift_roll'
  p.path = [];
  p.pendingHit = false;
  if (!p.attackHold) p.targetEnemyId = null;
  p.targetRockId = null;
  p.pendingSwing = false;
  p.targetDig = null;
  p.pendingDig = false;
  r.events.push({ t: 'dodge', dx: d.x, dy: d.y });
  return true;
}

/** Moves the player by `len` px along (dx, dy), in small steps, stopping before a blocked cell (slides along one axis when it can). */
export function slide(p: Point, dx: number, dy: number, len: number, grid: NavGrid): void {
  const STEP = 2;
  let left = len;
  const free = (x: number, y: number): boolean => {
    const c = cellAt(grid, { x, y });
    return isCellFree(grid, c.c, c.r);
  };
  while (left > 1e-9) {
    const s = Math.min(STEP, left);
    left -= s;
    const nx = p.x + dx * s;
    const ny = p.y + dy * s;
    if (free(nx, ny)) {
      p.x = nx;
      p.y = ny;
    } else if (dx !== 0 && free(nx, p.y)) p.x = nx;
    else if (dy !== 0 && free(p.x, ny)) p.y = ny;
    else return;
  }
}

/**
 * The roll's part of the tick ending at run time `now`: the share of DODGE_DIST_PX for the time of the roll inside (now - TICK, now].
 * Returns true while the player is rolling in this tick (the caller skips walking and hitting). Ends the roll once it is over.
 */
export function rollTick(r: DungeonRun, now: number, grid: NavGrid): boolean {
  const p = r.player;
  const roll = p.roll;
  if (!roll) return false;
  const from = Math.max(roll.at, now - DUNGEON_TICK_MS);
  const to = Math.min(roll.at + DODGE_ROLL_MS, now);
  if (to > from) slide(p, roll.dx, roll.dy, (DODGE_DIST_PX * (to - from)) / DODGE_ROLL_MS, grid);
  // The roll's state stays until its safe window is over too (enemy hits later in this tick check it).
  if (now >= roll.at + Math.max(DODGE_ROLL_MS, DODGE_SAFE_MS)) p.roll = null;
  return to > from;
}

/** TWO THUMBS ACTION: the target the button keeps (enemy id) until run time `until` (ms). */
export interface ActionKeep {
  id: number;
  until: number;
}

/**
 * TWO THUMBS ACTION target (PLAN-PHONE-CONTROLS-RUNS): among the enemies within `reach` px, the kept one while run time `now` < keep.until,
 * else the nearest inside the ACTION_CONE_DEG cone around `facing` (any length; zero = no cone), else the nearest. null = none in reach.
 * Ties go to the lower id (deterministic). The client sends the id with the 'attack' input; the ring uses ACTION_RING_PX as reach.
 */
export function actionTarget(r: Pick<DungeonRun, 'player' | 'enemies'>, facing: Point, now: number, keep: ActionKeep | null = null, reach = ATTACK_AUTO_REACH): Enemy | null {
  const p = r.player;
  const near = r.enemies.filter((e) => isFoe(e) && dist(e, p) <= reach);
  if (near.length === 0) return null;
  if (keep && now < keep.until) {
    const kept = near.find((e) => e.id === keep.id);
    if (kept) return kept;
  }
  const fl = Math.hypot(facing.x, facing.y);
  const cosHalf = Math.cos(((ACTION_CONE_DEG / 2) * Math.PI) / 180);
  const inCone = (e: Enemy): boolean => {
    const d = dist(e, p);
    if (fl < 1e-6 || d < 1e-6) return true;
    return ((e.x - p.x) * facing.x + (e.y - p.y) * facing.y) / (d * fl) >= cosHalf - 1e-9;
  };
  const best = (list: Enemy[]): Enemy | null =>
    list.reduce<Enemy | null>((b, e) => (!b || dist(e, p) < dist(b, p) || (dist(e, p) === dist(b, p) && e.id < b.id) ? e : b), null);
  return best(near.filter(inCone)) ?? best(near);
}

/** What ACTION 'Use' reaches: an unopened chest within ACTION_USE_REACH (the nearest), else a closed pouch (minePouch.ts), else the open exit (ladder / stairs) within it. */
export type UseTarget = { kind: 'chest'; chest: Chest } | { kind: 'pouch'; pouch: GroundPouch } | { kind: 'exit' } | null;

export function useTarget(r: Pick<DungeonRun, 'player' | 'chests' | 'map' | 'pouches'>): UseTarget {
  const p = r.player;
  let chest: Chest | null = null;
  for (const c of r.chests) {
    if (c.opened || dist(c, p) > ACTION_USE_REACH) continue;
    if (!chest || dist(c, p) < dist(chest, p)) chest = c;
  }
  if (chest) return { kind: 'chest', chest };
  const pouch = pouchInReach(r);
  if (pouch) return { kind: 'pouch', pouch };
  const ex = r.map.exit;
  if (isFloorBlock(r.map, ex.c, ex.r) && dist(blockCenter(ex.c, ex.r), p) <= ACTION_USE_REACH) return { kind: 'exit' };
  return null;
}

/** What the ACTION button means now (its label): an enemy within ATTACK_AUTO_REACH first, then Use (chest), then Down (the exit). */
export type ActionMeaning = 'attack' | 'use' | 'down' | 'none';

export function actionMeaning(r: Pick<DungeonRun, 'player' | 'enemies' | 'chests' | 'map' | 'pouches'>): ActionMeaning {
  if (r.enemies.some((e) => isFoe(e) && dist(e, r.player) <= ATTACK_AUTO_REACH)) return 'attack';
  const u = useTarget(r);
  return u === null ? 'none' : u.kind === 'exit' ? 'down' : 'use';
}

/** The attack button's target: enemy `id` when it is there, else the nearest within ATTACK_AUTO_REACH (null = none). */
export function attackTarget(r: Pick<DungeonRun, 'player' | 'enemies'>, id?: number): Enemy | null {
  if (id !== undefined) {
    const e = r.enemies.find((x) => x.id === id);
    if (e && isFoe(e)) return e;
  }
  let best: Enemy | null = null;
  for (const e of r.enemies) {
    if (!isFoe(e)) continue;
    const d = dist(e, r.player);
    if (d <= ATTACK_AUTO_REACH && (!best || d < dist(best, r.player))) best = e;
  }
  return best;
}
