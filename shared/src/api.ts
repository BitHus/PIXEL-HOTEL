// The GameAPI interface. The client talks only to this.
// LocalGameAPI (steps 2-9) runs the shared rules in the browser; RemoteGameAPI (step 10) talks to the server.
// Methods are added in later steps as they are needed.

import type { PotResult, RecipeBookView, StepsClaimed } from './recipes.ts';
import type { QuestBoard } from './questBoard.ts';
import type { LevelCard } from './levelGifts.ts';
import type { TavernGiftView } from './tavernGiftSpots.ts';
import type { SurveyBoard } from './realm/surveyor.ts';
import type { PondCharm, PondRenownGain } from './realm/pondCharm.ts';
import type { SkillsView } from './skills.ts';
import type { StageView } from './staging.ts';
import type { DogPlace, DogProblem, DogView } from './dog.ts';
import type { BookTab } from './book.ts';
import type { BarId, ClosedFind, CropId, DrinkId, DrinkTier, FoodId, FurnitureItem, GearId, MaterialId, Player, Point, Facing, Rank, SeedId, StyleKind, HandSlot, Equipped } from './types.ts';
import type { PlacedPlace } from './placedPlaces.ts';
import type { FishInput, FishSession } from './fishing.ts';
import type { BaitAim } from './fishBait.ts';
import type { FishLine } from './fishMarket.ts';
import type { BiteNow } from './fishBites.ts';
import type { FishSpot } from './fishSpots.ts';
import type { ChopKind } from './woodcut.ts';
import type { WoodsHitResult, WoodsNodeView } from './woods.ts';
import type { RoomLevel } from './config.ts';
import type { NewPlayerChoice } from './newPlayer.ts';
import type { Avatar, AvatarLook } from './avatar.ts';
import type { Room } from './room.ts';
import type { WorldType } from './worldType.ts';
import type { ShowcaseView } from './showcase.ts';
import type { FishSize } from './fishMarket.ts';
import type { TrophyMoment } from './fishing.ts';
import type { GiftItem, GiftOut } from './types.ts';
import type { SideWall, SnapMode } from './freePlace.ts';
import type { NightCard, NightRefusal } from './tavernNight.ts';
import type { RenownView } from './renown.ts';
import type { HouseView } from './houseView.ts';
import type { Crumb } from './tableTidy.ts';
import type { SignatureView } from './signature.ts';
import type { CommissionBoard, CommissionRefusal } from './commissions.ts';
import type { EveningGift, EveningGuestView, EveningRefusal, EveningWhich } from './eveningGuest.ts';
import type { WishGroupView } from './wishGroup.ts';
import type { WishGroupRefusal } from './wishGroupArrive.ts';
import type { WeekCravings } from './cravings.ts';
import type { CalendarWeek, WeeklyRoundUp } from './tavernCalendar.ts';
import type { WeekThing } from './thisWeek.ts';
import type { GoodsKind, SquareView, StallId } from './square.ts';
import type { TodayExtras, TownToday } from './squareBoardToday.ts';
import type { TownTalkFacts } from './townTalk.ts';
import type { CastleView } from './castle.ts';
import type { BigCatchView } from './bigCatch.ts';
import type { VisitorsView } from './visitors.ts';
import type { ErrandView } from './errands.ts';
import type { MixHarvest } from './farm.ts';
import type { FarmBoxView } from './farmOrders.ts';
import type { RatsRound } from './cellarRats.ts';
import type { LanternProblem, MidwinterServeNote, MidwinterView } from './events/midwinter.ts';
import type { MidwinterStallView, MidwinterStallProblem } from './events/midwinterTickets.ts';
import type { SeasonLook } from './seasons.ts';
import type { AwaySummary } from './awaySummary.ts';
import type { ClawInput, ClawOutcome, ClawRefusal, ClawView } from './claw.ts';
import type { TrophyClaim, TrophyRow } from './trophies.ts';
import type { CarnivalProblem, CarnivalView } from './carnivalGames.ts';
import type { CarnivalGameId } from './carnivalGrounds.ts';
import type { CarnivalPrize } from './carnivalPrizes.ts';
import type { GoldExchangeView } from './goldFurni.ts';
import type { DropProblem, RoomDrop } from './roomDrops.ts';
import type { ActiveEmote } from './emotes.ts';
import type { UseResult } from './itemUse.ts';
import type { ChatLine } from './gameState.ts';
import type { SeatSpot } from './seats.ts';
import type { BagLayout, BagTab, SlotLayout, SlotRef } from './bag.ts';
import type { DungeonInput, DungeonRun, RunBag, RunPlace } from './dungeon/run.ts';
import type { DailyCryptView } from './dungeon/dailyRun.ts';
import type { ShopGearId } from './gear.ts';
import type { MineGearId } from './mineGear.ts';
import type { GainList } from './gains.ts';
import type { GrantedSurprise } from './surpriseGrant.ts';
import type { OpenedFind, RunFind } from './closedFinds.ts';
import type { PackFind } from './packs.ts';
import type { BlockProblem } from './blocks.ts';
import type { UndoCell } from './blockUndo.ts';
import type { Guest, Mess } from './tavern.ts';
import type { Brew } from './brewing.ts';
import type { Cook, StirGrade } from './cooking.ts';
import type { Work } from './stations.ts';
import type { Cask, CaskView } from './casks.ts';
import type { Tap } from './taps.ts';
import type { StashSlot } from './stash.ts';
import type { LowStockMark } from './refill.ts';
import type { TavernEvent } from './guests.ts';
import type { TrayMug } from './tray.ts';
import type { SplicePreview } from './splice.ts';
import type { BenchSlot, BenchTryResult } from './bench.ts';
import type { RestoreJob } from './restore.ts';
import type { RealmGameAPI } from './realm/api.ts';

/** ROOM DROPS: the drops of the room you are in after a step, and what happened in it. */
export interface RoomDropsView {
  roomId: number;
  drops: RoomDrop[];
  /** Taken into the bag this step (the fly-in), with the gains to pop up. */
  picked: RoomDrop[];
  gains: GainList;
  /** True when a drop could not go in this step because the bag is full (a "Bag full" toast). */
  bagFull: boolean;
  /** Drops whose life ended and went back to the bag (any room). */
  banked: RoomDrop[];
}

export type DropItemReply = { ok: true; drop: RoomDrop } | { ok: false; problem: DropProblem };

export interface RoomState {
  room: Room;
  /** The items placed in this room. */
  items: FurnitureItem[];
  avatars: Avatar[];
}

export interface Inventory {
  /** Furniture not placed in any room (roomId null). */
  furniture: FurnitureItem[];
  materials: Partial<Record<MaterialId, number>>;
  /** Furniture type ids per hotbar slot (null = empty). */
  hotbar: (string | null)[];
  /** Which type sits in which bag slot (Furniture and Materials tabs). */
  bag: BagLayout;
}

/** Where a ghost was put when the player pressed ✓ (the same input the ghost was planned from). */
export interface PlaceAt {
  /** Footprint center the ghost aims at, world px (unsnapped). */
  center: Point;
  facing: Facing;
  /** False while Shift is held (no 4 px snap). FP1: 'grid' = Snap to grid is on (small decor goes to cell middles). */
  snap: SnapMode;
  /** FP1: the turn of a placeFree piece (degrees, a multiple of PLACE_FREE_ROT_STEP). Absent = 0. */
  rot?: number;
  /** FP1: a wall piece aimed at a side or front wall: then `center` is the point at that wall's floor edge and `mid` the height of the piece's middle (px). Absent = a back wall. */
  side?: SideWall;
  mid?: number;
}

export interface SitResult {
  /** Path to the seat's nearest reachable approach point (starts at the avatar). */
  path: Point[];
  /** The seat the avatar slides onto on arrival (SEAT_SLIDE_MS), and its pose (sit or lie). */
  seat: SeatSpot;
}

/**
 * Item results are the player's items in the current room plus the inventory furniture.
 * null = refused (the request did not fit the rules).
 */
export type ItemsResult = FurnitureItem[] | null;

