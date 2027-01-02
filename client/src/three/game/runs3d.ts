// THE RUNS (3D, split out of main.ts, NOTES MAIN SPLIT): the dig mine, the crypt and the block realm, each with its own scene and camera,
// their Worlds cards and the resume of a saved run. Each comes in and is set up when it is first needed (core/lazyPart.ts, NOTES FIRST LOAD 3);
// until then `mine`, `crypt` and `realm` answer "not active". One backTo for both runs (the place the run's Leave goes back to). No rules here.
import { type ClosedFind, isSeedId, isBlockId, DOOR_SOUND_FADE_MS, type CropId, type GameAPI, type RunView } from '@pixel-hotel/shared';
import { createDoorPush } from '../core/doorPush3d.ts';
import { PLACE_READY_MAX_MS, placeTitle } from '../core/placeBeat.ts';
import { createTapPing } from '../core/tapPing3d.ts';
import { nearRealmDoor } from './oneWorld.ts';
import { needsTool } from './toolTake3d.ts';
import { createRunDoor, placeOfRun } from './savedRun.ts';
import { runBackTo } from './runBackTo.ts';
import { unseenSwap, type RunArrive } from '../core/unseenSwap3d.ts';
import { lakeName } from '../square/parkFlag.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { roomSound } from '../audio/audioMap3d.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { NO_STICK, type MoveMode, type StickVec } from '../core/moveMode.ts';
import type { Stage } from '../core/stage.ts';
import type { Crypt3d } from '../crypt/crypt3d.ts';
import { reducedMotion, U } from '../kit.ts';
import type * as THREE from 'three';
import type { Mine3d } from '../mine/mine3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { Panels } from '../../ui/panels.ts';
import { setOtherWorld, worldsLinks } from './worldsLinks.ts';
import { setupWorldsPanel } from './worldsPanel3d.ts';
import type { Realm3d, Realm3dHooks } from '../realm/realm3d.ts';
import { type LazyPart, lazyPart, PLACE_LOAD_FAILED } from '../core/lazyPart.ts';
import { placeCode } from './lazyCode.ts';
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
  /** FIRST LOAD 7: builds the tavern a game that opened in a run held back, and frames it. */
  buildHeld(): void;
  rig: CameraRig;
  places: Places3d;
  /** OWN WORLDS: the panel registry (the Your worlds panel is made here, next to the land it leads to). */
  panels: Panels;
  blocks: BlockPlay3d;
  /** The bag, wallet and HUD follow (inventory3d refresh). */
  refresh(): Promise<void>;
  /** THE HAND and THE BAR in a run (inventory3d.ts). */
  hand?(): 'pickaxe' | 'weapon' | 'net' | null;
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
  /** SAVE 95: a run put pouches or chests closed in the bag (inventory3d.ts found). */
  found(finds: readonly ClosedFind[]): void;
  /** W6 POND: the lakeside module (rooms3d); the realm fishes its pond with it. */
  lake?: Lake3d;
}

