// 3D GAME PAGE (client/three.html, dev server only; the live build does not include it). Only wiring: it opens the real game on the
// 3D page's own save, builds the stage, the room, the avatar, the camera, the HUD, the bag and hotbar, the catalog, build mode, the
// places (tavern, hotel, cellar; doors and Worlds), routes input and runs the frame loop.
// Rules: shared/ through the GameAPI only. Module layout: docs/NOTES.md "3D MODULE LAYOUT".
import '../ui/ui.css';
import '../ui/skin.css';
import '../ui/fishingUi.css';
import '../ui/sizes.css';
import '../ui/lantern.css';
import '../ui/panelArt.css';
import '../ui/close.css';
import '../ui/declutter.css';
import '../ui/ob3.css';
import '../ui/rarity.css';
import { findSlowScale } from '../ui/findMoment.ts';
import '../ui/stashPanel.css';
import * as THREE from 'three';
import { BUILD_CELL, MINE_CAVES_ENABLED, MINE_UNLOCK_LEVEL, getFurnitureType, getMaterialType, isMaterialId, type FurnitureItem, type Room } from '@pixel-hotel/shared';
import { caveMineDebug, setCaveMineDebug } from '../api/caveDebug.ts';
import { loadPrefs, savePrefs } from '../api/prefs.ts';
import { browserStorage } from '../api/saveStorage.ts';
import { createGainPopups } from '../ui/gainPopups.ts';
import { createPanels } from '../ui/panels.ts';
import { toastKind, toastPlain, type Toast } from '../ui/toast.ts';
import { audio3d } from './audio/audio3d.ts';
import { setupBuild3d } from './build/build3d.ts';
import { setupPaint3d } from './build/paint3d.ts';
import { setupAvatar3d } from './charMaker/avatar3d.ts';
import { runCharMaker3d } from './charMaker/charMaker3d.ts';
import { runTitle3d } from './title/title3d.ts';
import { openGame3d } from './core/boot.ts';
import { showBootError, showNoWebgl, webglAvailable } from './core/bootError.ts';
import { watchContextLoss3d } from './core/contextLoss3d.ts';
import { setupDebugStats3d } from './core/debugStats3d.ts';
import { setupSaveFile3d } from './core/saveFile3d.ts';
import type { LocalGameAPI } from '../api/localGameAPI.ts';
import { installFamilyIcons } from './core/familyIcons.ts';
import { createCameraRig } from './core/cameraRig.ts';
import { freeArea } from './core/freeArea.ts';
import { FOLLOW_DEADZONE } from './core/isoCamera.ts';
import { createHud } from './core/hud.ts';
import { createChatBus, rareFindText } from './core/chatBus.ts';
import { createChatDrawer } from './core/chatDrawer3d.ts';
import { attachInput, type Screen } from './core/input.ts';
import { controlsStyle, defaultMode, MOVE_MODE_LABEL, type MoveMode, placeMode, runStickOn, tapWalkOn } from './core/moveMode.ts';
import { createStick3d } from './core/stick3d.ts';
import { addLamps, createStage } from './core/stage.ts';
import { prefixedStorage } from './core/storage3d.ts';
import { type EffectsLevel, Particles3d, readEffects, writeEffects } from './core/particles3d.ts';
import { setupCloud3d } from './core/cloud3d.ts';
import { setupBlockPlay3d } from './game/blockPlay3d.ts';
import { setupRoomDrops3d } from './game/roomDrops3d.ts';
import { setupEmotes3d } from './game/emotes3d.ts';
import { setupCatalog3d } from './game/catalog3d.ts';
import { setupInventory3d, type Inventory3d } from './game/inventory3d.ts';
import { setupLake3d } from './game/lakePlay3d.ts';
import { setupPlaces3d } from './game/places3d.ts';
import { WORLD_MODE_KEY, doorOpensRealm, worldModeOf } from './game/oneWorld.ts';
import { setupMine3d } from './mine/mine3d.ts';
import { setupCrypt3d } from './crypt/crypt3d.ts';
import { setupRealm3d, type Realm3d } from './realm/realm3d.ts';
import { setGuideMoveMode } from './game/guideCard3d.ts';
import { setupProgress3d, type Progress3d } from './game/progress3d.ts';
import { setupItemUse3d } from './game/itemUse3d.ts';
import { setupRoom3d } from './game/room3d.ts';
import { frameDt } from './game/frameClock.ts';
import { setupTapForgive3d } from './game/tapForgive3d.ts';
import { setupStickWalk3d } from './game/stickWalk3d.ts';
import { setupCat3d } from './cat/cat3d.ts';
import { flameFactor, flames, reducedMotion, U } from './kit.ts';
import { buildFarmWorld } from './outdoors/farmScene.ts';
import { buildLakeWorld } from './outdoors/lakeScene.ts';
import { ARRIVAL_MAX_ZOOM, arrivalPoints } from './outdoors/arrivalView.ts';
import { groundY } from './blocks/blockLayout.ts';
import { OwnAvatar3d } from './people/ownAvatar.ts';
import { RoomView3d } from './room/roomView.ts';
import { setupTavernLife3d } from './tavern/tavernLife3d.ts';
import { setupTrade3d } from './game/trade3d.ts';
import { setupWelcomeBack3d } from './game/welcomeBack3d.ts';
import { beginBarStart, clearBarStart, setupStartBar3d, startChoice } from './game/startBar3d.ts';
import { registerWorld } from './world.ts';

/** First view: half the width (world units) of the box kept round the own avatar. */
const AV_PAD = 0.7;
/** How long after an outdoor arrival frame the camera does not follow the avatar (its arrival step). */
const ARRIVAL_FOLLOW_HOLD_MS = 600;

