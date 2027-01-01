// 3D tavern life: the tavern loop on the real GameAPI, like client/src/game/tavernLife.ts for 2D. Guests come from the shop clock
// (LocalGameAPI.startClock), every action is an API call (serveGuest, pourHeld, carryHeld, startBrew/collectBrew, startCook/collectCook,
// loadTap, addToStash...), and the view draws what comes back and what the tavern events say. A tap in the room goes through tap().
import * as THREE from 'three';
import { perfectPour } from '../../api/tablePayment.ts';
import { ticketLine } from '../../api/midwinterServe.ts';
import { tableStops } from '../../api/tableStops.ts';
import { queueMaxOf, showTray } from './pitcher3d.ts';
import { ORDERS_LEARN_RENOWN } from '../../ui/ordersStripLogic.ts';
import { RAMP_START_TOAST } from './renownText.ts';
import {
  NO_GUEST, stoveBatchMaxOf, tapFor, trayFull, tapCards, tapOf, OVEN_UID, BARREL_REACH_PX, barrels, stoves, type DrinkId, type FoodId, type CropId, bagDishes, brewOf, brewReady, cookOf, cookReady, getFurnitureType, getMaterialType, machineState, guestPatience, guestsTrayCanServe, SERVE_QUEUE_MAX, STOVE_REACH_PX,
  standPointFor, tapCapOf, stashPieces, stashPoint, houseGlance, innDoorSpots, supplyGoal, supplyHint, isRestock, LANTERN_EYE_BUTTON_ENABLED, GEMS_GAIN_ID, isDrinkId, isFoodId, firstGuestsPatient, secondTableOpen, tavernSeats, kitchenZone, type FurnitureItem, type GameAPI, type MaterialId, type MenuRowView, type Point, type Room,
  paletteColor, type SeasonLook,
  BAR_PATIENCE_WARN_MS,
} from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast, ToastAction } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { hatchStocked } from './hatchStocked.ts';
import { catchSupper } from '../game/catchSupper.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { tapFill } from './tapCarry.ts';
import { tapSide } from './tapSide.ts';
import { plateSpot, carryFill } from './hatchCarry.ts';
import { servePlate } from './servePlate.ts';
import { cookTimeText } from '../../ui/cookingPanel.ts';
import { brewFoam, brewKnock } from './brewBubbles.ts';
import { busyBarrel, busyStove, type BusyMachine } from './busyVisit.ts';
import { cookWalk } from './cookWalk.ts';
import { brewWalk } from './brewWalk.ts';
import { tapBrew } from './tapBrew.ts';
import { favouriteStop } from './prepareFavourite.ts';
import { warmRecipe, warmTaskOpen } from './warmRecipe.ts';
import { carryMenuAction } from './carryMenu.ts';
import { quickRefill } from './quickRefill.ts';
import { hatchSupper, type DrySlot } from './hatchSupper.ts';
import { prepWork } from './prepWork.ts';
import { YAW } from '../core/facing.ts';
import { haptic } from '../core/haptics3d.ts';
import type { Particles3d } from '../core/particles3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { BLOCKY } from '../people/blocky/proportions.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { BarLooks3d } from './barLooks3d.ts';
import { TableCandles3d } from './tableCandles3d.ts';
import { FeastCandles3d } from './feastCandles3d.ts';
import { seasonWatch } from '../game/seasonWatch.ts';
import { TavernMoments3d } from './moments3d.ts';
import { CUE_WORD } from '../core/nearCue.ts';
import { guestAction, seatHeight, wantedItem } from './guestPose.ts';
import { isThrone, throneDip, throneWatchers } from './throneSeat.ts';
import { stationRings } from './stationTimer.ts';
import { stageOpen } from '../game/stageStore.ts';
import { plantingLine } from '../game/supplyHint3d.ts';
import { CELLAR_MARK, tavernMarks } from './tavernMarks.ts';
import { claimGuideStation, guideStation } from '../core/worldMarkStore.ts';
import { MARK_NEAR_PX } from '../core/worldMarks.ts';
import { WorldMarks3d, type MarkSpot } from '../core/worldMarks3d.ts';
import { catchInSight } from './catchGlance.ts';
import { GuestViews3d, tableMapSpot } from './guests3d.ts';
import { guestLook3dOf } from './regularLook3d.ts';
import { LivingTables3d } from './livingTables3d.ts';
import { setupCasks3d } from './casks3d.ts';
import { setupWishGroup3d } from './wishGroup3d.ts';
import { createPour3d } from './pour3d.ts';
import { TAP } from '../models/stations.ts';
import { LINEN } from '../people/look3d.ts';
import type { CloseLook3d } from './closeLook3d.ts';
import { PourScene3d } from './pourScene3d.ts';
import { drawnWorld } from '../drawn/scene.ts';
import { outsideNow } from '../game/outsideNow.ts';
import { setupChop3d } from './chop3d.ts';
import { setupStir3d } from './stir3d.ts';
import { setupChain3d } from './chain3d.ts';
import { setupLarder3d } from './larder3d.ts';
import { ingredientHint } from './kitchenText.ts';
import { PayNoteMemo } from './payNote3d.ts';
import { TavernFx3d } from './tavernFx3d.ts';
import { setupTideChime } from './tideChime3d.ts';
import { serviceTags } from './tavernLooks.ts';
import { createTavernPanels } from './tavernPanels.ts';
import { createTavernStore } from './tavernStore.ts';
import { setupNight3d } from './night3d.ts';
import { setupRenown3d } from './renown3d.ts';
import { cheerLift } from './cheerLift.ts';
import { setupHouseCheer3d } from './houseCheer3d.ts';
import { setupQuietJobs3d } from './quietJobs3d.ts';
import { setupTidy3d } from './tidy3d.ts';
import { setupGifts3d } from './gifts3d.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import { setupSignature3d } from './signature3d.ts';
import { setupCommissions3d } from './commissions3d.ts';
import { groupMenu } from './menuGroups3d.ts';
import { setupCravings3d } from './cravings3d.ts';
import { setupWallCalendar3d } from './wallCalendar3d.ts';
import { messAnchor, setupLanternEye3d } from './lanternEye3d.ts';
import { registerMinigame } from '../carnival/minigameBus.ts';
import { setupBarrelBowling3d } from './barrelBowling3d.ts';
import { setupBard3d } from './bard3d.ts';
import { setupBardBeat3d } from './bardBeat3d.ts';
import { setupMugTower3d } from './mugTower3d.ts';
import { setupBests3d } from './bests3d.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { setupClaw3d } from './claw3d.ts';
import { collectGuard } from './collectGuard.ts';
import { setupOnTheHouse3d } from './onTheHouse3d.ts';
import { setupRiddle3d } from './riddle3d.ts';
import { setupRegulars3d } from './regulars3d.ts';
import { setupVisitors3d } from './visitors3d.ts';
import { moneyFly } from '../fx/moneyFly3d.ts';
import { loadPrefs } from '../../api/prefs.ts';
import { flyCarryArc } from './carryArc3d.ts';
import { autoCarryOn, autoCarryTarget, createDeliveries, secondStopHint } from './serveLoop.ts';
import { createPresence } from './presence.ts';
import { pourArrived } from './pourArrive.ts';
import { reducedMotion, U } from '../kit.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { setupGuestNotice3d } from './guestNotice3d.ts';
import { mockOf } from './kitchenMock.ts';
import { KitchenMock3d } from './kitchenMock3d.ts';

/** 2.26 EUI9: the pay chip starts at this height over the table spot (world units) once the rising gems are up (ms). */
/** How long the doll's hands are at the food counter for one dish (ms). */
const PUT_MS = 520;
const PAY_CHIP_Y = 1.4;
/** G4: the paid gems vanish at your chest (world units above the floor). */
const PAY_TO_Y = 0.8;
const PAY_CHIP_DELAY_MS = 420;
/** SERVING LOOP 4 DEC: the gold flecks of a perfect pour (butter, candle, cream) and the height of the served foam puff (world units). */
const SERVED_FOAM_Y = 0.95;
/** The round head of the cellar door (world units above the floor). */
const CELLAR_DOOR_TOP = 2.2;
/** The tap stand's height (models/tavernCraft.ts tapStand): the pour glass stands on its foot. */
const TAP_STAND_H = 0.64;
/** Standing this near (px) to a stand's middle, a press on its tap pours at once (the press never walks). */
const AT_TAP_PX = 72;
const [LEVER, SIDE] = [new THREE.Vector3(), new THREE.Vector3()];
/** TAVERN 10 DEC: how high over the table the toasting mugs meet (world units). */
const TOAST_MEET_Y = 1.35;
/** MIDWINTER FEAST: how near (px) you stand to toast a table, and how long the mugs stay up (ms; one toast pose is 1.6 s). */
const FEAST_REACH_PX = 72;
const FEAST_TOAST_MS = 1600;
/** TAVERN 10 DEC: how often (s) the kitchen tells the sound what it does (a cooking stove sizzles, a working barrel bubbles). */
const KITCHEN_SOUND_S = 1;

export interface TavernLifeHooks {
  api: GameAPI;
  scene: THREE.Scene;
  /** AF2 particle kit: steam over stoves and the hatch, tap drips and foam. Optional (no particles without it). */
  particles?: Particles3d;
  ui: HTMLElement;
  room: RoomView3d;
  me: OwnAvatar3d;
  toast: Toast;
  /** Screen spot (CSS px) of a world point. */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** Gold (and anything else on the HUD) changed. */
  onPlayer(gold: number): void;
  /** The page's one set of panels. */
  panels: Panels;
  /** The page's gain popups (a guest's payment shows "+N gems" like any other gain). */
  popups: GainPopups;
  /** The bag changed outside the store's own refresh (cask mugs in or out): the hotbar and bag redraw. Optional. */
  bagChanged?(): void;
  /** D-TR9: the lantern button goes beside the OPEN sign. Optional. */
  addSignButton?(b: HTMLElement): void;
  /** K1 slice 3: the time left of a tavern night under the OPEN sign (null = none). Optional. */
  nightChip?(leftMs: number | null, lastRound: boolean, rush?: string | null): void;
  /** The device storage (prefs): the Mug Tower best is kept there. Without it the best lasts for the session only. */
  storage?: SaveStorage;
  /** V8: the shared opening of pouches and chests (fx/surpriseOpen3d.ts). */
  surprise?(r: OpenRequest): void;
  /** 2.19 chat drawer: a guest near the avatar said a line (talk), or the waiter (you) called one. Optional. */
  said?(text: string, who: 'guest' | 'you'): void;
}

/** A guest's talk reaches the chat log within this distance of the avatar (world px, about 8 cells). */
const TALK_NEAR_PX = 256;

