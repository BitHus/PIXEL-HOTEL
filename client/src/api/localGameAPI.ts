// LocalGameAPI (steps 2-9): runs the shared rules in the browser and saves the whole game state
// through a SaveStorage (localStorage) under a versioned key after every change. It also keeps
// one automatic backup: the save as it was when the game was opened (or before an import).
// Local-only save tools (export, import, restore backup, new game) are in LocalSaves.
// SAFE LOAD (safeLoad.ts): open() never touches the backup; the client calls confirmStarted() once the game runs, and only then
// the save it was opened from becomes the backup. A failed write is told once (onSaveTrouble).
// The tavern runs here too. update() (main.ts calls it every SHOP_TICK_MS through startClock)
// steps the guests in SHOP_TICK_MS steps with the shared rules; a gap longer than
// SHOP_CATCH_UP_GAP_MS (and every time the game opens) is caught up with maths only (catchUpTavern:
// open orders wait, who was eating has paid). Step S1: nobody sells loot to customers any more.

import { mergeGains,
  gainsSince, smelt, buySeeds, openPack, buyBlocks, placeBlock, hitBlock, claimBookReward, fishStep,
  hitPlant, plantSeed, spliceSeed, buyGear, SHOP_CATCH_UP_GAP_MS, SHOP_TICK_MS, applyStyle, paintFloor, buyCatalog,
  catchUpTavern, stepTavern, collectBrew, upgradeRoom,
  feedDucks,
  configForChoice, renamePlayer, SAVE_BACKUP_KEY, START_CROPS, applyChange, cleanChatText, createNewPlayer, pickUpItem, readSave,
  levelCard, type LevelCard, saveKey, saveSummary, arrangeState, learnDue, type PotResult, type RecipeBookView, type StepsClaimed, hotbarToBag, moveSlot, toSaveText, type BookClaim, type TrophyClaim, type TrophyRow, type QuestBoard, type SurveyBoard, type SkillsView, type GainList, type BarId, type GearId, type MineGearId,
  type PackOpenResult, type BlockResult, type ToyResult, type CastPlan, type FishBait, type FishConfirmation, type FishLine, type ChopUpdate, type FishInput, type FishSession,
  type FishUpdate, type FishChestMemo, type LakesideView, type BookTab, type FarmView, type FoodId, type StirGrade, type SeedId, type DungeonInput,
  type DungeonRun, type DailyCryptView, type RunUpdate, type RunView, type ShopGearId, type MaterialId, type TavernClientEvent,
  type TavernEvent, type TavernView, type DrinkTier, type TavernWorld, type CaskView, type DrinkId, type MenuRowView, type BuyResult,
  type StyleKind, type WorldType, type ShowcaseView, type FishSize, type Rng, type NewPlayerChoice, type ServeResult, type SplicePreview,
  type Avatar, type AvatarLook, type BagTab, type SlotLayout, type SlotRef, type HandSlot, type Equipped, type ChatLine, type FurnitureItem,
  type GameAPI, type GameState, type Inventory, type ItemsResult, type NavGrid, type PlaceAt, type PlacedPlace, type PlacingSession, type SnapMode,
  parkRoom, roomScore, type Player, type Point, type Rect, type RestoreJob, type Room, type RoomState, type SitResult,
  type RatsRound,
} from '@pixel-hotel/shared';
import type { CarnivalGameId, CarnivalPlay, CarnivalView } from '@pixel-hotel/shared';
import type { BenchSlot, BenchTryResult } from '@pixel-hotel/shared';
import { carnivalApi } from './carnivalApi.ts';
import { carnivalOn } from './carnivalFlag.ts';
import { cheatsAllowed } from './cheatGate.ts';
import { seasonForceFrom, squareView, type CastleView, type GoodsKind, type StallBuyResult, type StallId, type LanternProblem, type MidwinterView, type MidwinterStallView, type MidwinterStallProblem, type SeasonLook } from '@pixel-hotel/shared';
import type { EveningGift, EveningGuestView, EveningRefusal, EveningWhich, WishGroupRefusal, WishGroupView } from '@pixel-hotel/shared';
import type { ActiveEmote, UseResult, DropItemReply, RoomDropsView, RoomKind, NightRefusal, CommissionBoard, CommissionRefusal, WeekCravings, ClawInput, ClawOutcome, ClawRefusal, ClawView, AwaySummary, VisitorsView, SquareView } from '@pixel-hotel/shared';
import { recoverGroundRewards, bankExpiredDrops, roomDropsHere, ROOM_DROPS_ENABLED, realmSeedFrom, retireDigRun, DIG_RUN_RETIRED_NOTICE, SAVE_COALESCE_MS, foldWorld, lensWorld, WORLDS_ENABLED, type LockResult, type NameResult, type SeekResult, type WorldsView } from '@pixel-hotel/shared';
import { memoryStorage, type SaveStorage } from './saveStorage.ts';
import {
  ALL_FAILED_NOTICE, DROPPED_NOTICE, FROM_BACKUP_NOTICE, FROM_OLDER_NOTICE, LATER_PLAY_NOTICE, NEWER_SAVE_NOTICE, NOT_BOUGHT_NOTICE, OTHER_TAB_NOTICE, SAVE_TAB_KEY, SAVE_TROUBLE_NOTICE,
  cleanupOldSaves, hasNewerSave, keepCopy, laterPlayLoaded, migratedNotice, newTabMark, noteLaterPlay, olderSaves, withImportCopies, writeBackup,
} from './safeLoad.ts';
import { CLOUD_LASTSYNC_KEY, forgetCloudSync, noteOpenedVersion, requireCloudChoice } from './cloudSave.ts';
import { type SaveResult, type TavernTask, type WalkState } from './apiShared.ts';
import { walkApi } from './walkApi.ts';
import { roomsApi } from './roomsApi.ts';
import { usableApi } from './usableApi.ts';
import { catalogApi } from './catalogApi.ts';
import { blocksFarmApi } from './blocksFarmApi.ts';
import { dungeonApi } from './dungeonApi.ts';
import { lakesideApi } from './lakesideApi.ts';
import { packsApi } from './packsApi.ts';
import { goldApi } from './goldApi.ts';
import type { GoldExchangeView, UndoCell } from '@pixel-hotel/shared';
import type { GrantedSurprise, OpenedFind, SignatureView } from '@pixel-hotel/shared';
import { progressApi } from './progressApi.ts';
import { surveyApi } from './surveyApi.ts';
import type { DogPlace, DogProblem, DogView } from '@pixel-hotel/shared';
import { setCompanion, startOldHand, undoOldHand, stageView, townTalkFacts, townToday, unlocked, type StageView, type TodayExtras, type TownTalkFacts, type TownToday } from '@pixel-hotel/shared';
import { stagingOn } from './stageFlag.ts';
import { recipesApi } from './recipesApi.ts';
import './recipesFlag.ts';
import { setRecipeViewer } from './recipeViewer.ts';
import { savesApi } from './savesApi.ts';
import { tavernApi } from './tavernApi.ts';
import { visitorsApi } from './visitorsApi.ts';
import { errandsApi } from './errandsApi.ts';
import { ratsApi } from './ratsApi.ts';
import { squareApi } from './squareApi.ts';
import { castleApi } from './castleApi.ts';
import { eventsApi } from './eventsApi.ts';
import { realmApi } from './realmApi.ts';
import { worldsApi } from './worldsApi.ts';
import { realmForageApi } from './realmForageApi.ts';
import { beachPlaceApi } from './beachPlaceApi.ts';
import { woodsApi } from './woodsApi.ts';
import type { WoodsHitResult, WoodsNodeView } from '@pixel-hotel/shared';
import { realmFindsApi } from './realmFindsApi.ts';
import { realmWildApi } from './realmWildApi.ts';
import { realmWaterApi } from './realmWaterApi.ts';
import { wateringApi } from './wateringApi.ts';
import { pageWaterFlag, pageWeatherFlag } from './wateringFlag.ts';
import { WATERING_ENABLED, type RealmChunkList, type Weather } from '@pixel-hotel/shared';
import type { GiftItem, GiftOut } from '@pixel-hotel/shared';
import { giftsApi } from './giftsApi.ts';
import { bigCatchApi, type BigCatchLocal } from './bigCatchApi.ts';
import type { DailyFindView, ForageView, RealmFindResult, RealmForageResult, RealmWildResult, RealmWildView } from '@pixel-hotel/shared';
import type { PondStockView, StockedPond, RealmFishResult, RealmStockResult, RealmWaterResult, WaterBodyView } from '@pixel-hotel/shared';
import type { Face, RealmBody, RealmCell, RealmDropsView, RealmGrid, RealmResult, RealmTreeView, RealmView } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

export type { SaveResult, TavernTask } from './apiShared.ts';
export { peekSavedGame, problemMessage } from './savesApi.ts';
export { SAVE_TROUBLE_NOTICE } from './safeLoad.ts';

/** Save tools that only exist for a local game (the settings panel uses them). */
export interface LocalSaves {
  /** The save as text, for a downloaded file. */
  exportSave(): string;
  /** Checks the version, then loads the save (the current one becomes the backup). */
  importSave(text: string): SaveResult;
  hasBackup(): boolean;
  /** Swaps the current save and the backup. */
  restoreBackup(): SaveResult;
  /** Starts over (the current save becomes the backup). */
  newGame(): void;
}

