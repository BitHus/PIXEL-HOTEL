// The save file (step 5): { version, savedAt, state } as JSON. The same text is written to
// storage and used for Export / Import. Old versions are migrated step by step with MIGRATIONS;
// a version without a migration path is refused ('too_old'), and the caller resets with a message.

import { CUSTOMER_FIRST_ID, DEFAULT_INN_NAME, GEM_DROP_MULT, HOTBAR_SLOTS, PLAYER_ATTACK_COOLDOWN_MS, SAVE_BACKUP_KEY, SAVE_KEY_PREFIX, SAVE_VERSION, SHOP_START_ITEMS } from './config.ts';
import { canPlace, getFurnitureType } from './furniture.ts';
import { emptyBag } from './bag.ts';
import { hasOnOff } from './itemUse.ts';
import { addBarFittings, addShopStartItems, addStove, addTavern } from './newPlayer.ts';
import { placedCount, snapItemsToGrid } from './gridMigration.ts';
import { convertLegacyFarm, emptyLegacyFarm, type LegacyFarm } from './legacyFarm.ts';
import { emptyLakeside } from './woodcut.ts';
import { createRoom, type Room } from './room.ts';
import { isSeedId } from './materials.ts';
import { clearDoorSpots } from './innDoorClear.ts';
import { widenStoves } from './stoveWide.ts';
import { growCellar, growCellar92 } from './bigCellar.ts';
import { hasOldCellarLook, raiseVaults } from './vaultCellar.ts';
import { growTavern } from './bigTavern.ts';
import { addCellarForRacks, giveCellar, dissolveKitchenRoom, growKitchenAnnex, moveKitchenToAnnex, refundCellar } from './cellarRooms.ts';
import { retireRoundTables } from './retireRoundTable.ts';
import { convertCounters } from './modularBar.ts';
import { moveKitchenAbove } from './kitchenAbove.ts';
import { applyChange, type Change } from './ledger.ts';
import { migrateSkillsV2 } from './skills.ts';
import { addFoodStash } from './stashMigration.ts';
import { backfillRenown } from './renown.ts';
import { hasHomeRooms, repairState } from './saveRepair.ts';
import { newRealm, realmSeedFrom } from './realm/state.ts';
import { CHAIN_DISHES, OLD_RECIPES } from './recipeKnown.ts';
import { emptyWorlds } from './realm/worldState.ts';
import type { LedgerReason, LootRef, Player } from './types.ts';
import type { GameState } from './gameState.ts';
import { REALM_GEN } from './config/realm.ts';
import { migrateWardrobe } from './wardrobe.ts';
import { markApartOffer } from './tavernLayout.ts';
import { calmRun } from './dungeon/mineBugs.ts';
import { grantFishTrophies } from './fishTrophy.ts';
import { migrateEquipped, migrateNet } from './toolNeed.ts';

export interface SaveFile {
  version: number;
  savedAt: number;
  state: GameState;
}

export type SaveProblem = 'bad_json' | 'not_a_save' | 'too_old' | 'too_new' | 'invalid';

export type LoadResult =
  | { ok: true; state: GameState; version: number; migrated: boolean; returnedToBag: number; farmChanged: boolean; kitchenChanged: boolean; shopClosed: boolean; barChanged: boolean; doorsChanged: number; dropped: number; grew: { tavern: boolean; cellar: boolean; given: boolean }; stair: { bagged: number } | null }
  | { ok: false; problem: SaveProblem; version?: number };

/** Migration 91 -> 92: a cellar for everybody (bare and free), and the gems back for a bought one. */
const freeCellar = (s: GameState): GameState => refundCellar(giveCellar(s, s.tavern.updatedAt), s.tavern.updatedAt);

/**
 * Migrations: MIGRATIONS[n] turns a version n state into a version n + 1 state. Add one each
 * time SAVE_VERSION goes up.
 */
