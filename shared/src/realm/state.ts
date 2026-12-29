// REALM STATE (B1 S2, docs/PLAN-REALM-B1.md 1): the saved block realm = the terrain diff (codec.ts RealmTerrain) plus what lives on it:
// plants (keyed by their HOST block "x,y,z", the plant sits on its top face), cracks (hits on blocks, pruned after BLOCK_HEAL_MS), ground
// drops (room drops with a level) and the spawn (null until the first entry: findSpawn). GameState.realm holds one (SAVE 52).
import type { Plant } from '../room.ts';
import type { RoomDrop } from '../roomDrops.ts';
import type { FishSizeCount } from '../types.ts';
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
  /**
   * WG1 (optional, no SAVE bump): only the trees that CHANGED, by host block "x,y,z" (trees.ts). Wild trees are computed from the seed;
   * missing = untouched (or none yet).
   */
  trees?: Record<string, RealmTreeRecord>;
  /**
   * WG4 (optional, no SAVE bump): the PLACED water cells "x,y,z" (water.ts). Natural water is computed from the seed, never saved; the
   * terrain diff stores air where placed water stands, so an older build just sees an empty hole. Missing = none.
   */
  water?: string[];
  /**
   * WG8 (optional, no SAVE bump): stocked pond fish, by the surface cell "x,y,z" they were released at (a body's stock = the entries whose
   * cell is in it; an entry whose cell is no longer water is ADRIFT and can be taken back). Missing = none.
   */
  pondStock?: Record<string, string[]>;
  /** The size of a stocked fish, by "cell|fish" (missing = medium). */
  pondSizes?: Record<string, FishSizeCount>;
  /**
   * BIG-LAND-1b (optional, no SAVE bump): when each placed water cell "x,y,z" was poured (waterFlow.ts: its stream's reach dries by
   * the age). A placed cell without an entry is SETTLED (its small patch only). An entry whose key is no longer placed water means nothing.
   */
  pouredAt?: Record<string, number>;
  /** WG4 (optional): water in the bucket now (0..REALM_BUCKET_CAP). Missing = empty. */
  bucket?: number;
  /** WG12 (optional, no SAVE bump): landmarks found, id -> the time found (landmarks.ts; each once). Missing = none found. */
  landmarks?: Record<string, number>;
  /** DC15 (optional, no SAVE bump): the LANTERN HUNT glimmers found, by index 0..4 (lanternHunt.ts; cosmetic). Missing = none. */
  lanternHunt?: number[];
  /** G6 WILD PATCHES (optional, no SAVE bump): forage spot id "x,z" -> the time it was last picked (forage.ts). Missing = every spot ripe. */
  forage?: Record<string, number>;
  /**
   * LW3 DAILY WILD FINDS (optional, no SAVE bump; dailyFinds.ts): `day` = the UTC day of `taken` (spot ids "x,z" dug up that day; an older
   * day means none taken today), `count` = finds dug up ever (drives the every-Nth decor piece). Missing = nothing taken yet.
   */
  dailyFinds?: { day: number; taken: string[]; count: number };
  /** BIG-LAND-4 WILD FINDS (optional; wildFinds.ts): spot id "x,z" -> the time it was taken (gone while it grows back). Missing = all there. */
  wild?: Record<string, number>;
  /** BIG-LAND-4 THE MUSHROOM RING (optional; wildFinds.ts): the UTC day the ring was last asked for its gift. Missing = never. */
  ringDay?: number;
}

/** WG1: a touched WILD tree (hits so far; felledAt = a stump until it regrows). */
export interface WildTreeRecord {
  kind: string;
  hits: number;
  felledAt: number | null;
}
/** WG1: a PLANTED tree (from a sapling): grown at readyAt; felled = gone (the record is removed). */
export interface PlantedTreeRecord {
  kind: string;
  plantedAt: number;
  readyAt: number;
  hits: number;
}
/** WG1: a wild tree that is gone for good (dug out on the claim, later slices). */
export interface GoneTreeRecord {
  gone: true;
}
export type RealmTreeRecord = WildTreeRecord | PlantedTreeRecord | GoneTreeRecord;

/** The key of a realm block. */
export const realmKey = (c: RealmCell): string => `${c.x},${c.y},${c.z}`;

/** A cell from a realm key (null when it is not one). */
export function parseRealmKey(k: string): RealmCell | null {
  const p = k.split(',').map(Number);
  if (p.length !== 3 || !p.every(Number.isInteger)) return null;
  return { x: p[0]!, y: p[1]!, z: p[2]! };
}

/** A fresh realm: the seeded terrain (gen 1 unless a generator is given: new games pass REALM_GEN; its own start window unless a size is), nothing on it, no spawn yet. */
export function newRealm(seed: number, size?: number, gen = 1): RealmState {
  return { ...newRealmTerrain(seed, size, gen), plants: {}, cracks: {}, drops: [], spawn: null };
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
