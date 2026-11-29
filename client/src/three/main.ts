// 3D GAME PAGE (client/three.html, dev server only; the live build does not include it). Only wiring: it opens the real game on the
// 3D page's own save, builds the stage, the room, the avatar, the camera, the HUD, the bag and hotbar, the catalog, build mode, the
// places (tavern, hotel, cellar; doors and Worlds), routes input and runs the frame loop.
// Rules: shared/ through the GameAPI only. Module layout: docs/NOTES.md "3D MODULE LAYOUT".
import '../ui/ui.css';
import '../ui/skin.css';
import '../ui/sizes.css';
import '../ui/lantern.css';
import '../ui/panelArt.css';
import '../ui/close.css';
import '../ui/declutter.css';
import '../ui/ob3.css';
import '../ui/stashPanel.css';
import * as THREE from 'three';
import { BUILD_CELL, type FurnitureItem } from '@pixel-hotel/shared';
import { browserStorage } from '../api/saveStorage.ts';
import { createGainPopups } from '../ui/gainPopups.ts';
import { createPanels } from '../ui/panels.ts';
import { setupBuild3d } from './build/build3d.ts';
import { setupAvatar3d } from './charMaker/avatar3d.ts';
import { runCharMaker3d } from './charMaker/charMaker3d.ts';
import { runTitle3d } from './title/title3d.ts';
import { openGame3d } from './core/boot.ts';
import { createCameraRig } from './core/cameraRig.ts';
import { createHud } from './core/hud.ts';
import { attachInput, type Screen } from './core/input.ts';
import { addLamps, createStage } from './core/stage.ts';
import { prefixedStorage } from './core/storage3d.ts';
import { setupBlockPlay3d } from './game/blockPlay3d.ts';
import { setupCatalog3d } from './game/catalog3d.ts';
import { setupInventory3d, type Inventory3d } from './game/inventory3d.ts';
import { setupLake3d } from './game/lakePlay3d.ts';
import { setupPlaces3d } from './game/places3d.ts';
import { flames, U } from './kit.ts';
import { buildFarmWorld } from './outdoors/farmScene.ts';
import { buildLakeWorld } from './outdoors/lakeScene.ts';
import { OwnAvatar3d } from './people/ownAvatar.ts';
import { RoomView3d } from './room/roomView.ts';
import { setupTavernLife3d } from './tavern/tavernLife3d.ts';
import { registerWorld } from './world.ts';

/** Room for the HUD around the first view (CSS px): the right button column, the top line, the hotbar. */
const FREE_RIGHT = 68;
const FREE_TOP = 56;
const FREE_BOTTOM = 84;