export const MIGRATIONS: Record<number, (state: unknown) => unknown> = {
  // 1 -> 2: the bag got a slot layout. It starts empty; arrangeState fills it from the inventory.
  1: (state) => (isObject(state) ? { ...state, bag: emptyBag() } : state),
  // 2 -> 3 (step 7): the shop (empty, first customer 10 s after it gets stock), the hints, and the
  // shop's counter and stall_table (an old shop had none).
  2: (state) => {
    if (!isObject(state) || !isObject(state.player) || !Array.isArray(state.items) || !Array.isArray(state.rooms)) return state;
    const player = state.player as unknown as Player;
    const s = { ...state, shop: { roomId: player.shopRoomId, slots: [], nextCustomerInMs: 10_000, saleHistory: {}, customers: [], nextCustomerId: -1, updatedAt: 0, lastLines: {} }, hintsDone: 0 } as unknown as GameState;
    try {
      return addShopStartItems(s);
    } catch {
      return state;
    }
  },
  // 3 -> 4: the counter moved away from the back wall, so the player can stand behind it. A counter
  // still on the old start spot moves to the new one when that is free.
  3: (state) => {
    if (!isObject(state) || !Array.isArray(state.items) || !Array.isArray(state.rooms)) return state;
    try {
      const s = state as unknown as GameState;
      const room = s.rooms.find((r) => r.id === s.player.shopRoomId);
      const counter = s.items.find((i) => i.typeId === 'counter' && i.roomId === s.player.shopRoomId);
      const to = SHOP_START_ITEMS.find((i) => i.typeId === 'counter');
      if (!room || !counter || !to || counter.x !== 176 || counter.y !== 40 || counter.facing !== 'down') return state;
      const others = s.items.filter((i) => i.uid !== counter.uid);
      if (!canPlace(room, others, getFurnitureType('counter'), to.x, to.y, 'down')) return state;
      return { ...s, items: s.items.map((i) => (i.uid === counter.uid ? { ...i, x: to.x, y: to.y } : i)) };
    } catch {
      return state;
    }
  },
  // 4 -> 5 (step 7b): rooms get a shape (the old rectangle = 'square' / 'square_shop'), the look
  // gets clothing ids (the old look = short hair, long sleeves, trousers), unlockedClothing starts
  // empty.
  4: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !isObject(state.look) || !isObject(state.player)) return state;
    const rooms = state.rooms.map((r) =>
      isObject(r) && typeof r.shape !== 'string' ? { ...r, shape: r.kind === 'shop' ? 'square_shop' : 'square' } : r,
    );
    const look = { ...state.look, hairStyle: 'short', top: 'long_sleeve', bottoms: 'trousers' };
    // A save that already has a player skips character creation and the intro.
    return { ...state, rooms, look, player: { ...state.player, unlockedClothing: [] }, playerCreated: true };
  },
  // 5 -> 6 (step 9): no dungeon run in progress.
  5: (state) => (isObject(state) ? { ...state, run: null } : state),
  // 6 -> 7 (step 9b): a level 1 farm with empty plots (a new room with the next free id), and a run
  // in progress gets an empty lunch box, no buffs and the normal attack cooldown.
  6: (state) => {
    if (!isObject(state) || !isObject(state.player) || !Array.isArray(state.rooms)) return state;
    if (isObject(state.farm)) return state;
    const ids = state.rooms.map((r) => (isObject(r) && typeof r.id === 'number' ? r.id : 0));
    const farmRoomId = Math.max(0, ...ids) + 1;
    const ownerId = typeof state.player.id === 'number' ? state.player.id : 1;
    const run = state.run;
    const nextRun =
      isObject(run) && isObject(run.player)
        ? { ...run, player: { food: [], buffs: [], attackCooldownMs: PLAYER_ATTACK_COOLDOWN_MS, ...run.player } }
        : run;
    return {
      ...state,
      player: { ...state.player, farmRoomId },
      rooms: [...state.rooms, createRoom(farmRoomId, 'farm', 1, ownerId)],
      farm: emptyLegacyFarm(farmRoomId),
      run: nextRun,
    };
  },
  // 7 -> 8 (step 9c): no mine visits yet; a saved run is a crypt run with no rocks, no lantern and
  // the basic pickaxe. Gear ids stay: iron_sword and leather_armor are forge tiers now. An old save
  // with both the iron sword and nothing before it simply has the iron sword tier.
  7: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    const run = state.run;
    const nextRun =
      isObject(run) && isObject(run.player)
        ? {
            place: 'crypt',
            rocks: [],
            lanternEndsAt: null,
            ...run,
            player: { targetRockId: null, pendingSwing: false, pickReadyAt: 0, hitsPerSwing: 1, minesMithril: false, ...run.player },
          }
        : run;
    return { ...state, player: { mineVisits: 0, ...state.player }, run: nextRun };
  },
  // 8 -> 9 (step 9d, shop life): the shop remembers the last talk line per moment; customers got a
  // kind, a plan, a seat and a call timer. Only customers carrying an item stay (they wait in the
  // line; the catch-up when the game opens puts them on their queue spots), the rest are gone.
  8: (state) => {
    if (!isObject(state) || !isObject(state.shop)) return state;
    const old = Array.isArray(state.shop.customers) ? state.shop.customers : [];
    const customers = old
      .filter((c): c is Record<string, unknown> => isObject(c) && c.carrying !== null && c.carrying !== undefined)
      .map((c) => ({
        kind: 'browser',
        looksMax: 1,
        decorLeft: 0,
        decorUid: null,
        seat: null,
        sitChecked: false,
        callInMs: 0,
        ...c,
        phase: 'queue',
        path: [],
        browsing: false,
      }));
    return { ...state, shop: { lastLines: {}, ...state.shop, customers } };
  },
  // 9 -> 10 (natural customers, after 9d): a customer has a plan of small behaviours, may be a
  // window-shopper or a friend, and can talk. Only customers carrying an item stay (as before: the
  // catch-up when the game opens puts them on their queue spots); they get the new fields.
  9: (state) => {
    if (!isObject(state) || !isObject(state.shop)) return state;
    const old = Array.isArray(state.shop.customers) ? state.shop.customers : [];
    const customers = old
      .filter((c): c is Record<string, unknown> => isObject(c) && c.carrying !== null && c.carrying !== undefined)
      .map(({ looks: _looks, looksMax: _max, decorLeft: _left, ...c }) => ({
        ...c,
        buys: true,
        plan: [],
        step: 0,
        doing: null,
        followId: null,
        talk: null,
        holdMs: 0,
        phase: 'queue',
        path: [],
        browsing: false,
      }));
    return { ...state, shop: { ...state.shop, customers } };
  },
  // 10 -> 11 (step 9e, ranks and the Book): Player.seen, bookOpenedAt and bookRewards. Everything
  // the player owns now counts as seen (first seen at time 0, so nothing shows "New!"). A saved
  // run gets its kill and met lists.
  10: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    const player = state.player;
    const seen: Record<string, { count: number; firstSeenAt: number }> = {};
    const add = (id: unknown, n: unknown): void => {
      if (typeof id !== 'string' || typeof n !== 'number' || n <= 0) return;
      seen[id] = { count: (seen[id]?.count ?? 0) + n, firstSeenAt: 0 };
    };
    if (isObject(player.materials)) for (const [id, n] of Object.entries(player.materials)) add(id, n);
    if (Array.isArray(state.items)) for (const item of state.items) if (isObject(item)) add(item.typeId, 1);
    const slots = isObject(state.shop) && Array.isArray(state.shop.slots) ? state.shop.slots : [];
    for (const slot of slots) {
      const loot = isObject(slot) && isObject(slot.loot) ? slot.loot : null;
      if (loot?.kind === 'material') add(loot.id, typeof loot.qty === 'number' ? loot.qty : 1);
      else if (loot?.kind === 'furniture') add(loot.typeId, 1);
    }
    const run = isObject(state.run) ? { kills: {}, met: [], ...state.run } : state.run;
    return { ...state, run, player: { seen, bookOpenedAt: 0, bookRewards: [], ...player } };
  },
  // 11 -> 12 (step 9f, the lakeside): a level 1 lakeside room (the next free room id) with 8 whole
  // trees, Player.lakesideRoomId and Player.biggest {}.
  11: (state) => {
    if (!isObject(state) || !isObject(state.player) || !Array.isArray(state.rooms)) return state;
    if (isObject(state.lakeside)) return state;
    const ids = state.rooms.map((r) => (isObject(r) && typeof r.id === 'number' ? r.id : 0));
    const lakesideRoomId = Math.max(0, ...ids) + 1;
    const ownerId = typeof state.player.id === 'number' ? state.player.id : 1;
    return {
      ...state,
      player: { biggest: {}, ...state.player, lakesideRoomId },
      rooms: [...state.rooms, createRoom(lakesideRoomId, 'lakeside', 1, ownerId)],
      lakeside: emptyLakeside(lakesideRoomId),
    };
  },
  // 12 -> 13 (step 9t, the tavern): GameState.tavern, and a round table, 2 bar stools and a brewing
  // barrel (root ale ready) in the bag. The toast that explains the tavern shows once (introSeen).
  12: (state) => {
    if (!isObject(state) || !isObject(state.player) || !Array.isArray(state.items) || !Array.isArray(state.ledger) || isObject(state.tavern)) return state;
    try {
      const at = isObject(state.shop) && typeof state.shop.updatedAt === 'number' ? state.shop.updatedAt : 0;
      return addTavern(state as unknown as GameState, at);
    } catch {
      return state;
    }
  },
  // 13 -> 14 (step BG1, the cell grid): rooms are whole cells, floor furniture snaps to the nearest
  // valid cell footprint, wall items stay, what no longer fits goes back to the bag.
  13: (state) => {
    if (!isObject(state) || !Array.isArray(state.items) || !Array.isArray(state.rooms)) return state;
    try {
      return snapItemsToGrid(state as unknown as GameState).state;
    } catch {
      return state;
    }
  },
  // 14 -> 15 (step BG5, blocks and gems): every room gets an empty block layer, the wallet gets 0 gems.
  14: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !isObject(state.player) || !isObject(state.player.wallet)) return state;
    const rooms = state.rooms.map((r) => (isObject(r) ? { ...r, blocks: isObject(r.blocks) ? r.blocks : {} } : r));
    return { ...state, rooms, player: { ...state.player, wallet: { ...state.player.wallet, gems: 0 } } };
  },
  // 15 -> 16 (step BG6, seeds and the free-form farm): the fixed plots go away. Each old plot becomes a soil
  // cell (snapped to the cell grid); each planted crop becomes a plant with the same crop, planting time and
  // time left (its own old grow time); every room gets an empty plant layer; GameState.farm is dropped.
  // Crops and seeds in the bag are unchanged (the seed ids are the same).
  15: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms)) return state;
    const { farm, ...rest } = state;
    const conv = isObject(farm) && Array.isArray(farm.plots) ? convertLegacyFarm(farm as unknown as LegacyFarm) : { soil: {}, plants: {} };
    const farmRoomId = isObject(farm) && typeof farm.roomId === 'number' ? farm.roomId : null;
    const rooms = state.rooms.map((r) => {
      if (!isObject(r)) return r;
      const base = { ...r, plants: isObject(r.plants) ? r.plants : {} };
      if (r.id !== farmRoomId || r.kind !== 'farm') return base;
      return { ...base, floorCells: { ...(isObject(r.floorCells) ? r.floorCells : {}), ...conv.soil }, plants: { ...base.plants, ...conv.plants } };
    });
    return { ...rest, rooms };
  },
  // 16 -> 17 (step BG4, gems from everywhere): a run in progress gets 0 gems in its three bags and no
  // gem piles on the floor.
  16: (state) => {
    if (!isObject(state) || !isObject(state.run)) return state;
    const run = state.run;
    const bag = (b: unknown) => (isObject(b) ? { gems: 0, ...b } : b);
    return { ...state, run: { ...run, bag: bag(run.bag), banked: bag(run.banked), lost: bag(run.lost), pickups: Array.isArray(run.pickups) ? run.pickups : [] } };
  },
  // 17 -> 18 (step BG7, splicing): the player has found no splice recipes yet.
  17: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    return { ...state, player: { ...state.player, splicesFound: Array.isArray(state.player.splicesFound) ? state.player.splicesFound : [] } };
  },
  // BG8: spare clothing and the opened-packs counter start empty.
  18: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    const p = state.player;
    return { ...state, player: { ...p, clothingSpares: isObject(p.clothingSpares) ? p.clothingSpares : {}, packsOpened: isObject(p.packsOpened) ? p.packsOpened : {} } };
  },
  // 19 -> 20 (BG9): a new quest (open a pack) sits at index 5, before the mine quest. A player who was already past
  // the farm quest keeps their place: the mine and splice quests moved up by one and the pack quest counts as done.
  19: (state) => {
    if (!isObject(state) || typeof state.hintsDone !== 'number') return state;
    return state.hintsDone >= 5 ? { ...state, hintsDone: state.hintsDone + 1 } : state;
  },
  // 20 -> 21 (step K1, the tavern kitchen): cooking moves from the farm's pot to a stove in the tavern. The tavern
  // gets an empty cooks list and one stove (on its start spot if free, else in the bag). Nothing is lost.
  20: (state) => {
    if (!isObject(state) || !isObject(state.tavern) || !Array.isArray(state.items) || !Array.isArray(state.rooms) || !Array.isArray(state.ledger) || !isObject(state.player)) return state;
    try {
      const at = isObject(state.shop) && typeof state.shop.updatedAt === 'number' ? state.shop.updatedAt : 0;
      return addStove(state as unknown as GameState, at);
    } catch {
      return { ...state, tavern: { ...state.tavern, cooks: [] } };
    }
  },
  // 21 -> 22 (step S1, the shop is the tavern): loot customers are gone. Every good on a slot goes back to the bag (ledger
  // 'shop_closed': same uids, no finds, no gain popup); stall tables, shelves and cases stay where they are as plain decor.
  // GameState.shop is dropped (slots, prices, sale history, customers, the line, the shop clock); the guests keep their id
  // counter (TavernState.nextGuestId). Nothing is lost.
  21: (state) => {
    if (!isObject(state) || !isObject(state.tavern) || !Array.isArray(state.items) || !Array.isArray(state.ledger) || !isObject(state.player)) return state;
    const { shop, ...rest } = state;
    const old = isObject(shop) ? shop : {};
    const at = typeof old.updatedAt === 'number' ? old.updatedAt : 0;
    const nextGuestId = typeof old.nextCustomerId === 'number' && Number.isInteger(old.nextCustomerId) ? old.nextCustomerId : CUSTOMER_FIRST_ID;
    let next = { ...rest, tavern: { ...state.tavern, nextGuestId } } as unknown as GameState;
    const slots = Array.isArray(old.slots) ? old.slots : [];
    for (const slot of slots) {
      const loot = isObject(slot) && isObject(slot.loot) ? (slot.loot as unknown as LootRef) : null;
      if (!loot) continue;
      const back: Change =
        loot.kind === 'material'
          ? { reason: 'shop_closed', materials: { [loot.id]: Math.max(1, loot.qty ?? 1) }, note: `off the stall: ${loot.id}` }
          : { reason: 'shop_closed', returnFurniture: [{ uid: loot.uid, typeId: loot.typeId }], note: `off the stall: ${loot.typeId}` };
      next = applyChange(next, back, at) ?? next;
    }
    return next;
  },
  // 22 -> 23 (step S3): a table spot can hold a gem a happy guest tipped (Mess.gems). Every pile on a table gets 0 gems. Nothing is lost.
  22: (state) => {
    if (!isObject(state) || !isObject(state.tavern) || !Array.isArray(state.tavern.mess)) return state;
    return { ...state, tavern: { ...state.tavern, mess: state.tavern.mess.map((m) => (isObject(m) ? { ...m, gems: typeof m.gems === 'number' ? m.gems : 0 } : m)) } };
  },
  // 23 -> 24 (step T1, taps and the kitchen): TavernState.taps (empty: the drinks in the bag stay in the bag); the tavern gets a register and a
  // tap stand ON the bar (ledger 'tavern_gift'), or in the bag when the bar's cells are taken. The kitchen zone needs no data in the save.
  23: (state) => {
    if (!isObject(state) || !isObject(state.tavern) || !Array.isArray(state.items) || !Array.isArray(state.rooms) || !Array.isArray(state.ledger) || !isObject(state.player)) return state;
    try {
      return addBarFittings(state as unknown as GameState, typeof state.tavern.updatedAt === 'number' ? state.tavern.updatedAt : 0);
    } catch {
      return { ...state, tavern: { ...state.tavern, taps: [] } };
    }
  },
  // 24 -> 25 (MB-1): the Inn has a name. Existing saves get the default "The Inn". Nothing else changes.
  24: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    return { ...state, player: { ...state.player, innName: typeof state.player.innName === 'string' ? state.player.innName : DEFAULT_INN_NAME } };
  },
  // 25 -> 26 (step K2): TavernState.casks (empty: keg racks start with free slots). Nothing else changes.
  25: (state) => {
    if (!isObject(state) || !isObject(state.tavern)) return state;
    return { ...state, tavern: { ...state.tavern, casks: Array.isArray(state.tavern.casks) ? state.tavern.casks : [] } };
  },
  // 29 -> 30 (step SG4, plants on any block): the plant layer is normalised. A plant whose seed (or second seed) no longer exists is dropped,
  // one with broken times too, and the lakeside has none; a plant and a block may now share a cell, so nothing else changes.
  29: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms)) return state;
    const rooms = (state.rooms as unknown[]).map((room) => {
      if (!isObject(room)) return room;
      const old = isObject(room.plants) ? room.plants : {};
      const plants: Record<string, unknown> = {};
      if (room.kind !== 'lakeside') {
        for (const [key, p] of Object.entries(old)) {
          if (!isObject(p) || typeof p.seed !== 'string' || !isSeedId(p.seed)) continue;
          if (typeof p.plantedAt !== 'number' || typeof p.readyAt !== 'number') continue;
          if (p.with !== undefined && !(typeof p.with === 'string' && isSeedId(p.with))) continue;
          plants[key] = p;
        }
      }
      return { ...room, plants };
    });
    return { ...state, rooms };
  },
  // 33 -> 34 (ledger trim): GameState.quests.folded is optional (counters of the entries cut from the old ledger); nothing to change but keep the shape.
  // 43 -> 44 (3e FOOD STASH, owner 19 Nov): TavernState.stash (plates per stash slot) and the optional lastLoaded (refill memory). Open dish orders give their plate back
  // to the bag, the tavern gets a serving hatch (next to the stove, else the bag) and the dishes switched on on the menu are loaded into it (stashMigration.ts addFoodStash).
  43: (state) => {
    if (!isObject(state) || !isObject(state.tavern) || !isObject(state.player) || !Array.isArray(state.items) || !Array.isArray(state.rooms)) return state;
    return addFoodStash(state as unknown as GameState);
  },
  // 44 -> 45 (ECON-1, owner 30 Nov, docs/PLAN-3D-ECONOMY.md): gems are the everyday money, gold the rare trade money. The wallet becomes
  // gems = old gold + GEM_DROP_MULT x old gems (the drops are x4 now), gold = 0; one ledger line ('econ_migrate') keeps the ledger sums equal to the wallet.
  44: (state) => {
    if (!isObject(state) || !isObject(state.player) || !isObject(state.player.wallet) || !Array.isArray(state.ledger)) return state;
    const w = state.player.wallet;
    const oldGold = typeof w.gold === 'number' && Number.isInteger(w.gold) ? w.gold : 0;
    const oldGems = typeof w.gems === 'number' && Number.isInteger(w.gems) ? w.gems : 0;
    const gems = oldGold + GEM_DROP_MULT * oldGems;
    const last = state.ledger[state.ledger.length - 1] as { id?: unknown; at?: unknown; playerId?: unknown } | undefined;
    const entry = {
      id: (typeof last?.id === 'number' ? last.id : 0) + 1,
      at: typeof last?.at === 'number' ? last.at : 0,
      playerId: state.player.id,
      reason: 'econ_migrate',
      goldDelta: -oldGold,
      ...(gems - oldGems !== 0 ? { gemsDelta: gems - oldGems } : {}),
      note: 'ECON-1: gold to gems',
    };
    return { ...state, player: { ...state.player, wallet: { ...w, gold: 0, gems } }, ledger: [...state.ledger, entry] };
  },
  // 46 -> 47 (FISH RECORDS, owner 30 Nov): Player.fishRecords (best cm and grams per fish species) starts empty; Player.biggest still counts as the best so far.
  46: (state) => state,
  // 47 -> 48 (K1 slice 3 THE TAVERN NIGHT, owner 30 Nov Q3): TavernState.nightRestUntil = 0 (the bell can ring at once) and no night running.
  47: (state) => {
    if (!isObject(state) || !isObject(state.tavern)) return state;
    const { night: _drop, ...tavern } = state.tavern;
    return { ...state, tavern: { ...tavern, nightRestUntil: 0 } };
  },
  // 48 -> 49 (K1 slice 4 THE RENOWN LADDER, owner 30 Nov Q4): TavernState.renown = the renown the history earns (renown.ts backfillRenown:
  // 10 x past 'tavern' ledger entries, live + folded, at most 600) and renownClaimed = [] (reached ranks wait to be collected).
  48: (state) => {
    if (!isObject(state) || !isObject(state.tavern)) return state;
    const ledger = Array.isArray(state.ledger) ? (state.ledger as { reason?: unknown }[]).filter(isObject) : [];
    const quests = isObject(state.quests) ? state.quests : {};
    const folded = isObject(quests.folded) ? (quests.folded as Record<string, { n: number }>) : undefined;
    const renown = backfillRenown(ledger as { reason: LedgerReason }[], folded);
    return { ...state, tavern: { ...state.tavern, renown, renownClaimed: [] } };
  },
  // 49 -> 50 (K1 slices 5 + 6, owner 30 Nov Q10 + Q11): TavernState.commissions = [] (the board is rolled when first opened from renown rank 1)
  // and commissionDay = no day yet. Cravings need nothing (worked out from the date).
  49: (state) => {
    if (!isObject(state) || !isObject(state.tavern)) return state;
    return { ...state, tavern: { ...state.tavern, commissions: [], commissionDay: { key: '', gems: 0, n: 0 } } };
  },
  // 50 -> 51 (F1 THE TAVERN CLAW, owner 1 Dec Q49-50): TavernState.claw = no tokens, no free tries used, no pile yet (laid out on the first look).
  50: (state) => {
    if (!isObject(state) || !isObject(state.tavern)) return state;
    return { ...state, tavern: { ...state.tavern, claw: { tokens: 0, freeDay: '', freeUsed: 0, pile: null } } };
  },
  // 51 -> 52 (REALM S2, docs/PLAN-REALM-B1.md 1): every save gets its block realm: the seeded start land (seed = a pure hash of the player's
  // id and name, no rng), nothing changed, no plants, cracks or drops, no spawn yet (findSpawn on the first entry). Rooms, bag, wallet untouched.
  51: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    const id = typeof state.player.id === 'number' ? state.player.id : 0;
    const name = typeof state.player.name === 'string' ? state.player.name : '';
    return { ...state, realm: newRealm(realmSeedFrom(id, name), undefined, REALM_GEN) };
  },
  // 52 -> 53 (MINE LIFT, docs/PLAN-MINE-CAVES.md slice 4): Player.mineDeepest = the deepest mine depth reached. Old saves never recorded it:
  // veterans (10 or more mine visits) get depth 4 on the lift, everyone else 1 (manager decision 1 Dec).
  52: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    if (typeof state.player.mineDeepest === 'number') return state;
    const visits = typeof state.player.mineVisits === 'number' ? state.player.mineVisits : 0;
    return { ...state, player: { ...state.player, mineDeepest: visits >= 10 ? 4 : 1 } };
  },
  // 53 -> 54 (FP1 FREE PLACEMENT, owner 4 Dec): a placed item may carry `rot` (the turn of small decor, degrees), `wallSide` + `z` (a wall piece on a side or
  // front wall). All three are optional and no old item has them: nothing changes, every piece stands exactly where it stood. The version goes up so an
  // older build never opens a save with side-wall pieces (it would draw them on the back wall).
  53: (state) => state,
  // 54 -> 55 (EI-R1 WARDROBE COUNTS, owner 7 Dec L19, docs/PLAN-EVERYTHING-ITEM.md 2.2): Player.wardrobe = copies per clothing id, the worn
  // one included, replaces unlockedClothing + clothingSpares. Nothing is lost: unlocked = 1 + spares, every free top / bottoms and the
  // tunic at least 1 (they could be worn at any time), whatever the look wears at least 1 (wardrobe.ts migrateWardrobe). The look is unchanged.
  54: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    return { ...state, player: migrateWardrobe(state.player, state.look) };
  },
  // 55 -> 56 (KITCHEN APART, owner 14 + 15 Dec option 2, docs/PLAN-KITCHEN-15DEC.md): a tavern can have a walled brewhouse and kitchen room
  // (Room.backRooms 'apart'; every new tavern does). An old tavern is NOT changed here: it only gets `apartOffer` and the player chooses
  // 'Rearrange for me' or 'Keep mine' on a card (tavernLayout.ts chooseTavernLayout); no piece moves without that yes.
  55: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms)) return state;
    return { ...state, rooms: markApartOffer(state.rooms as Room[]) };
  },
  // 56 -> 57 (OLD CLIENT GUARD, 17 Dec): no shape change. Builds after 41dd9640 added blocks (granite, coast, orchard, waterside), seeds
  // (granite_seed, hurdy_gurdy_seed) and more that an older build does not know: its save repair (saveRepair.ts) DROPS unknown blocks and
  // plants and then saves over the newer save (and the cloud). The version goes up so an older build refuses these saves ('too_new')
  // instead. Every new id that saveRepair would drop needs a bump: saveIds.test.ts fails until it gets one.
  56: (state) => state,
  // 57 -> 58 (SPLICE TREE S1, 17 Dec, docs/PLAN-SPLICE-TREE.md): no shape change. 24 new blocks (sand, chalk, flint, mortar, grit, lichen
  // rock and 18 worked stone blocks) and their seeds: an older build would drop them (OLD CLIENT GUARD, saveIds.test.ts).
  57: (state) => state,
  // 58 -> 59 (SPLICE TREE S2, 17 Dec): no shape change. 39 new blocks (kaolin, bog oak, terracotta, glaze, whetstone, rock salt and 33
  // glazed / carved / weathered blocks) and their seeds: an older build would drop them (OLD CLIENT GUARD, saveIds.test.ts).
  58: (state) => state,
  // 59 -> 60 (MI-11 GARDEN AND BARN, 18 Dec): no shape change. 12 new furniture types (wheelbarrow, rain barrel, crop crates, hay cart,
  // picket fence, bird bath, tool rack, bee skep, sundial, garden well, pumpkin scarecrow, rose arch): an older build would drop them (OLD
  // CLIENT GUARD, saveIds.test.ts).
  59: (state) => state,
  // 60 -> 61 (MI-9 CLAW SECOND SHELF + MI-13 PRESSED BLOOMS AND WILD CURIOS, 18 Dec): no shape change. 39 new furniture types (12 claw
  // prizes, 19 pressed-bloom frames pressed_<crop>, 8 wild curios): an older build would drop them (OLD CLIENT GUARD, saveIds.test.ts).
  60: (state) => state,
  // 61 -> 62 (SPLICE TREE S3, 18 Dec): no shape change. 40 new blocks (the pigments madder, weld, woad, marigold, sap green, mulberry,
  // gall ink and 33 dyed plaster / planks / rug / roof tile / porcelain blocks) and their seeds: an older build would drop them (OLD
  // CLIENT GUARD, saveIds.test.ts).
  61: (state) => state,
  // 62 -> 63 (MI-15 HEARTH SUPPER, 18 Dec): no shape change. 8 new furniture types (log basket, spice rack, herb swag, cheese board, pewter
  // plate rack, copper kettle, mulling cauldron, ember punch bowl): an older build would drop them (OLD CLIENT GUARD, saveIds.test.ts).
  62: (state) => state,
  // 63 -> 64 (SPLICE TREE S4, 18 Dec): no shape change. 51 new blocks (slate, the form agents tread / ledge / stake, 47 stairs / slabs /
  // posts) and their seeds, and two new land kinds (a slab "<id>@h", a post): an older build would drop them (OLD CLIENT GUARD,
  // saveIds.test.ts). The land's palette is compacted on load (realm/paletteCompact.ts, saveRepair.ts), which needs no migration.
  63: (state) => state,
  // 64 -> 65 (BIG-LAND-4 WILD FINDS, 18 Dec): no shape change. 15 new blocks (the wild finds of the land: bushes, clover, flowers, reeds,
  // cattails, pebbles, driftwood, a pearl shell, pine shrub, frost fern, frosted stone, ice crystal, the fairy cap): an older build would
  // drop them (OLD CLIENT GUARD, saveIds.test.ts). realm.wild and realm.ringDay are optional fields (saveRepair.ts checks them).
  64: (state) => state,
  // 65 -> 66 (SPLICE TREE S5, 19 Dec): no shape change. 23 blocks (the scarce agents rime, cinder, gilt and 20 rimed / ember / gilded
  // blocks) and their 23 seeds: an older build would drop them (OLD CLIENT GUARD, saveIds.test.ts).
  65: (state) => state,
  // 66 -> 67 (RB2 / RB5 JEWEL BLOCKS, 19 Dec): no shape change. Six jewel blocks (cinderheart, tarnwater, fernlight, honeyknot, sunvault,
  // stillfrost; no seeds): an older build would drop them (OLD CLIENT GUARD, saveIds.test.ts).
  66: (state) => state,
  // 67 -> 68 (RB4 JEWEL PLINTH, 19 Dec): no shape change. One furniture type (jewel_plinth, a showcase of kind 'jewel'; FurnitureItem.shown
  // as the curio shelf): an older build would drop it (OLD CLIENT GUARD, saveIds.test.ts).
  67: (state) => state,
  // 68 -> 69 (RB7 SEVENFOLD + RB6 DOWSING LANTERN, 20 Dec): no shape change. One block (sevenfold, no seed) and one plain bag item
  // (dowsing_lantern): an older build would drop the block (OLD CLIENT GUARD, saveIds.test.ts).
  68: (state) => state,
  // 69 -> 70 (R22-PLACE THE WOODLAND, 22 Dec): new optional GameState.woods (used trees, rocks and patches, woods.ts). Missing = never been
  // there, so an older save needs nothing filled in (filling it would count the staged step as used). No new repair ids.
  69: (state) => state,
  // 70 -> 71 (THE TAVERN LOOP, 22 Dec): no shape change. One furniture type (food_counter; its plates live in TavernState.stash like the
  // hatch's): an older build would drop the piece (OLD CLIENT GUARD, saveIds.test.ts).
  70: (state) => state,
  // 71 -> 72 (WHAT YOU WEAR AND HOLD, 23 Dec): Player.equipped (hand, armor on / shown, Keep my look, kits) and the free basic_sword; an
  // older character gets every basic tool it lacks (toolNeed.ts migrateEquipped). Replaces the date rule on load (TOOLS_RELEASE_AT).
  71: (state) => (isObject(state) && isObject(state.player) ? migrateEquipped(state as unknown as GameState) : state),
  // 72 -> 73 (OWN WORLDS, 23 Dec): GameState.worlds, empty (worlds.ts). The home land stays GameState.realm, untouched. One block (world_lock,
  // no seed): an older build would drop it and the worlds (OLD CLIENT GUARD, saveIds.test.ts).
  72: (state) => (isObject(state) && state.worlds === undefined ? { ...state, worlds: emptyWorlds() } : state),
  // 84 -> 85 (THE COLOUR SETS, 29 Dec): no shape change. 36 furniture types (smithy_*, sea_*, lord_*, lamps_*, wizard_*, ruin_*): an older build
  // would drop them (OLD CLIENT GUARD, saveIds.test.ts). Nothing is given on load.
  // Same version: + THE RUGGED OUTFITS, no shape change either. 18 clothing ids and six look colours: an older build does not know them. Nothing is taken or
  // put on; what the save already earned comes with the next catch, crypt run or order served (hats.ts).
  84: (state) => state,
  // 94 -> 95 (POUCHES AND CHESTS IN THE BAG, 1 Jan): a new optional list, Player.closedFinds (missing = none), so nothing in the save changes. Nothing already opened is paid again. A mine visit in the save keeps the
  // pouches and the vault chest lying on its floor: picking them up (or leaving) puts them closed in the bag. Waiting tavern gifts and the event chest
  // stay where they stand. An older build cannot show or open the closed ones, so it must not save over this one (OLD CLIENT GUARD).
  94: (state) => state,
  // 93 -> 94: older clients refund even the inputs Thrifty cook kept. Preserve any recorded
  // kept amounts on cooks and brews. Missing means the whole recipe was spent.
  93: (state) => state,
  // 92 -> 93 (THE BIG STAIR FOR EVERY CELLAR, 30 Dec): a cellar from before SAVE 92 becomes the vault with the big stair too (Room.planV 4). What stood in
  // its way moves to the nearest free spot, else to the bag (vaultCellar.ts). No new field and no new ids.
  92: (state) => (isObject(state) && Array.isArray(state.rooms) && Array.isArray(state.items) && isObject(state.tavern) ? raiseVaults(state as unknown as GameState) : state),
  // 91 -> 92 (THE BIG TAVERN, owner 30 Dec): every tavern of the shape 'square_shop' becomes a 'tavern_hall' (hall 25 x 14, kitchen 12 x 8 at level 1).
  // Every cellar grows to 16 x 12; a save without one gets it free, a bought one gives its gems back when the ledger still shows it (cellarRooms.ts).
  // Nothing is lost, nothing is re-seated (bigTavern.ts). An older build does not know the shape (OLD CLIENT GUARD).
  91: (state) => (isObject(state) && Array.isArray(state.rooms) && Array.isArray(state.items) && isObject(state.tavern) ? freeCellar(growCellar92(growTavern(state as unknown as GameState))) : state),
  // 90 -> 91 (YOUR OWN FISH IN THE TANK + THE WALL TROPHIES, 30 Dec): an aquarium may hold fish (FurnitureItem.shown and fishSizes, as a shelf does). Missing =
  // your best catches swim by themselves, as before. 30 new furniture types (bigcatch_<fish>): an older build would drop them (OLD CLIENT GUARD). Whoever
  // already holds a record of trophy length gets that trophy in the bag, once per species. What hung on a wall stays as it is.
  90: (state) => (isObject(state) && Array.isArray(state.items) && Array.isArray(state.ledger) && isObject(state.player) && isObject(state.player.seen) && isObject(state.player.materials) && isObject(state.player.wallet)
    ? grantFishTrophies(state as unknown as GameState, lastAt(state.ledger)) : state),
  // 89 -> 90 (THE AQUARIUMS, 30 Dec): no shape change. Four new furniture types (fish_bowl, porthole_tank, column_tank, long_tank): an older build does
  // not know them (OLD CLIENT GUARD). The fish_tank keeps its id.
  89: (state) => state,
  // 88 -> 89 (TWO MORE BONE WALLS, 29 Dec): no shape change. Two wall styles, long_bone_wall and skull_niche_wall: an older build has no such style
  // (OLD CLIENT GUARD). The bone wall keeps its id: rooms that wear it get the new picture.
  88: (state) => state,
  // 87 -> 88 (RARE FINDS OF THE WATER, 29 Dec): no shape change. New ids only: two bag items (merrow_scale, drowned_star), three clothes (reedbrim_hat,
  // pocket_vest, eelskin_waders) and two rods in Player.gear (merrow_rod, star_rod): an older build does not know them (OLD CLIENT GUARD).
  // Same version: + A FISH KEEPS ITS SIZE outside the bag. Optional only: fishSizes on a drop, a showcase, a pan (GiftItem.fishSize on a gift under way), and
  // RealmState.pondSizes. Missing = medium, so a fish that already lies or swims somewhere needs nothing.
  87: (state) => state,
  // 86 -> 87 (THE FISHMONGER, 29 Dec): new optional Player.fishSizes (how many fish in the bag are small, large, huge). Missing = every fish counts as
  // medium, so an older bag needs nothing filled in. Three new bag ids (bait_*, repair never drops those): an older build does not know them.
  86: (state) => state,
  // 85 -> 86 (THE CALM MINE, 29 Dec): no fighting in the mine. A visit in progress goes on calm on the same floor (dungeon/mineBugs.ts calmRun: its
  // foes become insects that pay the same, the warden becomes the great stone; bag, drops, xp, hp and what was dug stay). New ids: ten insects
  // (bag items, repair never drops those), the insect net (gear; whoever dug here before has it) and one furniture type, the bug_jar (OLD CLIENT
  // GUARD, saveIds.test.ts). The foes met in the mine stay in the Book.
  85: (state) => {
    if (!isObject(state) || !isObject(state.player)) return state;
    const s = migrateNet(state as unknown as GameState);
    return s.run ? { ...s, run: calmRun(s.run) } : s;
  },
  // 83 -> 84 (THE OLD BAKEHOUSE, 28 Dec): no shape change. Eight furniture types (bakehouse_*): an older build would drop them (OLD CLIENT GUARD,
  // saveIds.test.ts). What was found is Player.seen, as for every piece; nothing is given on load. Same version: + THE RACK SETS, 24 furniture
  // types (lodge_*, armoury_*, alchemy_*); no shape change either. + THE VELVET PARLOUR, 8 (parlour_*). + WEAPONS IN THE HAND: ten gear ids and an
  // optional Equipped.weapon; missing = the ladder sword, so a save without it keeps its own sword (weapons.test.ts).
  83: (state) => state,
  // 82 -> 83 (FOUR MESHY BEASTS, 28 Dec): no shape change. One furniture type (fire_dragon) and three pets (pet_fox, pet_star_ray,
  // pet_sky_serpent): an older build would drop the dragon and not know the pets (OLD CLIENT GUARD, saveIds.test.ts). Whoever already did the
  // feats finds them ready in the Book: nothing is given on load.
  82: (state) => state,
  // 81 -> 82 (SHOWPIECES, 28 Dec): no shape change. Two furniture types (stone_dragon, frog_butler) and one pet (pet_kiwi): an older build would
  // drop the pieces (OLD CLIENT GUARD, saveIds.test.ts). Whoever already did the feats finds them ready in the Book: nothing is given on load.
  81: (state) => state,
  // 80 -> 81 (THE HEARTHKEEPER SET, 27 Dec): no shape change. Four clothing ids (hearthkeeper_boots, _shirt, _hat, _mantle: the gifts of levels
  // 30, 55, 80 and 100): an older build does not know them, so it must not save over a wardrobe or a look that holds them. A player past such
  // a level finds the gift waiting: it was never marked as taken.
  80: (state) => state,
  // 79 -> 80 (THE GREAT HEARTH, 27 Dec): no shape change. One furniture type (great_hearth, the gift of level 75): an older build would drop
  // the piece (OLD CLIENT GUARD, saveIds.test.ts). A player past level 75 finds the gift waiting: it was never marked as taken.
  79: (state) => state,
  // 78 -> 79 (THE DOG, 26 Dec): Player.dog = null (nobody adopted yet; dog.ts). Nothing an older save holds changes; an older build would keep
  // the field but not know the dog, so it must not save over it.
  78: (state) => (isObject(state) && isObject(state.player) && state.player.dog === undefined ? { ...state, player: { ...state.player, dog: null } } : state),
  // 77 -> 78 (BIG CASKS, 25 Dec): no shape change. One furniture type (cellar_cask, a loose cask with one ripening place): an older build
  // would drop the piece (OLD CLIENT GUARD, saveIds.test.ts). Racks, their spot and what ripens in them (keyed by uid) stay exactly.
  77: (state) => state,
  // 76 -> 77 (THE BIG CELLAR, 24 Dec): every cellar is 12 x 8, mushrooms follow their bed, what hung on a wall that moved hangs on the new one,
  // bought floor becomes tile credit (Room.plan, bigCellar.ts). Room.plan is read from this version on (roomPlan.ts).
  76: (state) => (isObject(state) && Array.isArray(state.rooms) && Array.isArray(state.items) && isObject(state.player) && isObject(state.tavern) ? growCellar(state as unknown as GameState) : state),
  // 75 -> 76 (SILVER, GOLD, COBALT, 24 Dec): no shape change. Six new bag ids and three mine rocks (a run in the save may stand on a floor with
  // them): an older build does not know them (OLD CLIENT GUARD, saveIds.test.ts). Nothing an older save holds changes.
  75: (state) => state,
  // 74 -> 75 (THE KITCHEN CHAIN, 24 Dec): TavernState.works (mill, prep table, oven; stations.ts), empty, and the three new recipes are known like
  // every recipe an older save had. New ids: wheat_seed, grain_mill, pressed_wheat (an older build would drop them: OLD CLIENT GUARD).
  74: (state) => {
    if (!isObject(state)) return state;
    const { player, tavern } = state;
    return {
      ...state,
      ...(isObject(player) && Array.isArray(player.recipes) ? { player: { ...player, recipes: [...new Set([...player.recipes, ...CHAIN_DISHES])] } } : {}),
      ...(isObject(tavern) ? { tavern: { ...tavern, works: Array.isArray(tavern.works) ? tavern.works : [] } } : {}),
    };
  },
  // 73 -> 74 (LEARNING RECIPES, 24 Dec): Player.recipes = every recipe there was (nobody loses one), no renown step collected yet
  // (TavernState.renownSteps). New bag ids only: an older build would show them as unknown things (OLD CLIENT GUARD, saveIds.test.ts).
  73: (state) => {
    if (!isObject(state)) return state;
    const { player, tavern } = state;
    return {
      ...state,
      ...(isObject(player) ? { player: { ...player, recipes: Array.isArray(player.recipes) ? player.recipes : [...OLD_RECIPES] } } : {}),
      ...(isObject(tavern) ? { tavern: { ...tavern, renownSteps: Array.isArray(tavern.renownSteps) ? tavern.renownSteps : [] } } : {}),
    };
  },
  // 45 -> 46 (ROOM DROPS, owner 30 Nov): rooms keep ground items (Room.drops, roomDrops.ts). Every room starts with none.
  45: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms)) return state;
    return { ...state, rooms: (state.rooms as unknown[]).map((r) => (isObject(r) ? { ...r, drops: Array.isArray(r.drops) ? r.drops : [] } : r)) };
  },
  // 42 -> 43 (SK-1, docs/PLAN-SKILLTREE.md 4.4): the skill tree v2. Unknown ids dropped, ranks clamped, an invalid v2 build cleared (points are derived, nothing lost);
  // every save with skills gets tree 2 and one free full reset (skills.ts migrateSkillsV2). No skills = nothing to change.
  42: (state) => {
    if (!isObject(state) || !isObject(state.player) || state.player.skills === undefined) return state;
    const level = typeof state.player.level === 'number' ? state.player.level : 1;
    const skills = migrateSkillsV2(state.player.skills, level);
    const { skills: _old, ...player } = state.player;
    return { ...state, player: skills ? { ...player, skills } : player };
  },
  // 41 -> 42 (owner 19 Nov): the MODULAR BAR (counter and counter_ext become one-cell 'bar' pieces on the same cells, riders and bar guests follow: modularBar.ts
  // convertCounters), then the KITCHEN moves ABOVE the main floor behind the bar (the main floor moves down by the annex height, the old annex's pieces move into the new one,
  // door spots cleared, what does not fit goes to the bag: kitchenAbove.ts moveKitchenAbove; Room.annexAbove = true).
  41: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !Array.isArray(state.items) || !isObject(state.tavern) || !isObject(state.player)) return state;
    const s = state as unknown as GameState;
    return moveKitchenAbove(convertCounters(s, s.tavern.updatedAt ?? 0));
  },
  // 40 -> 41 (owner 19 Nov, the stove is a 2 x 1 cell kitchen range): every stove keeps its cell and grows over the free neighbour (right, left), else the nearest free spot, else the bag (widenStoves).
  40: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !Array.isArray(state.items)) return state;
    return widenStoves(state as unknown as GameState);
  },
  // 39 -> 40 (owner 18 Nov, the kitchen annex is OPEN (no partition, no doorway) and bigger): the tavern's saved size follows the new annex; floor pieces keep their place (growKitchenAnnex).
  39: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !Array.isArray(state.items) || !isObject(state.tavern)) return state;
    return growKitchenAnnex(state as unknown as GameState);
  },
  // 38 -> 39 (owner 18 Nov, the kitchen is an ATTACHED ANNEX of the tavern, not a ring): the round table becomes the square table (retireRoundTable.ts); the tavern grows by the annex (room.w and h), floor pieces that stood in the old kitchen zone move into the annex's inside (rest to the bag).
  38: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !Array.isArray(state.items) || !isObject(state.tavern)) return state;
    return retireRoundTables(moveKitchenToAnnex(state as unknown as GameState));
  },
  // 37 -> 38 (MG-1, skill points + level cap 12): Player.skills = { ranks, respecs } is OPTIONAL (missing = nothing bought); the unspent points are derived from the level and the
  // Book rewards (a level 5 save has 4 free points), so there is nothing to change in an old save.
  37: (state) => state,
  // 36 -> 37 (owner 18 Nov, the kitchen is a walled area of the tavern): the kitchen room is dissolved (its items move into the tavern's kitchen zone, Player.kitchenRoomId goes); the keg racks and the cellar stay.
  36: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !Array.isArray(state.items) || !isObject(state.player) || !isObject(state.tavern)) return state;
    return dissolveKitchenRoom(state as unknown as GameState);
  },
  // 35 -> 36 (CEL-2/4): the attached kitchen room (Player.kitchenRoomId; stove, barrel, prep tables, pantry, sink and hatch move in from the tavern, level = the tavern's)
  // and, when the player owns a keg rack, a cellar with the racks (Player.cellarRoomId, free). Brews, cooks and casks are keyed by furniture uid, so batches in progress and
  // cask start times stay exact; what does not fit goes to the bag; the tavern's two new doors clear their spots.
  35: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms) || !Array.isArray(state.items) || !isObject(state.player) || !isObject(state.tavern)) return state;
    // The kitchen room of this version is dissolved again one version later (36 -> 37), so only the cellar is made here.
    return addCellarForRacks(state as unknown as GameState);
  },
  // 34 -> 35 (CEL-1): Player.kitchenRoomId and cellarRoomId are optional (missing = no such room yet) and Room.kind may be 'kitchen' or 'cellar'; nothing to change in an old save (the kitchen and the cellar are created and filled when the doors exist, CEL-2/4).
  34: (state) => state,
  33: (state) => (isObject(state) ? { ...state, quests: isObject(state.quests) && Array.isArray(state.quests.claimed) ? state.quests : { claimed: [] } } : state),
  // 32 -> 33 (TUT-2 part 3, daily quests and achievements): GameState.quests = { claimed: [] }. The first-run hint quests become the first_* achievements, derived from hintsDone (nothing is lost or paid twice).
  32: (state) => (isObject(state) ? { ...state, quests: isObject(state.quests) && Array.isArray(state.quests.claimed) ? state.quests : { claimed: [] } } : state),
  // 31 -> 32 (step ST1, stacked blocks): Room.blocks per cell was ONE block, now a stack (array, bottom first): every block becomes a stack of one.
  31: (state) => {
    if (!isObject(state) || !Array.isArray(state.rooms)) return state;
    const rooms = (state.rooms as unknown[]).map((room) => {
      if (!isObject(room) || !isObject(room.blocks)) return room;
      const blocks: Record<string, unknown[]> = {};
      for (const [key, b] of Object.entries(room.blocks)) {
        if (Array.isArray(b)) blocks[key] = b;
        else if (isObject(b)) blocks[key] = [b];
      }
      return { ...room, blocks };
    });
    return { ...state, rooms };
  },
  // 30 -> 31 (step COD-1, the waiter's tray): TavernState.holding (one mug, tied to a guest) becomes TavernState.tray (up to TRAY_MAX mugs, tied to nobody).
  30: (state) => {
    if (!isObject(state) || !isObject(state.tavern)) return state;
    const { holding, ...tavern } = state.tavern;
    const tray = isObject(holding) && typeof holding.item === 'string' ? [{ item: holding.item, ...(holding.perfect === true ? { perfect: true } : {}) }] : Array.isArray(tavern.tray) ? tavern.tray : [];
    return { ...state, tavern: { ...tavern, tray } };
  },
  // 28 -> 29 (step G2, hands-on pour): a mug in the hands has `perfect` (false). Nothing else changes.
  28: (state) => {
    if (!isObject(state) || !isObject(state.tavern) || !isObject(state.tavern.holding)) return state;
    return { ...state, tavern: { ...state.tavern, holding: { ...state.tavern.holding, perfect: state.tavern.holding.perfect === true } } };
  },
  // 27 -> 28 (step 9g-2, usable furniture and the cat): Player.pet = null, and lamps, fires and the like get their on/off state (on, as they always shone).
  // Nothing else changes.
  27: (state) => {
    if (!isObject(state) || !isObject(state.player) || !Array.isArray(state.items)) return state;
    const items = (state.items as unknown[]).map((i) => {
      if (!isObject(i) || typeof i.typeId !== 'string' || typeof i.on === 'boolean') return i;
      try {
        return hasOnOff(getFurnitureType(i.typeId)) ? { ...i, on: true } : i;
      } catch {
        return i;
      }
    });
    return { ...state, items, player: { ...state.player, pet: state.player.pet === undefined ? null : state.player.pet } };
  },
  // 26 -> 27 (step MB-2, Inn doors): every hotel, tavern and farm room has door spots now. Furniture, blocks and plants standing on a spot go back to
  // the bag (ledger 'door_spot'; a plant gives its seed); nothing else changes.
  26: (state) => {
    if (!isObject(state) || !Array.isArray(state.items) || !Array.isArray(state.rooms) || !Array.isArray(state.ledger) || !isObject(state.player)) return state;
    try {
      let next = state as unknown as GameState;
      for (const room of next.rooms) next = clearDoorSpots(next, room.id, 0).state;
      return next;
    } catch {
      return state;
    }
  },
};