export class LocalGameAPI implements GameAPI, LocalSaves {
  state: GameState;
  /** The text this game was opened from: it becomes the backup in confirmStarted(). Null: a new game, or a save tool already wrote the backup. */
  pendingBackup: string | null = null;
  /** O1: the savedAt of the save text this game was opened from (null: a new game), read before open() writes anything. */
  openedSavedAt: number | null = null;
  /** True when a save this build cannot use could not be copied away: nothing is written over it. */
  writeLocked = false;
  private halted = false;
  /** TWO TABS: the tab mark (SAVE_TAB_KEY) as this game left it when it opened; another mark = the game was opened somewhere else since. */
  private tabMark: string | null = null;
  /** True once another tab opened this save: this one stopped and writes nothing any more. */
  takenOver = false;
  private readonly takenOverListeners = new Set<() => void>();
  /** How many saves were stamped above the last cloud sync because the device clock is behind it (stamp()). */
  private stampBump = 0;
  /** True after a write failed (told once per session). */
  private saveTrouble = false;
  private readonly troubleListeners = new Set<(message: string) => void>();
  /** SK-1: node ids bought since the Skills panel opened (one per rank): a free undo (progressApi.unlearnSkill). Session only, never saved. */
  skillUndo: string[] = [];
  walkState: WalkState;
  grid: NavGrid;
  debugRects: Rect[] = [];
  chatId = 0;
  /** The emote playing now (step 9g-1): transient, not saved. */
  emoteNow: ActiveEmote | null = null;
  readonly chatListeners = new Set<(line: ChatLine) => void>();
  readonly tavernListeners = new Set<(e: TavernClientEvent) => void>();
  /** True while the own avatar is on a tavern errand (walkState.task); a walk of any other kind ends it. */
  errand = false;
  /** TF: the guests still to serve on a SERVE ALL tour (the next one starts after each delivery). */
  serveTour: number[] = [];
  /** The tavern's navigation grid (guests), rebuilt when its furniture changes. */
  tavernGrid: NavGrid | null = null;
  /** TF: overrides config BAR_GUESTS_ENABLED for this API (tests that need table guests only). */
  barGuests: boolean | undefined = undefined;
  /** GUEST RAMP: false = the guest rules of before (tests of other mechanics); undefined = GUEST_RAMP_ENABLED. */
  guestRamp: boolean | undefined = undefined;
  clock = 0;
  /** A run loaded from a save waits for dungeonResume (the player taps Resume). */
  runPaused: boolean;
  /** Run time of the last run save. */
  runSavedAt = 0;

  private constructor(
    readonly storage: SaveStorage,
    readonly now: () => number,
    state: GameState,
    readonly rng: Rng,
  ) {
    this.state = arrangeState(state);
    this.runPaused = this.state.run !== null;
    this.runSavedAt = this.state.run?.timeMs ?? 0;
    this.walkState = this.doorWalk();
    this.grid = this.buildGrid();
    // Customers do not walk while the game is closed: catch up with maths only.
    this.catchUp();
    setRecipeViewer(() => this.state.player);
  }

  /**
   * Opens the saved game (or a new one). `notice` is a message for the player when the save was migrated, damaged or too old.
   * Never throws for a bad save. Order: the current save (or the newest older one), else the backup, else an older one, else a
   * new game; whatever could not be used is kept. The backup is not touched here: call confirmStarted() when the game runs.
   */
  static open(
    storage: SaveStorage,
    now: () => number = Date.now,
    rng: Rng = Math.random,
    chooseLater?: (usual: string, later: string, partial: boolean) => boolean,
  ): { api: LocalGameAPI; notice: string | null } {
    const mark = newTabMark();
    // Our own mark, never read back: another tab may have written its mark in between. Only a full storage keeps the old one, and then that counts.
    const tabMark = storage.set(SAVE_TAB_KEY, mark) ? mark : storage.get(SAVE_TAB_KEY);
    const current = storage.get(saveKey());
    const older = olderSaves(storage).map((o) => o.text);
    const backup = storage.get(SAVE_BACKUP_KEY);
    const newer = hasNewerSave(storage);
    const main = current ?? older.shift() ?? null;
    const candidates: { text: string; from: 'main' | 'backup' | 'older' }[] = [];
    if (main !== null) candidates.push({ text: main, from: 'main' });
    if (backup !== null) candidates.push({ text: backup, from: 'backup' });
    for (const text of older) candidates.push({ text, from: 'older' });
    // The current key is the only save text that playing writes over: if it must be kept and cannot be copied, nothing is written.
    let locked = false;
    let failed = false;
    const keep = (text: string, failedStart = false): void => {
      // When both candidates failed, make room for both originals before the fallback starts saving.
      if (!keepCopy(storage, text, failedStart ? 'failed' : 'main') && text === current) locked = true;
    };
    const finish = (api: LocalGameAPI, ...notices: (string | null)[]) => {
      api.writeLocked = locked;
      api.tabMark = tabMark;
      // MINE CAVES slice 3: an OLD dig-mine visit in the save ends safely here, before any Resume screen (bag banked, nothing lost).
      const retired = api.retireOldDigRun();
      const saved = api.save();
      return { api, saved, notice: [newer ? NEWER_SAVE_NOTICE : null, ...notices, retired ? DIG_RUN_RETIRED_NOTICE : null].filter((n) => n !== null).join(' ') || null };
    };
    for (const c of candidates) {
      let api: LocalGameAPI;
      let r: ReturnType<typeof readSave>;
      try {
        r = readSave(c.text);
        if (!r.ok) throw new Error(r.problem);
        api = new LocalGameAPI(storage, now, r.state, rng);
      } catch (e) {
        console.warn('A save could not be started', e);
        failed = true;
        // Older versioned keys stay where they are and a newer backup is never written over: only the others need a copy.
        if (c.text === current || (c.from === 'backup' && !newer)) keep(c.text, true);
        continue;
      }
      if (r.dropped > 0) keep(c.text);
      // Version order and play order can disagree after a rollback. Ask before
      // opening stamps the usual game with today's date.
      const text = c.text;
      const offered = noteLaterPlay(storage, saveSummary(text)?.savedAt ?? 0);
      let later = offered ? LATER_PLAY_NOTICE : null;
      if (offered) requireCloudChoice(storage);
      if (offered && chooseLater?.(text, offered.text, offered.read.dropped > 0)) {
        let selected: LocalGameAPI | undefined;
        try {
          selected = new LocalGameAPI(storage, now, offered.read.state, rng);
        } catch (e) {
          console.warn('The older game could not be started', e);
        }
        // Old version keys stay in place. Protect a current game or backup
        // before the chosen game can take its place.
        const needsCopy = text === current || c.from === 'backup';
        if (selected && storage.get(SAVE_TAB_KEY) === tabMark) {
          const chosen = selected;
          chosen.pendingBackup = offered.text;
          chosen.openedSavedAt = saveSummary(offered.text)?.savedAt ?? null;
          // The copy can fit while the migrated game cannot. Release the staged
          // copy on failure so the previous game has room to save again.
          let result: ReturnType<typeof finish> | undefined;
          withImportCopies(storage, copies => {
            if (needsCopy && !keepCopy(copies, text)) return false;
            result = finish(chosen, failed ? FROM_OLDER_NOTICE : null, offered.read.dropped ? DROPPED_NOTICE : null,
              offered.read.migrated ? migratedNotice(offered.read) : null);
            return result.saved;
          });
          if (result?.saved) {
            laterPlayLoaded(storage);
            return result;
          }
        }
        setRecipeViewer(() => api.state.player);
        later = 'Could not switch saves safely. Your previous game is still open. ' + LATER_PLAY_NOTICE;
      }
      api.pendingBackup = text;
      api.openedSavedAt = saveSummary(text)?.savedAt ?? null;
      // Not the save this device synced last (that one is damaged or gone, or an older version of the game played on in its own copy and synced
      // that): the cloud may hold the better game, so nothing goes up unasked. A save below the sync time alone can also be a slow clock.
      const at = api.openedSavedAt ?? 0;
      const playedElsewhere = current === null || older.some((o) => (saveSummary(o)?.savedAt ?? 0) > at);
      // Read only in part = less than what was synced.
      if (failed || r.dropped > 0) requireCloudChoice(storage);
      else if (c.from !== 'main' || (playedElsewhere && at < Number(storage.get(CLOUD_LASTSYNC_KEY)))) forgetCloudSync(storage);
      if (r.migrated) noteOpenedVersion(storage, text);
      const fallback = !failed ? null : c.from === 'older' ? FROM_OLDER_NOTICE : FROM_BACKUP_NOTICE;
      return finish(api, fallback, r.dropped > 0 ? DROPPED_NOTICE : null, r.migrated ? migratedNotice(r) : null, later);
    }
    if (failed) requireCloudChoice(storage);
    else forgetCloudSync(storage);
    const fresh = new LocalGameAPI(storage, now, createNewPlayer(undefined, now()), rng);
    return finish(fresh, failed && !newer ? ALL_FAILED_NOTICE : null);
  }

  /** MINE CAVES slice 3: ends an old dig-mine run from the save (retireDigRun); true when one was ended. */
  retireOldDigRun(): boolean {
    const r = retireDigRun(this.state, this.now());
    if (!r.retired) return false;
    this.state = r.state;
    this.runPaused = false;
    this.runSavedAt = 0;
    return true;
  }

  /**
   * The client calls this once the game has really started (first frame drawn). Only now the save it was opened from becomes the
   * backup; and only when that and the current save are written, old versioned saves are cleaned up.
   */
  confirmStarted(): void {
    const text = this.pendingBackup;
    if (text === null) return;
    const recovered = recoverGroundRewards(this.state, this.now());
    if (recovered !== this.state) {
      this.landedGains = mergeGains(this.landedGains, gainsSince(this.state, recovered));
      this.state = recovered;
    }
    if (!this.save()) return;
    this.pendingBackup = null;
    if (writeBackup(this.storage, text)) cleanupOldSaves(this.storage);
    else if (!hasNewerSave(this.storage)) this.reportSaveTrouble();
  }

