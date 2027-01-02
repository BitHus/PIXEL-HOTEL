// 3D GAME PAGE (client/three.html). Only wiring: it opens the real game on the 3D page's own save and connects the parts in order (stage,
// room, avatar, camera + first view, HUD + chat, tavern, build, blocks, bag, catalog, places, runs, guides, settings, input, frame loop).
// Rules: shared/ through the GameAPI only. Module layout: docs/NOTES.md "3D MODULE LAYOUT" and "MAIN SPLIT".
import { yardSky } from './yard/yard3d.ts';
import '../api/previewStorageInstall.ts';
import './styles3d.ts';
import * as THREE from 'three';
import { brewLengthMs, brewReadyInMs, LANTERN_GLASS_ENABLED, machineStates, hasTool, MINE_UNLOCK_LEVEL, startsOnSquare, type FurnitureItem, type Player, type StallId } from '@pixel-hotel/shared';
import type { LocalGameAPI } from '../api/localGameAPI.ts';
import { loadPrefs } from '../api/prefs.ts';
import { browserStorage } from '../api/saveStorage.ts';
import { createGainPopups } from '../ui/gainPopups.ts';
import { moneyFly } from './fx/moneyFly3d.ts';
import { type OpenRequest, setupSurprise3d } from './fx/surpriseOpen3d.ts';
import { foeNear } from './fx/surpriseOpen.ts';
import { setupRecipes3d } from './tavern/recipes3d.ts';
import { ingredientHint } from './tavern/kitchenText.ts';
import { cardUp } from '../ui/cardTurn.ts';
import { createSurpriseCard } from '../ui/surpriseCard.ts';
import { anyItemIconUrl } from '../ui/itemCard.ts';
import { itemName } from '../ui/itemLinks.ts';
import { createPanels } from '../ui/panels.ts';
import { audio3d } from './audio/audio3d.ts';
import { roomSound } from './audio/audioMap3d.ts';
import { setupBuild3d } from './build/build3d.ts';
import { setupCat3d } from './cat/cat3d.ts';
import { setupDog3d, type Dog3d } from './dog/dog3d.ts';
import { setupCompanion3d, type Companion3d } from './pet/companion3d.ts';
import { setupAvatar3d } from './charMaker/avatar3d.ts';
import { addPhotoMode } from './photo/photoTile.ts';
import { runCharMaker3d } from './charMaker/charMaker3d.ts';
import { dropEarlyMaker, showMaker, takeEarlyMaker } from './charMaker/earlyMaker3d.ts';
import { addOldHandSetting } from './game/oldHand3d.ts';
import { NewerSaveError, openGame3d, refuseNewerSave, StorageFullError } from './core/boot.ts';
import { showNewerSaveCard, showOtherTabCard } from './core/otherTab3d.ts';
import { browserTabDeps, takeOverTab } from '../api/tabGuard.ts';
import { previewName } from '../api/previewStorage.ts';
import { showBootError, showNoWebgl } from './core/bootError.ts';
import { webglAvailable } from './core/webglCheck.ts';
import { installCrashGuard } from './core/crashGuard3d.ts';
import { installButtonSpring } from './core/buttonSpring3d.ts';
import { setCameraSnap } from './core/cameraPrefs.ts';
import { setupRotateControl3d } from './core/rotateControl3d.ts';
import { createCameraRig } from './core/cameraRig.ts';
import { createChatBus } from './core/chatBus.ts';
import { showHotelRooms } from './core/placePill3d.ts';
import { setupChatEmotes3d } from './core/chatWire3d.ts';
import { installFamilyIcons } from './core/familyIcons.ts';
import { installSmoothIcons } from '../ui/smoothIcons.ts';
import '../ui/smoothIcons.css';
import { installThumbs3d } from './thumbs/installThumbs3d.ts';
import { installSharpIcons } from '../ui/sharpIcon.ts';
import { servingView } from './core/servingView.ts';
import { setupFirstView3d } from './core/firstView3d.ts';
import { startFrameLoop3d } from './core/frameLoop3d.ts';
import { freeArea } from './core/freeArea.ts';
import { bagLiftTick, bagOwnsView } from './core/bagLift3d.ts';
import type { Screen } from './core/input.ts';
import { unseenSwap } from './core/unseenSwap3d.ts';
import { PROBE_START_MS } from './core/quality3d.ts';
import { createMoveModes3d, setupInputRouter3d } from './core/inputRouter3d.ts';
import { createStickHint3d } from './core/stickHint3d.ts';
import { zoneOf } from './core/thumbs.ts';
import { runStickOn } from './core/moveMode.ts';
import { Particles3d, readEffects, reducedMotion } from './core/particles3d.ts';
import { addLamps, createStage } from './core/stage.ts';
import { warmShare } from './tavern/hearthWarmth.ts';
import { prefixedStorage } from './core/storage3d.ts';
import { plateTrialOn, plateTrialState, sandboxStorage, trialEnv } from './core/plateTrial.ts';
import { setupBlockPlay3d } from './game/blockPlay3d.ts';
import { startStepTimings } from './game/stepTimings3d.ts';
import { toolShapesOf } from './people/held3d.ts';
import { setupBag3d } from './game/bag3d.ts';
import { setGuideHand, setGuideMoveMode } from './game/guideCard3d.ts';
import type { Inventory3d } from './game/inventory3d.ts';
import { createPrebuild } from './models/prebuild.ts';
import { setupDartsSwipe3d } from './game/dartsSwipe3d.ts';
import { setupItemUse3d } from './game/itemUse3d.ts';
import { setupRackPanel3d } from './charMaker/dummyPanel3d.ts';
import { setupShowcasePanel3d } from './game/showcasePanel3d.ts';
import { setupShowcase3d } from './room/showcase3d.ts';
import { setupRareFindLife3d } from './room/rareFindLife3d.ts';
import { setupTankBag3d } from './game/tankBag3d.ts';
import { setupFishShowTank3d } from './outdoors/fishShowTank3d.ts';
import { setupBedchamberLife3d } from './room/bedchamberLife3d.ts';
import { setupInteractive3d } from './room/interactive3d.ts';
import { StationWork3d, townSparks } from './room/stationWork3d.ts';
import { REALM_DOOR_ID, WORLD_MODE_KEY, landDoorOn, nearRealmDoor, worldModeOf } from './game/oneWorld.ts';
import { lazyForge } from './station/lazyForge.ts';
import { setupProgress3d, type Progress3d } from './game/progress3d.ts';
import { setupRoomDrops3d } from './game/roomDrops3d.ts';
import { setupRooms3d } from './game/rooms3d.ts';
import { setHandFor } from './game/toolTake3d.ts';
import { stageOpen } from './game/stageStore.ts';
import { placeOfRun, resumeRun3d, setupRuns3d } from './game/runs3d.ts';
import { createNextPlace, placeCode, quietMoment } from './game/lazyCode.ts';
import { setupSoundWire3d } from './game/soundWire3d.ts';
import { apartZoneAt } from './tavern/apartZones3d.ts';
import { addRenameRow3d } from './game/renameRow3d.ts';
import { addMenuExtras3d, addResetRow3d, addSettingsRows3d } from './game/settingsRows3d.ts';
import { setupPwa } from '../pwa/pwaClient.ts';
import { beginBarStart, clearBarStart, setupStartBar3d, startChoice } from './game/startBar3d.ts';
import { setupTapForgive3d } from './game/tapForgive3d.ts';
import { createRoomCues, roomItemWord } from './game/roomCues3d.ts';
import { setupRestore3d } from './game/restore3d.ts';
import { createHover3d } from './core/hover3d.ts';
import { createNearCue3d } from './core/nearCue3d.ts';
import { createRoomHand } from './core/handButton3d.ts';
import { setupLanternGlass3d } from './tavern/lanternGlass3d.ts';
import { setupTavernHud3d } from './game/tavernHud3d.ts';
import { groundY } from './blocks/blockLayout.ts';
import { U } from './kit.ts';
import { doorPoint, PARK_SHAPE, standable } from '@pixel-hotel/shared';
import { worldsLinks } from './game/worldsLinks.ts';
import { buildParkWorld } from './woods/woodsScene.ts';
import { OwnAvatar3d } from './people/ownAvatar.ts';
import type { Realm3d } from './realm/realm3d.ts';
import { setupDowsing3d } from './game/dowsing3d.ts';
import { setupPlacedMark3d } from './game/placedMark3d.ts';
import { RoomView3d } from './room/roomView.ts';
import { onFishIn } from './fx/fishModels3d.ts';
import { PIECE_FISH } from './models.ts';
import { onPlaygroundFurniture } from './models/playgroundFurniture.ts';
import { onShowpiece } from './models/showpieces.ts';
import { runTitle3d, titleGone } from './title/titleFlow.ts';
import { playArrival3d } from './title/arrival3d.ts';
import { registerShapeWorld } from './world.ts';
import { seasonWatch } from './game/seasonWatch.ts';
import { townDark } from './square/hourGrade.ts';
import { askGoSquare, squareEnabled } from './square/squareFlag.ts';
import { createHomeGo } from './game/homeGo3d.ts';
import { setupNameplates3d } from './people/nameplateWire3d.ts';
import { setupOnline3d } from './online/onlineTile3d.ts';
import { setupBigCatch3d } from './outdoors/bigCatchWire3d.ts';
import { setupSupplyHint3d } from './game/supplyHint3d.ts';
import { pageSearch } from '../api/pageQuery.ts';
import { runWorldEpoch, takeResetNote } from '../api/epoch.ts';
import { applyRankColors, RANKS_3D } from '../ui/rank.ts';

