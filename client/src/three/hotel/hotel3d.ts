// THE GRAND HOTEL in 3D (H2 = GH1-GH3, docs/PLAN-GRAND-HOTEL.md 1, 2.3, 3, 8): the lobby, the two offline landings and the residents'
// furnished example rooms (27 Dec, shared residentRooms.ts: walk, sit, look, tap a piece = how to get it) as read-only public rooms drawn in the one RoomView3d. This module is the hotel's Place3d (taps, walk-on spots, the lift plate) plus the suite's main door,
// which now opens onto Lantern Landing. Travel: Travel map pin -> lobby (front door) -> lift -> landing -> your door -> suite, and back.
// The room switch itself (fade, view, camera) is places3d.ts; the read-only guard is publicGuard.ts; who lives where is hotelSource.ts.
// Not here yet: the gift and the greeter (GH8).
import type * as THREE from 'three';
import {
  TO_LET_TAP, hotelDoorTarget, landingOf, landingScene, liftButtons, liftSpotRect, lobbyScene, howToGet, howToGetStyle, getFurnitureType, getStyle, residentScene, suiteArrival, type ResidentScene,
  onMainDoor, publicArrival, publicSpotAt, type GameAPI, type HotelFloor, type HotelTarget, type LandingDoor, type LiftButton, type Point,
  type PublicScene, type PublicSpot, PALETTE_NAMES, roomScore, type AvatarLook, type OwnDoor, doorZoneRect,
} from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { personCue, thingCue } from '../core/cueShapes.ts';
import type { Cue, CueAct } from '../core/nearCue.ts';
import type { Place3d } from '../game/places3d.ts';
import { U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { matsMesh, stepMat } from '../room/doorMats3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { localHotelSource, type HotelSource } from './hotelSource.ts';
import { buildHotelProps, type HotelHit, type HotelProps } from './hotelScene3d.ts';
import { createLiftSheet } from './lift3d.ts';
import { buildFigures, buildLobbyLife, type LobbyLife3d } from './lobbyLife3d.ts';
import { createPublicGuard } from './publicGuard.ts';
import { createResidentInfo } from './residentInfo3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { onlineLinks } from '../online/onlineLinks.ts';
import { createDoorWatch, type DoorHere, matMiddle, OUT_DOWN, OUT_UP, tapsDoorway } from '../game/doorIntent.ts';

export interface Hotel3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  toast: Toast;
  view: RoomView3d;
  me: OwnAvatar3d;
  /** The seats place (sit / lie through the api: the guard plans it on the public grid). */
  seats: Place3d;
  /** Shows a public room: fade, the view, the avatar at `at`, the camera (places3d.ts). False = busy, nothing changed. */
  show(scene: PublicScene, at: Point): Promise<boolean>;
  /** Opens the player's own suite with the avatar at its main door (places3d.ts). */
  openSuite(): Promise<void>;
  /** The Travel map (rooms = on its Rooms tab). */
  showTravel(rooms: boolean): void;
  /** The player's look as last seen by a room switch (null = not yet): the hat and top colour of your door plate and mat. */
  look(): AvatarLook | null;
  /** CS2: the lobby's front door walks out onto the castle square (absent = the Travel map, as before). */
  outside?(): void;
  /** DOOR INTENT: false while a panel covers play (no door button, no push through a door). Absent = always. */
  playing?(): boolean;
}

/** NEAR CUE: what each lobby piece is for. Only the desk (whose room to visit) lights up; the lift is a way out: its mat says so. */
const HOTEL_CUES: Readonly<Record<string, { act: CueAct; quiet?: boolean }>> = {
  hotel_desk: { act: 'book' }, guest_ledger: { act: 'book', quiet: true }, key_pigeonholes: { act: 'book', quiet: true }, desk_bell: { act: 'talk', quiet: true },
  lift_gate: { act: 'down', quiet: true }, grand_stair: { act: 'down', quiet: true }, upper_arch: { act: 'down', quiet: true }, fire_bowl: { act: 'light', quiet: true },
  hotel_notice_board: { act: 'read', quiet: true }, portrait_frame: { act: 'look', quiet: true }, welcome_chest: { act: 'open', quiet: true }, welcome_lectern: { act: 'book', quiet: true },
};

