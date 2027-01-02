// CS1 THE CASTLE SQUARE in 3D (docs/PLAN-CASTLE-SQUARE.md 3): a public data room like the Grand Hotel lobby (negative id, never saved).
// This module is the square's Place3d: a tap on a stall (its counter, awning, sign or seller) walks to the front of its counter, the seller
// waves and the STALL PANEL opens (open stalls); a covered stall says it is setting up; the south arch leads to South Beach.
// CS2: the day's townsfolk browse (squareLife3d.ts), the notice board opens its panel, and the Grand Hotel's front door on the back wall walks
// into the lobby (stepping onto it, armed like the arch); the lobby's front door walks back out here.
// The read-only guard (hotel/publicGuard.ts) shadows the api while you are here: walks and sits plan on the square's grid, nothing can be
// placed or broken; buying is the catalog's own buy flow. The room switch (fade, view, camera) is places3d.ts. No rules here.
// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the square is a walled town; your tavern's facade has the one door you can walk through
// (stepping onto it, armed like the hotel door, opens your tavern), and on the square the Worlds button opens the TOWN MAP (townMap3d.ts).
import type * as THREE from 'three';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { readEffects } from '../core/particles3d.ts';
import { U } from '../kit.ts';
import { claimSeason, seasonRun, seasonShown } from '../core/seasonOnce.ts';
import { frontCue, personCue } from '../core/cueShapes.ts';
import { sellerIcon } from '../core/shopPicture.ts';
import type { Cue } from '../core/nearCue.ts';
import { matsMesh, roadMat, stepMat } from '../room/doorMats3d.ts';
import { createSnowfall3d } from '../realm/snowfall3d.ts';
import {
  carnivalTownArrival, carnivalTownExit, parkTownExit, townExitCells, onCarnivalTownExit, onParkTownExit, parkTownArrival, getStall, onSquareArch, onSquareHotelDoor, onSquareTavernDoor, squareArchRect, squareArrival, squareHotelDoorRect, squareTavernDoorRect, townExitWalk, squareDayOf, squareHotelArrival, squareLookup, squareTavernArrival, stallFront, stallRect,
  type FurnitureItem, type GameAPI, type Point, type TodayExtras, type Room, type SquareScene, type StageId, type StallId, type TownPin,
  ownedClothing,
  castleGateMid, castleGateRect, castleSquareArrival, onCastleGate, townTalkLine,
  wardrobeSpares,
  dogCornerFront,
  festivalStallFront, festivalStallRect, type FestivalStall, doorstepTapWins,
  onRoadEnd, roadArrival, roadEndMid, roadEndRect, type Rect,
} from '@pixel-hotel/shared';
import type { CrierNews } from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Place3d } from '../game/places3d.ts';
import { stageLockLine } from '../game/stageStore.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { YAW } from '../core/facing.ts';
import { createBoardPanel } from './boardPanel3d.ts';
import { todayBoardFront, todayBoardHit, todayBoardMid, type TodayBoardHit } from './squareBoard3d.ts';
import { createTodayPanel, TODAY_PANEL_ID, type TodayDoors } from './squareBoardPanel3d.ts';
import { createErrandPanel } from './errandPanel3d.ts';
import { hitsPlazaSeat, seatTap } from './fountainSeats3d.ts';
import { createWish3d } from './wish3d.ts';
import { createDogCorner, DOG_YAW, type DogCorner3d } from '../dog/dogCorner3d.ts';
import { createTownClock } from './townClock3d.ts';
import { createSnowPlay3d } from './snow3d.ts';
import { guardHail } from './joys2.ts';
import { createSquareSecrets } from './secrets3d.ts';
import { setSquareFestival, squareFestival } from './squareFestival3d.ts';
import { festivalArrival, squareSeasonChanged, squareVisit } from './squareSeason.ts';
import { roadTavernOf } from '../realm/realmRoadFolk3d.ts';
import type { RoadTavern } from '../realm/roadFolkPlan.ts';
import { TW_POLL_MS } from './tavernWalk.ts';
import { boardFront, buildSquareLife, errandFront, type SquareLife3d, type TownLifeHooks } from './squareLife3d.ts';
import { ANVIL, FRONT } from './stallMarks.ts';
import { createStallPanel, type StallBuys } from './stallPanel3d.ts';
import { tavernDoorTarget, walkFromSeeds } from './seedReturn.ts';
import { buildStalls, type Stalls3d } from './stalls3d.ts';
import { createTownMap3d, type TownAim } from './townMap3d.ts';
import { setTownAvatar } from './townFade3d.ts';
import { addTownSound } from './townSound3d.ts';
import { setWorldsRoute } from './worldsRoute.ts';
import { setCastleGateOpen } from './castleFront3d.ts';
import { createDoorWatch, type DoorHere, OUT_DOWN, OUT_UP } from '../game/doorIntent.ts';
import { TRAVEL_ROOMS_EVENT } from '../game/travelTabs.ts';
import { bigWorld } from './worldFlag.ts';

import { createEventChest3d } from './eventChest3d.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';

