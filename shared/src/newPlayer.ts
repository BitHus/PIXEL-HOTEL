// A new player (brief section 9): level 1, 0 xp, 100 gems (ECON-1), only the bare floor and wall
// unlocked, 4 wood and 2 cloth, an empty level 1 hotel room and a level 1 shop room, and no
// furniture in the inventory. The shop (the tavern, step 9t) starts with the bar (the counter), one
// stall_table, a round table with 2 stools and a brewing barrel with root ale ready, at fixed
// positions (the shop shape's shopStart; config SHOP_START_ITEMS and TAVERN_START_ITEMS); the hotel
// room is empty.

import { newRealm, realmSeedFrom } from './realm/state.ts';
import { emptyWorlds } from './realm/worldState.ts';
import { newPlayerRecipes } from './recipeKnown.ts';
import { addSeen } from './seen.ts';
import { FARM_START_SOIL, SOIL_STYLE,
  HOTBAR_SLOTS,
  LOCAL_PLAYER_ID,
  DEFAULT_INN_NAME,
  LOCAL_PLAYER_NAME,
  START_FLOOR_STYLE,
  START_GEMS,
  START_HOTEL_ROOM_ID,
  START_LOOK,
  START_MATERIALS,
  START_FARM_SEEDS,
  START_PLAYER_LEVEL,
  START_SHOP_ROOM_ID,
  START_FARM_ROOM_ID,
  START_LAKESIDE_ROOM_ID,
  START_WALL_STYLE,
  START_XP,
  SHOP_START_ITEMS,
  TAVERN_START_DISH,
  TAVERN_START_DRINK,
  TAVERN_START_MUGS,
  TAVERN_FULL_ITEMS,
  TAVERN_START_ITEMS,
  TAVERN_START_RIDERS,
  TAVERN_START_BAR_PIECES,
  BUILD_CELL,
} from './config.ts';
import type { AvatarLook } from './avatar.ts';
import { arrangeForInventory, emptyBag } from './bag.ts';
import { newEquipped } from './equipped.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { canPlace, footprintRect, getFurnitureType, snapToSurface } from './furniture.ts';
import { createRoom, defaultShape, getRoomShape, newPlanV, paintFloorCells, shapeHasApart, shapesFor, startSpotsOf, type Room } from './room.ts';
import { cleanDisplayName, cleanInnName, defaultTavernName, lookAllowed } from './clothing.ts';
import { emptyLakeside } from './woodcut.ts';
import { emptyTavern } from './tavern.ts';
import { getDrinkType, getFoodType } from './materials.ts';
import type { FurnitureItem } from './types.ts';
import type { Facing, MaterialId, StyleKind } from './types.ts';

/** The modular bar piece (modularBar.ts BAR_PIECE; spelled here to keep the import graph flat). */
const BAR_PIECE = 'bar';
/** The stove's start spot per tavern shape in the OLD geometry (kitchen annex below, save 41): only addStove on an old save uses it. */
const LEGACY_STOVE_SPOT: Record<string, { x: number; y: number }> = {
  square_shop: { x: 160, y: 384 }, long: { x: 96, y: 640 }, l_shape: { x: 160, y: 512 }, plus: { x: 128, y: 384 }, wide_hall: { x: 160, y: 320 },
};
import { wearRoom } from './restore.ts';
import { giveCellar } from './cellarRooms.ts';
import { starterGrant } from './tailorStall.ts';
import { footprintCenter } from './placing.ts';
import { STASH_PIECE, stashSpot } from './stashStart.ts';
import { barStart, type StartVariant } from './startBar.ts';
import { REALM_GEN } from './config/realm.ts';

export interface NewPlayerConfig {
  playerId: number;
  name: string;
  innName: string;
  hotelRoomId: number;
  shopRoomId: number;
  farmRoomId: number;
  lakesideRoomId: number;
  gems: number;
  materials: Partial<Record<MaterialId, number>>;
  look: AvatarLook;
  /** Room shapes (roomShapes.json) the player picked for the hotel room and the shop. */
  hotelShape: string;
  shopShape: string;
  /** REALM S2: the block realm's terrain seed (the API rolls one for a new game); absent = a hash of the player's id and name. */
  realmSeed?: number;
  /** TRIAL (owner Q85): 'bar' = the shabby START BEHIND YOUR BAR tavern (startBar.ts barStart); missing = today's start. */
  start?: StartVariant;
  /** Set only to rebuild a game from before 22 Dec 2026 (OPENING_BEFORE_22DEC). */
  opening?: 'before22dec';
}

