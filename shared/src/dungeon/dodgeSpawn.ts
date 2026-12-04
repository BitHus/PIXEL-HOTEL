// L7 DODGE ENEMIES: what a floor gets when the run was started with the flag (config/dodge.ts). Pure: the floor's plan comes from
// the usual layout (its rng untouched), then THIS file's own rng turns a few of its enemies into Ash Bowmen and Laser Sentinels and
// gives one plain room the wall eyes of a laser room (shared/data/dungeonRooms.json laserRooms). Same seed and floor = same result.
// No enemy is added (the kill count of a floor stays), the boss and the Twin Ooze are never changed.

import { DODGE_BOWMEN_PER_FLOOR, DODGE_ENEMIES_ENABLED, DODGE_LASER_ROOM_FROM_FLOOR, DODGE_SENTINELS_PER_FLOOR, DUNGEON_BLOCK, type EnemyKind } from '../config.ts';
import roomData from '../../data/dungeonRooms.json';
import { blockAt, dungeonNavGrid } from './grid.ts';
import { floorRng, makeEnemy, type FloorPlan } from './layoutCommon.ts';
import { rayEnd } from './ranged.ts';
import type { BeamEmitter, BlockRect, Enemy } from './run.ts';

/** The flag of ONE page (the carnivalOnOf pattern): `?dodge=1` on, `?dodge=0` off, anything else = the config value. */
export function dodgeEnemiesOnOf(query: string | null, flag: boolean = DODGE_ENEMIES_ENABLED): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag;
}

/** A laser room as data: which room templates it fits, where its beams lie and their rhythm. */
export interface LaserRoomTemplate {
  id: string;
  /** Room template ids it may dress (their masks must be all floor). */
  fits: string[];
  minW: number;
  minH: number;
  /** Beams lie along rows: the first at room row `first`, then every `every` rows, at most maxBeams. */
  first: number;
  every: number;
  maxBeams: number;
  /** Columns at the far side no beam reaches: the SAFE LANE (always walkable without timing). */
  safeLane: number;
  /** Each beam: every periodMs, the next one staggerMs later; warnMs of warning line, fireMs of beam, damage before armor. */
  periodMs: number;
  staggerMs: number;
  warnMs: number;
  fireMs: number;
  damage: number;
}

export const LASER_ROOMS: readonly LaserRoomTemplate[] = (roomData as { laserRooms?: LaserRoomTemplate[] }).laserRooms ?? [];

const KINDS_TO_CHANGE: readonly EnemyKind[] = ['slime', 'skeleton', 'bat'];
const perFloor = (list: readonly number[], n: number): number => list[Math.min(list.length, Math.max(1, n)) - 1] ?? 0;

/** The wall eyes of laser room `t` in `room` (px lines along rows, from the room's left edge to the safe lane). */
export function laserRoomEmitters(t: LaserRoomTemplate, room: BlockRect, firstId = 1): BeamEmitter[] {
  const out: BeamEmitter[] = [];
  const B = DUNGEON_BLOCK;
  for (let i = 0; i < t.maxBeams; i++) {
    const row = t.first + i * t.every;
    if (row >= room.h) break;
    out.push({
      id: firstId + i,
      x1: room.x * B,
      y1: (room.y + row + 0.5) * B,
      x2: (room.x + room.w - t.safeLane) * B,
      y2: (room.y + row + 0.5) * B,
      periodMs: t.periodMs,
      offsetMs: i * t.staggerMs,
      warnMs: t.warnMs,
      fireMs: t.fireMs,
      damage: t.damage,
    });
  }
  return out;
}

/** The plan with its L7 changes, and the floor's laser room eyes (none = no room fits). The plan given is not changed. */
export function applyDodge(plan: FloorPlan, seed: number, n: number): { plan: FloorPlan; emitters: BeamEmitter[] } {
  const rng = floorRng(seed ^ 0x0d0d6e, n + 1000);
  const rooms = plan.map.rooms;
  const roomOf = (e: Enemy): BlockRect | null => {
    const b = blockAt(e);
    return rooms.find((r) => b.c >= r.x && b.c < r.x + r.w && b.r >= r.y && b.r < r.y + r.h) ?? null;
  };
  const pool = plan.enemies.filter((e) => !e.mimic && KINDS_TO_CHANGE.includes(e.kind));
  const take = (ok: (e: Enemy) => boolean): Enemy | null => {
    const list = pool.filter(ok);
    if (list.length === 0) return null;
    const e = list[Math.floor(rng() * list.length)]!;
    pool.splice(pool.indexOf(e), 1);
    return e;
  };
  const changed = new Map<number, EnemyKind>();
  for (let i = 0; i < perFloor(DODGE_BOWMEN_PER_FLOOR, n); i++) {
    const e = take(() => true);
    if (e) changed.set(e.id, 'ash_bowman');
  }
  // A sentinel only in a real room (never in a corridor: its beam would fill the whole way).
  for (let i = 0; i < perFloor(DODGE_SENTINELS_PER_FLOOR, n); i++) {
    const e = take((x) => {
      const room = roomOf(x);
      return !!room && Math.min(room.w, room.h) >= 4;
    });
    if (e) changed.set(e.id, 'laser_sentinel');
  }
  const enemies = plan.enemies.map((e) => {
    const kind = changed.get(e.id);
    return kind ? makeEnemy(e.id, kind, n, e.x, e.y) : e;
  });

  // One laser room: a plain all-floor room that is not the spawn room and not the boss's arena.
  let emitters: BeamEmitter[] = [];
  const t = LASER_ROOMS[0];
  if (t && n >= DODGE_LASER_ROOM_FROM_FLOOR) {
    const info = plan.map.roomInfo ?? [];
    const fit = rooms.map((_, i) => i).filter((i) => i > 0 && t.fits.includes(info[i]?.template ?? '') && info[i]?.theme !== 'arena' && rooms[i]!.w >= t.minW && rooms[i]!.h >= t.minH);
    if (fit.length > 0) {
      const room = rooms[fit[Math.floor(rng() * fit.length)]!]!;
      // A solid prop or a wall on the line stops the beam there (a beam never passes walls).
      const grid = dungeonNavGrid(plan.map);
      emitters = laserRoomEmitters(t, room)
        .map((em) => {
          const end = rayEnd(grid, { x: em.x1 + 1, y: em.y1 }, 1, 0, em.x2 - em.x1 - 1);
          return { ...em, x2: end.x };
        })
        .filter((em) => em.x2 - em.x1 >= DUNGEON_BLOCK * 2);
    }
  }
  return { plan: { ...plan, enemies }, emitters };
}