/** Playtest 23 Dec: the land opened at the tavern's far zoom (the player about 25 px tall on a phone); it opens at least this close. */
const LAND_ZOOM_MIN = 0.95;
/** The land's code could not be fetched near its door: wait this long before the next quiet try, ms. */
const NO_LINE_WAIT_MS = 5000;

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
  const backTo = (): string => runBackTo(places.keyNow(), lakeName());
  const done = async (): Promise<void> => {
    audio3d.setPlace(roomSound(view.room));
    h.barChanged?.();
    // FIRST LOAD 7: a game that opened in this run has no tavern yet: it is built now, under the dusk cover.
    if (view.held) await places.beat.through(async () => h.buildHeld(), () => places.titleNow());
    else places.beat.arrive(places.titleNow()); // P1: back from a run, the room's name
    await h.refresh();
  };
  /** The part is there (its code comes in under the dusk cover the first time); false = no line, the player stays where he is. */
  const here = async (p: LazyPart<never> | LazyPart<Mine3d> | LazyPart<Crypt3d> | LazyPart<Realm3d>): Promise<boolean> => {
    if (p.loaded) return true;
    try {
      await places.beat.through<unknown>(() => p.load());
      return true;
    } catch {
      toast(PLACE_LOAD_FAILED);
      return false;
    }
  };
  // WG3 SEAMLESS DOOR (core/doorPush3d.ts): the tavern's land door pushes through instead of fading to black.
  const push = createDoorPush(stage.renderer, reducedMotion);
  if (h.oneWorld) places.setPush(push);
  /** The mine and the crypt open and close with a plain cut: it dissolves instead. */
  const cutScenes: THREE.Object3D[] = [stage.scene];
  const softened = <T extends { scene: THREE.Object3D }>(made: T): T => {
    cutScenes.push(made.scene);
    push.soften(cutScenes);
    return made;
  };
  /** S27b-4: into the mine or the crypt under the dusk cover: `build` makes the place while nothing is drawn, its shaders link, its first
   *  picture is drawn, and only then the cover lifts on it, HUD and all. */
  const arrive: RunArrive = (scene, camera, build, show) =>
    places.beat.through(async () => {
      await unseenSwap(stage.renderer, scene, camera, async () => {
        build();
        push.plainCut();
      });
      await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
      show();
    });
  // THE DIG MINE (mine/): a run with its own scene and camera; the Worlds card starts it from MINE_UNLOCK_LEVEL; a saved visit resumes.
  const minePart: LazyPart<Mine3d> = lazyPart<Mine3d>({
    active: false,
    run: null,
    bar: undefined, // the hotbar asks on the first frame, before this place's code is in
    enter: async (...a) => void ((await here(minePart)) && (await mine.enter(...a))),
    askEnter: async (...a) => void ((await here(minePart)) && (await mine.askEnter(...a))),
  }, async () => softened((await placeCode.mine()).setupMine3d({
    api, ui, stage, me, toast, popups, backTo, done, arrive,
    hand: () => h.hand?.() ?? null,
    barChanged: () => h.barChanged?.(),
    stick: () => (h.runStick() ? NO_STICK : h.stick()),
    steerOk: h.steerOk,
    sfx: (n) => audio3d.sfx(n),
    block: (kind, id, progress) => audio3d.block(kind === 'hit' ? 'cracked' : 'broken', { id, progress }),
    thumbs,
    ping,
    found: h.found,
    entered: () => {
      audio3d.setPlace('mine'); // no arrival ribbon in the mine or crypt (owner 24 Dec)
    },
  })));
  const mine = minePart.part;
  const partOf = (p: 'mine' | 'crypt') => (p === 'mine' ? minePart : cryptPart);
  const door = createRunDoor({
    getRun: () => api.getRun(),
    active: () => mine.active || crypt.active,
    ready: (p) => here(partOf(p)),
    // Under the cover: it takes over the dark of leaving the land.
    open: (p, run) => places.beat.through(async () => void partOf(p).part.enter(run, true)),
  });
  places.registerRun('mine', { status: 'Mine ore for the forge', locked: () => mineLockText(h.level()), go: (leave) => void door(leave, () => mine.askEnter(leave)) });
  // THE CRYPT (crypt/): the dungeon run with its own scene and camera; the Worlds card asks (PLAN-3D-UI: no Dungeon button), a saved run resumes.
  const cryptPart: LazyPart<Crypt3d> = lazyPart<Crypt3d>({
    active: false,
    run: null,
    bar: undefined, // the hotbar asks on the first frame, before this place's code is in
    enter: async (...a) => void ((await here(cryptPart)) && (await crypt.enter(...a))),
    askEnter: async (...a) => void ((await here(cryptPart)) && (await crypt.askEnter(...a))),
  }, async () => softened((await placeCode.crypt()).setupCrypt3d({
    api, ui, stage, me, toast, popups, backTo, done,
    hand: () => h.hand?.() ?? null,
    barChanged: () => h.barChanged?.(),
    stick: () => (h.runStick() ? NO_STICK : h.stick()),
    steerOk: h.steerOk,
    sfx: (n, pitch) => audio3d.sfx(n, pitch),
    busy: () => mine.active,
    arrive,
    thumbs,
    ping,
    found: h.found,
    entered: () => {
      audio3d.setPlace('crypt');
    },
  })));
  const crypt = cryptPart.part;
  /** 26 DEC: the crypt door asks for the sword in the hand, as the mine asks for the pickaxe. */
  const goCrypt = (leave?: () => Promise<void>): void => void door(leave, async () => {
    if (!(await needsTool({ api, toast, afterTake: () => goCrypt(leave) }, 'weapon'))) await crypt.askEnter(leave);
  });
  places.registerRun('dungeon', { status: 'Fight, open chests, bring loot home', locked: () => null, go: goCrypt });
  // THE BLOCK REALM (realm/, B1 S3): its own scene and camera; the Worlds card "My realm" goes in, Worlds again comes back.
  /** A night the player switched on before the land was set up counts there too (realm3d nightForced). */
  let nightWas = stage.night;
  let nightChosen = false;
  stage.onNight((on) => {
    if (on !== nightWas) nightChosen = on;
    nightWas = on;
  });
  let realmWatch: (on: boolean) => void = () => {};
  let noLineAt = Number.NEGATIVE_INFINITY;
  const landHooks = (code: Awaited<ReturnType<typeof placeCode.land>>): Realm3dHooks => ({
    api, ui, stage, me, toast, popups,
    nightChosen: () => nightChosen,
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
      audio3d.setPlace(roomSound(view.room), doorFade());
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
    ...(h.lake ? { lake: h.lake } : {}),
  });
  const realmPart: LazyPart<Realm3d> = lazyPart<Realm3d>({
    active: false,
    world: null,
    walking: false,
    prepared: false,
    areaProbe: () => null,
    dowseProbe: () => null,
    blockUnderFeet: () => null,
    skyDark: () => null, // the sound asks from the first frame
    canSlot: () => false,
    bucketSlot: () => null,
    select() {},
    walkToPlants() {},
    leave: async () => {},
    respawn: async () => {},
    onActive(fn) {
      realmWatch = fn;
      fn(false);
    },
    enter: async (...a) => (await here(realmPart)) && (await realm.enter(...a)),
    askEnter: async () => void ((await here(realmPart)) && (await realm.askEnter())),
    goTo: async (...a) => (await here(realmPart)) && (await realm.goTo(...a)),
    // Asked every frame near the land door: quiet, and after a dropped line not again at once.
    async preload(...a) {
      if (performance.now() - noLineAt < NO_LINE_WAIT_MS) return;
      try {
        await realmPart.load();
      } catch {
        noLineAt = performance.now();
        return;
      }
      await realm.preload(...a);
    },
  }, async () => {
    const code = await placeCode.land();
    const made = code.setupRealm3d(landHooks(code));
    made.onActive(realmWatch);
    return made;
  });
  const realm = realmPart.part;
  // P1 + P3: the Worlds card goes in under the dusk cover, held until the land's chunk meshes and shaders are built (realm.ready, capped:
  // never hangs), so the land never pops in out of a navy void.
  // OWN WORLDS: the same way in for every land (0 = home); from one land to another the first is left under the same cover.
  const goRealm = (world = 0): Promise<boolean> => realm.goTo(world, PLACE_READY_MAX_MS);
  places.registerRun('realm', { status: 'Build, grow crops and divert water', locked: () => null, ready: () => here(realmPart), go: () => goRealm(), here: () => realm.active, pinHere: () => realm.world === 0, leave: () => realm.leave() });
  setupWorldsPanel({
    api, ui, panels: h.panels, toast,
    go: (first) => {
      let id: number | null = null;
      places.goLand(async () => (await here(realmPart)) && (id = await first()) !== null, () => goRealm(id ?? 0));
    },
  });
  /** Every frame (main.ts ticks): near the land door, the land is prepared (meshes + shaders) before the step through. */
  const doorTick = (): void => {
    if (!h.oneWorld || realm.active || realm.prepared || push.busy || mine.active || crypt.active) return;
    if (nearRealmDoor(me.pos, places.realmDoorSpot())) void realm.preload();
  };
  return {
    mine, crypt, realm, push, doorTick, tapPing,
    /** Sets the place up now (a saved run at the start; ?e2e wants every part at once). */
    load: async (which: 'mine' | 'crypt' | 'land'): Promise<void> => void (await { mine: minePart, crypt: cryptPart, land: realmPart }[which].load()),
  };
}

export { placeOfRun };

/** A saved mine visit or crypt run resumes (api.getRun). Resolves when its place is in: the tavern never shows first. */
export async function resumeRun3d(api: GameAPI, runs: ReturnType<typeof setupRuns3d>): Promise<void> {
  const rv = await api.getRun();
  const place = placeOfRun(rv);
  if (!rv || !place) return;
  await runs.load(place).catch(() => undefined); // no line: enter() says so, the run stays saved
  void runs[place].enter(rv.run, rv.paused);
}