/** The tavern as the client sees it (step 9t). */
export interface TavernView {
  roomId: number;
  /** CEL-2: the tavern plus its attached cellar room (where machines work); the tavern is first. */
  workRooms: number[];
  /** The cellar room, when it is built. */
  cellarRoomId?: number;
  guests: Guest[];
  /** Coins and dishes left on table spots. */
  mess: Mess[];
  /** The guests whose orders the player will carry next, in order. */
  serveQueue: number[];
  /** CR5 (look only): true while the avatar walks to the taps to pour the next queued drink (a press then waits for the pour). */
  toTap?: boolean;
  /** COD-1: the waiter's tray (poured mugs and dishes, at most TRAY_MAX). */
  tray: TrayMug[];
  /** D22: how many the tray holds now (pitcher.ts trayMaxFor: TRAY_MAX, the skill, BIG_TRAY_MAX from the renown rank). Absent = TRAY_MAX. */
  trayMax?: number;
  /** What brews in the barrels (barrel uid, drink, the time it is ready). */
  brews: Brew[];
  /** What cooks on the stoves (stove uid, dish, how many, the time it is ready; step K1). */
  cooks: Cook[];
  /** THE KITCHEN CHAIN: the batches on the mill, the prep tables and the oven (stations.ts). */
  works: Work[];
  /** The drinks on the taps (stand uid, slot, drink, mugs; step T1). */
  taps: Tap[];
  /** 3e FOOD STASH: the plates in the stash slots (piece uid, slot, dish, plates). */
  stash: StashSlot[];
  /** 3e REFILL LOOP: what each tap / stash slot held last ('tap:uid:slot' / 'stash:uid:slot'). */
  lastLoaded: Record<string, MaterialId>;
  /** 3e: the pieces that need a refill (a slot low or run dry), for the marker in the world (refill.ts lowStockMarks). */
  lowStock: LowStockMark[];
  /** The casks ripening on the keg racks (rack uid, slot, drink, mugs, start; step K2). */
  casks: Cask[];
  /** CEL-5: the highest tier of each keg rack (rack uid -> vintage or reserve; reserve only in a cellar of level 2 or more). */
  caskCaps: Record<number, 'vintage' | 'reserve'>;
  /** The tavern's appeal 0..100 (placed items, decor too, plus the styles; it sets how fast guests come). */
  appeal: number;
  /** WG8b: the garden view of a made pond by the tavern door (its appeal is inside `appeal`); absent in older API answers. */
  garden?: PondCharm;
  /** The API's clock when this was read (to count down a brew). */
  at: number;
  /** False in an old save until markTavernIntroSeen (the one-time toast that explains the tavern). */
  introSeen: boolean;
  /** OA-14: the OPEN sign (false = closed: no new guests). */
  open: boolean;
  /** LW9 (read-only, look only): ms until the guest timer fires next and the id the first guest of that group gets (the road walkers' picture). Optional. */
  arrival?: { inMs: number; nextId: number };
  /** K1 slice 3: the running tavern night (ms left, in the last round), or null. */
  night: { leftMs: number; lastRound: boolean } | null;
  /** K1 slice 3: the card of a night that is over and not yet closed, or null. */
  nightCard: NightCard | null;
  /** K1 slice 3: ms until the bell may ring again (0 = now). */
  nightRestMs: number;
  /** K1 slice 4: the renown ladder (rank, bar, the next 3 unlocks, ranks waiting to be collected). */
  renown: RenownView;
  /** K1 slice 6: the drink and dish guests crave this week (empty before renown rank 2): a star on menu rows and order chips. */
  craved: string[];
  /** D-TR2 + D-TR15: the house cheer gauge and the packed house marks (houseView.ts). Optional (a view without it shows nothing). */
  house?: HouseView;
  /** D-TR4 WIPE-DOWN: the live crumb marks (seat key + world px; tableTidy.ts). Optional (missing = none). */
  crumbs?: Crumb[];
  /** V8: the thanks pouch and the evening chest that wait to be opened (at most one of each; tavernGiftSpots.ts). Optional (missing = none). */
  gifts?: TavernGiftView[];
  /** D-TR6 HOUSE SIGNATURE: the current signature dish, or null while none (signature.ts). Optional (missing = none). */
  signature?: SignatureView | null;
  /** The first goal, company at the table (secondTable.ts chairsMissing), or null while it is not open. Optional (missing = not open). */
  company?: { missing: number; buy: number } | null;
}

/** One row of the Menu panel: a drink or dish the player owns or has set, with its menu choice and the last prices paid. */
export interface MenuRowView {
  id: MaterialId;
  on: boolean;
  price: number;
  baseValue: number;
  stock: number;
  /** The last prices guests paid (oldest first, at most MENU_HISTORY_LENGTH). */
  history: number[];
}

/**
 * What the tavern tells the client: the guests' events (tavern.ts TavernEvent) and what the own
 * avatar does while serving. The client animates paths and draws; it decides nothing.
 */
export type TavernClientEvent =
  | TavernEvent
  /** The own avatar walks this path (to the bar, to a table). Starts at the avatar. */
  | { t: 'walk'; path: Point[] }
  /** COD-1: the tray changed (first mug = the one drawn in the hand; empty = hands free). */
  | { t: 'tray'; mugs: TrayMug[] }
  /** COD-1: the pour wait at the taps was dropped (the player went to serve a guest instead). */
  | { t: 'pour_cancel' }
  /** 2.27 ON THE HOUSE: a seated guest got a free mug (renown 0 = the night's cap reached or no night). */
  | { t: 'treat'; guestId: number; item: MaterialId; renown: number }
  /** G2: the avatar stands at the taps and waits for the player to hold the pour (pourHeld). */
  | { t: 'pour_ready'; /** NO_GUEST (0) = the player chose the tap, the mug is for the tray (pourAt). */ guestId: number; item: MaterialId; standUid: number; slot: number }
  /** G2: the pour was released: the grade of the fill (a perfect one pays a tip on delivery). */
  | { t: 'poured'; grade: 'under' | 'perfect' | 'over'; /** The player skipped the pour: a plain full mug. */ skipped?: true }
  /** The order was put on the guest's table spot. */
  | { t: 'served'; guestId: number; item: MaterialId; spot: Point; /** The mug was a perfect pour (the guest raises it). */ perfect?: boolean; /** MW2: what the serve did for Midwinter Lights (absent outside it). */ midwinter?: MidwinterServeNote }
  /** GP2 THE WHOLE ROUND: a table group got all its orders on one tray trip and raises a toast (`tip` = the group tip in total). */
  | { t: 'whole_round'; guestIds: number[]; tip: number }
  /** GP3-10 PAIRINGS: a drink + dish pairing at one table (renown only). */
  | { t: 'pairing'; drink: string; dish: string }
  /** 2.13: a riddle was guessed (`hit` = it fit every clue, `tip` the riddle tip). */
  | { t: 'riddle'; guestId: number; item: MaterialId; hit: boolean; tip: number }
  /** The player took the coins (and a tipped gem) of a table spot (`gains` = the gold and the gems, for the popup). */
  | { t: 'collected'; messId: number; coins: number; spot: Point; gains: GainList }
  /** The player cleared an empty mug or plate. */
  | { t: 'cleared'; messId: number; spot: Point }
  /** The serve queue changed (a tap was added or used). */
  | { t: 'queue'; queue: number[] }
  /** The avatar stands at the taps and pours one mug (step T1): `ms` long (POUR_MS), at the stand `standUid`; the clink and the pour animation. */
  | { t: 'pour'; guestId: number; item: MaterialId; standUid: number; ms: number }
  /** The tap holding the drink was empty when the avatar came to pour: the order stays open (step T1). */
  | { t: 'tap_empty'; guestId: number; item: MaterialId }
  /** 3e: the stash held no plate of the ordered dish (when tapped, or when the avatar came to fetch it): the order stays open. */
  | { t: 'stash_empty'; guestId: number; item: MaterialId }
  /** 3e REFILL LOOP: a serve took the LAST mug of a tap (kind 'tap', n = the tap's number in the Taps panel) or the last plate of a stash slot (kind 'stash', n = the slot number). */
  | { t: 'ran_dry'; kind: 'tap' | 'stash'; uid: number; slot: number; n: number; item: MaterialId }
  /** C6: a guest started singing ('start'; Join / Hush chip), the player joined or hushed, or the song ended. */
  | { t: 'song'; guestId: number; phase: 'start' | 'joined' | 'hushed' | 'end' };

/** The walk to the spot behind the counter (step 7). */
export interface ServeResult {
  /** The path to the spot behind the counter (starts at the avatar). */
  path: Point[];
  /** The way the avatar faces once there (toward the customers). */
  facing: Facing;
}

/** What a Book reward gave (step BG4). `gains` is the gems as a gains list, for the popup. */
export interface BookClaim {
  // ECON-1: the fixed reward and the rolled gems together (gold is the rare trade money now).
  gems: number;
  gains: GainList;
}

/** A pack that was opened (step BG8): what each roll gave (for the pop animation and the toasts) and the gains list for the popups. */
export interface PackOpenResult {
  packId: string;
  finds: PackFind[];
  gains: GainList;
}

/** CS4: what a stall buy gave (gains may be empty for a hat or a style); first = the first catalog piece of the game. */
export interface StallBuyResult {
  gains: GainList;
  first: boolean;
}

export interface BuyResult {
  /** The new item in the bag. */
  uid: number;
  /** True for the first catalog purchase of the game (it goes straight into placing). */
  first: boolean;
  /** What the buy gave (step BG3). */
  gains: GainList;
}

/** The run in progress (step 9). `paused` after a reload until dungeonResume. */
export interface RunView {
  run: DungeonRun;
  paused: boolean;
}

/** How a run ended, after it was banked (step 9): for the death and leave screens. */
export interface RunResult {
  status: 'left' | 'dead';
  /** The crypt or (step 9c) the mine. */
  place: RunPlace;
  /** The mine: the visit ended because the lantern went out. */
  lanternOut: boolean;
  /** What came home (leaving, the boss, and half the bag's gold after death). */
  banked: RunBag;
  /** What died with the player or was left behind (full bag). */
  lost: RunBag;
  /** All the xp paid at the end: the run's own plus the new Book entries of what came home, the run chest's too. */
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  /** The floor the run ended on. */
  floor: number;
  /** The enemy that dealt the last hit (death screen), or null. */
  lastHitBy: string | null;
  /** RT2 TODAY'S CRYPT: crypt shards this run's end paid (the day's first clear); missing or 0 = none. */
  shards?: number;
  /** CRYPT TIERS: this run cleared this tier for the first time (its prize is in the bag at home). Missing = no. */
  tierCleared?: number;
}

/** The run after an input or a step; `result` is set once, when the run ended and was banked. */
export interface RunUpdate {
  run: DungeonRun;
  result: RunResult | null;
  /** What this call put in the run bag (chest, kill drop, mimic, rock), not what did not fit (step BG3). */
  gains: GainList;
  /** The pouches, the mine chest and the crypt's run chest this call put closed in the bag at home (closedFinds.ts). Missing = none. */
  finds?: RunFind[];
}

/** The farm as the client sees it (step BG6): counts for the Map card. The plants themselves are in Room.plants. */
export interface FarmView {
  roomId: number;
  level: RoomLevel;
  /** Fully grown plants waiting to be punched. */
  ripe: number;
  growing: number;
  /** Soil cells with nothing planted. */
  free: number;
  at: number;
  /** FH-C1: ripe and growing plants on your land (realm/plants.ts landRipeCounts). */
  land?: { ripe: number; growing: number };
}

