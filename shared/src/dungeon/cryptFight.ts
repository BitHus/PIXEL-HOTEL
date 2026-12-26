// D11 CRYPT 2 (owner F16 b "the crypt fight feels empty", LF18 "a fair first second"; docs/ROADMAP.md D11). Pure, NO rng: every
// choice is a hash of the run seed, the floor and the block (cryptLife.ts lifeHash with its own salt), so the layout's and the fight's
// rolls never shift and a seeded run replays the same. Only for a crypt run started with CRYPT_LIFE_ENABLED (run.life).
// The floor's enemies are MOVED, never added or removed: the same kinds, count, xp, drops and gold as the layout gave.
// - SPAWN SAFE: no enemy (but the Bone King and a mimic, which stand where they belong) starts within CRYPT_SPAWN_SAFE_BLOCKS of the
//   spawn / arrival stairs, so the first seconds of a floor are never a hit out of the dark.
// - SPREAD: about a third of the fight rooms of a layout had no enemy while others had two. A fight room (not the spawn room, not a
//   calm room, not the Bone King's arena) with none takes one from a room with two or more, so most rooms hold a fight.

import { CRYPT_SPAWN_SAFE_BLOCKS, CRYPT_SPREAD_ENABLED, DUNGEON_BLOCK, PACK_MAX, PACK_MAX_FLOOR1, PACK_MIN, PACK_ROOM_MIN_BLOCKS, type DuoId } from '../config.ts';
import type { Point } from '../types.ts';
import { lifeHash } from './cryptLife.ts';
import type { FloorPlan } from './layoutCommon.ts';
import type { BlockRect, Enemy } from './run.ts';
import { getTheme } from './themes.ts';

const U = DUNGEON_BLOCK;
/** lifeHash salt of this file (the breakables use the plain floor number). */
const SALT = 7001;

type Cell = FloorCell;

const cellOf = (p: Point): Cell => ({ c: Math.floor(p.x / U), r: Math.floor(p.y / U) });
const cheb = (a: Cell, b: Cell): number => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));
const inRect = (p: Cell, rc: BlockRect): boolean => p.c >= rc.x && p.c < rc.x + rc.w && p.r >= rc.y && p.r < rc.y + rc.h;

/** True for an enemy this file never moves (it stands where it belongs: the boss in its arena, a mimic as a chest). */
export function fixedEnemy(e: Pick<Enemy, 'kind' | 'mimic'>): boolean {
  return e.kind === 'bone_king' || e.mimic;
}

