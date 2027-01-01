// REALM API (B1 S2, docs/PLAN-REALM-B1.md 3): the GameAPI part for the block realm (shared/src/api.ts GameAPI extends RealmGameAPI).
// Types only. The client decodes the realm itself (decodeRealm) for the mesher and steps the stick with moveStep; the API checks.
import type { GainList } from '../gains.ts';
import type { MixHarvest } from '../farm.ts';
import type { MaterialId, SeedId } from '../types.ts';
import type { LockResult, NameResult, SeekResult, WorldsView } from '../worlds.ts';
import type { DailyFindView, FindSpot } from './dailyFinds.ts';
import type { RoomDrop } from '../roomDrops.ts';
import type { UndoCell } from '../blockUndo.ts';
import type { RealmCell } from './grid.ts';
import type { RealmProblem } from './place.ts';
import type { RealmDrop, RealmState } from './state.ts';
import type { Face } from './target.ts';
import type { RealmTreeView } from './trees.ts';
import type { RealmBody } from './walk.ts';
import type { FishSession } from '../fishing.ts';
import type { FishBait } from '../api.ts';
import type { ForageSpot, ForageView } from './forage.ts';
import type { PondStockView, StockedPond } from './pondStock.ts';
import type { PondRenownGain } from './pondCharm.ts';
import type { WaterBodyView } from './waterFish.ts';
import type { MushroomRing, WildFindView, WildSpot } from './wildFinds.ts';

/** The realm as the client needs it: the saved realm (decode it for the grid), the avatar's accepted body, the clock. */
export interface RealmView {
  realm: RealmState;
  body: RealmBody;
  at: number;
  /** OWN WORLDS: whose land this is (0 = the home land). */
  worldId: number;
  /** OWN WORLDS: food crops on the player's other lands (they share one cap), for the planting preview. */
  otherCrops: number;
  /** BIG GARDEN: the extra crops of the skill, for the planting preview. */
  cropPlus: number;
}

/** Chunks whose mesh must be rebuilt (a changed cell on a chunk edge also lists the neighbour). */
export type RealmChunkList = { cx: number; cz: number }[];

/**
 * The answer to a realm place, punch or plant (mirrors BlockResult). 'walk' = out of reach: the avatar walks this path of stand cells to a
 * cell in reach (the API's body is already at its end); the client asks again on arrival. 'refused' says why ('cooldown' is no error).
 */
export type RealmResult =
  | { kind: 'placed'; cell: UndoCell; changed: RealmChunkList; gains: GainList }
  /** `swept` (GP3-5 TOOL SWEEPS): the extra cells behind `cell` the same swing hit (iron / steel pickaxe). */
  | { kind: 'cracked'; cell: RealmCell; hits: number; hardness: number; changed: RealmChunkList; gains: GainList; swept?: RealmCell[] }
  | { kind: 'broken'; cell: RealmCell; changed: RealmChunkList; gains: GainList; swept?: RealmCell[] }
  | { kind: 'planted'; cell: RealmCell; changed: RealmChunkList; gains: GainList; /** GP3-5 wide hoe: the extra hosts of the row. */ extra?: RealmCell[] }
  | { kind: 'spliced'; cell: RealmCell; changed: RealmChunkList; gains: GainList }
  | { kind: 'harvested'; cell: RealmCell; changed: RealmChunkList; gains: GainList; clothing?: string; recipe?: string; /** With `recipe`: what the plant really gave. */ mix?: MixHarvest }
  | { kind: 'unripe'; cell: RealmCell; leftMs: number }
  /** FV9 GIANT CROPS: a punch on a ripe giant (`centre` = its middle host) that did not burst it yet (hits of need). */
  | { kind: 'giant_hit'; cell: RealmCell; centre: RealmCell; seed: string; hits: number; need: number }
  /** FV9: the last punch: the giant burst (all nine plants gone; `crops` + seeds pop as drops). */
  | { kind: 'giant_harvested'; cell: RealmCell; centre: RealmCell; seed: string; crops: number; changed: RealmChunkList; gains: GainList }
  /** FV7: the young plant took a watering ('sprout' or 'small' = the stage it was watered in); leftMs = its new time left. */
  | { kind: 'watered'; cell: RealmCell; stage: 'sprout' | 'small'; leftMs: number; changed: RealmChunkList }
  // WG1 trees: a swing that did not fell it (hits of TREE_HITS), a fell (loot as gains; a wild tree is now a stump), a stump or a young tree (leftMs).
  | { kind: 'chopped'; cell: RealmCell; tree: RealmTreeView; hits: number; need: number }
  | { kind: 'felled'; cell: RealmCell; tree: RealmTreeView; changed: RealmChunkList; gains: GainList }
  | { kind: 'tree_wait'; cell: RealmCell; tree: RealmTreeView; leftMs: number }
  | { kind: 'tree_planted'; cell: RealmCell; tree: RealmTreeView; changed: RealmChunkList; gains: GainList }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };

/**
 * WG4: the answer to a bucket request. 'filled' = the bucket took water from `cell` (natural water stays; a placed cell is now air),
 * 'poured' = `cell` is water now; `bucket` = the water in the bucket after it; `changed` = the chunks whose WATER mesh must be redrawn
 * (the terrain diff does not change: placed water is kept in realm.water). 'walk' and 'refused' as RealmResult.
 */
export type RealmWaterResult =
  | { kind: 'filled'; cell: RealmCell; /** The water stayed (natural water that never runs out). */ natural: boolean; bucket: number; changed: RealmChunkList; /** BUCKET 18 DEC: a natural puddle cell was taken (water.ts scoopTakes). */ puddle?: true }
  | { kind: 'poured'; cell: RealmCell; bucket: number; changed: RealmChunkList; body: WaterBodyView; /** WG8b: a pond renown one-off this pour earned (the first made pond that fishes). */ renown?: PondRenownGain }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };

/**
 * G6 WILD PATCHES: the answer to picking a forage spot. 'picked' = the patch went into the bag (`gains` for the popup, `name` / `item` /
 * `qty` for the toast); 'wait' = the spot has not regrown (leftMs); 'walk' = out of reach, walk this path then ask again; 'refused':
 * outside (not in the realm), no_patch (no spot there), reach (no stand cell), empty (the bag refused it).
 */
export type RealmForageResult =
  | { kind: 'picked'; spot: ForageSpot; name: string; item: string; qty: number; gains: GainList }
  | { kind: 'wait'; spot: ForageSpot; leftMs: number }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };

/**
 * LW3 DAILY WILD FINDS: the answer to digging up a find. 'found' = the bundle popped as drops on the spot (`items`; `decor` = the piece that
 * went to the bag on every Nth find, else null; `gains` for the popup); 'walk' = out of reach, walk this path then ask again; 'refused':
 * outside (not in the realm or the feature is off), no_plant (no open find there today), reach (no stand cell).
 */
export type RealmFindResult =
  | { kind: 'found'; spot: FindSpot; name: string; items: Partial<Record<MaterialId, number>>; decor: string | null; gains: GainList }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };

/**
 * BIG-LAND-4 WILD FINDS: the answer to punching a wild find. 'taken' = it popped as drops on the spot (`items`: the find block, maybe its
 * extra; `gains` for the popup); 'walk' = out of reach, walk this path then ask again; 'refused': outside (not in the realm), no_plant (no
 * standing find there: taken, growing back, dug or built over), reach (no stand cell).
 */
export type RealmWildResult =
  | { kind: 'taken'; spot: WildSpot; name: string; items: Partial<Record<MaterialId, number>>; gains: GainList }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };

/** BIG-LAND-4: the wild finds standing now and the island's mushroom ring (null: none, gen 1 or outside the realm). */
export interface RealmWildView {
  finds: WildFindView[];
  ring: MushroomRing | null;
}

/** WG8: the answer to a release / take-back: `stocked` = the fish is in the pond now; `view` the pond afterwards. */
export type RealmStockResult = { kind: 'ok'; fish: string; stocked: boolean; view: PondStockView | null; /** WG8b: pond renown one-offs this release earned. */ renown?: PondRenownGain } | { kind: 'refused'; problem: RealmProblem };

/**
 * WG5: the answer to a cast at realm water. 'cast' = the session started (then fishStep / fishStop as at the lakeside; the bobber lands on
 * `bobber`, a surface cell of `water`); 'walk' = walk this path to a cast cell on its bank, then ask again; 'refused': no_water, too_small
 * (a puddle), cooldown (the J10 early lock), reach (no bank cell reachable).
 */
export type RealmFishResult =
  | { kind: 'cast'; session: FishSession; water: WaterBodyView; bobber: RealmCell }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };

/** The realm's drops after a step (RoomDropsView for the realm). */
export interface RealmDropsView {
  grass?: { worldId: number; changed: RealmChunkList };
  drops: RealmDrop[];
  picked: RealmDrop[];
  gains: GainList;
  bagFull: boolean;
  /** Life ended (realm or any room): back in the bag. */
  banked: RoomDrop[];
  /** WG12: landmarks found on this step (once each; landmarks.ts discoverLandmarks). Missing = none. */
  landmarks?: { id: string; name: string; line: string; gift: string | null }[];
  /** DC15: the lantern hunt (gen 2 islands only): every glimmer spot with its found flag, and the indexes found on this step. Cosmetic. */
  lanterns?: { total: number; found: number; newly: number[]; line: string | null; spots: { i: number; x: number; y: number; z: number; found: boolean }[] };
  /** BIG-LAND-4 THE MUSHROOM RING: present while the avatar stands in it; `gift` = the find it left on this step (once a UTC day at most). */
  ring?: { gift: string | null };
}

export interface RealmGameAPI {
  /**
   * The land the player stands on and the avatar's body; outside every land: the home land (a body at the spawn when it was never entered).
   * `worldId` asks for one land (0 = home) to preload it; an unknown world gives the home land.
   */
  getRealm(worldId?: number): Promise<RealmView>;
  /**
   * Enters the realm: the avatar stands on the spawn (findSpawn on the first entry, then saved). Null while a dungeon or mine run is going.
   * OWN WORLDS: `worldId` = the world to stand in (0 or missing = the home land; straight from one to another is fine); null also for an
   * unknown world or while worlds are switched off. Until leaveRealm every realm call below works on THAT world.
   */
  enterRealm(worldId?: number): Promise<RealmView | null>;
  /** Leaves the realm (back to the room the player was in). */
  leaveRealm(): Promise<boolean>;
  /**
   * The client's stick position (sent at most every 150 ms and on stop): accepted when the body fits (after settle) and moved at most
   * REALM_MOVE_SPEED * dt + REALM_STAND_SLACK blocks since the last accepted one; the answer is the accepted body (the reach origin).
   */
  realmStand(body: RealmBody): Promise<RealmBody>;
  /** Tap-walk to a stand cell (findRealmPath; the nearest reachable when blocked). Null outside the realm or without a path. */
  realmWalk(to: RealmCell): Promise<{ path: RealmCell[]; reached: boolean } | null>;
  /** W-B7 DC16 UNDO LINE: takes the last placed line of realm blocks back (still-placed cells only, one 'block_return' entry). Null = nothing undone or outside the realm. */
  realmUndoLine(cells: readonly UndoCell[], blockId: string): Promise<{ returned: number; changed: RealmChunkList } | null>;
  /** Puts one bag block on a face (the cell it looks into). A stairs block keeps `facing` (0..3). */
  realmPlace(face: Face, blockId: string, facing?: number): Promise<RealmResult>;
  /**
   * One punch at a block (QUICK BREAK with `quick`); a block carrying a plant punches the plant (harvest, or 'unripe'). GP3-5: the forged
   * pickaxe needs fewer hits and (iron / steel, `sweep` on = the default) also hits the line behind the cell (shared realm/sweepHit.ts).
   */
  realmHit(cell: RealmCell, quick?: boolean, sweep?: boolean): Promise<RealmResult>;
  /** Plants a bag seed on a host block, or splices it into the young plant already there. GP3-5: with the wide hoe (`sweep` on = the default) a row of 3 hosts, one seed each. */
  realmPlant(host: RealmCell, seed: SeedId, sweep?: boolean): Promise<RealmResult>;
  /**
   * FV7 WATERING (shared/src/watering.ts): waters the young plant on `host`: its time left x WATER_GROW_MULT, once per growth stage, on the
   * block hit clock; 'walk' when out of reach. Refused 'off' while WATERING_ENABLED is false (the default), 'watered', 'ripe', 'spliced',
   * 'no_plant', 'cooldown'. No item, no ledger entry.
   */
  realmWater(host: RealmCell): Promise<RealmResult>;
  /** FV7: the watering can now: on = watering is switched on (WATERING_ENABLED or the ?water=1 trial), owned = forged (forge.json 'watering_can'). */
  getWateringCan(): Promise<{ on: boolean; owned: boolean }>;
  /**
   * FV7 + LW7 RAIN: the client asks when its sky turns to rain; the API checks the weather itself (the LW7 sky clock; clear while the sky
   * clock is off) and waters every open realm plant once (shared rainOnRealm). Null = no rain, watering off, outside the realm or nothing changed.
   */
  realmRain(): Promise<{ watered: RealmCell[]; changed: RealmChunkList } | null>;
  /**
   * WG1: one axe swing at the tree standing on `host` (the block under the trunk). A punch (realmHit) on a tree's host chops too. Hits
   * chopCooldownOf apart (its own clock, not the block punch's); 'walk' when out of reach. No gems; loot pops as realm drops.
   */
  realmChop(host: RealmCell): Promise<RealmResult>;
  /** WG1: plants a bag sapling on a soil host (realmPlant routes saplings here too). */
  realmPlantTree(host: RealmCell, sapling: SeedId): Promise<RealmResult>;
  /** WG1: every tree on the land now (wild from the seed + planted; stage, hits, readyInMs, blocksUp) for the 3D view. */
  getRealmTrees(): Promise<RealmTreeView[]>;
  /** WG4: fills the bucket at the water of `cell` (a water cell, or the block under water): walks closer when out of reach. */
  realmFill(cell: RealmCell): Promise<RealmWaterResult>;
  /** WG4: pours the bucket into the cell a face looks into (placeCellOf; on a water cell: the air cell over that column's top water). */
  realmBucket(face: Face): Promise<RealmWaterResult>;
  /** WG4: the bucket now (owned = forged; water in it). */
  getRealmBucket(): Promise<{ owned: boolean; water: number }>;
  /** WG4/WG5: the water body at `cell` (a water cell, or the block under water), or null: for "what bites" and the 3D water look. */
  getRealmWater(cell: RealmCell): Promise<WaterBodyView | null>;
  /** WG5: casts at the water body at `cell` (fishing.ts session: then fishStep / fishStop). */
  realmFish(cell: RealmCell, bait?: FishBait): Promise<RealmFishResult>;
  /** WG8: the pond in cast reach of the avatar (its stock, what the bag could release, adrift fish); null = no fishable water in reach. */
  getPondStock(): Promise<PondStockView | null>;
  /** WG8: every pond with stocked fish (its surface columns and kinds): the 3D shadows. */
  getStockedPonds(): Promise<StockedPond[]>;
  /** WG8: releases one bag fish into the pond in cast reach (ledger 'stock'; refused: not_fish, wrong_water, pond_full, already_stocked, empty, too_small, no_water). */
  realmStock(fish: string): Promise<RealmStockResult>;
  /** G6: every forage spot of this island with its patch now (empty outside the realm and on gen 1 lands). */
  getRealmForage(): Promise<ForageView[]>;
  /** G6: picks the forage patch at `cell` (its ground block or the cell above); out of reach walks closer. Items only, never gems or gold. */
  realmForage(cell: RealmCell): Promise<RealmForageResult>;
  /** LW3: today's open wild finds of this island (empty outside the realm, on gen 1 lands, or while the feature is off). */
  getRealmFinds(): Promise<DailyFindView[]>;
  /** LW3: digs up today's find at `cell` (its ground block or the cell above); out of reach walks closer. Items (+ every Nth a decor piece), never gems or gold. */
  realmDailyFind(cell: RealmCell): Promise<RealmFindResult>;
  /** BIG-LAND-4: the wild finds standing now on this island and its mushroom ring (empty outside the realm and on gen 1 lands). */
  getRealmWild(): Promise<RealmWildView>;
  /** BIG-LAND-4: takes the wild find at `cell` (its ground block or the cell above); out of reach walks closer. Items only, never gems or gold. */
  realmWildFind(cell: RealmCell): Promise<RealmWildResult>;
  /** WG8: takes one fish back out (of the pond in reach, or adrift fish of a drained one when `adrift`); it returns to the bag. */
  realmUnstock(fish: string, adrift?: boolean): Promise<RealmStockResult>;
  // ---------- OWN WORLDS (shared/src/worlds.ts; kill switch WORLDS_ENABLED) ----------
  /** The worlds screen: home, the wild world, the locked ones, what is on offer, what a replaced wild world would give back, the lock. */
  getWorlds(): Promise<WorldsView>;
  /**
   * Finds the offered world: it becomes the wild one (then enterRealm(world.id)). Refused 'replace' while there is a wild world: ask the player
   * (WorldsView.returns), then call with `replace`: what they put there comes back to the bag. Standing in it? The player is outside every
   * land afterwards. Never pays anything.
   */
  seekWorld(offerId: string, replace?: boolean): Promise<SeekResult>;
  /** Places the lock from the bag in the wild world the player stands in: it is kept for good. (realmPlace with 'world_lock' does the same.) Ask first: a lock never comes loose. */
  lockWorld(face: Face): Promise<LockResult>;
  /** Names a locked world (1 to 16 letters, digits and spaces, word filter). */
  nameWorld(id: number, name: string): Promise<NameResult>;
  /** Moves the realm's drops on by dtMs (pickups into the bag, life ends banked). */
  realmDropsStep(dtMs: number): Promise<RealmDropsView>;
}