export const DEFAULT_NEW_PLAYER: NewPlayerConfig = {
  playerId: LOCAL_PLAYER_ID,
  name: LOCAL_PLAYER_NAME,
  innName: DEFAULT_INN_NAME,
  hotelRoomId: START_HOTEL_ROOM_ID,
  shopRoomId: START_SHOP_ROOM_ID,
  farmRoomId: START_FARM_ROOM_ID,
  lakesideRoomId: START_LAKESIDE_ROOM_ID,
  gems: START_GEMS,
  materials: { ...START_MATERIALS },
  look: { ...START_LOOK },
  hotelShape: defaultShape('hotel'),
  shopShape: defaultShape('shop'),
};

/** The game as it opened before 22 Dec 2026: the tavern with the brewhouse wing and the full opening set (six seats). For the tests of saves from then. */
export const OPENING_BEFORE_22DEC: NewPlayerConfig = { ...DEFAULT_NEW_PLAYER, shopShape: 'square_shop', opening: 'before22dec' };

/** What the player chooses when a new game starts (character creation and the room shapes). */
export interface NewPlayerChoice {
  name: string;
  /** The Inn's name (MB-1); optional since ONBOARD-1: empty or missing = "<Name>'s Tavern". */
  innName?: string;
  look: AvatarLook;
  hotelShape: string;
  /** Ignored since 18 Nov: every tavern is the one fixed shape (with its kitchen annex), nobody picks it any more. */
  shopShape?: string;
  /** TRIAL (owner Q85): 'bar' = start behind your own bar (startBar.ts); missing or 'classic' = today's start. */
  start?: StartVariant;
}

/**
 * The new player config for a choice, or null when the choice is not allowed (a name that is not
 * clean, clothing that is not free, a colour not in the lists, a shape not for that room kind).
 */
export function configForChoice(choice: NewPlayerChoice): NewPlayerConfig | null {
  const name = cleanDisplayName(choice.name);
  if (!name || !lookAllowed(choice.look)) return null;
  // ONBOARD-1: nobody is asked for a tavern name any more; blank or missing = "<Name>'s Tavern" (a given clean name still wins, e.g. a later rename).
  const given = choice.innName !== undefined && choice.innName.trim() !== '';
  const typed = given ? cleanInnName(choice.innName) : null;
  if (given && !typed) return null;
  const innName = typed ?? defaultTavernName(name);
  if (!shapesFor('hotel').some((s) => s.id === choice.hotelShape)) return null;
  return { ...DEFAULT_NEW_PLAYER, name, innName, look: { ...choice.look }, materials: { ...START_MATERIALS, ...START_FARM_SEEDS }, hotelShape: choice.hotelShape, shopShape: defaultShape('shop'), ...(choice.start === 'bar' ? { start: 'bar' as const } : {}) };
}

/** How an unlocked style is stored in Player.unlockedStyles (floor and wall ids may match). */
export function styleKey(kind: StyleKind, id: string): string {
  return `${kind}:${id}`;
}

/** A brand new game for one player. The start gems and materials go through the ledger. */
/** A new farm starts with a patch of soil (FARM_START_SOIL); the player adds or removes soil for free. */
function startFarmRoom(room: Room): Room {
  const { c, r, w, h } = FARM_START_SOIL;
  return paintFloorCells(room, { c, r }, { c: c + w - 1, r: r + h - 1 }, SOIL_STYLE);
}

/** A new tavern's menu (step S3): the early dish is on from the start, so the stove has something to do in the first minutes (a dish only sells while it is in stock). */
function startMenu(): Record<string, { on: boolean; price: number }> {
  const dish = getFoodType(TAVERN_START_DISH);
  return { [dish.id]: { on: true, price: dish.baseValue } };
}