export function calmRoom(theme: string | undefined): boolean {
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

/** C5: one pack of a floor: its room (index in map.rooms) and the ids of its enemies. */
export interface PackPlan {
  room: number;
  ids: number[];
  /** SET PAIRS (duos.ts): which pair this is, and for the bell pair the id of its Bell Keeper (the others sleep until the bell). */
  duo?: DuoId;
  bell?: number;
}

/** A cell of a floor (blocks). */
export interface FloorCell {
  c: number;
  r: number;
}

/** Where a pack may stand on this floor (packFight and duos.ts): never the spawn room, a calm room or the king's arena. */
export interface PackGround {
  key: (c: FloorCell) => number;
  roomOf: (p: FloorCell) => number;
  /** Every room with fights (index in map.rooms), and those of at least PACK_ROOM_MIN_BLOCKS a side, in map order. */
  fightRooms: number[];
  bigRooms: number[];
  /** The free blocks of a room (no prop, chest, spawn or exit, spawn safe, not in `taken`), the nearest to its middle first. */
  spotsIn: (i: number, taken: ReadonlySet<number>) => FloorCell[];
}

export function packGround(plan: FloorPlan, h: (a: number, b: number) => number): PackGround {
  const map = plan.map;
  const cols = map.cols;
  const spawn = cellOf(map.spawn);
  const key = (c: Cell): number => c.r * cols + c.c;
  const isFloor = (c: Cell): boolean => c.c >= 0 && c.r >= 0 && c.c < cols && c.r < map.rows && map.blocks[c.r * cols + c.c] === 'floor';
  const blocked = new Set<number>([key(spawn), key(map.exit)]);
  for (const d of map.decor ?? []) blocked.add(d.r * cols + d.c);
  for (const b of map.chestBlocks ?? []) blocked.add(key(b));
  for (const ch of plan.chests) blocked.add(key(cellOf(ch)));
  const roomOf = (p: Cell): number => map.rooms.findIndex((rc) => inRect(p, rc));
  const boss = new Set(plan.enemies.filter((e) => e.kind === 'bone_king').map((e) => roomOf(cellOf(e))));
  const spotsIn = (i: number, taken: ReadonlySet<number>): Cell[] => {
    const rc = map.rooms[i]!;
    const mid = { c: rc.x + (rc.w - 1) / 2, r: rc.y + (rc.h - 1) / 2 };
    const out: Cell[] = [];
    for (let r = rc.y; r < rc.y + rc.h; r++) {
      for (let c = rc.x; c < rc.x + rc.w; c++) {
        const p = { c, r };
        if (isFloor(p) && !blocked.has(key(p)) && !taken.has(key(p)) && cheb(p, spawn) >= CRYPT_SPAWN_SAFE_BLOCKS) out.push(p);
      }
    }
    return out.sort((a, b) => Math.hypot(a.c - mid.c, a.r - mid.r) - Math.hypot(b.c - mid.c, b.r - mid.r) || h(a.c, a.r) - h(b.c, b.r));
  };
  const fightRooms = map.rooms.map((_, i) => i).filter((i) => i > 0 && !boss.has(i) && !calmRoom(map.roomInfo?.[i]?.theme));
  const bigRooms = fightRooms.filter((i) => map.rooms[i]!.w >= PACK_ROOM_MIN_BLOCKS && map.rooms[i]!.h >= PACK_ROOM_MIN_BLOCKS);
  return { key, roomOf, fightRooms, bigRooms, spotsIn };
}

/** lifeHash salt of the packs (never the spread's). */
const PACK_SALT = 7107;

/**
 * C5 PACKS (fight2 life runs; call it AFTER spreadFight). The floor's movable enemies are gathered into packs of PACK_MIN to `max`
 * in about half of the fight rooms that are at least PACK_ROOM_MIN_BLOCKS a side; the other fight rooms end up calm (an enemy left
 * over stays where it stood). At most two of a kind per pack while there is a choice. Enemies are MOVED, never added: same ids,
 * kinds, count, xp and drops. Never in the spawn room, a calm room or the king's arena; never within CRYPT_SPAWN_SAFE_BLOCKS of the
 * spawn. Pure, no rng (hashes of seed, floor and block). No room that fits = no packs (the spread stays).
 */
export function packFight(plan: FloorPlan, seed: number, floor: number): { plan: FloorPlan; packs: PackPlan[] } {
  const max = floor <= 1 ? PACK_MAX_FLOOR1 : PACK_MAX;
  const enemies = plan.enemies.map((e) => ({ ...e }));
  const h = (a: number, b: number): number => lifeHash(seed, floor + PACK_SALT, a, b);
  const { key, fightRooms, bigRooms, spotsIn } = packGround(plan, h);
  const fixedCells = new Set<number>(enemies.filter(fixedEnemy).map((e) => key(cellOf(e))));
  const rooms = bigRooms.filter((i) => spotsIn(i, fixedCells).length >= max).sort((a, b) => h(a, 11) - h(b, 11) || a - b);
  const pool = enemies.filter((e) => !fixedEnemy(e)).sort((a, b) => h(a.id, 12) - h(b.id, 12) || a.id - b.id);
  const packs: PackPlan[] = [];
  const want = Math.min(rooms.length, Math.max(1, Math.ceil(fightRooms.length / 2)));
  for (let n = 0; n < want && pool.length >= PACK_MIN; n++) {
    const room = rooms[n]!;
    // The size: a hash pick in PACK_MIN..max, but never one that leaves a lone enemy for the last pack.
    let size = Math.min(pool.length, PACK_MIN + (h(room, 13) % (max - PACK_MIN + 1)));
    if (pool.length - size === 1 && size < max) size += 1;
    const members: Enemy[] = [];
    while (members.length < size && pool.length > 0) {
      const at = pool.findIndex((e) => members.filter((m) => m.kind === e.kind).length < 2);
      members.push(pool.splice(at < 0 ? 0 : at, 1)[0]!);
    }
    packs.push({ room, ids: members.map((e) => e.id) });
  }
  // Place: every member on a free block near the middle of its room, a block apart from the others while the room allows.
  const packed = new Set(packs.flatMap((p) => p.ids));
  const taken = new Set<number>(enemies.filter((e) => !packed.has(e.id)).map((e) => key(cellOf(e))));
  for (const pk of packs) {
    const mine: Cell[] = [];
    for (const id of pk.ids) {
      const e = enemies.find((x) => x.id === id)!;
      const spots = spotsIn(pk.room, taken);
      const p = spots.find((s) => mine.every((m) => cheb(m, s) >= 2)) ?? spots[0];
      if (!p) continue;
      mine.push(p);
      taken.add(key(p));
      e.x = (p.c + 0.5) * U;
      e.y = (p.r + 0.5) * U;
    }
  }
  return { plan: { ...plan, enemies }, packs };
}
