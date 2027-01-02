// THE ROOMS (3D, split out of main.ts, NOTES MAIN SPLIT): the room switch (places + its Worlds cards), what follows a room change, the
// paint mode, the Room panel and the lakeside. The tavern, the cellar, the lakeside and the farm register their place here. No rules here.
import type * as THREE from 'three';
import { type ClosedFind, type GameAPI, type Room } from '@pixel-hotel/shared';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { audio3d } from '../audio/audio3d.ts';
import { roomSound } from '../audio/audioMap3d.ts';
import type { Build3d } from '../build/build3d.ts';
import { setupPaint3d } from '../build/paint3d.ts';
import type { FirstView3d } from '../core/firstView3d.ts';
import type { PlaceKey } from '../core/placeBeat.ts';
import type { Screen } from '../core/input.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { maybeStartRats } from '../tavern/ratsRun3d.ts';
import { maybeAskLayout } from '../tavern/layoutOffer3d.ts';
import type { setupTavernLife3d } from '../tavern/tavernLife3d.ts';
import type { BlockPlay3d } from './blockPlay3d.ts';
import { addDuckFeeding } from '../outdoors/duckFeed3d.ts';
import { addFishmonger } from '../outdoors/fishmonger3d.ts';
import { addParkTalk } from '../outdoors/parkTalk3d.ts';
import { addParkWood } from '../woods/parkWood3d.ts';
import { addPondJoys } from '../outdoors/pondJoys3d.ts';
import { addPierBoard } from '../outdoors/pierBoard3d.ts';
import { loadPrefs } from '../../api/prefs.ts';
import { setupLake3d, type Lake3dHooks } from './lakePlay3d.ts';
import { REALM_DOOR_ID, type WorldMode, doorOpensRealm } from './oneWorld.ts';
import { setupPlaces3d } from './places3d.ts';
import { withFrontDoor } from './tavernFrontDoor.ts';
import { askGoSquare, squareEnabled } from '../square/squareFlag.ts';
import { carnivalOn } from '../../api/carnivalFlag.ts';
import { setupRoom3d } from './room3d.ts';
import { maybeShapeHint } from './hotelShapePicker3d.ts';
import type { RoomDrops3d } from './roomDrops3d.ts';
import type { Places3dHooks } from './places3d.ts';

export interface Rooms3dHooks {
  rig: Lake3dHooks['rig'];
  api: GameAPI;
  storage: SaveStorage;
  /** True while the 0-100 guide runs (also before the progress part exists). */
  guideOn(): boolean;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  popups: GainPopups;
  scene: THREE.Scene;
  view: RoomView3d;
  me: OwnAvatar3d;
  first: FirstView3d;
  build: Build3d;
  blocks: BlockPlay3d;
  roomDrops: RoomDrops3d;
  tavern: Awaited<ReturnType<typeof setupTavernLife3d>>;
  hud: { showOpenSign(on: boolean): void; setHotelPill(place: PlaceKey): void; addToMenu(icon: string, label: string, title: string, open: () => void): void };
  inRun(): boolean;
  worldMode: WorldMode;
  rayAt(s: Screen): THREE.Raycaster;
  /** core/unseenSwap3d.ts: a switch to a place with many shaders. */
  unseen?: Places3dHooks['unseen'];
  gold(): number;
  /** Window glass and the world's night pieces follow night and day (after every room redraw). */
  lightRoom(): void;
  /** ONE WORLD trial: go into the realm (null before the runs exist). */
  enterRealm(): Promise<boolean>;
  /** The bag, wallet and HUD follow (inventory3d refresh). */
  refresh(): Promise<void>;
  /** Shows the opened event chest of the square (fx/surpriseOpen3d.ts). */
  surprise?(r: OpenRequest): void;
  /** SAVE 95: a chest from the fishing line went closed into the bag. */
  found?(finds: readonly ClosedFind[]): void;
  /** A fishing line goes out (any water): an open surprise card leaves. */
  castStarted?(): void;
  petOut?(): string | null;
  /** 25 DEC: makes the shaders of `o` ready for `scene` in the background (the first cast does not stall). */
  warm?(o: THREE.Object3D, scene: THREE.Object3D): void;
  /** Painting hides the hotbar like placing. */
  setPlacing(on: boolean): void;
  /** CS1 THE CASTLE SQUARE (flag on): its stall buys and the HUD switch. */
  square?: Places3dHooks['square'];
}