/** What the title screen needs to know about the saved game (UI round 4: Continue / New game). Pure: `get` reads a storage key. */
export interface SavePeek {
  /** Some save text exists under the current key, an older versioned key or the automatic backup. */
  exists: boolean;
  /** True when it reads (after migration) and the character was made: Continue will work. */
  canContinue: boolean;
  version?: number;
  savedAt?: number;
  /** For the Continue card: the player's name, the Inn name and the level. */
  playerName?: string;
  innName?: string;
  level?: number;
  problem?: SaveProblem;
}

/** Looks for a save without loading it into the game: the current key first, then older versions, then the backup. */
export function peekSave(get: (key: string) => string | null): SavePeek {
  const keys = [saveKey(), ...Array.from({ length: SAVE_VERSION - 1 }, (_, k) => saveKey(SAVE_VERSION - 1 - k)), SAVE_BACKUP_KEY];
  let found = false;
  let problem: SaveProblem | undefined;
  for (const key of keys) {
    const text = get(key);
    if (text === null) continue;
    found = true;
    const r = readSave(text);
    if (!r.ok) {
      problem ??= r.problem;
      continue;
    }
    let savedAt: number | undefined;
    try {
      const f = JSON.parse(text) as { savedAt?: unknown };
      if (typeof f.savedAt === 'number') savedAt = f.savedAt;
    } catch {
      // savedAt stays unknown
    }
    const p = r.state.player;
    return { exists: true, canContinue: r.state.playerCreated, version: r.version, savedAt, playerName: p.name, innName: p.innName, level: p.level };
  }
  return { exists: found, canContinue: false, problem };
}

