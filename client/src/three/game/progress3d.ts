// PROGRESS in 3D: the 2D progress screens mounted over the canvas and wired to the same GameAPI calls as 2D (game/craftPanels.ts,
// game/hotbarBag.ts, game/tavernLife.ts): Workshop (crafting, blacksmith, forge), Book + rewards, Quests + the quest card (hintBox),
// Skills, Packs (the catalog's Packs tab), the first-steps guide card with replay, and level / xp / gems + the level-up toast in the HUD.
// No rules here: the guide steps tick from API events and a light poll of what the API shows (as game/guideWorld.ts does in 2D).
import { type HearthAt, nearHearth } from '../room/hearthSide.ts';
import { levelToast } from '../tavern/renownText.ts';
import { createLevelPanel } from '../../ui/levelPanel.ts';
import { cardUp } from '../../ui/cardTurn.ts';
import { giftName, thingText, withGiftLine } from '../../ui/levelText.ts';
import { loadPrefs } from '../../api/prefs.ts';
import { autoCarryOn } from '../tavern/serveLoop.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { recordFirstPour, recordGuideSteps } from './stepTimings3d.ts';
import '../../ui/quests.css';
import '../../ui/skills.css';
import '../../ui/guide.css';
import '../../ui/guideCard.css';
import '../../ui/highlight.css';
import '../../ui/packsCards.css';
import './progress3d.css';
import '../../ui/surveyCard.css';
import * as THREE from 'three';
import {
  RUGGED_DEED_IDS, getClothing,
  CATCH_TYPES, tapCards, LAND_DOOR_TARGET, FIRST_TEN_STEPS, GEMS_GAIN_ID, GUIDE_V2_KEY, bonusGuideV2, guideV2Current, guideV2ForPlayer, guideV2Resolved, TOWN_DOOR_STOCKED_LINE, guideV2Forced, guideV2Step, parseGuideV2, serializeGuideV2, skipGuideV2, skipGuideV2Forced, skipGuideV2Rest, skipGuideV2All, pauseGuideV2, resumeGuideV2, type TourPlace,
  starterSeedsFor, tickGuideV2, replayGuideV2, guideV2Finished, brewCards, type GuideV2State, LEVEL_TOTAL_XP, MINE_UNLOCK_LEVEL, firstTenGoal, getFurnitureType, isBasicTool, getMaterialType, rodUpgradeCost, pickUpgradeCost, mineGearCost, mineGearName, surveyUnlocked, guestsTrayCanServe, guidePointerKind,
  guideAutoEvents, guideBrewWait, brewWaitPoints, type BrewWait, guideStock, guideWaiting, newEntries, pointsFree, travelGuide, squarePointerAt, xpForNextLevel,
  barrelStateEvents, gardenStateEvents, goodsPrice, seedTrip, townSeedTrip, townStepDone, barrelStepsAside, BREW_STILL_LINE, brewClock, GUIDE_COLLECT_STEP, guideV2CurrentAside, LAND_DEED_KEY, GUIDE_TURN_STEP, skipTurnStep, turnAdd, turnedEnough, turnStepLapses, guideV2CanDoNow, landDeedDue, onOwnLand, isDrinkId, isFoodId,
  GUIDE_FIRST_SEED_KEY, GUIDE_FROG_MS, GUIDE_STUCK_MS, GUIDE_V2_SEED_STEP, firstSeedPityStep, firstSeedPityUndo, isSeedId, parseFirstSeedPity, serializeFirstSeedPity,
  FROG_BEAT_IDS, GUIDE_HEARTH_STEP, GUIDE_V2_IDS, frogBeatDue, frogBeatHere, frogBeatOver, frogChat, hearthCold, tellFrogBeat,
  bookLandOn, guideTaught, landFacts, withoutHintRows,
  type FirstTenStep, type GainList, type SurpriseTier, type FurnitureItem, type GameAPI, type GuideStock, type Player, type Room, type RoomKind, type TavernView,
  jewelMadeLine,
  SEVENFOLD,
  CARNIVAL_ROOM_ID, CASTLE_ROOM_ID, SOUTH_BEACH_ROOM_ID, type StageId,
  type MixHarvest,
  type NextMix,
} from '@pixel-hotel/shared';
import { browserStorage } from '../../api/saveStorage.ts';
import { everyMs } from './frameClock.ts';
import { GUIDE_EVENT, guideBlocksNews, guideServe, guideWalkFrame, type GuideEventDetail } from './guideEvents3d.ts';
import { createGuideCard3d, type GuideTalk } from './guideCard3d.ts';
import { guidePopupGains } from './guideReward.ts';
import { inOtherWorld } from './worldsLinks.ts';
import { createDeedCard3d } from './deedCard3d.ts';
import { createRareFindWatch } from './rareFindWatch3d.ts';
import { wireFirstFind3d } from './firstFind3d.ts';
import { createGuidePace } from './guidePace.ts';
import { createHighlight3d, findTarget, HEARTH_RING_DX, hudButtonEl, RING_TAP_R } from './highlight3d.ts';
import { createFrogNavigator } from './frogPath.ts';
import { frogCrowds, type XZ } from './guideFrog.ts';
import { createGuideFrog3d } from './guideFrog3d.ts';
import { createFrogTalk } from './frogTalk3d.ts';
import { createFrogFollow3d, frogFollows } from './frogFollow3d.ts';
import { createFrogTour3d, FROG_TOUR_EVENT } from './frogTour3d.ts';
import { guideSpeaksUntil } from './guideVoice.ts';
import { guideStationClaimed, placedMarkOf, setGuideStation, setGuideTarget } from '../core/worldMarkStore.ts';
import { markThing } from '../core/worldMarks.ts';
import { setGuidePin } from './guidePin.ts';
import { beachMark, ownRoomMark } from './ownRoomSeen.ts';
import { setGuideLandStep } from './guideLand.ts';
import { squareEnabled } from '../square/squareFlag.ts';
import { setupStaging3d } from './staging3d.ts';
import { stageOpen } from './stageStore.ts';
import { hudReveal } from './hudReveal.ts';
import { freeArea } from '../core/freeArea.ts';
import { haptic } from '../core/haptics3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { showMade } from '../../ui/packBoxes.ts';
import { madeMoment } from '../../ui/packBoxesPlan.ts';
import { gainIconUrl } from '../../ui/itemIcon.ts';
import { decorateAway, decorateLine, decorateHint, decoratePhase, decorateTarget, decorPieceInBag, tavernPieceCount } from './decorateTarget.ts';
import { createGuideWay } from '../square/townWay.ts';
import { gardenInstruction, inHomeGarden, orderLeads, BACK_TO_TAVERN_LINE, restockStep, orderPrompt, cropGrowingLine, cropReadyAt, turnipReadyAt, BACK_TO_TAVERN_HINT, UPSTAIRS_HINT, gardenStepsAside, goodsInHand, keptStep, stepStarted, cellarReturn, cheerWord, guideCovered, guideEndStep, guideTeaching, type CookGarden, cookGardenAction, cookGardenHint, cookNeedsGarden, cookLine, cookPhase, cookPress, cookTarget, turnipPrompt, type CookPhase, panelMarkSelectors, recoverCookStep, serveBeforeLeaving, servableDrinkWaiting, servableOrderWaiting, serveFirstHeld, serveFirstNow } from './guideFocus.ts';
import { hudColumnLeft, PEEK_IDLE, PEEK_WINDOW_MS, peekEase, peekSafeRect, peekShift, peekStep, peekZoom, peekZoomDoor } from './guidePeek.ts';
import { type FirstGuestView, firstGuestHint } from './firstGuestWait.ts';
import type { HudIcon } from '../core/hudIcons.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { createBookPanel } from '../../ui/bookPanel.ts';
import { discoverySheet, knownMixes, nextMixOf } from '../../ui/bookMixes.ts';
import { discoveryText, showSpliceCard } from './spliceCard3d.ts';
import './mixNext.css';
import '../../ui/bookLand.css';
import '../../ui/bookRoad.css';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { trophiesOn } from '../../api/trophyFlag.ts';
import { createTrophies3d } from './trophies3d.ts';
import { loadSightings } from '../../api/landSightings.ts';
import { startLandSightings } from './landSightings3d.ts';
import { createChase3d } from './chase3d.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el } from '../../ui/dom.ts';
import { createFirstTenGuide } from '../../ui/firstTenGuide.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { edgeArrowSpot } from './guideEdgeBuild.ts';
import { wallShows } from '../room/itemPose.ts';
import { createGuidePointer, EDGE_CLAMP_TOP, edgeOff } from '../../ui/guidePointer.ts';
import type { Panels } from '../../ui/panels.ts';
import { createQuestPanel } from '../../ui/questPanel.ts';
import { createSkillsPanel } from '../../ui/skillsPanel.ts';
import type { Toast } from '../../ui/toast.ts';
import { createWorkshopPanel, gearEffect, mineGearEffect, pickUpgradeEffect, pieceEffect, recipeName, rodUpgradeEffect } from '../../ui/workshopPanel.ts';
import { moneyWords } from '../../ui/moneyWord.ts';