/** The open game, for the start-error path. */
let opened: LocalGameAPI | null = null;

const e2eAll = (): boolean => {
  const q = new URLSearchParams(pageSearch());
  return q.has('e2e') && !q.has('lazy');
};

/** The square may take this long to come at a start; then the tavern is shown (the square follows as soon as it can), ms. */
const SQUARE_WAIT_MS = 20_000;
/** The first quiet seconds are for the places and pictures that come in behind the start. */
const PREBUILD_START_MS = 3000;

async function start(): Promise<void> {
  const host = document.getElementById('game');
  const ui = document.getElementById('ui');
  if (!host || !ui) throw new Error('#game or #ui element missing');
  applyRankColors(ui, RANKS_3D); // the frames of rare things in the bag, the bar, the shops and the Book
  if (!webglAvailable()) return showNoWebgl();
  installButtonSpring(); // D18 T7: every button springs the same, with a short buzz
  installSmoothIcons(); // B0: baked 96 px block icons are shown smooth, pixel icons crisp
  installSharpIcons(); // 32 px pictures at whole screen pixels, everywhere
  installFamilyIcons(); // item pictures: only the approved family PNGs (the 2D sprite set is never loaded here)
  installThumbs3d(); // THUMBS 3D (flag off; ?thumbs3d=1): furniture pictures rendered from the real 3D models
  audio3d.start(); // sound wakes on the first tap (audio/audio3d.ts)
  audio3d.setPlace('title');
  await runTitle3d(); // the 3D title screen (title/): Play, coins, ease in; ?notitle skips
  // A new 3D save opens the 3D character maker first (charMaker/).
  // LAND PLATE TRIAL (?plate=1, core/plateTrial.ts): the game reads the real save but writes only to memory; cloud and online stay off.
  const plateTrial = plateTrialOn();
  const storage3d = plateTrial ? sandboxStorage(prefixedStorage(browserStorage())) : prefixedStorage(browserStorage());
  refuseNewerSave(storage3d); // before the takeover: a tab with the new version plays on
  // TWO TABS (api/tabGuard.ts): another tab with the game writes its last changes and stops, before this one reads the save.
  if (!plateTrial) await takeOverTab(() => opened?.giveWay() ?? false, browserTabDeps(previewName(location.pathname) ?? ''));
  const stillOurs = (): void => void opened?.ownsSave();
  window.addEventListener('storage', stillOurs);
  document.addEventListener('visibilitychange', stillOurs);
  refuseNewerSave(storage3d); // again: a new version may have opened during the wait above
  runWorldEpoch(storage3d, pageSearch(), Date.now()); // GREAT RESET (api/epoch.ts): an old-world save moves to an archive key, then a new game
  startStepTimings(storage3d, performance.now()); // 2.1
  performance.mark('pb-open');
  const game = await openGame3d(storage3d, Date.now, Math.random, () => takeEarlyMaker() ?? showMaker(runCharMaker3d, ui), (a) => { opened = a; a.onTakenOver(showOtherTabCard); }, startChoice(storage3d));
  if (!game.fresh) dropEarlyMaker(); // FIRST LOAD 6: a game was made in another tab while the maker stood here: that one opens
  // START BEHIND YOUR BAR (trial, game/startBar3d.ts): a new bar-start game begins its guide at the tap and its first evening.
  if (game.fresh === 'bar') beginBarStart(storage3d);
  else if (game.fresh) clearBarStart(storage3d);
  const { api } = game;
  installCrashGuard(() => api.flushSave()); // AD4 NO SILENT CRASH: after the start a real error shows one calm Reload card (core/crashGuard3d.ts)
  // FIRST LOAD 3 (game/lazyCode.ts): the tavern stands first, the other places' code comes after it; only the place this game opens on is asked
  // for now, so it comes in while the tavern is being built (a saved run; the town for a player who has served before).
  const runPlace = placeOfRun(await api.getRun());
  if (runPlace) placeCode[runPlace]().catch(() => undefined);
  // START IN THE TOWN (owner 3 Dec, flag only): a new game with the square on opens on the castle square (shared squareStart.ts).
  // CR2 (cold reader 8 Dec): a player who never served a guest stays in the tavern (renown 0); the square is a later guide step.
  const servedAny = game.fresh === null && squareEnabled() && (await api.getTavern()).renown.renown > 0;
  let toSquare = startsOnSquare(game.fresh, squareEnabled(), servedAny, runPlace !== null);
  if (toSquare) placeCode.town().catch(() => undefined);
  // FIRST LOAD 4: that player sees the square first, so his tavern is built when he walks in, and the title's picture stays until the square stands.
  const squareFirst = toSquare && !e2eAll();
  // FIRST LOAD 7: a saved run opens in the mine or the crypt, so there too the tavern is built when he comes back (runs3d.ts done).
  const runFirst = runPlace !== null && !e2eAll();
  if (plateTrial) api.commit(plateTrialState(api.state)); // the plate replaces the realm in memory (sandbox: never on the device)
  api.startClock();
  setCameraSnap(loadPrefs(storage3d).cameraSnap); // FREE ROTATION: Free (default) / Snap to quarters, read before any camera exists
  const { room, items, avatars } = game.room;

  // RoomView draws stand-ins immediately and requests only the models it needs.
  performance.mark('pb-stage');
  const stage = createStage(host, new THREE.Vector3(room.w / U / 2, 0.6, room.h / U / 2));
  addLamps(stage, room.w / U, room.h / U);
  // Outdoor kinds build their own ground (no tavern building): the lakeside, and the old farm once its code is in (game/places3d.ts farmHere).
  registerShapeWorld(PARK_SHAPE, () => buildParkWorld());
  performance.mark('pb-room');
  const checkSeason = seasonWatch();
  const view = new RoomView3d(stage.scene, room, items, squareFirst || runFirst);
  onPlaygroundFurniture(() => view.redrawLate());
  onShowpiece(() => view.redrawLate());
  onFishIn((id) => Object.values(PIECE_FISH).includes(id) && view.redrawLate());
  /** Window glass and the world's own night pieces follow night and day (also after every room redraw). */
  // The lit glass (lanterns, sconces, windows) wakes with the hall fire.
  const lightGlass = (): void => void (view.world.windowGlass.emissiveIntensity = (stage.night ? 1.3 : 0.15) * warmShare(stage.warmth, 0.25));
  const lightRoom = (): void => {
    lightGlass();
    view.world.night?.(stage.night);
    stage.setLamplit?.(view.world.lamplit ?? false, view.world.lampSpots);
    stage.setOpenAir?.(view.world.openAir === true);
    stage.setBackdrop?.(view.world.backdrop ?? yardSky(view.world, stage.night)); // T13C-5: the cellar lies in dark earth; a room with land round it has the hour's sky
  };
  setInterval(() => {
    if (checkSeason(Date.now()) !== undefined) view.refreshSeason();
    stage.setBackdrop?.(view.world.backdrop ?? yardSky(view.world, stage.night));
  }, 5000);
  stage.onNight(lightRoom);
  stage.onWarmth(lightGlass);
  view.onWorldRebuilt = lightRoom; // T13C-1: the building is rebuilt round a wall item (the kitchen hearth gives way)
  performance.mark('pb-room-done');
  const self = avatars[0]!;
  const me = new OwnAvatar3d(stage.scene, self.look, { x: self.x, y: self.y });
  /** CLAW 10 DEC: the room view is off screen (land, mine, crypt run): set once the runs exist (below). */
  let roomAway = (): boolean => false;
  me.ground = (p) => groundY(view.room, p);
  me.stepY = (p) => roomAway() ? 0 : view.barStepY(p);
  const rig = createCameraRig({ x: room.w / U / 2, z: room.h / U / 2 });
  // START BEHIND YOUR BAR: the first view of a new bar-start game sits between the avatar (behind the bar) and the table.
  const startTable = game.fresh === 'bar' ? items.find((i) => i.typeId === 'table') : undefined;
  const first = setupFirstView3d({ stage, rig, view, me, story: game.fresh === 'classic', focus: startTable ? { x: (self.x + startTable.x) / 2 / U, z: (self.y + startTable.y) / 2 / U } : null });
  if (game.fresh) void api.getPlayer().then((p) => playArrival3d(rig, ui, p.innName, game.fresh === 'bar')); // INTRO POLISH (title/arrival3d.ts): a new game only

  const panels = createPanels();
  // GB1 + G4 GEM FLIGHT CLARIFIED (owner 21 Dec): gems from quests, the guide and finds reach YOU: the pill turns the stone, clinks and
  // counts up at once (nothing flies up to the HUD), not boxed chips; in a run (its own pill) they stay chips.
  const popups = createGainPopups(ui, true, (n, head) => {
    const at = head();
    if (!at || mine.active || crypt.active || !moneyFly().canFly()) return false;
    moneyFly().arrive(n, { clink: true });
    return true;
  }, true);
  // 2.19 THE CHAT BUS (core/chatBus.ts): the chat drawer's lines (your phrases and typed lines, guests near you, important system lines).
  const chatBus = createChatBus(() => performance.now());
  let gold = 0;
  // ONE wallet-changed hook (RUN 3D-2 #1): a new gem count from the tavern store refreshes the bag, the HUD and the catalog. Set once the bag exists.
  let walletChanged = (): void => {};
  // THE HUD AND THE TAVERN (game/tavernHud3d.ts): top bar + Menu, chat wiring of the toast, tavern life, Board, welcome back, cloud, trade.
  const particles = new Particles3d(stage.scene); // AF2 particle kit: ONE pooled instanced mesh; the level row is in game/settingsRows3d.ts
  particles.setLevel(readEffects());
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const rayAt = (s: Screen): THREE.Raycaster => {
    ray.setFromCamera(ndc.set((s.x / innerWidth) * 2 - 1, -(s.y / innerHeight) * 2 + 1), closeEye ?? rig.camera);
    return ray;
  };
  /** The lens of a close look (pouring over the shoulder) while it is on screen: taps and marks go through what you see. */
  let closeEye: THREE.Camera | null = null;
  const seen = new THREE.Vector3();
  const toScreen = (p: THREE.Vector3): { x: number; y: number } => {
    if (!closeEye) return rig.toScreen(p);
    seen.copy(p).project(closeEye);
    return { x: ((seen.x + 1) / 2) * innerWidth, y: ((1 - seen.y) / 2) * innerHeight };
  };
  performance.mark('pb-hud');
  const { hud, toast, tavern, welcome, letter } = await setupTavernHud3d({
    api, ui, panels, popups, storage: storage3d, stage, view, me, particles, chatBus, toScreen,
    gems: (g) => {
      const changed = g !== gold;
      gold = g;
      if (changed) walletChanged();
    },
    bagChanged: () => void invRef?.refresh(),
    surprise: (r) => (showSurprise ? showSurprise(r) : void earlySurprises.push(r)),
  });

  performance.mark('pb-hud-done');
  /** The GameAPI answered with new items: the room, the tavern, the bag follow. */
  const itemsChanged = (next: FurnitureItem[]): void => {
    view.setItems(next);
    build.setItems(next);
    tavern.itemsMoved();
    void inventory.refresh();
    void tavern.store.refresh();
  };
  const build = setupBuild3d({
    skills: () => tavern.store.skills,
    api, scene: stage.scene, ui, view, toast, rayAt, toScreen, itemsChanged,
    away: () => roomAway(),
    viewCentre: () => view.groundPoint(rayAt({ x: innerWidth / 2, y: innerHeight / 2 })) ?? { x: me.pos.x, y: me.pos.y },
    showBackWalls: () => rig.showBackWalls(),
    setPlacing: (on) => invRef?.setPlacing(on),
    panelOpen: () => panels.open !== null,
    // MED-1: a build pan (Pieces list, a new ghost easing into view) takes the view like a player pan: the first-view framing stops.
    pan: (dx, dy) => {
      first.walked = true;
      rig.slide(dx, dy);
    },
    look: (dx, dy) => {
      first.walked = true;
      rig.pan(dx, dy);
    },
    lookEnd: () => rig.panEnd(),
    ended: () => rig.acted(),
    mouse: () => !modes.touch(),
    freeRect: () => freeArea(innerWidth, innerHeight),
    // AF5: a dust puff at the foot of a piece just placed (no camera move: never shake in the tavern).
    placed: (f) => particles.burst('dust', f.x, 0.05, f.z),
    // LR1: a build-mode tap on a block picks it up whole (common and rare; precious blocks refuse).
    pickBlock: (s) => blocks.pickUpAt(s),
  });
  build.setItems(await api.getItems());
  // Read first: a piece bought a moment ago may not be in the list yet.
  tavern.wish.placeWith(async (id) => {
    build.setItems(await api.getItems());
    build.startPlacing(id);
  });
  hud.addButton(build.build.button);

  // Blocks and plants (every room but the lakeside): place, stack, punch, plant, harvest, splice.
  const blocks = setupBlockPlay3d({
    api, ui, parent: stage.scene, canvas: stage.canvas, me, toast, popups, rayAt, particles,
    groundPoint: (r) => view.groundPoint(r),
    items: () => view.items,
    roomChanged: (r) => view.setBlockRoom(r),
    bagChanged: () => void invRef?.refresh(),
    busy: () => build.busy || panels.open !== null,
    // W4 NO BLOCKS IN ROOMS: one-world mode sets api.roomBlocks = false (below); the refusal toast's button walks out onto your land.
    roomBlocks: () => api.roomBlocks,
    openLand: () => void realmRef?.enter(),
    sweep: () => rows.sweep(),
  });
  blocks.setRoom(room);
  // ROOM DROPS: ground items of the room (breaks, harvests, the Drop button), stepped through the GameAPI and drawn here.
  const avatarAt = (): { x: number; y: number; z: number } => ({ x: me.c.root.position.x, y: me.c.root.position.y, z: me.c.root.position.z });
  const roomDrops = setupRoomDrops3d({ api, parent: stage.scene, toast, popups, avatar: avatarAt, stepY: p => me.ground?.(p) || view.barStepY(p), bagChanged: () => void invRef?.refresh(), active: () => !mine.active && !crypt.active && !realm.active });
  const rackPanel = setupRackPanel3d({ api, ui, panels, toast, view });
  const bagOutfit = setupAvatar3d({ api, ui, panels, me, look: self.look, addEntry: (open) => hud.addToMenu('avatar', 'Avatar', 'Avatar: your look', open), portrait: (url) => hud.setPortrait(url), dyed: () => void invRef?.refresh(), addWardrobeEntry: (open) => hud.addToMenu('wardrobe', 'Wardrobe', 'Wardrobe: your clothes, saved outfits and sets', open) });
  // I4 PHOTO MODE: a Menu tile; its code comes in at the first tap (photo/photoTile.ts).
  addPhotoMode({ api, ui, panels, toast, renderer: stage.renderer, pixel: () => stage.pixel, addToMenu: hud.addToMenu });

  /** THE BLOCK REALM (set up later, after the runs): the bag's hooks read it through this. */
  let realmRef: Realm3d | null = null;
  let invRef: Inventory3d | null = null;
  /** The mine and the crypt (set up later): the bar at the bottom follows the one that is on. */
  let runsRef: ReturnType<typeof setupRuns3d> | null = null;
  /** L2c THE CARNIVAL PET that follows you (pet/companion3d.ts; set up after the runs, the bag reaches it late). */
  let companion: Companion3d | null = null;
  /** YOUR DOG (dog/dog3d.ts; set up beside the cat, the bag reaches it late). */
  let dog: Dog3d | null = null;
  let progress: Progress3d | null = null;
  /** The player level (the mine's Worlds card gate). */
  let level = 1;
  /** SLOT + BAG at the smith's anvil (station/forge3d.ts), made after the progress screens. */
  let forge: ReturnType<typeof lazyForge> | null = null;
  // R21-HB-E SHOW ME (game/placedMark3d.ts): the bag's search points at a thing that stands in this room.
  const placedMark = setupPlacedMark3d({ scene: stage.scene, ui, view, rig, avatar: () => me.c.root.position, bagOwnsView: () => bagOwnsView(ui, rig) });
  // THE BAG AND THE CATALOG (game/bag3d.ts): hotbar, bag drawer, catalog.
  /** BUILT AHEAD (models/prebuild.ts): the models of the bag's furniture, a little at a time while the player stands still. Waits for the first picture. */
  let calm = (): boolean => false;
  const prebuild = createPrebuild(() => calm());
  const { inventory, catalog } = await setupBag3d({
    prebuild: prebuild.want,
    holdTool: id => me.c.equipTool(id),
    travel: (home) => {
      const open = home === 'mine' ? stageOpen('mine') && level >= MINE_UNLOCK_LEVEL : stageOpen(home === 'lakeside' ? 'lake' : 'land');
      return open ? () => places.goPlace(home) : null;
    },
    forge: () => (stageOpen('workshop') ? () => progress?.openForge() : null),
    bagOutfit,
    findOpened: (tier) => { audio3d.surprise(tier); if (!mine.active && !crypt.active) me.c.gesture('cheer', 900); },
    api, ui, panels, menu: hud.menu, toast, info: hud.info, view, build, blocks,
    realm: () => realmRef,
    gold: () => gold,
    showPlaced: (id) => placedMark.show(id),
    dropped: () => roomDrops.poke(),
    dropToward: () => { const a = realmRef?.active ? realmRef.yaw : rig.yaw; return { x: Math.sin(a), y: Math.cos(a) }; },
    run: () => runsRef?.mine.bar ?? runsRef?.crypt.bar ?? null,
    canOpenDrawer: (bag) => !mine.active && !crypt.active && (!build.busy || (bag && build.idleInTavern)) && !paint.active,
    wallet: (p) => {
      level = p.level;
      gold = p.wallet.gems;
      hud.setGold(gold);
    },
    onPlayer: (p) => { me.c.setToolShapes(toolShapesOf(p.gear)); rackPanel.onPlayer(p); progress?.onPlayer(p, inventory.inventory.furniture); companion?.onPlayer(p); dog?.onPlayer(p); },
    roomRedrawn: lightRoom,
    companion: { out: () => companion?.out() ?? null, toggle: async (id) => companion?.toggle(id) },
  });
  invRef = inventory;
  setHandFor((slot) => inventory.holdSlot(slot));
  walletChanged = () => void inventory.refresh();
  await inventory.refresh();

  performance.mark('pb-bag-done');
  const worldMode = worldModeOf(new URLSearchParams(pageSearch()).get('world'), storage3d.get(WORLD_MODE_KEY));
  if (worldMode === 'one') api.roomBlocks = false; // W4: new blocks and block seeds go on the land, not in rooms (device pref, not the save)
  // THE ROOMS (game/rooms3d.ts): the room switch and its Worlds cards, paint mode, the Room panel, the lakeside.
  const { places, paint, roomPanel, lake, fishmonger } = setupRooms3d({
    rig,
    inRun: () => mine.active || crypt.active,
    api, ui, panels, toast, popups, scene: stage.scene, view, me, first, build, blocks, roomDrops, tavern, hud, worldMode, rayAt, lightRoom,
    gold: () => gold,
    unseen: (swap) => unseenSwap(stage.renderer, stage.scene, () => rig.camera, swap),
    storage: storage3d,
    guideOn: () => progress?.guideOn() ?? true,
    enterRealm: async () => (realmRef ? realmRef.enter() : false),
    surprise: (r) => (showSurprise ? showSurprise(r) : void earlySurprises.push(r)), // the event chest on the square
    found: (finds) => void inventory.found(finds),
    castStarted: () => closeSurpriseCard?.(),
    petOut: () => companion?.out() ?? null,
    warm: (o, scene) => void stage.renderer.compileAsync(o, rig.camera, scene as THREE.Scene).catch(() => undefined),
    refresh: () => inventory.refresh(),
    setPlacing: (on) => invRef?.setPlacing(on),
    // CS1 THE CASTLE SQUARE (flag off by default; ?square=1 or Settings > Debug): its stalls buy through the catalog's own flows.
    ...(squareEnabled()
      ? {
          square: {
            // CS3: every stall kind (blocks, styles, hats, the potion shelf, the pack card) and the smith's Forge door.
            buys: {
              ...catalog.buys,
              buySeeds: (seed: string) => catalog.buys.buySeeds(seed as Parameters<typeof catalog.buys.buySeeds>[0]),
              openForge: () => void forge?.open(),
            },
            // CS4: each stall's buys go through GameAPI.buyAtStall (it refuses what that stall does not sell now; same rule, price, ledger).
            buysAt: (stall: StallId) => {
              const b = catalog.stallBuys(stall);
              return { ...b, buySeeds: (seed: string) => b.buySeeds(seed as Parameters<typeof b.buySeeds>[0]), openForge: () => void forge?.open() };
            },
            // TM3: on the big town the sun's shadow box follows the avatar (core/sunFollow.ts); null = back to the room's middle.
            sunFollow: (at: { x: number; z: number } | null) => stage.sunFollow(at),
            hudForSquare: (on: boolean) => {
              invRef?.setSquare(on); // browse in public places, keep normal inventory in the realm
              build.build.button.hidden = on;
              document.body.classList.toggle('in-square3d', on); // the letter envelope waits out of sight here (updateLetter3d.css)
            },
          },
        }
      : {}),
  });
  performance.mark('pb-rooms-done');
  // THE RUNS (game/runs3d.ts): the dig mine, the crypt and the block realm, their Worlds cards; a saved run resumes.
  const modes = createMoveModes3d(storage3d, () => mine.active || crypt.active, () => realmRef?.active ?? false);
  // TWO THUMBS (?controls=thumbs): body classes for the run cluster + the first-time stick hint (core/stickHint3d.ts).
  const stickHint = createStickHint3d(ui, {
    storage: storage3d,
    styleOn: () => modes.controls() === 'thumbs' && modes.chosen !== 'tap',
    leftHand: () => modes.leftHand,
    inActZone: (at) => zoneOf(at.x, at.y, modes.thumbCtx('run')) === 'act',
  });
  // SURPRISE LADDER V3: the opening is made near the end of start(); a pouch opened before that waits here.
  let showSurprise: ((r: OpenRequest) => void) | null = null;
  let closeSurpriseCard: (() => void) | null = null;
  let chestDue = (): boolean => false; // a chest opens or waits (surprise, below)
  const earlySurprises: OpenRequest[] = [];
  /** FIRST LOAD 7: the game opened in a saved run: the tavern is built only now; the first view had no furniture to frame, so it is framed again. */
  const buildHeld = (): void => {
    view.release();
    first.arrived(view.room);
  };
  const runs = setupRuns3d({
    buildHeld,
    found: (finds) => void inventory.found(finds),
    api, ui, stage, me, toast, popups, view, rig, places, panels, blocks,
    refresh: () => inventory.refresh(),
    hand: () => inventory.runHand,
    barChanged: () => inventory.runChanged(),
    visitKitchen: crop => void tavern.visitKitchen(crop),
    pinHarvest: async id => {
      if (!realmRef?.active) return;
      await inventory.refresh();
      if (realmRef?.active) await inventory.pinPurchase(id);
    },
    showOpenSign: (on) => hud.showOpenSign(on),
    level: () => level,
    runStick: () => runStickOn(modes.controls()),
    thumbs: () => modes.thumbs(),
    floorPing: (at) => stickHint.floorPing(at),
    steerOk: () => panels.open === null && !hud.menu.isOpen,
    stick: () => input.stick.vec,
    releaseStick: () => input.stick.release(),
    moveMode: modes.moveMode,
    petDog: (at, toScreen) => dog?.tapLand(at, toScreen) ?? false,
    quickBreak: () => rows.quickBreak(),
    sweep: () => rows.sweep(),
    oneWorld: landDoorOn(worldMode), // FH-B: the garden door to the land (push-through, the land's door back) is on for everyone
    lake,
  });
  performance.mark('pb-runs-done');
  runsRef = runs;
  const { mine, crypt, realm } = runs;
  realmRef = realm;
  roomAway = () => mine.active || crypt.active || realm.active;
  // Owner 7 Dec: Respawn in the Menu, on the land only.
  const respawnTile = hud.addToMenu('leave', 'Respawn', 'Respawn: back to your doorstep', () => void realm.respawn());
  realm.onActive((on) => {
    respawnTile.style.display = on ? '' : 'none';
  });
  // THE LIVING TAVERN SOUND (game/soundWire3d.ts): the hour's darkness for birds / crickets, the realm block under the feet for footsteps.
  setupSoundWire3d({ dark: () => realm.skyDark() ?? townDark(stage.night), blockUnderFeet: () => realm.blockUnderFeet(), areaProbe: () => realm.areaProbe() });
  // KITCHEN APART step 2 (tavern/apartZones3d.ts): the brewhouse / kitchen / hall sound bed by where the avatar stands (D19 zone beds).
  audio3d.setIndoorSource(() => (roomAway() ? null : apartZoneAt(view.room, me.c.root.position.x, me.c.root.position.z)));
  // ST3-3 NAMEPLATES: depth-tested plates over named people (people/nameplateWire3d.ts); the own avatar never has one.
  const names = setupNameplates3d({
    scene: stage.scene, camera: rig.camera, api, storage: storage3d, roomId: () => view.room.id,
    own: () => ({ x: me.c.root.position.x, z: me.c.root.position.z }),
    away: () => mine.active || crypt.active || realm.active || panels.open === 'forge' || forge?.scene?.on === true || panels.open === 'stash' || panels.open === 'taps' || panels.open === 'casks' || panels.open === 'aquarium', // no name through a station's slots
    viewH: () => stage.canvas.clientHeight || innerHeight,
  });
  chatBus.on((l) => { if (l.who) names.plates.noteSaid(l.who, performance.now()); });
  const rows = addSettingsRows3d({ stuck: () => void (realm.active ? realm.respawn() : places.toEntrance().then((ok) => ok || toast('One moment, then try again.'))), names, menu: hud.menu, storage: storage3d, toast, particles, welcome, letter, worldMode, modes, releaseStick: () => input.stick.release(), thumbsChanged: () => stickHint.sync(), snapNow: () => rig.snapNow() });
  // F5-10 OLD-HAND START: Settings > Controls 'First-hour guide' (skip / bring back). Owner 18 Dec: a new game always starts the guide, no question.
  addOldHandSetting({ api, menu: hud.menu, ui, toast });
  addRenameRow3d({ api, menu: hud.menu, ui, toast, name: (await api.getPlayer()).name });
  let placesIn = (): void => {};
  /** The first place stands and the browser has had a quiet moment: the offline worker may fetch the whole game now. */
  const firstShown = new Promise<void>((done) => (placesIn = done));
  void firstShown.then(() => window.setTimeout(() => stage.quality.startProbe(), PROBE_START_MS)); // 2.9: only with the Auto flag on
  // A1 INSTALLABLE APP (pwa/pwaClient.ts): the service worker (production only), the 'New version' chip, Settings > App rows.
  // U1: the chip names the new Quill letter and waits while the player is busy (a run, a pour, a panel, the menu, building).
  setupPwa({
    ui, menu: hud.menu, toast, prod: import.meta.env.PROD && !plateTrial,
    saveBeforeReload: () => api.save(),
    firstShown,
    quiet: () => !mine.active && !crypt.active && !realm.active && !tavern.pour.waiting && !tavern.closeUp && panels.open === null && !hud.menu.isOpen && !build.busy && !ui.querySelector('.letter-card:not([hidden])'),
    placeKey: () => (mine.active ? 'mine' : crypt.active ? 'crypt' : realm.active ? 'realm' : `room:${view.room.id}`),
  });
  // The end-to-end tools read the places through __ph3d: every part is set up first (?e2e&lazy keeps the real way in).
  if (e2eAll()) await Promise.all([runs.load('mine'), runs.load('crypt'), runs.load('land'), places.loadTown()]);
  await resumeRun3d(api, runs); // a saved run opens in its own place: its code first, so the tavern never shows in between
  if (runFirst && !mine.active && !crypt.active) buildHeld(); // it did not open (no line): you are in the tavern
  /** The run that owns the screen and the input (the mine, the crypt or the realm), or null in a room. */
  const runOn = () => (mine.active ? mine : crypt.active ? crypt : realm.active ? realm : null);
  // L2c THE CARNIVAL PET (pet/companion3d.ts): the pet you let out follows you in rooms and on the square; hidden in runs and the land.
  companion = setupCompanion3d({ api, scene: stage.scene, me, toast, viewYaw: () => rig.yaw, away: () => runOn() !== null, closeUp: () => tavern.closeUp });
  companion.onPlayer(await api.getPlayer());
  // The cat and the usable pieces (lamps, music box, the bard's stool, the pet basket): their own modules.
  const cat = setupCat3d({ api, scene: stage.scene, view, me, ui, toast, sfx: (n) => audio3d.sfx(n),
    guestSeats: () => tavern.store.view.guests.flatMap((g) => (g.seat ? [g.seat] : [])), guestUnder: (ray) => view.room.kind === 'shop' && tavern.guestUnder(ray) });
  // YOUR DOG (dog/dog3d.ts): once adopted at the castle square it walks with you everywhere but the mine and the crypt.
  dog = setupDog3d({
    api, ui, me, view, toast, sfx: (n) => audio3d.sfx(n),
    away: () => mine.active || crypt.active,
    onLand: () => realm.active,
    place: () => (realm.active ? 'land' : places.beach()?.inBeach ? 'beach' : view.room.kind === 'lakeside' ? 'woods' : null),
    busy: () => panels.open !== null || hud.menu.isOpen || build.busy || paint.active || lake.fishing || lake.pond.fishing,
    cat: () => cat.spot,
    pet: () => companion?.shown ?? null,
    guestUnder: (ray) => view.room.kind === 'shop' && tavern.guestUnder(ray),
    yaw: () => (realm.active ? realm.yaw : rig.yaw),
    landFree: (x, y, z) => { const g = realm.e2e.grid; return !!g && standable(g, Math.floor(x), Math.round(y), Math.floor(z)); },
    found: () => void inventory.refresh(),
  });
  dog.onPlayer(await api.getPlayer());
  const usables = setupItemUse3d({ api, scene: stage.scene, view, panels, toast, sfx: (n) => audio3d.sfx(n), tune: (n) => audio3d.tune(n), itemsChanged, night: () => stage.night, petAdopted: (n) => cat.setPet(n), renamePet: () => void cat.rename(),
    rehearsalOwner: () => {
      const p = tavern.store.player;
      return view.room.kind === 'hotel' && view.room.id === p.hotelRoomId && view.room.ownerId === p.id &&
        !runOn() && !build.busy && !paint.active && panels.open === null && !hud.menu.isOpen ? p.id : null;
    },
    afterUse: (i, r) => {
      interactive.afterUse(i, r);
      if (r.kind !== 'music' || i.typeId !== 'applause_bell' || view.room.kind !== 'shop' || i.roomId !== view.room.id) return;
      const bell = view.centreOf(i.uid);
      if (bell) tavern.react(bell, 4, 'cheer');
    },
  });
  // D9 FURNITURE THAT DOES THINGS + D5 A SHORT NIGHT (room/interactive3d.ts; look and sound only, table shared/data/interactiveFurniture.json).
  // THE WORKSTATIONS AT WORK (24 Dec, room/stationWork3d.ts): rest and work of the stove, vat, tap, table, pump, oven and anvil. Look only.
  const stationWork = new StationWork3d({
    view, particles, sfx: (n) => audio3d.sfx(n),
    machines: () => (view.room.kind === 'shop' ? machineStates(tavern.store.view, Date.now()) : new Map()),
    prepping: () => tavern.prepping(), pouring: () => null, // the big cask of the close look stands over the tap stand (tavern/pourScene3d.ts)
    stirring: () => tavern.stirring(),
    brewed: (uid) => {
      const brew = tavern.store.view.brews.find((b) => b.barrelUid === uid);
      return brew ? 1 - brewReadyInMs(brew, Date.now()) / brewLengthMs(brew, tavern.store.skills) : 0;
    },
  });
  audio3d.onAnvil = (delays) => townSparks(particles, delays);
  const interactive = setupInteractive3d({ scene: stage.scene, work: (uid) => stationWork.poke(uid), view, ui, sfx: (n) => audio3d.sfx(n), tune: (n) => audio3d.tune(n), toggleLight: (uid) => usables.toggleLook(uid), hour: () => new Date().getHours(), lying: () => me.c.lying });
  // C5 SHOWCASE PIECES: what a curio shelf / best-catch plaque shows (room/showcase3d.ts) and its panel (game/showcasePanel3d.ts).
  const showcaseThings = setupShowcase3d({ scene: stage.scene, view, api, picking: () => panels.open === 'showcase' });
  // RF-A3: the moving parts of the 12 rare-find pieces (room/rareFindLife3d.ts; look only).
  const rareFindLife = setupRareFindLife3d({ view });
  // D14: a fish tank shows the fish YOU caught, swimming (outdoors/fishShowTank3d.ts; look only).
  const tankBag = setupTankBag3d({ api, ui, panels, view, rig, toScreen, itemsChanged }); // 30 DEC: and you choose which fish swim in it (game/tankBag3d.ts)
  const fishTanks = setupFishShowTank3d({ scene: stage.scene, view, api, open: (uid) => tankBag.open(uid) }); // T15C-2: a tap on a tank makes its fish dart
  // MI-1: the Starcanopy's drifting stars and the rocking chair (rocks while you sit in it) (room/bedchamberLife3d.ts; look only).
  const bedLife = setupBedchamberLife3d({ view, me: () => ({ seated: me.c.seated, lying: me.c.lying, at: me.c.pos }) });
  const showcase = setupShowcasePanel3d({ api, ui, panels, toast, view, itemsChanged, sfx: () => audio3d.sfx('place') });
  // TAP FORGIVENESS (game/tapForgive3d.ts): a near miss aims at the nearest usable thing (NOTES 3D TAP FORGIVENESS).
  const forgive = setupTapForgive3d({ view, rayAt, toScreen, tavern: () => (view.room.kind === 'shop' ? tavern.store.view : null), pourWaiting: () => tavern.pour.waiting, station: (item, ray) => tavern.station(item, ray) });
  // DARTS 2.0 (game/dartsSwipe3d.ts): drag from a dartboard = aimed throw; a plain press keeps the one-tap throw.
  setupDartsSwipe3d({
    ui, rayAt, pick: (r) => view.pick(r), isBoard: (i) => i.typeId === 'dartboard',
    free: () => !runOn() && panels.open === null && !hud.menu.isOpen && !build.busy && !paint.active,
    throwAimed: (i, s) => usables.throwAimed(i, s), tapFallback: (i) => usables.use(i),
    cancelled: () => toast('Throw cancelled.'),
  });
  // Progress screens (game/progress3d.ts): Workshop, Book, Quests + card, Skills, Packs, first-steps guide, level / xp / gems.
  progress = setupProgress3d({
    roomBlocks: () => api.roomBlocks,
    api, ui, panels, toast, popups, info: hud.info, canvas: stage.canvas, scene: stage.scene, toScreen,
    addToMenu: (icon, label, title, on) => hud.addToMenu(icon, label, title, on),
    menuOpen: () => hud.menu.isOpen,
    setLevel: (lv, part, title) => hud.setLevel(lv, part, title),
    setLevelGift: (on) => hud.setLevelGift(on),
    setTradeGold: (g) => hud.setTradeGold(g),
    refresh: () => inventory.refresh(),
    roomKind: () => view.room.kind,
    room: () => view.room,
    avatar: avatarAt,
    world: () => view.world,
    walkTo: (at, arrive) => {
      first.walked = true;
      rig.acted();
      void api.walk({ x: at.x * U, y: at.z * U }).then((path) => (path ? me.follow(path, arrive, true) : arrive()));
    },
    roomItems: () => view.items,
    itemTop: (uid) => view.topOf(uid),
    nudge: (dx, dy) => rig.pan(dx, dy, true),
    bagOwnsView: () => bagOwnsView(ui, rig) || placedMark.looking,
    homeView: () => rig.resetYaw(),
    yaw: () => rig.yaw, // TURN STEP (13 Dec): the guide ticks a real turn of the view
    zoomOut: (f) => rig.zoomVisit(f),
    holdZoom: () => rig.holdVisit(),
    guestSpots: () => tavern.guestSpots(),
    guestTop: () => tavern.guideGuest(),
    walking: () => me.c.walking,
    buildOn: () => build.build.on,
    placing: () => (build.placer.active && build.placer.typeId ? { typeId: build.placer.typeId, valid: build.placer.valid } : null),
    runOn: () => (mine.active ? 'mine' : crypt.active ? 'crypt' : null),
    fishing: () => lake.fishing || lake.pond.fishing,
    chestDue: () => chestDue(),
    // START IN THE TOWN: on the square the guide points at Worlds and pulses the pin its step needs (shared squareStart.ts).
    // F7a: places.away() is a boolean (the old `=== null` was never true, so the square guide never ran).
    onSquare: () => (places.square()?.inSquare ?? false) && !places.away(),
    // FH-B LAND CHAPTER: the land is reached by the tavern's garden door, so a land step points at that door (not at Worlds).
    oneWorld: landDoorOn(worldMode),
    landDoorSpot: () => places.realmDoorSpot(),
    walkToLandDoor: () => void (places.realmDoorSpot() && places.walkToDoor(REALM_DOOR_ID)),
    // W8 "YOUR LAND": off the land a land step points at Worlds; on the own land the land_walk step ticks and the deed card shows once.
    inRealm: () => realm.active,
    doll: me.c.root,
    landFree: (x, y, z) => { const g = realm.active ? realm.e2e.grid : null; return g ? standable(g, Math.floor(x), Math.round(y), Math.floor(z)) : null; },
    goTour: (place) => {
      if (place === 'world') return worldsLinks()?.goWild() ?? false;
      if (place === 'cellar') places.goCellar();
      else if (place === 'square') places.goSquare();
      else if (place !== 'any') places.goPlace(({ tavern: 'shop', garden: 'realm', room: 'hotel', park: 'lakeside', crypt: 'dungeon', mine: 'mine' } as const)[place]);
      return true;
    },
    turnipBag: () => ({
      count: inventory.inventory.materials.turnip_seed ?? 0,
      held: inventory.held === 'turnip_seed',
      open: inventory.drawer.isOpen,
    }),
  });
  forge = lazyForge({
    api, ui, panels, me, scene: stage.scene, toScreen,
    here: () => (places.square()?.inSquare ?? false) && !places.away(),
    bagChanged: () => {
      void inventory.refresh();
      void tavern.store.refresh();
    },
    gear: () => progress?.openForge(),
  }, toast);
  const startBar = setupStartBar3d({
    api, ui, panels, toast, storage: storage3d, menu: hud.menu,
    room: () => view.room,
    items: () => view.items,
    tilt: (uid, yaw, roll) => view.tilt(uid, yaw, roll),
    inTavern: () => view.room.kind === 'shop' && !mine.active && !crypt.active,
    busy: () => tavern.pour.waiting || tavern.store.view.tray.length > 0 || tavern.store.view.serveQueue.length > 0,
    setNight: (on) => stage.setNight(on),
    // The note's 'See my land' goes straight to the realm (B1 S3); the Worlds panel stays the fallback while a run blocks it.
    openLand: () => {
      if (!mine.active && !crypt.active) void (places.away() ? Promise.resolve() : realm.askEnter());
      else panels.show('travel');
    },
  });
  // The emote wheel and the chat drawer (core/chatWire3d.ts). chatLive is bound once online exists (S3 live chat shows the bar).
  const chatLive = { on: (): boolean => false };
  const { emotes, chat } = setupChatEmotes3d(chatBus, {
    chatLive: () => chatLive.on(),
    ui, panels, me, toast,
    column: ui.querySelector<HTMLElement>('.hud3d-col'),
    night: () => tavern.store.view.night !== null,
    react: (from, n, g) => tavern.react(from, n, g === 'wave' ? 'wave' : 'cheer'),
    blocked: () => mine.active || crypt.active || hud.menu.isOpen || build.busy || paint.active,
    canOpenChat: () => !mine.active && !crypt.active && panels.open === null && !hud.menu.isOpen,
  });
  // HUD CUT (owner 2 Dec): the emote wheel opens from a Menu tile (and T, and the chat drawer's wheel button); its round button is hidden (hud3d.css).
  hud.addToMenu('emotes', 'Emotes', 'Emotes and phrases (T)', () => emotes.open());
  hud.addToMenu('rooms', 'Rooms', 'Rooms in the Grand Hotel', showHotelRooms);
  // ONLINE (online/onlineTile3d.ts, owner 7 Dec late): part of every cloud-save build (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL); else null and nothing is added.
  const online = setupOnline3d({ env: trialEnv(import.meta.env) as Record<string, string>, storage: storage3d, openAccount: () => { if (panels.open !== 'account') panels.toggle('account'); }, scene: stage.scene, me, look: self.look, roomId: () => view.room.id, away: () => mine.active || crypt.active || realm.active, addToMenu: hud.addToMenu, toast, chat: chatBus, toScreen, plates: names.plates,
    // S2: visit a suite by public name (online/visit3d.ts) + the own suite as a live room.
    shown: () => ({ room: view.room, items: view.items }),
    wave: () => emotes.play('wave'),
    sparkle: (x, y, z) => particles.burst('dust', x, y, z, 14, [1, 0.83, 0.35]),
    visits: { api, ui, panels, seats: places.seats, show: places.showVisit, openSuite: places.openSuite, attach: places.attachVisit, playing: () => panels.open === null && !places.switching },
  });
  if (online) chatLive.on = () => online.chatOn;
  // L2e S3 THE BIG CATCH (outdoors/bigCatchWire3d.ts; flag OFF, ?bigcatch=1): the park card, the Old One in the pond, the Today board line.
  const bigCatch = setupBigCatch3d({
    api, ui, scene: stage.scene, env: trialEnv(import.meta.env) as Record<string, string>, storage: storage3d, toast,
    inPark: () => view.room.kind === 'lakeside' && !mine.active && !crypt.active && !realm.active,
    splash: (x, y, z, n) => particles.burst('foam', x, y, z, n, [0.86, 0.94, 1]),
    sound: () => audio3d.sfx('splash'),
  });
  await inventory.refresh();
  hud.showOpenSign(view.room.kind === 'shop');
  hud.setHotelPill(places.keyNow());
  audio3d.setPlace(roomSound(view.room));
  const stats = addMenuExtras3d(hud.menu, stage.renderer, api, toast); // sound, debug stats, save file, cave debug
  addResetRow3d(hud.menu, ui, storage3d, browserStorage(), () => api.halt()); // RESET ACCOUNT: the red row at the bottom of Settings
  if (game.notice) toast(game.notice);
  const resetNote = takeResetNote(storage3d); // GREAT RESET: the one-time 'The world was reset' note
  if (resetNote) toast(resetNote);
  api.onSaveTrouble(toast); // SAFE LOAD: a write that fails is told once

  // NEAR CUE (core/nearCue3d.ts): the one usable thing beside you lights up; a tapped one flashes and stays lit until you are there.
  const roomCues = createRoomCues({ view, forgive, tavern: () => (view.room.kind === 'shop' ? tavern.store.view : null) });
  let gear: Player['gear'] | null = null;
  const restore = setupRestore3d({ api, ui, view, me, toast, particles, refresh: () => inventory.refresh(), rebuilt: (r) => { view.mended(r); build.setItems(view.items); void tavern.store.refresh(); } });
  let gearAt = -Infinity;
  const nearCue = createNearCue3d({
    ui,
    stage: () => {
      if (mine.active || crypt.active) return null; // the mine and the crypt name their action on its button
      if (performance.now() - gearAt > 1000) (gearAt = performance.now()), void api.getPlayer().then((p) => (gear = p.gear));
      if (realm.active) return realm.cueStage();
      const at = me.c.root.position;
      return {
        key: `${view.room.id}:${view.room.kind}`, scene: stage.scene, toScreen, me: { x: at.x, z: at.z }, walking: me.c.walking,
        cues: () => places.current.cues?.() ?? (places.own ? [...roomCues(), ...restore.cues(), ...tavern.gifts.cues()] : []),
      };
    },
    busy: () => panels.open !== null || hud.menu.isOpen || inventory.drawer.isOpen || build.busy || paint.active || chat.isOpen || lake.fishing || tavern.pour.waiting || tavern.closeUp || me.c.seated
      || ui.querySelector('.stage3d:not([hidden]), .letter-card:not([hidden]), .deed3d:not([hidden])') !== null || document.querySelector('.confirm-shade') !== null,
    has: (tool) => gear === null || hasTool(gear, tool),
  });
  const cueTap = (at: { x: number; y: number }): void => void (!lake.fishing && !build.busy && nearCue.tapped(at));
  // INPUT (core/inputRouter3d.ts): press, tap, hold, drag, pinch and the stick go to the run, the paint, the pour, building, the lake,
  // the blocks, the place or a walk. The guide's walking step names the active control.
  setGuideMoveMode(modes.moveMode);
  setGuideHand(() => (modes.controls() === 'thumbs' && modes.leftHand ? 'right' : 'left'));
  // C1 LANTERN GLASS (tavern/lanternGlass3d.ts): a tap shows an info card instead of using the thing.
  const glass = LANTERN_GLASS_ENABLED ? setupLanternGlass3d({
    ui, canvas: stage.canvas, rayAt, view,
    pickBlock: (r) => blocks.blocks.pick(r), pickPlant: (r) => blocks.plants.pick(r),
    pickGuest: (at) => { const c = forgive.choose(at); return c !== null && c !== 'exact' && c.cand.ref.kind === 'guest' ? c.cand.ref.id : null; },
    tavern: () => (view.room.kind === 'shop' ? tavern.store.view : null),
  }) : null;
  if (glass) hud.addSignButton(glass.button);
  const input = setupInputRouter3d({
    api, canvas: stage.canvas, ui, panels, menu: hud.menu, rig, view, me, modes, rayAt, runOn, realm, build, paint, blocks, lake, places, cat, dog, story: (at) => progress?.storyTap(at, rayAt(at).ray) ?? false, usables, showcase: { tap: (r) => (!runOn() && restore.tap(r)) || rackPanel.tap(r) || fishTanks.tap(r) || showcase.tap(r) }, interactive, forgive, inventory,
    walked: () => (first.walked = true),
    mineOrCrypt: () => mine.active || crypt.active,
    fight: () => crypt.active,
    pour: tavern.pour.control,
    slotsAt: (at) => tavern.slotsAt(at, rayAt(at)),
    answer: (at, thing) => {
      runs.tapPing(at);
      if (thing) audio3d.sfx('click');
      cueTap(at);
    },
    taken: cueTap,
    noWay: () => toast('There is no way there.'),
    bubble: (at) => nearCue.bubbleAt(at),
    tapOrderDisc: tavern.tapOrderDisc,
    pourPass: (fn) => tavern.pour.setPassTap(fn),
    ...(glass ? { glass } : {}),
    ...(online ? { people: online.card } : {}),
    hint: stickHint,
  });
  const { stick, stickWalk } = input;
  // THE HAND BUTTON in rooms, on the square, in the park and on the beach (core/handButton3d.ts): only while a usable thing is lit.
  const roomHand = createRoomHand(ui, {
    use: () => (realm.active || paint.active ? null : nearCue.use),
    down: () => {
      const use = nearCue.use;
      if (use) input.hand.down(use.at);
    },
    up: () => input.hand.up(),
  });
  // PC HOVER (core/hover3d.ts): the mouse over a thing or a door shows a hand and one word.
  const hover = createHover3d({
    ui, canvas: stage.canvas,
    word: (at) => {
      if (panels.open !== null || hud.menu.isOpen || build.busy || paint.active || lake.fishing || tavern.pour.waiting || tavern.closeUp) return null;
      if (!realm.active && !runOn() && places.own && view.room.kind === 'shop') {
        const aim = nearCue.bubbleAt(at) ?? at;
        const disc = input.discAt(aim);
        const inHand = blocks.handAt(aim);
        if (!inHand && forgive.guideDoorAt(aim)) return 'Go';
        const ray = disc === null ? input.roomAim(aim, inHand).r : rayAt(aim);
        if (disc === null && restore.spots().some((s) => ray.ray.intersectsBox(s.box))) return 'Repair';
        const word = tavern.hoverWord(ray, disc, (item) => roomItemWord(item, forgive));
        if (word || disc !== null) return word;
        return view.pickDoor(ray) ? 'Go' : null;
      }
      return nearCue.hovered(at) ?? (!realm.active && !runOn() && view.pickDoor(rayAt(at)) ? 'Go' : null);
    },
  });
  // FREE ROTATION: the on-screen rotate control (turn left, compass, turn right) drives whichever camera is on (room, run or realm).
  const rotate = setupRotateControl3d(ui, () => runOn() ?? rig);

  // SURPRISE LADDER V2 (fx/surpriseOpen3d.ts + ui/surpriseCard.ts): the one opening for every pouch and chest; V3..V9 call surprise.open(). Draws only.
  const surprise = setupSurprise3d({
    scene: () => me.c.root.parent ?? stage.scene,
    avatar: () => me.c.root.position,
    busy: () => tavern.pour.waiting || tavern.closeUp || panels.open !== null || hud.menu.isOpen || inventory.drawer.isOpen || build.busy || paint.active || chat.isOpen || lake.fishing || lake.pond.fishing ||
      (!mine.active && !crypt.active && cardUp(ui, 'chest') !== null) || // one card at a time (ui/cardTurn.ts)
      foeNear(mine.active ? mine.run : crypt.active ? crypt.run : null) || ui.querySelector('.confirm-shade') !== null,
    run: () => { const r = mine.active ? mine.run : crypt.active ? crypt.run : null; return r && `${mine.active ? 'mine' : 'crypt'}:${r.seed}`; },
    reduced: () => reducedMotion() || loadPrefs(storage3d).reduceEffects,
    sound: (t) => audio3d.surprise(t),
    card: createSurpriseCard({ ui, nameOf: itemName, iconOf: anyItemIconUrl, compact: () => mine.active || crypt.active }),
  });
  showSurprise = surprise.open;
  chestDue = () => surprise.showing || surprise.waiting > 0;
  closeSurpriseCard = surprise.closeCard;
  earlySurprises.forEach(surprise.open);

  // LEARNING RECIPES (tavern/recipes3d.ts): the recipe book and its one card at a calm moment; nothing while the switch is off.
  const recipes = setupRecipes3d({
    api, ui, panels, toast, tavern: () => tavern.store.view, make: tavern.makeRecipe,
    where: (id) => ingredientHint(id, tavern.store.player.materials, stageOpen('land')),
    inTavern: () => !roomAway() && (view.room.id === tavern.store.view.roomId || view.room.kind === 'cellar'),
    inRun: () => mine.active || crypt.active,
    busy: () => roomAway() !== realm.active || tavern.pour.waiting || tavern.closeUp || panels.open !== null || hud.menu.isOpen || inventory.drawer.isOpen || build.busy || paint.active || chat.isOpen || lake.fishing || me.c.walking
      || ui.querySelector('.confirm-shade, .stage3d:not([hidden]), .letter-card:not([hidden]), .deed3d:not([hidden])') !== null,
    sound: () => audio3d.sfx('perfect'),
  });

  // A test hook for the console and later end-to-end checks (only with ?e2e in the address).
  if (new URLSearchParams(pageSearch()).has('e2e')) Object.assign(window, { __ph3d: { nearCue, panels, toast, surprise, particles, startBar, emotes, api, roomDrops, tavern, rig, me, build, inventory, places, view, blocks, lake, fishmonger, stage, mine, crypt, realm, doorPush: runs.push, cat, dog, usables, interactive, stationWork, showcase, paint, roomPanel, forgive, forge, stick, stickWalk, chatBus, chatDrawer: chat, invDrawer: inventory.drawer, bigCatch, companion, prebuild } });

  // A4 OUT OF SUPPLY LINE (game/supplyHint3d.ts): one line in the tavern when nothing can be served ("Out of turnips: grow more on your land").
  const supply = setupSupplyHint3d({ api, ui,
    warnLowAle: (line) => progress?.warnLowAle(line) ?? false,
    inTavern: () => view.room.kind === 'shop' && runOn() === null && !(places.square()?.inSquare ?? false),
    busy: () => panels.open !== null || hud.menu.isOpen || inventory.drawer.isOpen || build.busy || paint.active,
    restock: (kind) => (kind === 'tap' ? tavern.panels.openTaps() : tavern.panels.openStash()),
    seedWalk: () => places.seedAtEntrance(inventory.inventory.materials) && places.realmDoorSpot() !== null ? walkToGarden : null,
  });
  function walkToGarden(): void { places.walkToDoor(REALM_DOOR_ID); }
  // RB6 DOWSING LANTERN (game/dowsing3d.ts): a small lantern at the left edge in the mine and on the land while the bag holds one.
  const dowsing = setupDowsing3d({ api, ui, inMine: () => mine.active, land: () => realm.dowseProbe(), toast });
  if ((window as { __ph3d?: object }).__ph3d) Object.assign((window as unknown as { __ph3d: object }).__ph3d, { dowsing });
  // THE ONE FRAME LOOP (core/frameLoop3d.ts): the guides tick in it too (no extra animation loops or intervals).
  const bagLift = bagLiftTick(ui, rig, () => me.c.root.position); // T15-6: the avatar stays above the hotbar while the bag is open
  const serving = servingView();
  const followOrders = (now: number): void => {
    const { guests, tray } = tavern.store.view;
    const free = !roomAway() && !tavern.closeUp && !rig.freeLooking && !build.busy && panels.open === null;
    first.serving(now, serving.update(guests, tray, free && tray.length ? me.pos : null));
    first.orders(now, serving.orders, free && !me.c.walking);
  };
  const nextPlace = createNextPlace({
    inTavern: () => !roomAway() && places.keyNow() === 'shop',
    nearFrontDoor: () => nearRealmDoor(me.pos, doorPoint(view.room)),
    quiet: () => quietMoment(() => calm()),
  });
  startFrameLoop3d({
    api, stage, rig, view, me, panels, first, input, stats, mine, crypt, realm, places, build, blocks, particles, roomDrops, usables, cat, popups, emotes,
    controls: modes.controls,
    painting: () => paint.active,
    fishShot: () => lake.shot(),
    eye: () => (closeEye = forge?.eye(rig.camera) ?? tavern.eye(rig.camera)),
    eyeGround: () => (forge?.scene?.on ? forge.scene.ground() : tavern.eyeGround()),
    drawEye: (render) => (forge?.scene?.on ? forge.scene.draw(stage.scene, render) : tavern.drawEye(render)),
    pondHand: () => lake.pond.inHand,
    ticks: [bagLift, (now) => forge?.tick(now), tankBag.tick, (now) => nearCue.update(now), () => roomHand.update(), hover.tick, (now) => dog?.tick(now), recipes.tick, followOrders, (now) => placedMark.update(now), usables.rehearsalTick, rackPanel.update, () => showcaseThings.update(), (now) => rareFindLife.update(now), (now) => fishTanks.update(now), (now) => bedLife.update(now), (now) => interactive.update(now), (now) => stationWork.update(now), (now) => progress?.tick(now), (now) => names.tick(now), () => rotate.tick(), runs.doorTick, nextPlace.tick, (now) => online?.tick(now), () => chat.syncEnabled(), (now) => bigCatch?.tick(now), (now) => supply.tick(now), (now) => companion?.tick(now), (now) => dowsing.tick(now), (now) => surprise.update(now)],
  });
  performance.mark('pb-wired');
  // The first frame is drawn: the title's last picture goes, and door preloading can start.
  const showFirst = (): void => void requestAnimationFrame(() => requestAnimationFrame(() => {
    titleGone();
    void nextPlace.start().finally(placesIn);
    const warm = (o: THREE.Object3D): void => void stage.renderer.compileAsync(o, rig.camera, stage.scene).catch(() => undefined);
    tavern.warmPour(warm);
    window.setTimeout(() => (calm = () => !me.c.walking && !realm.walking && !mine.active && !crypt.active && !build.placer.active && !tavern.pour.waiting && !tavern.closeUp && !lake.fishing && !rig.freeLooking), PREBUILD_START_MS);
  }));
  if (squareFirst) {
    const home = (): void => {
      view.release();
      showFirst();
    };
    let gaveUp = false;
    const late = window.setTimeout(() => {
      gaveUp = true; // too slow: you play in the tavern now, the square no longer comes in over that
      toSquare = false;
      places.dropTown();
      home();
    }, SQUARE_WAIT_MS);
    void places.startOnSquare().catch(() => false).then((there) => {
      window.clearTimeout(late);
      if (gaveUp) return;
      if (there) return showFirst();
      toSquare = false; // the welcome no longer waits for the square
      home();
    });
  } else {
    showFirst();
    if (toSquare) askGoSquare();
  }
  // COMING HOME (game/welcomeBack3d.ts, homeGo3d.ts): the frog's welcome comes at the first calm moment where the player stands.
  welcome.start(createHomeGo({
    places, tavern, realm, roomKind: () => view.room.kind,
    arriving: () => (toSquare &&= !(places.square()?.inSquare ?? false)),
    busy: () => mine.active || crypt.active || tavern.pour.waiting || tavern.closeUp || panels.open !== null || hud.menu.isOpen || build.busy || ui.querySelector('.letter-card:not([hidden])') !== null,
  }));
}

start().catch((e: unknown) => {
  console.error('The game could not start', e);
  opened?.halt();
  titleGone();
  if (e instanceof NewerSaveError) return showNewerSaveCard();
  showBootError(prefixedStorage(browserStorage()), document.body, e instanceof StorageFullError ? e.message : undefined);
});