/** The storage key for a save version. */
export function saveKey(version = SAVE_VERSION): string {
  return `${SAVE_KEY_PREFIX}${version}`;
}

// PERF 17 DEC (docs/PERF-17DEC.md): the ledger is about 90% of a save (up to LEDGER_TRIM_AT entries) and every write stringified it all
// again. Ledger entries are never changed once written (applyChange appends a new object, foldLedger keeps the newest ones), so each
// entry's JSON is remembered by its object. The text is the SAME string JSON.stringify(file) gives (save.test.ts proves it).
const entryText = new WeakMap<object, string>();
const LEDGER_MARK = '\u0001pb-ledger\u0001';
const LEDGER_SLOT = `"ledger":${JSON.stringify(LEDGER_MARK)}`;

function ledgerText(ledger: readonly unknown[]): string {
  let out = '[';
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    const keep = typeof e === 'object' && e !== null;
    let s = keep ? entryText.get(e) : undefined;
    if (s === undefined) {
      s = JSON.stringify(e) ?? 'null';
      if (keep) entryText.set(e, s);
    }
    out += i === 0 ? s : `,${s}`;
  }
  return `${out}]`;
}

/** The save text for a state (= JSON.stringify({ version, savedAt, state }), with the ledger entries' text cached). */
export function toSaveText(state: GameState, savedAt: number): string {
  const ledger = (state as { ledger?: unknown }).ledger;
  if (!Array.isArray(ledger) || ledger.length === 0) return JSON.stringify({ version: SAVE_VERSION, savedAt, state } satisfies SaveFile);
  const file = { version: SAVE_VERSION, savedAt, state: { ...state, ledger: LEDGER_MARK } };
  const text = JSON.stringify(file);
  // The slot is a real key: a player's text containing it would be escaped (\"), so the first match is the state's ledger.
  const at = text.indexOf(LEDGER_SLOT);
  if (at < 0 || text.indexOf(LEDGER_SLOT, at + 1) >= 0) return JSON.stringify({ version: SAVE_VERSION, savedAt, state } satisfies SaveFile);
  return `${text.slice(0, at)}"ledger":${ledgerText(ledger)}${text.slice(at + LEDGER_SLOT.length)}`;
}