export interface Square3dHooks {
  /** Out by the south arch: South Beach (beach/beach3d.ts). */
  goBeach(): void;
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  view: RoomView3d;
  me: OwnAvatar3d;
  /** The seats place (the benches: sit through the api, the guard plans it on the square's grid). */
  seats: Place3d;
  /** Shows a data room: fade, the view with these pieces, the avatar at `at`, the camera (places3d.ts). False = busy, nothing changed. */
  /** `swapped` runs in the dark, once the old place has ended: only then this place's rules go on (a refused switch changes nothing). */
  show(room: Room, items: FurnitureItem[], at: Point, swapped?: () => void): Promise<boolean>;
  /** Re-read beach finds and trades when returning to the square. */
  bagChanged(): void;
  /** The event chest opens with the shared opening (main.ts). */
  surprise(r: OpenRequest): void;
  /** CS2: into the Grand Hotel lobby by its front door (on the square's back wall). */
  goHotel(): void;
  /** TOWN MAP slice 1: into YOUR tavern by its facade's door on the square. */
  goTavern(): void;
  /** L2c: onto the carnival grounds by the town road that leads there (absent = the carnival is off: the road stays a road for later). */
  goCarnival?(): void;
  /** L2c: true while the carnival road is open (its staged step 'carnival' is open); absent = open whenever goCarnival is there. */
  carnivalOpen?(): boolean;
  /** L2e TOWN PARK: true while the west road to the park is open (park on + the lake discovered); with goPark, stepping on it opens the park. */
  park?(): boolean;
  /** L2e: into the town park (the lakeside room) by the west road. */
  goPark?(): void;
  /** SQ10: true while the castle gate is open (hall on + its staged step); with goCastle, stepping onto the gate walks into the great hall. */
  castleOpen?(): boolean;
  /** SQ10: into the castle's great hall through the gate. */
  goCastle?(): void;
  /** The catalog's buy flows (confirm first, then one GameAPI call). */
  buys: StallBuys;
  /** CS4: the buys of one stall (through GameAPI.buyAtStall). */
  buysAt?(stall: StallId): StallBuys;
  gems(): number;
  /** The square hides the hotbar and the Build button (nothing to place or punch here). */
  hudForSquare(on: boolean): void;
  /** TM3: the stage's sun shadow box follows this ground point (world units) on the big town; null = back to the room's middle. */
  sunFollow?(at: { x: number; z: number } | null): void;
  /** Optional market sound hook (a seller calls out, two townsfolk chat); not wired yet. */
  townCue?(kind: 'bark' | 'chatter'): void;
  /** JOB 9: live numbers for the Today board (open doors, players around); absent = those lines stay off. */
  todayExtras?(): TodayExtras;
  /** JOB 6: the open doors as rows under the board's doors line (tap = visit; all = the full list card); null / absent = no rows. */
  todayDoors?(): TodayDoors | null;
}

