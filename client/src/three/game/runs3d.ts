// THE RUNS (3D, split out of main.ts, NOTES MAIN SPLIT): the dig mine, the crypt and the block realm, each with its own scene and camera,
// their Worlds cards and the resume of a saved run. One backTo for both runs (the place the run's Leave goes back to). No rules here.
import { isSeedId, isBlockId, DOOR_SOUND_FADE_MS, type CropId, type GameAPI } from '@pixel-hotel/shared';
import { createDoorPush } from '../core/doorPush3d.ts';
import { PLACE_READY_MAX_MS, placeTitle } from '../core/placeBeat.ts';
import { createTapPing } from '../core/tapPing3d.ts';
import { nearRealmDoor } from './oneWorld.ts';
import { needsTool } from './toolTake3d.ts';
import { runBackTo } from './runBackTo.ts';
import { lakeName } from '../square/parkFlag.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { NO_STICK, type MoveMode, type StickVec } from '../core/moveMode.ts';
import type { Stage } from '../core/stage.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import { setupCrypt3d } from '../crypt/crypt3d.ts';
import { reducedMotion, U } from '../kit.ts';
import { setupMine3d } from '../mine/mine3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { Panels } from '../../ui/panels.ts';
import { setOtherWorld, worldsLinks } from './worldsLinks.ts';
import { setupWorldsPanel } from './worldsPanel3d.ts';
import { setupRealm3d, type Realm3dHooks } from '../realm/realm3d.ts';
import { createWayDownSlot } from '../realm/wayDown3d.ts';
import { mineLockText } from './lockText.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { BlockPlay3d } from './blockPlay3d.ts';
import type { Lake3d } from './lakePlay3d.ts';
import type { Places3d } from './places3d.ts';

export interface Runs3dHooks {
  /** YOUR DOG: a press on it on the land (dog/dog3d.ts tapLand). */
  petDog?: Realm3dHooks['petDog'];
  api: GameAPI;
  ui: HTMLElement;
  stage: Stage;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  view: RoomView3d;
  rig: CameraRig;
  places: Places3d;
  /** OWN WORLDS: the panel registry (the Your worlds panel is made here, next to the land it leads to). */
  panels: Panels;
  blocks: BlockPlay3d;
  /** The bag, wallet and HUD follow (inventory3d refresh). */
  refresh(): Promise<void>;
  /** THE HAND and THE BAR in a run (inventory3d.ts). */
  hand?(): 'pickaxe' | 'weapon' | null;
  barChanged?(): void;
  pinHarvest(id: string): Promise<void>;
  visitKitchen(crop: CropId): void;
  showOpenSign(on: boolean): void;
  /** The player level (the mine's Worlds card gate). */
  level(): number;
  /** CONTROLS BY PLACE: the runs take the stick. */
  runStick(): boolean;
  /** TWO THUMBS (?controls=thumbs): the scheme is on for the pointer now (core/inputRouter3d.ts MoveModes3d.thumbs). */
  thumbs?(): boolean;
  /** TWO THUMBS: a floor ping happened (the first-time hint's nudge counts them). */
  floorPing?(at: { x: number; y: number }): void;
  /** Q8: the stick and keys may steer a run now (no panel or menu open). */
  steerOk(): boolean;
  stick(): StickVec;
  releaseStick(): void;
  moveMode(): MoveMode;
  quickBreak(): boolean;
  /** GP3-5 Settings 'Sweep' (the realm's iron / steel pickaxe line). */
  sweep(): boolean;
  /** ONE WORLD trial: the realm's door back to the tavern. */
  oneWorld: boolean;
  /** SURPRISE LADDER V3: shows an opened pouch or chest of a run (fx/surpriseOpen3d.ts). */
  surprise(r: OpenRequest): void;
  /** W6 POND: the lakeside module (rooms3d); the realm fishes its pond with it. */
  lake?: Lake3d;
}

/** Playtest 23 Dec: the land opened at the tavern's far zoom (the player about 25 px tall on a phone); it opens at least this close. */
const LAND_ZOOM_MIN = 0.95;