/**
 * Reads a save text: checks the version, repairs what cannot be read (saveRepair.ts, counted in `dropped`), migrates old ones, and
 * checks the shape. It NEVER throws: a save that breaks a migration is 'invalid' (the loader then keeps it and tries the backup). `upTo` (tests of old migrations only) stops the migrations at that version
 * instead of SAVE_VERSION; the game never passes it.
 */
export function readSave(text: string, upTo = SAVE_VERSION): LoadResult {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, problem: 'bad_json' };
  }
  if (!isObject(file) || typeof file.version !== 'number' || !Number.isInteger(file.version) || !('state' in file)) {
    return { ok: false, problem: 'not_a_save' };
  }
  const version = file.version;
  if (version > SAVE_VERSION) return { ok: false, problem: 'too_new', version };
  try {
    return migrateAndCheck(file.state, version, upTo);
  } catch {
    return { ok: false, problem: 'invalid', version };
  }
}

function migrateAndCheck(saved: unknown, version: number, upTo: number): LoadResult {
  const before = repairState(saved, false);
  let state: unknown = before.state;
  let returnedToBag = 0;
  let doorsChanged = 0;
  let grew = { tavern: false, cellar: false, given: false };
  let stair: { bagged: number } | null = null;
  for (let v = version; v < Math.min(upTo, SAVE_VERSION); v++) {
    const migrate = MIGRATIONS[v];
    if (!migrate) return { ok: false, problem: 'too_old', version };
    const was = v === 13 && isObject(state) && Array.isArray(state.items) ? placedCount(state.items as GameState['items']) : 0;
    const spotWas = v === 26 ? onRooms(state) : 0;
    const placed = v === 92 && isObject(state) && Array.isArray(state.rooms) && (state.rooms as GameState['rooms']).some(hasOldCellarLook) ? onRooms(state) : null;
    const sizes = v === 91 ? roomSizes(state) : null;
    state = migrate(state);
    if (sizes) {
      // What the update message may say: only the rooms that really changed (SAVE 92).
      const now = roomSizes(state);
      grew = { tavern: now.shop > sizes.shop, cellar: sizes.cellar > 0 && now.cellar > sizes.cellar, given: sizes.cellar === 0 && now.cellar > 0 };
    }
    if (placed !== null) stair = { bagged: Math.max(0, placed - onRooms(state)) };
    if (v === 26) doorsChanged = Math.max(0, spotWas - onRooms(state));
    if (v === 13 && isObject(state) && Array.isArray(state.items)) returnedToBag = Math.max(0, was - placedCount(state.items as GameState['items']));
  }
  let dropped = before.dropped;
  if (upTo >= SAVE_VERSION) {
    const after = repairState(state, true);
    state = after.state;
    dropped += after.dropped;
  }
  if (!isGameState(state)) return { ok: false, problem: 'invalid', version };
  if (dropped > 0 && !hasHomeRooms(state)) return { ok: false, problem: 'invalid', version };
  // SAVE 86 originally skipped the two pre-cave mines. They may already have been saved again.
  if (version >= 86 && state.run?.place === 'mine' && !state.run.dig?.cave) state.run = calmRun(state.run);
  return { ok: true, dropped, state, version, migrated: version !== SAVE_VERSION, returnedToBag, farmChanged: version < 16, kitchenChanged: version < 21, shopClosed: version < 22, barChanged: version < 24, doorsChanged, grew, stair };
}

