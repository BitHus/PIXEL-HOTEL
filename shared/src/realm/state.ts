// REALM STATE (B1 S2, docs/PLAN-REALM-B1.md 1): the saved block realm = the terrain diff (codec.ts RealmTerrain) plus what lives on it:
// plants (keyed by their HOST block "x,y,z", the plant sits on its top face), cracks (hits on blocks, pruned after BLOCK_HEAL_MS), ground
// drops (room drops with a level) and the spawn (null until the first entry: findSpawn). GameState.realm holds one (SAVE 52).
import { REALM_START_SIZE } from '../config/realm.ts';
import type { Plant } from '../room.ts';
import type { RoomDrop } from '../roomDrops.ts';
import { newRealmTerrain, type RealmTerrain } from './codec.ts';
import type { RealmCell } from './grid.ts';

/** Hits on one realm block ("x,y,z"); like a room BlockCell it heals after BLOCK_HEAL_MS. */
export interface RealmCrack {
  hits: number;
  hitAt: number;
}

/** A ground drop in the realm: a room drop (x, y = (block x + 0.5, block z + 0.5) * BUILD_CELL) lying on level `lvl` (the stand level). */
export interface RealmDrop extends RoomDrop {
  lvl: number;
}

export interface RealmState extends RealmTerrain {
  /** Plants by host block "x,y,z". */
  plants: Record<string, Plant>;
  cracks: Record<string, RealmCrack>;
  drops: RealmDrop[];
  /** The first stand spot (findSpawn on the first entry), then kept. */
  spawn: RealmCell | null;
}

/** The key of a realm block. */
export const realmKey = (c: RealmCell): string => `${c.x},${c.y},${c.z}`;

/** A cell from a realm key (null when it is not one). */
export function parseRealmKey(k: string): RealmCell | null {
  const p = k.split(',').map(Number);
  if (p.length !== 3 || !p.every(Number.isInteger)) return null;
  return { x: p[0]!, y: p[1]!, z: p[2]! };
}

/** A fresh realm: the seeded terrain, nothing on it, no spawn yet. */
export function newRealm(seed: number, size = REALM_START_SIZE): RealmState {
  return { ...newRealmTerrain(seed, size), plants: {}, cracks: {}, drops: [], spawn: null };
}

/** A realm seed from the player (a pure string hash, no rng: the save migration and old players). */
export function realmSeedFrom(playerId: number, name: string): number {
  let h = 0x811c9dc5 ^ (playerId >>> 0);
  const s = `${playerId}:${name}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