  /** A write that fails is told to the player ONCE; a listener that comes later still hears it. */
  onSaveTrouble(listener: (message: string) => void): () => void {
    this.troubleListeners.add(listener);
    if (this.saveTrouble) listener(SAVE_TROUBLE_NOTICE);
    return () => this.troubleListeners.delete(listener);
  }

  reportSaveTrouble(): void {
    if (this.saveTrouble) return;
    this.saveTrouble = true;
    for (const l of this.troubleListeners) l(SAVE_TROUBLE_NOTICE);
  }

  /** True when a game can really start from this state (the save tools try it before they replace anything). */
  canStart(state: GameState): boolean {
    try {
      new LocalGameAPI(memoryStorage(), this.now, structuredClone(state), this.rng);
      return true;
    } catch (e) {
      console.warn('A save could not be started', e);
      return false;
    } finally {
      setRecipeViewer(() => this.state.player); // the trial game above took the lists over
    }
  }

  async needsNewPlayer(): Promise<boolean> {
    return !this.state.playerCreated;
  }

  async createPlayer(choice: NewPlayerChoice): Promise<boolean> {
    if (this.state.playerCreated) return false;
    const config = configForChoice(choice);
    if (!config) return false;
    // REALM S2: the realm's terrain seed comes from the clock (not the rng, so seeded runs keep their rolls) mixed with the player.
    const realmSeed = (Math.floor(this.now()) ^ realmSeedFrom(config.playerId, config.name)) >>> 0;
    worldsApi.leaveWorld(this);
    this.commit({ ...createNewPlayer({ ...config, realmSeed }, this.now()), playerCreated: true });
    // The first-steps goal 1 (a brew) needs crops: a new game gets one root ale brew (START_CROPS), through the ledger.
    const gift = applyChange(this.state!, { reason: 'start', materials: START_CROPS, note: 'first brew' }, this.now());
    if (gift) this.commit(gift);
    this.walkState = this.doorWalk();
    this.grid = this.buildGrid();
    this.tavernGrid = null;
    return true;
  }

  async renamePlayer(name: string): Promise<Player | null> {
    const next = renamePlayer(this.state, name);
    if (!next) return null;
    this.commit(next);
    return structuredClone(next.player);
  }

  /** A copy of the whole state (tests, debugging). */
  snapshot(): GameState {
    return structuredClone(this.state);
  }

  // ---------- GameAPI ----------

  async getPlayer(): Promise<Player> {
    return structuredClone(this.state.player);
  }

  async getStaging(): Promise<StageView> {
    return stageView(this.state, stagingOn());
  }

  async setOldHand(on: boolean): Promise<boolean> {
    const next = on ? startOldHand(this.state) : undoOldHand(this.state);
    if (!next) return false;
    this.commit(next);
    return true;
  }

  async setCompanion(id: string | null): Promise<boolean> {
    const next = setCompanion(this.state, id);
    if (!next) return false;
    this.commit(next);
    return true;
  }

  async currentRoomId(): Promise<number> {
    return this.state.currentRoomId;
  }

  async enterRoom(roomId: number): Promise<RoomState> { return roomsApi.enterRoom(this, roomId); }
  async useDoor(doorId: string): Promise<RoomState | null> { return roomsApi.useDoor(this, doorId); }
  async walk(to: Point): Promise<Point[] | null> { return walkApi.walk(this, to); }
  async stopWalk(at: Point): Promise<void> { return walkApi.stopWalk(this, at); }
  async sit(uid: number, tap?: Point): Promise<SitResult | null> { return walkApi.sit(this, uid, tap); }
  async serve(uid: number): Promise<ServeResult | null> { return walkApi.serve(this, uid); }

  async getItems(): Promise<FurnitureItem[]> { return roomsApi.getItems(this); }

  async getPlacedCounts(): Promise<Record<string, number>> { return roomsApi.getPlacedCounts(this); }
  async getSuiteStars(): Promise<number> {
    const suite = this.state.rooms.find(r => r.id === this.state.player.hotelRoomId);
    return suite ? roomScore(suite, this.state.items).stars : 1;
  }
  async getPlacedPlaces(): Promise<Record<string, PlacedPlace[]>> { return roomsApi.getPlacedPlaces(this); }
  async placeItem(uid: number, at: PlaceAt): Promise<ItemsResult> { return roomsApi.placeItem(this, uid, at); }
  async moveItem(uid: number, at: PlaceAt): Promise<ItemsResult> { return roomsApi.moveItem(this, uid, at); }
  async rotateItem(uid: number, quarter?: boolean): Promise<ItemsResult> { return roomsApi.rotateItem(this, uid, quarter); }
  async pickUpItem(uid: number): Promise<ItemsResult> { return roomsApi.pickUpItem(this, uid); }
  async getInventory(): Promise<Inventory> { return roomsApi.getInventory(this); }
  async moveSlot(from: SlotRef, to: SlotRef): Promise<SlotLayout | null> { return roomsApi.moveSlot(this, from, to); }
  async toolToHotbar(slot: HandSlot, index?: number): Promise<SlotLayout | null> { return roomsApi.toolToHotbar(this, slot, index); }
  async holdTool(slot: HandSlot | null): Promise<Equipped | null> { return roomsApi.holdTool(this, slot); }
  async wieldWeapon(id: GearId): Promise<Equipped | null> { return roomsApi.wieldWeapon(this, id); }
  async setArmor(change: { on?: boolean; show?: boolean }): Promise<Equipped | null> { return roomsApi.setArmor(this, change); }
  async hotbarToBag(index: number): Promise<SlotLayout | null> { return roomsApi.hotbarToBag(this, index); }
  async tidyBag(tab: BagTab, how: 'sort' | 'stack'): Promise<SlotLayout> { return roomsApi.tidyBag(this, tab, how); }
  async setLook(look: AvatarLook): Promise<AvatarLook> { return roomsApi.setLook(this, look); }

  async chat(text: string): Promise<ChatLine | null> {
    const clean = cleanChatText(text);
    if (clean === null) return null;
    const p = this.state.player;
    const line: ChatLine = { id: ++this.chatId, avatarId: p.id, name: p.name, text: clean, at: this.now() };
    for (const l of this.chatListeners) l(line);
    return line;
  }

  onChat(listener: (line: ChatLine) => void): () => void {
    this.chatListeners.add(listener);
    return () => this.chatListeners.delete(listener);
  }

  // ---------- Catalog and rooms (step 7) ----------

  async buyCatalog(typeId: string): Promise<BuyResult | null> { return catalogApi.buyCatalog(this, typeId); }
  async buyStyle(kind: StyleKind, id: string): Promise<boolean> { return roomsApi.buyStyle(this, kind, id); }
  async applyStyle(roomId: number, kind: StyleKind, id: string): Promise<Room | null> { return roomsApi.applyStyle(this, roomId, kind, id); }
  async setWorldType(roomId: number, type: WorldType | null): Promise<Room | null> { return roomsApi.setWorldType(this, roomId, type); }
  async reshapeHotel(roomId: number, shapeId: string, confirmedFloor?: Room['floorCells']): Promise<Room | null> { return roomsApi.reshapeHotel(this, roomId, shapeId, confirmedFloor); }
  async giftable(): Promise<GiftItem[]> { return giftsApi.giftable(this); }
  async giftTake(item: GiftItem, to: string, key: string): Promise<boolean> { return giftsApi.giftTake(this, item, to, key); }
  async giftsOut(): Promise<GiftOut[]> { return giftsApi.giftsOut(this); }
  async giftSettle(key: string, delivered: boolean): Promise<void> { return giftsApi.giftSettle(this, key, delivered); }
  async giftReceive(id: number, item: GiftItem): Promise<'added' | 'had' | 'not_saved' | 'unknown'> { return giftsApi.giftReceive(this, id, item); }
  async getShowcase(uid: number): Promise<ShowcaseView | null> { return roomsApi.getShowcase(this, uid); }
  async setShown(uid: number, slot: number, id: string | null, size?: FishSize): Promise<{ view: ShowcaseView; items: FurnitureItem[] } | null> { return roomsApi.setShown(this, uid, slot, id, size); }
  async paintFloor(roomId: number, from: { c: number; r: number }, to: { c: number; r: number }, id: string): Promise<Room | null> { return roomsApi.paintFloor(this, roomId, from, to, id); }
  async placeBlock(c: number, r: number, blockId: string, facing?: number): Promise<BlockResult> { return blocksFarmApi.placeBlock(this, c, r, blockId, facing); }
  async undoBlockLine(cells: readonly UndoCell[], blockId: string): Promise<{ room: Room; returned: number } | null> { return blocksFarmApi.undoBlockLine(this, cells, blockId); }
  async rotateBlock(c: number, r: number): Promise<BlockResult> { return blocksFarmApi.rotateBlock(this, c, r); }
  async pickUpBlock(c: number, r: number): Promise<BlockResult> { return blocksFarmApi.pickUpBlock(this, c, r); }
  async hitBlock(c: number, r: number, sweep?: boolean): Promise<BlockResult> { return blocksFarmApi.hitBlock(this, c, r, sweep); }
  async useToyBlock(c: number, r: number): Promise<ToyResult> { return blocksFarmApi.useToyBlock(this, c, r); }
  async buyBlocks(blockId: string, qty: number): Promise<GainList | null> { return blocksFarmApi.buyBlocks(this, blockId, qty); }
  async upgradeRoom(roomId: number): Promise<Room | null> { return roomsApi.upgradeRoom(this, roomId); }
  async restoreSpot(id: string): Promise<{ room: Room; job: RestoreJob; last: boolean } | null> { return roomsApi.restoreSpot(this, id); }
  async getRoom(roomId: number): Promise<Room | null> { return roomsApi.getRoom(this, roomId); }
  async currentHint(): Promise<string | null> { return progressApi.currentHint(this); }
  async ensureTutorialCookSupplies(): Promise<boolean> { return progressApi.ensureTutorialCookSupplies(this); }
  async ensureTutorialBrewSupplies(): Promise<boolean> { return progressApi.ensureTutorialBrewSupplies(this); }
  async grantGuide(gems: number, materials?: Record<string, number>): Promise<GainList | null> { return progressApi.grantGuide(this, gems, materials); }