/** Floor area of all taverns and of all cellars together. */
function roomSizes(state: unknown): { shop: number; cellar: number } {
  const of = (kind: string): number => (isObject(state) && Array.isArray(state.rooms) ? state.rooms : []).reduce<number>((n, r) => n + (isObject(r) && r.kind === kind ? Number(r.w) * Number(r.h) || 0 : 0), 0);
  return { shop: of('shop'), cellar: of('cellar') };
}

/** Furniture placed in rooms plus blocks and plants (to count what a migration sent back to the bag). */
function onRooms(state: unknown): number {
  if (!isObject(state) || !Array.isArray(state.items) || !Array.isArray(state.rooms)) return 0;
  const layers = (state.rooms as unknown[]).reduce<number>((n, r) => n + (isObject(r) ? Object.keys(isObject(r.blocks) ? r.blocks : {}).length + Object.keys(isObject(r.plants) ? r.plants : {}).length : 0), 0);
  return placedCount(state.items as GameState['items']) + layers;
}

/** The time of the newest ledger line: a migration has no clock of its own. */
const lastAt = (ledger: readonly unknown[]): number => {
  const e = ledger[ledger.length - 1];
  return isObject(e) && typeof e.at === 'number' ? e.at : 0;
};

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

const isInt = (x: unknown): boolean => typeof x === 'number' && Number.isInteger(x);

