// THE SPECIAL ROOM of a crypt run (26 Dec, owner: every run must feel different). Now and then one floor before the king's hides ONE of these
// (map.find). Pure hashes and the floor's own things: nothing gets a new id and almost nothing is added.
// - hoard: up to HOARD_CHESTS of the floor's own wooden chests stand together, guarded.
// - camp: somebody's fire still burns, nobody is there; the fire is the floor's landmark (the same rest or ward as every landmark) with a chest.
// - well: the floor's landmark is a well between candles; no foes.
// - locked: a golden chest that stays shut until its guards fell. It is the floor's own golden chest, or one wooden chest made better.

import { DUNGEON_ROUNDS, CRYPT_FINDS, FIND_PERCENT, type CryptFind } from '../config.ts';
import { blockAt } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import type { Chest, DungeonMap, DungeonRoundId, DungeonRun, Enemy } from './run.ts';

const FIND_SALT = 0xf19d5;

/** The find of this floor, or null. At most one a run, never on the last floor. */
export function floorFindOf(seed: number, floor: number, round: DungeonRoundId): CryptFind | null {
  const rng = floorRng((seed ^ FIND_SALT) >>> 0, 0);
  const has = rng() * 100 < FIND_PERCENT;
  const at = 1 + Math.floor(rng() * (DUNGEON_ROUNDS[round].maxFloors - 1));
  const kind = CRYPT_FINDS[Math.floor(rng() * CRYPT_FINDS.length)]!;
  return has && at === floor && at < DUNGEON_ROUNDS[round].maxFloors ? kind : null;
}

/** The find room that must be guarded (its index in map.rooms), or -1: a hoard or a locked chest with nobody by it is no find. duos.ts fills it first. */
export function guardRoomOf(map: Pick<DungeonMap, 'find'>): number {
  return map.find && (map.find.kind === 'hoard' || map.find.kind === 'locked') ? map.find.room : -1;
}

/** Call once every foe has its last place: the foes in the locked chest's room become its guards. */
export function lockChest(map: DungeonMap, chests: Chest[], enemies: readonly Enemy[]): Chest[] {
  if (map.find?.kind !== 'locked') return chests;
  const q = map.rooms[map.find.room]!;
  const inside = (p: { x: number; y: number }): boolean => {
    const b = blockAt(p);
    return b.c >= q.x && b.r >= q.y && b.c < q.x + q.w && b.r < q.y + q.h;
  };
  const guards = enemies.filter(inside).map((e) => e.id);
  return guards.length === 0 ? chests : chests.map((c) => (c.kind === 'golden' && inside(c) ? { ...c, guards } : c));
}

/** True while a guard of this chest still stands. */
export function chestLocked(r: Pick<DungeonRun, 'enemies'>, c: Pick<Chest, 'guards'>): boolean {
  return !!c.guards && r.enemies.some((e) => e.hp > 0 && c.guards!.includes(e.id));
}
