// REALM API (B1 S2, docs/PLAN-REALM-B1.md 3): the GameAPI part for the block realm (shared/src/api.ts GameAPI extends RealmGameAPI).
// Types only. The client decodes the realm itself (decodeRealm) for the mesher and steps the stick with moveStep; the API checks.
import type { GainList } from '../gains.ts';
import type { SeedId } from '../types.ts';
import type { RoomDrop } from '../roomDrops.ts';
import type { RealmCell } from './grid.ts';
import type { RealmProblem } from './place.ts';
import type { RealmDrop, RealmState } from './state.ts';
import type { Face } from './target.ts';
import type { RealmTreeView } from './trees.ts';
import type { RealmBody } from './walk.ts';

/** The realm as the client needs it: the saved realm (decode it for the grid), the avatar's accepted body, the clock. */
export interface RealmView {
  realm: RealmState;
  body: RealmBody;
  at: number;
}

/** Chunks whose mesh must be rebuilt (a changed cell on a chunk edge also lists the neighbour). */
export type RealmChunkList = { cx: number; cz: number }[];

/**
 * The answer to a realm place, punch or plant (mirrors BlockResult). 'walk' = out of reach: the avatar walks this path of stand cells to a
 * cell in reach (the API's body is already at its end); the client asks again on arrival. 'refused' says why ('cooldown' is no error).
 */
export type RealmResult =
  | { kind: 'placed'; cell: RealmCell; changed: RealmChunkList; gains: GainList }
  | { kind: 'cracked'; cell: RealmCell; hits: number; hardness: number; changed: RealmChunkList; gains: GainList }
  | { kind: 'broken'; cell: RealmCell; changed: RealmChunkList; gains: GainList }
  | { kind: 'planted'; cell: RealmCell; changed: RealmChunkList; gains: GainList }
  | { kind: 'spliced'; cell: RealmCell; changed: RealmChunkList; gains: GainList }
  | { kind: 'harvested'; cell: RealmCell; changed: RealmChunkList; gains: GainList; clothing?: string; recipe?: string }
  | { kind: 'unripe'; cell: RealmCell; leftMs: number }
  // WG1 trees: a swing that did not fell it (hits of TREE_HITS), a fell (loot as gains; a wild tree is now a stump), a stump or a young tree (leftMs).
  | { kind: 'chopped'; cell: RealmCell; tree: RealmTreeView; hits: number; need: number }
  | { kind: 'felled'; cell: RealmCell; tree: RealmTreeView; changed: RealmChunkList; gains: GainList }
  | { kind: 'tree_wait'; cell: RealmCell; tree: RealmTreeView; leftMs: number }
  | { kind: 'tree_planted'; cell: RealmCell; tree: RealmTreeView; changed: RealmChunkList; gains: GainList }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };

/** The realm's drops after a step (RoomDropsView for the realm). */
export interface RealmDropsView {
  drops: RealmDrop[];
  picked: RealmDrop[];
  gains: GainList;
  bagFull: boolean;
  /** Life ended (realm or any room): back in the bag. */
  banked: RoomDrop[];
}

export interface RealmGameAPI {
  /** The realm and the avatar's body (a body at the spawn when the realm was never entered). */
  getRealm(): Promise<RealmView>;
  /** Enters the realm: the avatar stands on the spawn (findSpawn on the first entry, then saved). Null while a dungeon or mine run is going. */
  enterRealm(): Promise<RealmView | null>;
  /** Leaves the realm (back to the room the player was in). */
  leaveRealm(): Promise<boolean>;
  /**
   * The client's stick position (sent at most every 150 ms and on stop): accepted when the body fits (after settle) and moved at most
   * REALM_MOVE_SPEED * dt + REALM_STAND_SLACK blocks since the last accepted one; the answer is the accepted body (the reach origin).
   */
  realmStand(body: RealmBody): Promise<RealmBody>;
  /** Tap-walk to a stand cell (findRealmPath; the nearest reachable when blocked). Null outside the realm or without a path. */
  realmWalk(to: RealmCell): Promise<{ path: RealmCell[]; reached: boolean } | null>;
  /** Puts one bag block on a face (the cell it looks into). A stairs block keeps `facing` (0..3). */
  realmPlace(face: Face, blockId: string, facing?: number): Promise<RealmResult>;
  /** One punch at a block (QUICK BREAK with `quick`); a block carrying a plant punches the plant (harvest, or 'unripe'). */
  realmHit(cell: RealmCell, quick?: boolean): Promise<RealmResult>;
  /** Plants a bag seed on a host block, or splices it into the young plant already there. */
  realmPlant(host: RealmCell, seed: SeedId): Promise<RealmResult>;
  /**
   * WG1: one axe swing at the tree standing on `host` (the block under the trunk). A punch (realmHit) on a tree's host chops too. Hits
   * chopCooldownOf apart (its own clock, not the block punch's); 'walk' when out of reach. No gems; loot pops as realm drops.
   */
  realmChop(host: RealmCell): Promise<RealmResult>;
  /** WG1: plants a bag sapling on a soil host (realmPlant routes saplings here too). */
  realmPlantTree(host: RealmCell, sapling: SeedId): Promise<RealmResult>;
  /** WG1: every tree on the land now (wild from the seed + planted; stage, hits, readyInMs, blocksUp) for the 3D view. */
  getRealmTrees(): Promise<RealmTreeView[]>;
  /** Moves the realm's drops on by dtMs (pickups into the bag, life ends banked). */
  realmDropsStep(dtMs: number): Promise<RealmDropsView>;
}