/** A shape check of a loaded state (enough to catch a wrong or damaged file). */
export function isGameState(x: unknown): x is GameState {
  if (!isObject(x)) return false;
  const p = x.player;
  if (!isObject(p) || !isInt(p.id) || !isObject(p.wallet) || !isInt(p.wallet.gold) || !isInt(p.wallet.gems) || !isObject(p.materials)) return false;
  if (!isObject(x.look) || !Array.isArray(x.rooms) || x.rooms.length === 0) return false;
  if (!x.rooms.every((r) => isObject(r) && isInt(r.id) && (r.kind === 'hotel' || r.kind === 'shop' || r.kind === 'farm' || r.kind === 'lakeside' || r.kind === 'cellar') && typeof r.shape === 'string')) return false;
  if (typeof x.look.hairStyle !== 'string' || typeof x.look.top !== 'string' || typeof x.look.bottoms !== 'string') return false;
  if (!isObject(p.wardrobe) || !Array.isArray(p.splicesFound) || !isObject(p.packsOpened) || typeof x.playerCreated !== 'boolean' || typeof p.innName !== 'string') return false;
  if (!Array.isArray(p.recipes) || !isObject(x.tavern) || !Array.isArray(x.tavern.renownSteps)) return false;
  if (p.pet !== null && !(isObject(p.pet) && typeof p.pet.name === 'string')) return false;
  if (!Array.isArray(x.items) || !x.items.every((i) => isObject(i) && isInt(i.uid) && typeof i.typeId === 'string')) return false;
  if (!Array.isArray(x.hotbar) || x.hotbar.length !== HOTBAR_SLOTS) return false;
  if (!x.hotbar.every((h) => h === null || typeof h === 'string')) return false;
  const bag = x.bag;
  if (!isObject(bag) || !isSlotList(bag.furniture) || !isSlotList(bag.materials)) return false;
  if (!isInt(x.currentRoomId) || !x.rooms.some((r) => isObject(r) && r.id === x.currentRoomId)) return false;
  if (!isInt(x.hintsDone) || !isObject(x.quests) || !Array.isArray(x.quests.claimed)) return false;
  if (!isInt(p.farmRoomId) || !x.rooms.every((r) => isObject(r) && isObject(r.plants) && isObject(r.blocks))) return false;
  if (!isObject(x.lakeside) || !isInt(x.lakeside.roomId) || !Array.isArray(x.lakeside.trees) || !isInt(p.lakesideRoomId) || !isObject(p.biggest)) return false;
  const t = x.tavern;
  if (!isObject(t) || !isInt(t.roomId) || !isObject(t.menu) || !Array.isArray(t.guests) || !Array.isArray(t.mess) || !Array.isArray(t.brews) || !Array.isArray(t.cooks) || !Array.isArray(t.taps) || !Array.isArray(t.casks) || !Array.isArray(t.serveQueue) || !isInt(t.nextGuestId)) return false;
  const realm = x.realm;
  if (!isObject(realm) || !isInt(realm.seed) || !Array.isArray(realm.palette) || !isObject(realm.chunks) || !isObject(realm.plants) || !Array.isArray(realm.drops)) return false;
  if (realm.gen === 4 || !isObject(x.worlds) || !Array.isArray(x.worlds.kept) || !isInt(x.worlds.nextId) || !isInt(x.worlds.sought) || !(x.worlds.wild === null || isObject(x.worlds.wild))) return false;
  if (x.run !== null && !(isObject(x.run) && isObject(x.run.map) && isObject(x.run.player) && Array.isArray(x.run.enemies))) return false;
  return isInt(x.nextUid) && Array.isArray(x.ledger);
}

function isSlotList(x: unknown): boolean {
  return Array.isArray(x) && x.every((h) => h === null || typeof h === 'string');
}
