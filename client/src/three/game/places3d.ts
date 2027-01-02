// PLACES in 3D: the room-agnostic switch (like game/roomFlow.ts openRoom / useDoor in 2D). One RoomView3d is reused for every room;
// a PLACE is what a room kind adds on top (its taps and its frame update): the tavern (tavern/), the default one here (seats: sit or
// lie, for the hotel room and the cellar), and later the farm and the lakeside (a folder with a setupX() that returns a Place3d, then
// places.register(['farm'], place)). Travel: walking onto an Inn door spot (suite - tavern - garden, the cellar), or the Worlds panel.
import { dataEntranceFor } from './dataEntrance.ts';
import { worldsLinks } from './worldsLinks.ts';
import { seatHeight } from '../tavern/guestPose.ts';
import { BED_SEAT_TOP, BED_TOP } from '../models/bedchamber.ts';
import { MINER_SEAT_TOP } from '../models/minerLodge.ts';
import { FISHER_LIE_TOP, FISHER_SEAT_TOP } from '../models/fishersRest.ts';
import * as THREE from 'three';
import {
  HOTEL_LOBBY_ID, BIG_SQUARE_SHAPE, farmPlaceShown, parkArrival, doorTapAt, doorWalkPoint, getFurnitureType, innDoorHint, innDoorWalkSpot, isPublicRoomId,
  isMaterialId, suiteArrival, type AvatarLook, type FurnitureItem, type GameAPI, type Inventory, type Point, type PublicScene, type Room, type RoomKind, type RoomState, type StallId, SOUTH_BEACH_ROOM_ID,
} from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Cue } from '../core/nearCue.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { holdToasts } from '../../ui/toastHold.ts';
import type { Place, PlaceCard } from '../../ui/travelPanel.ts';
import { createTravelMap } from './travelMap3d.ts';
import { eveningPlaceLines } from '../tavern/eveningGuestText.ts';
import { placeTitle, type PlaceKey } from '../core/placeBeat.ts';
import { createPlaceBeat, type PlaceBeat } from '../core/placeBeat3d.ts';
import { YAW } from '../core/facing.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { doorFloorCounts } from '../room/doors3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import type { Hotel3d } from '../hotel/hotel3d.ts';
import type { DoorPush } from '../core/doorPush3d.ts';
import { viewItemsOf } from '../hotel/publicGuard.ts';
import type { Square3d } from '../square/square3d.ts';
import { createRoomList } from '../hotel/roomList3d.ts';
import { enterFromLand } from '../hotel/roomListModel.ts';
import { hotelLanding } from '../online/openDoorsModel.ts';
import { onlineLinks } from '../online/onlineLinks.ts';
import { bigCatchToday } from '../outdoors/bigCatchWire3d.ts';
import type { StallBuys } from '../square/stallPanel3d.ts';
import { SQUARE_GO_EVENT, squareGoFrom } from '../square/squareFlag.ts';
import type { Carnival3d } from '../carnival/carnival3d.ts';
import type { Castle3d } from '../castle/castle3d.ts';
import type { Beach3d } from '../beach/beach3d.ts';
import type { Lake3d } from './lakePlay3d.ts';
import { hallOn } from '../castle/hallFlag.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { lakeName, parkOn } from '../square/parkFlag.ts';
import { stageOpen } from './stageStore.ts';
import { levelLock } from './lockText.ts';
import { PLACE_LOAD_FAILED } from '../core/lazyPart.ts';
import { placeCode } from './lazyCode.ts';
import { registerShapeWorld, registerWorld } from '../world.ts';
import { REALM_DOOR_ID } from './oneWorld.ts';
import type { StageId } from '@pixel-hotel/shared';
import { TRAVEL_PICK_EVENT, TRAVEL_ROOMS_EVENT } from './travelTabs.ts';
import { worldsPanel } from '../square/worldsRoute.ts';

/** What a room kind adds: its taps (true = used) and its per-frame update. */
export interface Place3d {
  tap(ray: THREE.Raycaster, ground: Point | null): boolean;
  update(dt: number, t: number, cameraYaw: number): void;
  /** The player came in (room as entered) or went out of a room of this kind. */
  enter?(room: Room): void;
  leave?(): void;
  /** True when the EXACT tap ray hits something this place owns (a market stall): the router then skips tap forgiveness, so a piece
   * near it (a bench in front of a stall) never steals the tap. A real hit wins (CLAUDE.md INPUT). */
  claims?(ray: THREE.Raycaster): boolean;
  /** A tap this place answers before the pieces' own uses (a resident's room: a lamp says what it is, it does not switch). True = done. */
  tapFirst?(ray: THREE.Raycaster): boolean;
  /** A hold or a right-click: says what is under it. True = said. */
  inspect?(ray: THREE.Raycaster): boolean;
  /** NEAR CUE (core/nearCue.ts): the things a tap can use here, now. The nearest lights up; a tapped one flashes. */
  cues?(): Cue[];
  /** The camera follows the feet up here (dunes, the lighthouse stairs), not the ground under them. */
  lift?: boolean;
  /** You show through what stands before you here, in your own colours (core/avatarXray3d.ts 'through'). */
  shade?: boolean;
  /** A point (cells) the standing view looks at for a moment, null = you. */
  focus?(): { x: number; z: number } | null;
  /** R22-PLACE: a place in a data room that owns a press (hold to chop, the reel): true = claimed, then move and release follow. */
  hands?: {
    press(ray: THREE.Raycaster, ground: Point | null): boolean;
    move(ray: THREE.Raycaster, ground: Point | null): void;
    release(): void;
    /** A held press here never walks (water: a tap casts). */
    holdBlocked(ground: Point | null): boolean;
    /** The stick or the keys moved the avatar. */
    walkedAway(): void;
  };
}

