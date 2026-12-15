// D11 CRYPT 2 (owner F16 b "the crypt fight feels empty", LF18 "a fair first second"; docs/ROADMAP.md D11). Pure, NO rng: every
// choice is a hash of the run seed, the floor and the block (cryptLife.ts lifeHash with its own salt), so the layout's and the fight's
// rolls never shift and a seeded run replays the same. Only for a crypt run started with CRYPT_LIFE_ENABLED (run.life).
// The floor's enemies are MOVED, never added or removed: the same kinds, count, xp, drops and gold as the layout gave.
// - SPAWN SAFE: no enemy (but the Bone King and a mimic, which stand where they belong) starts within CRYPT_SPAWN_SAFE_BLOCKS of the
//   spawn / arrival stairs, so the first seconds of a floor are never a hit out of the dark.
// - SPREAD: about a third of the fight rooms of a layout had no enemy while others had two. A fight room (not the spawn room, not a
//   calm room, not the Bone King's arena) with none takes one from a room with two or more, so most rooms hold a fight.

import { CRYPT_SPAWN_SAFE_BLOCKS, CRYPT_SPREAD_ENABLED, DUNGEON_BLOCK } from '../config.ts';
import type { Point } from '../types.ts';
import { lifeHash } from './cryptLife.ts';
import type { FloorPlan } from './layoutCommon.ts';
import type { BlockRect, Enemy } from './run.ts';
import { getTheme } from './themes.ts';

const U = DUNGEON_BLOCK;
/** lifeHash salt of this file (the breakables use the plain floor number). */
const SALT = 7001;

interface Cell {
  c: number;
  r: number;
}

const cellOf = (p: Point): Cell => ({ c: Math.floor(p.x / U), r: Math.floor(p.y / U) });
const cheb = (a: Cell, b: Cell): number => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));
const inRect = (p: Cell, rc: BlockRect): boolean => p.c >= rc.x && p.c < rc.x + rc.w && p.r >= rc.y && p.r < rc.y + rc.h;

/** True for an enemy this file never moves (it stands where it belongs: the boss in its arena, a mimic as a chest). */
export function fixedEnemy(e: Pick<Enemy, 'kind' | 'mimic'>): boolean {
  return e.kind === 'bone_king' || e.mimic;
}

function calmRoom(theme: string | undefined): boolean {
  if (!theme) return false;
  try {
    return getTheme(theme).enemies === 'none';
  } catch {
    return false;
  }
}

/**
 * The floor with its enemies moved for a fair start and an even spread (see the file head). Same map, chests and rocks; the enemy list
 * keeps its order, ids, kinds and stats, only x / y change. Pure and deterministic.
 */
export function spreadFight(plan: FloorPlan, seed: number, floor: number): FloorPlan {
  const map = plan.map;
  const cols = map.cols;
  const spawn = cellOf(map.spawn);
  const key = (c: Cell): number => c.r * cols + c.c;
  const isFloor = (c: Cell): boolean => c.c >= 0 && c.r >= 0 && c.c < cols && c.r < map.rows && map.blocks[c.r * cols + c.c] === 'floor';
  const blocked = new Set<number>([key(spawn), key(map.exit)]);
  for (const d of map.decor ?? []) blocked.add(d.r * cols + d.c);
  for (const b of map.chestBlocks ?? []) blocked.add(key(b));
  for (const ch of plan.chests) blocked.add(key(cellOf(ch)));
  const enemies = plan.enemies.map((e) => ({ ...e }));
  const taken = new Set<number>(enemies.map((e) => key(cellOf(e))));
  const roomOf = (p: Cell): number => map.rooms.findIndex((rc) => inRect(p, rc));
  const boss = new Set(enemies.filter((e) => e.kind === 'bone_king').map((e) => roomOf(cellOf(e))));
  const fightRoom = (i: number): boolean => i > 0 && !boss.has(i) && !calmRoom(map.roomInfo?.[i]?.theme);
  // A free block of room i, far enough from the spawn, the first by this floor's hash (same floor = same block).
  const spotIn = (i: number): Cell | null => {
    const rc = map.rooms[i];
    if (!rc) return null;
    let best: Cell | null = null;
    let bestH = Infinity;
    for (let r = rc.y; r < rc.y + rc.h; r++) {
      for (let c = rc.x; c < rc.x + rc.w; c++) {
        const p = { c, r };
        if (!isFloor(p) || blocked.has(key(p)) || taken.has(key(p)) || cheb(p, spawn) < CRYPT_SPAWN_SAFE_BLOCKS) continue;
        const h = lifeHash(seed, floor + SALT, c, r);
        if (h < bestH) {
          bestH = h;
          best = p;
        }
      }
    }
    return best;
  };
  const countIn = (i: number): number => enemies.filter((e) => roomOf(cellOf(e)) === i).length;
  const moveTo = (e: Enemy, p: Cell): void => {
    taken.delete(key(cellOf(e)));
    taken.add(key(p));
    e.x = (p.c + 0.5) * U;
    e.y = (p.r + 0.5) * U;
  };
  const byHash = (xs: number[], salt: number): number[] => [...xs].sort((a, b) => lifeHash(seed, floor + SALT, a, salt) - lifeHash(seed, floor + SALT, b, salt) || a - b);
  const rooms = map.rooms.map((_, i) => i);

  // 1. SPAWN SAFE: an enemy too near the spawn goes to an empty fight room, else its own room, else the fight room with the fewest.
  for (const e of enemies) {
    if (fixedEnemy(e) || cheb(cellOf(e), spawn) >= CRYPT_SPAWN_SAFE_BLOCKS) continue;
    const own = roomOf(cellOf(e));
    const empty = byHash(rooms.filter((i) => fightRoom(i) && countIn(i) === 0), 1);
    const fewest = byHash(rooms.filter(fightRoom), 2).sort((a, b) => countIn(a) - countIn(b));
    for (const i of [...empty, ...(own > 0 ? [own] : []), ...fewest]) {
      const p = spotIn(i);
      if (p) {
        moveTo(e, p);
        break;
      }
    }
  }

  // 2. SPREAD: an empty fight room takes one enemy from the fullest room with two or more (never a fixed one).
  if (CRYPT_SPREAD_ENABLED) {
    for (let guard = 0; guard < enemies.length; guard++) {
      const empty = byHash(rooms.filter((i) => fightRoom(i) && countIn(i) === 0), 3);
      const donors = byHash(rooms.filter((i) => i > 0 && !boss.has(i) && countIn(i) >= 2), 4).sort((a, b) => countIn(b) - countIn(a));
      let moved = false;
      for (const to of empty) {
        const p = spotIn(to);
        if (!p) continue;
        for (const from of donors) {
          const mover = enemies.find((e) => !fixedEnemy(e) && roomOf(cellOf(e)) === from);
          if (!mover) continue;
          moveTo(mover, p);
          moved = true;
          break;
        }
        if (moved) break;
      }
      if (!moved) break;
    }
  }
  return { ...plan, enemies };
}