/** VS 3 (phone framing): on a phone-size screen (shorter side at most this, CSS px) the rooms never sit below PHONE_ROOM_ZOOM. */
const PHONE_MAX_SIDE_PX = 500;
/** Zoom that makes the own avatar about 12% of the screen height (it was about 8% at the fitted 0.56); the camera stays locked on it. */
const PHONE_ROOM_ZOOM = 1.05;
const isPhoneSize = (): boolean => Math.min(innerWidth, innerHeight) <= PHONE_MAX_SIDE_PX;

/** The open game, for the start-error path. */
let opened: LocalGameAPI | null = null;

async function start(): Promise<void> {
  const host = document.getElementById('game');
  const ui = document.getElementById('ui');
  if (!host || !ui) throw new Error('#game or #ui element missing');

  if (!webglAvailable()) return showNoWebgl();
  installFamilyIcons(); // item pictures: only the approved family PNGs (the 2D sprite set is never loaded here)
  audio3d.start(); // sound wakes on the first tap (audio/audio3d.ts)
  audio3d.setPlace('title');
  await runTitle3d(); // the 3D title screen (title/): Play, coins, ease in; ?notitle skips
  // A new 3D save opens the 3D character maker first (charMaker/).
  const storage3d = prefixedStorage(browserStorage());
  const game = await openGame3d(storage3d, Date.now, Math.random, () => runCharMaker3d(ui), (a) => (opened = a), startChoice(storage3d));
  // START BEHIND YOUR BAR (trial, game/startBar3d.ts): a new bar-start game begins its guide at the tap and its first evening.
  if (game.fresh === 'bar') beginBarStart(storage3d);
  else if (game.fresh) clearBarStart(storage3d);
  const { api } = game;
  api.startClock();
  api.pickupFilter = loadPrefs(storage3d).pickup; // PICKUP FILTER: the device setting (Settings: Pick up)
  const { room, items, avatars } = game.room;

  const stage = createStage(host, new THREE.Vector3(room.w / U / 2, 0.6, room.h / U / 2));
  addLamps(stage, room.w / U, room.h / U);
  // Outdoor kinds build their own ground (no tavern building): the farm and the lakeside.
  registerWorld(['farm'], buildFarmWorld);
  registerWorld(['lakeside'], buildLakeWorld);
  const view = new RoomView3d(stage.scene, room, items);
  stage.onNight((n) => {
    view.world.windowGlass.emissiveIntensity = n ? 1.3 : 0.15;
    view.world.night?.(n);
  });
  const self = avatars[0];
  const me = new OwnAvatar3d(stage.scene, self!.look, { x: self!.x, y: self!.y });
  me.ground = (p) => groundY(view.room, p); // ST3 / STYLE 7: up block stacks and stair ramps
  const rig = createCameraRig({ x: room.w / U / 2, z: room.h / U / 2 });
  /** FIRST VIEW: until the first walk the furniture stays framed in the free area (core/freeArea.ts: under the top bar, above the hotbar, clear of the corner stack). */
  let walked = false;
  /** RUN 3D-1 #11: no follow until this time (ms, performance.now), so the outdoor arrival frame stays put. */
  let followHoldUntil = 0;
  /** START BEHIND YOUR BAR: the first view of a new bar-start game sits between the avatar (behind the bar) and the table, so the first guest is on screen. */
  const startTable = game.fresh === 'bar' ? items.find((i) => i.typeId === 'table') : undefined;
  let firstFocus: { x: number; z: number } | null = startTable ? { x: (self!.x + startTable.x) / 2 / U, z: (self!.y + startTable.y) / 2 / U } : null;
  /** VS 3: too far out on a phone = close in to PHONE_ROOM_ZOOM and centre on the avatar (the lock takes over from there). */
  const phoneZoom = (): void => {
    if (!isPhoneSize() || rig.camera.zoom >= PHONE_ROOM_ZOOM) return;
    rig.zoomBy(PHONE_ROOM_ZOOM / rig.camera.zoom);
    rig.jumpTo(firstFocus ?? { x: me.pos.x / U, z: me.pos.y / U });
  };
  const frameRoom = (): void => {
    const pts = view.items.flatMap((i) => {
      const c = view.centreOf(i.uid);
      return c ? [new THREE.Vector3(c.x / U, 0, c.y / U), new THREE.Vector3(c.x / U, 1.2, c.y / U)] : [];
    });
    // The own avatar belongs in the first view too (body and head).
    // RUN 3D-1 #3: a box round the whole figure (not its centre line), so no edge of the free area cuts it in half.
    for (const [ox, oz] of [[-AV_PAD, -AV_PAD], [AV_PAD, AV_PAD], [-AV_PAD, AV_PAD], [AV_PAD, -AV_PAD]] as const) {
      pts.push(new THREE.Vector3(me.pos.x / U + ox, 0, me.pos.y / U + oz), new THREE.Vector3(me.pos.x / U + ox, 2, me.pos.y / U + oz));
    }
    if (pts.length === 0) pts.push(new THREE.Vector3(me.pos.x / U, 0, me.pos.y / U));
    rig.frame(pts, freeArea(innerWidth, innerHeight));
    phoneZoom();
  };
  stage.onResize((w, h) => {
    rig.setSize(w, h);
    if (!walked) frameRoom();
  });
  rig.setSize(innerWidth, innerHeight);
  frameRoom();

  rig.setBounds(room.w / U, room.h / U);

  const panels = createPanels();
  const popups = createGainPopups(ui, true);
  // 2.19 THE CHAT BUS (core/chatBus.ts): the chat drawer's lines. Local until the lobby: your phrases and typed lines, guests near you,
  // and the important system lines (a 'good' toast: level up, unlocks, the night card; a rare or better find from the gain popups).
  const chatBus = createChatBus(() => performance.now());
  const showGains = popups.show.bind(popups);
  const itemName = (id: string): string | null => {
    try {
      return isMaterialId(id) ? getMaterialType(id).name : getFurnitureType(id).name;
    } catch {
      return null;
    }
  };
  popups.show = (gains, note) => {
    showGains(gains, note);
    const line = rareFindText(gains, itemName);
    if (line) chatBus.post({ kind: 'rare', text: line });
  };
  let gold = 0;
  // ONE wallet-changed hook (RUN 3D-2 #1): the tavern store saw a new gem count (a guest paid, a tip): the inventory refresh brings the
  // player to the HUD, the catalog purse, its 'I can afford' sort, greyed cards and the Packs 'Need N more'. Set once the bag exists.
  let walletChanged = (): void => {};
  const hud = createHud(ui, panels, {
    toggleNight: () => stage.setNight(!stage.night),
    togglePixel: () => stage.setPixel(!stage.pixel),
    togglePickup: () => {
      api.pickupFilter = api.pickupFilter === 'rare' ? 'all' : 'rare';
      savePrefs(storage3d, { ...loadPrefs(storage3d), pickup: api.pickupFilter });
      return api.pickupFilter;
    },
    toggleOpen: () => api.setTavernOpen(!tavern.store.view.open).then(async (open) => (await tavern.store.refresh(), open)),
    ringBell: () => tavern.ringBell(),
    worlds: () => panels.toggle('travel'),
    catalog: () => panels.toggle('catalog'),
    avatar: () => panels.toggle('avatar'),
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panels.open !== null) panels.close();
  });
  {
    const plainToast = hud.toast;
    const mirrored: Toast = (text, action) => {
      plainToast(text, action);
      if (toastKind(toastPlain(text)).tone === 'good') chatBus.post({ kind: 'system', text: toastPlain(text) });
    };
    mirrored.clear = plainToast.clear;
    hud.toast = mirrored;
  }

  // AF2 particle kit: ONE pooled instanced mesh (one draw call); Settings > Effects: Full (PC default) / Light (phone default).
  const particles = new Particles3d(stage.scene);
  let effects: EffectsLevel = readEffects();
  particles.setLevel(effects);
  hud.menu.addSetting(() => `Effects: ${effects === 'full' ? 'Full' : 'Light'}`, () => {
    effects = effects === 'full' ? 'light' : 'full';
    particles.setLevel(effects);
    writeEffects(effects);
  }, 'Full: steam, drips and dust puffs. Light: fewer of them, easier on slow phones');

  const ray = new THREE.Raycaster();
  const rayAt = (s: Screen): THREE.Raycaster => {
    ray.setFromCamera(new THREE.Vector2((s.x / innerWidth) * 2 - 1, -(s.y / innerHeight) * 2 + 1), rig.camera);
    return ray;
  };

  const tavern = await setupTavernLife3d({
    storage: storage3d,
    api,
    scene: stage.scene,
    particles,
    ui,
    room: view,
    me,
    toast: hud.toast,
    toScreen: (p) => rig.toScreen(p),
    onPlayer: (g) => {
      const changed = g !== gold;
      gold = g;
      hud.setGold(g);
      if (changed) walletChanged();
    },
    panels,
    popups,
    // Keg racks (tavern/casks3d.ts): mugs moved into or out of a cask change the bag.
    bagChanged: () => void invRef?.refresh(),
    nightChip: (ms, last) => hud.setNight(ms, last),
    addSignButton: (b) => hud.addSignButton(b),
    said: (text, who) => chatBus.post({ kind: who === 'guest' ? 'guest' : 'say', who: who === 'guest' ? 'Guest' : 'You', text }),
  });
  hud.setOpen(tavern.store.view.open);
  // K1 slice 5: the commission board's Menu tile (the board prop by the tavern door opens the same panel).
  hud.addToMenu('commissions', 'Board', 'Commission board: requests for coins and renown', () => tavern.openCommissions());
  // WELCOME BACK CARD (2.4): after a gap of 2 h or more, one warm card of what happened; a line that can open something is a button.
  const welcome = setupWelcomeBack3d({
    api,
    storage: storage3d,
    ui,
    canGo: (g) => g === 'commissions',
    go: (g) => {
      if (g === 'commissions') tavern.openCommissions();
    },
  });
  hud.menu.addSetting(() => `Welcome back card: ${welcome.off() ? 'off' : 'on'}`, () => welcome.setOff(!welcome.off()), 'A short note of what happened while you were away (2 hours or more)', 'Controls');
  // O2 3D CLOUD SAVE: Account tile + autosync on the prefixed 3D storage; nothing without VITE_CLOUD_SAVE=1 + VITE_SERVER_URL.
  setupCloud3d(import.meta.env as { VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }, { storage: storage3d, toast: hud.toast }, { ui, panels, addToMenu: hud.addToMenu, importSave: (t) => api.importSave(t) });
  // TRADE WINDOW (docs/PLAN-TRADE.md): debug only (?tradetest), against a local test partner; nothing changes hands.
  if (new URLSearchParams(location.search).has('tradetest')) {
    const trade = setupTrade3d({ api, ui, panels, toast: hud.toast });
    hud.addToMenu('trade', 'Trade (test)', 'Trade window test: a pretend partner, nothing changes hands', () => void trade.open());
  }

  /** The GameAPI answered with new items: the room, the tavern, the bag follow. */
  const itemsChanged = (next: FurnitureItem[]): void => {
    view.setItems(next);
    build.setItems(next);
    tavern.itemsMoved();
    void inventory.refresh();
    void tavern.store.refresh();
  };
  const build = setupBuild3d({
    api,
    scene: stage.scene,
    ui,
    view,
    toast: hud.toast,
    rayAt,
    toScreen: (p) => rig.toScreen(p),
    viewCentre: () => view.groundPoint(rayAt({ x: innerWidth / 2, y: innerHeight / 2 })) ?? { x: me.pos.x, y: me.pos.y },
    showBackWalls: () => rig.showBackWalls(),
    itemsChanged,
    setPlacing: (on) => invRef?.setPlacing(on),
    panelOpen: () => panels.open !== null,
    pan: (dx, dy) => rig.pan(dx, dy),
    freeRect: () => freeArea(innerWidth, innerHeight),
    // AF5: a dust puff at the foot of a piece just placed (no camera move: never shake in the tavern).
    placed: (f) => particles.burst('dust', f.x, 0.05, f.z),
  });
  build.setItems(await api.getItems());
  hud.addButton(build.build.button);

  // Blocks and plants (every room but the lakeside): place, stack, punch, plant, harvest, splice.
  const blocks = setupBlockPlay3d({
    api,
    ui,
    parent: stage.scene,
    canvas: stage.canvas,
    me,
    toast: hud.toast,
    popups,
    rayAt,
    groundPoint: (r) => view.groundPoint(r),
    items: () => view.items,
    roomChanged: (r) => (view.room = r),
    bagChanged: () => void invRef?.refresh(),
    busy: () => build.busy || panels.open !== null,
    particles,
  });
  blocks.setRoom(room);
  // ROOM DROPS: ground items of the room (breaks, harvests, the Drop button), stepped through the GameAPI and drawn here.
  const roomDrops = setupRoomDrops3d({
    api,
    parent: stage.scene,
    toast: hud.toast,
    popups,
    avatar: () => ({ x: me.c.root.position.x, z: me.c.root.position.z }),
    bagChanged: () => void invRef?.refresh(),
    active: () => !mine.active && !crypt.active && !realm.active,
  });
  setupAvatar3d({ api, ui, panels, me, look: self!.look, addEntry: (open) => hud.addToMenu('avatar', 'Avatar', 'Avatar: your look', open), portrait: (url) => hud.setPortrait(url) });

  let catalog: ReturnType<typeof setupCatalog3d> | null = null;
  /** THE BLOCK REALM (set up later, after the runs): the bag's hooks read it through this. */
  let realmRef: Realm3d | null = null;
  let invRef: Inventory3d | null = null;
  let progress: Progress3d | null = null;
  /** The player level (the mine's Worlds card gate). */
  let level = 1;
  const inventory = await setupInventory3d({
    api,
    ui,
    panels,
    toast: hud.toast,
    info: hud.info,
    room: () => view.room,
    startPlacing: (id) => build.startPlacing(id),
    // Blocks and seeds go to the block play (three/game/blockPlay3d.ts).
    selectMaterial: (id) => {
      if (!realmRef?.active) return blocks.select(id);
      realmRef.select(id);
      return true;
    },
    // THE BLOCK REALM: every block and seed works there (no room kind). (realmRef: the realm is set up after the bag.)
    anywhere: () => realmRef?.active === true,
    dropped: () => roomDrops.poke(),
    canOpenDrawer: () => !mine.active && !crypt.active && !build.busy && !paint.active,
    onPlayer: (p) => {
      level = p.level;
      gold = p.wallet.gems;
      hud.setGold(gold);
      const owned: Record<string, number> = {};
      for (const f of invRef?.inventory.furniture ?? []) if (f.roomId === null) owned[f.typeId] = (owned[f.typeId] ?? 0) + 1;
      catalog?.refresh(p, owned);
      progress?.onPlayer(p);
    },
  });
  catalog = setupCatalog3d({
    api,
    ui,
    panels,
    toast: hud.toast,
    room: () => view.room,
    gold: () => gold,
    refresh: async () => {
      build.setItems(await api.getItems());
      await inventory.refresh();
    },
    roomChanged: (r) =>
      void api.getItems().then((it) => {
        view.setRoom(r, it);
        view.world.windowGlass.emissiveIntensity = stage.night ? 1.3 : 0.15;
      }),
    startPlacing: (id) => build.startPlacing(id),
  });
  invRef = inventory;
  walletChanged = () => void inventory.refresh();
  await inventory.refresh();

  const worldMode = worldModeOf(new URLSearchParams(location.search).get('world'), storage3d.get(WORLD_MODE_KEY));
  const places = setupPlaces3d({
    api,
    ui,
    panels,
    toast: hud.toast,
    view,
    me,
    gold: () => gold,
    // ONE WORLD trial (owner Q88): the tavern's back door opens the realm (flag: ?world=one or Settings > Debug).
    opensRealm: (kind, doorId) => doorOpensRealm(worldMode, kind, doorId),
    enterRealm: async () => (realmRef ? realmRef.enter() : false),
    opened: async (state, next) => {
      paint.setRoom(state.room);
      blocks.setRoom(state.room);
      roomDrops.roomOpened();
      view.world.night?.(stage.night);
      view.world.windowGlass.emissiveIntensity = stage.night ? 1.3 : 0.15;
      build.setRoom(state.room);
      build.setItems(next);
      hud.showOpenSign(state.room.kind === 'shop');
      audio3d.setPlace(state.room.kind);
      rig.setBounds(view.room.w / U, view.room.h / U);
      firstFocus = null;
      // RUN 3D-1 #11: outdoors the arrival frames the soil beds (farm) or the pond (lakeside) with the avatar; else a plain jump.
      const arrive = arrivalPoints(state.room, me.pos);
      // The arrival step (places3d open: a one-point walk) must not pull the framed view back to the avatar.
      if (arrive) followHoldUntil = performance.now() + ARRIVAL_FOLLOW_HOLD_MS;
      if (arrive) rig.frame(arrive, freeArea(innerWidth, innerHeight), ARRIVAL_MAX_ZOOM);
      else rig.jumpTo({ x: me.pos.x / U, z: me.pos.y / U });
      phoneZoom();
      await inventory.refresh();
      await roomPanel.refresh();
    },
  });
  places.register(['shop'], tavern);
  // The cellar: its keg racks first (tap = walk over, then the Cask panel), then seats.
  places.register(['cellar'], tavern.casks.cellarPlace(places.seats));
  /** The same room came back changed (a style, painted cells): redraw it in place, no room switch. */
  const redrawRoom = (r: Room): void => {
    view.setRoom(r, view.items);
    view.world.night?.(stage.night);
    view.world.windowGlass.emissiveIntensity = stage.night ? 1.3 : 0.15;
    blocks.setRoom(r);
    build.setRoom(r);
  };
  // PAINT CELLS / PAINT SOIL (build/paint3d.ts): while on, a press is the paint's; the hotbar hides like while placing.
  const paint = setupPaint3d({
    api,
    ui,
    scene: stage.scene,
    toast: hud.toast,
    rayAt,
    groundPoint: (r) => view.groundPoint(r),
    room: () => view.room,
    unlocked: async () => (await api.getPlayer()).unlockedStyles,
    roomChanged: redrawRoom,
    setActive: (on) => invRef?.setPlacing(on),
  });
  // THE ROOM PANEL (game/room3d.ts): a Room tile in the one Menu (upgrade, styles, paint, the Rooms cards, build the cellar).
  const roomPanel = setupRoom3d({
    api,
    ui,
    panels,
    toast: hud.toast,
    room: () => view.room,
    items: () => view.items,
    addEntry: (open) => hud.addToMenu('room', 'Room', 'Room: upgrade, styles, paint', open),
    roomChanged: redrawRoom,
    openRoom: (id) => places.open(id),
    startPaint: () => void paint.start(),
    refresh: () => inventory.refresh(),
  });
  const lake = setupLake3d({ api, ui, scene: stage.scene, me, toast: hud.toast, popups, afterChange: () => void invRef?.refresh() });
  places.register(['lakeside'], lake);
  places.register(['farm'], places.seats);
  // THE DIG MINE (mine/): a run with its own scene and camera; the Worlds card starts it from MINE_UNLOCK_LEVEL; a saved visit resumes.
  const mine = setupMine3d({
    api, ui, stage, me, toast: hud.toast, popups,
    sfx: (n) => audio3d.sfx(n),
    block: (kind, id, progress) => audio3d.block(kind === 'hit' ? 'cracked' : 'broken', { id, progress }),
    backTo: () => (view.room.kind === 'shop' ? 'tavern' : view.room.kind === 'hotel' ? 'room' : view.room.kind),
    placeControls: () => runStickOn(controls()),
    entered: () => audio3d.setPlace('mine'),
    done: async () => {
      audio3d.setPlace(view.room.kind);
      await inventory.refresh();
    },
  });
  places.registerRun('mine', { status: 'Dig for ore, find the portal', locked: () => (level < MINE_UNLOCK_LEVEL ? `Opens at level ${MINE_UNLOCK_LEVEL}` : null), go: () => void mine.askEnter() });
  // THE CRYPT (crypt/): the dungeon run with its own scene and camera; the Worlds card asks (PLAN-3D-UI: no Dungeon button), a saved run resumes.
  const crypt = setupCrypt3d({
    api, ui, stage, me, toast: hud.toast, popups,
    sfx: (n) => audio3d.sfx(n),
    busy: () => mine.active,
    backTo: () => (view.room.kind === 'shop' ? 'tavern' : view.room.kind === 'hotel' ? 'room' : view.room.kind),
    entered: () => audio3d.setPlace('crypt'),
    done: async () => {
      audio3d.setPlace(view.room.kind);
      await inventory.refresh();
    },
  });
  places.registerRun('dungeon', { status: 'Fight, open chests, bring loot home', locked: () => null, go: () => void crypt.askEnter() });
  // THE BLOCK REALM (realm/, B1 S3): its own scene and camera; the Worlds card "My realm" goes in, Worlds again comes back.
  let quickBreak = loadPrefs(storage3d).quickBreak;
  const realm = setupRealm3d({
    api, ui, stage, me, toast: hud.toast, popups,
    stick: () => stick.vec,
    moveMode: () => moveMode(),
    quickBreak: () => quickBreak,
    block: (kind, info) => audio3d.block(kind, info),
    selected: () => blocks.selected,
    entered: () => {
      audio3d.setPlace('farm');
      hud.showOpenSign(false);
      stick.release();
      void inventory.refresh();
    },
    left: async () => {
      audio3d.setPlace(view.room.kind);
      hud.showOpenSign(view.room.kind === 'shop');
      if (view.room.kind !== 'lakeside') blocks.select(realm.e2e.tool);
      rig.jumpTo({ x: me.pos.x / U, z: me.pos.y / U });
      await inventory.refresh();
    },
    bagChanged: () => void inventory.refresh(),
    portal: () => worldMode === 'one',
    portalUsed: () => void places.backToTavern(),
  });
  realmRef = realm;
  hud.menu.addSetting(
    () => `World: ${worldMode === 'one' ? 'One world (trial)' : 'Worlds panel'}`,
    () => {
      if (storage3d.get(WORLD_MODE_KEY) === 'one') storage3d.remove(WORLD_MODE_KEY);
      else storage3d.set(WORLD_MODE_KEY, 'one');
      hud.toast('Reload the page to switch the world mode.');
    },
    'Trial: the tavern back door leads into your realm and a door there leads back (same as ?world=one). Applies after a reload.',
    'Debug',
  );
  places.registerRun('realm', { status: 'Build and dig your own land', locked: () => null, go: () => void realm.askEnter(), here: () => realm.active, leave: () => realm.leave() });
  hud.menu.addSetting(
    () => `Quick break: ${quickBreak ? 'on' : 'off'}`,
    () => {
      quickBreak = !quickBreak;
      savePrefs(storage3d, { ...loadPrefs(storage3d), quickBreak });
    },
    'Realm blocks break in half the hits (never paid; a setting for comfort)',
    'Controls',
  );
  void api.getRun().then((rv) => {
    if (rv?.run.dig) void mine.enter(rv.run, rv.paused);
    else if (rv?.run.place === 'crypt') void crypt.enter(rv.run, rv.paused);
  });
  /** The run that owns the screen and the input (the mine or the crypt), or null in a room. */
  const runOn = () => (mine.active ? mine : crypt.active ? crypt : realm.active ? realm : null);
  // The cat and the usable pieces (lamps, music box, the bard's stool, the pet basket): their own modules.
  const cat = setupCat3d({ api, scene: stage.scene, view, me, ui, toast: hud.toast, sfx: (n) => audio3d.sfx(n) });
  const usables = setupItemUse3d({ api, scene: stage.scene, view, panels, toast: hud.toast, sfx: (n) => audio3d.sfx(n), tune: (n) => audio3d.tune(n), itemsChanged, night: () => stage.night, petAdopted: (n) => cat.setPet(n), renamePet: () => void cat.rename() });
  // TAP FORGIVENESS (game/tapForgive3d.ts): a near miss aims at the nearest usable thing (NOTES 3D TAP FORGIVENESS).
  const forgive = setupTapForgive3d({ view, rayAt, toScreen: (p) => rig.toScreen(p), tavern: () => (view.room.kind === 'shop' ? tavern.store.view : null), pourWaiting: () => tavern.pour.waiting });
  // Progress screens (game/progress3d.ts): Workshop, Book, Quests + card, Skills, Packs, first-steps guide, level / xp / gems.
  progress = setupProgress3d({
    api, ui, panels, toast: hud.toast, popups, info: hud.info, canvas: stage.canvas,
    addToMenu: (icon, label, title, on) => hud.addToMenu(icon, label, title, on),
    menuOpen: () => hud.menu.isOpen,
    setLevel: (lv, part, title) => hud.setLevel(lv, part, title),
    setTradeGold: (g) => hud.setTradeGold(g),
    refresh: () => inventory.refresh(),
    roomKind: () => view.room.kind,
    scene: stage.scene,
    room: () => view.room,
    avatar: () => ({ x: me.c.root.position.x, z: me.c.root.position.z }),
    roomItems: () => view.items,
    itemTop: (uid) => view.topOf(uid),
    toScreen: (p) => rig.toScreen(p),
    nudge: (dx, dy) => rig.pan(dx, dy, true),
    guestTop: () => tavern.guideGuest(),
    walking: () => me.c.walking,
    buildOn: () => build.build.on,
    runOn: () => (mine.active ? 'mine' : crypt.active ? 'crypt' : null),
  });
  const startBar = setupStartBar3d({
    api, ui, panels, toast: hud.toast, storage: storage3d, menu: hud.menu,
    room: () => view.room,
    items: () => view.items,
    tilt: (uid, yaw, roll) => view.tilt(uid, yaw, roll),
    inTavern: () => view.room.kind === 'shop' && !mine.active && !crypt.active,
    busy: () => tavern.pour.waiting || tavern.store.view.tray.length > 0 || tavern.store.view.serveQueue.length > 0,
    setNight: (on) => stage.setNight(on),
    // The note's 'See my land' goes straight to the realm (B1 S3); the Worlds panel stays the fallback while a run blocks it.
    openLand: () => {
      if (realmRef && !mine.active && !crypt.active) void (places.away() ? Promise.resolve() : realmRef.askEnter());
      else panels.show('travel');
    },
  });
  const emotes = setupEmotes3d({
    ui, panels, me, toast: hud.toast,
    column: ui.querySelector<HTMLElement>('.hud3d-col'),
    night: () => tavern.store.view.night !== null,
    react: (from, n, g) => tavern.react(from, n, g === 'wave' ? 'wave' : 'cheer'),
    blocked: () => mine.active || crypt.active || hud.menu.isOpen || build.busy || paint.active,
    said: (kind, text) => chatBus.post({ kind, who: 'You', text }),
  });
  // 2.19 THE CHAT DRAWER (core/chatDrawer3d.ts): slides down from under the top bar; a typed line becomes your bubble (later: the lobby).
  chatBus.setOutbox((text) => emotes.bubble(text));
  const chat = createChatDrawer({
    ui,
    bus: chatBus,
    canOpen: () => !mine.active && !crypt.active && panels.open === null && !hud.menu.isOpen,
    openWheel: () => emotes.open(),
  });
  await inventory.refresh();
  hud.showOpenSign(view.room.kind === 'shop');
  audio3d.setPlace(view.room.kind);
  audio3d.mountSettings(hud.menu.group('Sound'), hud.menu.group('Effects'));
  audio3d.mountSettings(hud.menu.settings);
  const stats = setupDebugStats3d(stage.renderer, hud.menu);
  setupSaveFile3d(hud.menu, storage3d, () => api.halt());
  watchContextLoss3d(stage.canvas);
  // MINE CAVES slice 2: a Debug toggle; the next mine visit is a cave floor while the live flag (MINE_CAVES_ENABLED) stays off.
  if (!MINE_CAVES_ENABLED) hud.menu.addSetting(() => `Start cave mine: ${caveMineDebug() ? 'on' : 'off'}`, () => setCaveMineDebug(!caveMineDebug()), 'Test: the next mine visit is a cave floor', 'Debug');
  if (game.notice) hud.toast(game.notice);
  api.onSaveTrouble(hud.toast); // SAFE LOAD: a write that fails is told once

  // ---------- Input: a tap acts, a hold walks, a drag moves the view, two fingers zoom (fixed on touch; PC: right-drag or Z / C turns) ----------
  // 3D STICK IN ROOMS (NOTES): moving is separate from acting. 'Move with' (Settings): Joystick = the floating stick (left part of a
  // touch screen) and the keys move, a tap on empty floor only shows a ring; Tap = tap / hold the floor to walk (as before); Both =
  // either. Not chosen: phone landscape Joystick, phone portrait and PC Both. WASD / arrows always move in rooms.
  const touchFirst = matchMedia('(pointer: coarse)').matches;
  let moveChosen: MoveMode | null = loadPrefs(storage3d).moveWith;
  const chosenMove = (): MoveMode => moveChosen ?? defaultMode(touchFirst, innerWidth, innerHeight);
  // CONTROLS BY PLACE (trial, NOTES CONTROLS BY PLACE): the Settings row or ?controls=place; default Same everywhere.
  let controlsChosen = loadPrefs(storage3d).controls;
  const controlsFlag = new URLSearchParams(location.search).get('controls');
  const controls = () => controlsStyle(controlsChosen, controlsFlag);
  const moveMode = (): MoveMode => placeMode(mine.active || crypt.active ? 'run' : 'room', controls(), chosenMove());
  setGuideMoveMode(moveMode); // the guide's walking step names the active control
  /** The stick and the keys may move the avatar: a room in play mode, nothing open, not building or painting. */
  const stickMayTake = (): boolean => (mine.active || crypt.active ? runStickOn(controls()) && panels.open === null && !hud.menu.isOpen : freeToMove());
  const freeToMove = (): boolean => !mine.active && !crypt.active && !realm.active && panels.open === null && !hud.menu.isOpen && !build.busy && !paint.active && !inventory.drawer.isOpen;
  let holdCell = '';
  const walkTo = (s: Screen, ring: boolean): void => {
    const p = view.floorPoint(rayAt(s));
    if (!p) return;
    // Joystick only: a tap on empty floor never walks (a ring shows where it landed); taps on things still walk there and use them.
    if (!tapWalkOn(moveMode())) {
      if (ring) me.mark(p);
      return;
    }
    walked = true;
    void api.walk(p).then((path) => path && me.follow(path, null, ring));
  };
  const stick = createStick3d(stage.canvas, ui, {
    mode: moveMode,
    // In the realm the stick moves the realm avatar (realm/realmInput3d.ts reads stick.vec).
    allowed: () => stickMayTake() || (realm.active && panels.open === null && !hud.menu.isOpen),
    tapWalk: (at) => {
      if (realm.active) return realm.tapWalk(at);
      holdCell = '';
      walkTo(at, true);
    },
  });
  const stickWalk = setupStickWalk3d({
    api,
    me,
    camera: () => rig.camera,
    room: () => view.room,
    items: () => view.items,
    stick: () => stick.vec,
    enabled: freeToMove,
    inRoom: () => !mine.active && !crypt.active && !realm.active,
    moved: () => {
      walked = true;
      if (view.room.kind === 'lakeside') lake.walkedAway();
    },
  });
  hud.menu.addSetting(
    () => `Controls: ${controls() === 'place' ? 'By place (trial)' : 'Same everywhere'}${controlsFlag === 'place' || controlsFlag === 'same' ? ' (link)' : ''}`,
    () => {
      controlsChosen = controls() === 'place' ? 'same' : 'place';
      savePrefs(storage3d, { ...loadPrefs(storage3d), controls: controlsChosen });
      stick.release();
      window.dispatchEvent(new Event('resize'));
    },
    'By place: tavern and hotel = tap to go and do; crypt and mine = a stick and one big action button. Same everywhere: the Move with row below',
    'Controls',
  );
  hud.menu.addSetting(
    () => `Move with: ${MOVE_MODE_LABEL[moveMode()]}${moveChosen ? '' : ' (auto)'}`,
    () => {
      // Auto -> Joystick -> Tap -> Both -> Auto.
      moveChosen = moveChosen === null ? 'joystick' : moveChosen === 'joystick' ? 'tap' : moveChosen === 'tap' ? 'both' : null;
      savePrefs(storage3d, { ...loadPrefs(storage3d), moveWith: moveChosen });
      stick.release();
      window.dispatchEvent(new Event('resize')); // the guide card re-reads the mode
    },
    'Joystick: left thumb (or WASD) moves, taps only act. Tap: tap the floor to walk. Both: either',
    'Controls',
  );
  /** Who owns the press now: the pour or building. */
  let owner: 'pour' | 'build' | 'lake' | 'blocks' | 'paint' | null = null;
  attachInput(stage.canvas, {
    press: (at) => {
      const rn = runOn();
      if (rn) return rn.press(at);
      owner = null;
      blocks.pressEnded();
      if (paint.press(at)) {
        owner = 'paint';
        return true;
      }
      if (view.room.kind === 'shop' && tavern.pour.control.claims(at)) {
        tavern.pour.control.down(at);
        owner = 'pour';
      } else if (build.press(at)) owner = 'build';
      else if (view.room.kind === 'lakeside') {
        const r = rayAt(at);
        if (lake.press(at, r, view.groundPoint(r))) owner = 'lake';
      } else if (blocks.press(at)) owner = 'blocks';
      return owner !== null;
    },
    move: (at) => {
      const rn = runOn();
      if (rn) return rn.move(at);
      if (owner === 'paint') paint.move(at);
      if (owner === 'build') build.move(at);
      if (owner === 'blocks') blocks.move(at);
      if (owner === 'lake') {
        const r = rayAt(at);
        lake.move(at, r, view.groundPoint(r));
      }
    },
    release: (at, tap) => {
      const rn = runOn();
      if (rn) return rn.release(at, tap);
      if (owner === 'pour') tavern.pour.control.up();
      if (owner === 'paint') paint.release(at, tap);
      if (owner === 'build') build.release(at, tap);
      if (owner === 'blocks') blocks.release();
      if (owner === 'lake') lake.release();
      owner = null;
    },
    blocked: () => panels.open !== null,
    own: (e) => stick.own(e),
    tap: (at) => {
      // A tap on the room with a panel open only closes the panel.
      if (panels.open !== null) return panels.close();
      if (build.tap(at)) return;
      if (cat.tap(rayAt(at))) return;
      // rayAt shares one Raycaster: aim() runs before the rayAt that sets r.
      const r = rayAt(blocks.selected !== null || view.room.kind === 'lakeside' ? at : forgive.aim(at));
      const ground = view.groundPoint(r);
      if (usables.tap(r)) return;
      if (places.current.tap(r, ground)) return;
      if (blocks.tap(at)) return;
      if (places.tapDoor(r, ground)) return;
      holdCell = '';
      walkTo(at, true);
    },
    hold: (at) => {
      if (build.busy) return;
      // A press on the pond never hold-walks (a tap casts); with a block selected a hold places a line.
      if (view.room.kind === 'lakeside' && lake.waterAt(view.groundPoint(rayAt(at)))) return;
      if (blocks.holdPlace(at)) return;
      // Hold-to-walk only exists with tap-to-walk on (Tap or Both).
      if (!tapWalkOn(moveMode())) return;
      const p = view.floorPoint(rayAt(at));
      if (!p) return;
      const cell = `${Math.floor(p.x / BUILD_CELL)}:${Math.floor(p.y / BUILD_CELL)}`;
      if (cell === holdCell) return;
      holdCell = cell;
      walkTo(at, false);
    },
    turn: (d) => (runOn() ?? rig).turn(d),
    // PC: the right mouse button dragged sideways turns the room, it settles on a quarter view (owner 30 Nov); touch stays fixed.
    drag: (dx) => (runOn() ?? rig).drag(dx),
    dragEnd: () => (runOn() ?? rig).dragEnd(),
    pan: (dx, dy) => {
      // The player took over the view: the first-view framing stops.
      walked = true;
      rig.pan(dx, dy);
    },
    zoom: (f) => {
      const rn = runOn();
      if (rn) rn.zoom(f);
      else rig.zoomBy(f);
    },
  });

  // A test hook for the console and later end-to-end checks (only with ?e2e in the address).
  if (new URLSearchParams(location.search).has('e2e')) Object.assign(window, { __ph3d: { particles, startBar, emotes, api, roomDrops, tavern, rig, me, build, inventory, places, view, blocks, lake, stage, mine, crypt, realm, cat, usables, paint, roomPanel, forgive, stick, stickWalk, chatBus, chatDrawer: chat, invDrawer: inventory.drawer } });

  // ---------- Frame loop ----------
  let last = performance.now();
  let t = 0;
  let frames = 0;
  stage.renderer.setAnimationLoop((now: number) => {
    // SAFE LOAD: a second frame means the first one ran through: the game started, so the save it came from becomes the backup.
    stats.frame(now);
    if (++frames === 2) api.confirmStarted();
    // FIND MOMENT: a legendary find slows the room's animation for 0.25 s (draw only; the mine and crypt run at full speed).
    const dt = frameDt(now, last) * (mine.active || crypt.active ? 1 : findSlowScale(now));
    last = now;
    t += dt;
    // In the mine its own scene and camera draw (mine/mine3d.ts); the room waits behind it.
    if (mine.active || crypt.active) {
      stick.frame();
      stickWalk.update(now);
      if (runStickOn(controls())) (mine.active ? mine : crypt).stick(stick.vec);
    }
    if (mine.active) return mine.frame(dt, t);
    if (crypt.active) return crypt.frame(dt, t);
    if (realm.active) {
      stick.frame();
      return realm.frame(dt, t);
    }
    stick.frame();
    stickWalk.update(now);
    me.update(dt, t);
    audio3d.frame(dt, me.c.walking, panels.open !== null);
    if (me.c.walking) walked = true;
    // The follow slack shrinks on a narrow (portrait) screen, as in the runs: a stick walk sideways never leaves the avatar at the edge.
    rig.update(dt, me.c.walking && now >= followHoldUntil ? { x: me.c.root.position.x, z: me.c.root.position.z } : null, FOLLOW_DEADZONE * Math.min(1, innerWidth / innerHeight));
    const g = rig.ground();
    places.current.update(dt, t, Math.atan2(g.x, g.z));
    build.update();
    blocks.update(dt, t);
    particles.update(dt);
    roomDrops.update(dt, t);
    usables.update(dt, t);
    cat.update(dt, t);
    const head = rig.toScreen(new THREE.Vector3(me.c.root.position.x, 2.2, me.c.root.position.z));
    popups.update(head);
    emotes.update(head);
    const still = reducedMotion();
    for (const f of flames) {
      const k = flameFactor(f.phase, t, still);
      f.mesh.scale.set(1, k * 1.08, 1);
      if (f.light) f.light.intensity = f.base * k * (stage.night ? 1 : 0.35);
    }
    view.world.animate(t);
    view.world.cutaway(g.x, g.z, dt);
    view.cutaway(g);
    stage.renderer.render(stage.scene, rig.camera);
  });
}

start().catch((e: unknown) => {
  console.error('The game could not start', e);
  opened?.halt();
  showBootError(prefixedStorage(browserStorage()));
});