  // ---------- The dungeon (step 9) ----------

  async getRun(): Promise<RunView | null> { return dungeonApi.getRun(this); }
  async dungeonStart(lunch: readonly FoodId[] = [], opts: { daily?: boolean; tier?: number } = {}): Promise<DungeonRun | null> { return dungeonApi.dungeonStart(this, lunch, opts); }
  async getDailyCrypt(): Promise<DailyCryptView> { return dungeonApi.getDailyCrypt(this); }
  async dungeonInput(input: DungeonInput): Promise<RunUpdate | null> { return dungeonApi.dungeonInput(this, input); }
  async dungeonAdvance(dtMs: number): Promise<RunUpdate | null> { return dungeonApi.dungeonAdvance(this, dtMs); }
  async dungeonPause(): Promise<void> { return dungeonApi.dungeonPause(this); }
  async dungeonResume(): Promise<void> { return dungeonApi.dungeonResume(this); }
  async craft(recipeId: string, madeBefore = 0): Promise<GainList | null> { return dungeonApi.craft(this, recipeId, madeBefore); }
  async benchTry(slots: readonly BenchSlot[]): Promise<BenchTryResult | null> { return dungeonApi.benchTry(this, slots); }
  async buyGear(id: ShopGearId): Promise<GainList | null> { return dungeonApi.buyGear(this, id); }

  // ---------- The mine and the forge (step 9c) ----------

  async mineStart(depth?: number): Promise<DungeonRun | null> { return dungeonApi.mineStart(this, depth); }
  async smelt(bar: BarId, madeBefore = 0): Promise<GainList | null> { return dungeonApi.smelt(this, bar, madeBefore); }
  async forge(piece: GearId | MineGearId): Promise<GainList | null> { return dungeonApi.forge(this, piece); }

  // ---------- The farm and cooking (step 9b) ----------

  async getFarm(): Promise<FarmView> { return blocksFarmApi.getFarm(this); }
  async plantSeed(c: number, r: number, seed: SeedId, sweep = true): Promise<BlockResult> { return blocksFarmApi.plantSeed(this, c, r, seed, sweep); }
  async hitPlant(c: number, r: number): Promise<BlockResult> { return blocksFarmApi.hitPlant(this, c, r); }
  async spliceSeed(c: number, r: number, seed: SeedId): Promise<BlockResult> { return blocksFarmApi.spliceSeed(this, c, r, seed); }
  async previewSplice(c: number, r: number, seed: SeedId): Promise<SplicePreview> { return blocksFarmApi.previewSplice(this, c, r, seed); }
  async stepRoomDrops(): Promise<RoomDropsView> { return blocksFarmApi.stepRoomDrops(this); }
  async dropItem(id: MaterialId, qty: number, dir?: Point): Promise<DropItemReply> { return blocksFarmApi.dropItem(this, id, qty, dir); }
  /** ROOM DROPS: overrides config ROOM_DROPS_ENABLED for this API (undefined = the config; tests of the old straight-to-bag flow set false). */
  roomDrops: boolean | undefined = undefined;
  /** W4: overrides config ROOM_BLOCKS_ENABLED for this API (undefined = the config; the 3D client sets false in one-world mode). */
  roomBlocks: boolean | undefined = undefined;
  /** PICKUP FILTER (device pref, set by the client): 'rare' = the magnet skips common room drops. */
  pickupFilter: 'all' | 'rare' = 'all';
  /** The clock of the last room drops step (not saved). */
  dropsStepAt: number | null = null;
  /** True when breaks in a room of this kind pop ground drops. */
  groundDrops(kind: RoomKind): boolean { return roomDropsHere(kind, this.roomDrops ?? ROOM_DROPS_ENABLED); }
  async goldExchange(): Promise<GoldExchangeView> { return goldApi.goldExchange(this); }
  async mintGold(typeId: string, qty: number): Promise<GoldExchangeView | null> { return goldApi.mintGold(this, typeId, qty); }
  async meltGold(typeId: string, qty: number): Promise<GoldExchangeView | null> { return goldApi.meltGold(this, typeId, qty); }
  async debugGoldFurni(gold: number): Promise<GoldExchangeView> { return goldApi.debugGoldFurni(this, gold); }
  async openPack(packId: string): Promise<PackOpenResult | null> { return packsApi.openPack(this, packId); }
  async buyHat(hatId: string): Promise<boolean> { return packsApi.buyHat(this, hatId); }
  async buyClothes(id: string): Promise<boolean> { return packsApi.buyClothes(this, id); }
  async emote(kind: string): Promise<ActiveEmote | null> { return roomsApi.emote(this, kind); }
  async currentEmote(): Promise<ActiveEmote | null> { return roomsApi.currentEmote(this); }
  async useItem(uid: number): Promise<UseResult | null> { return usableApi.useItem(this, uid); }
  async renamePet(name: string): Promise<boolean> { return usableApi.renamePet(this, name); }
  async getDog(): Promise<DogView> { return usableApi.dogView(this); }
  async adoptDog(name: string): Promise<{ name: string } | { problem: DogProblem }> { return usableApi.adoptDog(this, name); }
  async dogDig(place: DogPlace): Promise<MaterialId | null> { return usableApi.dogDig(this, place); }
  async buySeeds(seed: SeedId, qty: number): Promise<GainList | null> { return blocksFarmApi.buySeeds(this, seed, qty); }

  // ---------- The tavern (step 9t) ----------

  async getTavern(): Promise<TavernView> { return tavernApi.getTavern(this); }
  onTavern(listener: (e: TavernClientEvent) => void): () => void { return tavernApi.onTavern(this, listener); }