/** One tree as the client sees it (step 9f). */
export interface TreeView {
  hits: number;
  /** ms until a stump is a tree again, or null for a standing tree (worked out at `at`). */
  regrowInMs: number | null;
}

/** The lakeside's trees (step 9f). `at` is the API's clock when it was read. */
export interface LakesideView {
  roomId: number;
  trees: TreeView[];
  at: number;
  /** F1 (FISH_DEPTH_ENABLED): the pond's hot spots now and the ms until they move (read the view again then). Absent = switched off. */
  fishSpots?: { spots: FishSpot[]; endsInMs: number };
  /** WHAT BITES NOW (fishBites.ts): 2 or 3 fish for the jetty, one the player never caught while there is one. Goes with fishSpots. */
  bites?: BiteNow[];
}

/** One swing at a tree (step 9f). */
export interface ChopUpdate {
  kind: ChopKind;
  hits: number;
  /** What a felled tree gave. */
  loot?: Partial<Record<MaterialId, number>>;
  /** The same as loot, as a gains list (empty unless the tree fell; step BG3). */
  gains: GainList;
  lakeside: LakesideView;
}

/** Walking to a cast spot (step 9f): the path (starting at the avatar), the spot and where the bobber lands. */
/** GP3-9: the dish (food id) used as bait and the family it aims at. */
export interface FishBait {
  dish: string;
  family: BaitAim;
}

export interface CastPlan {
  path: Point[];
  spot: Point;
  bobber: Point;
}

/** The fishing session after a call, and what it caught when it ended with a catch. */
export interface FishUpdate {
  session: FishSession;
  caught: { id: string; rank: Rank; cm: number | null; record: boolean; /** FISH RECORDS: 'first' = the first of its species, 'record' = a new best (record is true for both). */ recordKind?: 'first' | 'record'; /** WG5: caught in a MADE realm body (your own pond): the card says 'caught at home'. */ home?: boolean; /** THE WALL TROPHY (fishTrophy.ts): nearly its full length; `won` = its trophy is in the bag now. */ trophy?: TrophyMoment } | null;
  /** What the catch put in the bag: the fish or the fished-up thing (empty without a catch; step BG3). */
  gains: GainList;
  /** WG8b: a record from your own pond earned its renown one-off. */
  pondRenown?: PondRenownGain;
  /** F2 (lake, FISH_DEPTH_ENABLED): the catch streak after this line ended (present only when the line ended). */
  streak?: number;
  /** BAIT KEPT (fishEscape.ts): the bait dish that came back to the bag (a perfect hook, then the fish got away). */
  baitBack?: string;
  /** F-C WEEKLY WEIGH-IN (weighIn.ts): this week's target fish was landed: whether it is the week's best and the marks it newly passed
   *  (with what each paid). Absent for any other catch. */
  weighIn?: { best: boolean; bestG: number; marks: { id: 'bronze' | 'silver' | 'gold'; prize: string }[] };
  /** SURPRISE LADDER V5 (fishChest.ts): the line brought up a chest instead of a catch (`caught` is null): it is closed in the bag (closedFinds.ts). */
  chestFound?: ClosedFind;
  /** RARE FINDS (fishFinds.ts): what came up with the catch besides the fish (it is in `gains` too). */
  find?: 'merrow_scale' | 'drowned_star';
  /** V5: a chest was on the line and got away (missed, escaped): the casts it still waits for in this water (0 = gone). */
  chestLeft?: number;
}

/**
 * What a block request did (step BG5). 'placed', 'cracked' and 'broken' carry the room with its new
 * block layer; 'walk' = the cell was out of reach, the avatar walks closer (the client asks again on
 * arrival); 'refused' says why (a 'cooldown' is not an error).
 */
export type BlockResult =
  | { kind: 'placed'; room: Room; c: number; r: number; gains: GainList }
  /** `swept` (GP3-5 TOOL SWEEPS): the extra cells behind (c, r) the same swing hit (iron / steel pickaxe). */
  | { kind: 'cracked'; room: Room; c: number; r: number; hits: number; hardness: number; gains: GainList; swept?: { c: number; r: number }[] }
  | { kind: 'broken'; room: Room; c: number; r: number; gains: GainList; swept?: { c: number; r: number }[] }
  /** A seed went into a soil cell (step BG6). */
  | { kind: 'planted'; room: Room; c: number; r: number; gains: GainList; /** GP3-5 wide hoe: the extra cells of the row. */ extra?: { c: number; r: number }[] }
  /** A grown plant was punched and harvested: `gains` has what grew, the seed back and gems. */
  | { kind: 'harvested'; room: Room; c: number; r: number; gains: GainList; /** Step BG7: a clothing piece this harvest unlocked (id). */ clothing?: string; /** Step BG7: a splice recipe found by this harvest (pair key). */ recipe?: string; /** With `recipe`: what the plant really gave. */ mix?: MixHarvest }
  /** A second seed went into a planted cell (step BG7): it now grows the pair's new seed. */
  | { kind: 'spliced'; room: Room; c: number; r: number; gains: GainList }
  /** A plant that is not fully grown was punched: nothing happens, leftMs says how long it still needs. */
  | { kind: 'unripe'; c: number; r: number; leftMs: number }
  | { kind: 'walk'; path: Point[] }
  | { kind: 'refused'; problem: BlockProblem };

/** D7: what a tap on a toy block did (GameAPI.useToyBlock). */
export type ToyResult =
  | { kind: 'door'; room: Room; c: number; r: number; open: boolean }
  | { kind: 'ball'; room: Room; c: number; r: number; to: { c: number; r: number }; cells: number }
  | { kind: 'campfire'; c: number; r: number; path: Point[]; seat: Point; face: { dc: number; dr: number } }
  | { kind: 'walk'; path: Point[] }
  | { kind: 'refused'; problem: BlockProblem };