/** ONLINE S2: a visited room shown as a data room (online/visit3d.ts). */
export interface VisitPlace3d {
  readonly inside: boolean;
  place: Place3d;
  /** Out of the visit (the guard off, the space left); a room switch calls it before anything else. */
  exit(): void;
}

/** A Worlds card that starts a run: its status line, why it is locked (null = open), and how to go in. */
export interface RunPlace3d {
  status: string;
  locked(): string | null;
  /** `leave` = out of the land the player stands on: a run calls it once its questions are answered. A land answers whether you are in. */
  go(leave?: () => Promise<void>): unknown;
  /** The land: its code is in (false = no line, already said). Asked before the place the player stands in ends. */
  ready?(): Promise<boolean>;
  /** True while the player is there (the realm): its card says Here, and every room card opens (also the room the player left). */
  here?(): boolean;
  /** OWN WORLDS: the card's own Here when that is less than here() (Your land while the player is in another world: Go there goes home). */
  pinHere?(): boolean;
  /** Leaves it first when another card is chosen (the realm: back to the stage scene). */
  leave?(): Promise<void>;
}

export interface Places3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  inRun?(): boolean;
  view: RoomView3d;
  me: OwnAvatar3d;
  gold(): number;
  /** The event chest on the square opens with the shared opening (main.ts). */
  surprise(r: import('../fx/surpriseOpen3d.ts').OpenRequest): void;
  /** A room opened: the caller redraws what depends on it (build grid, bag, HUD, camera). */
  opened(state: RoomState, items: FurnitureItem[]): void | Promise<void>;
  /** The park (many shaders): runs the switch with the world undrawn under the dusk cover and lets the new shaders link beside the game. */
  unseen?<T>(swap: () => Promise<T>): Promise<T>;
  /** ONE WORLD trial: this door of this room kind opens the realm instead of its room (see game/oneWorld.ts). */
  opensRealm?(roomKind: RoomKind, doorId: string): boolean;
  /** ONE WORLD trial: go into the realm (the Worlds card's entry). */
  enterRealm?(): Promise<boolean>;
  /** ONE WORLD (world=one): the Travel map uses Your land for farming and building (W3). */
  oneWorld?: boolean;
  /** CS1 THE CASTLE SQUARE (flag on: square/squareFlag.ts): the catalog's buy flows for its stalls; absent = no square pin. */
  bagChanged(): void;
  square?: { buys: StallBuys; buysAt?(stall: StallId): StallBuys; hudForSquare(on: boolean): void; sunFollow?(at: { x: number; z: number } | null): void };
  /** L2c THE CARNIVAL GROUNDS (flag on: api/carnivalFlag.ts carnivalOn; needs the square, its road leaves from the town): absent = no carnival. */
  carnival?: { popups?: GainPopups; bagChanged?(): void };
  /** SOUTH BEACH: gain pop-ups and the fishing (made after the places). */
  water?: { popups?: GainPopups; pond(): Lake3d['pond'] | null };
  /** P1: the shared place beat (dusk fade + name ribbon); absent = its own. */
  beat?: PlaceBeat;
}

/** The kind each Worlds card opens. Mine and dungeon are runs, not rooms. */
const CARD_KIND: Partial<Record<Place, RoomKind>> = { hotel: 'hotel', shop: 'shop', farm: 'farm', lakeside: 'lakeside' };