  async serveGuest(guestId: number): Promise<boolean> { return tavernApi.serveGuest(this, guestId); }
  async learnBardTune(tuneId: string): Promise<boolean> { return tavernApi.learnBardTune(this, tuneId); }
  async pourAt(standUid: number, slot: number): Promise<boolean> { return tavernApi.pourAt(this, standUid, slot); }
  async pourHeld(heldMs: number, pick?: { standUid: number; slot: number }): Promise<boolean> { return tavernApi.pourHeld(this, heldMs, pick); }
  async skipPour(pick?: { standUid: number; slot: number }): Promise<boolean> { return tavernApi.skipPour(this, pick); }
  async carryHeld(guestId: number): Promise<boolean> { return tavernApi.carryHeld(this, guestId); }
  async riddleChoices(guestId: number): Promise<MaterialId[]> { return tavernApi.riddleChoices(this, guestId); }
  async guessRiddle(guestId: number, item: MaterialId): Promise<{ hit: boolean; tip: number; queued: boolean } | null> { return tavernApi.guessRiddle(this, guestId, item); }
  async returnTray(): Promise<boolean> { return tavernApi.returnTray(this); }
  async giveOnTheHouse(guestId: number): Promise<boolean> { return tavernApi.giveOnTheHouse(this, guestId); }
  async ringCallBell(): Promise<{ guestId: number | null } | null> { return tavernApi.ringCallBell(this); }
  async grabAll(): Promise<boolean> { return tavernApi.grabAll(this); }
  async serveAll(): Promise<boolean> { return tavernApi.serveAll(this); }
  async handOver(guestId: number): Promise<boolean> { return tavernApi.carryHeld(this, guestId); }
  async tidyTable(messId: number, what: 'coins' | 'dish'): Promise<boolean> { return tavernApi.tidyTable(this, messId, what); }
  async getCasks(): Promise<CaskView[]> { return tavernApi.getCasks(this); }
  async fillCask(rackUid: number, slot: number, drink: DrinkId, qty: number): Promise<boolean> { return tavernApi.fillCask(this, rackUid, slot, drink, qty); }
  async collectCask(rackUid: number, slot: number): Promise<{ item: MaterialId; mugs: number; tier: 'fresh' | DrinkTier; gains: GainList } | null> { return tavernApi.collectCask(this, rackUid, slot); }
  async collectBrew(barrelUid: number): Promise<{ drink: MaterialId; mugs: number; gains: GainList } | null> { return tavernApi.collectBrew(this, barrelUid); }
  async startBrew(barrelUid: number, drink: DrinkId): Promise<boolean> { return tavernApi.startBrew(this, barrelUid, drink); }
  async getMenu(): Promise<MenuRowView[]> { return tavernApi.getMenu(this); }
  async setMenuEntry(id: string, change: { on?: boolean }): Promise<MenuRowView[] | null> { return tavernApi.setMenuEntry(this, id, change); }
  async setTavernOpen(open: boolean): Promise<boolean> { return tavernApi.setTavernOpen(this, open); }
  async tavernLayoutOffer(): Promise<'apart' | 'cellar' | false> { return tavernApi.tavernLayoutOffer(this); }
  async chooseTavernLayout(mode: 'rearrange' | 'keep' | 'cellar' | 'sidedoor'): Promise<Room | null> { return tavernApi.chooseTavernLayout(this, mode); }
  async ringBell(): Promise<{ ok: true } | { ok: false; reason: NightRefusal | 'away'; restMs: number }> { return tavernApi.ringBell(this); }
  async closeNightCard(): Promise<void> { return tavernApi.closeNightCard(this); }
  async claimRenownRank(rank: number): Promise<{ gift: string | null; wear?: string; tokensLost?: number } | null> { return tavernApi.claimRenownRank(this, rank); }
  async getCommissionBoard(tzOffsetMin: number): Promise<CommissionBoard> { return tavernApi.getCommissionBoard(this, tzOffsetMin); }
  async getWishGroup(): Promise<WishGroupView | null> { return tavernApi.getWishGroup(this); }
  async inviteWishGroup(): Promise<{ ok: true; waiting: boolean } | { refused: WishGroupRefusal }> { return tavernApi.inviteWishGroup(this); }
  async declineWishGroup(): Promise<boolean> { return tavernApi.declineWishGroup(this); }
  async getEveningGuest(): Promise<EveningGuestView | null> { return tavernApi.getEveningGuest(this); }
  async giveEveningWish(which?: EveningWhich): Promise<EveningGift | { refused: EveningRefusal }> { return tavernApi.giveEveningWish(this, which); }
  async handInCommission(slot: number, tzOffsetMin: number): Promise<{ gems: number; renown: number; tickets?: number; tokensLost?: number } | { refused: CommissionRefusal }> { return tavernApi.handInCommission(this, slot, tzOffsetMin); }
  async handInAllCommissions(tzOffsetMin: number): Promise<{ gems: number; renown: number; slots: number[]; tickets?: number; tokensLost?: number }> { return tavernApi.handInAllCommissions(this, tzOffsetMin); }
  async getCravings(): Promise<{ open: boolean; fromRank: number; weeks: WeekCravings[] }> { return tavernApi.getCravings(this); }
  async getRecipes(): Promise<RecipeBookView> { return recipesApi.getRecipes(this); }
  async claimRenownSteps(): Promise<Omit<StepsClaimed, 'state'> | null> { return recipesApi.claimRenownSteps(this); }
  async chooseRecipe(id: string): Promise<boolean> { return recipesApi.chooseRecipe(this, id); }
  async tryPot(items: readonly string[]): Promise<PotResult | null> { return recipesApi.tryPot(this, items); }
  async buyRecipe(id: string): Promise<boolean> { return recipesApi.buyRecipe(this, id); }
  async seeRecipeNews(): Promise<void> { recipesApi.seeRecipeNews(this); }
  async getTavernCalendar(): ReturnType<GameAPI['getTavernCalendar']> { return tavernApi.getTavernCalendar(this); }
  async openFinds(ids: number[]): Promise<OpenedFind[]> { return eventsApi.openFinds(this, ids); }
  async openMidwinterChest(): Promise<GrantedSurprise | null> { return eventsApi.openMidwinterChest(this); }

  async openTavernGift(id: number): Promise<GrantedSurprise | null> { return tavernApi.openTavernGift(this, id); }

  async wipeCrumbs(key: string): Promise<boolean> { return tavernApi.wipeCrumbs(this, key); }
  async renameSignature(): Promise<SignatureView | null> { return tavernApi.renameSignature(this); }
  async getSquare(): Promise<SquareView> { return squareView(this.state, this.now(), this.seasonForce); }
  async getTownToday(extras: TodayExtras = {}): Promise<TownToday> { return townToday(this.state, this.now(), unlocked(this.state, stagingOn()), extras, this.seasonForce); }
  async getTownTalk(): Promise<TownTalkFacts> { return townTalkFacts(this.state, this.now(), unlocked(this.state, stagingOn())); }
  async getCastle(tzOffsetMin: number): Promise<CastleView> { return castleApi.getCastle(this, tzOffsetMin); }
  async getBigCatch(): Promise<BigCatchLocal> { return bigCatchApi.getBigCatch(this); }
  async bigCatchReel(pulls: number) { return bigCatchApi.bigCatchReel(this, pulls); }
  async claimBigCatch(day: number, online: boolean) { return bigCatchApi.claimBigCatch(this, day, online); }
  async buyAtStall(stall: StallId, kind: GoodsKind, id: string, qty?: number): Promise<StallBuyResult | null> { return squareApi.buyAtStall(this, stall, kind, id, qty); }
  async getErrand() { return errandsApi.getErrand(this); }
  async handInErrand(id: string) { return errandsApi.handInErrand(this, id); }
  async getCropBox() { return errandsApi.getCropBox(this); }
  async handInCropBox() { return errandsApi.handInCropBox(this); }
  async getCellarRatsRound() { return ratsApi.getCellarRatsRound(this); }
  async finishCellarRats(round: RatsRound, elapsedMs: number) { return ratsApi.finishCellarRats(this, round, elapsedMs); }
  async getVisitors(): Promise<VisitorsView> { return visitorsApi.getVisitors(this); }
  /** ST3-1 / EV3-1: a season override for a look before the dates (?season=midwinter; session only, never saved). The kill switch still wins. */
  seasonForce: string | null = seasonForceFrom(pageSearch());
  /** L2c CARNIVAL: this page's flag (config CARNIVAL_ENABLED or ?carnival=1; session only) and the round in play (memory only, never saved). */
  carnivalOn: boolean = carnivalOn();
  carnivalPlay: CarnivalPlay | null = null;
  async getCarnival(tzOffsetMin: number): Promise<CarnivalView> { return carnivalApi.getCarnival(this, tzOffsetMin); }
  async startCarnivalGame(boothId: string) { return carnivalApi.startCarnivalGame(this, boothId); }
  async finishCarnivalGame(game: CarnivalGameId, score: number) { return carnivalApi.finishCarnivalGame(this, game, score); }
  async drawCarnivalPrize() { return carnivalApi.drawCarnivalPrize(this); }
  async getSeason(): Promise<SeasonLook | null> { return eventsApi.getSeason(this); }
  async getMidwinter(): Promise<MidwinterView> { return eventsApi.getMidwinter(this); }
  async lightMidwinterLantern(index: number): Promise<{ ok: true; lit: number } | { ok: false; problem: LanternProblem | 'outside' }> { return eventsApi.lightMidwinterLantern(this, index); }
  async claimMidwinter(): Promise<{ furniture: string[]; materials: Record<string, number> } | null> { return eventsApi.claimMidwinter(this); }
  async getMidwinterStall(): Promise<MidwinterStallView> { return eventsApi.getMidwinterStall(this); }
  async buyMidwinterStall(id: string): Promise<{ ok: true } | { ok: false; problem: MidwinterStallProblem }> { return eventsApi.buyMidwinterStall(this, id); }
  async joinSong(guestId: number): Promise<{ renown: number; tip: number; mates: number[] } | null> { return visitorsApi.joinSong(this, guestId); }
  async hushSong(guestId: number): Promise<{ calmed: number[] } | null> { return visitorsApi.hushSong(this, guestId); }
  async getAwaySummary(lastSeenMs: number, tzOffsetMin: number): Promise<AwaySummary> { return tavernApi.getAwaySummary(this, lastSeenMs, tzOffsetMin); }
  async getClaw(tzOffsetMin: number): Promise<ClawView> { return tavernApi.getClaw(this, tzOffsetMin); }
  async playClaw(input: ClawInput, tzOffsetMin: number): Promise<{ outcome: ClawOutcome; prize: string | null; paidWith: 'free' | 'token'; gains: GainList; view: ClawView } | { refused: ClawRefusal }> { return tavernApi.playClaw(this, input, tzOffsetMin); }
  async markTavernIntroSeen(): Promise<void> { return tavernApi.markTavernIntroSeen(this); }
  async loadTap(standUid: number, slot: number, drink: DrinkId, qty: number): Promise<boolean> { return tavernApi.loadTap(this, standUid, slot, drink, qty); }
  async unloadTap(standUid: number, slot: number, qty: number | 'all'): Promise<boolean> { return tavernApi.unloadTap(this, standUid, slot, qty); }
  async loadStash(pieceUid: number, slot: number, dish: FoodId, qty: number): Promise<boolean> { return tavernApi.loadStash(this, pieceUid, slot, dish, qty); }
  async addToStash(dish: FoodId): Promise<number> { return tavernApi.addToStash(this, dish); }
  async unloadStash(pieceUid: number, slot: number, qty: number | 'all'): Promise<boolean> { return tavernApi.unloadStash(this, pieceUid, slot, qty); }
  async refillAll(kind: 'taps' | 'stash'): Promise<number> { return tavernApi.refillAll(this, kind); }
  async startCook(stoveUid: number, food: FoodId, qty: number, cuts?: readonly number[]): Promise<boolean> { return tavernApi.startCook(this, stoveUid, food, qty, cuts); }
  async stirCook(stoveUid: number, heldMs: number): Promise<{ grade: StirGrade; savedMs: number } | null> { return tavernApi.stirCook(this, stoveUid, heldMs); }
  async collectCook(stoveUid: number): Promise<{ food: FoodId; qty: number; gains: GainList } | null> { return tavernApi.collectCook(this, stoveUid); }
  async startWork(uid: number, recipe: string, qty: number): Promise<boolean> { return tavernApi.startWork(this, uid, recipe, qty); }
  async collectWork(uid: number): Promise<{ item: MaterialId; qty: number; gains: GainList } | null> { return tavernApi.collectWork(this, uid); }
  inTavern(): boolean { return tavernApi.inTavern(this); }
  inWork(): boolean { return tavernApi.inWork(this); }