export interface Progress3dHooks {
  api: GameAPI;
  /** W4: may new blocks go in rooms (the API's roomBlocks; false = one-world mode)? The Book's seed hints follow it. */
  roomBlocks?: () => boolean | undefined;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  popups: GainPopups;
  /** The HUD's info block (top-left: the player chip); the quest hint keeps clear of it. */
  info: HTMLElement;
  /** The top bar: level + xp share (the ring on the player chip) and the rare trade gold pill. */
  setLevel(level: number, part: number, title: string): void;
  /** LEVEL GIFTS: the red dot on the level. */
  setLevelGift(waits: boolean): void;
  setTradeGold(gold: number): void;
  /** A labelled tile in the one menu (core/gameMenu3d.ts); returns it (its .new-dot shows on the Menu button too). */
  addToMenu(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
  /** True while the one menu is open (the pointer then only points inside it). */
  menuOpen(): boolean;
  /** Bag, wallet and catalog follow (inventory3d refresh; it calls onPlayer back). */
  refresh(): Promise<void>;
  canvas: HTMLElement;
  roomKind(): RoomKind;
  /** GUIDE V2: the scene (the highlight lives in it), the room on screen and the avatar's world position. */
  scene: THREE.Object3D;
  room(): Room;
  avatar(): { x: number; y?: number; z: number };
  roomItems(): readonly FurnitureItem[];
  /** World point (3D) of the top of a placed item, null when not in this room. */
  itemTop(uid: number): THREE.Vector3 | null;
  /** World point of the head of the guest the guide means (tavern only), null when none. */
  guestTop(): THREE.Vector3 | null;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** GUIDE PEEK (RUN 3D-1 #4): moves the view by (dx, dy) CSS px like a finger drag, so a hidden guide target comes into the free area. */
  nudge(dx: number, dy: number): void;
  /** Automatic pans and zooms wait until the inventory drawer has released the camera. */
  bagOwnsView(): boolean;
  /** R2-2: zooms out by factor f so the avatar and a tavern station fit; it goes back to the player's zoom by itself (core/zoomVisit.ts). */
  zoomOut?(f: number): void;
  /** HUD 27 DEC: each frame while the thing it shows is still the one thing to do: that zoom stays out. */
  holdZoom?(): void;
  /** Where the tavern's guests are on the floor (world units): the frog keeps clear of them. */
  guestSpots?(): readonly { x: number; z: number }[];
  /** TURN STEP (13 Dec): the room camera's yaw now (radians); missing = the turn step only lapses. */
  yaw?(): number;
  /** Turns the room back to its first view (the hearth's wall shows from there). */
  homeView?(): void;
  walking(): boolean;
  buildOn(): boolean;
  /** T13B-1: the ghost being placed (its type and whether it fits), null = none. */
  placing?(): { typeId: string; valid: boolean } | null;
  /** The run on screen: the crypt or the dig mine (null = in a room). */
  runOn(): 'crypt' | 'mine' | null;
  /** 28 DEC: a line is out (lake, pond, any water): no card comes up over the bobber. */
  fishing?(): boolean;
  /** 28 DEC: a chest or pouch is opening or waits to open: its card goes before a New card and the level news. */
  chestDue?(): boolean;
  /** START IN THE TOWN: true while the player stands on the castle square (absent = never); oneWorld = the land is reached by the tavern's
   *  garden door (FH-B: for everyone, oneWorld.ts landDoorOn), so land steps point at that door, not at Worlds. */
  onSquare?(): boolean;
  oneWorld?: boolean;
  /** FH-B: the garden door's spot (room px) in the room on screen, null = no land door here (places3d realmDoorSpot). */
  landDoorSpot?(): { x: number; y: number } | null;
  /** T15D-1: walk to the garden door and step through (a tap on the guide's edge arrow while it points there). */
  walkToLandDoor?(): void;
  /** W8 "YOUR LAND": true while the player is in the realm (the land and its wilds; absent = never). */
  inRealm?(): boolean;
  /** STORY 23 DEC: the room's building (its hall hearth: world.ts hearthAt / hearthLit), and a walk to a floor point (units). */
  world?(): { hearthAt?: HearthAt | null; hearthLit?(on: boolean): void };
  walkTo?(at: { x: number; z: number }, arrive: () => void): void;
  /** FRAWG'S TOUR (2 Jan): takes the player there (false = shut), your doll, and whether he can sit on this spot of the land (null = no land here). */
  goTour?(place: TourPlace): boolean;
  doll?: THREE.Object3D;
  landFree?(x: number, y: number, z: number): boolean | null;
  turnipBag?(): { count: number; held: boolean; open: boolean };
}

const FISH_IDS = CATCH_TYPES.map((c) => c.id);
/** Device guide storage: the steps the guide card already unfolded for (comma list of step ids). */
const GUIDE_CARD_SEEN_KEY = 'pixel-hotel.guide-card-seen';
/** FIRST HOUR 18 DEC: this device has stood on the castle square (the square step ticks later from it: a visit before the pour was lost). */
const GUIDE_SQUARE_SEEN_KEY = 'pixel-hotel.guide-square-seen';
/** Guide peek: a pointed-at target is eased into the free area (core/freeArea.ts); the arrow needs room above the target. */
const PEEK_ARROW = 64;
const PEEK_SIDE = 24;
/** R3 M7: the garden door's extra side room in the peek (its frame reaches about a cell past its ring on a phone). */
const DOOR_PEEK_PAD = 40;
const NO_SEEDS_HINT = 'Out of turnip seeds. The Seed Barrow on the castle square sells them: tap Worlds to go there.';
/** HUD 27 DEC (S27-7: the view went back after 2.6 s and the barrel was off the screen again): these first steps keep the view that shows
 *  you and the thing to tap until it is tapped, you walk or you zoom. */
const HOLD_VIEW_STEPS: readonly string[] = [GUIDE_HEARTH_STEP, 'brew'];
/** STORY 23 DEC: on these steps the frog shows the thing at once, not only to a stuck player (chapter 1 is his). */
const FROG_AT_ONCE: readonly string[] = ['walk', GUIDE_HEARTH_STEP, 'brew'];
/** This close to the hearth (units) it is lit from where you stand; a tap this near its mouth on screen (px) still counts. */
const HEARTH_REACH = 1.9;
const HEARTH_TAP_PX = 44;
/** How fast the gap closes (per second, exponential ease: about 0.4 s to settle, the same at any frame rate). */
const PEEK_RATE = 8;

export function setupProgress3d(h: Progress3dHooks) {
  const { api, ui, panels, toast, popups } = h;
  let player: Player | null = null;
  const after = async (): Promise<void> => {
    await h.refresh();
    await refreshHint();
  };

  /** R21-PW-E (ui/packBoxes.ts showMade): one short reveal for a rare-or-better thing made for the first time; nothing for the rest. */
  const madeReveal = async (gains: GainList, seenBefore: Player['seen'], name: string, line: string, ring: boolean): Promise<void> => {
    const g = madeMoment(gains, seenBefore);
    if (!g) return;
    await showMade(ui, { name, rank: g.rank, icon: gainIconUrl(g.itemId, g.rank), line, ...(ring ? { sound: (t: SurpriseTier) => audio3d.surprise(t) } : {}) });
  };

  // ---------- Workshop (as game/craftPanels.ts) ----------
  const workshop = createWorkshopPanel(ui, {
    craft: (recipe, qty = 1) => {
      void (async () => {
        let made = 0;
        const seenBefore = (await api.getPlayer()).seen;
        const gained: GainList = [];
        for (let i = 0; i < qty; i++) {
          const ok = await api.craft(recipe.id, made);
          if (!ok) break;
          popups.show(ok);
          gained.push(...ok);
          made++;
        }
        if (made > 0) haptic('craft'); // HF1
        // R21-PW-E: the first make of a rare-or-better piece gets its own moment (a jewel keeps its own ceremony tone).
        await madeReveal(gained, seenBefore, recipeName(recipe), recipe.makesKind === 'furniture' || recipe.makesKind === 'material' ? 'It is in your bag.' : 'It is yours now.', jewelMadeLine(recipe.makes) === null);
        // RB3 JEWEL MOMENT: setting a jewel gets its own line and the precious ceremony tone (the gain popup sparkles it gold).
        const jewelLine = made > 0 ? jewelMadeLine(recipe.makes) : null;
        if (jewelLine) {
          audio3d.feel('ceremony', recipe.makes === SEVENFOLD ? 'legendary' : 'ultra_rare'); // RB7: the Sevenfold rings legendary
          // R3 M4: said in the Workshop under the recipe (a toast waits behind the full-screen panel and is dropped).
          workshop.say(recipe.id, jewelLine);
          if (workshop.el.hidden) toast(jewelLine);
          await after();
          return;
        }
        toast(made > 0 ? `Made${made > 1 ? ` ${made} x` : ':'} ${recipeName(recipe)}.${recipe.makesKind === 'furniture' || recipe.makesKind === 'material' ? ' It is in your bag.' : ' It is yours now.'}` : 'You need more materials.');
        await after();
      })();
    },
    buy: async (gear) => {
      if (!(await confirmBuy(ui, { name: gear.name, detail: gearEffect(gear), price: gear.price, gold: player?.wallet.gems }))) return;
      const ok = await api.buyGear(gear.id);
      if (ok) {
        popups.show(ok);
        haptic('buy'); // HF1
      }
      toast(ok ? `${gear.name}: yours.` : `Not enough ${moneyWords()}.`);
      await after();
    },
    smelt: (bar, qty = 1) => {
      void (async () => {
        let made = 0;
        for (let i = 0; i < qty; i++) {
          const ok = await api.smelt(bar, made);
          if (!ok) break;
          popups.show(ok);
          made++;
        }
        if (made > 0) haptic('craft'); // HF1
        toast(made > 0 ? `Smelted${made > 1 ? ` ${made} x` : ':'} ${getMaterialType(bar).name}.` : 'You need 3 ore and the fee.');
        await after();
      })();
    },
    forge: async (piece) => {
      const detail = `${pieceEffect(piece)} It replaces what you have now. Uses ${Object.entries(piece.bars)
        .map(([b, n]) => `${n} ${getMaterialType(b as never).name}`)
        .join(' and ')}.`;
      // A free first tier costs nothing and replaces nothing: one tap takes it.
      if (!isBasicTool(piece.id) && !(await confirmBuy(ui, { name: piece.name, detail, price: null, noPrice: true, yes: 'Forge' }))) return;
      const seenBefore = (await api.getPlayer()).seen;
      const ok = await api.forge(piece.id);
      if (ok) {
        popups.show(ok);
        haptic('craft'); // HF1
        await madeReveal(ok, seenBefore, piece.name, 'Yours forever.', true);
      }
      toast(ok ? `${piece.name}: yours forever.` : 'You need more bars.');
      await after();
    },
    // WEAPONS IN THE HAND (weapons.ts): beside the sword, never instead of it.
    weapon: async (w) => {
      const uses = Object.entries(w.cost).map(([id, n]) => `${n} ${getMaterialType(id as never).name}`).join(', ');
      if (!(await confirmBuy(ui, { name: w.name, detail: `${w.line} Your sword stays yours. Uses ${uses}.`, price: null, noPrice: true, yes: 'Forge' }))) return;
      const seenBefore = (await api.getPlayer()).seen;
      const ok = await api.forge(w.id);
      if (ok) {
        popups.show(ok);
        haptic('craft');
        await madeReveal(ok, seenBefore, w.name, 'Yours forever.', true);
      }
      toast(ok ? [{ name: w.name, rank: w.rank, icon: gainIconUrl(w.id, w.rank) }, ': in your bag, with the tools.'] : 'You need more for this.');
      await after();
    },
    // F-A: a rod fitting (rodUpgrades.ts) goes through the same GameAPI.forge call; the fish and the thing are used up.
    rodUpgrade: async (u) => {
      const uses = Object.entries(rodUpgradeCost(u)).map(([id, n]) => `${n} ${getMaterialType(id as never).name}`).join(', ');
      if (!(await confirmBuy(ui, { name: u.name, detail: `${rodUpgradeEffect(u)} Uses ${uses}.`, price: null, noPrice: true, yes: 'Fit' }))) return;
      const ok = await api.forge(u.id);
      if (ok) haptic('craft');
      toast(ok ? `${u.name}: fitted to your rod.` : 'You need more for this.');
      await after();
    },
    // M-C: a pick fitting (pickUpgrades.ts), the same GameAPI.forge call; the mine finds are used up.
    pickUpgrade: async (u) => {
      const uses = Object.entries(pickUpgradeCost(u)).map(([id, n]) => `${n} ${getMaterialType(id as never).name}`).join(', ');
      if (!(await confirmBuy(ui, { name: u.name, detail: `${pickUpgradeEffect(u)} Uses ${uses}.`, price: null, noPrice: true, yes: 'Fit' }))) return;
      const ok = await api.forge(u.id);
      if (ok) {
        haptic('craft');
        audio3d.day('fit'); // 19 DEC SOUND
      }
      toast(ok ? `${u.name}: fitted to your pickaxe.` : 'You need more for this.');
      await after();
    },
    // M-E: a mine gear piece (mineGear.ts), the same GameAPI.forge call; one wardrobe copy comes in (wear it from the Wardrobe).
    mineGear: async (g) => {
      const name = mineGearName(g);
      const uses = Object.entries(mineGearCost(g)).map(([id, n]) => `${n} ${getMaterialType(id as never).name}`).join(', ');
      if (!(await confirmBuy(ui, { name, detail: `${mineGearEffect(g)} Uses ${uses}.`, price: null, noPrice: true, yes: 'Make' }))) return;
      const ok = await api.forge(g.id);
      if (ok) {
        popups.show(ok);
        haptic('craft');
      }
      toast(ok ? `${name}: in your wardrobe. Wear it in the mine.` : 'You need more for this.');
      await after();
    },
    // SH7 + GP3-3: the Bench tab; the refresh hands the panel the player with the new bench notes.
    benchTry: async (slots) => {
      const r = await api.benchTry(slots);
      if (r) await after();
      return r;
    },
  });
  panels.add('workshop', workshop.el);

  // ---------- Book ----------
  // TP2 TROPHIES (?trophies=1): the Trophies tab, its Take, the ready toast and the Book dot (three/game/trophies3d.ts).
  const trophies = trophiesOn() ? createTrophies3d(api, toast, after) : null;
  // RB10 CHASE ONE THING: the chased thing lives on this device; a part that comes in = one toast at most a minute (chase3d.ts).
  const chase = createChase3d((line) => toast(line));
  // RB11 SHOW THE TREASURE: the Book's 'Show on my card' (GameAPI setTreasure), then the bag refresh redraws the open Book.
  const collect = {
    chase: () => chase.get(),
    setChase: (id: string | null) => chase.set(id),
    setTreasure: async (id: string | null) => {
      const ok = await api.setTreasure(id);
      if (ok) await after();
      return ok;
    },
  };
  const book = createBookPanel(ui, (tab, percent) => {
    void api.claimBookReward(tab, percent).then(async (claim) => {
      if (claim !== null) {
        popups.show(claim.gains);
        toast(`Book reward: +${claim.gems} ${moneyWords()}.`);
      }
      await after();
    });
  }, { land: bookLandOn(lifeFlags()), roomBlocks: () => h.roomBlocks?.(), collect, fish: { viewer: async () => (await import('./fishViewer3d.ts')).createFishViewer(), pageFull: () => audio3d.feel('ceremony', 'rare') }, ...(trophies ? { trophies } : {}) });
  trophies?.attach(book);
  startLandSightings(() => Date.now()); // LW13: critters and weather seen on the land (this device only; behind ?life=1)
  // A pickup can immediately offer Hotbar. Keep the harvest shortcut independent of that toast.
  let pendingMix: string | null = null;
  /** The pair the discovery card named: the Book shows the same one. */
  let pendingIdea: NextMix | null = null;
  /** R21-PW-D: 'See in Book' in a pack's closing row (catalog3d.ts sends 'book-item'): the card to unfold once the Book is drawn. */
  let pendingItem: string | null = null;
  window.addEventListener('book-item', (event) => {
    if (!stageOpen('book')) return;
    pendingItem = (event as CustomEvent<string>).detail;
    panels.show('book');
  });
  let bookVisit = 0;
  let notice: { button: HTMLButtonElement; place: string; until: number } | null = null;
  const placeKey = () => h.inRealm?.() ? 'land' : h.runOn() ?? 'room-' + h.room().id;
  const clearMix = () => { notice?.button.remove(); notice = null; };
  const canShowMix = () => stageOpen('book') && panels.open === null && !h.menuOpen() && !h.runOn();
  let harvest = 0;
  ui.addEventListener('new-mix', async event => {
    const { key, mix } = (event as CustomEvent<{ key: string; mix?: MixHarvest }>).detail;
    // D18 H12: the first harvest of a new pair names what it made on a card with a drum roll (not in a run; the Book gate is separate).
    const found = key ? knownMixes([key])[0]?.result : undefined;
    const showCard = found !== undefined && !h.runOn();
    if (!showCard && (!key || !canShowMix())) return;
    const player = api.getPlayer(); // one copy of the player for the card and the Book button
    let next: Promise<NextMix | null> | null = null;
    if (showCard) {
      const got = mix ?? { result: found, seeds: 0, item: null, qty: 0 };
      next = player.then((p) => nextMixOf(found, p, got.seeds > 0));
      showSpliceCard(ui, discoveryText(got), next);
    }
    if (!key || !canShowMix()) return;
    const here = placeKey();
    const ticket = ++harvest;
    const [fresh, stage, idea] = await Promise.all([player, api.getStaging(), next]);
    if (ticket !== harvest || here !== placeKey() || !canShowMix() || (stage.staged && !stage.open.includes('book'))) return;
    if (!discoverySheet(key, fresh)) return;
    clearMix();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn mix-next';
    button.textContent = 'View mix';
    button.title = 'New discovery in the Book';
    button.onclick = () => {
      if (notice?.button !== button || here !== placeKey() || !canShowMix() || performance.now() >= notice.until) return;
      clearMix();
      pendingMix = key;
      pendingIdea = idea;
      panels.show('book');
    };
    notice = { button, place: here, until: performance.now() + 8000 };
    ui.appendChild(button);
  });
  panels.add('book', book.el, () => {
    const mix = pendingMix;
    pendingMix = null;
    const idea = pendingIdea;
    pendingIdea = null;
    const item = pendingItem;
    pendingItem = null;
    const visit = ++bookVisit;
    void api.getPlayer().then(async (p) => {
      // LW13 BOOK OF THE LAND: the land facts of the save + this device's sightings (read when the Book opens).
      if (bookLandOn(lifeFlags())) book.setLand(landFacts({ realm: (await api.getRealm(0)).realm, player: p }, loadSightings()));
      const ready = trophies ? await trophies.update(p) : 0;
      if (panels.open !== 'book' || visit !== bookVisit) return;
      book.refresh(p, true);
      if (mix && stageOpen('book')) book.showDiscovery(mix, idea);
      else if (item) book.showItem(item);
      await api.bookOpened();
      bookBtn.querySelector<HTMLElement>('.new-dot')!.hidden = ready === 0; // a ready trophy keeps the dot until it is taken
    });
  });

  // ---------- Quests + the quest card ----------
  const tz = (): number => new Date().getTimezoneOffset();
  const quests = createQuestPanel(ui, (claimId) => {
    void api.claimQuest(claimId, tz()).then(async (r) => {
      if (r) {
        // L14b: with the carnival on, the reward also names its carnival tickets (a bag item).
        const tickets = r.tickets ? `+${r.tickets} carnival ticket${r.tickets === 1 ? '' : 's'}` : '';
        const gems = r.gems > 0 ? `+${r.gems} ${moneyWords()}` : '';
        const got = [gems, tickets].filter(Boolean).join(', ');
        toast(got ? `Quest done: ${got}.` : 'Quest done.');
        await after();
      }
      await refreshQuests();
    });
  }, (id) => {
    // DC2 SURVEYOR'S TASKS: take the reward of the job that stands (the API checks the realm again).
    void api.claimSurveyTask(id, surveyOpen()).then(async (r) => {
      if (r) {
        const items = Object.entries(r.gives).map(([m, n]) => `+${n} ${getMaterialType(m as never).name}`);
        const got = [r.gems > 0 ? `+${r.gems} ${moneyWords()}` : '', ...items].filter(Boolean).join(', ');
        toast(got ? `Job done: ${got}.` : 'Job done.');
        await after();
      }
      await refreshQuests();
    });
  });
  /** DC2: the Surveyor comes after the guide's "Your land" chapter (device guide state; read at call time, the V2 state is set up below). */
  const surveyOpen = (): boolean => surveyUnlocked({ active: v2On(), done: v2.done, skipped: v2.skipped });
  const questBtn = h.addToMenu('quests', 'Quests', 'Quests: daily, events, achievements', () => {
    panels.toggle('quests');
    if (panels.open === 'quests') v2Event('quests_opened');
  });
  async function refreshQuests(): Promise<void> {
    const board = await api.getQuestBoard(tz());
    // AD7 #1: the old 2D first-run hints ("Quest n of 8") are retired in 3D (guide v2 teaches): no hint card in the panel and no
    // hint rows in Achievements (they were never claimable; a finished hint still pays through takeGains below).
    quests.refresh(withoutHintRows(board), null);
    // DC2: the Surveyor tab (null while the flag is off: no tab). Its ready job lights the same dot.
    const survey = await api.getSurveyBoard(surveyOpen());
    quests.setSurvey(survey);
    questBtn.querySelector<HTMLElement>('.new-dot')!.hidden = board.ready + (survey?.ready ?? 0) === 0;
  }
  panels.add('quests', quests.el, () => void refreshQuests());
  // AD7 #1: no 2D hint chip in 3D; the name stays (callers): it now only hands out the gains a finished quest paid.
  async function refreshHint(): Promise<void> {
    await questGains();
  }
  /** A finished quest pays gems: the popup and a toast (RUN 3D-2 #9: the 8 gems of a first-steps quest landed unseen). */
  async function questGains(): Promise<void> {
    const gains = await api.takeGains();
    popups.show(gains);
    const paid = gains.filter((g) => g.itemId === GEMS_GAIN_ID).reduce((s, g) => s + g.count, 0);
    if (paid > 0) toast(`Quest done: +${paid} ${moneyWords()}.`);
  }

  // ---------- Skills ----------
  const skills = createSkillsPanel(ui, {
    buy: (id) => api.buySkill(id),
    unlearn: (id) => api.unlearnSkill(id),
    respec: async () => {
      const before = await api.getSkills();
      const v = await api.respecSkills();
      if (v && before) toast(before.respecCost === 0 ? `Skills reset for free (${v.respecFree} free left). Spend your ${v.free} points again.` : `Skills reset. Spend your ${v.free} points again.`);
      return v;
    },
    gold: () => player?.wallet.gems ?? 0,
    changed: () => void h.refresh(),
  });
  panels.add('skills', skills.el, () => void api.getSkills().then((v) => skills.refresh(v)));

  // ---------- The one menu: Quests (above), Packs, Workshop, Book, Skills, First steps ----------
  // LF6 (review 4 Dec #8, Menu 14 -> 10): no Packs tile (the Catalog disc has the packs) and no First steps tile (the replay sits at the
  // foot of the Try next card, which sends 'guide-replay').
  const workshopBtn = h.addToMenu('workshop', 'Workshop', 'Workshop: crafting, the Blacksmith and the forge', () => panels.toggle('workshop'));
  // RF-2: the Workshop tile's dot (game/rareFindWatch3d.ts); a first find shows its picture and name (game/firstFind3d.ts).
  const rareFinds = createRareFindWatch(workshopBtn);
  wireFirstFind3d(ui, popups, toast, () => api.getPlayer());
  const bookBtn = h.addToMenu('book', 'Book', 'Book: everything you found', () => panels.toggle('book'));
  const skillsBtn = h.addToMenu('skills', 'Skills', 'Skills: spend your skill points', () => panels.toggle('skills'));
  window.addEventListener('guide-replay', () => {
    guide.replay();
    v2Replay();
    walked = false; // the walk step has to be done again, as are the counts a rise proves
    for (const k of Object.keys(last) as (keyof typeof last)[]) last[k] = -1;
    toast('The first steps start again.');
  });

  // ---------- Level and xp (the ring on the player chip) and (ECON-1) the rare trade gold pill: core/hud.ts ----------
  let levelSeen = 0;
  let caughtSeen = -1;
  let onCatch: (() => void) | null = null;
  // LEVEL GIFTS (ui/levelPanel.ts): the card behind the level. The dot shows while more waits than when the card was last open.
  const giftHint = { waiting: 0, seen: 0 };
  const giftDot = (): void => h.setLevelGift(giftHint.waiting > giftHint.seen);
  async function refreshLevel(): Promise<void> {
    const card = await api.getLevelCard();
    giftHint.waiting = card.ready.length + card.picks.length;
    const open = panels.open === 'level';
    giftHint.seen = open ? giftHint.waiting : Math.min(giftHint.seen, giftHint.waiting);
    giftDot();
    if (open) levelPanel.refresh(card);
  }
  /** After a take: the card first (the next thing on it), then the bag and the dot. */
  const gave = async (gains: GainList | null): Promise<string | null> => {
    if (gains) haptic('buy');
    await refreshLevel();
    if (!gains) return null;
    void after();
    if (gains.length === 0) return 'Yours from now on.';
    const g = gains.length === 1 ? gains[0]! : null;
    return g ? `${thingText({ id: g.itemId, n: g.count, name: giftName(g.itemId) })}: in your bag.` : 'Your gifts are in your bag.';
  };
  const levelPanel = createLevelPanel(ui, async () => gave(await api.claimLevelGifts()), async (level, id) => gave(await api.pickLevelGift(level, id)));
  panels.add('level', levelPanel.el, () => {
    levelPanel.opened();
    void refreshLevel();
  });
  /** How long the level news lets the open orders go first. */
  const LEVEL_WAIT_MS = 15_000;
  /** A level reached while the bag, a panel or an item card is open is told once the view is free (Bouwlijst 91). */
  let levelNews: { from: number; to: number; free: number; since: number } | null = null;
  const tellLevel = (): void => {
    if (!levelNews) return;
    const run = h.runOn() !== null;
    if (!run && (panels.open !== null || h.menuOpen() || ui.classList.contains('inv3d-on') || [...document.querySelectorAll<HTMLElement>('.confirm-shade, .item-card')].some((e) => e.getClientRects().length > 0))) return;
    // 28 DEC: not over the bobber, and after the catch, the chest and a New card.
    if (!run && (h.fishing?.() || h.chestDue?.() || cardUp(ui, 'level') !== null)) return;
    // ONE AT A TIME (27 Dec): a guest's order goes first; in a busy evening the news comes after a while and the orders step aside for it
    // (#ui.level-news, progress3d.css).
    if (!run && performance.now() - levelNews.since < LEVEL_WAIT_MS && [...ui.querySelectorAll('.orders-strip:not([hidden]) .orders-chip')].some((e) => e.getClientRects().length > 0)) return;
    const { from, to, free } = levelNews;
    levelNews = null;
    const line = levelToast(from, to, free);
    // In a run nothing points at the gift: the dot waits until you are back. While the first guest is taught the line has no button.
    if (run || giftHint.waiting === 0) toast(line);
    else if (ui.classList.contains('g2-focus')) toast(withGiftLine(line, true));
    else toast(withGiftLine(line, true), { label: 'Open', run: () => panels.show('level') });
    ui.classList.toggle('level-news', !run);
  };
  /** RUN 3D-5 #18: set once the guide v2 state exists (below); an untouched guide of a returning player becomes done. */
  let guideVeteran: ((level: number) => void) | null = null;

  /** SAVE 85: clothes earned by a deed (hats.ts RUGGED_DEED_IDS), said once and never in a run or over a panel or card. */
  let deedsKnown: Set<string> | null = null;
  const tellClothes = (p: Player): void => {
    const have = RUGGED_DEED_IDS.filter((id) => p.seen[id]);
    if (!deedsKnown) return void (deedsKnown = new Set(have));
    const fresh = have.filter((id) => !deedsKnown!.has(id));
    if (!fresh.length || h.runOn() !== null || panels.open !== null || levelNews || cardUp(ui, 'level') !== null) return;
    for (const id of fresh) deedsKnown.add(id);
    toast(fresh.length > 2 ? `You earned ${fresh.length} new pieces of clothing.` : `Earned: ${fresh.map((id) => getClothing(id)!.name).join(' and ')}.`, { label: 'Wardrobe', run: () => panels.show('wardrobe') });
  };

  /** Every bag / wallet refresh (inventory3d onPlayer) lands here. */
  function onPlayer(p: Player, bagFurniture: readonly { typeId: string }[] = []): void {
    player = p;
    if (levelSeen > 0 && p.level > levelSeen) {
      const free = pointsFree(p);
      haptic('levelUp'); // HF1 (a big moment: never swallowed by the buzz gap)
      // T14-8: the points are named only once Skills is open (a staged save hides the Skills tile until its New card).
      levelNews = { from: levelNews?.from ?? levelSeen, to: p.level, free: free > 0 && stageOpen('skills') ? free : 0, since: levelNews?.since ?? performance.now() };
    }
    levelSeen = p.level;
    // 2 JAN: a catch, whoever counts it (the tour's fishing step; the first steps poll the bag).
    const caught = CATCH_TYPES.reduce((n, c) => n + (p.seen[c.id]?.count ?? 0), 0);
    if (caughtSeen >= 0 && caught > caughtSeen) onCatch?.();
    caughtSeen = caught;
    void refreshLevel().then(tellLevel);
    guideVeteran?.(p.level);
    const next = xpForNextLevel(p.level);
    const prev = LEVEL_TOTAL_XP[p.level - 1] ?? 0;
    const part = next === null ? 1 : (p.xp - prev) / Math.max(1, next - prev);
    h.setLevel(p.level, part, next === null ? `Level ${p.level} (the top level)` : `${p.xp} of ${next} xp for level ${p.level + 1}`);
    h.setTradeGold(p.wallet.gold);
    const pieces: Record<string, number> = {};
    for (const f of bagFurniture) pieces[f.typeId] = (pieces[f.typeId] ?? 0) + 1;
    workshop.refresh(p, pieces);
    rareFinds.onPlayer(p);
    chase.onPlayer(p);
    tellClothes(p);
    if (panels.open === 'book') book.refresh(p);
    else bookBtn.querySelector<HTMLElement>('.new-dot')!.hidden = newEntries(p.seen, p.bookOpenedAt).length === 0;
    if (trophies) {
      void trophies.update(p).then((ready) => {
        if (ready > 0) bookBtn.querySelector<HTMLElement>('.new-dot')!.hidden = false;
      });
    }
    skillsBtn.querySelector<HTMLElement>('.new-dot')!.hidden = pointsFree(p) === 0;
    // Any change (a buy, a placed piece, a run) may have finished a quest: its gems show now, not at the next panel.
    void questGains();
  }

  // ---------- The first-steps guide (as game/tavernLife.ts + game/guideWorld.ts, without the dungeon and mine) ----------
  const guide = createFirstTenGuide(ui, prefixedStorage(browserStorage()), toast, false, undefined, true);
  // T14-4 (tester 14 Dec): the off-screen edge arrow keeps off the right button column (it sat over Catalog, later Build).
  const pointer = createGuidePointer(ui, () => false, () => {
    const o = ui.getBoundingClientRect();
    const out: { x: number; y: number; w: number; h: number }[] = [];
    for (const c of ui.querySelectorAll<HTMLElement>('.hud3d-col, .rot3d:not(.rot3d-home) .rot3d-compass')) {
      if (c.offsetParent === null) continue;
      const r = c.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
    }
    return out;
  }, () => {
    // T15D-1: a tap on the edge arrow: toward the land door the avatar walks there (and steps through); for any other target the
    // view goes over to it, also when you and the target do not fit on the screen together (SPEELTEST 25 DEC: a plain extra peek keeps the
    // avatar in view, so for a target that far the tap did nothing). The next walk takes the view back.
    if (v2EdgeLand && h.walkToLandDoor) h.walkToLandDoor();
    else v2LookUntil = performance.now() + PEEK_WINDOW_MS;
  }, () => (tour.showing ? Math.max(EDGE_CLAMP_TOP, v2Card.el.getBoundingClientRect().bottom - ui.getBoundingClientRect().top + 24) : EDGE_CLAMP_TOP)); // 2 JAN: under Frawg's card, not behind it
  /** T15D-1: the edge arrow points at the garden door to the land this frame. */
  let v2EdgeLand = false;
  /** Until when the view goes over to the guide's target because the player tapped the edge arrow. */
  let v2LookUntil = 0;
  let tv: TavernView | null = null;
  let pouring = false;
  let stock: GuideStock | undefined;
  let walked = false;
  let pressAt = 0;
  let cookAsked = false;
  /** Last polled counts: a rise or fall proves a step. */
  const last = { brews: -1, taps: -1, casks: -1, growing: -1, ripe: -1, walls: -1, fish: -1 };
  api.onTavern((e) => {
    if (e.t === 'pour_ready') pouring = true;
    if (e.t === 'pour_cancel') pouring = false;
    if (e.t === 'poured') {
      pouring = false;
      guide.event('pour');
    }
    if (e.t === 'served') guide.event('serve');
    if (e.t === 'collected') guide.event('coins');
  });
  // Zoom (wheel or two fingers) and hold-walk are seen on the canvas itself; walking comes from the avatar.
  const touches = new Set<number>();
  h.canvas.addEventListener('wheel', () => guide.event('zoom'), { passive: true });
  h.canvas.addEventListener('pointerdown', (e) => {
    touches.add(e.pointerId);
    if (touches.size >= 2) guide.event('zoom');
    pressAt = performance.now();
  });
  const up = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
    pressAt = 0;
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  panels.onChange(() => {
    if (panels.open === 'menu') guide.event('menu');
  });
  const rise = (k: keyof typeof last, n: number, step: FirstTenStep, fall?: FirstTenStep): void => {
    if (last[k] >= 0 && n > last[k]) guide.event(step);
    if (fall && last[k] >= 0 && n < last[k]) guide.event(fall);
    last[k] = n;
  };
  async function poll(): Promise<void> {
    if (!guide.state.active) return;
    if (h.walking()) {
      walked = true;
      if (pressAt > 0 && performance.now() - pressAt > 350) guide.event('holdwalk');
    }
    const [p, inv, t, farm] = await Promise.all([api.getPlayer(), api.getInventory(), api.getTavern(), api.getFarm()]);
    tv = t;
    stock = guideStock({ gems: p.wallet.gems, materials: inv.materials, bagFurniture: inv.furniture, tavern: t, who: p });
    rise('brews', t.brews.length, 'barrel', 'collect');
    rise('taps', t.taps.reduce((s, x) => s + x.mugs, 0), 'load');
    rise('casks', t.casks.length, 'cellar');
    rise('growing', farm.growing, 'plant');
    if (last.ripe >= 0 && farm.ripe < last.ripe && farm.growing <= last.growing) guide.event('harvest');
    last.ripe = farm.ripe;
    rise('walls', h.roomItems().filter((i) => getFurnitureType(i.typeId).wall).length, 'wall');
    rise('fish', FISH_IDS.reduce((s, id) => s + ((inv.materials as Record<string, number | undefined>)[id] ?? 0), 0), 'fish');
    const kind = h.roomKind();
    for (const step of guideAutoEvents({ walked, cooking: t.cooks.length > 0, inFarm: kind === 'farm', buildOn: h.buildOn(), inDungeon: h.runOn() === 'crypt', inMine: h.runOn() === 'mine', inLakeside: kind === 'lakeside' })) guide.event(step);
    const waiting = guideWaiting(guide.state, ctx(p));
    guide.refresh(waiting, !v2On() && (kind === 'shop' || guide.state.done.length === 0), stock);
    if (!cookAsked && !h.inRealm?.() && firstTenGoal(guide.state, waiting) === 'stove') {
      cookAsked = true;
      void api.ensureTutorialCookSupplies();
    }
  }
  const ctx = (p: Player) => ({
    brewReady: (tv?.brews ?? []).some((b) => tv !== null && tv.at >= b.readyAt),
    guestWaiting: (tv?.guests ?? []).some((g) => g.seated && g.phase === 'order' && g.order !== null),
    pouring,
    trayServes: tv !== null && guestsTrayCanServe(tv).length > 0,
    coinsOnTable: (tv?.mess ?? []).some((m) => m.coins > 0),
    mineOpen: p.level >= MINE_UNLOCK_LEVEL,
    cellarBuilt: p.cellarRoomId !== undefined && p.cellarRoomId !== null,
    stock,
  });
  const pollDue = everyMs(250, performance.now());

  // The pointer: on a HUD button (a tile in the closed menu points at the Menu button), over a piece of furniture or over the guest; else hidden.
  // The Dungeon button is gone (PLAN-3D-UI): the crypt is a card in Worlds, so a 'Dungeon' target points at Worlds.
  const ALIAS: Record<string, string> = { Dungeon: 'Worlds' };
  const shown = (b: HTMLElement): boolean => b.offsetParent !== null && b.getClientRects().length > 0;
  const uiButton = (want: string): HTMLElement | null => {
    const label = ALIAS[want] ?? want;
    const all = [...document.querySelectorAll<HTMLElement>(`#ui button[aria-label^="${label}"], #ui button[title^="${label}"]`)];
    const seen = all.find(shown);
    if (seen) return seen;
    return all.some((b) => b.closest('.gm3d')) ? (document.querySelector<HTMLElement>('#ui .gm3d-btn') ?? null) : null;
  };
  const top = new THREE.Vector3();
  const meAt = new THREE.Vector3();
  /** PEEK FRAME (TESTER 4 DEC DAY #1, guidePeek.ts): the move that brings the target (screen `s`), and the avatar when both fit, inside
   *  the safe rect: under the top bar / guide card, above the bottom, PEEK_HUD_GAP left of the right HUD column. */
  const peekRect = (cardBottom: number, pad = 0) => {
    const col = ui.querySelector<HTMLElement>('.hud3d-col');
    // CAM 13 DEC: only the column's VISIBLE buttons count (HUD REVEAL hides some with visibility: hidden during the guide).
    const hudLeft =
      col && col.offsetParent !== null
        ? hudColumnLeft([...col.querySelectorAll<HTMLElement>('button, .icon-btn')].map((b) => {
            const r = b.getBoundingClientRect();
            return { left: r.left, width: r.width, height: r.height, visible: getComputedStyle(b).visibility === 'visible' };
          }))
        : null;
    return peekSafeRect({ free: freeArea(innerWidth, innerHeight), cardBottom, hudLeft, arrow: PEEK_ARROW, side: PEEK_SIDE + pad });
  };
  const avatarScreen = (): { x: number; y: number } => {
    const a = h.avatar();
    return h.toScreen(meAt.set(a.x, 0.8, a.z));
  };
  const peekFrame = (s: { x: number; y: number }, cardBottom: number, keepAvatar = false, pad = 0): { dx: number; dy: number } =>
    peekShift(s, avatarScreen(), peekRect(cardBottom, pad), keepAvatar);
  let frameAt = performance.now();
  let peekOld = PEEK_IDLE;
  let peekV2 = PEEK_IDLE;
  const frame = (now: number): void => {
    const dtS = Math.min(0.1, (now - frameAt) / 1000);
    frameAt = now;
    const goal = guide.goal();
    if (v2On() || tour.stepHere === 'fishing') return; // F7a: with the V2 guide on, v2Frame owns the pointer (the square's Worlds button / Travel pin)
    if (goal === null || panels.open !== null || player === null) return pointer.place(null);
    const t = guidePointerKind(goal, ctx(player));
    const menuOpen = h.menuOpen();
    // RUN 3D-1 #10: while the menu is open only a tile inside it is pointed at (a world or HUD target drew over the tiles).
    if (t.kind === 'ui') {
      const b = uiButton(t.label);
      return pointer.placeOn(menuOpen && b && !b.closest('.gm3d') ? null : b);
    }
    if (menuOpen) return pointer.place(null);
    const typeId = t.kind === 'furniture' ? t.typeId : t.kind === 'stand' ? 'tap_stand' : null;
    const item = typeId ? h.roomItems().find((i) => i.typeId === typeId) : undefined;
    const v = t.kind === 'guest' ? (h.roomKind() === 'shop' ? h.guestTop() : null) : item ? h.itemTop(item.uid) : null;
    if (!v) return pointer.place(null);
    top.copy(v);
    const s = h.toScreen(top);
    pointer.place({ x: s.x, y: s.y - 6 });
    if (h.bagOwnsView()) return;
    // GUIDE PEEK (RUN 3D-1 #4): while the avatar stands and nothing is pressed, a target under the guide card, the top bar, the corner stack
    // or the hotbar eases into the free area (a share of the gap per frame; the next walk's follow takes the view back).
    // PEEK ONCE (guidePeek.ts): one target eases the view once; it never pulls the view back after a walk, press or turn.
    const pk = peekStep(peekOld, `${goal}:${t.kind}:${typeId ?? ''}`, now, h.walking() || pressAt > 0 || h.runOn() !== null);
    peekOld = pk.state;
    if (!pk.allow) return;
    const card = ui.querySelector<HTMLElement>('.first-ten');
    const cr = card && !card.hidden ? card.getBoundingClientRect() : null;
    const cardBottom = cr && s.x > cr.left - PEEK_SIDE && s.x < cr.right + PEEK_SIDE ? cr.bottom : 0;
    const { dx, dy } = peekFrame(s, cardBottom);
    const k = peekEase(dtS * 1000, PEEK_RATE);
    if (Math.abs(dx) + Math.abs(dy) > 1) h.nudge(dx * k, dy * k);
  };

  // ---------- GUIDE V2 (C2): the pinned 0-100 tutorial; rules in shared/src/guideV2.ts, data shared/data/guideV2.json ----------
  const v2Store = prefixedStorage(browserStorage());
  let v2: GuideV2State = parseGuideV2(v2Store.get(GUIDE_V2_KEY), guide.state);
  let v2Picked: string | null = null;
  let v2Cell: { c: number; r: number } | null = null;
  const v2On = (): boolean => v2.active && !v2.legacyDone;
  const v2Save = (): void => void v2Store.set(GUIDE_V2_KEY, serializeGuideV2(v2));
  v2Save(); // fixed now: the old guide finishing later must not turn a running V2 into 'done'
  if (!v2On() && guide.state.active) guide.skip(); // TESTER 10 DEC L6: a V2 guide already over at load ends the old checklist too
  guideVeteran = (level) => {
    const next = guideV2ForPlayer(v2, level);
    if (next === v2) return;
    v2 = next;
    v2Picked = null;
    v2Save();
    v2Card.update(v2, null);
    if (guide.state.active) guide.skip(); // the old first-steps pointer must not come back for a returning player
  };
  /** TESTER 4 DEC DAY 2 #3: the steps the guide card already unfolded for on this device (device guide storage, no save change). */
  const cardSeen = new Set((v2Store.get(GUIDE_CARD_SEEN_KEY) ?? '').split(',').filter((x) => x !== ''));
  /** Out in the woodland or the park: a trip of its own, so the way back is said once there. */
  const roaming = (): boolean => !h.inRealm?.() && h.runOn() === null && (h.roomKind() === 'lakeside' || h.room().id === SOUTH_BEACH_ROOM_ID);
  const v2Card = createGuideCard3d(ui, {
    skipOne: () => {
      const cur = guideV2Forced(v2)?.id ?? v2Seen?.step?.id;
      if (cur) v2Set(skipGuideV2Rest(v2, cur), 0);
    },
    later: () => {
      v2 = pauseGuideV2(v2);
      v2Picked = null;
      v2Save();
      v2Card.update(v2, null);
      if (guide.state.active) guide.skip();
      toast('Frawg waits by the hearth. Tap him to go on.');
    },
    skipAll: () => v2Set(skipGuideV2Forced(v2), 0),
    pick: (id) => {
      v2Picked = id;
      v2Card.update(v2, v2Picked);
    },
    inTavern: () => h.roomKind() === 'shop',
    roaming,
    seen: {
      has: (id) => cardSeen.has(id),
      add: (id) => {
        cardSeen.add(id);
        v2Store.set(GUIDE_CARD_SEEN_KEY, [...cardSeen].join(','));
      },
    },
  });
  panels.onChange(() => {
    if (panels.open !== null) v2Card.fold(); // UI PASS 1 Dec: an unfolded guide card never sits over a panel
    else v2Card.unfold(); // I2d: the held-open card comes back
  });
  /** Takes a new state: saves it, redraws, pays gems (and the starter seeds of a skipped start) through the ledger (reason 'guide'). */
  function v2Set(next: GuideV2State, gems: number): void {
    const before = v2;
    if (next === before && gems === 0) return;
    v2 = next;
    pace.hurry();
    recordGuideSteps(before.done, next.done); // 2.1 step timings
    if (v2Picked && (!next.active || next.done.includes(v2Picked) || next.skipped.includes(v2Picked))) v2Picked = null;
    v2Save();
    v2Card.update(v2, v2Picked);
    // TUTORIAL 10 DEC CHEER: a finished step (not a skip) gets its happy beat on the guide pill; the gift joins it below.
    const cheered = next.active && !guideV2Finished(next) && next.done.length > before.done.length;
    if (cheered) {
      const firstServe = next.done.includes('pour') && !before.done.includes('pour');
      v2Card.cheer(firstServe && gems > 0 ? 'Guide bonus' : cheerWord(next.done.length));
      haptic('craft');
    }
    const seeds = starterSeedsFor(before, next);
    // LF6 + TESTER 4 DEC DAY #5: the folded guide pill and the card name the next step now, so no "Next: ..." toast repeats it (the gift
    // toast stays).
    if (gems > 0 || seeds) {
      void api.grantGuide(gems, seeds ?? undefined).then(async (gains) => {
        const shown = gems > 0 && !!gains && v2Card.cheerGift(gems, moneyWords());
        if (gains) {
          const extra = guidePopupGains(before, next, gains, shown);
          if (extra.length) popups.show(extra);
        }
        if (gems > 0 && !shown) toast(`Guide: +${gems} ${moneyWords()}.`);
        if (seeds) toast('Starter seeds: dirt and stone. Plant them!');
        await h.refresh();
      });
    }
    if (before.active && guideV2Finished(next)) {
      // FIRST HOUR A5: the end of the guide is no cliff: Try next opens (tryNext3d.ts hears 'trynext-open') and says it.
      // 27 DEC (the new place, a toast and the panel came within 2 seconds): first a look around, then the panel alone, while nothing else is
      // up and the player stands still (guideEndStep, called every frame).
      endAt = performance.now();
      // Cold reader round 3: the old first-steps card ('Pinch with two fingers to zoom 10/21') came up on the square right after the
      // new guide finished; a finished V2 guide ends the old one too (as guideVeteran does).
      if (guide.state.active) guide.skip();
    }
  }
  /** The guide just ended and Try next still has to open (performance.now() of the end); null = nothing to do. */
  let endAt: number | null = null;
  const guideEndFrame = (now: number): void => {
    // #ui.g2-lead: the guide leads, its end included; the tavern's 'Next goal' toast waits (tavernLife3d.ts).
    ui.classList.toggle('g2-lead', v2On() || endAt !== null);
    if (endAt === null) return;
    const busy = document.hidden || panels.open !== null || h.menuOpen() || h.buildOn() || h.runOn() !== null || h.walking() || talk.talking || ui.querySelector('.confirm-shade, .toast:not([hidden]), .wo3d-offer') !== null;
    const step = guideEndStep(now - endAt, busy);
    if (step === 'wait') return;
    endAt = null;
    if (storyOn && tour.afterGuide([...v2.done, ...v2.skipped])) return; // 2 JAN: Frawg shows the rest first; Try next comes after him
    const tryNext = (): void => void window.dispatchEvent(new CustomEvent('trynext-open', { detail: { guideEnd: true } }));
    if (step === 'open') tryNext();
    else toast('You run a tavern now! See what to try next.', { label: 'Try next', run: tryNext });
  };
  /** A game event by its name in guideV2.json: ticks the step, then the bonus event inside the current step (the thirsty traveller). */
  function v2Event(name: string, cell?: { c: number; r: number }): void {
    if (cell && (name === 'block_punched' || name === 'block_placed')) v2Cell = cell;
    if (!v2On()) return;
    const t = tickGuideV2(v2, name);
    const b = bonusGuideV2(t.state, name);
    v2Set(b.state, t.gems + b.gems);
  }
  function v2Replay(): void {
    v2 = replayGuideV2(v2);
    v2Picked = null;
    v2Save();
    v2Card.update(v2, null);
  }
  // F5-10 OLD-HAND START (game/oldHand3d.ts): 'Skip the guide' skips every forced step and ends the old checklist too.
  // 18E-2: it ends the WHOLE guide at once (free steps too), so every HUD hide (g2-hide-*) lifts on the next frame and the card goes; set
  // directly, not through v2Set: the old hand gets its own toast, not the 'You run a tavern now' end beat and Try next.
  window.addEventListener('guide-skip-all', () => {
    v2 = skipGuideV2All(v2);
    v2Picked = null;
    v2Save();
    v2Card.update(v2, null);
    if (guide.state.active) guide.skip();
  });
  window.addEventListener(GUIDE_EVENT, (e) => {
    const d = (e as CustomEvent<GuideEventDetail>).detail;
    v2Event(d.name, d.cell);
    if (d.name === 'block_punched' && d.block) void firstSeedPity(d.block);
  });
  // FIRST SEED PITY (shared/src/guideFirstSeed.ts): while first_seed is the open step, the seed is certain by the Nth broken dirt block on
  // the land. The counter is device guide storage (no SAVE bump); ONE seed, once per device, paid through the ledger (grantGuide).
  const hasSeed = (mats: object): boolean => Object.entries(mats as Record<string, number | undefined>).some(([id, n]) => (n ?? 0) > 0 && isSeedId(id));
  let seedPity = parseFirstSeedPity(v2Store.get(GUIDE_FIRST_SEED_KEY));
  let seedPityBusy = false;
  const seedPitySave = (): void => void v2Store.set(GUIDE_FIRST_SEED_KEY, serializeFirstSeedPity(seedPity));
  async function firstSeedPity(block: string): Promise<void> {
    const open = (): boolean => v2On() && guideV2CanDoNow(v2, GUIDE_V2_SEED_STEP) && (h.inRealm?.() ?? false);
    if (seedPity.given || seedPityBusy || !open()) return;
    seedPityBusy = true;
    try {
      const [inv, view] = await Promise.all([api.getInventory(), api.getRealm()]);
      // A seed in the bag or on the ground (this break's own drop included): the normal drop worked, nothing counts.
      const seedAbout = hasSeed(inv.materials) || view.realm.drops.some((d) => isSeedId(d.item));
      const r = firstSeedPityStep(seedPity, { stepOpen: open(), block, seedAbout });
      if (r.state === seedPity) return;
      seedPity = r.state;
      seedPitySave(); // before the gift: a reload in between can never give it twice
      if (!r.give) return;
      const gains = await api.grantGuide(0, r.give);
      if (!gains) {
        seedPity = firstSeedPityUndo(seedPity);
        return seedPitySave();
      }
      popups.show(gains);
      toast('A seed was hiding in the dirt!');
      v2Event('seed_gained');
      await h.refresh();
    } finally {
      seedPityBusy = false;
    }
  }
  api.onTavern((e) => {
    if (e.t === 'poured') recordFirstPour(); // 2.1
    if (e.t === 'served') guideServe(e.item, v2Event);
  });
  // Light poll of what the API shows (as the old guide does): the events no game hook sends.
  const v2Last = { brews: -1, walls: -1, fish: -1, gems: -1, kind: '' as string, run: null as string | null };
  let cookSupplies: 'idle' | 'pending' | 'done' = 'idle';
  let v2BrewAsked = false;
  let v2Brews: TavernView['brews'] = [];
  /** DRY TAPS (guideFocus.ts restockStep), polled. */
  let v2Taps: TavernView['taps'] | null = null;
  let v2DrinkInBag = false;
  /** Mugs from the bag fit on a tap here. */
  let v2CanLoad = false;
  let v2BrewAts: number[] = [];
  /** LAND MARKS: a seed is in the bag (the plant step's mark needs one; polled). */
  let v2HasSeed = false;
  /** Turnip seeds in the bag: without them the planting step leads to the Seed Barrow (polled; true until the first look). */
  let v2HasTurnipSeed = true;
  /** A potato or its seed is in the bag (the last step's reason to go to the town is gone then; polled). */
  let v2HasPotato = false;
  /** Cold reader round 3: a wall piece waits in the bag (the decorate step then points at the Bag, else at the Catalog; polled). */
  let v2BagWall = false;
  /** FIRST HOUR 18 DEC: a seated guest waits for a drink that is on a tap (polled; guideFocus.ts servableDrinkWaiting). */
  let v2Servable = false;
  /** 18E-3: some seated order (drink on a tap or dish in the hatch) can be served now (guideFocus.ts servableOrderWaiting). */
  let v2ServeAny = false;
  /** TUTORIAL 10 DEC: the wall piece's id in the bag (its drawer cell glows in the decorate step) and a cooked dish in the bag (polled). */
  let v2WallId: string | null = null;
  let v2Dish = false;
  let v2Garden: CookGarden = null;
  /** FIRST HARVEST 23 DEC: when the earliest crop on the land is grown (Date.now clock, polled), and whether the cook step waits for turnips. */
  let v2EmptyGarden = false;
  let v2CropAt: number | null = null;
  /** The same for the first turnip (the cooking waits for that one). */
  let v2TurnipAt: number | null = null;
  let v2CookWaits = false;
  /** ONE STEP AT A TIME 23 DEC: the step the card showed last frame. */
  let v2Lead: string | null = null;
  const guideWay = createGuideWay();
  /** OW-2: the stove batches (polled), for the cook step's phase line (guideFocus.ts cookPhase). */
  let v2Cooks: TavernView['cooks'] = [];
  // W8 "YOUR LAND" + FCC2 DEED MOMENT: is the avatar on the player's OWN land (the claim, not the wilds)? Rule: shared/src/landDeed.ts.
  // Standing there ticks the land_walk step (a state, like the cellar: sent on every poll) and shows the deed card once per device.
  const deed = createDeedCard3d(ui);
  let deedSeen = v2Store.get(LAND_DEED_KEY) !== null;
  let squareSeen = v2Store.get(GUIDE_SQUARE_SEEN_KEY) !== null;
  async function pollLand(): Promise<void> {
    if (!(h.inRealm?.() ?? false) || inOtherWorld()) return deed.hide(); // OWN WORLDS: 'This land is yours' is said at home, never over a wild world's wonder
    if (deedSeen && !guideV2CanDoNow(v2, 'land_walk')) return; // nothing left to learn from where the avatar stands
    const view = await api.getRealm();
    if (view.worldId !== 0) return;
    if (!(h.inRealm?.() ?? false) || inOtherWorld() || !onOwnLand(view.realm, view.body.x, view.body.z)) return;
    // CAM 13 DEC (360x780): the deed card and a New card ("Your land") overlapped: one at a time, the deed waits for Got it.
    const newCardUp = ui.querySelector('.stage3d:not([hidden])') !== null;
    if (landDeedDue(deedSeen ? '1' : null, true) && panels.open === null && !newCardUp) {
      deedSeen = true;
      v2Store.set(LAND_DEED_KEY, '1');
      deed.show();
    }
    v2Event('land_entered');
  }
  async function pollV2(): Promise<void> {
    void pollLand();
    if (!v2On()) return;
    // GUIDE CUT (8 Dec): the last step is the castle square (a state: standing there; with the square off nothing waits on it).
    // FIRST HOUR 18 DEC (tester: the step asked again after a visit): a visit made before the step could tick counts later (a state).
    const onSq = h.onSquare?.() ?? false;
    if (onSq && !squareSeen) {
      squareSeen = true;
      v2Store.set(GUIDE_SQUARE_SEEN_KEY, '1');
    }
    const kind = h.roomKind();
    if (v2Last.kind !== '' && kind !== v2Last.kind) {
      if (kind === 'shop') v2Event('tavern_entered');
      v2Last.walls = -1; // another room's wall pieces are no new hanging
    }
    v2Last.kind = kind;
    const run = h.runOn();
    if (run !== v2Last.run && run === 'mine') v2Event('mine_found');
    if (run !== v2Last.run && run === 'crypt') v2Event('crypt_entered');
    v2Last.run = run;
    const suppliesSettled = cookSupplies === 'done'; // Require a fresh inventory after the tutorial grant.
    const [p, inv, t] = await Promise.all([api.getPlayer(), api.getInventory(), api.getTavern()]);
    // FIRST HOUR A2: a brew that left its barrel is collected, also when Again started a new one before this poll (same count).
    const brewAts = t.brews.map((b) => b.readyAt);
    if (v2Last.brews >= 0 && (t.brews.length < v2Last.brews || v2BrewAts.some((at) => !brewAts.includes(at)))) v2Event('brew_collected');
    if (v2Last.brews >= 0 && t.brews.length > v2Last.brews) v2Event('brew_started');
    v2Last.brews = t.brews.length;
    v2BrewAts = brewAts;
    // NEVER A DEAD END: a collect or a load the guide missed (a reload, a closed tab) ticks from state.
    const drinksInBag = Object.entries(inv.materials as Record<string, number | undefined>).some(([id, n]) => (n ?? 0) > 0 && isDrinkId(id));
    for (const e of barrelStateEvents(v2, t.brews.length, drinksInBag)) v2Event(e);
    if (recoverCookStep(v2, t.stash)) v2Event('dish_stocked');
    v2Servable = servableDrinkWaiting(t.guests, t.taps);
    v2ServeAny = servableOrderWaiting(t.guests, t.taps, t.stash);
    v2Brews = t.brews;
    v2Taps = t.taps;
    v2DrinkInBag = drinksInBag;
    v2CanLoad = drinksInBag && kind === 'shop' && tapCards(h.roomItems().filter((i) => getFurnitureType(i.typeId).taps).map((i) => i.uid), t.taps, inv.materials).some((c) => c.options.length > 0);
    v2Cooks = t.cooks;
    // T15B-1 (tester 15 Dec B): the decorate step looped for a player who bought from First buys (no wall piece there). In the TAVERN any
    // new piece placed ticks it (decorateTarget.ts tavernPieceCount); elsewhere only a wall piece counts, as before.
    const walls = tavernPieceCount(kind, h.roomItems(), (id) => getFurnitureType(id).wall === true);
    if (v2Last.walls >= 0 && walls > v2Last.walls) v2Event('wall_piece_hung');
    v2Last.walls = walls;
    const fish = FISH_IDS.reduce((n, id) => n + ((inv.materials as Record<string, number | undefined>)[id] ?? 0), 0);
    if (v2Last.fish >= 0 && fish > v2Last.fish) v2Event('fish_caught');
    v2Last.fish = fish;
    // A state, not a moment: a seed that dropped BEFORE the first_seed step opened (during the punch / pick-up steps) counts.
    v2HasSeed = hasSeed(inv.materials);
    v2HasTurnipSeed = (inv.materials.turnip_seed ?? 0) > 0;
    v2HasPotato = (inv.materials.potato ?? 0) > 0 || (inv.materials.potato_seed ?? 0) > 0;
    v2WallId = decorPieceInBag(inv.furniture.map((f) => f.typeId), (id) => getFurnitureType(id));
    v2BagWall = v2WallId !== null;
    v2Dish = Object.entries(inv.materials as Record<string, number | undefined>).some(([id, n]) => (n ?? 0) > 0 && isFoodId(id) && !isDrinkId(id));
    const needsGarden = !v2Dish && !t.cooks.length && cookNeedsGarden(inv.materials);
    if (v2HasSeed && guideV2CanDoNow(v2, GUIDE_V2_SEED_STEP)) v2Event('seed_gained');
    if (v2Last.gems >= 0 && p.wallet.gems < v2Last.gems) v2Event('gems_spent');
    v2Last.gems = p.wallet.gems;
    if (h.roomKind() === 'cellar') v2Event('cellar_visited');
    // The cooking step never dead-ends on an empty bag: the same supplies the old guide gives (only when nothing can be cooked).
    const guidingCook = v2Lead === 'cook';
    // The harvest ticks before the drops reach the bag. Keep the land guide
    // active, but wait until the player returns before offering spare crops.
    const onLand = h.inRealm?.() === true;
    const guideGarden = suppliesSettled || (onLand && cookSupplies === 'idle');
    if (!guidingCook || !guideGarden || !needsGarden) v2Garden = null;
    const townStep = guideV2CanDoNow(v2, 'square');
    const cropMatters = (townStep && squareSeen && !v2HasPotato) || guideV2CanDoNow(v2, 'harvest_land') || guideV2CanDoNow(v2, 'plant_turnip') || (needsGarden && guideGarden && guideV2CanDoNow(v2, 'cook'));
    const land = cropMatters ? await api.getRealm(0) : null;
    const crops = land ? Object.values(land.realm.plants) : [];
    // 28 DEC: a potato that grows on your land counts too.
    v2HasPotato ||= crops.some((c) => c.seed === 'potato_seed' && !c.with);
    if (townStep && townStepDone({ squareOn: squareEnabled(), visited: squareSeen, hasPotato: v2HasPotato, gems: p.wallet.gems, seedPrice: goodsPrice('seeds', 'potato_seed') })) v2Event('square_visited');
    for (const e of gardenStateEvents(v2, crops, inv.materials.turnip_seed ?? 0)) v2Event(e);
    const garden = land && needsGarden && guideGarden ? cookGardenAction(inv.materials.turnip_seed ?? 0, crops, land.at) : null;
    v2EmptyGarden = land !== null && crops.length === 0;
    const grownAt = cropReadyAt(crops);
    v2CropAt = land && grownAt !== null ? Date.now() + grownAt - land.at : null;
    const turnipAt = turnipReadyAt(crops);
    v2TurnipAt = land && turnipAt !== null ? Date.now() + turnipAt - land.at : null;
    v2CookWaits = garden === 'growing';
    if (guidingCook && !onLand && cookSupplies === 'idle') {
      cookSupplies = 'pending';
      void api.ensureTutorialCookSupplies().finally(() => {
        cookSupplies = 'done';
        h.refresh();
      });
    } else if (guidingCook && guideGarden && needsGarden) {
      v2Garden = garden;
    }
    // I2: the same for the brew step (a player who cooked the starter turnips first could not brew at all); once per save in the rule.
    if (!v2BrewAsked && (v2Picked ?? guideV2Current(v2)?.id) === 'brew' && t.brews.length === 0 && !brewCards(inv.materials, false, p).some((c) => c.can)) {
      v2BrewAsked = true;
      void api.ensureTutorialBrewSupplies().then((given) => (given ? h.refresh() : undefined));
    }
  }

  const pollV2Due = everyMs(400, performance.now());
  // The mark on the current (or picked) step's target, every frame; a target out of the free area is eased in like the old guide peek.
  const hl = createHighlight3d(h.scene);
  const navigate = createFrogNavigator();
  const frog = createGuideFrog3d(h.scene, () => navigate(h.room(), h.roomItems())); // U15 (game/guideFrog3d.ts)
  // ---------- STORY 23 DEC: chapter 1 of the frog's story (words shared/data/frogStory.json, which talk shared/src/frogStory.ts) ----------
  /** The smoke tests (?e2e) tap at once and read the step's line: no talks there, unless they ask with &story=1. */
  const storyWords = new URLSearchParams(pageSearch());
  const storyOn = !storyWords.has('e2e') || storyWords.get('story') === '1';
  let talkAt: { x: number; z: number } | null = null;
  let frogTaps = 0;
  /** His words win over the tour's card under them. */
  let talkCard: GuideTalk | null = null;
  let tourTalk: GuideTalk | null = null;
  const talk = createFrogTalk({
    show: (t) => {
      talkCard = t;
      v2Card.setTalk(t ?? tourTalk);
      if (t) audio3d.frog('happy');
    },
    told: (id) => {
      if (id === null) return;
      v2 = tellFrogBeat(v2, id);
      v2Save();
    },
  });
  // ---------- FRAWG'S TOUR (owner 2 Jan; game/frogTour3d.ts, rules shared/src/frogTour.ts) ----------
  const tourPlace = (): TourPlace | null => {
    const run = h.runOn();
    if (run) return run;
    if (h.inRealm?.()) return inOtherWorld() ? 'world' : 'garden';
    if (h.onSquare?.()) return 'square';
    const kind = h.roomKind();
    if (h.room().id === player?.hotelRoomId) return 'room';
    return kind === 'shop' ? 'tavern' : kind === 'cellar' ? 'cellar' : kind === 'lakeside' ? 'park' : null;
  };
  const tour = createFrogTour3d({
    api, ui, store: v2Store,
    level: () => player?.level ?? 1,
    place: tourPlace,
    go: (place) => h.goTour?.(place) ?? false,
    calm: () => (v2Seen?.calm ?? false) && h.runOn() === null && !h.fishing?.() && !h.chestDue?.() && !deed.shown && !h.bagOwnsView() && endAt === null
      && ui.querySelector('.stage3d:not([hidden]), .wo3d-offer, .toast:not([hidden]) .toast-action') === null && !document.body.classList.contains('place-arriving'),
    guideOn: () => v2On(),
    show: (t) => {
      tourTalk = t;
      if (!talkCard) v2Card.setTalk(t);
    },
    say: (lines) => talk.chat(lines, true),
    talking: () => talk.talking,
    gained: (g) => {
      popups.show(g);
      void h.refresh();
    },
    over: () => void window.dispatchEvent(new CustomEvent('trynext-open', { detail: { guideEnd: true } })),
  });
  api.onTavern((e) => {
    if (e.t === 'served') tour.event('guest_served');
  });
  onCatch = () => tour.event('fish_caught');
  const follow = h.doll ? createFrogFollow3d(h.doll, (x, y, z) => h.landFree?.(x, y, z) ?? null) : null;
  /** 2 JAN: on again where he stopped: the first steps, else the tour. */
  const guideOnAgain = (): void => {
    if (v2.paused) {
      v2 = resumeGuideV2(v2);
      v2Save();
      v2Card.update(v2, null);
    } else tour.start();
  };
  window.addEventListener(FROG_TOUR_EVENT, guideOnAgain);
  /** Every other tap on him while something waits is a chat. */
  let frogAsked = false;
  let tourAt: XZ | null = null;
  /** ONE FRAWG: while he hops behind you, the one that sits beside you is away. */
  const frogBehind = (): boolean => follow !== null && frogFollows(tour.along, tourPlace());
  const tourFrame = (now: number): void => {
    tour.tick(now);
    const at = tourPlace();
    follow?.update(now, frogBehind());
    // Indoors he sits beside you while his card is up, and stays on his spot until you walk off.
    const me = h.avatar();
    const inside = tour.along && (at === 'tavern' || at === 'cellar' || at === 'room');
    if (!inside || (!tour.showing && !talk.talking)) tourAt = null;
    else if (!tourAt || (!h.walking() && Math.hypot(me.x - tourAt.x, me.z - tourAt.z) > 4)) tourAt = { x: me.x, z: me.z };
  };
  /** 25 DEC the very first line in the water, ever (this device; not for who caught a fish before): the frog says once how it goes. */
  const FISH_SAID_KEY = 'pixel-hotel.guide-fish-said'; // accountReset.ts FIRST_HOUR_KEYS
  window.addEventListener(GUIDE_EVENT, (e) => {
    const { name } = (e as CustomEvent<GuideEventDetail>).detail;
    if (name === 'line_in') return talk.hushAnywhere();
    const say = guideV2Step('fishing')?.say;
    if (name !== 'line_out' || !storyOn || !say || talk.talking || v2Store.get(FISH_SAID_KEY)) return;
    v2Store.set(FISH_SAID_KEY, '1');
    if (!CATCH_TYPES.some((c) => (player?.seen[c.id]?.count ?? 0) > 0)) talk.chat([say], true);
  });
  const hearthSpot = (): HearthAt | null =>
    h.roomKind() === 'shop' && !h.inRealm?.() && h.runOn() === null ? (h.world?.().hearthAt ?? null) : null;
  const lightHearth = (at: HearthAt): void => {
    const strike = (): void => {
      if (!hearthCold(v2)) return;
      audio3d.toy('fire');
      v2Event('hearth_lit');
    };
    if (Math.hypot(h.avatar().x - at.x, h.avatar().z - at.z) < HEARTH_REACH || !h.walkTo) return strike();
    // Stopping or replacing the path drops its arrival callback. A fresh tap can always start a new walk.
    h.walkTo(nearHearth(at, 1.3), strike);
  };
  const hearthBox = new THREE.Box3();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const onFloor = new THREE.Vector3();
  /** A tap in the ring the guide draws before the hearth: a bench under the finger does not take it. */
  const inHearthRing = (ray: THREE.Ray, hearth: HearthAt): boolean => {
    const ring = nearHearth(hearth, HEARTH_RING_DX);
    const p = ray.intersectPlane(floor, onFloor);
    return p !== null && Math.hypot(p.x - ring.x, p.z - ring.z) < RING_TAP_R;
  };
  /** A tap on the cold hearth lights it (walking there first); a tap on the frog at home gives a word. True = the tap is taken. */
  const storyTap = (at: { x: number; y: number }, ray: THREE.Ray): boolean => {
    const hearth = hearthSpot();
    if (!hearth || h.buildOn()) return false;
    if (v2On() && hearthCold(v2)) {
      const [a, b, mid] = [nearHearth(hearth, -0.4, -1.2), nearHearth(hearth, 1, 1.2), nearHearth(hearth, 0.2)];
      hearthBox.min.set(a.x, 0, a.z);
      hearthBox.max.set(b.x, 1.9, b.z);
      const s = h.toScreen(top.set(mid.x, 0.7, mid.z));
      if (ray.intersectsBox(hearthBox) || inHearthRing(ray, hearth) || Math.hypot(s.x - at.x, s.y - at.y) < HEARTH_TAP_PX) {
        lightHearth(hearth);
        return true;
      }
    }
    if (!storyOn || talk.talking || !frog.hit(ray)) return false;
    // While the first steps run the card already says what to do: he only croaks; after them he tells his story, then mutters.
    if (v2On()) audio3d.frog('happy');
    else if ((v2.paused || tour.waits) && !frogAsked) {
      frogAsked = true;
      guideOnAgain();
    } else {
      frogAsked = false;
      talk.chat(frogChat(frogTaps++));
    }
    return true;
  };
  /** One frame of the story: the hearth's fire, a house without a hearth, and the talk that is due. */
  const storyFrame = (now: number, stepId: string | null, calm: boolean, guest: 'waits' | 'serving' | null): void => {
    const world = h.world?.();
    world?.hearthLit?.(!hearthCold(v2));
    const inOwn = h.roomKind() === 'shop' && !h.inRealm?.() && h.runOn() === null;
    if (stepId === GUIDE_HEARTH_STEP && inOwn && world && !world.hearthAt) v2Set(skipGuideV2(v2, GUIDE_HEARTH_STEP), 0);
    if (!storyOn) return;
    const was = talk.talking;
    const due = v2On() && (v2.told?.length ?? 0) < FROG_BEAT_IDS.length ? frogBeatDue(v2.told ?? [], { current: stepId, done: v2.done, order: GUIDE_V2_IDS }) : null;
    if (talk.beat !== null && frogBeatOver(talk.beat, [...v2.done, ...v2.skipped])) talk.drop();
    // 28 DEC: a talk about the garden also comes on your land (not while the deed card speaks there).
    const id = talk.beat ?? due?.id;
    const here = id === undefined ? inOwn : frogBeatHere(id, { tavern: inOwn, land: inHomeGarden(h.inRealm?.() ?? false, inOtherWorld()) && h.runOn() === null && !deed.shown });
    talk.tick(now, due, calm, here, guest);
    ui.classList.toggle('g2-talking', talk.talking); // ONE VOICE: the guest's card comes when he has ended his sentence
    if (!talk.talking) talkAt = null;
    else {
      if (!was || !talkAt) talkAt = { x: h.avatar().x, z: h.avatar().z };
      guideSpeaksUntil(now + 600); // banners and chatter wait for him
    }
  };
  /** HUD 27 DEC: would the frog at this spot cover you or a guest in the picture? */
  const frogCrowded = (p: XZ): boolean => {
    const yaw = h.yaw?.() ?? 0;
    const cam = { x: Math.sin(yaw), z: Math.cos(yaw) };
    return frogCrowds(p, h.avatar(), cam) || (h.guestSpots?.() ?? []).some((g) => frogCrowds(p, g, cam));
  };
  let hlDom: HTMLElement | null = null;
  let glowDom: HTMLElement | null = null;
  /** TESTER 4 DEC DAY 2 #2: where the edge arrow points this frame (an off-screen world target of the V2 guide), null = none. */
  let v2Edge: { x: number; y: number } | null = null;
  /** PACE 28 DEC (game/guidePace.ts): what v2Look chose, for the frames until the next look. */
  let v2Seen: ReturnType<typeof v2Look> | null = null;
  const pace = createGuidePace();
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup'] as const) window.addEventListener(type, pace.hurry, { capture: true, passive: true });
  window.addEventListener(GUIDE_EVENT, pace.hurry);
  panels.onChange(pace.hurry);
  const v2Frame = (now: number): void => {
    if (v2On()) guideWalkFrame(v2, h.walking, v2Event);
    hl.tick(now);
    // Played time only: a frame counts at most 50 ms, so a long load (one slow frame after another) does not count as being stuck.
    const dt = Math.min(50, Math.max(0, now - v2StuckLast));
    v2StuckLast = now;
    if (v2Seen?.covered || talk.talking) v2StuckMs = 0;
    else v2StuckMs += dt;
    if (v2Seen?.turning && !v2Seen.covered && !talk.talking) turnShownMs += dt;
    if (v2Seen === null || pace.due(now, `${h.room().id}:${h.runOn() ?? ''}:${h.inRealm?.() ?? false}:${h.buildOn()}`)) {
      v2Seen = v2Look(now);
      v2MarkCard();
    }
    storyFrame(now, v2Seen.step?.id ?? null, v2Seen.calm, v2Seen.guest);
    v2Edge = null;
    v2EdgeLand = false;
    v2Follow(now, v2Seen);
    // The 3D mark stands on the target; once it is OFF the screen (the peek is used once, then the player walked away) the old
    // pointer shows only as the edge arrow pointing the way (guidePointer.ts clamps it inside the screen), never as a second ring.
    if (v2PointCard) v2Edge = null;
    if (v2On() || tour.stepHere === 'fishing') pointer.place(edgeArrowSpot(v2Edge, h.buildOn()));
  };
  const v2MarkCard = (): void => {
    // ONE POINTER (manager 8 Dec): while an order card says "tap here" during the first-guest step, THE CARD is the pointed thing: it
    // wears the pointer (class g2-point, ordersStrip.css) and no world mark or edge arrow competes; after the tap the pointer moves on.
    // TUTORIAL 10 DEC: also on a later tavern step while a learning order card waits (SERVE FIRST, guideFocus.ts).
    // Off the floor the order strip can remain mounted but hidden. Preserve the exit marker.
    // FIRST MINUTES 20 DEC: the serve-first line says 'tap the glowing order card': in the everyday strip (no learning card, no urgent
    // drink) the first card glows, so the mark is the thing the sentence names.
    const card = v2On() && h.roomKind() === 'shop' && !h.inRealm?.() && h.runOn() === null && ((v2Picked ?? guideV2Current(v2)?.id) === 'pour' || v2ServeFirst || v2OrderLeads)
      ? (pointCard() ?? (v2ServeFirst ? ui.querySelector<HTMLElement>('.orders-strip:not([hidden]) .orders-chip') : null))
      : null;
    if (card !== v2PointCard) {
      v2PointCard?.classList.remove('g2-point');
      card?.classList.add('g2-point');
      v2PointCard = card;
    }
    if (card) {
      hl.hide();
      setGuideStation(null);
    }
  };
  /** The order card to point at: a ready one first (carry it), else a waiting one (pour it); null = none in the learning strip. */
  let v2PointCard: HTMLElement | null = null;
  /** TUTORIAL 10 DEC SERVE FIRST: this frame the guide steps aside for a waiting learning order card. */
  let v2ServeFirst = false;
  /** ONE VOICE 23 DEC: this frame a learning order card gives the only order (guideFocus.ts orderLeads). */
  let v2OrderLeads = false;
  /** CALM UI 17 Dec: when a learning card last waited (serve-first holds a moment: guideFocus serveFirstHeld). */
  let v2ServeFirstAt = -Infinity;
  /** TUTORIAL 10 DEC PANEL MARKS: the control glowing inside an open panel or the bag drawer. */
  let panelDom: HTMLElement | null = null;
  const findPanelMark = (stepId: string, away: boolean, phase: CookPhase | null): HTMLElement | null => {
    const wallCell = v2WallId ? `.inv3d .inv3d-grid [data-id="${CSS.escape(v2WallId)}"]` : null;
    for (const sel of panelMarkSelectors(stepId, wallCell, v2BagWall, away, phase)) {
      let e: HTMLElement | null = null;
      try {
        e = ui.querySelector<HTMLElement>(sel) ?? document.querySelector<HTMLElement>(sel);
      } catch {
        continue; // a selector this browser cannot read (:has on an old one): the next mark
      }
      if (e && e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible') return e;
    }
    return null;
  };
  /** LS3: the last tavern view read for the first-guest wait, and when. */
  let fgView: FirstGuestView | null = null;
  let fgAt = 0;
  const pointCard = (): HTMLElement | null =>
    ui.querySelector<HTMLElement>('.orders-strip.learn:not([hidden]) .orders-chip[data-state="ready"]') ??
    // T13B-9: while a pour is going on its card keeps the glow (it jumped to the other guest's 'tap here' card mid-pour).
    ui.querySelector<HTMLElement>('.orders-strip.learn:not([hidden]) .orders-chip[data-state="pouring"]') ??
    ui.querySelector<HTMLElement>('.orders-strip.learn:not([hidden]) .orders-chip[data-state="queued"]') ??
    ui.querySelector<HTMLElement>('.orders-strip.learn:not([hidden]) .orders-chip[data-state="waiting"]') ??
    // T13B-6 (tester 13 Dec B): after the learning cards a guest went red and LEFT while the guide kept pointing at the stove: a
    // drink order about to run out (urgent) is served first too (a dish order: the cook step's own line is already the way to serve it).
    ([...ui.querySelectorAll<HTMLElement>('.orders-strip:not([hidden]) .orders-chip.urgent')].find((c) => isDrinkId(c.dataset.item ?? '')) ?? null);
  /** Chooses the guide's step, its words and its marks, and says what v2Follow needs until the next look. */
  const v2Look = (now: number) => {
    // FIRST HOUR A2: the barrel step steps aside while the ale still brews (the cook step leads meanwhile); the card does the same.
    const cropLeft = v2CropAt === null ? 0 : v2CropAt - Date.now();
    const aside = v2On() ? [...barrelStepsAside(v2, v2Brews, Date.now()), ...gardenStepsAside(v2, cropLeft > 0, v2CookWaits)] : [];
    v2Card.setAside(aside);
    // TESTER 19 DEC H2 (live: right after the guided candle buy the card said 'Tap the barrel' over the placing): the brew became ready and
    // collect_brew (an earlier step) took the card mid-placing. While a piece's ghost is out in the tavern the open decorate step keeps it.
    const placingDecor = v2On() && h.placing?.() != null && h.roomKind() === 'shop' && !h.inRealm?.() && guideV2CanDoNow(v2, 'decorate');
    const keep = placingDecor ? 'decorate' : v2On() && v2Lead !== null ? keptStep(v2, v2Lead, aside, stepStarted(v2Lead, {
      inTavern: h.roomKind() === 'shop' && !h.inRealm?.() && h.runOn() === null, cookPhase: cookPhase(v2Cooks, Date.now(), v2Dish), decorating: v2BagWall,
    })) : null;
    const restock = v2On() ? restockStep({
      inTavern: h.roomKind() === 'shop' && !h.inRealm?.() && h.runOn() === null,
      brewed: v2.done.includes('brew'), taps: v2Taps, drinkInBag: v2DrinkInBag, brewReady: v2Brews.some((b) => b.readyAt <= Date.now()),
      // A dish on the stove is only in the way while it is being cooked for the lesson (27 Dec: one left standing hid the empty taps).
      busy: placingDecor || v2Dish || (v2Cooks.length > 0 && v2Lead === 'cook'), lesson: v2CanLoad && guideV2CanDoNow(v2, 'load_tap'),
    }) : null;
    const step = v2On() ? ((v2Picked ? guideV2Step(v2Picked) : null) ?? guideV2Forced(v2) ?? (restock ? guideV2Step(restock) : null) ?? (keep ? guideV2Step(keep) : null) ?? guideV2CurrentAside(v2, aside)) : null;
    v2Lead = step?.id ?? null;
    v2Card.setLead(v2Lead);
    // FIRST HARVEST 23 DEC: the crop's clock is the step's own line, or a small line under the step that leads meanwhile (on the land).
    const harvestWaits = v2Lead === 'harvest_land' && cropLeft > 0;
    v2Card.setCrop(!harvestWaits && cropLeft > 0 && aside.includes('harvest_land') && h.inRealm?.() ? `Crop ready in ${brewClock(cropLeft)}` : null);
    // STUCK (owner 8 Dec: new players did not see where to tap): no guide progress for GUIDE_STUCK_MS = a stronger mark (#ui.g2-stuck in
    // guideCard3d.css: a bigger, faster glow on the target button) and the card unfolds once with its line, unless a panel is open.
    // A new room is a fresh start for the stuck clock (walking into the tavern is progress, not being stuck).
    const stuckKey = `${step?.id ?? ''}:${v2.done.length}:${v2.skipped.length}:${ui.classList.contains('away-from-tavern')}`;
    // The clock only runs while the guide card is on screen and nothing covers play (the character maker, a panel, the menu).
    const covered = guideCovered({
      panelOpen: panels.open !== null,
      menuOpen: h.menuOpen(),
      cardShown: v2Card.el.getClientRects().length > 0,
      makerOpen: document.querySelector('.cm3d') !== null,
      guideOn: ui.classList.contains('g2-on'),
      docHidden: document.hidden,
      dialogOpen: ui.querySelector('.confirm-shade') !== null,
    });
    const pouring = ui.querySelector('.orders-strip:not([hidden]) .orders-chip:is([data-state="queued"], [data-state="pouring"], [data-state="ready"])') !== null;
    const calm = !document.hidden && panels.open === null && !h.menuOpen() && !h.buildOn() && !h.placing?.()
      && document.querySelector('.cm3d') === null && ui.querySelector('.confirm-shade') === null;
    const guest = pouring ? 'serving' as const : v2ServeFirst || v2OrderLeads ? 'waits' as const : null;
    if (stuckKey !== v2StuckKey || covered || talk.talking) {
      v2StuckKey = stuckKey;
      v2StuckMs = 0;
    }
    const stuck = step !== null && v2StuckMs > GUIDE_STUCK_MS;
    ui.classList.toggle('g2-stuck', stuck);
    // (No unfold here: the open step list competed with the one thing to tap; the stronger marks are the help.)
    // FOCUS (owner 8 Dec): until the first guest is served nothing competes with the guide: HUD buttons with nothing to do yet, red dots,
    // the letter and the quest card are hidden (#ui.g2-focus in guideCard3d.css); a button the guide marks (g2-glow / g2-hl) still shows.
    ui.classList.toggle('g2-focus', v2On() && !v2.done.includes('pour') && !v2.skipped.includes('pour'));
    // STORY 23 DEC: chapter 1 is going on, its last talk included: the event disc waits (guideCard3d.css).
    ui.classList.toggle('g2-story', v2On() && ((!v2.done.includes('brew') && !v2.skipped.includes('brew')) || (storyOn && !v2.told?.includes('ch1_end'))));
    // HUD REVEAL (game/hudReveal.ts): the hotbar, compass, Catalog / Build, letter and Worlds come back one at a time, when a step needs them.
    const inTavernRoom = h.roomKind() === 'shop' && !(h.inRealm?.() ?? false) && h.runOn() === null;
    const onSquare = h.onSquare?.() ?? false;
    const reveal = hudReveal({ active: v2On(), done: v2.done, skipped: v2.skipped }, step?.id ?? null, stuck, inTavernRoom, onSquare);
    for (const [part, on] of Object.entries(reveal)) ui.classList.toggle(`g2-hide-${part}`, !on);
    // START IN THE TOWN: on the square a step that lives elsewhere points at Worlds, and the Travel map pulses the pin it needs.
    // F7a: the guide pointer sits on the Worlds button, then on that pin once the Travel map is open; the card says where to travel.
    // F7 (4 Dec): a TAVERN step needs no trip: its target is the tavern door in the town (at = 'door': no HUD glow, the 3D mark below stands on it).
    // I2b BREW WAIT: the barrel's countdown on the card; once ready and nothing else can be done, the barrel is the mark.
    const wait: BrewWait | null = v2On() ? guideBrewWait(v2, v2Brews, Date.now()) : null;
    // A2: on the barrel step a ready wait line would repeat the step's own line ("Your ale is ready: tap the barrel").
    // FIRST MINUTES 1 JAN: under another step it was a second order on one card ('Tap the turnip seeds... Your ale is ready: tap the
    // barrel', also out on the land). The ready barrel has its own mark; the line shows only when no step leads.
    const barrelStep = step?.id === GUIDE_COLLECT_STEP;
    v2Card.setWait(step && wait?.ready ? null : wait);
    const waitStep = !step && brewWaitPoints(wait, null) && wait?.target ? { target: wait.target } : null;
    // W8 "YOUR LAND": the same travel hint off the square: indoors a land step points at the tavern's garden door (FH-B; without the land
    // door: Worlds and the Your land pin), never in a run.
    const inRealm = h.inRealm?.() ?? false;
    const home = inHomeGarden(inRealm, inOtherWorld());
    // Keep harvest as the pending step. Only redirect its instructions until a crop exists.
    const instruction = gardenInstruction(step?.id, v2EmptyGarden);
    const routeStep = instruction === step?.id ? step : guideV2Step('plant_turnip');
    const here = { onSquare, inRealm: home, inPark: h.roomKind() === 'lakeside', inBeach: h.room().id === SOUTH_BEACH_ROOM_ID, inCellar: h.roomKind() === 'cellar', inTavern: inTavernRoom };
    const there = h.runOn() !== null ? null : seedTrip(instruction ?? null, v2HasTurnipSeed, here) ?? townSeedTrip(step, v2HasPotato, here) ?? travelGuide(routeStep ?? waitStep, here, h.oneWorld ?? false);
    // TESTER 19 DEC R3 M2: the 'square' step ("Tap Worlds, then the castle square") pulses the Castle Square pin and its Go there off the square too.
    const squarePin = step?.id === 'square' && !onSquare && h.runOn() === null ? 'square' : null;
    setGuidePin(there?.pin ?? squarePin);
    // LAND MARKS: on the land the realm marks the step's block, drop or plant itself (realm/guideMarkPlan.ts), only for a step that can be done now.
    const cookPh = step?.id === 'cook' ? cookPhase(v2Cooks, Date.now(), v2Dish) : null;
    const garden = cookPh === 'start' && v2Garden && h.runOn() === null ? cookGardenHint(cookPh, v2Garden, h.roomKind() === 'shop' && !!h.landDoorSpot?.(), home, v2TurnipAt !== null && v2TurnipAt > Date.now() ? brewClock(v2TurnipAt - Date.now()) : null) : null;
    const landStep = garden ? (v2Garden === 'plant' ? 'plant_turnip' : 'harvest_turnip') : instruction;
    const onLand = step && home && h.runOn() === null && panels.open === null && !h.menuOpen() && guideV2CanDoNow(v2, step.id);
    const seeds = onLand && landStep === 'plant_turnip' ? h.turnipBag?.() : null;
    const slot = seeds && !seeds.open && !seeds.held ? ui.querySelector<HTMLElement>('.hotbar-slot[data-tip-item="turnip_seed"]') : null;
    const cell = seeds?.open && !seeds.held ? ui.querySelector<HTMLElement>('.inv3d-grid .inv3d-cell[data-id="turnip_seed"]') : null;
    const seedHint = seeds ? turnipPrompt(seeds, !!slot?.getClientRects().length, !cell) : null;
    const seedButton = seedHint?.aim === 'bag' ? ui.querySelector<HTMLElement>('.hotbar-bag')
      : seedHint?.aim === 'search' ? ui.querySelector<HTMLElement>('.inv3d-find')
      : seedHint?.aim === 'slot' ? slot : seedHint?.aim === 'cell' ? cell : null;
    setGuideLandStep(onLand && !seedHint ? landStep ?? null : null, seeds ? seeds.count > 0 : v2HasSeed);
    // LS3 (live smoke 8 Dec): until the first guest orders, the pour step says to wait and pins nothing (the pinned tap stand opened the
    // Taps panel). The tavern view is read twice a second while the pour step shows in the tavern.
    const inTavernNow = h.roomKind() === 'shop' && !inRealm && h.runOn() === null;
    if (step?.id === 'pour' && inTavernNow && now - fgAt > 500) {
      fgAt = now;
      void api.getTavern().then((t) => (fgView = t));
    }
    const fgWait = firstGuestHint(step?.id ?? null, inTavernNow, fgView);
    // TURN STEP (owner 13 Dec): right after the walk the guide asks for a real turn of the view (about 30 degrees, any way: twist, right-
    // drag, Z / C). It never blocks: it gives way (skipped, no gift) when a guest waits, away from the tavern, or after GUIDE_TURN_LAPSE_MS.
    // 27 DEC: the step comes after the first brew (the garden door is in the back wall). Who turned the view before that knows how: it counts.
    const turning = v2On() && !guideV2Resolved(v2, GUIDE_TURN_STEP) && step?.id === GUIDE_TURN_STEP;
    if (v2On() && !guideV2Resolved(v2, GUIDE_TURN_STEP)) {
      const yaw = h.yaw?.();
      if (yaw !== undefined) {
        if (turnYaw !== null) turnAcc = turnAdd(turnAcc, turnYaw, yaw);
        turnYaw = yaw;
      }
      const guestWaiting = ui.querySelector('.orders-strip:not([hidden]) .orders-chip') !== null;
      // FIRST HOUR 18 DEC (tester: 'Twist to turn' on the pill while 'Hold anywhere to pour' was the thing to do): once the player
      // serves (an order chip past 'waiting': queued, pouring or ready) the turn step gives way at once, like away from the tavern.
      const serving = ui.querySelector('.orders-strip:not([hidden]) .orders-chip:not([data-state="waiting"])') !== null;
      if (turnedEnough(turnAcc)) v2Event('view_turned');
      else if (turnStepLapses(v2, { shownMs: turnShownMs, guestWaiting, away: !inTavernNow || serving })) v2Set(skipTurnStep(v2), 0);
    } else {
      turnYaw = null;
      turnAcc = 0;
      turnShownMs = 0;
    }
    // TUTORIAL 10 DEC (guideFocus.ts): one thing to press. A waiting learning order card wins over a later tavern step; the decorate
    // step with the wall piece already in the bag teaches the bag (tap the piece, then Place).
    // T13B-1: the decorate step's sub-state (buy / bag / close Build / tap a wall / press Place); a ghost being placed wins over SERVE FIRST
    // (the order cards hide in build mode, so "Serve your waiting guests" would point at nothing); T13B-4: so does an open panel (its marks lead).
    const ghost = h.placing?.() ?? null;
    const decPh = step?.id === 'decorate' ? decoratePhase({ bagHasWallPiece: v2BagWall, buildOn: h.buildOn(), placing: ghost ? { wall: getFurnitureType(ghost.typeId).wall === true, valid: ghost.valid } : null }) : null;
    // FIRST HOUR 18 DEC: a step that leads out of the tavern also waits while a guest's drink can be poured now (guideFocus.ts).
    const leaveWait = serveBeforeLeaving(step?.id ?? null, inTavernNow, v2Servable);
    // 18E-3: a waiting card counts only when it can be served now (its drink on a tap / dish in the hatch, or a mug already in hand): two
    // 'Root ale' cards over a dry tap held "Serve guests" on the card while the brew step was the real next thing.
    const inHand = ui.querySelector('.orders-strip:not([hidden]) .orders-chip:is([data-state="ready"], [data-state="pouring"], [data-state="queued"])') !== null;
    // ONE STEP AT A TIME 23 DEC: with the dish or the mugs in hand that step is finished first, unless a mug is poured or a guest is leaving.
    const finishFirst = goodsInHand(step?.id ?? null, cookPh) && !inHand && ui.querySelector('.orders-strip:not([hidden]) .orders-chip.urgent') === null;
    const cardWaiting = !finishFirst && pointCard() !== null && (v2ServeAny || inHand);
    const sf = serveFirstHeld(v2On() && !finishFirst && ghost === null && panels.open === null && (serveFirstNow(step?.id ?? null, inTavernNow, true) || leaveWait), cardWaiting || leaveWait, now, v2ServeFirstAt);
    v2ServeFirst = sf.on;
    v2ServeFirstAt = sf.lastAt;
    v2OrderLeads = v2On() && orderLeads({
      inTavern: inTavernNow, learnCard: ui.querySelector('.orders-strip.learn:not([hidden]) .orders-chip') !== null, servable: v2ServeAny, inHand,
      busy: finishFirst || ghost !== null || h.buildOn() || panels.open !== null,
    });
    v2Card.setQuiet(v2OrderLeads, deed.shown); // 28 DEC: on your land the deed card speaks first, then the next step
    // The travel line (garden door, square) would win over SERVE FIRST on the card: it waits while a guest can be served first.
    // 22 Dec THE WAY IN WORDS (square/townWay.ts): on the square the line names the fountain while it stands between you and your tavern.
    const travelLine = guideWay(there?.line ?? null, there?.pin ?? null, onSquare, { col: h.avatar().x, row: h.avatar().z });
    v2Card.setSquare(home && garden ? null : v2ServeFirst && leaveWait ? null : travelLine);
    // T13C-2: away from the tavern a piece waiting in the bag says go inside (it only goes up there).
    const decNow = !v2ServeFirst && decPh !== null && (ghost !== null || inTavernNow || decorateAway(decPh, inTavernNow)) ? decorateLine(decPh, inTavernNow || ghost !== null) : null;
    // OW-2: in the tavern the cook step names the press of its phase (Cook at the stove / it cooks, N s / take the dish / the hatch).
    // Collect can change the controls between inventory polls. The carry action
    // is authoritative while visible. A stale or pressed toast is never a target.
    const carry = cookPh && inTavernNow && !v2ServeFirst && (panels.open === 'cooking' || panels.open === null)
      ? ui.querySelector<HTMLElement>('.toast:not([hidden]):not(.fading) [data-guide-target="carry-hatch"]:not(:disabled)') : null;
    const carryButton = carry && carry.getClientRects().length && getComputedStyle(carry).visibility === 'visible' ? carry : null;
    const markStep = garden || instruction === 'plant_turnip' || (step?.id === 'square' && v2HasPotato) ? null : step?.id;
    const inPanel = seedButton ?? (v2On() && markStep && !v2ServeFirst ? carryButton ?? findPanelMark(markStep, !inTavernNow, cookPh) : null);
    const cookNow = seedHint ?? (!v2ServeFirst && cookPh !== null ? garden ?? (inTavernNow
      ? cookPress(cookPh, panels.open === 'cooking', !!carryButton, inPanel?.classList.contains('panel-close')) ?? cookLine(cookPh, v2Cooks, Date.now())
      : null) : null);
    // A2: the barrel step leads while the ale still brews only when nothing else is left: it says so (never a false "tap the barrel").
    const stillBrewing = !v2ServeFirst && barrelStep && wait !== null && !wait.ready;
    v2StepOn = guideBlocksNews(step !== null, stillBrewing, v2OrderLeads);
    const upstairs = !inRealm && h.runOn() === null && h.roomKind() === 'cellar' ? cellarReturn(h.room(), step?.id) : null;
    // SPEELTEST 25 DEC: 'Tap the cold hearth' in your own room, where there is none.
    const elsewhere = !there && !upstairs && !inRealm && !onSquare && h.runOn() === null && !roaming() && h.roomKind() !== 'shop' && step?.target.kind === 'building' && step.target.building === 'tavern';
    // The restock step names its own press, also once its lesson is done (the card would show the next step of the path).
    const restockLine = restock && step?.id === restock ? step.text : null;
    const chip = v2ServeFirst || (step?.id === 'pour' && inTavernNow)
      ? pointCard() ?? ui.querySelector<HTMLElement>('.orders-strip:not([hidden]) .orders-chip') : null;
    const order = chip ? orderPrompt(isDrinkId(chip.dataset.item ?? ''), chip.dataset.guideAction, autoCarryOn(pageSearch(), loadPrefs(v2Store).autoCarry)) : null;
    // FIRST MINUTES 20 DEC: ONE sentence for the card and the pill (the brew wait keeps its clock in the sentence).
    const stocked = step?.id === 'square' && inTavernNow && v2HasPotato;
    const guidePrompt = upstairs ? { line: 'Take the stairs back to the tavern', hint: UPSTAIRS_HINT }
      : elsewhere ? { line: BACK_TO_TAVERN_LINE, hint: BACK_TO_TAVERN_HINT }
      : fgWait ?? order ?? (decNow && decPh ? { line: decNow.line, hint: decorateHint(decPh, inTavernNow || ghost !== null) }
      : stillBrewing ? { line: BREW_STILL_LINE + ': ' + wait.clock, hint: 'Tap the barrel when the ale is ready.' }
      : harvestWaits ? { line: cropGrowingLine(brewClock(cropLeft)), hint: 'Press Harvest once the crop is ripe.' }
      : restockLine ? { line: restockLine, hint: step?.hint }
      : stocked ? { line: TOWN_DOOR_STOCKED_LINE.text, hint: TOWN_DOOR_STOCKED_LINE.hint }
      : cookNow ? { line: cookNow.line, hint: seedHint?.aim === 'none' ? NO_SEEDS_HINT : step?.id === 'cook' ? step.hint : null }
      : routeStep && routeStep !== step ? { line: routeStep.text, hint: routeStep.hint } : null);
    v2Card.setOverride(guidePrompt?.line ?? null, guidePrompt?.hint ?? null);
    // FIRST MINUTES 20 DEC: while the guide teaches a hands-on step here and now, chatter, banners and 'chatter' toasts wait (#ui.g2-teach:
    // regulars3d.ts, eventPennant3d.ts, ui/toastSource.ts).
    ui.classList.toggle('g2-teach', guideTeaching({
      on: v2On() && h.runOn() === null,
      stepId: step?.id ?? null,
      canDoNow: step !== null && guideV2CanDoNow(v2, step.id),
      waiting: stillBrewing || cookPh === 'cooking' || v2Garden === 'growing' || harvestWaits || fgWait !== null,
      travelling: there !== null || upstairs !== null,
      serving: v2ServeFirst || v2OrderLeads,
    }));
    // PANEL MARKS: inside the panel (or the bag drawer) the step opened, the control to press glows (guideGlow.css .g2-hl).
    if (inPanel !== panelDom) {
      panelDom?.classList.remove('g2-hl');
      inPanel?.classList.add('g2-hl');
      if (cell && inPanel === cell) cell.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      panelDom = inPanel;
    }
    if (v2On()) {
      const at = squarePointerAt(there, h.menuOpen() ? 'menu' : panels.open);
      // TOWN MAP slice 1: on the square Worlds opens the town map; the pointer then sits on its way out (the tavern door pin or the Travel map button).
      const leave = (): HTMLElement | null =>
        (there?.pin === 'tavern' ? document.querySelector<HTMLElement>('.town-map .tw-pin.pin-tavern') : null) ?? document.querySelector<HTMLElement>('.town-map .tw-travel');
      // OWNER 4 Dec: no frame laid over the button; the button ITSELF glows and pulses (class g2-glow), so it is clear where to press.
      const glowTarget =
        at === 'worlds' ? hudButtonEl('worlds') : at === 'pin' && there?.pin ? (document.querySelector<HTMLElement>(`.travel-map .tm-go[data-pin="${there.pin}"]:not([hidden])`) ?? document.querySelector<HTMLElement>(`.travel-map .tm-pin.pin-${there.pin}`)) : at === 'leave' ? leave() : null;
      if (glowTarget !== glowDom) {
        glowDom?.classList.remove('g2-glow');
        glowTarget?.classList.add('g2-glow');
        glowDom = glowTarget;
      }
    }
    // In the realm the room behind it is not on screen: only a HUD button is marked here (the land's blocks: realm3d.ts through guideLand.ts).
    // Cold reader round 3: the wall step marks the Catalog (no wall piece yet) or the Bag, not the register (decorateTarget.ts).
    const own = garden ? LAND_DOOR_TARGET : cookTarget(step?.id ?? null, step?.target ?? null, v2Dish);
    const inTavernDeco = inTavernNow || ghost !== null;
    const target = fgWait || carryButton || v2ServeFirst || v2OrderLeads || step?.id === GUIDE_TURN_STEP ? null : (there?.target ?? decorateTarget(step?.id ?? null, own, decPh ?? 'buy', inTavernDeco) ?? waitStep?.target ?? (tour.stepHere === 'fishing' ? guideV2Step('fishing')!.target : null));
    // SPEELTEST 25 DEC: the mark stood round nothing when the player had turned the view: the hearth's wall was cut away. The view turns back
    // to it once when the step starts, and once more when the player is stuck.
    if (step?.id === GUIDE_HEARTH_STEP && hearthSpot() && !covered && !talk.talking && !h.walking() && pressAt === 0) {
      const turn = stuck ? 2 : 1;
      const yaw = h.yaw?.() ?? 0;
      if (hearthTurn < turn) {
        hearthTurn = turn;
        if (!wallShows('left', Math.sin(yaw), Math.cos(yaw))) {
          h.homeView?.();
          peekV2 = PEEK_IDLE;
          peekZoomKey = null;
        }
      }
    }
    const spot = upstairs && panels.open === null ? upstairs : target && (!inRealm || target.kind === 'hudButton') && h.runOn() === null && panels.open === null ? findTarget(target, {
      room: h.room(), items: h.roomItems(), avatar: h.avatar(), lastPunched: v2Cell, itemTop: h.itemTop, landDoor: h.landDoorSpot?.() ?? null, hearth: hearthSpot(),
      brews: barrelStep || waitStep ? v2Brews : undefined,
      cooks: cookPh === 'cooking' || cookPh === 'ready' ? v2Cooks : undefined,
    }) : null;
    // One signal: while a control inside the bag drawer glows, the bag button under it does not.
    const dom = spot?.kind === 'dom' && panelDom === null ? spot.el : null;
    if (dom !== hlDom) {
      hlDom?.classList.remove('g2-hl');
      dom?.classList.add('g2-hl');
      hlDom = dom;
    }
    // WORLD MARKS: a station's guide mark is the family's pointer on the piece (it replaces the station's own mark); no 3D ring + arrow on top.
    const station = spot?.kind === 'world' && spot.uid !== undefined && guideStationClaimed() ? spot.uid : null;
    setGuideStation(station);
    // SERVE 17 DEC: the guide's world target for the tap priority (tapForgive3d.ts): a station wins a tap, the garden doorstep ring walks.
    const landDoorRing = target?.kind === 'cell' && LAND_DOOR_TARGET.kind === 'cell' && target.where === LAND_DOOR_TARGET.where;
    setGuideTarget(spot?.kind === 'world' && v2PointCard === null ? { x: spot.x, y: spot.y, z: spot.z, ...(spot.uid !== undefined ? { uid: spot.uid } : {}), ...(landDoorRing ? { door: true } : {}) } : null);
    if (spot?.kind !== 'world' || station !== null) hl.hide();
    else hl.place(spot.x, spot.y, spot.z, spot.box, 'frame' in spot ? spot.frame : undefined);
    // SQ2: also under the top bar or the bottom HUD band (guidePointer edgeOff), where the 3D mark is hidden by the HUD.
    // The tavern still claims an off-screen station. Use the edge arrow only if its own mark is hidden.
    const guideAction = !stillBrewing && cookPh !== 'cooking' && v2Garden !== 'growing' && fgWait === null;
    // PEEK ONCE (guidePeek.ts, owner bug 4 Dec): only an explicit step target may ease the view, once; the brew-wait barrel (a passive
    // ready mark, waitStep) never does, so a filled barrel or any ready station can no longer lock the camera.
    // VERIFY 20 DEC: while guests wait to be served first (the pill says 'Serve guests') nothing peeks: the garden door took the view and
    // left the avatar off screen with two guests waiting.
    // 27 DEC (play test: at every step for the land the view swung off to the garden door, away from the player): the door shows itself once a
    // visit; after that its arrow at the edge points the way.
    const explicit = v2ServeFirst || (landDoorRing && doorShown) ? null : (there?.target ?? decorateTarget(step?.id ?? null, own, decPh ?? 'buy', inTavernDeco) ?? null);
    const cardBottom = spot?.kind === 'world' && v2Card.isOpen ? v2Card.el.getBoundingClientRect().bottom : 0;
    // SERVE 17 DEC: the garden door may take the view on its own for its one peek (the avatar comes back by FREE LOOK's ease-back).
    // TESTER 19 DEC R3 M7: the garden door is a wide frame round its ring: it keeps DOOR_PEEK_PAD more from the side edges (it sat half off the right edge).
    // HUD 27 DEC: the hearth's mouth is a cell further than its ring, so it gets the same room.
    const pad = landDoorRing || step?.id === GUIDE_HEARTH_STEP ? DOOR_PEEK_PAD : 0;
    return {
      step, covered, turning, calm, guest, landDoorRing, inTavernNow,
      spot: spot?.kind === 'world' ? spot : null,
      landTarget: target === LAND_DOOR_TARGET,
      needsEdge: station === null || (guideAction && !placedMarkOf(markThing('item', station))),
      explicit: explicit !== null,
      // OW-2: each cook phase is a fresh peek (the dish turning ready brings the stove back into view once, then the hatch).
      peekKey: explicit ? `${step?.id ?? ''}:${cookPh ?? ''}:${JSON.stringify(explicit)}` : null,
      // The free part of the screen: its edges come from the page's layout, so they are read here and not every frame.
      free: spot?.kind === 'world' ? peekRect(cardBottom, pad) : null,
      size: { w: ui.clientWidth || innerWidth, h: ui.clientHeight || innerHeight },
      // A message with a button asks something here: the view stays.
      asks: ui.querySelector('.toast:not([hidden]) .toast-action') !== null,
      indoors: !inRealm && !onSquare && h.runOn() === null && !h.buildOn(),
      waiting: stillBrewing || cookPh === 'cooking' || v2Garden === 'growing' || harvestWaits || fgWait !== null,
    };
  };
  /** Every frame on the last look: the frog, the edge arrow and the view's one ease to the target. */
  const v2Follow = (now: number, seen: ReturnType<typeof v2Look>): void => {
    const { step, spot, landDoorRing, peekKey, free } = seen;
    // U15 THE GUIDE FROG (owner 18 Dec): stuck on a step with a thing to tap in this room for GUIDE_FROG_MS: the frog hops to it; it
    // hops away once the step moves on (the stuck clock resets) or the target goes. Rooms only (not the land, not a run).
    // STORY 23 DEC: while he talks he sits beside you; in chapter 1 he shows the thing at once; with nothing to show he sits by the hearth.
    const fire = storyOn ? hearthSpot() : null;
    const frogMs = storyOn && step && FROG_AT_ONCE.includes(step.id) ? 0 : GUIDE_FROG_MS;
    const frogTo = talkAt ?? tourAt ?? (spot && !tour.along && v2StuckMs >= frogMs ? { x: spot.x, z: spot.z } : null);
    frog.update(now, frogTo, h.avatar(), h.avatar().y ?? 0, seen.indoors && !frogBehind(), seen.waiting, fire ? { x: fire.x + 1, z: fire.z + 1.5 } : null, frogCrowded);
    if (!spot || !free) return;
    const s = h.toScreen(top.set(spot.x, spot.y + 0.6, spot.z));
    if (seen.needsEdge && edgeOff(s, seen.size.w, seen.size.h)) {
      v2Edge = { x: s.x, y: s.y };
      v2EdgeLand = seen.landTarget;
    }
    // Keep the marks, but never pan against the bag lift or spend a station's peek while it is covered.
    if (h.bagOwnsView()) {
      v2At = now;
      return;
    }
    if (seen.explicit && step && HOLD_VIEW_STEPS.includes(step.id)) h.holdZoom?.();
    const me = avatarScreen();
    const { dx, dy } = peekShift(s, me, free, !landDoorRing);
    // The player asked for it (a tap on the edge arrow): the view goes to the target, whoever else leaves the screen.
    if (now < v2LookUntil && !h.walking() && pressAt === 0) {
      const to = peekShift(s, me, free, false);
      const share = peekEase(now - v2At, PEEK_RATE);
      if (Math.abs(to.dx) + Math.abs(to.dy) > 1) h.nudge(to.dx * share, to.dy * share);
      else v2LookUntil = 0;
      v2At = now;
      return;
    }
    v2LookUntil = 0;
    // R2-2: a tavern station that cannot share the view with the avatar (the barrel at 360 after the first serve) zooms out ONCE per
    // peek key so both fit; the shift below then frames them as the zoom eases in (guidePeek.ts peekZoom).
    // CAM 13 DEC: the one second peek of a key (target fully off screen after a walk) may zoom once more too.
    const zoomKey = peekKey === null ? null : `${peekKey}#${peekV2.key === peekKey && (peekV2.done || peekV2.again === true) ? 2 : 1}`;
    const zoomF = seen.inTavernNow && zoomKey !== null && peekZoomKey !== zoomKey && h.zoomOut ? (landDoorRing ? peekZoomDoor : peekZoom)(s, me, free) : 1;
    // CAM 13 DEC: a target already in view (no shift, no zoom) does not use up its one peek (guidePeek.ts peekStep `needed`).
    const offScreen = s.x < 0 || s.y < 0 || s.x > innerWidth || s.y > innerHeight;
    const pk = peekStep(peekV2, peekKey, now, h.walking() || pressAt > 0 || seen.asks, zoomF < 1 || Math.abs(dx) + Math.abs(dy) > 1, offScreen && v2Walked);
    peekV2 = pk.state;
    if (landDoorRing && pk.state.done && !doorShown) {
      doorShown = true;
      pace.hurry(); // from the next frame on the door is no target of its own any more
    }
    // The second peek is for a walk that carried the target off the screen, not for the zoom that went home after the first.
    v2Walked = h.walking() || (v2Walked && !pk.allow);
    if (!pk.allow) {
      v2At = now;
      return;
    }
    if (zoomF < 1 && h.zoomOut) {
      peekZoomKey = zoomKey;
      h.zoomOut(zoomF);
    }
    // R3-5: the frame time can be EARLIER than v2At (performance.now() at setup): peekEase clamps, a negative step flung the view away.
    const k = peekEase(now - v2At, PEEK_RATE);
    if (Math.abs(dx) + Math.abs(dy) > 1) h.nudge(dx * k, dy * k);
    v2At = now;
  };
  let v2At = performance.now();
  /** TURN STEP: the last yaw seen, how far the view turned in all, and the played time the step has been on the card. */
  let turnYaw: number | null = null;
  let turnAcc = 0;
  let turnShownMs = 0;
  /** The hearth step turned the view back to the hearth: 1 = at its start, 2 = also when the player was stuck. */
  let hearthTurn = 0;
  /** The view went to the garden door already. */
  let doorShown = false;
  /** R2-2: the peek key that already had its zoom-out (one per target). */
  let peekZoomKey: string | null = null;
  /** The avatar walked since the last peek. */
  let v2Walked = false;
  let v2StuckKey = '';
  let v2StuckMs = 0;
  /** TESTER 22 DEC #5: a guide step is on the card this frame (false between steps, a brew wait): New cards wait for it. */
  let v2StepOn = false;
  let v2StuckLast = performance.now();
  v2Card.update(v2, null);

  void refreshQuests();
  void refreshHint();
  const questsDue = everyMs(5000, performance.now());
  const levelDue = everyMs(300, performance.now());
  // STAGED DISCOVERY (game/staging3d.ts): hides the Menu tiles of things not open yet; a New card only when the guide is done and nothing is open.
  /** TESTER 22 DEC #5: the staged place on screen now; being there means no New card for it later. */
  const stagePlaceNow = (): StageId | null => {
    const run = h.runOn();
    if (run) return run;
    if (h.inRealm?.()) return 'land';
    const id = h.room().id;
    if (id === CASTLE_ROOM_ID) return 'castle';
    if (id === CARNIVAL_ROOM_ID) return 'carnival';
    const kind = h.roomKind();
    return kind === 'lakeside' ? 'lake' : kind === 'cellar' ? 'cellar' : null;
  };
  // FH-B: the guide's land chapter teaches the land itself: no "Your land" New card while it runs or once its land_walk step was done.
  // The square's name offer (online/watchOffer3d.ts) holds a New card too: one card at a time, both ways.
  const staging = setupStaging3d({ api, ui, store: v2Store, harvested: () => v2.done.includes('harvest_land'), busy: () => talk.talking || panels.open !== null || h.menuOpen() || h.runOn() !== null || h.fishing?.() === true || deed.shown || ui.querySelector('.wo3d-offer') !== null, chestDue: () => h.chestDue?.() === true, guideOn: () => v2On() || endAt !== null, guideStepAgeMs: () => v2StuckMs, guideStepActive: () => v2StepOn, placeNow: stagePlaceNow, inTavern: () => h.roomKind() === 'shop' && !h.inRealm?.() && h.runOn() === null, worldsShown: () => !ui.classList.contains('g2-hide-worlds'), taught: () => guideTaught(v2) }); // T14-3
  /**
   * One step of the guides, called by the one frame loop (core/frameLoop3d.ts) every frame, also during a run (code health 8: was two
   * permanent requestAnimationFrame loops and three setIntervals): the pointer + peek, the V2 mark, the polls at 250 / 400 / 5000 ms.
   */
  const markOwnRoom = ownRoomMark(v2Store);
  const markBeach = beachMark(v2Store);
  const tick = (now: number): void => {
    frame(now);
    markOwnRoom(h.room().id, player?.hotelRoomId);
    markBeach(h.room().id === SOUTH_BEACH_ROOM_ID);
    v2Frame(now);
    guideEndFrame(now);
    tourFrame(now);
    staging.tick(now);
    if (notice && (performance.now() >= notice.until || notice.place !== placeKey() || !canShowMix())) clearMix();
    if (pollDue(now)) void poll();
    if (pollV2Due(now)) void pollV2().finally(pace.hurry);
    if (questsDue(now)) void refreshQuests();
    if (levelDue(now)) {
      if (levelNews) tellLevel();
      else if (ui.classList.contains('level-news') && ui.querySelector('.toast:not([hidden])') === null) ui.classList.remove('level-news');
    }
  };
  /** CS3: The Square Anvil on the castle square opens the same Workshop panel on its Forge tab (same rules and fees). */
  const openForge = (): void => {
    workshop.setTab('forge');
    panels.show('workshop');
  };
  window.addEventListener('forge-open', openForge); // T13B-7: Try next's tool goal (tryNext3d.ts)
  const warnLowAle = (line: string): boolean => {
    if (!storyOn || talk.talking || talk.beat || !v2.done.includes('load_tap') || endAt !== null ||
      h.inRealm?.() || !v2Seen?.calm || v2Seen.guest || h.chestDue?.() || ui.querySelector('.stage3d:not([hidden])')) return false;
    talk.chat([line]);
    return true;
  };
  return { onPlayer, storyTap, warnLowAle, guide, guideOn: v2On, refreshHint, tick, openForge, steps: FIRST_TEN_STEPS.length };
}

export type Progress3d = ReturnType<typeof setupProgress3d>;