export function setupRuns3d(h: Runs3dHooks) {
  const { api, ui, stage, me, toast, popups, view, places } = h;
  // TWO THUMBS: the crypt and the mine ping empty floor (and far things in red) instead of walking (core/tapPing3d.ts).
  const tapPing = createTapPing(ui);
  const ping = (at: { x: number; y: number }, far: boolean): void => {
    tapPing(at, far);
    if (!far) h.floorPing?.(at);
  };
  const thumbs = (): boolean => h.thumbs?.() ?? false;
  /** WG3: through the land door the music crossfades in DOOR_SOUND_FADE_MS (the Worlds card keeps the long fade). */
  const doorFade = (): number | undefined => (h.oneWorld ? DOOR_SOUND_FADE_MS / 1000 : undefined);
  /** Where a run's Leave goes back to (the Worlds name of the room under it). */
  const backTo = (): string => runBackTo(view.room.kind, lakeName());
  const done = async (): Promise<void> => {
    audio3d.setPlace(view.room.kind);
    h.barChanged?.();
    places.beat.arrive(places.titleNow()); // P1: back from a run, the room's name
    await h.refresh();
  };
  // THE DIG MINE (mine/): a run with its own scene and camera; the Worlds card starts it from MINE_UNLOCK_LEVEL; a saved visit resumes.
  const mine = setupMine3d({
    api, ui, stage, me, toast, popups, backTo, done,
    hand: () => h.hand?.() ?? null,
    barChanged: () => h.barChanged?.(),
    stick: () => (h.runStick() ? NO_STICK : h.stick()),
    steerOk: h.steerOk,
    sfx: (n) => audio3d.sfx(n),
    block: (kind, id, progress) => audio3d.block(kind === 'hit' ? 'cracked' : 'broken', { id, progress }),
    thumbs,
    ping,
    surprise: h.surprise,
    entered: () => {
      audio3d.setPlace('mine'); // no arrival ribbon in the mine or crypt (owner 24 Dec)
    },
  });
  places.registerRun('mine', { status: 'Mine ore for the forge', locked: () => mineLockText(h.level()), go: () => void mine.askEnter() });
  // THE CRYPT (crypt/): the dungeon run with its own scene and camera; the Worlds card asks (PLAN-3D-UI: no Dungeon button), a saved run resumes.
  const crypt = setupCrypt3d({
    api, ui, stage, me, toast, popups, backTo, done,
    hand: () => h.hand?.() ?? null,
    barChanged: () => h.barChanged?.(),
    stick: () => (h.runStick() ? NO_STICK : h.stick()),
    steerOk: h.steerOk,
    sfx: (n, pitch) => audio3d.sfx(n, pitch),
    busy: () => mine.active,
    thumbs,
    ping,
    surprise: h.surprise,
    entered: () => {
      audio3d.setPlace('crypt');
    },
  });
  /** 26 DEC: the crypt door asks for the sword in the hand, as the mine asks for the pickaxe. */
  const goCrypt = (): void => void needsTool({ api, toast, afterTake: goCrypt }, 'weapon').then((no) => { if (!no) void crypt.askEnter(); });
  places.registerRun('dungeon', { status: 'Fight, open chests, bring loot home', locked: () => null, go: goCrypt });
  // THE BLOCK REALM (realm/, B1 S3): its own scene and camera; the Worlds card "My realm" goes in, Worlds again comes back.
  const realm = setupRealm3d({
    api, ui, stage, me, toast, popups,
    stick: h.stick,
    moveMode: h.moveMode,
    ...(h.petDog ? { petDog: h.petDog } : {}),
    quickBreak: h.quickBreak,
    sweep: h.sweep,
    block: (kind, info) => audio3d.block(kind, info),
    sfx: (name) => audio3d.sfx(name),
    selected: () => h.blocks.selected,
    entered: (world) => {
      setOtherWorld(world.id !== 0);
      audio3d.setPlace('farm', doorFade());
      places.beat.arrive(world.title ?? placeTitle('realm')); // OWN WORLDS: another world says its own name
      worldsLinks()?.look();
      h.showOpenSign(false);
      h.releaseStick();
      void h.refresh();
    },
    left: async () => {
      setOtherWorld(false);
      worldsLinks()?.look();
      audio3d.setPlace(view.room.kind, doorFade());
      h.showOpenSign(view.room.kind === 'shop');
      const tool = realm.e2e.tool;
      if (view.room.kind !== 'lakeside') h.blocks.select(tool && (isBlockId(tool) || isSeedId(tool)) ? tool : null);
      // WG3: back through the land door the room keeps the land's zoom (same framing both sides; the phone minimum still applies on arrival).
      if (h.oneWorld) h.rig.zoomBy(realm.camera.zoom / h.rig.camera.zoom);
      h.rig.jumpTo({ x: me.pos.x / U, z: me.pos.y / U });
      await h.refresh();
    },
    roomZoom: () => Math.max(h.rig.camera.zoom, LAND_ZOOM_MIN),
    bagChanged: () => void h.refresh(),
    pinHarvest: h.pinHarvest,
    portal: () => h.oneWorld,
    portalUsed: (crop) => {
      if (crop && (!realm.active || !h.steerOk())) return;
      void places.backToTavern().then(() => {
        if (crop && !realm.active && h.view.room.kind === 'shop' && h.steerOk()) h.visitKitchen(crop);
      });
    },
    worldLocked: (id) => worldsLinks()?.nameNew(id),
    openWorlds: () => worldsLinks()?.open(),
    wayDown: createWayDownSlot({ api, ui, toast, mine, crypt, leaveRealm: () => realm.leave() }),
    ...(h.lake ? { lake: h.lake } : {}),
  });
  // P1 + P3: the Worlds card goes in under the dusk cover, held until the land's chunk meshes and shaders are built (realm.ready, capped:
  // never hangs), so the land never pops in out of a navy void.
  // OWN WORLDS: the same way in for every land (0 = home); from one land to another the first is left under the same cover.
  const goRealm = (world = 0): Promise<unknown> => places.beat.through(() => realm.goTo(world, PLACE_READY_MAX_MS));
  places.registerRun('realm', { status: 'Build, grow crops and divert water', locked: () => null, go: () => void goRealm(), here: () => realm.active, pinHere: () => realm.world === 0, leave: () => realm.leave() });
  setupWorldsPanel({
    api, ui, panels: h.panels, toast,
    go: (first) =>
      places.goLand(() =>
        places.beat.through(async () => {
          const id = await first();
          return id === null ? false : realm.goTo(id, PLACE_READY_MAX_MS);
        }),
      ),
  });
  // WG3 SEAMLESS DOOR (core/doorPush3d.ts): the tavern's land door pushes through instead of fading to black.
  const push = createDoorPush(stage.renderer, reducedMotion);
  if (h.oneWorld) places.setPush(push);
  // The mine and the crypt open and close with a plain cut: it dissolves instead.
  push.soften([stage.scene, mine.scene, crypt.scene]);
  /** Every frame (main.ts ticks): near the land door, the land is prepared (meshes + shaders) before the step through. */
  const doorTick = (): void => {
    if (!h.oneWorld || realm.active || realm.prepared || push.busy || mine.active || crypt.active) return;
    if (nearRealmDoor(me.pos, places.realmDoorSpot())) void realm.preload();
  };
  return { mine, crypt, realm, push, doorTick, tapPing };
}

/** A saved mine visit or crypt run resumes (api.getRun). */
export function resumeRun3d(api: GameAPI, runs: ReturnType<typeof setupRuns3d>): void {
  void api.getRun().then((rv) => {
    if (rv?.run.dig) void runs.mine.enter(rv.run, rv.paused);
    else if (rv?.run.place === 'crypt') void runs.crypt.enter(rv.run, rv.paused);
  });
}