export function createNewPlayer(config: NewPlayerConfig = DEFAULT_NEW_PLAYER, at = 0): GameState {
  const old = config.opening === 'before22dec';
  // KITCHEN APART (SAVE 56): a shape with back rooms builds the tavern apart (createRoom) and uses its own start spots.
  const shopStart = startSpotsOf({ shape: config.shopShape, ...(shapeHasApart(config.shopShape) ? { backRooms: 'apart' as const, ...(old ? {} : { planV: newPlanV(config.shopShape) }) } : {}) });
  // MODULAR BAR (19 Nov): the bar = one-cell pieces from shopStart.bar to bar_end (facing down, the kitchen annex behind it), then the dining table with its
  // chairs, the bar stools, the brewing barrel and the stove.
  const first = shopStart?.bar ?? { x: BUILD_CELL * 4 + BUILD_CELL / 2, y: BUILD_CELL * 7 };
  const last = shopStart?.bar_end ?? { x: first.x + (TAVERN_START_BAR_PIECES - 1) * BUILD_CELL, y: first.y };
  const barCells = Array.from({ length: Math.round((last.x - first.x) / BUILD_CELL) + 1 }, (_, k) => ({ x: first.x + k * BUILD_CELL, y: first.y }));
  const startItems: FurnitureItem[] = [
    ...barCells.map((at) => ({ typeId: BAR_PIECE as string, at, facing: 'down' as Facing })),
    // A shape without a spot for a piece (a short bar has room for one bar stool or none) leaves it out.
    ...(old ? TAVERN_FULL_ITEMS : TAVERN_START_ITEMS).filter((s) => !shopStart || shopStart[s.key] !== undefined).map((s) => ({ typeId: s.typeId as string, at: shopStart?.[s.key] ?? { x: s.x, y: s.y }, facing: s.facing as Facing })),
  ].map((s, k) => ({ uid: k + 1, typeId: s.typeId, ownerId: config.playerId, roomId: config.shopRoomId, x: s.at.x, y: s.at.y, facing: s.facing, onItemUid: null }));
  // The register stands ON the first bar piece (the checkout end), the tap stand on the shape's tap_stand piece (step T1); the start ale is loaded on its first tap.
  const pieces = startItems.filter((i) => i.typeId === BAR_PIECE);
  const tapAt = shopStart?.tap_stand ?? { x: first.x + 2 * BUILD_CELL, y: first.y };
  const tapPiece = pieces.find((p) => p.x === tapAt.x && p.y === tapAt.y) ?? pieces[Math.min(2, pieces.length - 1)]!;
  const riders = [
    { uid: startItems.length + 1, typeId: 'register', ownerId: config.playerId, roomId: config.shopRoomId, x: pieces[0]!.x, y: pieces[0]!.y, facing: 'down' as const, onItemUid: pieces[0]!.uid },
    { uid: startItems.length + 2, typeId: 'tap_stand', ownerId: config.playerId, roomId: config.shopRoomId, x: tapPiece.x, y: tapPiece.y, facing: 'down' as const, onItemUid: tapPiece.uid },
  ];
  startItems.push(...riders);
  const stand = riders[1]!;
  // 3e FOOD STASH: the serving hatch stands in the kitchen annex next to the stove (dishes are served from it; it starts empty).
  const made0 = createRoom(config.shopRoomId, 'shop', 1, config.playerId, config.shopShape);
  if (old) delete made0.planV;
  const shopRoom = made0.planV === 4 ? wearRoom(made0) : made0; // a bit run down: the player mends it (restore.ts)
  const stove = startItems.find((i) => i.typeId === 'stove');
  const hatchSpot = shopStart?.[STASH_PIECE];
  const hatchAt = hatchSpot ? { ...hatchSpot, facing: 'down' as const } : stashSpot(shopRoom, startItems, stove ? footprintCenter(stove, stove.typeId) : null);
  if (hatchAt) startItems.push({ uid: startItems.length + 1, typeId: STASH_PIECE, ownerId: config.playerId, roomId: config.shopRoomId, x: hatchAt.x, y: hatchAt.y, facing: 'down', onItemUid: null });
  const empty: GameState = {
    player: {
      id: config.playerId,
      name: config.name,
      innName: config.innName,
      level: START_PLAYER_LEVEL,
      xp: START_XP,
      wallet: { gold: 0, gems: 0 },
      materials: {},
      unlockedStyles: [styleKey('floor', START_FLOOR_STYLE), styleKey('wall', START_WALL_STYLE)],
      gear: [],
      equipped: newEquipped(true),
      potions: 0,
      wardrobe: {},
      hotelRoomId: config.hotelRoomId,
      shopRoomId: config.shopRoomId,
      farmRoomId: config.farmRoomId,
      lakesideRoomId: config.lakesideRoomId,
      biggest: {},
      mineVisits: 0,
      mineDeepest: 1,
      seen: {},
      bookOpenedAt: at,
      bookRewards: [],
      splicesFound: [],
      packsOpened: {},
      recipes: newPlayerRecipes(),
      pet: null,
      dog: null,
      // STAGED DISCOVERY (staging.ts): a new save shows the tavern + square first; older saves (no field) keep everything open.
      staged: true,
      // TOOLS 21 DEC: this player takes the free tools in play (no old-save grant, toolNeed.ts migrateEquipped).
      toolsInPlay: true,
    },
    look: { ...config.look },
    rooms: [
      createRoom(config.hotelRoomId, 'hotel', 1, config.playerId, config.hotelShape),
      shopRoom,
      startFarmRoom(createRoom(config.farmRoomId, 'farm', 1, config.playerId)),
      createRoom(config.lakesideRoomId, 'lakeside', 1, config.playerId),
    ],
    items: startItems,
    hotbar: Array.from({ length: HOTBAR_SLOTS }, () => null),
    bag: emptyBag(),
    currentRoomId: config.hotelRoomId,
    nextUid: startItems.length + 1,
    ledger: [],
    hintsDone: 0,
    quests: { claimed: [] },
    run: null,
    lakeside: emptyLakeside(config.lakesideRoomId),
    realm: newRealm(config.realmSeed ?? realmSeedFrom(config.playerId, config.name), undefined, REALM_GEN),
    worlds: emptyWorlds(),
    // The start barrel holds a brew that is ready to collect.
    tavern: { ...emptyTavern(config.shopRoomId, at), menu: startMenu(), taps: [{ standUid: stand.uid, slot: 0, drink: TAVERN_START_DRINK, mugs: TAVERN_START_MUGS }] },
    playerCreated: false,
  };
  // EI-R1: the start clothes are real wardrobe copies, given through the same 'start' entry. EI-R2: only the top and bottoms picked in
  // the maker (tailorStall.ts starterGrant); the other starter pieces are a few gems each at the tailor (The Loose Thread).
  const state = applyChange(empty, { reason: 'start', gems: config.gems, materials: config.materials, addClothing: starterGrant(config.look) }, at);
  if (!state) throw new Error('bad new player config');
  // The start furniture (counter, stall table) is in the Book from the start.
  let seen = state.player.seen;
  for (const item of state.items) seen = addSeen(seen, item.typeId, 1, at);
  // The cellar is there from the start (owner 30 Dec), bare and a bit run down; a game from before had to buy it.
  const withSeen = { ...state, player: { ...state.player, seen } };
  const made = arrangeState(old ? withSeen : giveCellar(withSeen, at));
  return config.start === 'bar' ? barStart(made) : made;
}