  startErrand(to: Point, task: TavernTask): boolean { return tavernApi.startErrand(this, to, task); }

  nextServe(): boolean { return tavernApi.nextServe(this); }

  dropServe(): void { return tavernApi.dropServe(this); }

  runErrand(): void { return tavernApi.runErrand(this); }

  async getLakeside(): Promise<LakesideView> { return lakesideApi.getLakeside(this); }
  async feedDucks(): Promise<MaterialId | null> {
    const r = feedDucks(this.state, this.now());
    if (!r) return null;
    this.commit(r.state);
    return r.food;
  }
  async chopTree(index: number): Promise<ChopUpdate | null> { return lakesideApi.chopTree(this, index); }
  async castAt(target: Point): Promise<CastPlan | null> { return lakesideApi.castAt(this, target); }
  async sellFish(lines: readonly FishLine[], confirmation?: FishConfirmation): Promise<{ gems: number } | null> { return lakesideApi.sellFish(this, lines, confirmation); }
  async fishTrade(id: string, sure?: boolean): Promise<GainList | null> { return lakesideApi.fishTrade(this, id, sure); }
  async buyBait(id: string, qty: number): Promise<GainList | null> { return lakesideApi.buyBait(this, id, qty); }
  async fishStart(bait?: FishBait): Promise<FishSession | null> { return lakesideApi.fishStart(this, bait); }
  async fishStep(inputs: readonly FishInput[], dtMs: number): Promise<FishUpdate | null> { return lakesideApi.fishStep(this, inputs, dtMs); }
  async fishStop(): Promise<void> { return lakesideApi.fishStop(this); }
  async bookOpened(): Promise<void> { return progressApi.bookOpened(this); }
  async setTreasure(id: string | null): Promise<boolean> { return progressApi.setTreasure(this, id); }
  async claimBookReward(tab: BookTab, percent: number): Promise<BookClaim | null> { return progressApi.claimBookReward(this, tab, percent); }
  async getTrophies(): Promise<TrophyRow[]> { return progressApi.getTrophies(this); }
  async claimTrophy(id: string): Promise<TrophyClaim | null> { return progressApi.claimTrophy(this, id); }
  async getSkills(): Promise<SkillsView> { return progressApi.getSkills(this); }
  async buySkill(id: string): Promise<SkillsView | null> { return progressApi.buySkill(this, id); }
  async unlearnSkill(id: string): Promise<SkillsView | null> { return progressApi.unlearnSkill(this, id); }
  async respecSkills(): Promise<SkillsView | null> { return progressApi.respecSkills(this); }
  async getLevelCard(): Promise<LevelCard> { return levelCard(this.state); }
  async claimLevelGifts(): Promise<GainList | null> { return progressApi.claimLevelGifts(this); }
  async pickLevelGift(level: number, id: string): Promise<GainList | null> { return progressApi.pickLevelGift(this, level, id); }
  async getQuestBoard(tzOffsetMin: number): Promise<QuestBoard> { return progressApi.getQuestBoard(this, tzOffsetMin); }
  async claimQuest(claimId: string, tzOffsetMin: number): Promise<{ gems: number; tickets?: number } | null> { return progressApi.claimQuest(this, claimId, tzOffsetMin); }
  async getSurveyBoard(unlocked: boolean): Promise<SurveyBoard | null> { return surveyApi.getSurveyBoard(this, unlocked); }
  async claimSurveyTask(id: string, unlocked: boolean): Promise<{ gems: number; gives: Partial<Record<MaterialId, number>> } | null> { return surveyApi.claimSurveyTask(this, id, unlocked); }

  /** Saves a new state and returns what it gave (the items the ledger wrote since the old state). */
  commitGains(next: GameState): GainList {
    const gains = gainsSince(this.state, next);
    this.commit(next);
    return gains;
  }

  /** The same for a purchase: null = it could not be written, so nothing was bought (commitPaid). */
  payGains(next: GameState, refused?: string): GainList | null {
    const gains = gainsSince(this.state, next);
    return this.commitPaid(next, refused) ? gains : null;
  }

  /** A fishing line that is cast (not saved: a reload loses it, and nothing is lost with it). */
  fish: FishSession | null = null;
  /** J10: when the last line came up early (a tap before the dip; real time), or null: a new cast waits FISH_EARLY_LOCK_MS. */
  fishEarlyAt: number | null = null;
  /** F1: where the last lake cast's bobber lands (castAt), for the depth and the hot spot; null = unknown (not saved). */
  fishCastAt: Point | null = null;
  /** F2: lake catches in a row (not saved: a reload starts again). */
  fishStreak = 0;
  /** SURPRISE LADDER V5: a chest that got away waits in its water for the next casts (fishChest.ts; not saved). */
  readonly fishChestMemo: Record<'lake' | 'realm', FishChestMemo | null> = { lake: null, realm: null };

  lakesideView(): LakesideView { return lakesideApi.lakesideView(this); }

  farmView(): FarmView { return blocksFarmApi.farmView(this); }

  applyRun(next: DungeonRun): RunUpdate { return dungeonApi.applyRun(this, next)!; }
  /** Until then closed finds stay on the floor: the last pickup could not be written (dungeonApi.ts stepRun). */
  bagShutUntil = 0;

  /** Tests only: furniture of these types into the bag (ledger reason 'debug'). */
  debugGiveFurniture(typeIds: readonly string[]): void {
    if (!cheatsAllowed()) return; // never on a public host (cheatGate.ts)
    const next = applyChange(this.state, { reason: 'debug', addFurniture: [...typeIds] }, this.now());
    if (next) this.commit(next);
  }

  /** Starts the shop clock (the browser calls it once; tests call update() themselves). */
  startClock(): void {
    if (this.clock) return;
    this.clock = window.setInterval(() => this.update(), SHOP_TICK_MS);
    // CODE HEALTH 5: write a pending coalesced save before the page hides or goes. Capture phase = before the cloud sync's own
    // listeners (cloud3d.ts) read the save text.
    const onHide = (): void => {
      // The quiet steps of a run (walking) since its last save go with it: the phone may close the game now.
      const run = this.state.run;
      if (run && run.timeMs !== this.runSavedAt) {
        this.runSavedAt = run.timeMs;
        this.saveSoon();
      }
      this.flushSave();
    };
    window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') onHide(); }, true);
    window.addEventListener('pagehide', onHide, true);
    window.addEventListener('beforeunload', onHide, true);
  }

  /** CODE HEALTH 5: the state is dirty and a write is due within SAVE_COALESCE_MS. */
  private saveDirty = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  /** The gems and gold of the last write (or try): saveSoon writes at once when they changed. */
  private savedMoney = '';
  private money(): string {
    const { gems, gold } = this.state.player.wallet;
    return `${gems}/${gold}`;
  }

  /**
   * Marks the state to be saved; many calls inside the window make ONE write. Money that changed is written at once: a stuck tab that
   * another one takes over from (tabGuard.ts) never gets to write what was waiting.
   */
  saveSoon(): void {
    if (this.halted) return;
    this.saveDirty = true;
    if (this.money() !== this.savedMoney) return void this.save();
    if (this.saveTimer === null) this.saveTimer = setTimeout(() => this.flushSave(), SAVE_COALESCE_MS);
  }

  /** Writes now if a coalesced save is waiting (else nothing). */
  flushSave(): void {
    if (this.saveDirty) this.save();
  }

  /** True while a coalesced write is waiting. */
  get savePending(): boolean {
    return this.saveDirty;
  }

  /**
   * Moves the shop on to now: walking customers in SHOP_TICK_MS steps, or (after a gap longer
   * than SHOP_CATCH_UP_GAP_MS) the maths-only catch-up. Sends the shop events.
   */
  update(): void {
    const now = this.now();
    // ROOM DROPS: a drop whose life ended goes back to the bag even when no client steps the drops (the 2D game, a room left behind).
    const expired = bankExpiredDrops(this.state, now);
    if (expired.banked.length > 0) this.bankGains(expired.state);
    this.runErrand();
    // The device clock was set back: go on from now instead of standing still until it has caught up.
    if (this.state.tavern.updatedAt > now) this.state = { ...this.state, tavern: { ...this.state.tavern, updatedAt: now } };
    if (now - this.state.tavern.updatedAt > SHOP_CATCH_UP_GAP_MS) {
      this.catchUp();
      const caught = tavernApi.autoCollect(this.state, now);
      this.state = caught.state;
      this.save();
      for (const e of caught.events) this.emitTavern(e);
      this.emitTavern({ t: 'guests', guests: this.state.tavern.guests });
      return;
    }
    const tavernEvents: TavernEvent[] = [];
    let s = this.state;
    // The guests (step 9t) step on the tavern's clock.
    while (s.tavern.updatedAt + SHOP_TICK_MS <= now) {
      const at = s.tavern.updatedAt + SHOP_TICK_MS;
      const r = stepTavern(s, this.tavernWorld(s), SHOP_TICK_MS, this.rng, at);
      s = r.state;
      tavernEvents.push(...r.events);
    }
    // C6: songs end, and now and then an eating guest starts one (visitorsApi.stepSongs; only while the player is in the tavern).
    const songs = visitorsApi.stepSongs(this, s, now);
    s = songs.state;
    // Also piles that were already lying there (an old save, a missed event): sweep when nothing else changed.
    if (s === this.state && s.tavern.mess.length === 0) return;
    // Auto-collect (owner 17 Nov): a guest's coins, gem tip and empty mug go straight to the wallet; the usual events still play.
    const swept = tavernApi.autoCollect(s, now);
    s = swept.events.length > 0 ? this.hintDone(swept.state, 2) : swept.state;
    // Only events change what is worth saving; walking positions are not saved every step.
    // CODE HEALTH 5: coalesced (one write per SAVE_COALESCE_MS), flushed on hide / pagehide and by every explicit save.
    if (tavernEvents.length > 0 || swept.events.length > 0 || songs.events.length > 0) {
      this.state = arrangeState(learnDue(s));
      this.saveSoon();
    } else this.state = s;
    for (const e of tavernEvents) this.emitTavern(e);
    for (const e of swept.events) this.emitTavern(e);
    for (const e of songs.events) this.emitTavern(e);
  }