const isHome = (s: PublicScene): s is ResidentScene => s.place !== 'lobby' && 'resident' in s.place;

const spotKey = (s: PublicSpot): string => (s ? (s.at === 'landingDoor' ? `door:${s.slot}` : s.at) : '');

export function setupHotel3d(h: Hotel3dHooks) {
  const { api, toast, view, me } = h;
  const source: HotelSource = localHotelSource();
  const guard = createPublicGuard(api);
  let scene: PublicScene | null = null;
  let doors: LandingDoor[] = [];
  let props: HotelProps | null = null;
  /** The light on the ground at the ways out (room/doorMats3d.ts; the material is shared). */
  let mats: ReturnType<typeof matsMesh> = null;
  const dropMats = (): void => {
    mats?.removeFromParent();
    mats?.geometry.dispose();
    mats = null;
  };
  /** GH7 slice a: the lobby's staff, porter and chatting townsfolk (lobby only). */
  let life: LobbyLife3d | null = null;
  /** The spot the avatar stood on last frame (a walk-on acts once, on stepping onto it). */
  let lastSpot = '';
  /** DOOR INTENT (game/doorIntent.ts): the doors of the public rooms (lobby front door, landing doors) and the suite's main door go only
   *  when meant: a tap on the door itself, the door button while standing on its mat, or the stick pushed out through it. The lift
   *  spot still opens its plate when stepped on (a panel, not a room switch). */
  const doorWatch = createDoorWatch();
  const suiteWatch = createDoorWatch();
  const playing = (): boolean => h.playing?.() ?? true;
  /** The stars of your suite when you last stood in it (your plate shows them). */
  let suiteStars = 1;
  const ownDoor = (): OwnDoor => {
    const look = h.look();
    return { stars: suiteStars, hat: look?.hat || null, top: (look ? PALETTE_NAMES[look.shirt] : undefined) ?? 'crimson' };
  };

  const floorOf = (s: PublicScene | null): 'lobby' | HotelFloor => (s === null || s.place === 'lobby' || isHome(s) ? 'lobby' : (s.place as { landing: HotelFloor }).landing);
  const info = createResidentInfo(h.ui);
  /** The resident's room shown now, else null. */
  const home = (): ResidentScene | null => (scene && isHome(scene) ? scene : null);
  const lift = createLiftSheet(h.ui, (id) => void liftPick(id));

  async function enter(next: PublicScene, at: Point): Promise<void> {
    lift.close();
    const visit = isHome(next) ? next : null;
    const nextDoors = next.place === 'lobby' || visit ? [] : landingOf(floorOf(next) as HotelFloor, source.neighbours(), ownDoor());
    const guarded = (s: PublicScene, anchor?: Point): void => guard.enter(s, () => me.pos, { ...(anchor ? { anchor } : {}), ...(isHome(s) ? { showcases: s.showcases } : {}) });
    guarded(next, at);
    if (!(await h.show(next, at))) {
      // Busy (another switch runs): the room on screen keeps its own guard state.
      if (scene) guarded(scene);
      else guard.exit();
      return;
    }
    // show() ran leave() of the place before (the props of an earlier public room are gone; the guard stays on): build this one's.
    scene = next;
    doors = nextDoors;
    props = buildHotelProps(view.group.parent ?? view.group, next, doors);
    dropMats();
    mats = matsMesh(visit ? [stepMat('landing', doorZoneRect(next.room), 'down')] : [...(next.place === 'lobby' ? [{ ...stepMat('square', doorZoneRect(next.room), 'down'), ground: 0.04 /* over the woven doormat */ }] : []), stepMat('landing', liftSpotRect(), 'up')]);
    if (mats) (view.group.parent ?? view.group).add(mats);
    life = next.place === 'lobby' ? buildLobbyLife(view.group.parent ?? view.group, next) : visit ? buildFigures(view.group.parent ?? view.group, next, { staff: [visit.host], pairs: [] }) : null;
    if (visit) info.enter(visit.host.name);
    lastSpot = spotKey(publicSpotAt(next, at));
    doorWatch.reset();
  }

  const goLobby = (from: 'door' | 'lift'): Promise<void> => enter(lobbyScene(), publicArrival('lobby', from));
  const goLanding = (floor: HotelFloor, from: 'lift' | { slot: number }): Promise<void> => enter(landingScene(floor), publicArrival({ landing: floor }, from));

  /** Into a resident's furnished room, from their door or from the Rooms list. */
  async function goRoom(id: string): Promise<void> {
    const s = residentScene(id);
    if (s) await enter(s, suiteArrival(s.room));
  }

  async function liftPick(id: LiftButton['id']): Promise<void> {
    if (id === 'find') return h.showTravel(true);
    audio3d.act('lift');
    if (id === 'lobby') return goLobby('lift');
    if (id === 'mine') return h.openSuite();
    return goLanding(id, 'lift');
  }

  function knock(slot: number): void {
    const d = doors[slot];
    if (!d) return;
    if (d.kind === 'own') return void h.openSuite();
    if (d.kind === 'tolet' || !d.neighbour) return toast(TO_LET_TAP);
    audio3d.act('knock');
    if (d.plate.room) return void goRoom(d.neighbour.id);
    toast(`Knock knock. ${d.neighbour.name} is not home.`);
  }

  /** Acts on a target of the shared hotel table. */
  function act(t: HotelTarget | null): void {
    if (!t) return;
    if (t.go === 'lift') return lift.open(liftButtons(t.current, source.neighbours()));
    if (t.go === 'map') return h.outside ? h.outside() : h.showTravel(false);
    if (t.go === 'suite') return void h.openSuite();
    if (t.go === 'landing') return void goLanding(t.floor, { slot: t.slot });
    if (t.go === 'room') return void goRoom(t.id);
    toast(TO_LET_TAP);
  }

  /** What stepping onto a spot of the current public room does. */
  function onSpot(s: PublicSpot): void {
    if (!scene || !s) return;
    const visit = home();
    if (visit) return act(hotelDoorTarget({ from: 'resident', id: visit.place.resident }));
    const floor = floorOf(scene);
    if (floor === 'lobby') return act(hotelDoorTarget({ from: 'lobby', spot: s.at === 'door' ? 'door' : 'lift' }));
    if (s.at === 'landingDoor') return knock(s.slot);
    act(hotelDoorTarget({ from: 'landing', floor, spot: 'lift' }));
  }

  /** Walks to a point; `then` runs on arrival (or at once when already there). */
  function walkThen(to: Point, then: (() => void) | null): void {
    void api.walk(to).then((path) => {
      if (!path) return toast('There is no way there.');
      if (path.length <= 1) return then?.();
      me.follow(path, then, true);
    });
  }
  /** TAPPABLE 26 DEC: first walk up to it (the nearest free spot beside it that a path reaches), then use it. Near already = at once. */
  async function walkUp(at: Point, sides: readonly Point[], then: () => void): Promise<void> {
    if (Math.hypot(at.x - me.pos.x, at.y - me.pos.y) <= 1.9 * U) return then();
    const here = scene;
    for (const p of sides) {
      const path = await api.walk(p);
      if (here !== scene) return;
      if (path) return void me.follow(path, then, true);
    }
    then(); // no way beside it: it answers from here, as before
  }
  const around = (at: Point, r = 1.4 * U): Point[] =>
    [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: at.x + x! * r, y: at.y + y! * r }))
      .sort((a, b) => Math.hypot(a.x - me.pos.x, a.y - me.pos.y) - Math.hypot(b.x - me.pos.x, b.y - me.pos.y));
  /** Up to the front of a piece on the wall or the floor. */
  function upTo(uid: number, then: () => void): void {
    const t = props?.things().find((x) => x.hit.kind === 'piece' && x.hit.uid === uid);
    if (!t) return then();
    const at = { x: t.x * U, y: t.z * U };
    const front = { x: at.x, y: (t.z + t.hd + 0.55) * U };
    void walkUp(at, [front, ...around(at)], () => {
      me.c.face(Math.atan2(at.x - me.pos.x, at.y - me.pos.y));
      then();
    });
  }
  const centre = (r: { x: number; y: number; w: number; h: number }): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  /** Walks onto a spot (stepping onto it acts, in update()); standing on it already = it acts now. */
  function goSpot(to: Point, s: Exclude<PublicSpot, null>): void {
    if (spotKey(s) === lastSpot && !me.c.walking) return onSpot(s);
    // DOOR INTENT: a tap on a door walks there and goes through on arrival; the lift acts on stepping onto its spot (update()).
    walkThen(to, s.at === 'lift' ? null : () => {
      if (scene && spotKey(publicSpotAt(scene, me.pos)) === spotKey(s)) onSpot(s);
    });
  }

  /** DOOR INTENT: the door the avatar stands on in a public room (the lift spot is no door here). */
  function doorAt(s: PublicSpot): DoorHere | null {
    if (!scene || !s || s.at === 'lift') return null;
    if (home()) return { key: 'resident-door', out: OUT_DOWN, label: 'Out to the landing', go: () => onSpot(s) };
    if (s.at === 'door') return { key: 'lobby-door', out: OUT_DOWN, label: h.outside ? 'Out to the square' : 'Outside', go: () => onSpot(s) };
    const d = doors[s.slot];
    if (!d) return null;
    return { key: `landing-door:${s.slot}`, out: OUT_UP, label: d.kind === 'own' ? 'Into your room' : d.plate.room ? `Into the ${d.plate.room.toLowerCase()}` : 'Knock', go: () => onSpot(s) };
  }

  /** A tap on a hotel piece. */
  function tapHit(hit: HotelHit): void {
    if (!scene) return;
    if (hit.kind === 'door') {
      const d = doors[hit.slot];
      if (d) goSpot(centre(d.spot), { at: 'landingDoor', slot: d.slot });
      return;
    }
    switch (hit.typeId) {
      case 'lift_gate':
        return goSpot(centre(liftSpotRect()), { at: 'lift' });
      case 'desk_bell':
        // The bell: the keeper looks up and answers (walk to the front of the desk; the directory opens from the desk or the ledger).
        audio3d.toy('bell');
        life?.bell(me.pos);
        return walkThen({ x: 9 * 32, y: 2 * 32 + 16 }, null);
      case 'grand_stair':
      case 'upper_arch':
        // The upper floors go by lift (the rope is across the stairs): walk to the lift, its plate opens there.
        toast('Roped off: take the lift.');
        return goSpot(centre(liftSpotRect()), { at: 'lift' });
      case 'hotel_desk':
      case 'guest_ledger':
      case 'key_pigeonholes':
        // The keeper's desk: one directory (the Travel map's Rooms tab), from the front of the desk.
        return walkThen({ x: 9 * 32, y: 2 * 32 + 16 }, () => h.showTravel(true));
      case 'fire_bowl':
        // GH-NEXT lobby life: the fire pops a burst of sparks and the hearth teller looks up with her next line.
        return upTo(hit.uid, () => {
          props?.sparks();
          life?.talk('teller', me.pos);
        });
      case 'hotel_notice_board':
        // JOB 6: online with the list on, the board is the OPEN DOORS list (rooms open now, tap one to walk in).
        return upTo(hit.uid, () => {
          if (!onlineLinks()?.openDoors()) toast('House rules: be kind, wave back, no selling.');
        });
      case 'portrait_frame':
        // The rooms worth seeing: the list of them, one tap to walk in.
        return upTo(hit.uid, () => h.showTravel(true));
      case 'welcome_chest':
        return upTo(hit.uid, () => toast('A welcome gift: opens soon.'));
      case 'welcome_lectern':
        return upTo(hit.uid, () => toast('Rooms worth seeing. Rules are on the board.'));
      default:
        return;
    }
  }

  /** A resident's room: what is under the ray, in one line (name and how to get it). A seat is sat on too; a rug lets you walk on. */
  function look(ray: THREE.Raycaster, floorToo: boolean): 'piece' | 'rug' | 'shell' | null {
    const s = home();
    if (!s) return null;
    const item = view.pick(ray);
    if (item) {
      const type = getFurnitureType(item.typeId);
      info.show({ id: type.id, name: type.name, rank: type.rank, how: howToGet(type.id) });
      return type.blocks || type.wall || type.onSurface ? 'piece' : 'rug';
    }
    const kind = view.floorPoint(ray) ? 'floor' : view.wallHit(ray) ? 'wall' : null;
    if (!kind || (kind === 'floor' && !floorToo)) return null;
    const ground = view.groundPoint(ray);
    if (kind === 'wall' && ground && tapsDoorway(s.room, ground)) return null; // the way out
    const id = kind === 'floor' ? s.room.floorStyle : s.room.wallStyle;
    info.show({ id: null, name: `${getStyle(kind, id).name} ${kind}`.replace(/(floor|wall) \1$/i, '$1'), rank: 'common', how: howToGetStyle(kind, id) });
    return 'shell';
  }

  /** The hotel's place (taps, walk-on spots): current while a public room is shown. */
  const place: Place3d = {
    cues() {
      if (!scene) return [];
      const out: Cue[] = [];
      for (const t of props?.things() ?? []) {
        if (t.hit.kind === 'door') continue; // doors have their mats and their button (game/doorIntent.ts)
        const act = HOTEL_CUES[t.hit.typeId];
        if (act) out.push(thingCue(`hotel:${t.hit.uid}`, t.x, t.z, 0.4, Math.min(1.9, t.h), act.act, { hw: t.hw, hd: t.hd, ...(act.quiet ? { quiet: true } : {}) }));
      }
      for (const p of life?.people() ?? []) out.push(personCue(`lobby:${p.id}`, p.at, 'talk', { quiet: true }));
      return out;
    },
    // A resident's room is for looking: the exact piece under the finger answers, before its own use (a lamp, a shelf).
    // On a landing a real hit on a door wins from the forgiveness (the wall mirrors beside Posy's and Garrick's doors took it).
    claims: (ray) => home() !== null || (props?.pick(ray) ?? null) !== null,
    tapFirst(ray) {
      if (!home()) return false;
      if (life?.pick(ray)) return place.tap(ray, null); // the resident talks
      const met = look(ray, false);
      if (met === 'piece') h.seats.tap(ray, view.groundPoint(ray));
      return met === 'piece' || met === 'shell';
    },
    inspect: (ray) => look(ray, true) !== null,
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (!scene) return false;
      if (lift.isOpen) {
        lift.close();
        return true;
      }
      const who = life?.pick(ray) ?? null;
      if (who) {
        const p = life?.people().find((x) => x.id === who);
        if (p?.stands) void walkUp(p.at, around(p.at), () => life?.talk(who, me.pos));
        else life?.talk(who, me.pos);
        return true;
      }
      const hit = props?.pick(ray) ?? null;
      if (hit) {
        tapHit(hit);
        return true;
      }
      if (h.seats.tap(ray, ground)) return true;
      if (!ground) return true;
      // DB-5: a tap on the lobby's front doorway itself (past the mat) is a tap on the door, as in the tavern, suite and great hall:
      // onto the mat, then out (standing on the mat already = out now).
      if ((scene.place === 'lobby' || home()) && tapsDoorway(scene.room, ground)) {
        goSpot(matMiddle(scene.room), { at: 'door' });
        return true;
      }
      const s = publicSpotAt(scene, ground);
      // A tap on the spot you stand on acts at once; elsewhere walk there (stepping onto a spot acts in update()).
      if (s && spotKey(s) === lastSpot && !me.c.walking) {
        onSpot(s);
        return true;
      }
      walkThen(ground, null);
      return true;
    },
    update(dt, t) {
      if (!scene) return;
      props?.update(view.backWallsShow);
      life?.update(dt, t, me.pos);
      const s = publicSpotAt(scene, me.pos);
      const key = spotKey(s);
      doorWatch.frame(doorAt(s), me.c.walking, dt, playing() && !lift.isOpen);
      if (key === lastSpot) return;
      lastSpot = key;
      if (lift.isOpen && key !== 'lift') lift.close();
      // Only the lift acts on stepping onto it; a door waits for a tap, its button or a push (DOOR INTENT).
      if (s?.at === 'lift') onSpot(s);
    },
    leave() {
      lift.close();
      doorWatch.reset();
      props?.dispose();
      props = null;
      dropMats();
      life?.dispose();
      life = null;
      info.leave();
      scene = null;
      doors = [];
    },
  };

  /** The player's own suite (kind 'hotel', saved): seats as before + its MAIN door (bottom) now opens onto Lantern Landing (G7). */
  const suite: Place3d = {
    tap(ray, ground) {
      if (h.seats.tap(ray, ground)) return true;
      if (!ground) return false;
      const standing = onMainDoor(view.room, me.pos) && !me.c.walking;
      if (onMainDoor(view.room, ground)) {
        // A tap on the mat you stand on goes out; elsewhere it only walks onto the mat (its door button shows there).
        if (standing) void leaveSuite();
        else walkThen(ground, null);
        return true;
      }
      if (!tapsDoorway(view.room, ground)) return false;
      // A tap on the doorway itself: onto the mat, then out.
      if (standing) void leaveSuite();
      else walkThen(matMiddle(view.room), () => {
        if (onMainDoor(view.room, me.pos)) void leaveSuite();
      });
      return true;
    },
    update(dt) {
      suiteWatch.frame(onMainDoor(view.room, me.pos) ? suiteDoor : null, me.c.walking, dt, playing());
    },
    enter() {
      suiteWatch.reset();
      suiteStars = roomScore(view.room, view.items).stars;
    },
    leave() {
      suiteWatch.reset();
    },
  };
  const suiteDoor: DoorHere = { key: 'suite-main', out: OUT_DOWN, label: 'Out to the landing', go: () => void leaveSuite() };
  let leaving = false;
  async function leaveSuite(): Promise<void> {
    if (leaving) return;
    leaving = true;
    suiteStars = roomScore(view.room, view.items).stars;
    try {
      const t = hotelDoorTarget({ from: 'suiteMain' });
      if (t?.go === 'landing') await goLanding(t.floor, { slot: t.slot });
    } finally {
      leaving = false;
    }
  }

  return {
    source,
    place,
    suite,
    /** True while a public room is shown. */
    get inHotel(): boolean {
      return scene !== null;
    },
    /** Into the lobby by its front door (the Travel map pin). */
    enterLobby: () => goLobby('door'),
    /** Out of a public room (another room opens): props gone, the api is the real one again. */
    exit(): void {
      place.leave?.();
      guard.exit();
    },
    /** The Rooms list: straight into that resident's room. */
    visitRoom: goRoom,
    /** What the resident's room shown now is called (the arrival ribbon), else null. */
    get roomName(): string | null {
      return home()?.name ?? null;
    },
    /** The Travel pin's status line. */
    status: (): string => (scene ? 'You are in the Grand Hotel' : 'Lobby, lift and your door'),
  };
}

export type Hotel3d = ReturnType<typeof setupHotel3d>;