export function setupPlaces3d(h: Places3dHooks) {
  const { api, toast, view, me, panels } = h;
  const places = new Map<RoomKind, Place3d>();
  /** Worlds cards that start a run instead of opening a room (the mine; later the dungeon). */
  const runs = new Map<Place, RunPlace3d>();
  let busy = false;
  /** Counts the choices of a place: a town that was slow to load comes in only for the last one. */
  let townAsk = 0;
  /** WG3: the push-through for the land door (set by runs3d once the stage's renderer is known); null = the old black fade. */
  let push: DoorPush | null = null;
  /** The door hint shows once per visit to the page. */
  let doorHint: readonly string[] | undefined;

  /** The default place: seats only (sit, lie). */
  const seats: Place3d = {
    tap(ray, ground) {
      const item = view.pick(ray);
      if (!item || getFurnitureType(item.typeId).seats.length === 0) return false;
      void api.sit(item.uid, ground ?? undefined).then((r) => {
        if (!r) return toast('That seat cannot be reached.');
        // MI-1: a bed's seat is a 'lie' seat: lie down on the mattress (the beds used to seat you in the middle).
        me.follow(r.path, () =>
          r.seat.pose === 'lie'
            ? me.lie(r.seat, YAW[r.seat.facing], BED_TOP[item.typeId] ?? FISHER_LIE_TOP[item.typeId])
            : me.sit(r.seat, YAW[r.seat.facing], seatHeight(item.typeId) ?? BED_SEAT_TOP[item.typeId] ?? MINER_SEAT_TOP[item.typeId] ?? FISHER_SEAT_TOP[item.typeId]),
        );
      });
      return true;
    },
    update() {},
  };
  /** H2 THE GRAND HOTEL (hotel/hotel3d.ts): set up below, after the Travel map it opens. */
  let hotel: Hotel3d | null = null;
  /** The player's look as the last room switch reported it (the door plate's hat and mat on the hotel landing). */
  let look: AvatarLook | null = null;
  // The own suite (kind 'hotel', saved) is the hotel's suite place: seats + its MAIN door onto Lantern Landing; a public room is the hotel's place.
  const placeOf = (kind: RoomKind): Place3d => places.get(kind) ?? (kind === 'hotel' && hotel ? hotel.suite : seats);
  /** CS1 THE CASTLE SQUARE (square/square3d.ts): set up below when its flag is on. */
  let square: Square3d | null = null;
  /** I AM STUCK: where the data place shown now (square, hotel, wood, hall, fair, a visit) was entered. */
  let dataEntrance: Point | null = null;
  let seedArrival: { id: string; route: readonly Point[] } | null = null;
  /** L2c THE CARNIVAL GROUNDS (carnival/carnival3d.ts): set up below when its flag and the square are on. */
  let carnival: Carnival3d | null = null;
  /** SQ10 THE CASTLE GREAT HALL (castle/castle3d.ts): set up below when its flag and the square are on. */
  let castle: Castle3d | null = null;
  /** SOUTH BEACH (beach/beach3d.ts), through the square's south arch: set up below. */
  let beach: Beach3d | null = null;
  /** ONLINE S2: a visited room (online/visit3d.ts) while one is shown; set by attachVisit. */
  let visit: VisitPlace3d | null = null;
  const current = (): Place3d =>
    visit?.inside ? visit.place : beach?.inBeach ? beach.place : carnival?.inGrounds ? carnival.place : castle?.inHall ? castle.place : square?.inSquare ? square.place : hotel && isPublicRoomId(view.room.id) ? hotel.place : placeOf(view.room.kind);

  // POLISH 7 DEC P1: every place switch fades through dusk and names the place on a ribbon (core/placeBeat3d.ts).
  const beat = h.beat ?? createPlaceBeat(h.ui);
  /** The place the view shows now (after a switch): its ribbon words. */
  const keyNow = (): PlaceKey =>
    visit?.inside ? 'visit' : view.room.id === SOUTH_BEACH_ROOM_ID ? 'beach' : carnival?.inGrounds ? 'carnival' : castle?.inHall ? 'castle' : square?.inSquare ? 'square' : hotel && isPublicRoomId(view.room.id) ? 'grand' : view.room.kind;
  const titleNow = (): string => (keyNow() === 'lakeside' ? lakeName() : (keyNow() === 'grand' && hotel?.roomName) || placeTitle(keyNow()));

  /** A data place (no saved room under it) is in now: the castle square, the carnival grounds, a Grand Hotel public room, a visit. */
  const dataPlaceIn = (): boolean => (visit?.inside ?? false) || (beach?.inBeach ?? false) || (carnival?.inGrounds ?? false) || (castle?.inHall ?? false) || (square?.inSquare ?? false) || (hotel?.inHotel ?? false);
  /** Out of every data place: their props go, their guards end and the api is the real one again. */
  function exitDataPlaces(): void {
    visit?.exit();
    hotel?.exit();
    square?.exit();
    carnival?.exit();
    castle?.exit();
    beach?.exit();
  }

  /** S27b-3: the land was entered from a data place, which ended first: the view still holds that place's room, with nobody in it. */
  let emptied = false;
  /** The ribbon stays away while the square only comes back as the ground under a run. */
  let noRibbon = false;
  function emptyDataPlace(): void {
    exitDataPlaces();
    emptied = true;
  }
  /** Out of the land with an ended data place behind it (on the way to a run): the castle square comes back in first, so a run, or a no at
   *  its door, always ends in a real place. Does nothing when a real room waits behind the land. */
  async function groundUnder(): Promise<void> {
    if (!emptied) return;
    noRibbon = true;
    try {
      if (await townHere()) await square?.enter('arch');
    } finally {
      noRibbon = false;
    }
    if (emptied) await openKind('shop', true);
  }

  /** Into a land. In this order under one cover: `ready` (its code, the world itself), then the data place you stand in ends, then `go`. A no
   *  before that changes nothing; a no after it brings the castle square back, so nobody is left in an emptied place. */
  async function intoLand(ready: () => Promise<boolean>, go: () => unknown): Promise<void> {
    if (busy) return;
    busy = true;
    townAsk++;
    try {
      await beat.through(async () => {
        if (!(await ready())) return;
        if (away() === null && dataPlaceIn()) emptyDataPlace();
        try {
          await go();
        } finally {
          if (emptied && away() === null) {
            busy = false; // the square comes in by its own switch
            await groundUnder();
          }
        }
      });
    } catch (e) {
      console.error('The land could not be entered', e);
      toast(PLACE_LOAD_FAILED);
    } finally {
      busy = false;
    }
  }
  /** Out of the land for a run (the Travel map), under the cover: afterwards a real place stands under the run. */
  async function leaveForRun(leave: () => Promise<void>): Promise<void> {
    await beat.dark();
    await leave();
    await groundUnder();
  }

  /** Opens a room: the view, the avatar where the API put it, the place's enter. */
  async function open(roomId: number, arrived?: RoomState, at?: Point): Promise<void> {
    townAsk++;
    const seed = square?.seedAtDoor();
    seedArrival = null;
    // Out of a Grand Hotel public room first: its props go and the api is the real one again (before the api is asked anything).
    exitDataPlaces();
    emptied = false;
    const state = arrived ?? (await api.enterRoom(roomId));
    const items = await api.getItems();
    current().leave?.();
    if (doorHint) toast.clear?.(doorHint);
    view.setRoom(state.room, items);
    const mine = state.avatars[0];
    if (mine) look = mine.look;
    if (mine) {
      me.c.walk([{ x: mine.x, y: mine.y }]);
      me.c.pos = { x: mine.x, y: mine.y };
    }
    if (!arrived && !at && state.room.kind === 'hotel') at = suiteArrival(state.room, items);
    if (at) {
      me.c.walk([{ ...at }]);
      me.c.pos = { ...at };
    }
    current().enter?.(state.room);
    if (seed && state.room.kind === 'shop') seedArrival = { id: seed, route: me.c.route };
    await h.opened(state, items);
    if (arrived && !doorHint) {
      const hint = innDoorHint(state.room);
      if (hint) {
        doorHint = [hint];
        toast(doorHint);
      }
    }
  }

  /** Steps through an Inn door: fade out, the other room opens on the matching door, fade in. */
  async function useDoor(doorId: string): Promise<boolean> {
    if (busy) return false;
    if (h.opensRealm?.(view.room.kind, doorId) && h.enterRealm) {
      const enterRealm = h.enterRealm;
      townAsk++; // a town still loading may not pull you off the land afterwards
      busy = true;
      try {
        // WG3 SEAMLESS DOOR: the push-through (core/doorPush3d.ts), no dusk fade (the land's entered hook shows the ribbon); without it the fade.
        if (push) return await push.run(enterRealm, 'out');
        return await beat.through(enterRealm);
      } finally {
        busy = false;
      }
    }
    if (doorId === REALM_DOOR_ID && !(await farmHere())) return false; // the land door is off: the garden is the old farm
    busy = true;
    try {
      return await beat.through(async () => {
        const state = await api.useDoor(doorId);
        if (!state) {
          toast('That door does not open now.');
          return false;
        }
        await open(state.room.id, state);
        return true;
      }, (ok) => (ok ? titleNow() : null));
    } finally {
      busy = false;
    }
  }

  /** `again` = open it even when it is the room the view shows (coming back from the realm). */
  /** `before` runs under the dusk cover before the room opens (leaving the land first, so the room never shows between). */
  async function openKind(kind: RoomKind, again = false, at?: Point, before?: () => Promise<void>): Promise<void> {
    // Data places (square, beach, a visit) carry a room kind too ('hotel'): being in one is not being in the player's own room.
    if ((kind === view.room.kind && !again && !dataPlaceIn()) || busy) return;
    const p = await api.getPlayer();
    const id = kind === 'hotel' ? p.hotelRoomId : kind === 'shop' ? p.shopRoomId : kind === 'lakeside' ? p.lakesideRoomId : kind === 'farm' ? p.farmRoomId : p.cellarRoomId;
    if (id === undefined) return;
    if (kind === 'hotel' && !(await townHere())) return; // your suite's door leads onto the Grand Hotel's landing: its code first
    if (kind === 'farm' && !(await farmHere())) return;
    // TESTER 19 DEC LIVE M3: from the Travel list the park opened with you ON its gate (half in the arch, the near edge of the park
    // under you, the lower third of the screen empty): every way into the park now stands you on the path, as the west road does.
    let spot = at;
    if (spot === undefined && kind === 'lakeside') {
      const room = await api.getRoom(id);
      if (room) spot = parkArrival(room);
    }
    busy = true;
    try {
      await beat.through(async () => {
        await before?.();
        const swap = (): Promise<void> => open(id, undefined, spot);
        await (kind === 'lakeside' && h.unseen ? h.unseen(swap) : swap());
      }, titleNow);
    } finally {
      busy = false;
    }
  }

  /** ONE WORLD trial: out of the realm by its door, back in the tavern on the spot of the back door. */
  async function backToTavern(): Promise<void> {
    if (!push) return openKind('shop', true, spotOf('tavern_to_garden') ?? undefined, async () => void (await away()?.leave?.()));
    // WG3 SEAMLESS DOOR: back in under the push-through, on the door's spot, facing into the room (away from the door).
    if (busy) return;
    busy = true;
    try {
      await push.run(async () => {
        await away()?.leave?.();
        const id = (await api.getPlayer()).shopRoomId;
        await open(id, undefined, spotOf('tavern_to_garden') ?? undefined);
        me.c.face(YAW.down);
        return true;
      }, 'in');
      beat.arrive(titleNow());
    } finally {
      busy = false;
    }
  }

  /** The away place the player is in now (the realm), if any. */
  const away = (): RunPlace3d | null => [...runs.values()].find((r) => r.here?.()) ?? null;
  /** P1: out of the away place (the land) under the dusk cover, then the next switch takes the cover over (its watchdog lifts it if none). */
  const leaveThen = (there: RunPlace3d, next: () => unknown): Promise<unknown> =>
    beat
      .dark()
      .then(() => there.leave?.())
      .then(next);
  const goPlace = (place: Place): void => {
    const kind = CARD_KIND[place];
    const run = runs.get(place);
    const there = away();
    if (run && !run.locked()) {
      panels.close();
      if (busy) return;
      // TESTER 7 DEC H1: the land is entered from a data place (the castle square, the carnival, a Grand Hotel room, a visit): that place
      // ENDS first, under the dusk cover (before, the square stayed 'in': Worlds showed the town map on the land and a stall pin sold).
      if (run.here) return void intoLand(run.ready ?? (async () => true), () => run.go());
      townAsk++;
      // From the land: the run asks first (its tool, its entry), only then the land is left.
      return void run.go(there ? async () => void (there.here?.() && (await leaveForRun(async () => void (await there.leave?.())))) : undefined);
    }
    if (!kind) return;
    panels.close();
    if (there) return void openKind(kind, true, undefined, async () => void (await there.leave?.()));
    void openKind(kind);
  };
  /** OWN WORLDS: to a land from anywhere (intoLand says in which order). */
  const goLand = (ready: () => Promise<boolean>, go: () => unknown): void => {
    if (busy) return;
    panels.close();
    void intoLand(ready, go);
  };
  /** Frawg's tour: down to your cellar from anywhere. */
  const goCellar = (): void => {
    panels.close();
    const there = away();
    void (there ? openKind('cellar', true, undefined, async () => void (await there.leave?.())) : openKind('cellar'));
  };
  /** Into the town: its code first, so that no line leaves you where you are; then out of the land, if you are on it. */
  const toTown = async (next: () => unknown): Promise<void> => {
    panels.close();
    if (!(await townHere())) return;
    const there = away();
    await (there ? leaveThen(there, next) : next());
  };
  // H1: the Worlds panel is the TRAVEL map (pins and a link to Rooms); the plain card list stays in the 2D game (ui/travelPanel.ts).
  /** Into the Grand Hotel lobby by its front door (leaves the realm first). */
  const goGrand = (): void => void toTown(() => hotel?.enterLobby());
  /** Onto the castle square by its south arch (leaves the realm first). */
  const goSquareFrom = (from: 'arch' | 'tavern', lookFor?: 'beach' | 'carnival'): Promise<void> =>
    toTown(async () => {
      await square?.enter(from);
      // On the way to the beach or the carnival: once in town, the town map shows the road there.
      if (lookFor && square?.inSquare && panels.open === null) square.openTownMap(lookFor);
    });
  const goSquare = (lookFor?: 'beach' | 'carnival'): void => void goSquareFrom('arch', lookFor);
  // CS4: Find it in the Shop and the Build pieces list ask for the square (squareFlag askGoSquare); R3-7: the tavern front door arrives at the facade.
  if (h.square) globalThis.addEventListener?.(SQUARE_GO_EVENT, (e) => void goSquareFrom(squareGoFrom(e)));
  /** BIG-LAND-6: the old farm room still has plants (its Travel pin shows); false for every new save. */
  let farmInUse = false;
  /** GUEST OF THE EVENING: the last known wish line per place (read when the sheet opens). */
  let wishLines: Partial<Record<Place, string>> = {};
  const travel = createTravelMap(h.ui, {
    oneWorld: h.oneWorld ?? false,
    go: goPlace,
    showRooms,
    grand: { status: () => hotel?.status() ?? '', here: () => (hotel?.inHotel ?? false) && away() === null, go: goGrand },
    ...(h.square ? { square: { status: () => square?.status() ?? '', here: () => (square?.inSquare ?? false) && away() === null, go: goSquare } } : {}),
    ways: () => ({ ...(h.square ? { beach: { here: beach?.inBeach ?? false } } : {}), ...(h.square && h.carnival ? { carnival: { here: carnival?.inGrounds ?? false } } : {}) }),
    // P4 ONE TRAVEL SHEET: on the square the Town tab swaps to the town map (square/worldsRoute.ts says where the player stands).
    wishes: () => wishLines,
    worlds: { shown: () => worldsLinks()?.shown() ?? false, hereName: () => worldsLinks()?.hereName() ?? null, open: () => worldsLinks()?.open() },
    town: { here: () => worldsPanel() === 'townMap', open: (lookFor) => square?.openTownMap(lookFor) }, // only on the square, so it is there
  });
  // BIG-LAND-6 step 1 (owner 18 Dec): farming happens on your land; the old farm room keeps a pin only while plants still grow on it
  // (shared farmPlaceShown). Read when the sheet opens; the pin comes or goes with the answer.
  panels.add('travel', travel.el, () => {
    travel.refresh(cards());
    // The Grand Hotel's rows come from the town's code: opened before that is in, the sheet fills up a moment later.
    if (!townIn) loadTown().then(() => panels.open === 'travel' && travel.refresh(cards()), () => undefined);
    void api.getFarm().then((f) => {
      const shown = farmPlaceShown(f);
      if (shown === farmInUse) return;
      farmInUse = shown;
      if (panels.open === 'travel') travel.refresh(cards());
    });
    void api.getEveningGuest().then((v) => {
      const next = eveningPlaceLines(v);
      if (JSON.stringify(next) === JSON.stringify(wishLines)) return;
      wishLines = next;
      if (panels.open === 'travel') travel.refresh(cards());
    });
  });
  // SPEELTEST 25 DEC: a message with a button came up while the map was open, the sheet shrank for it and the tap meant for 'Go there' opened
  // the Wardrobe. Messages wait until the map is closed (they show one by one then); whatever the map itself has to say stands on its card.
  panels.onChange(() => holdToasts(travel, panels.open === 'travel' || panels.open === 'townMap'));
  const list = createRoomList(h.ui, panels, {
    toast,
    residents: () => hotel?.source.rows() ?? [],
    here: () => !away() && (!!square?.inSquare || view.room.id === HOTEL_LOBBY_ID || hotelLanding(view.room.id) || !!visit?.inside),
    landing: () => !away() && hotelLanding(view.room.id),
    mine: () => goPlace('hotel'),
    lobby: goGrand,
    resident: id => void toTown(() => hotel?.visitRoom(id)),
    offline: () => toast('Online play is unavailable here.'),
  });
  // 27 DEC: 'Show me' on a New card and the places in Try next open the map with that place picked.
  globalThis.addEventListener?.(TRAVEL_PICK_EVENT, (e) => {
    // Try next's chairs: on the square, the town map with that stall in view (tryNext3d.ts).
    if ((e as CustomEvent<string>).detail === 'plank_peg') return void square?.openTownMap('plank_peg');
    // The beach is no stage and no pin of its own: the town map, on the square, with the south arch shown.
    if ((e as CustomEvent<string>).detail === 'beach') {
      panels.close();
      if (worldsPanel() === 'townMap') square?.openTownMap('beach');
      else goSquare('beach');
      return;
    }
    travel.pick((e as CustomEvent<StageId>).detail);
    panels.show('travel');
  });
  panels.onChange(() => {
    if (panels.open !== 'travel') travel.pick(null);
  });
  function showRooms(): void {
    if (h.inRun?.()) return toast('Finish your run first.');
    if (busy) return;
    panels.show('rooms');
    if (!townIn) void loadTown().then(list.refresh, () => list.error('Could not load rooms. Try again.'));
  }
  globalThis.addEventListener?.(TRAVEL_ROOMS_EVENT, showRooms);
  /** Shows a public room of the Grand Hotel (no api room switch: it is data): fade, the view, the avatar, the room hooks. */
  const showPublic = (scene: PublicScene, at: Point, swapped?: () => void): Promise<boolean> => showData(scene.room, viewItemsOf(scene), at, swapped);
  /** Shows a data room (the hotel's public rooms, the castle square): `items` are the pieces the room view draws.
   *  The old place ends in the dark, its rules with it; then `swapped` puts the new place's rules on. A refused switch touches neither. */
  async function showData(room: Room, items: FurnitureItem[], at: Point, swapped?: () => void, canEnter?: () => boolean): Promise<boolean> {
    if (busy) return false;
    busy = true;
    try {
      return await beat.through(async () => {
        if (canEnter && !canEnter()) return false;
        dataEntrance = dataEntranceFor(dataEntrance, view.room.id, room.id, at);
        if (dataPlaceIn()) exitDataPlaces();
        else {
          if (view.room.kind === 'shop') api.dropServe();
          current().leave?.();
        }
        swapped?.();
        if (doorHint) toast.clear?.(doorHint);
        view.setRoom(room, items);
        emptied = false;
        me.c.walk([{ ...at }]);
        me.c.pos = { ...at };
        await h.opened({ room, items, avatars: [] }, items);
        return true;
      }, noRibbon ? undefined : titleNow);
    } finally {
      busy = false;
    }
  }
  /** I AM STUCK (Settings): stands the avatar at the entrance of the room or data place shown now. Nothing else changes; false = not now. */
  async function toEntrance(): Promise<boolean> {
    if (busy || away()) return false;
    if (!dataPlaceIn()) {
      const room = view.room;
      await openKind(room.kind, true);
      return true;
    }
    const at = dataEntrance;
    if (!at) return false;
    busy = true;
    try {
      return await beat.through(async () => {
        h.water?.pond()?.stop();
        me.c.walk([{ ...at }]);
        me.c.pos = { ...at };
        // The arrival frame and bounds of the camera, as on the way in; the place itself (props, guard) stays.
        await h.opened({ room: view.room, items: view.items, avatars: [] }, view.items);
        return true;
      }, titleNow);
    } finally {
      busy = false;
    }
  }
  /** Opens the player's own suite with the avatar at its main door. */
  async function openSuite(): Promise<void> {
    await openKind('hotel', true);
  }
  /** The old farm room's ground is in (the first time under the dusk cover); false = no line, said: he stays where he is. */
  let farmIn = false;
  async function farmHere(): Promise<boolean> {
    if (farmIn) return true;
    const ask = ++townAsk;
    try {
      const farm = await beat.through(placeCode.farm);
      registerWorld(['farm'], farm.buildFarmWorld);
      farmIn = true;
      return ask === townAsk; // he chose something else while it loaded
    } catch {
      if (ask === townAsk) toast(PLACE_LOAD_FAILED);
      return false;
    }
  }
  /** A room of your own by its id (the Room panel's cards). */
  async function openRoom(...to: Parameters<typeof open>): Promise<void> {
    const room = to[1]?.room ?? (await api.getRoom(to[0]));
    if (room?.kind === 'farm' && !(await farmHere())) return;
    await open(...to);
  }
  /** THE TOWN (square, great hall, carnival, beach, Grand Hotel) comes in when it is first needed (lazyCode.ts); until then they are null. */
  let townIn = false;
  let townComing: Promise<void> | null = null;
  function loadTown(): Promise<void> {
    townComing ??= placeCode.town().then(setupTown).catch((e: unknown) => {
      console.error('The town could not load', e);
      townComing = null;
      throw e;
    });
    return townComing;
  }
  /** The town is in (the first time under the dusk cover); false = no line, or the player chose something else while it loaded: he stays. */
  async function townHere(): Promise<boolean> {
    const ask = ++townAsk;
    if (townIn) return true;
    try {
      await beat.through(loadTown);
      return ask === townAsk;
    } catch {
      if (ask === townAsk) toast(PLACE_LOAD_FAILED);
      return false;
    }
  }
  function setupTown(code: Awaited<ReturnType<typeof placeCode.town>>): void {
    registerShapeWorld(BIG_SQUARE_SHAPE, code.buildSquareWorld); // W1a BIG WORLD (?world=big): the same town, its room also holds the walked roads
    registerShapeWorld('castle_square', code.buildSquareWorld); // CS1 THE CASTLE SQUARE (a data room, shown only while its flag is on)
    hotel = code.setupHotel3d({
      api, ui: h.ui, toast, view, me, seats,
      show: showPublic,
      look: () => look,
      openSuite,
      showTravel: rooms => rooms ? showRooms() : panels.show('travel'),
      // CS2: with the square on, the lobby's front door opens onto it (the Grand Hotel pin still drops you in the lobby).
      ...(h.square ? { outside: () => void square?.enter('hotel') } : {}),
      playing: () => panels.open === null && !busy, // DOOR INTENT: no door button under a panel or during a switch
    });
    if (h.square) {
      square = code.setupSquare3d({
        api, ui: h.ui, panels, toast, view, me, seats,
        show: showData,
        bagChanged: h.bagChanged,
        surprise: h.surprise,
        goHotel: () => void hotel?.enterLobby(),
        goBeach: () => void enterBeach(),
        // TOWN MAP slice 1: your tavern's facade door on the square opens your tavern (the Travel map's tavern pin, same entry).
        goTavern: () => goPlace('shop'),
        buys: h.square.buys,
        ...(h.square.buysAt ? { buysAt: h.square.buysAt } : {}),
        gems: h.gold,
        hudForSquare: h.square.hudForSquare,
        // JOB 6: the Today board's live lines (open doors, players around) from online (online/onlineLinks.ts; solo = none).
        // L2e S3: + the big catch meter (outdoors/bigCatchWire3d.ts; flag off = nothing).
        todayExtras: () => ({ ...(onlineLinks()?.todayExtras() ?? {}), ...bigCatchToday() }),
        todayDoors: () => {
          const l = onlineLinks();
          return l ? { rows: l.doorRows(), visit: (name: string) => void l.visitDoor(name), all: () => l.openDoors() } : null;
        },
        ...(h.square.sunFollow ? { sunFollow: h.square.sunFollow } : {}),
        // L2c: the town road that leads to the carnival grounds (only while the carnival is on for this page).
        ...(h.carnival ? { goCarnival: () => void enterCarnival(), carnivalOpen: () => stageOpen('carnival') } : {}),
        // SQ10: the castle gate walks into the great hall once its staged step is open (portcullis down before).
        ...(hallOn() ? { castleOpen: () => stageOpen('castle'), goCastle: () => void enterCastle() } : {}),
        // L2e TOWN PARK: the west road walks into the park (the lakeside room) once the lake is discovered (staged step 'lake').
        ...(parkOn() ? { park: () => stageOpen('lake'), goPark: () => void enterPark() } : {}),
      });
      if (hallOn()) {
        castle = code.setupCastle3d({
          api, panels, toast, view, me, seats,
          show: showData,
          goSquare: () => void square?.enter('castle'),
          hudForPublic: h.square.hudForSquare,
          openBoard: () => void square?.openBoard(),
          openErrand: () => void square?.openErrand(),
        });
      }
      if (h.carnival) {
        const hud = h.square.hudForSquare;
        carnival = code.setupCarnival3d({
          api, ui: h.ui, panels, toast, view, me,
          show: showData,
          goTown: () => void square?.enter('carnival'),
          hudForPublic: hud,
          ...(h.square.sunFollow ? { sunFollow: h.square.sunFollow } : {}),
          ...(h.carnival.popups ? { popups: h.carnival.popups } : {}),
          ...(h.carnival.bagChanged ? { bagChanged: h.carnival.bagChanged } : {}),
        });
      }
    }
    if (h.square) {
      beach = code.setupBeach3d({
        api, ui: h.ui, toast, view, me, show: showData,
        pond: () => h.water?.pond() ?? null,
        leave: () => void square?.enter('arch'),
        goTavern: () => goPlace('shop'),
        hudForPublic: h.square.hudForSquare,
        ...(h.square.sunFollow ? { sunFollow: h.square.sunFollow } : {}),
        ...(h.water?.popups ? { popups: h.water.popups } : {}),
        bagChanged: h.bagChanged,
        playing: () => panels.open === null && !busy,
      });
    }
    townIn = true;
  }
  async function enterBeach(): Promise<void> {
    if (busy || !(await townHere()) || !beach || beach.inBeach) return;
    // The view went over but the beach did not come in: back to the square.
    if (!(await beach.enter()) && view.room.id === SOUTH_BEACH_ROOM_ID) void square?.enter('arch');
  }
  /** L2e TOWN PARK: from the square's west road into the park = the lakeside room (the square's props go inside open()). */
  async function enterPark(): Promise<void> {
    if (busy) return;
    const id = (await api.getPlayer()).lakesideRoomId;
    const room = id === undefined ? null : await api.getRoom(id);
    await openKind('lakeside', true, room ? parkArrival(room) : undefined);
  }
  /** L2e: out of the park by its town gate, back onto the square by the west road. */
  function leavePark(): void {
    if (busy) return;
    void townHere().then((ok) => {
      if (ok) void square?.enter('park');
    });
  }
  /** SQ10: from the square's castle gate into the great hall. */
  async function enterCastle(): Promise<void> {
    if (!castle || busy) return;
    await castle.enter();
  }
  /** L2c: from the town onto the carnival grounds. */
  async function enterCarnival(): Promise<void> {
    if (busy || !(await townHere()) || !carnival) return;
    await carnival.enter();
  }
  const cards = (): PlaceCard[] =>
    (['realm', 'hotel', 'shop', 'farm', 'lakeside', 'mine', 'dungeon'] as const).flatMap((place): PlaceCard[] => {
      if (place === 'farm' && !farmInUse) return [];
      const kind = CARD_KIND[place];
      const run = runs.get(place);
      if (run) return [{ place, status: run.status, locked: run.locked(), here: (run.pinHere ?? run.here)?.() ?? false }];
      if (place === 'realm') return [];
      const ready = kind === 'hotel' || kind === 'shop' || (kind !== undefined && places.has(kind));
      return [{ place, status: place === 'shop' ? 'Earn by serving food and drinks' : place === 'hotel' ? 'Your own room' : '', locked: ready ? null : 'Opens later', here: kind === view.room.kind && away() === null && !isPublicRoomId(view.room.id) }];
    });

  return {
    /** The default place (seats: sit, lie): farm and other places fall back on it. */
    seats,
    /** A place for these room kinds (the tavern; later farm, lakeside). */
    register(kinds: readonly RoomKind[], place: Place3d) {
      for (const k of kinds) places.set(k, place);
      if (kinds.includes(view.room.kind)) place.enter?.(view.room);
    },
    /** A Worlds card that starts a run (the mine: its level gate and its entry). */
    registerRun(place: Place, run: RunPlace3d) {
      runs.set(place, run);
    },
    /** True in the player's own rooms (tavern, cellar, suite): no data place is shown. */
    get own(): boolean {
      return !dataPlaceIn();
    },
    get current(): Place3d {
      return current();
    },
    open: openRoom,
    openKind,
    toEntrance,
    /** TOOLS 21 DEC: travel like a Worlds card does (its own gates, runs and away places included). */
    goPlace,
    goCellar,
    goSquare: () => goSquare(),
    openSuite,
    /** Shows a data room (no api room switch); ONLINE S2 visits use it. False = busy. */
    showData,
    showVisit(...args: Parameters<typeof showData>): Promise<boolean> {
      if (busy || h.inRun?.()) return Promise.resolve(false);
      return enterFromLand(toTown, () => showData(...args));
    },
    /** ONLINE S2: the visited-room place (online/visit3d.ts); while `inside`, taps go to it and every room switch calls its exit() first. */
    attachVisit(v: VisitPlace3d): void {
      visit = v;
    },
    backToTavern,
    /** One deliberate next step. Walking elsewhere replaces the route and cancels this offer. */
    seedAtEntrance(bag: Inventory['materials']): boolean {
      if (!seedArrival || busy || away() || dataPlaceIn() || seedArrival.route !== me.c.route) return false;
      return isMaterialId(seedArrival.id) && (bag[seedArrival.id] ?? 0) > 0;
    },
    /** P1: the place beat (dusk fade + name ribbon) every switch uses; runs3d shows the ribbon of a run or the land with it. */
    beat,
    /** P1: the ribbon words of the place the view shows now. */
    titleNow,
    /** The place the view shows now (what a run's 'Back to the ...' names). */
    keyNow,
    /** WG3 SEAMLESS DOOR: the land door uses this push-through instead of the black fade. */
    setPush(p: DoorPush): void {
      push = p;
    },
    /** WG3: the land door's spot (room px) in the room shown now, or null (no land door here). */
    realmDoorSpot(): Point | null {
      return h.opensRealm?.(view.room.kind, 'tavern_to_garden') ? spotOf('tavern_to_garden') : null;
    },
    /** CS1: the castle square (null while its flag is off); e2e and the Travel pin use it. */
    square: (): Square3d | null => square,
    /** L2c: the carnival grounds (null while the carnival is off); e2e uses it. */
    carnival: (): Carnival3d | null => carnival,
    enterCarnival,
    beach: (): Beach3d | null => beach,
    enterBeach,
    /** SQ10: the great hall (null while the hall or the square is off); e2e uses it. */
    castle: (): Castle3d | null => castle,
    enterCastle,
    /** L2e TOWN PARK (null while the park or the square is off): the park's gate back to the square; e2e walks the road with enterPark. */
    leavePark: (): (() => void) | null => (parkOn() && h.square ? leavePark : null),
    enterPark,
    /** The game opens on the castle square: resolves when you stand there; false = it did not come. */
    async startOnSquare(): Promise<boolean> {
      await goSquareFrom('arch');
      return square?.inSquare ?? false;
    },
    /** The wait for the town is over: it no longer comes in by itself when its code is there at last. */
    dropTown(): void {
      townAsk++;
    },
    /** Sets the town up now (?e2e wants every part at once). */
    loadTown,
    /** TESTER 7 DEC H1: a data place (square, carnival, Grand Hotel room, visit) is in now; e2e and tests read it. */
    dataPlaceIn,
    goLand,
    /** True while the player is in an away place (the realm). */
    away: (): boolean => away() !== null,
    useDoor,
    /** A room switch is running (a fade or a push-through). */
    get switching(): boolean {
      return busy;
    },
    walkToDoor,
    /** A tap on an Inn door (its picture, its spot or just in front): walk onto the spot, then step through. False = no door there. */
    tapDoor(ray: THREE.Raycaster, ground: Point | null): boolean {
      // The floor in front of a door counts too, so a door works while its wall is cut away.
      const at = ground ? doorTapAt(view.room, ground, 8) : null;
      const near = at && doorFloorCounts(view.room, at, ground!) ? at : null;
      const id = view.pickDoor(ray) ?? near?.id ?? null;
      if (!id) return false;
      const spot = near?.id === id && ground ? doorWalkPoint(view.room, ground, 8) : spotOf(id);
      return walkToDoor(id, spot);
    },
  };

  function walkToDoor(id: string, spot = spotOf(id)): boolean {
    if (!spot) return false;
    const roomId = view.room.id;
    void api.walk(spot).then((path) => {
      if (view.room.id !== roomId) return;
      if (!path) return toast('There is no way to that door.');
      me.follow(path, () => {
        if (view.room.id === roomId) void useDoor(id);
      }, true);
    });
    return true;
  }

  function spotOf(id: string): Point | null {
    return innDoorWalkSpot(view.room, id);
  }
}

export type Places3d = ReturnType<typeof setupPlaces3d>;