export function setupRooms3d(h: Rooms3dHooks) {
  const { api, ui, panels, toast, view, me, build, blocks } = h;
  /** The fishing, made after the places (the woodland's river asks it). */
  let lakeRef: ReturnType<typeof setupLake3d> | null = null;
  const places = setupPlaces3d({
    surprise: (r) => h.surprise?.(r),
    api, ui, panels, toast, view, me,
    inRun: h.inRun,
    gold: h.gold,
    bagChanged: () => void h.refresh(),
    // FH-B LAND CHAPTER: the tavern's garden door opens your land for everyone (LAND_DOOR_ENABLED; before: only the ONE WORLD trial, ?world=one).
    opensRealm: (kind, doorId) => doorOpensRealm(h.worldMode, kind, doorId),
    enterRealm: h.enterRealm,
    oneWorld: h.worldMode === 'one',
    ...(h.square ? { square: h.square } : {}),
    // L2c THE CARNIVAL GROUNDS: only while the carnival is on for this page (CARNIVAL_ENABLED or ?carnival=1) and the town is there to leave from.
    ...(h.square && carnivalOn() ? { carnival: { popups: h.popups, bagChanged: () => void h.refresh() } } : {}),
    water: { popups: h.popups, pond: () => lakeRef?.pond ?? null },
    ...(h.unseen ? { unseen: h.unseen } : {}),
    opened: async (state, next) => {
      paint.setRoom(state.room);
      blocks.setRoom(state.room);
      h.roomDrops.roomOpened();
      h.lightRoom();
      build.setRoom(state.room);
      build.setItems(next);
      h.hud.showOpenSign(state.room.kind === 'shop');
      h.hud.setHotelPill(places.keyNow());
      audio3d.setPlace(roomSound(state.room));
      if (state.room.kind === 'cellar') void maybeStartRats({ api, ui, toast });
      // KITCHEN APART (SAVE 56): an old tavern is asked once per visit how it moves into the new rooms; the stairs card once (tavern/layoutOffer3d.ts).
      if (state.room.kind === 'shop') void maybeAskLayout({ api, ui, toast, storage: h.storage, guideOn: h.guideOn, reopen: (room) => places.open(room.id) });
      h.first.arrived(state.room);
      if (state.room.kind === 'hotel') void api.getPlayer().then((p) => maybeShapeHint(state.room, next, p.hotelRoomId, toast)); // FH-S
      await h.refresh();
      await roomPanel.refresh();
    },
  });
  h.tavern.panels.setGardenWalk(
    () => !places.away() && !places.dataPlaceIn() && places.realmDoorSpot() !== null,
    () => places.walkToDoor(REALM_DOOR_ID),
  );
  h.tavern.panels.setCellarWalk(() => !places.away() && !places.dataPlaceIn() && view.room.kind === 'shop' && places.walkToDoor('tavern_to_cellar'));
  // COLD READER round 3: the tavern's front door steps out onto the castle square (game/tavernFrontDoor.ts).
  places.register(['shop'], withFrontDoor(h.tavern, {
    room: () => view.room,
    me: () => me.pos,
    walking: () => me.c.walking,
    active: () => squareEnabled() && !build.build.on && panels.open === null,
    leave: () => askGoSquare('tavern'), // R3-7: out in front of the tavern facade, not at the south arch
    walkTo: (p, then) => void api.walk(p).then((path) => {
      if (!path) return toast('There is no way to that door.');
      if (path.length <= 1) return then();
      me.follow(path, then, true);
    }),
  }));
  // The cellar: its keg racks first (tap = walk over, then the Cask panel), then seats.
  h.tavern.casks.setUpstairs(() => {
    if (!places.away() && !places.dataPlaceIn() && view.room.kind === 'cellar') places.walkToDoor('cellar_to_tavern');
  });
  places.register(['cellar'], h.tavern.casks.cellarPlace(places.seats));
  /** The same room came back changed (a style, painted cells): redraw it in place, no room switch. */
  const redrawRoom = (r: Room): void => {
    view.setRoom(r, view.items);
    h.lightRoom();
    blocks.setRoom(r);
    build.setRoom(r);
  };
  // PAINT CELLS / PAINT SOIL (build/paint3d.ts): while on, a press is the paint's; the hotbar hides like while placing.
  const paint = setupPaint3d({
    api, ui, scene: h.scene, toast, rayAt: h.rayAt,
    groundPoint: (r) => view.groundPoint(r),
    room: () => view.room,
    unlocked: async () => (await api.getPlayer()).unlockedStyles,
    roomChanged: redrawRoom,
    setActive: h.setPlacing,
  });
  // THE ROOM PANEL (game/room3d.ts): a Room tile in the one Menu (upgrade, styles, paint, the Rooms cards).
  const roomPanel = setupRoom3d({
    api, ui, panels, toast,
    room: () => view.room,
    items: () => view.items,
    addEntry: (open) => h.hud.addToMenu('room', 'Remodel', 'Remodel: upgrade, styles, paint', open),
    roomChanged: redrawRoom,
    openRoom: (id) => places.open(id),
    startPaint: () => void paint.start(),
    refresh: h.refresh,
  });
  // L2e TOWN PARK: the park's town gate walks back onto the square (null while the park or the square is off).
  const toTown = places.leavePark();
  const lake = setupLake3d({
    rig: h.rig,
    api, ui, scene: h.scene, me, toast, popups: h.popups, afterChange: () => void h.refresh(), ...(toTown ? { toTown } : {}), playing: () => panels.open === null,
    ...(h.found ? { found: h.found } : {}),
    ...(h.castStarted ? { castStarted: h.castStarted } : {}),
    ...(h.petOut ? { petOut: h.petOut } : {}),
    frameFishing: () => loadPrefs(h.storage).fishCamera,
    ...(h.warm ? { warm: h.warm } : {}),
    toTavern() {
      if (view.room.kind !== 'lakeside' || places.away() || places.dataPlaceIn()) return;
      panels.close();
      void places.openKind('shop');
    },
  });
  lakeRef = lake;
  addDuckFeeding(lake, { api, me, toast, afterChange: () => void h.refresh() });
  addPondJoys(lake, { api, me, toast, scene: h.scene }); // D27 skip a stone + D25 the frog (outdoors/pondJoys3d.ts)
  addPierBoard(lake, { api, toast, scene: h.scene }); // F-C pier board: this week's weigh-in fish (outdoors/pierBoard3d.ts)
  // The wood behind the pond: chopping, gathering, the river, the seats, the ball, the road to your land, the mine and the crypt (woods/parkWood3d.ts).
  addParkWood(lake, {
    api, toast, me, popups: h.popups, bagChanged: () => void h.refresh(),
    toLand: () => places.goPlace('realm'),
    toRun: (p) => places.goPlace(p),
    ...(h.square?.sunFollow ? { sunFollow: h.square.sunFollow } : {}),
    playing: () => panels.open === null && !ui.querySelector('.confirm-shade, dialog[open]'),
  });
  const fishmonger = addFishmonger(lake, { api, ui, me, panels, toast, scene: h.scene, changed: () => void h.refresh() }); // sell fish, buy bait (outdoors/fishmonger3d.ts)
  addParkTalk(lake, { api, me }); // PARK TALK: tap a park stroller = one line (outdoors/parkTalk3d.ts)
  places.register(['lakeside'], lake);
  places.register(['farm'], places.seats);
  return { places, paint, roomPanel, lake, fishmonger };
}