export async function setupTavernLife3d(h: TavernLifeHooks) {
  const { api, me, room, toast } = h;
  // T14-2 (tester 14 Dec: the tavern ran dry at the end of the first hour and nothing said where turnips and potatoes come from).
  const TRY_NEXT_ACTION = { label: 'Try next', run: () => window.dispatchEvent(new CustomEvent('trynext-open')) };
  /** The out-of-supply line (shared supplyHint.ts) when the crops are gone (buy / plant / grow), '' = said elsewhere, else null. */
  async function supplyLine(): Promise<string | null> {
    try {
      const [p, tv, menuRows] = await Promise.all([api.getPlayer(), api.getTavern(), api.getMenu()]);
      const base = supplyHint({ materials: p.materials, tavern: tv, menuRows, landOpen: stageOpen('land'), who: p });
      const hint = base?.kind === 'grow' ? plantingLine(base, p.materials, Object.values((await api.getRealm(0)).realm.plants)) : base;
      if ((isRestock(hint) || hint?.kind === 'menu') && tv.open !== false) return ''; // the line at the top says it (game/supplyHint3d.ts)
      return hint !== null && (hint.kind === 'buy' || hint.kind === 'plant' || hint.kind === 'grow') ? `${hint.line}.` : null;
    } catch {
      return null;
    }
  }
  /** A dry tap: null while the bag still holds that drink or a brew can start / is on its way; else the next brew's shortfall title. */
  async function dryTapLine(drink: string): Promise<string | null> {
    try {
      const [p, tv] = await Promise.all([api.getPlayer(), api.getTavern()]);
      if ((p.materials[drink as keyof typeof p.materials] ?? 0) > 0 || tv.brews.length > 0) return null;
      const goal = supplyGoal(p.materials, stageOpen('land'), p);
      return goal === null ? null : `${goal.title}: see Try next.`;
    } catch {
      return null;
    }
  }
  let kitchenSoundAt = -Infinity;
  const store = await createTavernStore(api);
  const guests = new GuestViews3d(h.scene);
  // KITCHEN 15 DEC: the box mock of the apart kitchen layout, only with ?kitmock on the dev server / a local host (look only).
  const kitWord = new URLSearchParams(pageSearch()).get('kitmock');
  const kitLayout = mockOf(kitWord);
  const kitMock = kitLayout ? new KitchenMock3d(h.scene, room, kitLayout, () => [me.c.root]) : null;
  const tables = new LivingTables3d(h.scene, room);
  // TAVERN 10 DEC TABLE LIFE (tableLife.ts): a toast lifts the table's mug into the hand; where mugs meet they clink, foam flies, and the
  // whole room's toast round spills more ale and cheers. Looks and sound only.
  guests.onToastHold = (id, up) => tables.lift(id, up);
  guests.onClink = (x, y, n, round) => {
    audio3d.toast(n, round);
    h.particles?.burst('foam', x / U, TOAST_MEET_Y, y / U, 3 + n);
    if (round) h.particles?.burst('foam', x / U, TOAST_MEET_Y + 0.12, y / U, 6 + n * 2); // 28 Dec: ale splashes over, no confetti
  };
  const payNotes = new PayNoteMemo();
  guests.recordNear = (from, yaw) => catchInSight(from, yaw, room.items, uid => !!room.model(uid)?.visible);
  guests.mapSpot = (group) => tableMapSpot(group, room.room, room.items, store.view.mess);
  guests.seatY = (uid) => seatHeight(room.items.find((i) => i.uid === uid)?.typeId);
  const fx = new TavernFx3d(h.scene, room, h.particles);
  const tideChime = setupTideChime(h);
  const roomNow = (): Room => room.room;
  // WORLD MARK FAMILY (owner 4 Dec): ONE small mark per thing (station timers, tap dots, guest orders, the guide's station mark).
  const marks = new WorldMarks3d(h.ui, h.toScreen);
  claimGuideStation(room.room.kind === 'shop');
  // Station status stays above the furniture, with no duplicate screen-edge icons.
  /** Where each marked piece's top is (world units) and where it stands (world px); cleared when the items move. */
  const markTops = new Map<number, { top: THREE.Vector3; x: number; y: number } | null>();
  const markTop = (uid: number) => {
    if (uid === OVEN_UID) return chain.ovenTop();
    let at = markTops.get(uid);
    if (at === undefined) {
      const item = room.items.find((i) => i.uid === uid);
      const top = item ? room.topOf(uid) : null;
      at = item && top ? { top, x: item.x, y: item.y } : null;
      markTops.set(uid, at);
    }
    return at;
  };
  let lastTags: ReturnType<typeof serviceTags> = [];
  let ripe: ReturnType<typeof houseGlance>['ripe'][number] | null = null;
  /** Over the cellar door of this room (null = no cellar door here). */
  const cellarDoorTop = (): THREE.Vector3 | null => {
    const d = innDoorSpots(room.room).find((s) => s.id === 'tavern_to_cellar')?.doorway;
    return d ? new THREE.Vector3((d.x + d.w / 2) / U, CELLAR_DOOR_TOP, (d.y + d.h) / U) : null;
  };
  let tapStands: number[] = [];
  const readPrep = () => prepWork(roomNow(), room.items, store.skills, store.view.cooks, Date.now());
  let prep: ReturnType<typeof prepWork>;
  const guestSpot = new THREE.Vector3();
  const spots: MarkSpot[] = [];
  /** Every frame: the tavern's marks as data (tavernMarks.ts, one per thing) at their things. */
  const drawMarks = (): void => {
    const view = store.view;
    const pouringAt = pour.state?.standUid ?? null;
    const near = (uid: number): boolean => {
      if (uid === pouringAt) return true;
      const at = markTop(uid);
      return !!at && Math.hypot(at.x - me.pos.x, at.y - me.pos.y) <= MARK_NEAR_PX;
    };
    const can = panels.readyGuests;
    const orders = [];
    for (const g of view.guests) {
      // LOOK 21 DEC: while the pour gauge is up, the guest you pour for loses the mark (the gauge is the signal).
      if (pour.state && g.id === panels.nextGuestId) continue;
      const item = wantedItem(g);
      if (item) orders.push({ guestId: g.id, item, served: can.includes(g.id), patience: guestPatience(g), distance: Math.hypot(g.x - me.pos.x, g.y - me.pos.y) });
    }
    // Give the nearest guest first choice of space beside the player, regardless of arrival order.
    if (orders.length > 1) orders.sort((a, b) => a.distance - b.distance || a.guestId - b.guestId);
    const list = tavernMarks({ rings: stationRings(view, Date.now(), store.skills), tags: lastTags, taps: view.taps, tapStands, near, orders, guideUid: guideStation(), ripe });
    for (const [uid, link] of prep) {
      if (link.mark && (near(uid) || near(link.stove.uid)) && guideStation() !== uid) list.push(link.mark);
    }
    spots.length = 0;
    for (const mark of list) {
      if (mark.thing === CELLAR_MARK) {
        const top = cellarDoorTop();
        if (top) spots.push({ mark, top, distPx: null });
        continue;
      }
      const id = Number(mark.thing.slice(mark.thing.indexOf(':') + 1));
      if (mark.thing.startsWith('guest:')) {
        if (id === panels.nextGuestId && mark.served) {
          mark.next = true;
          mark.label = `Next · ${mark.label}`;
        }
        const top = guests.markSpot(id, guestSpot);
        if (top) spots.push({ mark, top: top.clone(), distPx: null });
        continue;
      }
      if (id === stir.uid) continue; // STIR THE PAN: the spoon stands in for this stove's ring
      const at = markTop(id);
      if (at) spots.push({ mark, top: at.top, distPx: Math.hypot(at.x - me.pos.x, at.y - me.pos.y) });
    }
    const noteMark = wish.mark();
    if (noteMark) spots.push({ ...noteMark, distPx: null });
    if (!orders.length) return marks.frame(spots, innerWidth, innerHeight);
    // Measure the head in CSS pixels at the current zoom, including the staff step.
    const { x, z } = me.c.root.position;
    const y = me.c.headTopY();
    const crown = h.toScreen(guestSpot.set(x, y, z));
    const chin = h.toScreen(guestSpot.set(x, y - BLOCKY.headH, z));
    const radius = (chin.y - crown.y) * Math.hypot(BLOCKY.headW, BLOCKY.headD) / (2 * BLOCKY.headH);
    marks.frame(spots, innerWidth, innerHeight, { x: crown.x, y: (crown.y + chin.y) / 2, radius });
  };
  const barLooks = new BarLooks3d(h.scene, room);
  // MIDWINTER LIGHTS: a candle on each table and a few guests in winter clothes, only while the season look is on (no light rig change).
  // JANUARY 28 DEC: a calm winter keeps the warm clothes; the festival's candles are packed away.
  const candles = new TableCandles3d(h.scene, room);
  const checkSeason = seasonWatch();
  // MIDWINTER FEAST: an order lights the next candle on that table; all three lit = tap them and raise a toast with the guests (a moment, no pay).
  const feast = new FeastCandles3d({
    scene: h.scene, candles, particles: h.particles, say: (text) => toast(text),
    walkTo: (uid, then) => {
      const table = room.items.find((i) => i.uid === uid);
      if (table) walkNear(table, FEAST_REACH_PX, 'table', then);
    },
    raise: (at) => {
      me.c.face(Math.atan2(at.x - me.pos.x, at.y - me.pos.y));
      me.c.gesture('toast', FEAST_TOAST_MS);
      guests.react(at, 8, 'cheer', FEAST_TOAST_MS);
    },
  });
  const dressTavern = (season: SeasonLook | null): void => {
    guests.winter = season !== null;
    const festive = season?.festive === true;
    candles.setSeason(festive);
    feast.setSeason(festive);
    candles.sync();
  };
  dressTavern(await api.getSeason());
  // D26 TAVERN MOMENTS: closing dims the room, opening lights the candles one by one; the tip jar on the bar (moments3d.ts).
  const moments = new TavernMoments3d({ scene: h.scene, room, ui: h.ui });
  let menuRows: readonly MenuRowView[] = [];
  const looks = (): void => {
    const hatches = stashPieces(room.items, store.view.roomId).map((i) => i.uid);
    const counters = room.items.filter((i) => hatches.includes(i.uid) && getFurnitureType(i.typeId).foodCounter).map((i) => i.uid);
    lastTags = serviceTags(store.view, Date.now(), bagDishes(store.player.materials).length > 0, hatches, counters);
    ripe = houseGlance(store.view, Date.now(), store.skills).ripe.find((r) => r.best) ?? null;
    tapStands = room.items.filter((i) => getFurnitureType(i.typeId)?.taps).map((i) => i.uid);
    prep = readPrep();
    barLooks.sync(store.view, menuRows);
    candles.sync();
  };

  // A second chosen stop joins the current walk. Only the first tap starts a new path.
  let servingWalk = 0;
  /** The path of the serving walk that is on (null = none yet). */
  let servingRoute: readonly Point[] | null = null;
  const deliveries = createDeliveries();
  /** True while a hold on an order card sends the avatar to the tap: the press is kept for the pour there. */
  let setOff = false;
  let serveIntent = 0;
  let showedSecondStop = false;
  function tapGuest(id: number, fromDisc: boolean): boolean {
    const guest = store.view.guests.find(g => g.id === id);
    // A vanished order must never turn a stale disc tap into a free treat or a different delivery.
    if (!guest) return false;
    const action = guestAction(store.view, guest, fromDisc);
    if (action === 'treat') {
      house.tap(id);
      return true;
    }
    if (!action) return false;
    void serveTap(id);
    return true;
  }
  async function serveTap(guestId: number): Promise<void> {
    serveIntent++;
    // 2.13: a riddle nobody guessed yet opens the guess sheet first (the guess then queues the order like this tap).
    if (riddle.isRiddle(guestId)) {
      if (!(await riddle.open(guestId))) toast('Nothing on the menu to guess from.');
      return;
    }
    // A mug for this guest is on the tray: the avatar carries exactly that ONE mug over (a bar guest gets a hand-over).
    if (guestsTrayCanServe(store.view).includes(guestId)) {
      const walk = servingWalk;
      const guest = store.view.guests.find(g => g.id === guestId);
      // Another walk (a tap on the floor) drops the delivery: then the same guest is a new wish.
      const joins = me.c.walking && me.c.route === servingRoute;
      if (deliveries.going(guestId, joins)) {
        arcTo(guestId); // the tap is answered, the walk goes on
        return;
      }
      if (!(await api.serveGuest(guestId))) {
        toast(me.c.walking ? 'Finish this delivery first.' : 'There is no way to that table.');
      } else {
        arcTo(guestId);
        deliveries.set(guestId, joins && servingWalk === walk);
        if (servingWalk === walk && guest?.order) {
          toast(`Next table: ${getMaterialType(guest.order.item).name}.`);
        } else if (!showedSecondStop && store.view.tray.length > 1) {
          const first = tableStops(store.view, room.items, room.room).find(s => s.guestId === guestId);
          const hint = first && secondStopHint(tableStops(store.view, room.items, room.room, first), store.view.guests);
          if (hint) {
            showedSecondStop = true;
            toast(hint);
          }
        }
      }
    } else if (store.view.serveQueue.length >= queueMaxOf(store.view, SERVE_QUEUE_MAX)) toast(`${queueMaxOf(store.view, SERVE_QUEUE_MAX)} orders are waiting to be carried already.`); // D22: the queue follows the big tray
    else {
      // R3-6: an empty tap / stash already said so by its own event toast (tap_empty / stash_empty): no second, wrong toast.
      emptySaid = false;
      if (await api.serveGuest(guestId)) {
        if (trayFull(store.view, store.view.trayMax)) toast('Your tray is full. Serve a guest first.'); // the order waits its turn
      } else if (!emptySaid) toast('There is no way to the bar.');
    }
    await store.refresh();
  }
  /** R3-6: set by the tap_empty / stash_empty events (emitted inside serveGuest, before it answers). */
  let emptySaid = false;

  // K1 slice 3 THE TAVERN NIGHT: the bell, the chip, the warm light and the night card.
  const menuIds = () => menuRows.filter(r => r.on && r.stock > 0).map(r => r.id);
  const night = setupNight3d(h.ui, { api, store, panels: h.panels, toast, room, scene: h.scene, menuIds,
    planGuest: () => regulars.nightPlan(), openRegulars: (id, button) => panels.openRegulars(id, button), openMenu: () => panels.openMenu('menu'),
    guestLook: (g) => guestLook3dOf(g, guests.winter),
    bagChanged: () => h.bagChanged?.(), setChip: (ms, last, rush) => h.nightChip?.(ms, last, rush) });
  // K1 slice 4 THE RENOWN LADDER: the renown row in the bar's Menu panel, the Renown panel and the rank-up toast with Collect.
  const renown = setupRenown3d(h.ui, { api, store, panels: h.panels, toast, bagChanged: () => h.bagChanged?.(),
    seats: () => tavernSeats(room.items, room.room.id, kitchenZone(room.room)).length });
  // K1 slices 5 + 6: the commission board (prop by the door, panel, Menu tile) and the cravings chalkboard + stars.
  const commissions = setupCommissions3d(h.ui, { api, store, panels: h.panels, toast, scene: h.scene, bagChanged: () => h.bagChanged?.() });
  // A GROUP WITH A WISH: the note left of the guest door and its card (wishGroup3d.ts).
  const wish = setupWishGroup3d(h.ui, { api, store, panels: h.panels, toast, scene: h.scene, celebrate: (ids, g) => guests.together(ids, g) });
  // Bouwlijst 55 THIS WEEK: the wall calendar's page; the chalkboard on the Menu tab opens it too (a room without a bare wall has no board).
  const calendar = setupWallCalendar3d({ ui: h.ui, api, panels: h.panels, world: () => room.world, winter: () => guests.winter });
  const cravings = setupCravings3d({ api, store, openWeek: () => void calendar.open() });
  // G4 REGULARS: name tags over the six locals, a toast when one walks in, the Regulars fold in the Menu panel.
  // TAVERN 19 DEC C: name tags keep clear of the pour gauge (`pour` is made below; avoid() runs only from update()).
  const regulars = setupRegulars3d(h.ui, {
    store, toast, toScreen: h.toScreen, headOf: (id) => guests.headOf(id), menuIds, avoid: () => pour.screenRects(),
    evening: { api, async changed() { h.bagChanged?.(); await store.refresh(); } },
    prepareFavourite(item) {
      const roomId = store.view.roomId, trip = carryTrip;
      const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
        && !h.ui.classList.contains('away-from-tavern');
      const stocked = () => menuRows.some(r => r.id === item && r.stock > 0);
      if (stocked()) return { label: 'Put on menu', run() {
        if (here() && h.panels.open === 'menu' && stocked()) panels.enableItem(item);
      } };
      const plan = () => favouriteStop(item, room.items, store.view, store.inv.materials, Date.now(), me.pos);
      const stop = plan();
      if (!stop) return;
      const busy = () => store.view.tray.length || store.view.serveQueue.length || store.view.toTap || pour.control.waiting;
      return { label: stop.label, run() {
        if (!here() || h.panels.open !== 'menu') return;
        if (busy()) return toast('Finish serving first.');
        if (stocked() || plan()?.kind !== stop.kind) return toast('Stock changed. Check the menu.');
        if (stop.kind === 'taps') return panels.openTaps();
        if (stop.kind === 'stash') return panels.openStash(item);
        h.panels.close();
        walkNear(stop.target, stop.kind === 'barrel' ? BARREL_REACH_PX : STOVE_REACH_PX, stop.kind, () => {
          const route = me.c.route;
          void store.refresh().then(() => {
            if (!here() || h.panels.open || me.c.walking || route !== me.c.route || busy()) return;
            const fresh = plan();
            if (stocked() || !fresh || !('target' in fresh) || fresh.target.uid !== stop.target.uid
              || fresh.readyAt !== stop.readyAt) return toast('Stock changed. Check the menu.');
            if (stop.kind === 'barrel') void barrelArrived(stop.target.uid, stop.drink, 'regulars');
            else panels.openCooking(stop.target.uid, stop.food, undefined, 'regulars');
          });
        });
      } };
    },
  });
  // C6 / GT9 / FH3: star name tags over named visitors, the Join / Hush song chip, leave toasts, the Visitors fold in the Menu panel.
  const visitors = setupVisitors3d(h.ui, { api, store, toast, toScreen: h.toScreen, headOf: (id) => guests.headOf(id) });
  const house = setupOnTheHouse3d({ api, store, toast, guests, particles: h.particles });
  // D-TR2 + D-TR15: the house cheer gauge (Menu panel row, roaring glow class), mark toasts and the full-house party confetti.
  const cheer = setupHouseCheer3d({ store, toast, guests, particles: h.particles });
  // D-TR4 WIPE-DOWN: crumbs at a seat a guest left; a tap or a tray pass wipes them (never required). D-TR6: the house signature row.
  const tidy = setupTidy3d({ api, store, scene: h.scene, toast, me, particles: h.particles });
  // V8: the thanks pouch on a table and the evening chest by the cellar door (gifts3d.ts).
  const gifts = setupGifts3d({ api, store, scene: h.scene, me, toast, items: () => room.items, toScreen: h.toScreen, open: (r) => h.surprise?.(r), bagChanged: () => h.bagChanged?.() });
  // QUIET JOBS (23 Dec): one small job at a time between two guests: the used table, or a log for the low hall fire.
  const quiet = setupQuietJobs3d({
    api, store, scene: h.scene, me, particles: h.particles, ...(h.storage ? { storage: h.storage } : {}),
    world: () => room.world,
    busy: () => pour.state !== null || guideStation() !== null || h.panels.open !== null,
    cheer: (at) => guests.react(at, 2, 'cheer', 260),
  });
  /** A tap on a gift, unless it is on a guest who waits for an order: serving always wins. */
  const giftFirst = (ray: THREE.Raycaster): boolean => {
    if (!gifts.claims(ray.ray)) return false;
    const id = guests.pick(ray, null);
    return id === null || store.view.guests.find((g) => g.id === id)?.phase !== 'order';
  };
  const signature = setupSignature3d({ api, store, toast });
  // 2.13 RIDDLE ORDERS + GP2 THE WHOLE ROUND: the '?' marks, the guess sheet, the strip chips and the table's toast.
  const riddle = setupRiddle3d(h.ui, { api, store, panels: h.panels, toast, guests, scene: h.scene, particles: h.particles });
  // MUG TOWER: a small score-only game from a row in the bar's Menu panel (no rules, no save: the best is a device pref).
  // 2.16b YOUR BESTS: a new best makes the nearest seated guests cheer (cosmetic only); the card lists the bests in the Tavern fun fold.
  const cheerForBest = (): void => {
    const g = store.view.guests.find((x) => x.seated);
    if (g) guests.react({ x: g.x, y: g.y }, 3, 'cheer', 120);
  };
  const bests = setupBests3d({ storage: h.storage });
  const mugTower = setupMugTower3d(h.ui, { panels: h.panels, toast, storage: h.storage, onBest: cheerForBest });
  // F1 THE TAVERN CLAW: a placed claw cabinet opens the close-up panel.
  const claw = setupClaw3d(h.ui, { api, panels: h.panels, toast, popups: h.popups, bagChanged: () => h.bagChanged?.() });
  // BARREL BOWLING: the second small score-only game, its row sits right after the Mug Tower row.
  const bowling = setupBarrelBowling3d(h.ui, { panels: h.panels, toast, storage: h.storage, onBest: cheerForBest });
  // F4 BARD'S BEAT: the calm rhythm game (score only). On a good streak the nearest seated guests hum along (a wave) or clap (a cheer): look only.
  const bardBeat = setupBardBeat3d(h.ui, {
    panels: h.panels,
    toast,
    storage: h.storage,
    onBest: cheerForBest,
    seen: () => store.player.seen,
    onCrowd: (kind) => {
      const g = store.view.guests.find((x) => x.seated);
      if (g) guests.react({ x: g.x, y: g.y }, kind === 'clap' ? 4 : 2, kind === 'clap' ? 'cheer' : 'wave', kind === 'clap' ? 200 : 120);
    },
  });
  // L2c CARNIVAL: the booths on the grounds open these same games (carnival/minigameBus.ts; a booth takes its ticket through the GameAPI first).
  registerMinigame('mug_tower', mugTower.open);
  registerMinigame('bowling', bowling.open);
  registerMinigame('bard_beat', bardBeat.open);
  // A9 THE TRAVELLING BARD: now and then the busker plays a two-minute set; a full set of a new tune teaches it for Bard's Beat (bard3d.ts).
  const bard = setupBard3d({
    scene: h.scene,
    api,
    room,
    toast,
    storage: h.storage,
    seated: () => store.view.guests.filter((g) => g.seated),
    isOpen: () => store.view.open,
    seen: () => store.player.seen,
    staged: () => stageOpen('bardsBeat'),
    busy: () => h.panels.open !== null,
    react: (from, count, g, range, ms) => guests.react(from, count, g, range, ms),
    learned: () => void store.refresh(),
    openTune: (id) => bardBeat.openTune(id),
  });
  registerMinigame('claw', claw.open);
  const decorateMenu = (p: HTMLElement, rows: readonly MenuRowView[]): void => {
    menuRows = rows;
    night.decorateMenu(p);
    mugTower.decorateMenu(p);
    bowling.decorateMenu(p);
    bardBeat.decorateMenu(p);
    bests.decorateMenu(p);
    renown.decorateMenu(p);
    cheer.decorateMenu(p);
    signature.decorateMenu(p);
    cravings.decorateMenu(p, rows);
    regulars.decorateMenu(p);
    visitors.decorateMenu(p);
    groupMenu(p); // UI PASS 1 Dec + Slice A: Bell, Renown, Regulars, Cravings, Tavern fun in the More fold
  };
  let carryTrip = 0;
  const collectBrew = async (uid: number) => {
    const trip = carryTrip, roomId = roomNow().id;
    const batch = await api.collectBrew(uid);
    if (batch && !h.panels.open && trip === carryTrip && roomNow().id === roomId && !h.ui.classList.contains('away-from-tavern')) brewFoam(room, roomId, uid, h.particles);
    return batch;
  };
  const panels = createTavernPanels(h.ui, {
    collectWork: (uid) => chain.collect(uid),
    workStarted: (kind) => chain.started(kind),
    api,
    store,
    room: roomNow,
    items: () => room.items,
    toast,
    serveTap: (id) => void serveTap(id),
    makeTrip(need) {
      const trip = carryTrip, roomId = store.view.roomId, drink = isDrinkId(need.item);
      const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
        && !h.ui.classList.contains('away-from-tavern');
      if (!here()) return;
      if (!drink && chain.make(need.item)) return;
      const all = (drink ? barrels : stoves)(room.items, roomId);
      const stop = favouriteStop(need.item, room.items, store.view, store.inv.materials, Date.now(), me.pos);
      const target = (stop && 'target' in stop ? stop.target : undefined) ?? all.find((i) => i.uid === need.machineUid) ?? all[0];
      if (!target) return toast(drink ? 'Place a brewing barrel first.' : 'Place a stove first.');
      h.panels.close();
      if (drink ? barrelBusy(target.uid, need.item as DrinkId) : stoveBusy(target.uid, need.item as FoodId)) return;
      walkNear(target, drink ? BARREL_REACH_PX : STOVE_REACH_PX, drink ? 'barrel' : 'stove', () => {
        const route = me.c.route;
        void store.refresh().then(() => {
          if (!here() || h.panels.open || me.c.walking || route !== me.c.route) return;
          // A batch in the machine: collected when it is ready, else its panel says how long. Free: the recipe, with what is missing and where to get it.
          if (drink) void barrelArrived(target.uid, need.item as DrinkId);
          else if (cookOf(store.view.cooks, target.uid)) void stoveArrived(target.uid);
          else panels.openCooking(target.uid, need.item as FoodId);
        });
      });
    },
    emptyTap(uid, slot, item, seasonal) {
      const trip = carryTrip, roomId = store.view.roomId;
      const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
        && !h.ui.classList.contains('away-from-tavern');
      const plan = () => here() && !pour.control.waiting
        ? tapBrew({ uid, slot, item }, room.items, store.view, store.inv.materials, Date.now(), me.pos, seasonal, tapCapOf(store.skills)) : null;
      const visit = plan();
      if (!visit) return;
      const sameBatch = () => {
        const fresh = plan();
        return fresh?.barrel.uid === visit.barrel.uid && fresh.readyAt === visit.readyAt;
      };
      // Still brewing: the panel says how long, and the way goes to a free barrel instead of to the busy one.
      const busy = busyBarrel(visit.barrel.uid, room.items, store.view, Date.now(), me.pos);
      if (busy) {
        const { free } = busy;
        return { line: busyText(busy), ...(free ? { label: 'Use free barrel', run() {
          if (!here() || h.panels.open !== 'taps') return;
          h.panels.close();
          toBarrel(free, visit.drink);
        } } : {}) };
      }
      return { label: visit.label, run() {
        if (!here() || h.panels.open !== 'taps') return;
        if (!sameBatch()) return toast('Check the tap and barrel again.');
        h.panels.close();
        walkNear(visit.barrel, BARREL_REACH_PX, 'barrel', () => {
          const route = me.c.route;
          void store.refresh().then(() => {
            if (!here() || h.panels.open || me.c.walking || route !== me.c.route) return;
            if (!sameBatch()) return toast('Check the tap and barrel again.');
            void barrelArrived(visit.barrel.uid, visit.drink);
          });
        });
      } };
    },
    brewTrip(drink, seasonal, focusRecipe) {
      const trip = carryTrip;
      const roomId = store.view.roomId;
      const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
        && !h.ui.classList.contains('away-from-tavern');
      const plan = (uid?: number) => !pour.control.waiting && here()
        ? brewWalk(room.items, store.view, store.inv.materials, drink, seasonal, me.pos, uid) : undefined;
      if (!plan()) return;
      let used = false;
      return () => {
        if (used || !here() || (h.panels.open !== 'cooking' && (focusRecipe || h.panels.open))) return;
        used = true;
        const barrel = plan();
        if (!barrel) return toast('Check the barrel and ingredients again.');
        if (h.panels.open === 'cooking') h.panels.close();
        walkNear(barrel, BARREL_REACH_PX, 'barrel', () => {
          const route = me.c.route;
          void store.refresh().then(() => {
            if (!here() || h.panels.open || me.c.walking || route !== me.c.route) return;
            const pos = room.centreOf(barrel.uid);
            if (!pos || Math.hypot(me.pos.x - pos.x, me.pos.y - pos.y) > BARREL_REACH_PX) return;
            if (!plan(barrel.uid)) return toast('Check the barrel and ingredients again.');
            panels.openBrewing(barrel.uid, focusRecipe ? drink : undefined);
          }, () => {
            if (here() && !h.panels.open && !me.c.walking && route === me.c.route) toast('Could not check the barrel. Try again.');
          });
        });
      };
    },
    carryBatch: async (item, qty) => {
      const drink = isDrinkId(item);
      const station = drink ? 'tap' : 'food counter';
      const open = () => drink ? panels.openTaps() : panels.openStash();
      const plan = (have: number, arrival?: { uid: number; pos: Point }) => {
        if (drink) {
          const tap = tapFill(room.items, store.view, item, qty, have, tapCapOf(store.skills), arrival);
          return tap && { ...tap, uid: tap.standUid };
        }
        const hatch = carryFill(room.items, store.view, item, qty, have, arrival);
        return hatch && { ...hatch, uid: hatch.pieceUid };
      };
      const trip = ++carryTrip;
      const roomId = store.view.roomId;
      const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
        && !h.ui.classList.contains('away-from-tavern');
      const serving = () => store.view.tray.length || store.view.serveQueue.length || store.view.toTap || pour.control.waiting;
      if (!here()) return;
      const action = { label: drink ? 'Taps' : 'Food counter', run: () => { if (here()) open(); } };
      if (serving()) return toast('Finish serving first. The batch is in your bag.');
      const target = plan(qty);
      if (!target) return toast('No room at the ' + station + '. The batch is in your bag.', action);
      const previous = me.c.route;
      const path = await api.walk(target.at);
      if (!here() || previous !== me.c.route || serving()) return;
      if (!path?.length) return toast('There is no way to the ' + station + '.', action);
      // Another walk or stop replaces the arrival callback. Keep the same guard over the refresh.
      me.follow(path, async () => {
        const route = me.c.route;
        if (!here()) return;
        await store.refresh();
        if (!here() || me.c.route !== route || me.c.walking || serving()) return;
        const have = store.inv.materials[item] ?? 0;
        const fill = plan(have, { uid: target.uid, pos: me.pos });
        if (!fill) return toast('Stock changed. Check the ' + station + ' again.', action);
        const intent = serveIntent;
        const ok = drink
          ? await api.loadTap(fill.uid, fill.slot, item, fill.qty)
          : await api.loadStash(fill.uid, fill.slot, item, fill.qty);
        if (ok) {
          if (drink) guideEvent('tap_loaded');
          else hatchStocked(item);
          h.bagChanged?.();
        }
        await Promise.all([store.refresh(), drink ? readWinter() : undefined]);
        if (!here()) return;
        const remaining = store.inv.materials[item] ?? 0;
        const where = drink ? ' on tap.' : ` ${plateSpot(room.items, fill.uid)}.`;
        const result = fill.qty + ' × ' + getMaterialType(item).name + where + (remaining ? ' ' + remaining + ' in bag.' : '');
        if (!ok) return toast('Stock changed. Check the ' + station + ' again.', action);
        const enable = await carryMenuAction(api, item, here, () => store.refresh(), toast);
        if (!here()) return;
        const ready = () => here() && intent === serveIntent && me.c.route === route && !me.c.walking
          && !h.panels.open && guests.shown && !pour.control.waiting ? store.view : null;
        const plate = !enable && !drink && fill.qty === 1 ? servePlate(item, ready, id => tapGuest(id, true)) : undefined;
        toast(enable ? result + ' Off menu.' : result, enable ?? plate ?? againAction(item) ?? action);
      }, true, item);
    },
    roomFor: (item, qty) => (isDrinkId(item) ? tapFill(room.items, store.view, item, qty, qty, tapCapOf(store.skills)) : isFoodId(item) ? carryFill(room.items, store.view, item, qty, qty) : null) !== null,
    again: (item) => againAction(item),
    panels: h.panels,
    chopFirst: (stoveUid, food) => {
      if (!chop.wants(stoveUid, food)) return null;
      h.panels.close();
      return chop.play(stoveUid, food).then((cuts) => {
        const stove = room.items.find((i) => i.uid === stoveUid);
        // Back to the pan with it.
        if (cuts && stove && !handsFull()) walkNear(stove, STOVE_REACH_PX, 'stove', () => faceItem(stoveUid));
        return cuts;
      });
    },
    stationAt: (uid) => standAt(uid),
    // SLOT + BAG for the food counter and the taps (27 Dec): the bag is there at once; the doll walks there meanwhile and its own hands do the work.
    goToCounter: (uid) => {
      const piece = room.items.find((i) => i.uid === uid);
      if (!piece || store.view.tray.length || store.view.serveQueue.length || store.view.toTap || pour.control.waiting) return;
      const route = me.c.route;
      void api.walk(stashPoint(room.items, piece)).then((path) => {
        if (path && path.length > 1 && route === me.c.route && (h.panels.open === 'stash' || h.panels.open === 'taps')) me.follow(path, () => faceItem(uid));
        else if (path && !me.c.walking) faceItem(uid);
      });
    },
    atCounter: (uid) => {
      if (me.c.walking || store.view.tray.length) return;
      faceItem(uid);
      me.c.gesture('stir', PUT_MS);
    },
    bagChanged: () => h.bagChanged?.(),
    decorateMenu,
    mixedTickets: night.mixedTickets,
    // CR5 (cold reader 8 Dec): holding the order card pours (the card says 'Hold anywhere to pour'); a quick tap pours nothing.
    chipPress: (id) => {
      const c = pour.control;
      if (c.waiting) {
        if (pour.guestId !== id) return false;
        c.holdStart(false);
        return true;
      }
      if ((store.view.toTap === true && me.c.walking && store.view.serveQueue[0] === id) || pourReady?.guestId === id) {
        c.holdStart();
        return true;
      }
      // THE FIRST FIVE MINUTES (29 Dec): one hold does it all: the press sends the avatar to the tap and the same finger pours there. Let go on the
      // way = as before: the avatar walks on and the Hold button waits. What needs another tap first (a riddle, a dry tap, a queue) stays a tap.
      const order = store.view.guests.find((g) => g.id === id)?.order;
      if (!order || riddle.isRiddle(id) || !isDrinkId(order.item) || !tapFor(store.view.taps, order.item) || guestsTrayCanServe(store.view).includes(id)
        || store.view.serveQueue.length > 0 || trayFull(store.view, store.view.trayMax)) return false;
      setOff = true;
      c.holdStart();
      setOff = false;
      // No way there after all: the finger holds nothing.
      void serveTap(id).then(() => !store.view.toTap && !pourReady && !c.waiting && c.holdEnd());
      return true;
    },
    chipRelease: () => pour.control.holdEnd(),
  });
  // NO WALK FOR NOTHING (28 Dec, busyVisit.ts): a machine at work answers where you stand; a free one is one tap further.
  const busyText = (b: BusyMachine): string => `${getMaterialType(b.item).name} is ${isDrinkId(b.item) ? 'brewing' : 'cooking'}: ready in ${cookTimeText(b.leftMs)}.`;
  const toBarrel = (barrel: FurnitureItem, drink?: DrinkId): void => {
    if (!barrelBusy(barrel.uid, drink)) walkNear(barrel, BARREL_REACH_PX, 'barrel', () => void barrelArrived(barrel.uid, drink));
  };
  function barrelBusy(uid: number, drink?: DrinkId): boolean {
    const busy = busyBarrel(uid, room.items, store.view, Date.now(), me.pos);
    if (!busy) return false;
    const { free } = busy;
    if (!me.c.walking && !me.c.seated) faceItem(uid);
    audio3d.cask('knock', 'fresh');
    brewKnock(room, uid, h.particles);
    toast(busyText(busy), free ? { label: 'Use free barrel', run: () => { if (inTavernNow() && !h.panels.open) toBarrel(free, drink); } } : undefined);
    return true;
  }
  function stoveBusy(uid: number, food?: FoodId): boolean {
    const busy = busyStove(uid, room.items, store.view, Date.now(), me.pos, store.skills);
    if (!busy) return false;
    const { free } = busy;
    if (!me.c.walking && !me.c.seated) faceItem(uid);
    audio3d.kitchenCue('pan');
    toast(busyText(busy), free ? { label: 'Use free stove', run: () => {
      if (!inTavernNow() || h.panels.open || stoveBusy(free.uid, food)) return;
      walkNear(free, STOVE_REACH_PX, 'stove', () => { if (cookOf(store.view.cooks, free.uid)) void stoveArrived(free.uid); else panels.openCooking(free.uid, food); });
    } } : undefined);
    return true;
  }
  /** Midwinter is on: its cider may be brewed again. Read when a drink comes out or goes on tap. */
  let winter = false;
  const readWinter = (): Promise<void> => api.getMidwinter().then((v) => { winter = v.open; }, () => {});
  // AGAIN IN THE ROOM (28 Dec, plan 625 point 4): what was just taken or put on tap, once more, without going through the recipes.
  function againAction(item: MaterialId): ToastAction | undefined {
    const trip = carryTrip, roomId = store.view.roomId;
    const here = () => trip === carryTrip && roomNow().id === roomId && inTavernNow();
    const drink = isDrinkId(item) ? item : null;
    const food = isFoodId(item) ? item : null;
    const plan = (uid?: number): { to: FurnitureItem; qty: number } | undefined => {
      if (!here() || pour.control.waiting) return;
      if (drink) {
        const to = brewWalk(room.items, store.view, store.inv.materials, drink, winter, me.pos, uid);
        return to && { to, qty: 1 };
      }
      const last = food && panels.lastBatch(food);
      const next = last && cookWalk(room.items, store.view, store.inv.materials, last, stoveBatchMaxOf(store.skills), me.pos, uid);
      return next ? { to: next.stove, qty: next.qty } : undefined;
    };
    if (!plan()) return;
    const what = drink ? 'barrel' : 'stove';
    const changed = () => toast(`Check the ${what} and ingredients again.`);
    let used = false;
    return { label: drink ? 'Brew again' : 'Cook again', keepDuringDoubleTap: true, run() {
      if (used || !here()) return;
      used = true;
      const first = plan();
      if (!first) return changed();
      if (h.panels.open) h.panels.close();
      walkNear(first.to, drink ? BARREL_REACH_PX : STOVE_REACH_PX, what, () => {
        const route = me.c.route;
        void Promise.all([store.refresh(), drink ? readWinter() : undefined]).then(() => {
          if (!here() || h.panels.open || me.c.walking || route !== me.c.route) return;
          const now = plan(first.to.uid);
          if (!now) return changed();
          if (drink) panels.brewAgain(now.to.uid, drink);
          else if (food) panels.cookAgain(now.to.uid, food, now.qty);
        });
      });
    } };
  }
  const faceItem = (uid: number): void => {
    const c = room.centreOf(uid);
    if (c && Math.hypot(c.x - me.pos.x, c.y - me.pos.y) > 2) me.c.face(Math.atan2(c.x - me.pos.x, c.y - me.pos.y));
  };
  const pour = createPour3d(h.ui, {
    api,
    store,
    toast,
    blocked: () => panels.panels.open !== null,
    atTap: (at) => {
      if (me.c.walking || store.view.toTap || roomNow().id !== store.view.roomId || trayFull(store.view, store.view.trayMax)) return null;
      const spot = tapAt(at);
      const c = spot && room.centreOf(spot.standUid);
      return spot && c && Math.hypot(me.pos.x - c.x, me.pos.y - c.y) <= AT_TAP_PX && tapOf(store.view.taps, spot.standUid, spot.slot) ? spot : null;
    },
    reach: (spot) => void pourAt(spot.standUid, spot.slot),
    slots: (uid) => panels.openTaps(uid),
    // SERVE 17 DEC: a pour the API armed while the avatar on screen still walks counts as coming (the press is kept for it).
    coming: (at) => setOff || ((store.view.toTap === true && me.c.walking) || pourReady !== null) && (!goingFree() || !at || tapAt(at) !== null),
    standScreen: standAt,
    rimScreen: () => (pourScene.on ? h.toScreen(pourScene.rim(guestSpot)) : null),
    more: (spot) => tapOf(store.view.taps, spot.standUid, spot.slot) !== undefined && !trayFull(store.view, store.view.trayMax) && !store.view.toTap,
    closeLook: () => pourScene.on,
    walking: () => me.c.walking,
    leave: () => void api.walk(me.pos),
  });
  /** The close look over the doll's shoulder (27 Dec); its materials are made ready while nothing happens yet. */
  const pourScene = new PourScene3d(h.scene);
  let pourStand: THREE.Object3D | null = null;
  const closeLook = (): CloseLook3d | null => (pourScene.on ? pourScene : stir.scene.on ? stir.scene : chop.scene.on ? chop.scene : null);
  // POUR AT THE TAP (26 Dec): a tap on a filled tap goes there and pours; on an empty one it opens the slots with your bag under them.
  function standAt(uid: number, slot?: number): { x: number; y: number; foot: number } | null {
    const top = room.topOf(uid);
    if (!top) return null;
    const stand = slot === undefined ? undefined : room.model(uid);
    const over = stand ? stand.localToWorld(LEVER.set(TAP.mug.x[slot === 0 ? 0 : 1], 0, TAP.mug.z)) : top;
    const [x, z] = [over.x, over.z];
    const at = h.toScreen(guestSpot.set(x, top.y, z));
    return { x: at.x, y: at.y, foot: h.toScreen(guestSpot.set(x, top.y - TAP_STAND_H, z)).y };
  }
  /** The side of a stand under a finger; near its middle the drink a guest waits for (tapSide.ts). */
  function sideAt(uid: number, at: { x: number; y: number }): 0 | 1 | null {
    const [a, b] = [standAt(uid, 0), standAt(uid, 1)];
    if (!a || !b) return null;
    const mid = (p: typeof a): { x: number; y: number } => ({ x: p.x, y: (p.y + p.foot) / 2 });
    const drinks = [0, 1].map((slot) => tapOf(store.view.taps, uid, slot)?.drink);
    const asked = drinks.map((d) => d !== undefined && store.view.guests.some((g) => g.phase === 'order' && g.order?.item === d));
    return tapSide(at, mid(a), mid(b), [drinks[0] !== undefined, drinks[1] !== undefined], [asked[0]!, asked[1]!]);
  }
  /** The tap under a finger: the nearest stand within a thumb's reach, and the side of it. */
  function tapAt(at: { x: number; y: number }): { standUid: number; slot: number } | null {
    let best: { standUid: number; slot: number; d: number } | null = null;
    for (const uid of tapStands) {
      const s = standAt(uid);
      if (!s) continue;
      const d = Math.hypot(at.x - s.x, at.y - (s.y + s.foot) / 2);
      if (d > Math.max(40, Math.min(170, (s.foot - s.y) * 0.8)) || (best && d >= best.d)) continue;
      best = { standUid: uid, slot: sideAt(uid, at) ?? 0, d };
    }
    return best && { standUid: best.standUid, slot: best.slot };
  }
  let freeTrip = false;
  const goingFree = (): boolean => (pourReady ? pourReady.guestId === NO_GUEST : freeTrip);
  async function pourAt(uid: number, slot: number): Promise<void> {
    if (trayFull(store.view, store.view.trayMax)) return void toast('Your tray is full. Serve a guest first.');
    freeTrip = store.view.serveQueue.length === 0;
    if (!(await api.pourAt(uid, slot)) && !store.view.toTap && !pour.waiting) toast('Finish serving first.');
  }
  function standAction(uid: number, ray: THREE.Raycaster) {
    const slot = sideAt(uid, h.toScreen(ray.ray.at(1, new THREE.Vector3()))) ?? 0;
    const taps = store.view.taps;
    const has = (s: number): boolean => tapOf(taps, uid, s) !== undefined;
    if (guideStation() === uid && tapCards([uid], taps, store.inv.materials, tapCapOf(store.skills)).some((c) => c.options.length > 0)) return { act: 'open', slot: undefined } as const;
    if (has(slot)) return { act: 'pour', slot } as const;
    // The other tap pours and the bag has nothing for this one: a near miss, not a wish to fill it.
    const fills = tapCards([uid], taps, store.inv.materials, tapCapOf(store.skills)).some((c) => c.slot === slot && c.options.length > 0);
    if (has(1 - slot) && !fills) return { act: 'pour', slot: 1 - slot } as const;
    return { act: 'open', slot } as const;
  }

  /** SERVE 17 DEC: the API's 'pour_ready' waiting for the avatar on screen to reach the tap (null = none). */
  let pourReady: { standUid: number; slot: number; item: MaterialId; guestId: number; since: number } | null = null;
  function armPour(): void {
    if (!pourReady || !pourArrived(pourReady.since, me.c.walking, performance.now())) return;
    const p = pourReady;
    pourReady = null;
    pour.wait(p.standUid, p.item, p.guestId, p.slot);
    panels.sync(pour.guestId); // the order card says 'Hold anywhere to pour' from now on
  }

  // SERVING LOOP 4 DEC (owner YES): ONE-TAP CARRY (trial: ?autocarry=1 or Settings 'One-tap carry', default off, read at every pour):
  // the mug just poured for the guest you tapped is carried at once by the existing carry action (api.carryHeld, no rule change);
  // only while no further pour is queued (serveLoop.ts autoCarryTarget). The carry ARC: the mug hops from its chip to the guest.
  const autoCarry = (): boolean => autoCarryOn(pageSearch(), h.storage ? loadPrefs(h.storage).autoCarry : false);
  const arcTo = (guestId: number): void => {
    const head = guests.headOf(guestId);
    flyCarryArc(h.ui, guestId, head ? h.toScreen(head) : null);
  };
  const pouredText = (perfect: boolean, carried: boolean): string =>
    `${perfect ? 'Perfect pour!' : 'Poured.'} ${carried ? 'On its way to the guest.' : 'Now tap the guest who wants it.'}`;
  /** CR7: the tired-of-waiting toast was shown this session. */
  let unhappySaid = false;
  /** The pour waiting for its 'tray' event to be carried at once (one-tap carry on). */
  type PendingPour = { guestId: number; perfect: boolean; refillShown?: boolean };
  let pouredFor: PendingPour | null = null;
  async function autoCarryNow(p: PendingPour): Promise<void> {
    await store.refresh();
    const target = autoCarryTarget(p.guestId, store.view);
    const carried = target !== null && (await api.carryHeld(target));
    if (carried) arcTo(target);
    // The last mug may have offered a refill between the pour and tray events.
    if (!p.refillShown) toast(pouredText(p.perfect, carried), undefined, 'echo');
    await store.refresh();
  }

  // The keg racks (tavern and cellar): walk over, then the Cask panel (casks3d.ts).
  const casks = setupCasks3d({ api, ui: h.ui, panels: h.panels, store, toast, popups: h.popups, room, me, particles: h.particles, toScreen: h.toScreen, bagChanged: () => h.bagChanged?.() });

  // D-TR9 LANTERN EYE: dims the room and lights what needs you (lanternEye.ts picks, lanternEye3d.ts draws; taps fall through to the world).
  const lantern = LANTERN_EYE_BUTTON_ENABLED ? setupLanternEye3d({
    ui: h.ui,
    toScreen: h.toScreen,
    anchorOf: (m) => {
      if (m.kind === 'guest') return guests.headOf(m.ref);
      if (m.kind === 'mess') {
        const ms = store.view.mess.find((x) => x.id === m.ref);
        return ms ? messAnchor(ms.x, ms.y) : null;
      }
      return room.topOf(m.ref);
    },
    read: () => ({
      view: store.view,
      tags: serviceTags(store.view, Date.now(), bagDishes(store.player.materials).length > 0, stashPieces(room.items, store.view.roomId).map((i) => i.uid)),
    }),
  }) : null;
  if (lantern) h.addSignButton?.(lantern.button);
  lantern?.setActive(room.room.kind === 'shop');

  let hearthTarget = 0;
  const redraw = (): void => {
    hearthTarget = store.view.open && store.view.guests.some(g => g.seated) ? cheerLift(store.view.house?.cheer) : 0;
    payNotes.observe(store.view.guests);
    // D6 A15: the waiting posture counts patience down only while the game does (not while the first guests are still patient, CR7).
    guests.patienceRuns = !firstGuestsPatient(store.player.seen, store.view.renown.renown);
    guests.sync(store.view.guests);
    tables.sync(store.view.guests, store.view.mess);
    showTray(me, store.view.tray); // D22: a pitcher rides as one jug
    fx.setMachines(store.view, Date.now());
    looks();
    void api.getMenu().then((rows) => {
      menuRows = rows;
      barLooks.sync(store.view, menuRows);
    });
    panels.sync(pour.guestId);
    cravings.decorateStrip(h.ui);
    riddle.decorateStrip(h.ui);
    h.onPlayer(store.player.wallet.gems);
  };
  store.onChange(redraw);
  redraw();
  // Serving pays xp at the table, the gems come later: a level reached shows on the chip at once, not when the guest pays.
  let levelShown = store.player.level;
  store.onChange(() => {
    if (store.player.level === levelShown) return;
    levelShown = store.player.level;
    h.bagChanged?.();
  });
  // PACE 23 Dec: the first guests are served, the second table is the next goal (shared secondTable.ts). Said once, when it happens in this session,
  // and only when nobody is walking in or choosing (the first regular sits first: one thing at a time).
  let goalOpen = secondTableOpen(store.player.seen);
  let rampToast = false;
  store.onChange(() => {
    if (!goalOpen && secondTableOpen(store.player.seen)) {
      goalOpen = true;
      rampToast = true;
    }
    // 27 Dec: not while the first steps lead (no Try next in the Menu then); their end opens Try next, which shows this goal itself.
    if (rampToast && !h.ui.classList.contains('g2-lead') && !store.view.guests.some((g) => g.phase === 'enter' || g.phase === 'to_seat' || g.phase === 'settle' || g.phase === 'line')) {
      rampToast = false;
      if (secondTableOpen(store.player.seen)) toast(RAMP_START_TOAST, TRY_NEXT_ACTION);
    }
  });
  window.addEventListener('trynext-open', () => (rampToast = false));
  // D6 A2: a guest notices a newly placed piece and says so, once per piece (guestNotice3d.ts; the watermark is a device key).
  const notice = setupGuestNotice3d({
    storage: h.storage,
    room: roomNow,
    items: () => room.items,
    guests: () => store.view.guests,
    here: () => guests.shown,
    turn: (id, at) => guests.notice(id, at),
    said: (text) => h.said?.(text, 'guest'),
  });
  window.setInterval(() => {
    panels.tick();
    notice.tick(Date.now());
    casks.tick();
    larder.sync();
    night.tick();
    fx.setMachines(store.view, Date.now());
    looks();
  }, 1000);

  /** Walks next to a machine (when farther than reach), then runs `arrived`. */
  const walkNear = (item: Pick<FurnitureItem, 'uid' | 'x' | 'y'>, reach: number, what: string, arrived: () => void): void => {
    const c = room.centreOf(item.uid) ?? item;
    if (Math.hypot(me.pos.x - c.x, me.pos.y - c.y) <= reach && !me.c.walking) return arrived();
    void api.walk({ x: item.x, y: item.y + 16 }).then((path) => {
      if (!path) toast(`There is no way to the ${what}.`);
      else me.follow(path, arrived, true);
    });
  };

  drawnWorld.outside = outsideNow;
  drawnWorld.cook = () => {
    const l = me.c.look;
    return { skin: paletteColor(l.skin[0]), shirt: l.top === LINEN ? '#e8dcc0' : paletteColor(l.topColor[0]) };
  };
  const handsFull = (): boolean => h.panels.open !== null || pour.waiting || roomNow().id !== store.view.roomId
    || h.ui.classList.contains('away-from-tavern') || document.body.classList.contains('in-realm3d');
  // THE CHOPPING GAME (27 Dec): before a dish goes on the stove you cut it at the prep table.
  const chop = setupChop3d({
    ui: h.ui, scene: h.scene, store, room, me, toScreen: h.toScreen, busy: handsFull,
    walkTo: async (table, arrived) => {
      const path = await api.walk(standPointFor(table, getFurnitureType(table.typeId)));
      if (path) me.follow(path, arrived, true);
      return path !== null;
    },
  });
  const stir = setupStir3d({
    api, ui: h.ui, scene: h.scene, store, room, me, storage: h.storage, toScreen: h.toScreen,
    busy: () => handsFull() || chop.close || chop.scene.on,
    calm: () => !store.view.tray.length && !store.view.serveQueue.length && !store.view.toTap && !pour.closeUp && !pourScene.on && !h.ui.matches('.inv3d-on, .ch3d-on, .building')
      && !document.querySelector('.gm3d-back:not([hidden]), .confirm-shade, #ui .letter-card:not([hidden]), #ui .stage3d:not([hidden])'),
    walkTo: (stove, arrived) => walkNear(stove, STOVE_REACH_PX, 'stove', arrived),
  });

  // THE KITCHEN CHAIN: the mill, the prep table and the bread oven (chain3d.ts).
  const chain = setupChain3d({
    api, store, room, me, toast, walkNear,
    here: () => roomNow().id === store.view.roomId && !h.ui.classList.contains('away-from-tavern'),
    openStation: (uid, kind, recipe) => panels.openStation(uid, kind, recipe),
    openStove: (uid, food) => panels.openCooking(uid, food),
    dishDone: (food, qty) => panels.collected({ food, qty }),
    panelOpen: () => h.panels.open,
    closePanel: () => h.panels.close(),
  });

  // R22-KITCHEN-2: the pantry, the crates and the sink (larder3d.ts), here and in the cellar.
  const larder = setupLarder3d({
    ui: h.ui, panels: h.panels, store, toast, room, me, particles: h.particles, walkNear,
    openCooking: (uid, food) => panels.openCooking(uid, food),
    openBrewing: (uid, drink) => panels.openBrewing(uid, drink),
    hint: (id) => ingredientHint(id, store.inv.materials, stageOpen('land')),
    upstairs: () => casks.goUpstairs(),
  });
  larder.sync();
  casks.setLarder((item) => larder.tap(item));

  const supperPlan = (dry: Parameters<typeof hatchSupper>[0]) => hatchSupper(dry, room.items, store.view, store.inv.materials, Date.now());
  type Supper = { dry: Parameters<typeof hatchSupper>[0]; readyAt: number | null; here(): boolean };
  const hatchAction = (here: () => boolean) => ({ label: 'Food counter', run: () => { if (here()) panels.openStash(); } });
  const stoveArrived = async (uid: number, tableUid?: number, supper?: Supper): Promise<boolean> => {
    const expected = cookOf(store.view.cooks, uid);
    const collecting = expected && cookReady(expected, Date.now());
    await store.refresh();
    if (roomNow().id !== store.view.roomId || h.ui.classList.contains('away-from-tavern')) return false;
    if (tableUid !== undefined && readPrep().get(tableUid)?.stove.uid !== uid) return false;
    if (supper) {
      if (!supper.here()) return false;
      const current = supperPlan(supper.dry);
      if (!current || current.stove.uid !== uid || current.readyAt !== supper.readyAt) {
        toast('Kitchen stock changed.', hatchAction(supper.here));
        return false;
      }
      if (current.readyAt === null) {
        panels.openCooking(uid, current.food);
        return false;
      }
    }
    const cook = cookOf(store.view.cooks, uid);
    if (collecting && (!cook || cook.readyAt !== expected?.readyAt)) return false;
    if (cook && cookReady(cook, Date.now())) {
      const r = await api.collectCook(uid);
      if (r) {
        catchSupper.collected(r.food, uid);
        audio3d.act('plate');
        await store.refresh(); // first: the stove must be free before Again looks for one
        panels.collected(r, uid);
        return true;
      }
    }
    panels.openCooking(uid);
    return false;
  };
  // All entry points share one collection path and its existing Carry to hatch action.
  const oneCollect = collectGuard();
  const visitStove = (stove: FurnitureItem, tableUid?: number, supper?: Supper): void => {
    if (tableUid === undefined && !supper && stoveBusy(stove.uid)) return;
    walkNear(stove, STOVE_REACH_PX, 'stove', () => {
      void oneCollect.run(stove.uid, () => stoveArrived(stove.uid, tableUid, supper));
    });
  };
  const offerSupper = (dry: DrySlot, served?: string): void => {
    const trip = carryTrip, roomId = store.view.roomId;
    const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
      && !h.ui.classList.contains('away-from-tavern');
    if (!here()) return;
    const plan = supperPlan(dry);
    const name = getMaterialType(dry.item).name;
    const text = [served, plan ? `Last ${name} served.` : `Check food counter slot ${dry.n} for ${name}.`].filter(Boolean).join(' ');
    toast(text, plan ? { label: plan.label, run: () => {
      if (here()) visitStove(plan.stove, undefined, { dry, readyAt: plan.readyAt, here });
    } } : hatchAction(here));
  };
  /** At the barrel: ready = into the bag, still at work = one line, free = the row of drinks (`drink` = what you came for). */
  const barrelArrived = (uid: number, drink?: DrinkId, from?: 'regulars'): Promise<void> => oneCollect.run(uid, async () => {
    await store.refresh();
    const brew = brewOf(store.view.brews, uid);
    if (brew && brewReady(brew, Date.now())) {
      const r = await collectBrew(uid);
      if (r) {
        audio3d.act('bottle');
        await Promise.all([store.refresh(), readWinter()]); // first: the barrel must be free before Again looks for one
        panels.collected(r);
        return true;
      }
    }
    const now = brewOf(store.view.brews, uid);
    if (now) {
      if (!barrelBusy(uid, drink)) toast(`${getMaterialType(now.drink).name} is almost ready.`);
    } else panels.openBrewing(uid, drink, from);
    return false;
  });

  /** A throne under you (throneSeat.ts): the cushion gives, a puff of old dust, the guests close by look up. Looks only. */
  let throneAt: { x: number; y: number; since: number | null } | null = null;
  const throneTaken = (at: Point): void => {
    throneAt = { x: at.x, y: at.y, since: null };
    audio3d.sfx('place', 0);
    if (reducedMotion()) return;
    h.particles?.burst('dust', at.x / U, 0.75, at.y / U, 5);
    for (const id of throneWatchers(store.view.guests, at)) guests.notice(id, at);
  };
  const sitOn = (item: FurnitureItem, tap: Point | null): void => {
    void api.sit(item.uid, tap ?? undefined).then((r) => {
      // FIRST HOUR 18 DEC (tester: the first floor tap after the intro hit a chair and only said 'That seat cannot be reached.'):
      // a seat that cannot be taken (a guest's, or boxed in) walks to the tapped spot like a floor tap; the line is the last resort.
      if (!r) {
        const to = tap ?? { x: item.x, y: item.y };
        void api.walk(to).then((path) => (path && path.length > 0 ? me.follow(path, null) : toast('That seat cannot be reached.')));
        return;
      }
      me.follow(r.path, () => {
        me.sit(r.seat, YAW[r.seat.facing], seatHeight(item.typeId));
        if (isThrone(item.typeId)) throneTaken(r.seat);
      });
    });
  };

  // Only deeds add these pieces to seen. Receiving a copy in a trade is not an unlock.
  let capKnown = !!store.player.seen.last_table_cap;
  let coatKnown = !!store.player.seen.last_table_waistcoat;
  let serveSequence = 0;
  // The hatch runs dry on pickup. Wait for the plate to reach its guest before offering a walk.
  let lastPlate: DrySlot | undefined;
  let serveLine: { normal: string; reward: string } | undefined;
  const presence = createPresence();
  const inTavernNow = (): boolean => roomNow().id === store.view.roomId && !h.ui.classList.contains('away-from-tavern') && !document.body.classList.contains('in-realm3d');
  api.onTavern((e) => {
    audio3d.tavern(e);
    house.onEvent(e);
    cheer.onEvent(e);
    riddle.onEvent(e);
    visitors.onEvent(e);
    wish.onEvent(e);
    gifts.onEvent(e);
    moments.onEvent(e); // D26: a tip drops in the jar
    switch (e.t) {
      case 'guests':
        store.view = { ...store.view, guests: e.guests };
        payNotes.observe(e.guests);
        guests.sync(e.guests);
        tables.sync(e.guests, store.view.mess);
        void store.refresh();
        break;
      case 'walk':
        servingWalk++;
        me.follow(e.path);
        servingRoute = me.c.route;
        void store.refresh(); // CR5: the view knows when the avatar walks to the taps (toTap)
        break;
      case 'tray':
        if (e.mugs.length > store.view.tray.length) {
          pourReady = null;
          pour.stop();
        }
        showTray(me, e.mugs); // D22
        if (pouredFor) {
          const p = pouredFor;
          pouredFor = null;
          void autoCarryNow(p);
        } else void store.refresh();
        break;
      case 'pour_ready':
        // SERVE 17 DEC: the gauge waits until the avatar on screen stands at the tap (pourArrive.ts; armed in update()).
        pourReady = { standUid: e.standUid, slot: e.slot, item: e.item, guestId: e.guestId, since: performance.now() };
        armPour();
        if (panels.panels.open === 'menu') panels.panels.close();
        void store.refresh();
        break;
      case 'pour_cancel':
        pourReady = null;
        if (pour.waiting && pour.guestId !== NO_GUEST) toast('Pour cancelled. The order stays open.');
        pour.hide();
        break;
      case 'poured': {
        // SERVING LOOP 4 DEC: the grade word pops over the tap (pour3d.css); a perfect pour also runs over with foam there.
        pour.graded(e.grade, e.skipped);
        const top = e.grade === 'perfect' && pour.lastStand !== null ? room.topOf(pour.lastStand) : null;
        if (top) h.particles?.burst('foam', top.x, top.y + 0.1, top.z, 12);
        const gid = pour.guestId;
        if (gid !== null && gid !== NO_GUEST && autoCarry()) pouredFor = { guestId: gid, perfect: e.grade === 'perfect' };
        else if (gid !== NO_GUEST || panels.readyGuests.length > 0) toast(pouredText(e.grade === 'perfect', false), undefined, 'echo'); // FIRST MINUTES 20 DEC: the grade + the order card say it
        break;
      }
      case 'served':
        deliveries.done(e.guestId);
        // SERVING LOOP 4 DEC: a puff of foam where a mug lands, a curl of steam over a plate (the clink sound is audioMap3d 'serve').
        if (isDrinkId(e.item)) h.particles?.burst('foam', e.spot.x / U, SERVED_FOAM_Y, e.spot.y / U, 8);
        else h.particles?.burst('wisp', e.spot.x / U, SERVED_FOAM_Y, e.spot.y / U, 6);
        feast.served(store.view.guests.find((g) => g.id === e.guestId) ?? e.spot);
        guests.served(e.guestId, isDrinkId(e.item), e.perfect); // a cheer before the first sip; perfect pour = raised mug
        haptic('serve'); // HF1: a soft tick as the mug lands (the pay buzz follows when the coins reach the pill)
        // CR8 (cold reader 8 Dec: 'what did I earn' was unclear, the coins come later): while the tavern is new, say when the coins come.
        {
          // MW2: a serve that pays Midwinter tickets or ticks the warm task says so in the same toast (reading pace by the toast itself).
          const mixed = night.served(e.guestId, e.item) ?? '';
          // 27 Dec: the first guests' words are about the guest; the tickets go into the bag without a word until then.
          const learning = store.view.renown.renown < ORDERS_LEARN_RENOWN;
          const mw = e.midwinter && !learning ? ticketLine(e.midwinter, e.item) : '';
          const learn = learning ? (isDrinkId(e.item) ? 'Served! Your guest pays after the drink.' : 'Served! Your guest pays after the dish.') : '';
          const supper = catchSupper.served(e.item) ? 'Catch supper complete!' : '';
          const say = [mixed, supper, (mixed || supper) && learn ? 'Gems after dining.' : learn, mw].filter((s) => s !== '').join(' ');
          // Pitcher deliveries share a refresh. Keep the last nonempty line and show a single toast.
          if (say) serveLine = { normal: say, reward: [mixed, supper, learn ? 'Gems after dining.' : '', mw].filter(Boolean).join(' ') };
          const sequence = ++serveSequence;
          // The guide labels its own gift. A simultaneous payment can belong to another table.
          void store.refresh().then(() => {
            if (sequence !== serveSequence) return;
            const line = serveLine;
            serveLine = undefined;
            const dry = lastPlate?.item === e.item ? lastPlate : undefined;
            if (dry) lastPlate = undefined;
            const { seen, wardrobe } = store.player;
            const cap = !capKnown && !!seen.last_table_cap && !!wardrobe.last_table_cap;
            const coat = !coatKnown && !!seen.last_table_waistcoat && !!wardrobe.last_table_waistcoat;
            if (cap || coat) {
              capKnown ||= cap;
              coatKnown ||= coat;
              const pieces = cap && coat ? 'cap and waistcoat' : cap ? 'cap' : 'waistcoat';
              toast([`Last Table ${pieces} unlocked!`, line?.reward].filter(Boolean).join(' '), { label: 'Wardrobe', run: () => h.panels.show('wardrobe') });
              if (line || coat) h.ui.querySelector('.toast')?.classList.add('toast-long');
            } else if (dry) offerSupper(dry, line?.reward);
            else if (line) toast(line.normal);
          });
        }
        break;
      case 'unhappy': {
        // T18-3 (tester 18 Dec): only while the player is in the tavern (it popped up on the land and in the square, where no card can be tapped).
        const inTavern = inTavernNow();
        // 27 Dec: nor for a guest whose wait ran out while you were elsewhere and you have only just walked back in.
        if (!inTavern || presence.look(performance.now(), true) < BAR_PATIENCE_WARN_MS) break;
        // CALM SCREEN 30 DEC (owner, serving on the phone): with a mug in hand no lesson and never a button. While other orders wait, the card
        // that greys away says it (and the next guest who wants the mug turns green by itself); else one short line.
        if (store.view.tray.length > 0) {
          toast('A guest left.', undefined, 'echo');
          break;
        }
        // CR7 (cold reader 8 Dec): a guest who leaves unserved says so (always while the tavern is new, then once a session).
        if (!unhappySaid || store.view.renown.renown < ORDERS_LEARN_RENOWN) toast('A guest left unserved. Tap an order card, then hold to pour.');
        unhappySaid = true;
        break;
      }
      case 'tap_empty':
        pourReady = null;
        pour.stop();
        emptySaid = true;
        toast(`No ${getMaterialType(e.item).name} on a tap. The order waits.`, { label: 'Taps', run: () => panels.openTaps() });
        void store.refresh();
        break;
      case 'stash_empty':
        emptySaid = true;
        toast(`No ${getMaterialType(e.item).name} put out. The order waits.`, { label: 'Food counter', run: () => panels.openStash() });
        void store.refresh();
        break;
      case 'quiet':
        // Owner 4 Dec: nothing to serve = nobody comes (shared serveReady.ts); once per quiet spell. T14-2 (tester 14 Dec): with nothing
        // left to brew or cook either, the toast says where the crops come from (shared supplyHint.ts) and opens Try next.
        void supplyLine().then((line) =>
          line === '' ? undefined : line !== null ? toast(line, TRY_NEXT_ACTION) : toast('Restock for new guests. Load a tap or cook.', { label: 'Taps', run: () => panels.openTaps() }),
        );
        break;
      case 'ran_dry': {
        const roomId = store.view.roomId;
        const here = () => roomNow().id === roomId && store.view.roomId === roomId && !h.ui.classList.contains('away-from-tavern');
        const tap = e.kind === 'tap';
        const open = tap ? { label: 'Taps', run: () => panels.openTaps() } : { label: 'Food counter', run: () => panels.openStash() };
        const refill = quickRefill(e, store, here, api);
        // T14-2: a tap that ran dry while the bag holds none of its drink and no brew can start: say what the next brew lacks.
        if (!refill && tap) {
          const item = e.item;
          const n = e.n;
          void dryTapLine(item).then((line) => {
            if (line !== null) toast(`Tap ${n} is empty. ${line}`, TRY_NEXT_ACTION);
            else toast(`Tap ${n} is empty: refill it with ${getMaterialType(item).name}.`, open);
          });
        } else if (!refill) {
          if (here()) lastPlate = e;
        } else {
          const name = getMaterialType(e.item).name;
          if (tap && pouredFor) pouredFor.refillShown = true;
          toast(`${tap ? 'Tap' : 'Food counter slot'} ${e.n} ran out of ${name}.`, {
            label: `Refill ${refill.qty}`,
            keepDuringDoubleTap: true,
            run: async () => {
              const ok = await refill.run().catch(() => false);
              if (ok === undefined) return;
              if (ok) {
                if (tap) guideEvent('tap_loaded');
                else hatchStocked(e.item);
                h.bagChanged?.();
                await store.refresh();
              }
              if (!here()) return;
              if (ok) toast(`${refill.qty} × ${name} ${tap ? 'on tap' : plateSpot(room.items, e.uid)}.`);
              else toast(`Stock changed. Check the ${tap ? 'taps' : 'food counter'} again.`, open);
            },
          });
        }
        void store.refresh();
        break;
      }
      case 'collected': {
        // 2.26 GX7 + EUI9: the paid gems rise at the table as denomination gems, then fly to YOU and vanish there (G4:
        // nothing flies to the HUD, no floor drop); at that moment the gem pill turns the stone and counts up.
        // GB1 (tester 4 Dec day #3): the beat's ONE "+N" pop at the table says the money (with the pay note); the head popups show only
        // items now, so no boxed "+N" chips stack over the avatar.
        const paid = e.gains.reduce((n, g) => n + (g.itemId === GEMS_GAIN_ID ? g.count : 0), 0);
        const note = payNotes.take(e.spot) || (paid > 0 && store.view.renown.renown < ORDERS_LEARN_RENOWN ? 'Guest paid' : '');
        larder.dirtyDish();
        fx.coinsAt(e.spot, paid);
        const payer = new THREE.Vector3(e.spot.x / U, PAY_CHIP_Y, e.spot.y / U);
        if (paid > 0) moneyFly().fly(h.toScreen(payer), paid, PAY_CHIP_DELAY_MS, { tipped: perfectPour(e), track: () => h.toScreen(payer), to: () => h.toScreen(new THREE.Vector3(me.pos.x / U, PAY_TO_Y, me.pos.y / U)), ...(note ? { note } : {}) });
        const items = paid > 0 ? e.gains.filter((g) => g.itemId !== GEMS_GAIN_ID) : e.gains;
        if (items.length > 0) h.popups.show(items, paid > 0 ? undefined : note);
        void store.refresh();
        break;
      }
      case 'queue':
        store.view = { ...store.view, serveQueue: e.queue };
        panels.sync(pour.guestId);
        break;
      case 'night':
        night.event(e.phase);
        break;
      case 'say': {
        // 2.19: the chat log hears guests near you (and the waiter's own call); nothing else changes.
        if (e.guestId >= 0) h.said?.(e.text, 'you');
        else {
          const g = store.view.guests.find((x) => x.id === e.guestId);
          if (g && Math.hypot(g.x - me.pos.x, g.y - me.pos.y) <= TALK_NEAR_PX) h.said?.(e.text, 'guest');
          // TAVERN 19 DEC B: a regular's own line (keepsake, they notice, they point) shows in their name tag (regulars3d.ts); other guest talk stays silent.
          if (g?.regular) regulars.say(e.guestId, e.text);
        }
        break;
      }
      case 'sip':
        guests.sip(e.guestId);
        break;
      default:
        void store.refresh();
    }
  });

  return {
    store,
    pour,
    /** The chopping tables that help a cooking stove now (room/stationWork3d.ts). */
    prepping: (): ReadonlySet<number> => new Set([...(prep ?? [])].filter(([, l]) => l.mark).map(([uid]) => uid)),
    /** SLOT + BAG: a hold or right-click on a station (tap stand, casks) opens its slots. */
    /** The close look (at the tap or the pan): its camera while it is (partly) on screen, after the room's camera moved this frame. */
    eye(from: THREE.OrthographicCamera): THREE.Camera | null {
      const look = closeLook();
      if (!look || room.room.id !== store.view.roomId) return null;
      look.aim(from, innerWidth, innerHeight);
      return look.camera;
    },
    eyeGround: () => closeLook()?.ground() ?? null,
    drawEye: (render: () => void) => (closeLook() ? closeLook()!.draw(h.scene, render) : render()),
    /** Everything the close looks need is on the graphics card before the first pour or stir. */
    warmPour: (warm: (o: THREE.Object3D) => void) => [pourScene, stir.scene, chop.scene].forEach((s) => warm(s.root)),
    /** A close look has the screen: the tap or the pan. */
    get closeUp(): boolean {
      return pour.closeUp || stir.close || chop.close;
    },
    /** The range you stir at close by (room/stationWork3d.ts). */
    stirring: () => stir.panOn ?? chop.tableOn,
    /** Where the cleaver hangs now (the e2e tools). */
    chopping: () => chop.now,
    slotsAt(at: { x: number; y: number }, ray: THREE.Raycaster): boolean {
      if (roomNow().id === store.view.roomId && !h.ui.classList.contains('away-from-tavern')) {
        const spot = tapAt(at);
        if (spot) {
          panels.openTaps(spot.standUid, tapOf(store.view.taps, spot.standUid, spot.slot) ? undefined : spot.slot);
          return true;
        }
      }
      return casks.openSlots(room.pick(ray), ray);
    },
    /** A GROUP WITH A WISH (main.ts gives it build mode's startPlacing). */
    wish,
    /** TAVERN 19 DEC C: the regulars' name tags (e2e looks call say()). */
    regulars,
    panels,
    /** The bread oven in the wall (e2e looks). */
    ovenAt: chain.ovenTop,
    /** Mill, prep table or bread oven under a tap (game/tapForgive3d.ts). */
    station: chain.claims,
    /** The recipe book: walks to a free stove or barrel for this dish or drink. */
    makeRecipe: (item: string) => (chain.make(item) ? undefined : larder.make(item)),
    warmRoute() {
      const trip = carryTrip, roomId = store.view.roomId;
      const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
        && !h.ui.classList.contains('away-from-tavern');
      const busy = () => store.view.tray.length || store.view.serveQueue.length || store.view.toTap || pour.control.waiting;
      if (!here() || busy()) return;
      const plan = () => warmRecipe(room.items, store.view, store.player);
      const visit = plan();
      if (!visit) return;
      const { stove, dish } = visit;
      const unchanged = () => {
        const next = plan();
        return next?.stove.uid === stove.uid && next.dish.id === dish.id;
      };
      return { name: dish.name, run() {
        if (!here() || h.panels.open !== 'midwinter') return;
        if (busy()) return toast('Finish serving first.');
        if (!unchanged()) return toast('Check the stove and ingredients again.');
        h.panels.close();
        walkNear(stove, STOVE_REACH_PX, 'stove', () => {
          const route = me.c.route;
          const stillAtStove = () => {
            if (!here() || h.panels.open || me.c.walking || route !== me.c.route || busy()) return false;
            const pos = room.centreOf(stove.uid);
            return !!pos && Math.hypot(me.pos.x - pos.x, me.pos.y - pos.y) <= STOVE_REACH_PX;
          };
          void Promise.all([store.refresh(), api.getMidwinter()]).then(([, event]) => {
            if (!stillAtStove()) return;
            if (!warmTaskOpen(event)) return toast('The warm serving task has ended.');
            if (!unchanged()) return toast('Check the stove and ingredients again.');
            panels.openCooking(stove.uid, dish.id);
          }, () => {
            if (stillAtStove()) toast('Could not check the Midwinter recipe. Try again.');
          });
        });
      } };
    },
    // T14-2. The garden shortcut is a visit, never a request to collect or start a batch.
    async visitKitchen(crop: CropId) {
      const roomId = roomNow().id;
      const trip = carryTrip;
      const here = () => trip === carryTrip && roomNow().id === roomId && store.view.roomId === roomId
        && !h.ui.classList.contains('away-from-tavern') && h.panels.open === null;
      const free = () => stoves(room.items,roomId).filter(s => !cookOf(store.view.cooks,s.uid));
      const serving = () => store.view.tray.length || store.view.serveQueue.length || store.view.toTap || pour.control.waiting;
      const previous = me.c.route;
      await store.refresh();
      if (!here() || previous !== me.c.route || !(store.player.materials[crop] ?? 0)) return;
      if (serving()) return toast('Finish serving first. Your harvest is in the bag.');
      const choices = free();
      const distance = (s: FurnitureItem) => Math.hypot(s.x-me.pos.x,s.y-me.pos.y);
      const target = choices.sort((a,b) => distance(a)-distance(b))[0];
      if (!target) return toast('No free stove. Your harvest is in the bag.');
      const arrived = async () => {
        const route = me.c.route;
        await store.refresh();
        if (!here() || route !== me.c.route || serving() || !(store.player.materials[crop] ?? 0)) return;
        const c = room.centreOf(target.uid);
        if (!c || Math.hypot(me.pos.x-c.x,me.pos.y-c.y)>STOVE_REACH_PX || !free().some(s=>s.uid===target.uid)) return;
        panels.openCooking(target.uid, undefined, crop);
      };
      const path = await api.walk({x:target.x,y:target.y+16});
      if (!here() || previous !== me.c.route || serving()) return;
      if (!path) return toast('There is no way to the stove.');
      if (!path.length) return arrived();
      me.follow(path,()=>void arrived(),true);
    },
    /** The keg racks: casks.cellarPlace(places.seats) is the cellar's place (main.ts registers it). */
    casks,
    /** COMING HOME (game/homeGo3d.ts): up to this barrel or stove, the same as a tap on it (what is ready is taken). */
    visit(uid: number): void {
      const item = room.items.find((i) => i.uid === uid);
      const type = item && getFurnitureType(item.typeId);
      if (item && type?.brews) toBarrel(item);
      else if (item && type?.cooks) visitStove(item);
      else chain.visit(uid);
    },
    /** K1 slice 5: opens the commission board (the Menu tile). */
    openCommissions: () => commissions.open(),
    /** C2: guests near a point answer the player's cheer or wave with a small one of their own. */
    react: (from: { x: number; y: number }, count: number, g: 'cheer' | 'wave') => guests.react(from, count, g),
    /** F1: opens the Tavern claw close-up. */
    openClaw: () => claw.open(),
    /** K1 slice 4: opens the Renown panel (e2e looks; the player opens it from the Menu panel's renown row). */
    openRenown: () => renown.open(),
    /** K1 slice 3: rings the bell (the HUD's held OPEN sign). */
    ringBell: night.ring,
    tapOrderDisc(id: number): void {
      if (guests.shown && room.room.kind === 'shop') tapGuest(id, true);
    },
    guestSpots: () => guests.spots(),
    /** Head of the guest the first-steps pointer means: one the tray can serve, else one with an open order (null = none). */
    guideGuest(): THREE.Vector3 | null {
      const ready = panels.readyGuests[0];
      const id = ready ?? store.view.guests.find((g) => g.seated && g.phase === 'order' && g.order !== null)?.id;
      return id === undefined ? null : guests.headOf(id);
    },
    /** The player came into the tavern: guests and marks show again. */
    enter(): void {
      h.ui.classList.remove('away-from-tavern');
      guests.setVisible(true);
      tables.setVisible(true);
      tidy.setVisible(true);
      gifts.setVisible(true);
      quiet.setVisible(true);
      guests.snapToState(store.view.guests);
      fx.setVisible(true);
      marks.setVisible(true);
      markTops.clear();
      claimGuideStation(true);
      lantern?.setActive(true);
      barLooks.setVisible(true);
      candles.setVisible(true);
      feast.setVisible(true);
      commissions.place(room.room.kind === 'shop' ? room.room : null);
      wish.enter(room.room.kind === 'shop' ? room.room : null);
      night.enter();
      moments.enter();
      void store.refresh();
    },
    leave(): void {
      lastPlate = undefined;
      deliveries.clear();
      carryTrip++;
      casks.rememberBar();
      h.ui.classList.add('away-from-tavern');
      pourReady = null;
      pour.hide();
      stir.hide();
      chop.hide();
      guests.setVisible(false);
      tables.setVisible(false);
      tidy.setVisible(false);
      gifts.setVisible(false);
      quiet.setVisible(false);
      fx.setVisible(false);
      tideChime.clear();
      bard.leave();
      marks.setVisible(false);
      claimGuideStation(false);
      lantern?.setActive(false);
      barLooks.setVisible(false);
      candles.setVisible(false);
      feast.setVisible(false);
      commissions.place(null);
      wish.enter(null);
      night.leave();
      moments.leave();
    },
    /** The tavern's items moved: the machine marks follow. */
    itemsMoved(): void {
      markTops.clear();
      fx.clear();
      tideChime.clear();
      fx.setMachines(store.view, Date.now());
      larder.sync();
      gifts.itemsMoved();
      looks();
    },
    /** Read the click target without starting a walk or using anything. */
    hoverWord(ray: THREE.Raycaster, disc: number | null, itemWord: (item: FurnitureItem) => string | null): string | null {
      const guestWord = (id: number) => {
        const g = store.view.guests.find((guest) => guest.id === id);
        const act = g && guestAction(store.view, g, disc !== null);
        return act ? CUE_WORD[act] : null;
      };
      if (disc !== null) return guestWord(disc);
      if (giftFirst(ray)) return CUE_WORD.open;
      const item = room.pick(ray);
      const type = item && getFurnitureType(item.typeId);
      if (type?.claw) return CUE_WORD.play;
      if (type?.cooks || type?.brews || chain.claims(item, ray.ray)) {
        const state = machineState(store.view, item?.uid ?? OVEN_UID, Date.now());
        if (state === 'ready') return 'Take';
        if (state === 'cooking') return 'Check';
        return type?.brews ? CUE_WORD.brew : CUE_WORD.cook;
      }
      if (item && type?.casks) return itemWord(item);
      const id = guests.pick(ray, room.groundPoint(ray));
      const word = id === null ? null : guestWord(id);
      if (word) return word;
      if (item && type?.taps) return CUE_WORD[standAction(item.uid, ray).act];
      return item && itemWord(item);
    },
    /** True when the tap ray is on a guest (the cat then leaves the tap to them). */
    guestUnder(ray: THREE.Raycaster): boolean {
      return guests.pick(ray, null) !== null;
    },
    /** A ready feast table under the finger: the tap is meant for it (no snap to the chair beside it). */
    claims: (ray: THREE.Raycaster): boolean => giftFirst(ray) || feast.claims(ray) || quiet.wakes(ray.ray) || (!store.view.guests.some((g) => g.phase === 'order') && (tidy.claims(ray.ray) || quiet.claims(ray.ray))) || ((calendar.under(ray.ray) || wish.hit(ray)) && guests.pick(ray, null) === null),
    /** V8: the waiting pouch and chest (near cue, e2e looks). */
    gifts,
    /** QUIET JOBS (e2e looks). */
    quiet,
    /** MIDWINTER FEAST (e2e looks). */
    feast,
    /** A tap in the tavern: guests first, then the tavern's pieces, then seats. False = not the tavern's (the caller walks). */
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (commissions.tap(ray)) return true;
      if (giftFirst(ray) && gifts.tap(ray.ray)) return true;
      const item = room.pick(ray);
      const type = item ? getFurnitureType(item.typeId) : null;
      if (item && type?.claw) {
        walkNear(item, STOVE_REACH_PX, 'claw', () => claw.open());
        return true;
      }
      // A machine under the pointer wins over a guest standing in front of it.
      if (item && type?.cooks) {
        visitStove(item);
        return true;
      }
      if (item && type?.brews) {
        toBarrel(item);
        return true;
      }
      if (chain.tap(item, ray.ray)) return true;
      if (casks.tapRack(item, ray)) return true;
      const gid = guests.pick(ray, ground);
      if (gid !== null && tapGuest(gid, false)) return true;
      if (feast.tap(ray)) return true; // after guests: serving always wins
      if (tidy.tap(ray.ray)) return true; // D-TR4: crumbs on the table (after guests: serving always wins)
      if (larder.tap(item)) return true;
      if ((!item || type?.seats.length === 0) && quiet.tap(ray.ray)) return true; // the hall fire: a log on it
      if (!item && calendar.tap(ray.ray)) return true;
      if (!item && wish.tap(ray)) return true;
      if (!item || !type) return false;
      if (type.preps && item.roomId === store.view.roomId) {
        const link = readPrep().get(item.uid);
        if (link) visitStove(link.stove, item.uid);
        else toast('Place this table beside a stove in the kitchen for an extra dish.');
        return true;
      }
      if (type.taps) {
        // Aimed at its middle (also by the near-miss help): the tap a guest waits for, else the one that pours.
        const action = standAction(item.uid, ray);
        if (action.act === 'pour') void pourAt(item.uid, action.slot);
        else panels.openTaps(item.uid, action.slot);
      }
      else if (type.stash) panels.openStash(undefined, item.uid);
      else if (type.till || item.typeId === 'bar') panels.openMenu();
      else if (type.seats.length > 0) sitOn(item, ground);
      else return false;
      return true;
    },
    update(dt: number, t: number, cameraYaw: number): void {
      const season = checkSeason(Date.now());
      if (season !== undefined) dressTavern(season);
      presence.look(performance.now(), inTavernNow());
      if (throneAt) {
        throneAt.since ??= t;
        const dip = me.c.seated ? throneDip(t - throneAt.since, reducedMotion()) : null;
        if (dip === null) throneAt = null;
        else me.c.root.position.y -= dip;
      }
      guests.update(dt, t, me.pos, me.c.gestureNow === 'toast');
      if (t - kitchenSoundAt >= KITCHEN_SOUND_S) {
        kitchenSoundAt = t;
        const now = Date.now();
        const here = !h.ui.classList.contains('away-from-tavern');
        audio3d.kitchen(here && store.view.cooks.some((c) => !cookReady(c, now)), here && store.view.brews.some((b) => !brewReady(b, now)));
        if (here) tideChime.check(now);
      }
      riddle.update(t, !h.ui.classList.contains('away-from-tavern'));
      tideChime.update(dt);
      bard.update(dt, t, room.room.id === store.view.roomId && !h.ui.classList.contains('away-from-tavern') && !document.body.classList.contains('in-realm3d'));
      room.world.hearthCheer?.(guests.shown && room.room.id === store.view.roomId ? hearthTarget : 0, dt);
      lantern?.update(t, innerWidth, innerHeight);
      armPour();
      pour.update();
      panels.frame();
      drawMarks();
      const ps = pour.state;
      const stand = ps ? room.model(ps.standUid) : undefined;
      // 27 DEC: over the doll's shoulder: a big cask and glass stand where the tap stand is, the doll holds the mug by its handle.
      if (stand && ps && stand !== pourStand) {
        pourStand = stand;
        pourScene.place(stand.getWorldPosition(guestSpot), me.c.root.position);
      }
      pourScene.update(dt, pour.picture);
      if (pourStand && !pourScene.on && !ps) pourStand = null;
      if (pourScene.on && pourStand && !me.c.walking && (me.c.gestureNow === null || me.c.gestureNow === 'pour')) {
        const at = pourStand.getWorldPosition(guestSpot);
        me.c.face(Math.atan2(at.x - me.c.root.position.x, at.z - me.c.root.position.z));
        me.c.left = false;
        me.c.pull = pour.picture.running ? 1 : 0;
        if (me.c.gestureNow === null) me.c.gesture('pour');
        me.c.root.position.add(pourScene.step(LEVER));
        me.c.root.updateMatrixWorld(true);
        me.c.reachTo('L', pourScene.grip(LEVER));
        me.c.reachTo('R', pourScene.rest(SIDE));
        const down = pourScene.tray(LEVER);
        me.trayGroup.position.lerp(me.c.root.worldToLocal(LEVER), down);
      } else if (!pourScene.on && me.c.gestureNow === 'pour') me.c.gesture(null);
      stir.update(dt);
      chop.update(dt);
      if (room.room.kind !== 'cellar') casks.update(dt);
      fx.update(dt, t, null);
      night.update(dt);
      moments.update(dt, t, store.view.open);
      feast.update(t, store.view.open);
      if (!h.ui.classList.contains('away-from-tavern')) {
        tidy.update();
        gifts.update(performance.now());
        quiet.update(dt, t);
      }
      regulars.update();
      visitors.update();
      kitMock?.update();
    },
  };
}