/**
 * Puts the shop's start furniture (counter, stall_table) in the shop room of an old save that has
 * none: at its fixed spot if it fits there, else on the first free spot (scanning the floor), else
 * (the stall_table only) into the inventory. The shop always ends with exactly one counter.
 */
export function addShopStartItems(state: GameState): GameState {
  const roomId = state.player.shopRoomId;
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return state;
  let s = state;
  for (const start of SHOP_START_ITEMS) {
    if (start.typeId === 'counter' && s.items.some((i) => i.typeId === 'counter' && i.roomId === roomId)) continue;
    if (start.typeId !== 'counter' && s.items.some((i) => i.typeId === start.typeId)) continue;
    const type = getFurnitureType(start.typeId);
    const spots: { x: number; y: number }[] = [{ x: start.x, y: start.y }];
    for (let y = type.d; y <= room.h; y += 16) for (let x = type.w / 2; x <= room.w - type.w / 2; x += 16) spots.push({ x, y });
    const spot = spots.find((p) => canPlace(room, s.items, type, p.x, p.y, start.facing));
    const placed = spot !== undefined || start.typeId === 'counter';
    const at = spot ?? { x: start.x, y: start.y };
    const item = {
      uid: s.nextUid,
      typeId: start.typeId,
      ownerId: s.player.id,
      roomId: placed ? roomId : null,
      x: placed ? at.x : 0,
      y: placed ? at.y : 0,
      facing: start.facing,
      onItemUid: null,
    };
    s = { ...s, items: [...s.items, item], nextUid: s.nextUid + 1 };
  }
  return s;
}

/** The state with its hotbar and bag layout matched to its inventory (bag.ts arrangeSlots). */
export function arrangeState(state: GameState): GameState {
  const l = arrangeForInventory({ hotbar: state.hotbar, bag: state.bag }, state.items, state.player.materials, state.player.gear);
  // EI-R2: the look is kept as saved. Before, drawnLook (a 2D-only limit: CH1 layer PNGs) turned every top but the tunic and jerkin
  // into the tunic and every bottoms into trousers on each load, so 3D players lost what they wore. The frozen 2D team page copes.
  return { ...state, hotbar: l.hotbar, bag: l.bag };
}

/**
 * The tavern for an old save (step 9t, migration 12 -> 13): a round table, 2 bar stools and a
 * brewing barrel with root ale ready go into the bag (ledger 'tavern_gift'), and the tavern starts
 * empty with introSeen false, so the game explains it once.
 */