  /** Debug (Blockers mode): rectangles that block walking in the current room (not saved). */
  debugSetBlockers(rects: readonly Rect[]): void {
    this.debugRects = rects.map((r) => ({ ...r }));
    this.grid = this.buildGrid();
  }

  // ---------- LocalSaves ----------

  exportSave(): string { this.flushSave(); return savesApi.exportSave(this); }

  importSave(text: string): SaveResult { this.flushSave(); return savesApi.importSave(this, text); }

  hasBackup(): boolean { return savesApi.hasBackup(this); }

  restoreBackup(): SaveResult { return savesApi.restoreBackup(this); }

  newGame(): void { return savesApi.newGame(this); }

  // ---------- inside ----------

  /** The game did not start: the clock stops and nothing is written any more (the start-error screen may swap the save). */
  halt(): void {
    this.halted = true;
    if (this.clock) window.clearInterval(this.clock);
    this.clock = 0;
  }

  /**
   * TWO TABS (27 Dec): the tab that opened the game last owns the save. False = that is another tab: this one stops for good (its next write
   * would wipe what the other earned, or bring back what it gave away). A missing mark (storage cleared) is no other tab.
   */
  ownsSave(): boolean {
    if (this.takenOver) return false;
    const mark = this.storage.get(SAVE_TAB_KEY);
    if (mark === null || mark === this.tabMark) return true;
    this.stopForOtherTab();
    return false;
  }

  /** Another tab is about to open the game (tabGuard.ts): the last changes are written first, then this one stops. False = it had stopped before. */
  giveWay(): boolean {
    if (this.takenOver || !this.ownsSave()) return false;
    this.flushSave();
    this.stopForOtherTab();
    return true;
  }

  private stopForOtherTab(): void {
    if (this.takenOver) return;
    this.takenOver = true;
    this.halt();
    if (this.takenOverListeners.size === 0) for (const l of this.troubleListeners) l(OTHER_TAB_NOTICE);
    for (const l of this.takenOverListeners) l();
  }

  /** Told once when another tab took the game over; a listener that comes later still hears it. */
  onTakenOver(listener: () => void): void {
    this.takenOverListeners.add(listener);
    if (this.takenOver) listener();
  }

  /**
   * The time a save is stamped with: the clock, but always above the last cloud sync. With a clock that runs behind, every later save would
   * look older than the cloud's: nothing went up any more and the old cloud save was offered. (Only the sync time counts, which the server
   * checked: a local time from a clock that once ran ahead must not stick, the server refuses the future.)
   */
  stamp(): number {
    const now = this.now();
    const sync = Number(this.storage.get(CLOUD_LASTSYNC_KEY));
    return !(sync > 0) || now > sync + this.stampBump ? now : sync + ++this.stampBump;
  }