async function start(): Promise<void> {
  const host = document.getElementById('game');
  const ui = document.getElementById('ui');
  if (!host || !ui) throw new Error('#game or #ui element missing');

  await runTitle3d(); // the 3D title screen (title/): Play, coins, ease in; ?notitle skips
  // A new 3D save opens the 3D character maker first (charMaker/).
  const game = await openGame3d(prefixedStorage(browserStorage()), Date.now, Math.random, () => runCharMaker3d(ui));
  const { api } = game;
  api.startClock();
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
  const rig = createCameraRig({ x: room.w / U / 2, z: room.h / U / 2 });
  /** FIRST VIEW: until the first walk the furniture stays framed in the free area (left of the column, between top line and hotbar). */
  let walked = false;
  const frameRoom = (): void => {
    const pts = view.items.flatMap((i) => {
      const c = view.centreOf(i.uid);
      return c ? [new THREE.Vector3(c.x / U, 0, c.y / U), new THREE.Vector3(c.x / U, 1.2, c.y / U)] : [];
    });
    // The own avatar belongs in the first view too (body and head).
    pts.push(new THREE.Vector3(me.pos.x / U, 0, me.pos.y / U), new THREE.Vector3(me.pos.x / U, 1.8, me.pos.y / U));
    if (pts.length === 0) pts.push(new THREE.Vector3(me.pos.x / U, 0, me.pos.y / U));
    const pad = 12;
    rig.frame(pts, { x: pad, y: FREE_TOP, w: Math.max(120, innerWidth - FREE_RIGHT - pad * 2), h: Math.max(120, innerHeight - FREE_TOP - FREE_BOTTOM) });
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
  let gold = 0;
  const hud = createHud(ui, {
    turn: (d) => rig.turn(d),
    toggleNight: () => stage.setNight(!stage.night),
    togglePixel: () => stage.setPixel(!stage.pixel),
    toggleOpen: () => api.setTavernOpen(!tavern.store.view.open).then(async (open) => (await tavern.store.refresh(), open)),
    worlds: () => panels.toggle('travel'),
    catalog: () => panels.toggle('catalog'),
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panels.open !== null) panels.close();
  });

  const ray = new THREE.Raycaster();
  const rayAt = (s: Screen): THREE.Raycaster => {
    ray.setFromCamera(new THREE.Vector2((s.x / innerWidth) * 2 - 1, -(s.y / innerHeight) * 2 + 1), rig.camera);
    return ray;
  };

  const tavern = await setupTavernLife3d({
    api,
    scene: stage.scene,
    ui,
    room: view,
    me,
    toast: hud.toast,
    toScreen: (p) => rig.toScreen(p),
    onPlayer: (g) => {
      gold = g;
      hud.setGold(g);
    },
    panels,
  });
  hud.setOpen(tavern.store.view.open);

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
  });
  blocks.setRoom(room);
  setupAvatar3d({ api, ui, panels, me, look: self!.look, addButton: (b) => hud.addBeforeMore(b) });

  let catalog: ReturnType<typeof setupCatalog3d> | null = null;
  let invRef: Inventory3d | null = null;
  const inventory = await setupInventory3d({
    api,
    ui,
    panels,
    toast: hud.toast,
    info: hud.info,
    room: () => view.room,
    startPlacing: (id) => build.startPlacing(id),
    // Blocks and seeds go to the block play (three/game/blockPlay3d.ts).
    selectMaterial: (id) => blocks.select(id),
    onPlayer: (p) => {
      gold = p.wallet.gold;
      hud.setGold(gold);
      const owned: Record<string, number> = {};
      for (const f of invRef?.inventory.furniture ?? []) if (f.roomId === null) owned[f.typeId] = (owned[f.typeId] ?? 0) + 1;
      catalog?.refresh(p, owned);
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
  await inventory.refresh();

  const places = setupPlaces3d({
    api,
    ui,
    panels,
    toast: hud.toast,
    view,
    me,
    gold: () => gold,
    opened: async (state, next) => {
      blocks.setRoom(state.room);
      view.world.night?.(stage.night);
      view.world.windowGlass.emissiveIntensity = stage.night ? 1.3 : 0.15;
      build.setRoom(state.room);
      build.setItems(next);
      hud.showOpenSign(state.room.kind === 'shop');
      rig.setBounds(view.room.w / U, view.room.h / U);
      rig.jumpTo({ x: me.pos.x / U, z: me.pos.y / U });
      await inventory.refresh();
    },
  });
  places.register(['shop'], tavern);
  const lake = setupLake3d({ api, ui, scene: stage.scene, me, toast: hud.toast, popups, afterChange: () => void invRef?.refresh() });
  places.register(['lakeside'], lake);
  places.register(['farm'], places.seats);
  hud.showOpenSign(view.room.kind === 'shop');
  if (game.notice) hud.toast(game.notice);

  // ---------- Input: a tap acts, a hold walks, a drag moves the view, two fingers turn ----------
  let holdCell = '';
  const walkTo = (s: Screen, ring: boolean): void => {
    const p = view.floorPoint(rayAt(s));
    if (!p) return;
    walked = true;
    void api.walk(p).then((path) => path && me.follow(path, null, ring));
  };
  /** Who owns the press now: the pour or building. */
  let owner: 'pour' | 'build' | 'lake' | 'blocks' | null = null;
  attachInput(stage.canvas, {
    press: (at) => {
      owner = null;
      blocks.pressEnded();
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
      if (owner === 'build') build.move(at);
      if (owner === 'blocks') blocks.move(at);
      if (owner === 'lake') {
        const r = rayAt(at);
        lake.move(at, r, view.groundPoint(r));
      }
    },
    release: (at, tap) => {
      if (owner === 'pour') tavern.pour.control.up();
      if (owner === 'build') build.release(at, tap);
      if (owner === 'blocks') blocks.release();
      if (owner === 'lake') lake.release();
      owner = null;
    },
    blocked: () => panels.open !== null,
    tap: (at) => {
      // A tap on the room with a panel open only closes the panel.
      if (panels.open !== null) return panels.close();
      if (build.tap(at)) return;
      const r = rayAt(at);
      const ground = view.groundPoint(r);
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
      const p = view.floorPoint(rayAt(at));
      if (!p) return;
      const cell = `${Math.floor(p.x / BUILD_CELL)}:${Math.floor(p.y / BUILD_CELL)}`;
      if (cell === holdCell) return;
      holdCell = cell;
      walkTo(at, false);
    },
    turn: (d) => rig.turn(d),
    drag: (dx) => rig.drag(dx),
    pan: (dx, dy) => {
      // The player took over the view: the first-view framing stops.
      walked = true;
      rig.pan(dx, dy);
    },
    dragEnd: () => rig.dragEnd(),
    zoom: (f) => rig.zoomBy(f),
  });

  // A test hook for the console and later end-to-end checks (only with ?e2e in the address).
  if (new URLSearchParams(location.search).has('e2e')) Object.assign(window, { __ph3d: { api, tavern, rig, me, build, inventory, places, view, blocks, lake, stage } });

  // ---------- Frame loop ----------
  let last = performance.now();
  let t = 0;
  stage.renderer.setAnimationLoop((now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    me.update(dt, t);
    if (me.c.walking) walked = true;
    rig.update(dt, me.c.walking ? { x: me.c.root.position.x, z: me.c.root.position.z } : null);
    const g = rig.ground();
    places.current.update(dt, t, Math.atan2(g.x, g.z));
    build.update();
    blocks.update(dt, t);
    const head = rig.toScreen(new THREE.Vector3(me.c.root.position.x, 2.2, me.c.root.position.z));
    popups.update(head);
    for (const f of flames) {
      const k = 0.88 + Math.sin(t * 11 + f.phase) * 0.08 + Math.sin(t * 23 + f.phase * 2) * 0.05;
      f.mesh.scale.set(1, k * 1.08, 1);
      if (f.light) f.light.intensity = f.base * k * (stage.night ? 1 : 0.35);
    }
    view.world.animate(t);
    view.world.cutaway(g.x, g.z, dt);
    view.cutaway(g);
    stage.renderer.render(stage.scene, rig.camera);
  });
}

void start();