export function addTavern(state: GameState, at: number): GameState {
  // What this migration gave then (a table, two stools and the barrel; TAVERN_START_ITEMS has changed since): kept as a list so old saves migrate the same.
  const gift = applyChange(state, { reason: 'tavern_gift', addFurniture: ['table', 'bar_stool', 'bar_stool', 'brewing_barrel'], note: 'the shop is a tavern now' }, at);
  if (!gift) throw new Error('cannot add the tavern');
  const barrel = gift.items.find((i) => i.typeId === 'brewing_barrel' && i.uid >= state.nextUid);
  return {
    ...gift,
    tavern: { ...emptyTavern(gift.player.shopRoomId, at), introSeen: false, brews: barrel ? [{ barrelUid: barrel.uid, drink: TAVERN_START_DRINK, readyAt: at }] : [] },
  };
}

/**
 * The kitchen for an old save (step K1, migration 20 -> 21): cooking moved from the farm's pot to the tavern, so
 * the tavern gets ONE stove (ledger 'tavern_gift'). It goes on its start spot (the shape's shopStart) when that
 * spot is free, else into the bag. Nothing else changes: planted crops, the bag and the farm stay as they are.
 * A save that already has a stove keeps it (no second one).
 */
export function addStove(state: GameState, at: number): GameState {
  const base: GameState = { ...state, tavern: { ...state.tavern, cooks: state.tavern.cooks ?? [] } };
  if (base.items.some((i) => getFurnitureType(i.typeId).cooks)) return base;
  const gift = applyChange(base, { reason: 'tavern_gift', addFurniture: ['stove'], note: 'cooking moved to the tavern' }, at);
  if (!gift) throw new Error('cannot add the stove');
  const stove = gift.items.find((i) => i.typeId === 'stove' && i.uid >= base.nextUid);
  const room = gift.rooms.find((r) => r.id === gift.tavern.roomId);
  // An old save's tavern (no annexAbove, migration 41 -> 42 turns it later) uses the stove spot of the old geometry.
  const spot = room ? (room.annexAbove === true ? startSpotsOf(room)?.stove : LEGACY_STOVE_SPOT[room.shape]) : undefined;
  if (!stove || !room || !spot || !canPlace(room, gift.items.filter((i) => i.uid !== stove.uid), getFurnitureType('stove'), spot.x, spot.y, 'down')) return arrangeState(gift);
  const placed = { ...stove, roomId: room.id, x: spot.x, y: spot.y, facing: 'down' as const };
  return arrangeState({ ...gift, items: gift.items.map((i) => (i.uid === stove.uid ? placed : i)) });
}

/**
 * The bar for an old save (step T1, migration 23 -> 24): the counter becomes a surface, and the tavern gets a register and a tap stand
 * (ledger 'tavern_gift'). They go ON the bar, side by side, on the first free cells; a piece that does not fit stays in the bag
 * (the caller can tell: it has roomId null). Taps start empty: the drinks in the bag stay in the bag. A save that already has one
 * of them keeps it (no second one).
 */
export function addBarFittings(state: GameState, at: number): GameState {
  let s: GameState = { ...state, tavern: { ...state.tavern, taps: state.tavern.taps ?? [] } };
  let gifted = false;
  const room = s.rooms.find((r) => r.id === s.tavern.roomId);
  for (const rider of TAVERN_START_RIDERS) {
    if (s.items.some((i) => i.typeId === rider.typeId)) continue;
    const gift = applyChange(s, { reason: 'tavern_gift', addFurniture: [rider.typeId], note: 'the bar has a register and taps now' }, at);
    if (!gift) throw new Error('cannot add the bar fittings');
    s = gift;
    gifted = true;
    const item = s.items.find((i) => i.typeId === rider.typeId && i.uid >= state.nextUid);
    const bar = s.items.find((i) => i.roomId === s.tavern.roomId && i.typeId === 'counter');
    if (!item || !room || !bar) continue;
    const type = getFurnitureType(rider.typeId);
    const fr = footprintRect(bar, getFurnitureType('counter'));
    // The first free cell along the bar's long side, starting from the left (or the top).
    const along = fr.w >= fr.h;
    const x = along ? fr.x + BUILD_CELL / 2 + (rider.dx + BUILD_CELL) : fr.x + BUILD_CELL / 2;
    const y = along ? fr.y + fr.h : fr.y + BUILD_CELL + (rider.dx + BUILD_CELL);
    const spot = snapToSurface(room, s.items.filter((i) => i.uid !== item.uid), type, x, y, 'down');
    if (!spot) continue;
    s = { ...s, items: s.items.map((i) => (i.uid === item.uid ? { ...i, roomId: room.id, x: spot.x, y: spot.y, facing: 'down' as const, onItemUid: spot.onItemUid } : i)) };
  }
  return gifted ? arrangeState(s) : s;
}