  /**
   * Writes the save. False = it is not on the device (full or blocked storage, a locked old save, or another tab has the game): told once.
   * A write that failed stays waiting (saveDirty): the next save or flush brings it. The mark is looked at again AFTER the write: a tab that
   * opened in between read the save from before it, so this one stops and its last change does not count here.
   */
  save(): boolean {
    this.saveDirty = false;
    if (this.saveTimer !== null) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.halted || !this.ownsSave()) return false;
    this.savedMoney = this.money(); // also when it fails: a full storage is tried again by the timer, not at every hit
    const ok = !this.writeLocked && this.storage.set(saveKey(), toSaveText(this.state, this.stamp()));
    if (!ok) {
      this.saveDirty = true;
      this.reportSaveTrouble();
    }
    return ok && this.ownsSave();
  }

  /**
   * OWN WORLDS: the state to keep (shared foldWorld): a lensed state (h.land) gets its world written back and its home land back in place.
   * Null = refused and logged: a world's land must never end up in the place of the home land. Nothing changes then.
   */
  private fold(state: GameState): GameState | null {
    const next = foldWorld(state);
    if (next) return next;
    console.error('OWN WORLDS: a change was refused, its land is not the home land and matches no world', { lens: state.lens?.id, gen: state.realm.gen, seed: state.realm.seed });
    this.realmGrid = null; // the refused rule may have written into it
    return null;
  }

  /** Takes over a state without saving (a step that only moved things). */
  adopt(state: GameState): void {
    this.state = this.fold(state) ?? this.state;
  }

  /** Takes over a state and writes it. False = refused (fold) or not on the device; a state that could not be written stays in memory. */
  commit(state: GameState): boolean {
    const next = this.fold(state);
    if (!next) return false;
    this.state = arrangeState(learnDue(next));
    return this.save();
  }

  /** Like commit, but all or nothing: not on the device = the state of before comes back. For what leaves the save (a gift) or replaces it. */
  commitStored(state: GameState): boolean {
    const before = this.state;
    if (this.commit(state)) return true;
    this.state = before;
    return false;
  }

  /** No save of any version and no backup: a new player on a device that stores nothing. */
  private noSaveOnDevice(): boolean {
    return this.storage.get(saveKey()) === null && this.storage.get(SAVE_BACKUP_KEY) === null && olderSaves(this.storage).length === 0;
  }

  /**
   * A purchase or a prize: refused (false, everything as it was, the player is told) when it cannot be written. Only a visit that has no save on the
   * device at all (a browser that blocks storage) keeps it in memory, like everything else there: otherwise nobody could play on in it.
   */
  commitPaid(state: GameState, refused = NOT_BOUGHT_NOTICE): boolean {
    const before = this.state;
    if (this.commit(state)) return true;
    if (!this.takenOver && this.state !== before && (this.writeLocked || this.noSaveOnDevice())) return true;
    this.state = before;
    // After the caller's own refusal text ("Not enough gems"), so this true reason is the one that stays on screen.
    if (!this.takenOver) setTimeout(() => this.troubleListeners.forEach((l) => l(refused)), 0);
    return false;
  }

  /**
   * PERF 17 DEC (docs/PERF-17DEC.md): like commit, but the write joins the coalesced save (one write per SAVE_COALESCE_MS, flushed on
   * hide / pagehide / beforeunload and by every explicit save). For the hot, repeated actions (block hits, places, plants, harvests,
   * drop pickups): a held punch no longer writes the whole save 4 times a second. The state in memory is the truth at once; a write is
   * always the whole state, so nothing can be doubled, and at most the last SAVE_COALESCE_MS is lost when the page dies without a hide.
   */
  commitSoon(state: GameState): void {
    const next = this.fold(state);
    if (!next) return;
    this.state = arrangeState(learnDue(next));
    this.saveSoon();
  }

  emitTavern(e: TavernClientEvent): void { return tavernApi.emitTavern(this, e); }

  hintDone(state: GameState, index: number): GameState { return progressApi.hintDone(this, state, index); }

  /** Gains nobody has been told about yet (quest gems, step BG4). */
  pendingGains: GainList = [];

  /** Drops that went into the bag by themselves (their time was up, or you left the place): the next drops step of any place shows them. */
  private landedGains: GainList = [];
  bankGains(state: GameState): void {
    const before = this.state;
    this.commit(state);
    this.landedGains = mergeGains(this.landedGains, gainsSince(before, this.state));
  }
  landed(): GainList {
    const out = this.landedGains;
    this.landedGains = [];
    return out;
  }

  async takeGains(): Promise<GainList> { return progressApi.takeGains(this); }
  roomById(roomId: number): Room | null { return roomsApi.roomById(this, roomId); }

  /** The gap is done with maths (catchUpTavern): open orders wait, who was eating has paid. */
  catchUp(): void {
    const { tray, serveQueue } = this.state.tavern;
    this.state = catchUpTavern(this.state, this.tavernWorld(this.state), this.now(), this.rng).state;
    // The tray is back in the bag and the queue is empty: the errand and the wait at the taps end too, and the client hears it.
    const busy = this.errand;
    this.errand = false;
    this.serveTour = [];
    this.walkState = { ...this.walkState, task: undefined };
    if (busy) this.emitTavern({ t: 'pour_cancel' });
    if (tray.length > 0) this.emitTavern({ t: 'tray', mugs: [] });
    if (serveQueue.length > 0) this.emitTavern({ t: 'queue', queue: [] });
  }

  tavernWorld(state: GameState): TavernWorld { return tavernApi.tavernWorld(this, state); }

  layout(): SlotLayout { return roomsApi.layout(this); }

  setLayout(l: SlotLayout | null): SlotLayout | null { return roomsApi.setLayout(this, l); }

  room(): Room { return roomsApi.room(this); }

  roomItem(uid: number): FurnitureItem | undefined { return roomsApi.roomItem(this, uid); }

  visibleItems(): FurnitureItem[] { return roomsApi.visibleItems(this); }

  validAt(typeId: string, at: PlaceAt): boolean { return roomsApi.validAt(this, typeId, at); }

  place(s: PlacingSession, snap: SnapMode): ItemsResult { return roomsApi.place(this, s, snap); }

  setItems(items: FurnitureItem[]): FurnitureItem[] { return roomsApi.setItems(this, items); }

  /** The last block punch (ms), for the cooldown. Not saved. */
  lastBlockHitAt = -Infinity;
  /** FV9: the punches the giant crop on `key` (its centre host) took so far. Not saved (a walk away and back starts again). */
  giantHits: { key: string; hits: number } | null = null;

  standingPoints(): Point[] { return walkApi.standingPoints(this); }

  walkCloser(me: Avatar, c: number, r: number): BlockResult { return blocksFarmApi.walkCloser(this, me, c, r); }

  commitBlocks(next: GameState): void { return blocksFarmApi.commitBlocks(this, next); }

  buildGrid(): NavGrid { return roomsApi.buildGrid(this); }

  doorWalk(): WalkState { return walkApi.doorWalk(this); }

  standingAvatar(toward: Point): Avatar { return walkApi.standingAvatar(this, toward); }

  avatarNow(): Avatar { return walkApi.avatarNow(this); }

  // ---------- THE BLOCK REALM (B1 S2, realmApi.ts) ----------
  /** The decoded realm grid (a cache, never saved) and the saved chunks object it was decoded from. */
  realmGrid: RealmGrid | null = null;
  realmGridChunks: Record<string, string> | null = null;
  /** The avatar's accepted body in the realm and when it was accepted (session only). */
  realmBody: RealmBody | null = null;
  realmStandAt = 0;
  /** The cells of the last tap-walk on the land: the body may still be on its way along them (realmStand). */
  realmPath: readonly RealmCell[] = [];
  /** True between enterRealm and leaveRealm (session only). */
  inRealm = false;
  // OWN WORLDS (client/src/api/worldsApi.ts). The world the avatar is in: 0 = the home land (session only, never saved).
  worldId = 0;
  readonly grassTicks = new Map<number, number>();
  private lensMemo: { of: GameState; id: number; land: GameState } | null = null;
  /** The state as the realm calls see it: `state` itself at home, else `state` with that world's land in `realm` (lensWorld). */
  get land(): GameState {
    if (this.worldId === 0) return this.state;
    if (this.lensMemo?.of !== this.state || this.lensMemo.id !== this.worldId) {
      const land = lensWorld(this.state, this.worldId);
      if (!land) throw new Error(`No own world ${this.worldId}`);
      this.lensMemo = { of: this.state, id: this.worldId, land };
    }
    return this.lensMemo.land;
  }
  /** Overrides config WORLDS_ENABLED for this API (tests). */
  worlds: boolean | undefined = undefined;
  worldsOn(): boolean { return this.worlds ?? WORLDS_ENABLED; }
  async getWorlds(): Promise<WorldsView> { return worldsApi.getWorlds(this); }
  async seekWorld(offerId: string, replace?: boolean): Promise<SeekResult> { return worldsApi.seekWorld(this, offerId, replace); }
  async lockWorld(face: Face): Promise<LockResult> { return worldsApi.lockWorld(this, face); }
  async nameWorld(id: number, name: string): Promise<NameResult> { return worldsApi.nameWorld(this, id, name); }
  async getRealm(worldId?: number): Promise<RealmView> { return realmApi.getRealm(this, worldId); }
  async enterRealm(worldId?: number): Promise<RealmView | null> { return realmApi.enterRealm(this, worldId); }
  async leaveRealm(): Promise<boolean> { return realmApi.leaveRealm(this); }
  async realmStand(body: RealmBody): Promise<RealmBody> { return realmApi.realmStand(this, body); }
  async realmWalk(to: RealmCell): Promise<{ path: RealmCell[]; reached: boolean } | null> { return realmApi.realmWalk(this, to); }
  async realmUndoLine(cells: readonly UndoCell[], blockId: string) { return realmApi.realmUndoLine(this, cells, blockId); }
  async realmPlace(face: Face, blockId: string, facing?: number): Promise<RealmResult> { return realmApi.realmPlace(this, face, blockId, facing); }
  async realmHit(cell: RealmCell, quick?: boolean, sweep?: boolean): Promise<RealmResult> { return realmApi.realmHit(this, cell, quick, sweep); }
  async realmPlant(host: RealmCell, seed: SeedId, sweep = true): Promise<RealmResult> { return realmApi.realmPlant(this, host, seed, sweep); }
  /** WG1: the axe clock of realm trees (session only; chopCooldownOf apart). */
  realmChopAt = -Infinity;
  async realmChop(host: RealmCell): Promise<RealmResult> { return realmApi.realmChop(this, host); }
  async realmWater(host: RealmCell): Promise<RealmResult> { return realmApi.realmWater(this, host); }
  async getWateringCan(): Promise<{ on: boolean; owned: boolean }> { return wateringApi.getWateringCan(this); }
  async realmRain(): Promise<{ watered: RealmCell[]; changed: RealmChunkList } | null> { return wateringApi.realmRain(this); }
  /** FV7: overrides config WATERING_ENABLED for this API (undefined = the ?water= page switch, else the config). */
  watering: boolean | undefined = pageWaterFlag() ?? undefined;
  /** FV7 rain: the weather the API uses instead of the LW7 sky clock (null = the clock; the ?weather= debug sky sets it). */
  weatherForce: Weather | null = pageWeatherFlag();
  /** FV7: watering is switched on for this API. */
  wateringOn(): boolean { return this.watering ?? WATERING_ENABLED; }
  async realmPlantTree(host: RealmCell, sapling: SeedId): Promise<RealmResult> { return realmApi.realmPlantTree(this, host, sapling); }
  async getRealmTrees(): Promise<RealmTreeView[]> { return realmApi.getRealmTrees(this); }
  // THE PARK'S WOOD (client/src/api/woodsApi.ts). True while the player is in the park (session only); wildLine = the running line is in the river
  // or the sea, not in the pond (no gems, streak or big catch meter).
  inWoods = false;
  wildLine = false;
  /** The lakeside is walked as the whole park (woodsLayout.ts parkRoom). The frozen 2D game sets false: its lake is the 18 x 12 cells. */
  parkWide = true;
  wide(room: Room): Room { return this.parkWide ? parkRoom(room) : room; }
  async woodsVisit(inside: boolean): Promise<WoodsNodeView[]> { return woodsApi.woodsVisit(this, inside); }
  async getWoods(): Promise<WoodsNodeView[]> { return woodsApi.getWoods(this); }
  async hitWoods(id: string, from: Point): Promise<{ result: WoodsHitResult; gains: GainList }> { return woodsApi.hitWoods(this, id, from); }
  async woodsFish(target: Point, from: Point, bait?: FishBait): Promise<FishSession | null> { return woodsApi.woodsFish(this, target, from, bait); }
  // SOUTH BEACH as a place (client/src/api/beachPlaceApi.ts). True while the player is there (session only).
  inBeach = false;
  async beachVisit(inside: boolean): Promise<void> { return beachPlaceApi.beachVisit(this, inside); }
  async beachFish(target: Point, from: Point, bait?: FishBait): Promise<FishSession | null> { return beachPlaceApi.beachFish(this, target, from, bait); }
  // G6 WILD PATCHES (client/src/api/realmForageApi.ts).
  async getRealmForage(): Promise<ForageView[]> { return realmForageApi.getRealmForage(this); }
  async realmForage(cell: RealmCell): Promise<RealmForageResult> { return realmForageApi.realmForage(this, cell); }
  // LW3 DAILY WILD FINDS (client/src/api/realmFindsApi.ts; off unless the flag or ?life=1).
  async getRealmFinds(): Promise<DailyFindView[]> { return realmFindsApi.getRealmFinds(this); }
  async realmDailyFind(cell: RealmCell): Promise<RealmFindResult> { return realmFindsApi.realmDailyFind(this, cell); }
  // BIG-LAND-4 WILD FINDS + THE MUSHROOM RING (client/src/api/realmWildApi.ts; gen 2 lands).
  async getRealmWild(): Promise<RealmWildView> { return realmWildApi.getRealmWild(this); }
  async realmWildFind(cell: RealmCell): Promise<RealmWildResult> { return realmWildApi.realmWildFind(this, cell); }
  // WG4 + WG5: water in the realm (client/src/api/realmWaterApi.ts).
  async realmFill(cell: RealmCell): Promise<RealmWaterResult> { return realmWaterApi.realmFill(this, cell); }
  async realmBucket(face: Face): Promise<RealmWaterResult> { return realmWaterApi.realmBucket(this, face); }
  async getRealmBucket(): Promise<{ owned: boolean; water: number }> { return realmWaterApi.getRealmBucket(this); }
  async getStockedPonds(): Promise<StockedPond[]> { return realmWaterApi.getStockedPonds(this); }
  async getPondStock(): Promise<PondStockView | null> { return realmWaterApi.getPondStock(this); }
  async realmStock(fish: string): Promise<RealmStockResult> { return realmWaterApi.realmStock(this, fish); }
  async realmUnstock(fish: string, adrift?: boolean): Promise<RealmStockResult> { return realmWaterApi.realmUnstock(this, fish, adrift); }
  async getRealmWater(cell: RealmCell): Promise<WaterBodyView | null> { return realmWaterApi.getRealmWater(this, cell); }
  async realmFish(cell: RealmCell, bait?: FishBait): Promise<RealmFishResult> { return realmWaterApi.realmFish(this, cell, bait); }
  async realmDropsStep(dtMs: number): Promise<RealmDropsView> { return realmApi.realmDropsStep(this, dtMs); }
}