export function setupSquare3d(h: Square3dHooks) {
  const { api, toast, view, me } = h;
  const guard = createPublicGuard(api);
  /** W1a BIG WORLD (?world=big, worldFlag.ts): set on each visit. The way to South Beach is then the END of the south road (townRoads.ts),
   *  the arch is a plain gate you walk through; the fair grounds' hand-over is the end of the east road. Off = the arch and the gate cells. */
  let big = false;
  const southRect = (): Rect => (big ? (roadEndRect('south') ?? squareArchRect()) : squareArchRect());
  const onSouth = (p: Point): boolean => (big && roadEndRect('south') ? onRoadEnd('south', p) : onSquareArch(p));
  const onFairRoad = (p: Point): boolean => (big && roadEndRect('east') ? onRoadEnd('east', p) : onCarnivalTownExit(p));
  function beach(): void {
    if (!scene) return;
    h.panels.close();
    if (onSouth(me.pos)) return h.goBeach();
    const a = southRect();
    const here = scene;
    walkThen({ x: a.x + a.w / 2, y: a.y + a.h / 2 }, () => {
      if (scene === here && !h.panels.open && onSouth(me.pos)) h.goBeach();
    });
  }
  let scene: SquareScene | null = null;
  let visitDay = 0;
  let seedsAtDoor: { id: string; route: readonly Point[] } | null = null;
  /** DOORS D1: the light mats of the square's doors (your tavern, the Grand Hotel, the south arch): one mesh while on the square. */
  let doorMats: THREE.Mesh | null = null;
  let stalls: Stalls3d | null = null;
  /** DOOR INTENT (game/doorIntent.ts, owner 14 Dec): the arch, the Grand Hotel door, your tavern's door and the open castle gate go only
   *  when meant: a tap on the door itself (the facade, the gate), the door button while standing on it, or the stick pushed into it.
   *  The roads to the carnival and the park stay open roads: walking to their far end goes (a deliberate walk to the town's edge). */
  const doorWatch = createDoorWatch();
  /** L2c: the road to the carnival grounds, armed the same way (coming back from the grounds never sends you there again). */
  let carnivalArmed = false;
  /** L2e: the road to the town park, armed the same way. */
  let parkArmed = false;
  /** SQ10: the castle gate, armed the same way (coming out of the hall never sends you back in). */
  let castleArmed = false;
  /** SQ10: the shut gate's line is said once per visit. */
  let gateSaid = false;
  let life: SquareLife3d | null = null;
  /** THE DOG: Maud's corner (dog/dogCorner3d.ts), once its staged step is open. */
  let dogCorner: DogCorner3d | null = null;
  /** TW-NPC: the last tavern reading (sign, guest timer, places) and when it was read (performance.now ms); polled every TW_POLL_MS. */
  let tavernSeen: { t: RoadTavern; at: number } | null = null;
  let tavernPollT = 0;
  /** CS7: falling snow while a festival with snow dresses the square (Effects Full, motion not reduced): one Points object. */
  let snow: ReturnType<typeof createSnowfall3d> | null = null;
  /** CS7: the festival line shows once per page (not on every visit). */
  /** JOB 9 THE TODAY BOARD on the plaza lamp by the fountain (squareBoard3d.ts) and its panel (squareBoardPanel3d.ts). */
  let todayHit: TodayBoardHit | null = null;
  const today = createTodayPanel({ ui: h.ui, panels: h.panels, today: (x) => api.getTownToday(x), ...(h.todayExtras ? { extras: h.todayExtras } : {}), ...(h.todayDoors ? { doors: h.todayDoors } : {}) });
  const board = createBoardPanel({ ui: h.ui, panels: h.panels, board: async () => (await api.getSquare()).board, renown: async () => (await api.getTavern()).renown.renown });
  const errand = createErrandPanel({
    ui: h.ui,
    panels: h.panels,
    toast,
    errand: () => api.getErrand(),
    handIn: async (id) => {
      const r = await api.handInErrand(id);
      if (r) void refreshErrand();
      return r;
    },
  });
  const panel = createStallPanel({
    walkToTavernDoor(id) {
      const here = scene;
      if (!here) return;
      seedsAtDoor = null;
      void walkFromSeeds(api, me, () => scene === here && h.panels.open === null, () => toast('There is no way there.'), () => {
        seedsAtDoor = { id, route: me.c.route };
      });
    },
    ui: h.ui,
    panels: h.panels,
    buys: h.buys,
    ...(h.buysAt ? { buysAt: h.buysAt } : {}),
    gems: h.gems,
    stall: async (id) => (await api.getSquare()).stalls.find((s) => s.id === id) ?? null,
    wardrobe: async () => {
      const p = await api.getPlayer();
      return { unlocked: ownedClothing(p), spares: wardrobeSpares(p) };
    },
    placed: () => api.getPlacedCounts(),
    cropBox: { cropBox: () => api.getCropBox(), handInCropBox: () => api.handInCropBox(), toast: (t) => h.toast(t) },
  });

  // TOWN MAP slice 1: on the square the Worlds button opens the town map; a pin walks there.
  setWorldsRoute(() => scene !== null, seed => {
    if (!scene || h.panels.open !== 'trynext') return;
    h.panels.close();
    void talk('seed_barrow', seed);
  });
  const townMap = createTownMap3d({
    ui: h.ui,
    panels: h.panels,
    me: () => me.pos,
    chestWaiting: () => chest.waiting,
    goPin: (p: TownPin) => {
      h.panels.close();
      if (p.kind === 'chest') return chest.walkToChest();
      if (p.stall) return void talk(p.stall);
      if (p.event) return talkEvent(p.event);
      if (p.id === 'board')
        return walkThen(p.walkTo, () => {
          me.c.face(YAW.up);
          void board.open();
        });
      walkThen(p.walkTo, null);
    },
    goExit: (id) => {
      h.panels.close();
      if (id === 'south') return beach();
      // L2c: with the carnival on its road is an open exit: the walk ends on the road cells and update() below enters the grounds.
      // W1a: in the big world the open east exit walks to the END of its road (the hand-over there).
      const fairEnd = big && id === 'east' && fairRoad() ? roadEndMid('east') : null;
      const to = fairEnd ?? townExitWalk(id, fairRoad(), parkRoad());
      if (!to) return;
      if (h.goPark && parkRoad() && onParkTownExit(to) && onParkTownExit(me.pos)) return void h.goPark();
      if (h.goCarnival && fairRoad() && onFairRoad(to) && onFairRoad(me.pos)) return void h.goCarnival(); // already standing on the road
      walkThen(to, null);
    },
    travel: () => h.panels.show('travel'),
    rooms: () => globalThis.dispatchEvent?.(new CustomEvent(TRAVEL_ROOMS_EVENT)), // P4: the Travel sheet's Rooms tab (places3d.ts)
    beach,
    beachSeen: async () => (await api.getPlayer()).seen,
    carnival: () => fairRoad(),
    park: () => parkRoad(),
  });

  /** L2c: the carnival road is open now (the carnival on for this page + its staged step; re-asked each time, like the park). */
  function fairRoad(): boolean {
    return !!h.goCarnival && h.carnivalOpen?.() !== false;
  }

  /** L2e: the park's road is open now (re-asked each time: the lake step can open during a visit). */
  function parkRoad(): boolean {
    return !!h.goPark && h.park?.() === true;
  }

  function walkThen(to: Point, then: (() => void) | null, valid?: () => boolean): void {
    void api.walk(to).then((path) => {
      if (valid && !valid()) return;
      if (!path) return toast('There is no way there.');
      if (path.length <= 1) return then?.();
      me.follow(path, then, true);
    });
  }

  /** Talk to a stall: walk to the front of its counter, the seller waves, then its panel (or the setting-up line). */
  async function talk(id: StallId, seed?: string): Promise<void> {
    const s = getStall(id);
    const front = stallFront(id);
    if (!s || !front) return;
    const here = scene, route = me.c.route;
    // The bag is a drawer, so opening it leaves panels.open empty.
    const active = () => here === scene && !h.panels.open && !h.ui.classList.contains('inv3d-on');
    const current = () => active() && route === me.c.route;
    const v = (await api.getSquare()).stalls.find((x) => x.id === id);
    if (seed && !current()) return;
    walkThen(front, () => {
      if (!active()) return;
      me.c.face(YAW.up);
      stalls?.greet(id);
      if (!v?.open) return toast(`${s.sign}: ${s.seller.name} is still setting up. Opens soon.`);
      void panel.open(id, seed);
    }, seed ? current : undefined);
  }

  /** 27 DEC: a tap on the anvil or the forge itself: walk up to it and it opens with its slots, without the stall's panel between. */
  async function toForge(): Promise<void> {
    const s = getStall('square_anvil');
    if (!s || !(await api.getSquare()).stalls.find((x) => x.id === s.id)?.open) return talk('square_anvil');
    walkThen({ x: (s.cell.c + ANVIL.x + FRONT[0]) * U, y: (s.cell.r + ANVIL.z + FRONT[1]) * U }, () => (h.buysAt?.('square_anvil') ?? h.buys).openForge());
  }

  /** BIG-ALL-6 THE EVENT STALL (the festival's own booth while its event stall is open): the booth of this visit, null = none. */
  let eventStall: FestivalStall | null = null;
  /** Walk to the event stall's front, its seller waves, then the event's card opens (the Catalog hub's event route: 'pb-hub-event',
   * game/midwinter3d.ts listens; the literal avoids an import cycle, as in catalog3d.ts HUB_EVENT_OPEN). */
  function talkEvent(event: string): void {
    const s = eventStall;
    if (!s || s.event !== event) return;
    walkThen(festivalStallFront(s), () => {
      if (eventStall?.event !== event) return;
      me.c.face(YAW.up);
      stalls?.greetEvent();
      globalThis.dispatchEvent?.(new CustomEvent('pb-hub-event', { detail: event }));
    });
  }

  /** A closed gate or road says how far you are and how to earn more (nothing when it is open or off for this page). */
  function sayLock(id: StageId): void {
    const line = stageLockLine(id);
    if (line) toast(line);
  }

  /** SQ10: stepping onto the castle gate: into the great hall while it is open, else one calm line per visit (the portcullis is down). */
  function gateStep(): void {
    if (h.castleOpen?.()) return void h.goCastle?.();
    if (gateSaid) return;
    gateSaid = true;
    sayLock('castle');
  }

  /** DOOR INTENT: the door the avatar stands on now (null = none; the roads are no doors). */
  function doorHere(): DoorHere | null {
    const p = me.pos;
    if (onSouth(p)) return ARCH;
    if (onSquareHotelDoor(p)) return HOTEL;
    if (onSquareTavernDoor(p)) return TAVERN;
    if (h.goCastle && h.castleOpen?.() && onCastleGate(p)) return CASTLE;
    return null;
  }
  const ARCH: DoorHere = { key: 'arch', out: OUT_DOWN, label: 'South Beach', go: beach };
  const HOTEL: DoorHere = { key: 'hotel', out: OUT_UP, label: 'Into the Grand Hotel', go: () => h.goHotel() };
  const TAVERN: DoorHere = { key: 'tavern', out: OUT_UP, label: 'Into your tavern', go: () => h.goTavern() };
  const CASTLE: DoorHere = { key: 'castle', out: OUT_UP, label: 'Into the great hall', go: () => gateStep() };

  // JOYS D5: a wish at the fountain's water (wish3d.ts).
  const wish = createWish3d({ me, toast, walkThen, parent: () => view.group.parent ?? view.group });
  // D27: the town clock strikes the real hour while you are here (townClock3d.ts).
  const clock = createTownClock({ say: (text) => toast(text) });
  // D20 MIDWINTER NOW: snowballs and a snowman while snow lies: Midwinter and January (snow3d.ts; look only).
  const snowPlay = createSnowPlay3d({ api, ui: h.ui, toast, me, parent: () => view.group.parent ?? view.group, walkThen, folkAt: () => life?.folkAt() ?? [] });
  // D25 LITTLE SECRETS: the lantern that rocks, the crumb for the pigeons, the morning greeting (secrets3d.ts; never advertised).
  const secrets = createSquareSecrets({ me, parent: () => view.group.parent ?? view.group, walkThen, life: () => life, sellers: () => stalls?.sellers() ?? [] });
  /** D25: the gate guards' hail for a famous keeper (null below the hail rank), read once per visit. */
  let hail: string | null = null;

  const chest = createEventChest3d({ api, me, walkThen, open: h.surprise, bagChanged: h.bagChanged });

  const place: Place3d = {
    claims: (ray) => !!scene && (chest.pick(ray) || (dogCorner?.pick(ray) ?? false) || (stalls?.pick(ray) ?? null) !== null || (life?.pick(ray) ?? null) !== null || (todayHit?.pick(ray) ?? false) || hitsPlazaSeat(ray, scene) || (life?.pickFolk(ray) ?? null) !== null || snowPlay.claims(ray) || secrets.claims(ray)),
    cues() {
      if (!scene) return [];
      const out: Cue[] = [];
      for (const s of stalls?.sellers() ?? []) {
        const [front, rect] = [stallFront(s.id), stallRect(s.id)];
        // What this seller sells, on top of the name plate; while the seller calls out, the words have that place and only the ring shows.
        if (front && rect) out.push(frontCue(`stall:${s.id}`, front, s.at, 1.75, 'shop', rect, { ...sellerIcon(s.id), mute: life?.saying(s.root) ?? false, named: true }));
      }
      if (eventStall) {
        const front = festivalStallFront(eventStall);
        out.push(frontCue('event-stall', front, { x: front.x, y: front.y - 1.5 * U }, 1.75, 'open', festivalStallRect(eventStall)));
      }
      if (todayHit) {
        const m = todayBoardMid(); // cells
        const mid = { x: m.x * U, y: m.z * U };
        out.push(frontCue('today', todayBoardFront(), mid, 1.9, 'read', { x: mid.x - U, y: mid.y - U / 2, w: 2 * U, h: U }));
      }
      const b = boardFront();
      out.push(frontCue('board', b, { x: b.x, y: b.y - U }, 1.9, 'read', { x: b.x - 1.2 * U, y: b.y - 1.4 * U, w: 2.4 * U, h: 0.8 * U }, { quiet: true }));
      out.push(...chest.cues());
      if (dogCorner) out.push(dogCorner.cue());
      if (life?.errandAt) out.push(personCue('errand', life.errandAt, 'task', { news: true }));
      life?.folkAt().forEach((p, i) => out.push(personCue(`folk:${i}`, p, 'talk', { quiet: true })));
      return out;
    },
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (!scene) return false;
      if (chest.tap(ray)) return true;
      const hit = stalls?.pick(ray);
      // GUIDE AUDIT 19 DEC: the booth's tap box reaches over the tavern's doorstep (the guide's lit door mark): a doorstep tap is the door's.
      if (hit && (hit.stall || !doorstepTapWins(ground))) {
        const passer = life?.pickFolk(ray, hit.distance);
        if (passer) void townTalk(passer);
        else if (hit.stall) void (hit.stall === 'square_anvil' && stalls?.pickForge(ray) ? toForge() : talk(hit.stall));
        else if (hit.event) talkEvent(hit.event);
        return true;
      }
      if (dogCorner?.pick(ray)) {
        walkThen(dogCornerFront(), () => {
          me.c.face(DOG_YAW);
          void dogCorner?.meet();
        });
        return true;
      }
      if (snowPlay.tap(ray)) return true; // D20: the snow pile / snowman
      if (todayHit?.pick(ray)) {
        walkThen(todayBoardFront(), () => {
          me.c.face(YAW.up);
          void today.open();
        });
        return true;
      }
      const spot = life?.pick(ray) ?? null;
      if (spot === 'board') {
        walkThen(boardFront(), () => {
          me.c.face(YAW.up);
          void board.open();
        });
        return true;
      }
      if (spot === 'errand') {
        walkThen(errandFront(), () => {
          me.c.face(YAW.up);
          void errand.open();
        });
        return true;
      }
      if (spot === 'tavern') {
        const on = tavernDoorTarget();
        if (onSquareTavernDoor(me.pos) && !me.c.walking) h.goTavern();
        else walkThen(on, () => onSquareTavernDoor(me.pos) && h.goTavern()); // a tap on the facade: walk to its door, then in
        return true;
      }
      if (spot === 'hotel') {
        const d = squareHotelArrival();
        const into = { x: d.x, y: 16 };
        if (onSquareHotelDoor(me.pos) && !me.c.walking) h.goHotel();
        else walkThen(into, () => onSquareHotelDoor(me.pos) && h.goHotel());
        return true;
      }
      // TK1 THE TOWN KNOWS YOU: a tap on a townsperson = one line about you (never walks you away).
      const folk = life?.pickFolk(ray) ?? null;
      if (folk) {
        void townTalk(folk);
        return true;
      }
      if (secrets.tapLamp(ray)) return true; // D25: a lamp post's lantern rocks
      if (h.seats.tap(ray, ground)) return true;
      // SQ1: a tap on the fountain sits you on its rim (the side you tapped), a tap on a plaza bench on the bench (shared seat rule, guard).
      if (wish.tap(ray)) return true;
      const seat = seatTap(ray, scene);
      if (seat) {
        void api.sit(seat.uid, seat.tap).then((r) => {
          if (!r) return toast('That seat cannot be reached.');
          me.follow(r.path, () => me.sit(r.seat, YAW[r.seat.facing], seat.seatY));
        });
        return true;
      }
      if (!ground) return true;
      if (onSouth(ground) && onSouth(me.pos) && !me.c.walking) {
        beach();
        return true;
      }
      if (onSquareHotelDoor(ground) && onSquareHotelDoor(me.pos) && !me.c.walking) {
        h.goHotel();
        return true;
      }
      if (onSquareTavernDoor(ground) && onSquareTavernDoor(me.pos) && !me.c.walking) {
        h.goTavern();
        return true;
      }
      // SQ10: a tap on (or just behind) the castle gate walks onto it; standing on it already steps through.
      const gate = h.goCastle ? castleGateMid() : null;
      if (gate && (onCastleGate(ground) || (ground.y < gate.y && Math.abs(ground.x - gate.x) < 48))) {
        if (onCastleGate(me.pos) && !me.c.walking) gateStep();
        else walkThen(gate, () => onCastleGate(me.pos) && gateStep());
        return true;
      }
      if (secrets.tapGround(ground)) return true; // D25: a tap on a pigeon from a few steps tosses it a crumb
      walkThen(ground, null);
      return true;
    },
    update(dt, t) {
      if (!scene) return;
      // UTC day boundaries also cover Wren packing up during Quiet Winter and a sleeping tab.
      const day = squareDayOf(Date.now());
      if (day !== visitDay) {
        visitDay = day;
        void refreshSeason(scene, day);
      }
      stalls?.update(dt, t);
      life?.update(dt, t);
      dogCorner?.update(dt, t);
      chest.update(performance.now());
      tavernPollT -= dt * 1000;
      if (tavernPollT <= 0) {
        tavernPollT = TW_POLL_MS;
        void api.getTavern().then((v) => void (tavernSeen = { t: roadTavernOf(v), at: performance.now() })).catch(() => void (tavernSeen = null));
      }
      wish.update(dt);
      clock.update();
      snowPlay.update(dt);
      secrets.update(dt, Date.now());
      snow?.update(dt, t, { x: me.pos.x / U, y: 0, z: me.pos.y / U });
      h.sunFollow?.({ x: me.pos.x / U, z: me.pos.y / U });
      // TM7: the house blocks fade when they hide you (townFade3d.ts; the world's cutaway does the easing).
      setTownAvatar({ x: me.pos.x / U, z: me.pos.y / U });
      doorWatch.frame(doorHere(), me.c.walking, dt, h.panels.open === null);
      if (h.goCarnival) {
        const atRoad = onFairRoad(me.pos);
        if (atRoad && carnivalArmed) {
          carnivalArmed = false;
          if (fairRoad()) h.goCarnival();
          else sayLock('carnival');
        } else if (!atRoad) carnivalArmed = true;
      }
      if (h.goCastle) {
        // The shut gate says its calm line on stepping onto it (no room switch); the open gate is a door (doorHere).
        const atGate = onCastleGate(me.pos);
        if (atGate && castleArmed && !h.castleOpen?.()) {
          castleArmed = false;
          gateStep();
        } else if (!atGate) castleArmed = true;
      }
      if (h.goPark) {
        const atPark = onParkTownExit(me.pos);
        if (atPark && parkArmed) {
          parkArmed = false;
          if (parkRoad()) h.goPark();
          else sayLock('lake');
        } else if (!atPark) parkArmed = true;
      }
    },
    leave() {
      seedsAtDoor = null;
      doorWatch.reset();
      wish.stop();
      clock.reset();
      snowPlay.leave();
      secrets.leave();
      chest.leave();
      stalls?.dispose();
      stalls = null;
      life?.dispose();
      life = null;
      dogCorner?.dispose();
      dogCorner = null;
      tavernSeen = null;
      tavernPollT = 0;
      todayHit?.dispose();
      todayHit = null;
      snow?.dispose();
      snow = null;
      scene = null;
      eventStall = null;
      if (doorMats) {
        doorMats.removeFromParent();
        doorMats.geometry.dispose();
        doorMats = null;
      }
      setTownAvatar(null);
      h.sunFollow?.(null);
      h.hudForSquare(false);
      if (h.panels.open === 'stall' || h.panels.open === 'squareBoard' || h.panels.open === TODAY_PANEL_ID || h.panels.open === 'squareErrand' || h.panels.open === 'townMap') h.panels.close();
    },
  };

  addTownSound(place, { pos: () => me.pos, panelOpen: () => h.panels.open !== null }); // SQ8 TOWN SOUND (townSound3d.ts)

  /** THE STARTING TOWN life: sellers call out and townsfolk wave as you pass (squareLife3d.ts); cue = the optional market sound hook. */
  let crierNews: CrierNews = { craving: null, festival: null };
  const townHooks: TownLifeHooks = {
    me: () => me.pos,
    sellers: () => stalls?.sellers() ?? [],
    greet: (id) => stalls?.greet(id),
    ...(h.townCue ? { cue: h.townCue } : {}),
    // SQ9: the town crier tells this week's craving (once your guests crave things) and the festival (informs only).
    news: () => crierNews,
    hail: () => hail,
    // TW-NPC: the guest timer counted down since the last reading (tavernWalk.ts).
    tavern: () => {
      if (!tavernSeen) return null;
      const { t, at } = tavernSeen;
      return t.arrival ? { ...t, arrival: { inMs: t.arrival.inMs - (performance.now() - at), nextId: t.arrival.nextId } } : t;
    },
  };

  /** GP3-13: the asker stands on the square only while an errand is on offer; rebuild the life group after a hand-in. */
  /** TK1: the last line said (never twice in a row) and a tap counter for the pick's seed. */
  let talkLast: string | null = null;
  let talkN = 0;
  async function townTalk(folk: { say(text: string): void }): Promise<void> {
    const facts = await api.getTownTalk();
    const line = townTalkLine(facts, (talkN++ * 7919) ^ Math.floor(Date.now() / 1000), talkLast);
    talkLast = line.id;
    folk.say(line.text);
  }

  /** D25: the guards hail you by your tavern from renown rank GUARD_HAIL_RANK (joys2.ts guardHail). */
  async function keeperHail(): Promise<string | null> {
    try {
      const [tv, p] = await Promise.all([api.getTavern(), api.getPlayer()]);
      return guardHail(tv.renown.rank, p.innName, Math.floor(Date.now() / 86_400_000));
    } catch {
      return null;
    }
  }

  async function refreshErrand(): Promise<void> {
    const here = scene;
    if (!here) return;
    const seed = await errandSeed();
    if (scene !== here) return;
    life?.dispose();
    life = buildSquareLife(view.group.parent ?? view.group, here, squareDayOf(Date.now()), seed, townHooks);
  }
  async function errandSeed(): Promise<number | null> {
    const e = await api.getErrand();
    if (!e) return null;
    let n = 0;
    for (const c of e.id) n = (n * 31 + c.charCodeAt(0)) | 0;
    return Math.abs(n);
  }

  /** Onto the square: by the south arch (South Beach) or out of the Grand Hotel's front door. */
  async function enter(from: 'arch' | 'hotel' | 'tavern' | 'carnival' | 'park' | 'castle' = 'arch'): Promise<void> {
    // SQ10: the portcullis is up while the great hall is open to you (baked into the square's static mesh: set before the world is built).
    setCastleGateOpen(!!h.goCastle && h.castleOpen?.() === true);
    const wasBig = big;
    big = bigWorld();
    const fairBack = big ? roadArrival('east') : carnivalTownArrival();
    const at = from === 'hotel' ? squareHotelArrival() : from === 'tavern' ? squareTavernArrival() : from === 'carnival' ? (fairBack ?? squareArrival()) : from === 'park' ? (parkTownArrival() ?? squareArrival()) : from === 'castle' ? (castleSquareArrival() ?? squareArrival()) : squareArrival();
    // CS7: the festival of the day must be known before the world is built (it bakes into the square's static mesh).
    const day = squareDayOf(Date.now());
    const [visit, seed] = await Promise.all([squareVisit(api, big), errandSeed()]);
    const { next, v, viewItems } = visit;
    setSquareFestival(v.festival);
    hail = await keeperHail();
    if (!(await h.show(next.room, viewItems, at, () => guard.enter(next, () => me.pos, { lookup: squareLookup, viewItems, anchor: at })))) {
      big = wasBig;
      return;
    }
    visitDay = day;
    dress(visit, seed);
    h.sunFollow?.({ x: at.x / U, z: at.y / U });
    doorWatch.reset();
    carnivalArmed = false;
    parkArmed = false;
    castleArmed = false;
    gateSaid = false;
    const parent = view.group.parent ?? view.group;
    // DOORS D1 (PLAN-DOORS-14DEC 5): the same light mat as every room door, pointing into your tavern, the Grand Hotel and out by the arch.
    doorMats?.removeFromParent();
    doorMats?.geometry.dispose();
    // DOORS D5: the castle gate lights too while it is open (a closed portcullis gives no light: PLAN-DOORS 5, 'closed = no glow').
    const gate = h.goCastle && h.castleOpen?.() ? castleGateRect() : null;
    // The roads off the edge that lead somewhere now (a road still shut gives no sign, like the closed gate).
    const roads = [fairRoad() ? carnivalTownExit() : null, parkRoad() ? parkTownExit() : null].flatMap((e) => (e ? [roadMat(townExitCells(e), e.dir)] : []));
    doorMats = matsMesh([stepMat('tavern', squareTavernDoorRect(), 'up'), stepMat('landing', squareHotelDoorRect(), 'up'), stepMat('square', southRect(), 'down'), ...(gate ? [stepMat('hall', gate, 'up')] : []), ...roads]);
    if (doorMats) parent.add(doorMats);
    secrets.enter(next, Date.now());
    todayHit?.dispose();
    todayHit = todayBoardHit(parent);
    void chest.enter(parent);
    me.c.face(from === 'hotel' || from === 'tavern' || from === 'castle' ? YAW.down : from === 'carnival' ? YAW.left : from === 'park' ? YAW.right : YAW.up);
    h.hudForSquare(true);
  }

  /** Rebuild in place, keeping the avatar, camera and open panels. Ignore reads from an earlier visit. */
  async function refreshSeason(here: SquareScene, day: number): Promise<void> {
    const visit = await squareVisit(api, big);
    if (!squareSeasonChanged(squareFestival(), visit.v.festival)) return;
    const seed = await errandSeed();
    if (scene !== here || visitDay !== day || !guard.on) return;
    const { next, v, viewItems } = visit;
    setSquareFestival(v.festival);
    guard.enter(next, () => me.pos, { lookup: squareLookup, viewItems, anchor: squareArrival() });
    view.setRoom(next.room, viewItems);
    dress(visit, seed);
  }

  function dress(visit: Awaited<ReturnType<typeof squareVisit>>, seed: number | null): void {
    const { next, v, news, dogView } = visit;
    const parent = view.group.parent ?? view.group;
    scene = next;
    eventStall = v.festival?.stall ?? null;
    crierNews = { craving: v.board.cravingsOpen && v.board.weeks[0] ? { drink: v.board.weeks[0].drink, dish: v.board.weeks[0].dish } : null, festival: news };
    life?.dispose();
    stalls?.dispose();
    stalls = buildStalls(parent, v);
    if (snow && v.festival?.snow) snowPlay.refreshGrid(next);
    else if (v.festival?.snow) void snowPlay.enter(next, true);
    else snowPlay.leave();
    snow?.dispose();
    snow = null;
    if (v.festival?.snow) {
      snow = createSnowfall3d(parent as THREE.Scene);
      Object.assign(snow.points.material, { size: 0.11, opacity: 0.8 }); // 24 DEC: the big square flakes read as specks on roofs and dolls
      snow.setOn(readEffects() === 'full' && !prefersReducedMotion());
    }
    // Once per device, and never beside the flag that says the same (core/seasonOnce.ts); the booth's left-over week is its own message.
    if (v.festival && visit.announce) {
      const run = v.festival.leftover && v.festival.stall ? `${seasonRun(v.festival.stall.event, Date.now())}-stall` : seasonRun(v.festival.season, Date.now());
      if (claimSeason(run)) {
        toast(festivalArrival(v.festival));
        seasonShown(run);
      }
    }
    life = buildSquareLife(parent, next, squareDayOf(Date.now()), seed, townHooks);
    dogCorner?.dispose();
    dogCorner = dogView.corner ? createDogCorner({ api, ui: h.ui, toast, gems: h.gems, me: () => me.c.root.position, here: () => scene === next && !h.panels.open, changed: h.bagChanged }, parent, !!v.festival?.snow, dogView) : null;
  }

  return {
    place,
    get inSquare(): boolean {
      return scene !== null;
    },
    seedAtDoor: () => scene && seedsAtDoor?.route === me.c.route && onSquareTavernDoor(me.pos) ? seedsAtDoor.id : null,
    enter,
    /** Walk to a stall and talk (the same as a tap on it). */
    talk,
    /** CS2: the notice board's panel (e2e; a tap on the board walks there first). */
    openBoard: (): Promise<void> => board.open(),
    /** SQ10: the errand panel (the great hall's errand post opens it). */
    openErrand: (): Promise<void> => errand.open(),
    /** JOB 9: the Today board's panel (e2e; a tap on the board walks there first) and the board's middle in world units (e2e screen point). */
    openToday: (): Promise<void> => today.open(),
    todayBoardAt: () => todayBoardMid(),
    /** TK1 (e2e): the feet of the townsfolk that can be tapped for a line now (px). */
    townFolkAt: (): Point[] => life?.folkAt() ?? [],
    /** TK1 (e2e): the id of the last town line said (null = none yet) and how many were said. */
    get townTalkSaid(): { id: string | null; n: number } {
      return { id: talkLast, n: talkN };
    },
    /** TOWN MAP slice 1: the town map panel (e2e; the Worlds button opens it on the square). */
    openTownMap: (lookFor?: TownAim): void => townMap.open(lookFor),
    /** The arch's middle (e2e: walk out to South Beach). */
    archMid: (): Point => {
      const r = southRect();
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    },
    /** Out of the square (another room opens): props gone, the api is the real one again. */
    exit(): void {
      place.leave?.();
      guard.exit();
    },
    status: (): string => (scene ? 'You are at the market' : 'Market stalls: seeds, furniture, blocks, hats, parcels'),
  };
}

export type Square3d = ReturnType<typeof setupSquare3d>;