export interface GameAPI extends RealmGameAPI {
  /** The current player (gold, materials, rooms). */
  getPlayer(): Promise<Player>;
  /** STAGED DISCOVERY (staging.ts): which places and side features this save shows now, and the next one to come. */
  getStaging(): Promise<StageView>;
  /** F5-10 OLD-HAND START (oldHand.ts): true = 'skip the guide, open what I had' (a staged save opens everything); false = the Settings undo (stages it again). False = refused. */
  setOldHand(on: boolean): Promise<boolean>;
  /** L2c the carnival pet that follows you (companion.ts): an owned pet id = it walks with you, null = put away. False = refused. */
  setCompanion(id: string | null): Promise<boolean>;
  /** The room the player was in last (a new player starts in the hotel room). */
  currentRoomId(): Promise<number>;
  /** Enter a room and get its full state. The own avatar stands in the door zone. */
  enterRoom(roomId: number): Promise<RoomState>;
  /**
   * Step through an Inn door of the current room (step MB-2: suite - tavern - garden). The own avatar arrives on the matching door spot of the
   * other room and steps one cell down. Null = refused (no such door here, a dungeon or mine run is going, or the other room is missing).
   */
  useDoor(doorId: string): Promise<RoomState | null>;
  /** Ask to walk to a world point. Returns the path (world points, starting at the avatar) or null. */
  walk(to: Point): Promise<Point[] | null>;
  /** OWN-4: the client stopped the avatar where it stands (a pan cancelled the walk): the API forgets the old goal and stands there too, so the next walk starts from the same spot. */
  stopWalk(at: Point): Promise<void>;
  /**
   * Walk to an item with seats and sit or lie on it: the free seat nearest to `tap` (world px),
   * reached from its nearest reachable side. Null if no free seat can be reached.
   */
  sit(uid: number, tap?: Point): Promise<SitResult | null>;
  /** The current room's items and the inventory furniture (see ItemsResult). */
  getItems(): Promise<FurnitureItem[]>;
  /** R21-GT-3 (read only): how many of each furniture type and block stand in ALL your rooms, by id (the buy card's 'You have 4 (1 placed)'). */
  getPlacedCounts(): Promise<Record<string, number>>;
  /** Current stars on the player's landing door, even while visiting a public room. */
  getSuiteStars(): Promise<number>;
  /** R21-HB-E (read only): in which of your rooms each furniture type, block and thing on show stands, by id (the bag's 'Not in your bag. 2 in your tavern.'). */
  getPlacedPlaces(): Promise<Record<string, PlacedPlace[]>>;
  /** Place an inventory item in the current room. */
  placeItem(uid: number, at: PlaceAt): Promise<ItemsResult>;
  /** Move a placed item (items standing on it come along). */
  moveItem(uid: number, at: PlaceAt): Promise<ItemsResult>;
  /** Turn a placed item to its next facing where it stands. FP1: small decor turns one 15 degree step (`quarter`: to the next quarter turn). */
  rotateItem(uid: number, quarter?: boolean): Promise<ItemsResult>;
  /** Put a placed item (and what stands on it) back in the inventory. */
  pickUpItem(uid: number): Promise<ItemsResult>;
  getInventory(): Promise<Inventory>;
  /** Move a stack from one slot to another (they swap if both are full). Null = refused. */
  moveSlot(from: SlotRef, to: SlotRef): Promise<SlotLayout | null>;
  /** Move a hotbar stack to the first free bag slot. Null = the slot was empty. */
  hotbarToBag(index: number): Promise<SlotLayout | null>;
  /** SAVE 72: put a tool you own on the hotbar as 'tool:<slot>' (no `index`: the first free slot, else the last; the stack there goes back to
   *  the bag). hotbarToBag takes it off again. Null = refused. */
  toolToHotbar(slot: HandSlot, index?: number): Promise<SlotLayout | null>;
  /** SAVE 72: take the tool of a slot in the hand; null = empty hand (also when a block or seed goes in the hand). Null = refused (not owned). */
  holdTool(slot: HandSlot | null): Promise<Equipped | null>;
  /** WEAPONS IN THE HAND: takes this weapon in the hand (a weapons.json id, or the ladder sword you own). Null = not yours. */
  wieldWeapon(id: GearId): Promise<Equipped | null>;
  /** SAVE 72: armor on / off (its protection counts from the next run) and shown / hidden on the doll. Null = refused (no armor). */
  setArmor(change: { on?: boolean; show?: boolean }): Promise<Equipped | null>;
  /** Sort a bag tab (catalog order) or Stack it (merge equal items, close the gaps). */
  tidyBag(tab: BagTab, how: 'sort' | 'stack'): Promise<SlotLayout>;
  setLook(look: AvatarLook): Promise<AvatarLook>;
  /** Say something in the current room. Null if the text is empty. */
  chat(text: string): Promise<ChatLine | null>;
  /** Chat lines said in the current room (also your own). Returns an unsubscribe function. */
  onChat(listener: (line: ChatLine) => void): () => void;
  // ---------- Step 7b: a new player ----------
  /** True until the player made their character and picked the room shapes. */
  needsNewPlayer(): Promise<boolean>;
  /** Starts the game with the chosen name, look and room shapes. False = not allowed. */
  createPlayer(choice: NewPlayerChoice): Promise<boolean>;
  /** The player takes another name (playerName.ts; the tavern called after the old one follows). Null = not allowed or the same. */
  renamePlayer(name: string): Promise<Player | null>;
  // ---------- Step 7: catalog, rooms ----------
  /** Walk behind the bar (the staff spot, where orders are carried from). Null = no way there. */
  serve(uid: number): Promise<ServeResult | null>;
  /** Buys a catalog furniture item into the bag. Null = not in the catalog or not enough gold. */
  buyCatalog(typeId: string): Promise<BuyResult | null>;
  /** Buys a catalog style (unlocks it forever). False = refused. */
  buyStyle(kind: StyleKind, id: string): Promise<boolean>;
  /** Puts an unlocked style on one of the player's rooms (free). */
  applyStyle(roomId: number, kind: StyleKind, id: string): Promise<Room | null>;
  /** TW0 / R5-1: tags one of the player's visitable rooms (the suite) with a world type, or clears it with null (free). Null = refused. */
  setWorldType(roomId: number, type: WorldType | null): Promise<Room | null>;
  /** Empty level 1 suite only. Pass the painted cells only if the player agreed to erase them. */
  reshapeHotel(roomId: number, shapeId: string, confirmedFloor?: Room['floorCells']): Promise<Room | null>;
  /** L20 GIFTS (net/gift.ts), the save side only (the server side is the cloud API): the bag things that may be sent now. */
  giftable(): Promise<GiftItem[]>;
  /** L20: takes ONE out of the bag for a gift to `to` under the send key (ledger 'gift'); false = refused (blocked, not in the bag, one pending). */
  giftTake(item: GiftItem, to: string, key: string): Promise<boolean>;
  /** L20: gifts taken out of the bag whose server answer is still missing (sent again with the same key). */
  giftsOut(): Promise<GiftOut[]>;
  /** L20: the server answered a send: delivered = the record goes; refused = the thing goes back into the bag. */
  giftSettle(key: string, delivered: boolean): Promise<void>;
  /** L20: an opened gift into the bag, once per server id. 'had' = already in this save; 'not_saved' = storage failed; 'unknown' = this build does
   * not know the thing (reload the game). Acknowledge only 'added' and 'had'. The bag always has room. */
  giftReceive(id: number, item: GiftItem): Promise<'added' | 'had' | 'not_saved' | 'unknown'>;
  /** C5 SHOWCASE: what a placed showcase piece (curio shelf, best-catch plaque) shows and may show. Null = not a placed showcase piece. */
  getShowcase(uid: number): Promise<ShowcaseView | null>;
  /** C5: puts a bag thing (shelf; ONE moves out of the bag, ledger display) or a recorded fish species (plaque) on a slot, or takes it off with null. Null = refused.
   *  An aquarium takes ONE fish of the asked `size` (missing = medium) out of the bag into an empty slot. */
  setShown(uid: number, slot: number, id: string | null, size?: FishSize): Promise<{ view: ShowcaseView; items: FurnitureItem[] } | null>;
  /** Paints the floor cells of a rectangle of cells (corners inclusive) with an unlocked floor style (free; step BG1). */
  paintFloor(roomId: number, from: { c: number; r: number }, to: { c: number; r: number }, id: string): Promise<Room | null>;
  /**
   * Puts a block from the bag into a cell of the current room (step BG5). Only the room's owner;
   * a cell beyond BLOCK_REACH answers 'walk' with the path to a spot near it. STYLE 7: a STAIRS block takes `facing` (0 north, 1 east,
   * 2 south, 3 west = the side it rises toward); without it, it rises away from the avatar. Placing a stairs block on a stair TURNS that
   * stair instead (rotateBlock; nothing is used).
   */
  placeBlock(c: number, r: number, blockId: string, facing?: number): Promise<BlockResult>;
  /**
   * W-B7 DC16 UNDO LINE: takes the last placed line of ROOM blocks back (cells as the client noted them, `blockId` the block). Every cell
   * still holding that block on top (no plant on it) goes back to the bag in one 'block_return' entry; others stay. Null = nothing was undone.
   */
  undoBlockLine(cells: readonly UndoCell[], blockId: string): Promise<{ room: Room; returned: number } | null>;
  /** STYLE 7: turns the stair on top of a cell one step clockwise (free). 'placed' with the room, or refused ('no_block', 'reach' = walk). */
  rotateBlock(c: number, r: number): Promise<BlockResult>;
  /**
   * LR1 PICK UP (build mode): the TOP block of a cell of the current room goes back to the bag WHOLE: no seed, no gems, no drops (ledger
   * 'block_return'). 'placed' with the room, or refused: 'no_block', 'planted', 'precious' (ultra rare and legendary blocks have no safe
   * pick-up once placed: breaking is the only way back; a block placed before 10 Dec 2026 and never hit since still may).
   */
  pickUpBlock(c: number, r: number): Promise<BlockResult>;
  /**
   * One punch at the block in a cell (cooldown BLOCK_HIT_COOLDOWN_MS; the last hit breaks it). GP3-5: the forged pickaxe needs fewer hits
   * and (iron / steel, `sweep` on = the default) also hits the line of blocks behind the cell (shared sweepHit.ts).
   */
  hitBlock(c: number, r: number, sweep?: boolean): Promise<BlockResult>;
  /**
   * D7 TOY BLOCKS (shared/src/toyActions.ts): USES the door, ball or campfire on top of a cell of the current room. 'door' = it opened or
   * shut; 'ball' = it rolled `cells` (0 = stuck) to `to`; 'campfire' = the avatar walks `path` to `seat` and sits facing `face`; 'walk' =
   * out of reach, walking closer; 'refused' ('no_block', 'shut_on_you', 'reach' = no free side or no way there, ...). Never touches the bag.
   */
  useToyBlock(c: number, r: number): Promise<ToyResult>;
  /** Buys blocks from the Catalog into the bag. Null = not sold or not enough gold. */
  buyBlocks(blockId: string, qty: number): Promise<GainList | null>;
  /** Upgrades a room one level (the items keep their places). Null = max level or not enough gold. */
  upgradeRoom(roomId: number): Promise<Room | null>;
  /** THE RUN-DOWN TAVERN (restore.ts): mends one worn spot of the room you are in, paid out of your bag. Null = refused (nothing worn there, or too few materials). */
  restoreSpot(id: string): Promise<{ room: Room; job: RestoreJob; last: boolean } | null>;
  getRoom(roomId: number): Promise<Room | null>;
  /** The first-run hint to show now, or null when all are done. */
  currentHint(): Promise<string | null>;
  /** Tutorial stove step: gives 2 turnips when nothing can be cooked (ledger 'start'). True = given. */
  ensureTutorialCookSupplies(): Promise<boolean>;
  /** I2: the guide's brew step: tops the bag up to one root ale brew when nothing can be brewed, once per save (ledger 'start'). True = given. */
  ensureTutorialBrewSupplies(): Promise<boolean>;
  /** GUIDE V2: pays a tutorial gem gift and/or starter seeds (ledger 'guide'); the gains to show, or null when nothing was given. */
  grantGuide(gems: number, materials?: Record<string, number>): Promise<GainList | null>;
  /**
   * Gains the calls did not return themselves (step BG4: the gems a finished quest pays). Returns them once and
   * forgets them: the client calls it after every action that may finish a quest and shows the popups.
   */
  takeGains(): Promise<GainList>;
  // ---------- Step 9: the dungeon, crafting, the Blacksmith ----------
  /** The run in progress, or null. */
  getRun(): Promise<RunView | null>;
  /** Starts a run: pays the 10 gem key (free under 10 gems, but null while closed finds wait to be opened: bank.ts cryptKey) and packs the lunch box (at most 3
   *  food items from the bag, step 9b). Null if a run is already going. RT2: opts.daily = TODAY'S CRYPT (that day's seed and twist,
   *  the same for everyone; null while DAILY_CRYPT_ENABLED is off). opts.tier = CRYPT TIERS (1 to 5, a harder crypt; honoured only while
   *  that tier is open, cryptTiers.ts cryptTierOpen, else an ordinary run; never with daily). */
  dungeonStart(lunch?: readonly FoodId[], opts?: { daily?: boolean; tier?: number }): Promise<DungeonRun | null>;
  /** RT2 TODAY'S CRYPT: today's run for the crypt door: the twist, whether today's shards were earned, the shard decor ladder. */
  getDailyCrypt(): Promise<DailyCryptView>;
  /** One player input (applied at once, at the exact run time). Null without a running run. */
  dungeonInput(input: DungeonInput): Promise<RunUpdate | null>;
  /**
   * Moves the run on by dtMs (fixed 100 ms ticks inside; the rest is kept for the next call, so no
   * tick is ever skipped). A paused run does not move. Null without a run.
   */
  dungeonAdvance(dtMs: number): Promise<RunUpdate | null>;
  /** Pauses the run (the tab was hidden); dungeonResume goes on. */
  dungeonPause(): Promise<void>;
  dungeonResume(): Promise<void>;
  /** Crafts a recipe (shared/data/recipes.json). Null without all ingredients; else what it made (a style recipe: empty list). */
  /** `madeBefore` (Max): how many this tap already made; it only words the notice when the device cannot save. */
  craft(recipeId: string, madeBefore?: number): Promise<GainList | null>;
  /** SH7 + GP3-3: tries a set on the Workshop bench (bench.ts): a right set records its recipes in Player.benchFound, a miss counts toward the nearest one. Takes and gives nothing. Null for a bad bench or one the bag does not hold. */
  benchTry(slots: readonly BenchSlot[]): Promise<BenchTryResult | null>;
  /** Buys gear or a potion in the Blacksmith. Null if owned, at the potion limit, or gold is short. */
  buyGear(id: ShopGearId): Promise<GainList | null>;
  // ---------- Step 9t: the tavern ----------
  /** The tavern's guests, table spots and the serve queue. */
  getTavern(): Promise<TavernView>;
  /** Tavern events (guests, orders, coins, the own avatar's serving walk). Returns an unsubscribe function. */
  onTavern(listener: (e: TavernClientEvent) => void): () => void;
  /**
   * The player tapped a guest with an open order (or the order bubble): the order joins the serve
   * queue (at most SERVE_QUEUE_MAX) and the avatar goes to the bar, picks it up, and puts it on the
   * guest's table, one tap. False = refused (no open order, queue full, not in the tavern, no way).
   */
  serveGuest(guestId: number): Promise<boolean>;
  /** End serving and the wait at the taps, keeping guests' orders open. Public places bypass enterRoom. */
  dropServe(): void;
  /** A9 THE TRAVELLING BARD (bardVisit.ts): the player stayed for a whole set of a tune he teaches; it goes into Player.seen. False = refused (not in the tavern, not a taught tune, known already). */
  learnBardTune(tuneId: string): Promise<boolean>;
  /** POUR AT THE TAP (26 Dec): walk to this tap and wait there to pour (event 'pour_ready'): for a guest who ordered its drink, else for the tray. False = busy, empty tap, full tray, no way. */
  pourAt(standUid: number, slot: number): Promise<boolean>;
  /** G2: the avatar waits at the taps (event 'pour_ready'); the player held the pour for heldMs (capped) on the tap `pick` (default: the first tap holding the drink). Takes the mug; false = nothing to pour. */
  pourHeld(heldMs: number, pick?: { standUid: number; slot: number }): Promise<boolean>;
  /** SKIP (from SKIP_GAMES_LEVEL): the waiting pour is done at once: a full mug, no tip. False = level too low, or nothing to pour. */
  skipPour(pick?: { standUid: number; slot: number }): Promise<boolean>;
  /** COD-1: the player taps a guest who waits for something on the tray: the avatar carries exactly ONE matching mug to their table (a dish goes by itself). False = no matching mug or no way. */
  carryHeld(guestId: number): Promise<boolean>;
  /** 2.13 RIDDLE ORDERS: what the player can guess for this guest's riddle (empty = no unguessed riddle). */
  riddleChoices(guestId: number): Promise<MaterialId[]>;
  /** 2.13: the player guesses `item` for the guest's riddle; the order becomes that item and joins the serve queue like a tap on the guest. Null = refused. */
  guessRiddle(guestId: number, item: MaterialId): Promise<{ hit: boolean; tip: number; queued: boolean } | null>;
  /** COD-1: puts every mug of the tray back in the bag. False = the tray was empty. */
  returnTray(): Promise<boolean>;
  /** 2.27 ON THE HOUSE: gives one mug of the tray free to a seated guest with no open order (onTheHouse.ts). False = refused (no mug, guest has an order, already treated). */
  giveOnTheHouse(guestId: number): Promise<boolean>;
  /** C3 CALL BELL: a call bell block in the tavern was rung: the longest-waiting seated guest gets more patience, once each (toyBlocks.ts bellCall). Null = refused (no bell, too soon, not in the tavern); guestId null = nobody was waiting. */
  ringCallBell(): Promise<{ guestId: number | null } | null>;
  /** TF-5 GRAB ALL: queues one pour per open order of the most urgent item (up to the free tray slots); the avatar pours them back to back (each pour is still a hold). False = nothing to queue. */
  grabAll(): Promise<boolean>;
  /** TF-5 SERVE ALL: one tour with the tray: bar guests first (hand-over, nearest first), then the tables by distance (shared serveRoute). False = nothing on the tray matches an open order. */
  serveAll(): Promise<boolean>;
  /** TF-5: the avatar steps to the staff side of the bar and hands ONE mug of the tray to a BAR guest (same as carryHeld for a table guest). False = no matching mug, not a bar guest, or no way. */
  handOver(guestId: number): Promise<boolean>;
  /** Walks to a table spot and takes its coins (`what` 'coins') or clears its empty mug or plate ('dish'). False = refused. */
  tidyTable(messId: number, what: 'coins' | 'dish'): Promise<boolean>;
  /** Collects the mugs of a ready brew from a barrel in the tavern. Null if it is not ready. */
  collectBrew(barrelUid: number): Promise<{ drink: MaterialId; mugs: number; gains: GainList } | null>;
  /** Every slot of every keg rack in the tavern (step K2): the drink, mugs, the tier now and the time to the next tier (read against the API's clock). */
  getCasks(): Promise<CaskView[]>;
  /** Puts qty fresh mugs (1 to one brew's mugs) of a brewed drink from the bag into a free cask slot; it ripens in real time. False = refused. */
  fillCask(rackUid: number, slot: number, drink: DrinkId, qty: number): Promise<boolean>;
  /** Takes the mugs out at their CURRENT tier (fresh when too early); the slot is free again. Null = refused. */
  collectCask(rackUid: number, slot: number): Promise<{ item: MaterialId; mugs: number; tier: 'fresh' | DrinkTier; gains: GainList } | null>;
  /**
   * Starts a brew in an empty barrel that stands in the tavern: the crops leave the bag (ledger 'brew') and the drink
   * brews in real time, also while the game is closed. False = refused (not in the tavern, not a free barrel, not a
   * drink, crops short; nothing is taken).
   */
  startBrew(barrelUid: number, drink: DrinkId): Promise<boolean>;
  /** The Menu panel's rows: every drink and dish the player owns or has set (on or off, price, stock, last prices). */
  getMenu(): Promise<MenuRowView[]>;
  /** Puts a drink or dish on or off the menu (owner 13 Dec: prices are fixed at the default, nothing sets them). The new rows, or null = refused. */
  /** KITCHEN APART (SAVE 56): true while the tavern waits for the 'Rearrange for me / Keep mine' choice (an old open-annex tavern). */
  /** R21-LAYOUT-1a: 'apart' = that card; 'cellar' = an apart tavern with its brewhouse wing waits for 'Move the door / Keep my brewhouse'; false = no card. */
  tavernLayoutOffer(): Promise<'apart' | 'cellar' | false>;
  /**
   * KITCHEN APART: builds the new tavern (brewhouse, kitchen and hall apart) for an old tavern. 'keep' = pieces stay where they still fit, the bar
   * moves to the new bar row, a station that no longer fits into its back room (T15B-2), what else no longer fits goes to the bag; 'rearrange' = set up like a new tavern (extras near where they stood, else the bag).
   * R21-LAYOUT-1a: 'cellar' = the cellar door goes in the wall left of the bar and the brewhouse wing goes (its pieces move into the tavern), 'sidedoor' = the wing and its door stay.
   * The new tavern room (open it again: the avatar comes in at the door), or null = no offer.
   */
  chooseTavernLayout(mode: 'rearrange' | 'keep' | 'cellar' | 'sidedoor'): Promise<Room | null>;
  /** OA-14: flips the OPEN / CLOSED sign of the tavern (closed = no new guests, the ones inside finish). Returns the new state (true = open). */
  setTavernOpen(open: boolean): Promise<boolean>;
  /**
   * K1 slice 3 THE TAVERN NIGHT: rings the bell (in the tavern only): a 6-minute rush, a last round, a night card. No extra money.
   * Refused: 'closed' (the sign), 'nothing' (nothing orderable), 'rest' (restMs left), 'running', 'away' (not in the tavern).
   */
  ringBell(): Promise<{ ok: true } | { ok: false; reason: NightRefusal | 'away'; restMs: number }>;
  /** The event chest beside the Midwinter stall (events/midwinterChest.ts): opens it once your three tasks are done; paid in the same step. Null = not there. */
  openMidwinterChest(): Promise<GrantedSurprise | null>;
  /** SAVE 95: opens closed pouches and chests from the bag (Player.closedFinds ids), in order; each one is taken out and paid in one ledger change.
   *  What came out per find; an id that is not there (opened already) or that the crypt run going on still holds (DungeonRun.heldFinds) is skipped. */
  openFinds(ids: number[]): Promise<OpenedFind[]>;
  /** V8: opens a waiting thanks pouch or evening chest (in the tavern only); its things are paid through the ledger in the same step. Null = not there, opened already, or away. */
  openTavernGift(id: number): Promise<GrantedSurprise | null>;
  /** K1 slice 3: the player closed the night card (the ended night is forgotten). */
  closeNightCard(): Promise<void>;
  /** K1 slice 4: collects a reached renown rank (its gift item into the bag once, ledger 'renown'); the gift's furniture id (null = no gift), or null when refused. */
  claimRenownRank(rank: number): Promise<{ gift: string | null; wear?: string; tokensLost?: number } | null>;
  /** K1 slice 5: the commission board for the local day (tzOffsetMin = Date.getTimezoneOffset()); empty slots and slots filled on an earlier day are rolled first. */
  getCommissionBoard(tzOffsetMin: number): Promise<CommissionBoard>;
  /** K1 slice 5: hands one request in from the bag (gems, ledger 'commission', + renown), or why not. */
  handInCommission(slot: number, tzOffsetMin: number): Promise<{ gems: number; renown: number; tickets?: number; tokensLost?: number } | { refused: CommissionRefusal }>;
  /** K1 slice 5: hands in every request the bag and today's cap allow. */
  handInAllCommissions(tzOffsetMin: number): Promise<{ gems: number; renown: number; slots: number[]; tickets?: number; tokensLost?: number }>;
  /** GUEST OF THE EVENING (eveningGuest.ts): today's guest and wish (and the one missed wish that stayed open) for the Regulars fold and the Worlds screen; null = none (nobody known yet, or no place open). Showing it counts as hearing it: it is noted, so it can stay open. */
  getEveningGuest(): Promise<EveningGuestView | null>;
  /** GUEST OF THE EVENING: hands the wish over from the bag (ledger 'keepsake'; friendship, a story step or memory, maybe their keepsake), or why not. Never gems. */
  giveEveningWish(which?: EveningWhich): Promise<EveningGift | { refused: EveningRefusal }>;
  /** A GROUP WITH A WISH (wishGroup.ts): the note at the door (or the group that is inside): what they ask for and what is ready. Null = no note. */
  getWishGroup(): Promise<WishGroupView | null>;
  /** 'Let them come': the group walks in, or (`waiting`) comes as soon as a table is free; or why not (only in the tavern, with everything ready). */
  inviteWishGroup(): Promise<{ ok: true; waiting: boolean } | { refused: WishGroupRefusal }>;
  /** 'Another time': the note goes, at no cost; members inside who are not eating walk out. False = no note. */
  declineWishGroup(): Promise<boolean>;
  /** K1 slice 6: the cravings chalkboard: this week and the next two (shown from renown rank 2; open = the pay counts). */
  getCravings(): Promise<{ open: boolean; fromRank: number; weeks: WeekCravings[] }>;
  /** LEARNING RECIPES (recipes.ts, switch RECIPES_ENABLED): the recipe book: what is known, new pages, the pages on the table, what to look for. */
  getRecipes(): Promise<RecipeBookView>;
  /** Collects the renown steps reached (the gifts of the ranks stay claimRank), up to a choice of pages. Null = nothing to collect. */
  claimRenownSteps(): Promise<Omit<StepsClaimed, 'state'> | null>;
  /** Takes one of the pages on the table. False = refused. */
  chooseRecipe(id: string): Promise<boolean>;
  /** Two or three things from the bag in the trial pot (they stay in the bag). Null = no pot yet, or not in the bag. */
  tryPot(items: readonly string[]): Promise<PotResult | null>;
  /** Buys a page from Morwen (gems, ledger 'recipe'). False = refused. */
  buyRecipe(id: string): Promise<boolean>;
  /** The card with the new pages was shown. */
  seeRecipeNews(): Promise<void>;
  /** D-TR7 + EE6: the tavern calendar wall (CALENDAR_WEEKS weeks of cravings + festivals), last week's round-up line and what this week holds (thisWeek.ts); read only. */
  getTavernCalendar(): Promise<{ weeks: CalendarWeek[]; roundUp: WeeklyRoundUp; things: WeekThing[] }>;
  /** D-TR4 WIPE-DOWN: wipes the crumbs at seat `key` (the seat is fresh: +renown for its next guest). False = no crumbs there or not in the tavern. */
  wipeCrumbs(key: string): Promise<boolean>;
  /** D-TR6 HOUSE SIGNATURE: the next word pair for the signature's name; the new view, or null while there is no signature. */
  renameSignature(): Promise<SignatureView | null>;
  /** CS1 THE CASTLE SQUARE (read only): every stall, its seller and, for an open stall, its goods at the catalog's own prices. Buying stays buyCatalog / buySeeds / ... */
  getSquare(): Promise<SquareView>;
  /** JOB 9 THE SQUARE'S TODAY BOARD (squareBoardToday.ts, read only): everyone's today, each line only once staged discovery opened its thing; extras = live numbers the client knows (open doors, players around). */
  getTownToday(extras?: TodayExtras): Promise<TownToday>;
  /** TK1 THE TOWN KNOWS YOU (townTalk.ts, read only): what the townsfolk know about you (only from places staged discovery opened); the client picks a line with townTalkLine. */
  getTownTalk(): Promise<TownTalkFacts>;
  /** SQ10 THE CASTLE GREAT HALL (castle.ts castleView, read only): which hall things show and which have something for you (a dot). Pays nothing, no timers. */
  getCastle(tzOffsetMin: number): Promise<CastleView>;
  /** L2e S3 THE BIG CATCH (bigCatch.ts; off unless BIG_CATCH_ENABLED or ?bigcatch=1): the SOLO meter of this save (own fish + NPC anglers), own fish today, today's claim taken, landings so far. Online the server's view wins (cloudApi bigCatchState). */
  getBigCatch(): Promise<{ on: boolean; view: BigCatchView; fishToday: number; claimed: boolean; landed: number }>;
  /** L2e S3: own pulls into the SOLO bar while the Old One is up (the allowance drops the rest); null = off or nothing taken. */
  bigCatchReel(pulls: number): Promise<{ took: number; landed: boolean; view: BigCatchView } | null>;
  /** L2e S3: the keepsake claim of event `day` (first landing = the keepsake item, ledger 'big_catch'; once per day). online = the server already said yes; solo = this save's own meter decides. Null = refused or claimed. */
  claimBigCatch(day: number, online: boolean): Promise<{ keepsake: boolean; landed: number } | null>;
  /** CS4 THE STALL BUY (the seam for P5): refuses a thing the stall does not sell now (square.ts stallOfItem; the Odd Shelf also this week's
   * shelf) or a stall that is not open, then runs the SAME rule as the catalog buy (buyCatalog / buySeeds / buyBlocks / buyStyle / buyHat /
   * buyGear: same price, same ledger reason). qty is for seeds and blocks (else 1). Packs are not bought here: they open with openPack. */
  buyAtStall(stall: StallId, kind: GoodsKind, id: string, qty?: number): Promise<StallBuyResult | null>;
  /** GP3-13: today's errand at the square gate (null when all are done); read only. */
  getErrand(): Promise<ErrandView | null>;
  /** GP3-13: hand the asked items over (once per errand): the thank-you note and the gift's name, or null when refused. */
  handInErrand(id: string): Promise<{ thanks: string; gift: string; giftName: string; tickets?: number } | null>;
  /** FV13 THE CROP BOX: this week's box at The Seed Barrow (null while closed: switch off or renown under rank 1); read only. */
  getCropBox(): Promise<FarmBoxView | null>;
  /** FV13: hand this week's box in (crops from the bag; seeds, renown and maybe a decor piece back, never gems); null when refused. */
  handInCropBox(): Promise<{ seedName: string; seeds: number; renown: number; giftName: string | null } | null>;
  /** F4 CELLAR RATS: the round to play now (only on a tavern night, in time, once per night), or null. */
  getCellarRatsRound(): Promise<RatsRound | null>;
  /** F4 CELLAR RATS: ends the round (win = nothing but the flag, loss = ONE mug of the fullest cask); the toast line, or null when refused. */
  finishCellarRats(round: RatsRound, elapsedMs: number): Promise<string | null>;
  /** C6 / GT9 / FH3: the chalk line of this week's notable, the Visitors page, the critic's review, the hint pages and the running song (this week's notable is refreshed and saved). */
  getVisitors(): Promise<VisitorsView>;
  /** ST3-1: the outdoor season look now (null = the plain look; ?season=midwinter forces one). Outside only: the indoor light rig never reads it. */
  getSeason(): Promise<SeasonLook | null>;
  /** EV3-1 MIDWINTER LIGHTS: the progress card (tasks, lantern spots, the fixed reward). Read only. */
  getMidwinter(): Promise<MidwinterView>;
  /** EV3-1: lights realm lantern `index` (in the realm, within reach), or why not ('far' = walk closer first). */
  lightMidwinterLantern(index: number): Promise<{ ok: true; lit: number } | { ok: false; problem: LanternProblem | 'outside' }>;
  /** EV3-1: takes the fixed reward once every task is done (the limited pieces into the bag), or null. */
  claimMidwinter(): Promise<{ furniture: string[]; materials: Record<string, number> } | null>;
  /** EV3: the Midwinter event stall (tickets in the bag, limited decor rows with price and stock left). Read only. */
  getMidwinterStall(): Promise<MidwinterStallView>;
  /** EV3: buys one limited piece at the event stall for tickets (never gems or gold), or why not. */
  buyMidwinterStall(id: string): Promise<{ ok: true } | { ok: false; problem: MidwinterStallProblem }>;
  /** C6: JOIN the singing guest (renown for the table, a 1 gem tip on the singer's order at most once per SONG_TIP_GAP_MS), or null when no song runs. */
  joinSong(guestId: number): Promise<{ renown: number; tip: number; mates: number[] } | null>;
  /** C6: HUSH the singing guest (the waiting guests get more patience), or null when no song runs. */
  hushSong(guestId: number): Promise<{ calmed: number[] } | null>;
  /** WELCOME BACK CARD (awaySummary.ts): what happened since the game was last open (the device keeps lastSeenMs); show = a gap of AWAY_MIN_GAP_MS or more and something to say (after a night always); ready / note / were = the frog's card (homecoming.ts). Read only. */
  getAwaySummary(lastSeenMs: number, tzOffsetMin: number): Promise<AwaySummary>;
  /** F1 THE TAVERN CLAW: today's visible prize pile, free tries and tavern tokens (lays out today's pile first, saved). */
  getClaw(tzOffsetMin: number): Promise<ClawView>;
  /** F1b: one try = the three press times (ClawInput, clawMotion.ts clawLanding): a free try first, then a token; the outcome is pure skill (claw.ts clawGrab). A won prize goes to the bag (ledger 'claw'). */
  playClaw(input: ClawInput, tzOffsetMin: number): Promise<{ outcome: ClawOutcome; prize: string | null; paidWith: 'free' | 'token'; gains: GainList; view: ClawView } | { refused: ClawRefusal }>;
  setMenuEntry(id: string, change: { on?: boolean }): Promise<MenuRowView[] | null>;
  /** Step T1: moves qty mugs of one drink from the bag onto a tap (a whole number from 1; the tap holds at most TAP_CAP of ONE drink). False = refused. */
  loadTap(standUid: number, slot: number, drink: DrinkId, qty: number): Promise<boolean>;
  /** Step T1: gives mugs back to the bag (qty, or 'all'). False = refused (an empty tap, too many). */
  unloadTap(standUid: number, slot: number, qty: number | 'all'): Promise<boolean>;
  /** 3e FOOD STASH: moves qty plates of one cooked dish from the bag into a stash slot (at most STASH_CAP of ONE dish). False = refused. */
  loadStash(pieceUid: number, slot: number, dish: FoodId, qty: number): Promise<boolean>;
  /** 3e ONE CLICK: the dish goes from the bag into the stash (its slot or the first empty one, as many as fit). The plates moved (0 = refused: no stash, no room, none in the bag). */
  addToStash(dish: FoodId): Promise<number>;
  /** 3e: gives plates back to the bag (qty, or 'all'; one click on a slot = 'all'). False = refused. */
  unloadStash(pieceUid: number, slot: number, qty: number | 'all'): Promise<boolean>;
  /** 3e REFILL ALL: tops up every tap (kind 'taps') or stash slot ('stash') that holds or held something, from the bag. How many mugs or plates moved (0 = nothing to do). */
  refillAll(kind: 'taps' | 'stash'): Promise<number>;
  /** The intro toast of the tavern was shown: it never shows again (also after a reload). */
  markTavernIntroSeen(): Promise<void>;
  // ---------- Step 9b: the farm and cooking ----------
  /** Counts for the Map card (ripe, growing, free soil). */
  getFarm(): Promise<FarmView>;
  /** (GP3-5: with the wide hoe and `sweep` on = the default it plants a row of 3, one seed each; a bare farm cell of the row is tilled free.) Plants one seed from the bag in a soil cell within BLOCK_REACH ('walk' when farther; 'refused' says why: no_soil, taken...). */
  plantSeed(c: number, r: number, seed: SeedId, sweep?: boolean): Promise<BlockResult>;
  /** One punch at the plant in a cell (cooldown BLOCK_HIT_COOLDOWN_MS): a grown plant is harvested, an unripe one answers 'unripe' and is left alone. */
  hitPlant(c: number, r: number): Promise<BlockResult>;
  /**
   * Uses a second seed on a planted cell (step BG7). 'spliced' = the cell now grows the new seed; refused with
   * 'nothing_happens' (pair not in the table or the same seed twice: nothing is taken), 'already_spliced',
   * 'ripe' (harvest it first) or 'no_plant'. Out of reach: the avatar walks closer first.
   */
  spliceSeed(c: number, r: number, seed: SeedId): Promise<BlockResult>;
  /** SG5: what splicing `seed` into the plant in this cell would do; changes nothing. A new mix hides its result (status 'new'), a found pair shows it ('known'). */
  previewSplice(c: number, r: number, seed: SeedId): Promise<SplicePreview>;
  // ---------- ROOM DROPS (30 Nov, roomDrops.ts) ----------
  /**
   * Moves the ground drops of the room you are in on to now (the pop, the magnet to your avatar, pickups into the bag; drops whose life
   * ended go back to the bag, in any room). The client calls it about every SHOP_TICK_MS while in a room and draws `drops`.
   */
  stepRoomDrops(): Promise<RoomDropsView>;
  /**
   * Drops qty of a bag material beside you, in the room or on the land you stand on (it leaves the bag at once; you can take it back after
   * DROP_OWNER_DELAY_MS). `dir` = the ground direction it goes (the side the player looks from, so it lies in sight; default: down).
   */
  dropItem(id: MaterialId, qty: number, dir?: Point): Promise<DropItemReply>;
  // ---------- GOLD AS FURNITURE (owner 2 Dec, goldFurni.ts; off behind GOLD_FURNI_ENABLED) ----------
  /** What the Exchange panel shows: wallet gold, the ladder, pieces in the bag, what the gold can mint; enabled false = hide it. */
  goldExchange(): Promise<GoldExchangeView>;
  /** Mints qty pieces of a gold piece type from wallet gold (ledger 'exchange'). Null = off, unknown piece, bad qty or short gold. */
  mintGold(typeId: string, qty: number): Promise<GoldExchangeView | null>;
  /** Melts qty pieces in the BAG back into wallet gold (ledger 'exchange'). Null = off, unknown piece, bad qty or too few in the bag. */
  meltGold(typeId: string, qty: number): Promise<GoldExchangeView | null>;
  /** Debug only (Settings > Debug; local saves): turns the exchange on for this session and grants that much test gold (ledger 'debug'). */
  debugGoldFurni?(gold: number): Promise<GoldExchangeView>;
  // ---------- Step BG8: packs bought with gems ----------
  /** Opens a pack for gems. Null = unknown pack or not enough gems (nothing changes). */
  openPack(packId: string): Promise<PackOpenResult | null>;
  /** Buys ONE more copy of a catalog hat (step 9g-1, baseValue * 3; AU-6: counted like clothes, a second copy is a spare). False = not sold or too few coins. */
  buyHat(hatId: string): Promise<boolean>;
  /** EI-R2 THE TAILOR: buys ONE more copy of a tailor piece for gems (tailorStall.ts tailorPrice). False = not sold there or too few gems. */
  buyClothes(id: string): Promise<boolean>;
  /**
   * Plays an emote (step 9g-1): { kind, untilMs } (the game clock). Transient, never saved. Null = unknown kind or the avatar is not standing still.
   * Walking or sitting ends it: `currentEmote()` then gives null.
   */
  emote(kind: string): Promise<ActiveEmote | null>;
  /**
   * A tap on a usable placed piece (step 9g-2): toggles a lamp or fire (saved), plays a tune, tells the time, asks for the mirror's Avatar panel,
   * adopts the cat at the pet basket, or plays a pastime. Returns what happened (the client shows `text`), null = nothing to use. Never changes gold or items.
   */
  useItem(uid: number): Promise<UseResult | null>;
  /** Renames the adopted cat (letters, digits, spaces, at most PET_NAME_MAX). False = no cat or a bad name. */
  renamePet(name: string): Promise<boolean>;
  /** THE DOG (dog.ts): Maud's corner at the castle square, its price, its name once it is yours, and whether it may dig now. */
  getDog(): Promise<DogView>;
  /** Takes the dog home under this name (given once, never changed) for DogView.price gems (ledger 'dog'). */
  adoptDog(name: string): Promise<{ name: string } | { problem: DogProblem }>;
  /** The dog digs outdoors: one common thing into the bag. Null = no dog, too soon, or enough for today. */
  dogDig(place: DogPlace): Promise<MaterialId | null>;
  /** The emote playing now, or null. */
  currentEmote(): Promise<ActiveEmote | null>;
  /** Buys seeds from the catalog. Null = not for sale or not enough gold. */
  buySeeds(seed: SeedId, qty: number): Promise<GainList | null>;
  /**
   * Starts a batch on an empty stove in the tavern (step K1): `qty` dishes (1 to STOVE_BATCH_MAX) of one recipe; the
   * crops leave the bag and the batch cooks in real time, also while the game is closed. False = refused (not a free
   * stove in the tavern, unknown recipe, bad count, crops short). `cuts` = the taps of the chopping game played first (chopping.ts): neat = ready sooner.
   */
  startCook(stoveUid: number, food: FoodId, qty: number, cuts?: readonly number[]): Promise<boolean>;
  /**
   * STIR THE PAN (R22-KITCHEN-3): the player held the spoon of a cooking stove for heldMs and let go. 'good' = the batch is ready sooner by
   * savedMs (once per batch, time only); 'short' / 'long' = nothing changed, try again. Null = nothing to stir there now (cooking.ts stirOpen).
   */
  stirCook(stoveUid: number, heldMs: number): Promise<{ grade: StirGrade; savedMs: number } | null>;
  /** Collects the dishes of a ready batch from a stove (nothing is collected by itself). Null if it is not ready. */
  collectCook(stoveUid: number): Promise<{ food: FoodId; qty: number; gains: GainList } | null>;
  /** THE KITCHEN CHAIN (stations.ts): a batch of `qty` on an empty mill, prep table or oven (`uid`, or OVEN_UID for the oven in the wall). False = refused. */
  startWork(uid: number, recipe: string, qty: number): Promise<boolean>;
  /** Collects the ready batch of a station into the bag. Null if it is not ready. */
  collectWork(uid: number): Promise<{ item: MaterialId; qty: number; gains: GainList } | null>;
  // ---------- R22-PLACE THE WOODLAND (woods.ts): session flag; the client says where the avatar stands (it checks the reach) ----------
  /** Walked into / out of the woodland. In: its trees, rocks and patches as they are now. Out: the line comes in, [] . */
  woodsVisit(inside: boolean): Promise<WoodsNodeView[]>;
  getWoods(): Promise<WoodsNodeView[]>;
  /** One swing at a tree or rock, or one pick at a patch, from where the avatar stands (px). */
  hitWoods(id: string, from: Point): Promise<{ result: WoodsHitResult; gains: GainList }>;
  /** Casts into the river from where the avatar stands; fishStep / fishStop run on as everywhere. Null = no rod, no water in reach, bait refused. */
  woodsFish(target: Point, from: Point, bait?: FishBait): Promise<FishSession | null>;
  // ---------- SOUTH BEACH as a place (southBeach.ts): its finds and swaps go through craft('beach:...') ----------
  /** Walked onto / off the beach (session flag; a line in the water comes in). */
  beachVisit(inside: boolean): Promise<void>;
  /** Casts into the sea from where the avatar stands (as woodsFish: no gems). Null = no rod, no water in reach, bait refused. */
  beachFish(target: Point, from: Point, bait?: FishBait): Promise<FishSession | null>;
  // ---------- Step 9f: the lakeside (woodcutting and fishing) ----------
  getLakeside(): Promise<LakesideView>;
  /** JOYS D5 (ducks.ts): one handful of grain from the bag for the park ducks; the item taken, or null (none in the bag). */
  feedDucks(): Promise<MaterialId | null>;
  /** One swing at a tree (the avatar must stand next to it, else null). 'cooldown' and 'regrowing' change nothing. */
  chopTree(index: number): Promise<ChopUpdate | null>;
  /** Walks to the shore or pier spot nearest to a tapped water point and returns the plan (null = no way). */
  castAt(target: Point): Promise<CastPlan | null>;
  /** Casts the line (rolls the catch with the player's rod). Null if not on the lakeside; a running session is kept. */
  /** GP3-9: with `bait` a cooked dish from the bag is used up and the cast rolls only fish of that family (rare or better); refused (null) if the dish is not in the bag or not valid bait for the family. */
  fishStart(bait?: FishBait): Promise<FishSession | null>;
  /** THE FISHMONGER (fishMarket.ts): sells fish from the bag for gems. `kept` = the player said yes to the fish 'sell all' leaves alone (ultra rare, legendary, a big record). Null = refused, nothing sold. */
  sellFish(lines: readonly FishLine[], kept?: boolean): Promise<{ gems: number } | null>;
  /** Buys shop bait for gems. Null = refused (unknown, too many at once, too few gems). */
  buyBait(id: string, qty: number): Promise<GainList | null>;
  /** The fishmonger's trades (fishTrade.ts): merrow scales for clothes or a rod, the Drowned Star for its rod or gems. `sure` = yes was said twice (only the star asks for it). Null = refused. */
  fishTrade(id: string, sure?: boolean): Promise<GainList | null>;
  /** Moves the session on: the inputs first, then dtMs (100 ms ticks). A catch is banked at once. Null without a session. */
  fishStep(inputs: readonly FishInput[], dtMs: number): Promise<FishUpdate | null>;
  /** Stops fishing without a result (the player walked away). */
  fishStop(): Promise<void>;
  // ---------- Step 9e: the collection book (what was found is Player.seen) ----------
  /** The Book was opened: nothing is "New!" any more. */
  bookOpened(): Promise<void>;
  /** RB11 SHOW THE TREASURE: names one held treasure (a jewel, the Sevenfold, a legendary block) for the player card; null = none.
   *  False = refused (not a treasure, or not in the bag, on a showcase or in a room). treasure.ts. */
  setTreasure(id: string | null): Promise<boolean>;
  /** Takes a Book reward that is ready: its gems (ECON-1), or null if it is not ready. */
  claimBookReward(tab: BookTab, percent: number): Promise<BookClaim | null>;
  /** TP1 TROPHIES (trophies.ts): the Book's Trophies rows (sets, then the 3 Pocket Barrels, then the showpieces with their feats). Empty while the kill switch is off (TROPHIES_ENABLED / ?trophies=1). */
  getTrophies(): Promise<TrophyRow[]>;
  /** TP1: takes a READY trophy (a set id, a trophy furniture id or a showpiece's id; typeId is a pet's id for a pet): its bound piece into the bag (ledger 'trophy', no gems, no gold). Null = not ready, taken, unknown or the switch is off; ok false = it is ready but this device cannot save (the save notice says so, it stays ready). */
  claimTrophy(id: string): Promise<TrophyClaim | null>;
  // ---------- SK-1: the skill tree v2 (shared/src/skills.ts; one linked graph, a separate point pool) ----------
  /** The tree with the player's ranks, the points (earned, spent, free) and why a node is locked. */
  getSkills(): Promise<SkillsView>;
  /** Buys one rank of a node (null when it cannot: unknown, maxed, locked, too few points). */
  buySkill(id: string): Promise<SkillsView | null>;
  /** Takes one rank of a leaf back: free when it was bought since the Skills panel opened (getSkills), else 10 gold x its ring (ledger 'respec'). Null when refused. */
  unlearnSkill(id: string): Promise<SkillsView | null>;
  /** Takes every rank back: the migration's free reset, then 3 free, then one per 20 levels, then 25 gems x level, at most 500 (ledger 'respec'). Null without ranks or gold. */
  respecSkills(): Promise<SkillsView | null>;
  // ---------- LEVEL GIFTS (shared/src/levelGifts.ts): one gift for every level 2 to 100 ----------
  /** The level card: xp, the gifts that wait (fixed ones, then the choices), the next milestone and every level's gift. Read only. */
  getLevelCard(): Promise<LevelCard>;
  /** Takes every fixed gift of the levels reached (ledger 'level_gift', things only). Null when nothing waits. */
  claimLevelGifts(): Promise<GainList | null>;
  /** Takes one of the three things of a reached choice level. Null = not reached, taken already, or not one of the three. */
  pickLevelGift(level: number, id: string): Promise<GainList | null>;
  // ---------- TUT-2 part 3: daily quests, event quests, achievements (shared/src/questBoard.ts) ----------
  /** The quest board for the local day (tzOffsetMin = Date.getTimezoneOffset()). */
  getQuestBoard(tzOffsetMin: number): Promise<QuestBoard>;
  /** Takes the gems of one ready quest row (QuestRow.claimId). Null = not ready or taken already. */
  claimQuest(claimId: string, tzOffsetMin: number): Promise<{ gems: number; tickets?: number } | null>;
  // ---------- DC2 SURVEYOR'S TASKS (shared/src/realm/surveyor.ts; inert while the Surveyor flag is off) ----------
  /** The Surveyor's six land jobs. `unlocked` = the guide's land chapter is behind the player (device state). Null = the Surveyor is off. */
  getSurveyBoard(unlocked: boolean): Promise<SurveyBoard | null>;
  /** Takes the reward of the current job while its build stands (ledger 'quest'). Null = off, locked, not the current job, or it does not stand. */
  claimSurveyTask(id: string, unlocked: boolean): Promise<{ gems: number; gives: Partial<Record<MaterialId, number>> } | null>;
  // ---------- L2c THE CARNIVAL (shared/src/carnivalGames.ts; all inert while the carnival flag is off) ----------
  /** The grounds' gate sign, the tickets and prize tokens in the bag, the booths and the prize odds (shown before any roll). Read only. */
  getCarnival(tzOffsetMin: number): Promise<CarnivalView>;
  /** Starts a round at a game booth for ONE carnival ticket out of the bag (ledger 'carnival'). Refused without a ticket, while closed, while a round runs. Never gems or gold. */
  startCarnivalGame(boothId: string): Promise<{ ok: true; game: CarnivalGameId } | { ok: false; problem: CarnivalProblem }>;
  /** Ends the running round with its score: a win pays one prize token (a bag item), nothing else. Without a paid round nothing happens (counted false). */
  finishCarnivalGame(game: CarnivalGameId, score: number): Promise<{ won: boolean; counted: boolean; gains: GainList }>;
  /** The prize booth: one prize token = one roll on the shown odds (rank first; a clothing duplicate is a spare). */
  drawCarnivalPrize(): Promise<{ ok: true; prize: CarnivalPrize; spare: boolean; gains: GainList } | { ok: false; problem: 'off' | 'closed' | 'token' }>;
  // ---------- Step 9c: the mine and the forge ----------
  /** Starts a mine visit (free; from player level 3). Null if locked or a run is already going.
   *  The visit runs through getRun / dungeonInput / dungeonAdvance like a dungeon run.
   *  MINE LIFT (SAVE 53): `depth` 1 (default) or a reached lift depth (liftDepths(player)); free. */
  mineStart(depth?: number): Promise<DungeonRun | null>;
  /** Smelts one bar (3 ore + the fee). Null without the ore or the gold. */
  smelt(bar: BarId, madeBefore?: number): Promise<GainList | null>;
  /** Makes the next gear piece at the forge (it replaces the one before). F-A: a rod fitting id (rodUpgrades.ts) fits it to the owned rod (empty list back).
   *  M-E: a mine gear id (mineGear.ts) makes one copy of that clothing piece (the piece back as the gain). Null if it cannot. */
  forge(piece: GearId | MineGearId): Promise<GainList | null>;
}
