// FIRST VIEW (3D): how the room camera frames a room before the player takes over (split out of main.ts, NOTES MAIN SPLIT).
// Until the first walk (or a pan) the furniture and the own avatar stay framed in the free area (core/freeArea.ts) and a resize frames
// again; a phone never sits below PHONE_ROOM_ZOOM (VS 3); an outdoor arrival frames the soil beds or the pond and holds the follow
// for a moment (RUN 3D-1 #11). LF4 / LF14 / LF17: every arrival but the square's fills the free area with the room and what matters
// (core/arrivalFrame.ts), never the doormat with the outside strip under it. No rules here.
import * as THREE from 'three';
import { arrivalDoorMat, doorZoneRect, getFurnitureType, HOTEL_LOBBY_ID, isCarnivalRoomId, isCastleRoomId, isSquareRoomId, isSouthBeachRoomId, isParkRoom, kitchenZone, stationKindOf, WOODS, type Point, type Room } from '@pixel-hotel/shared';
import { type HearthAt, nearHearth } from '../room/hearthSide.ts';
import { U } from '../kit.ts';
import { ARRIVAL_MAX_ZOOM, CARNIVAL_ARRIVAL_YAW, BEACH_ARRIVAL_YAW, frameBeach, sideKeep, arrivalFree, arrivalKeepsZoom, arrivalPoints, frameArrival, frameSquareSelf, frameTavernDoor, SQUARE_DOOR_FEET_MAX, frameWoods, PARK_ARRIVAL_YAW, outOfTavern, sideRoadAhead, squareArrivalYaw, squareHomeYaw, squarePhoneFree, squareZoomSpan } from '../outdoors/arrivalView.ts';
import { arrivalShift, arrivalZoom, LOW_THIRD_WEIGHT, type Pt, screenBox } from './arrivalFrame.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { CameraRig } from './cameraRig.ts';
import { cameraSnap, hasChosenYaw } from './cameraPrefs.ts';
import { convexHull, ROOM_WALL_UNITS } from './viewSettle.ts';
import { FREE_BOTTOM, freeArea } from './freeArea.ts';
import type { Stage } from './stage.ts';
import { aboveOrders, keepArea, orderToShow, roomyBody, tavernArea, tavernShift, tavernZoom } from './tavernFit.ts';

/** First view: half the width (world units) of the box kept round the own avatar. */
const AV_PAD = 0.7;
/** TAVERN VIEW 22 DEC: the avatar left its framed spot once it is this far (world px, half a cell) from it. */
const FRAME_LEAVE_PX = 16;
/** How long after an outdoor arrival frame the camera does not follow the avatar (its arrival step). */
const ARRIVAL_FOLLOW_HOLD_MS = 600;
/** VS 3 (phone framing): on a phone-size screen (shorter side at most this, CSS px) the rooms never sit below PHONE_ROOM_ZOOM. */
const PHONE_MAX_SIDE_PX = 500;
/** Zoom that makes the own avatar about 12% of the screen height (it was about 8% at the fitted 0.56); the camera stays locked on it. */
const PHONE_ROOM_ZOOM = 1.05;
/** The furniture types that make the tavern's first view: the bar, taps, register and the brewing barrel (CR6, cold reader 8 Dec: the first steps are pour then brew, so the tap stand and the barrel must be on screen; the stove's step comes later). */
/**
 * TESTER 18 DEC E 18E-1 (360x780 and 412x915): the tap stand and the barrel sat on the right edge (under where the corner stack comes): each
 * working piece is framed with this much room round it (units), and the tavern frames into the area clear of the right column (edgeArea).
 */
const WORK_PAD = 0.25;
/** TAVERN VIEW 22 DEC: half the width (units) kept round the own avatar in the tavern frame (its body; AV_PAD is roomier). */
const TAVERN_AV_PAD = 0.42;
/** PHONE VIEW 20 DEC: the guest tables the tavern's first view keeps on screen, and half the side (units) of the box round one (its chairs). */
const GUEST_TABLE_TYPES: ReadonlySet<string> = new Set(['table', 'round_table']);
const TABLE_HALF = 1.4;
/** PHONE VIEW 20 DEC: half the side (units) of the box kept round the front doorway's middle. */
const DOOR_HALF = 0.6;
const WORK_TYPES: ReadonlySet<string> = new Set(['bar', 'tap_stand', 'register', 'brewing_barrel']);
/** TAVERN VIEW 22 DEC: the bar line, what the tavern frame never lets go of (the barrel in the back room joins while it costs little zoom). */
const BAR_TYPES: ReadonlySet<string> = new Set(['bar', 'tap_stand', 'register']);
/** KITCHEN VIEW 1 JAN (played at 360x780): standing in the kitchen the settle pulled the BAR into view and left the stove off the screen's edge. In there the
 *  pieces you cook at are what stays in view. */
const KITCHEN_TYPES: Pick<ReadonlySet<string>, 'has'> = {
  has: (typeId) => {
    const t = getFurnitureType(typeId);
    return !!t.cooks || stationKindOf(t) !== null;
  },
};
/** The player stands in the kitchen of this tavern (world px). */
export function inKitchen(room: Room, at: Point): boolean {
  const z = kitchenZone(room);
  return z !== null && at.x >= z.x && at.x < z.x + z.w && at.y >= z.y && at.y < z.y + z.h;
}
/**
 * T15B-5 (tester 15 Dec B, 412x915): in the apart tavern the phone zoom 1.05 cut the right half of the bar off at the start and showed only
 * the door on a re-entry. In the tavern a phone runs the arrival search (avatar always in) over the bar, taps, register and barrel, and may
 * sit this far out (dev server 412x915: avatar at the door, table, register, taps and barrel on screen; the stove's step has its own mark).
 * fix/first-view 18 Dec (tester 412x915: still about half the bar, the barrel cut off at the right): 0.7 was not far enough for the avatar
 * at the door plus the whole bar and the barrel (they need about 0.62 at 412 and 360 wide); the search zooms only as far out as they need.
 */
export const TAVERN_PHONE_ZOOM = 0.56;
/**
 * TESTER 19 DEC T19-1 (412x915 and 360x780): at 0.56 the tavern is wider than the screen (front door and left rug cut at the left edge,
 * the bar end at the right edge). The first view now fits the whole room outline (floor and back walls) with the work line, as far out as
 * this floor. TAVERN VIEW 22 DEC (manager and owner: figures small, dark bands above and below): 0.55, was 0.4; the bar line, the avatar and
 * the nearest table decide the zoom (about 0.72 at 390 wide, where the room fills the band from the top HUD to the hotbar).
 */
export const TAVERN_FIT_ZOOM_MIN = 0.55;
/** FULLER TAVERN 23 DEC (vault 'Vergelijking per spelmoment' 4): the zoom while you carry a mug on a phone: a doll is about 60 px tall (45 before). */
const SERVE_ZOOM = 0.92;
const SERVE_AFTER_MS = 200;
/** SMOOTH 23 DEC: the closest zoom when you come in too far from the bar for both to fit (the garden door in the kitchen). */
const TAVERN_CORNER_ZOOM = 0.85;
/** ... and the room (units) kept round the player then. */
const CORNER_PAD = 1.8;
/**
 * SMOOTH 23 DEC (owner: too much dark outside above and below at 360x780): on a portrait phone the tavern's first view turns 20 degrees
 * further than the usual 45, so the wide room stands more upright on the tall screen: 0.59 -> 0.64 zoom, the hearth faces you and the
 * floor fills the lower half. Steeper (72) put the avatar at the edge and the bar edge-on. The compass goes back to this view.
 * 1 JAN (played at 360x780: an empty dark floor, bar and kitchen off screen): since the hall grew, the bar stands straight up the room from the
 * front door. Seen from behind the door (32 degrees) door, table and bar lie above each other on the tall screen, where 65
 * degrees fitted not even the door with the bar.
 */
export const TAVERN_PHONE_YAW = (32 * Math.PI) / 180;
/** 1 JAN: a wider set (the table, the kitchen) always joins the phone's tavern view while the picture stays at least this near. */
const TAVERN_WIDE_ZOOM = 0.64;
/** The tavern's own first-view yaw on this screen, null = the usual one (wide screens, and 'Snap to quarters'). */
export const tavernYaw = (width: number, height: number, snap: boolean): number | null => (!snap && width <= PHONE_MAX_SIDE_PX && height > width ? TAVERN_PHONE_YAW : null);
/** The phone zoom floor of a room: the tavern frames its whole work line, every other room keeps VS 3. */
export function phoneFloorOf(kind: string): number {
  return kind === 'shop' ? TAVERN_FIT_ZOOM_MIN : PHONE_ROOM_ZOOM;
}
/** 18E-4: the phone zoom floor of an own hotel room's arrival: far enough out for the whole suite (floor and walls) on 360 and 412 wide. */
export const SUITE_PHONE_ZOOM = 0.6;
/** 18E-4: an own hotel room (the suite, a named room), not the Grand Hotel lobby. */
export const isOwnRoom = (room: Pick<Room, 'kind' | 'id'>): boolean => room.kind === 'hotel' && room.id !== HOTEL_LOBBY_ID;
/** The back wall height of a room kind for the framing (units): outdoor places (farm, lakeside / park) have none. */
export function wallHOf(kind: string): number {
  return kind === 'farm' || kind === 'lakeside' ? 0 : ROOM_WALL_UNITS;
}
const isPhoneSize =(): boolean => Math.min(innerWidth, innerHeight) <= PHONE_MAX_SIDE_PX;

type GroundPt = { x: number; z: number };
/**
 * Where the phone zoom-in centres. The FIRST view of the game: the start focus, else the box of the avatar and the tavern's working
 * pieces. An ARRIVAL (a room switch, back from the realm or a run): always the own avatar, the camera is locked on it in play
 * (TESTER 2 DEC #9: back from the realm the work-centre jump left the avatar at the screen edge, and a still avatar never re-centres).
 */
export function phoneZoomCentre(arrival: boolean, focus: GroundPt | null, work: () => GroundPt, avatar: GroundPt): GroundPt {
  if (arrival) return avatar;
  return focus ?? work();
}

export interface FirstView3d {
  /** True once the player walked or moved the view: the first-view framing stops. */
  walked: boolean;
  /** RUN 3D-1 #11: false while an outdoor arrival frame holds the follow. */
  followOn(now: number): boolean;
  /** A room opened (places3d): bounds, then the outdoor arrival frame or a plain jump to the avatar, then the phone zoom. */
  arrived(room: Room): void;
  /** SMOOTH 23 DEC: the guests with an open order now (world px); a new order nobody can see eases the view to the player and that guest. */
  orders(now: number, list: readonly { id: number; x: number; y: number }[], still: boolean): void;
  /** FULLER TAVERN 23 DEC: the guest the mug in your hands is for (world px), null = empty hands: on a phone the view comes closer to the two of you, once per mug. */
  serving(now: number, guest: { x: number; y: number } | null): void;
}

/**
 * Frames the opening room now and on every resize until the first walk. `focus` (START BEHIND YOUR BAR): the first view sits on this
 * ground point (world units) instead of the avatar on a phone, so the first guest is on screen.
 */
export function setupFirstView3d(h: { stage: Stage; rig: CameraRig; view: RoomView3d; me: OwnAvatar3d; focus: { x: number; z: number } | null; /** STORY 23 DEC: a brand-new game: the cold hearth, you, the table and the taps are the picture. */ story?: boolean }): FirstView3d {
  const { rig, view, me } = h;
  let focus = h.focus;
  let story = h.story ?? false;
  // TAVERN VIEW 22 DEC: a view settle in the tavern (after a turn or a stop) keeps the bar line on screen beside the avatar (core/viewSettle.ts).
  rig.setInterest(() => (view.room.kind !== 'shop' ? [] : inKitchen(view.room, me.pos) ? piecePoints(KITCHEN_TYPES) : [...(storyPoints() ?? piecePoints(BAR_TYPES)), ...orderPoints]));
  /** RUN 3D-1 #11: no follow until this time (ms, performance.now), so the outdoor arrival frame stays put. */
  let followHoldUntil = 0;
  /** SMOOTH 23 DEC: the ordering guest the view brought in (kept in view when the player stops), and the orders seen so far. */
  let orderPoints: THREE.Vector3[] = [];
  let orderId = -1;
  let handsSince: number | null = null;
  let ownZoom: number | null = null;
  let ordersSeen: ReadonlySet<number> = new Set();
  /** TAVERN VIEW 22 DEC: where the avatar stood when the tavern was framed; the follow waits until it really leaves that spot (its arrival step pulled the frame off). */
  let framedAt: { x: number; y: number } | null = null;
  /** VS 3: too far out on a phone = close in to PHONE_ROOM_ZOOM and centre on the avatar (the lock takes over from there). */
  /** RUN 3D-5 #9 / TESTER 2 DEC #10: the phone first view centres the box of the avatar and the tavern's working pieces (bar, taps, register, stove), so they are seen together, not the avatar alone. */
  /** The box points of the avatar (body and head) and the tavern's working pieces, in world units. */
  const avatarPoints = (pad = AV_PAD): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (const [ox, oz] of [[-pad, -pad], [pad, pad], [-pad, pad], [pad, -pad]] as const) {
      pts.push(new THREE.Vector3(me.pos.x / U + ox, 0, me.pos.y / U + oz), new THREE.Vector3(me.pos.x / U + ox, 2, me.pos.y / U + oz));
    }
    return pts;
  };
  const workPoints = (): THREE.Vector3[] => [...avatarPoints(), ...piecePoints(WORK_TYPES)];
  /** The box points of the bar pieces and the placed pieces of these types. */
  const piecePoints = (types: Pick<ReadonlySet<string>, 'has'>): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (const i of view.items) {
      if (!types.has(i.typeId) && (types === KITCHEN_TYPES || !i.typeId.startsWith('bar_'))) continue;
      const c = view.centreOf(i.uid);
      if (!c) continue;
      for (const [ox, oz] of [[-WORK_PAD, -WORK_PAD], [WORK_PAD, WORK_PAD], [-WORK_PAD, WORK_PAD], [WORK_PAD, -WORK_PAD]] as const) {
        pts.push(new THREE.Vector3(c.x / U + ox, 0, c.y / U + oz), new THREE.Vector3(c.x / U + ox, 1.2, c.y / U + oz));
      }
    }
    return pts;
  };
  const workCentre = (): { x: number; z: number } => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of workPoints()) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
    }
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  };
  const phoneZoom = (): void => {
    if (!isPhoneSize() || rig.camera.zoom >= PHONE_ROOM_ZOOM) return;
    if (!focus) {
      // TESTER 3 DEC #1: zoom in on the avatar + work pieces only as far as they ALL fit the free area (the avatar was cut off at the left
      // edge when the box was wider than the screen at PHONE_ROOM_ZOOM): frame the box with PHONE_ROOM_ZOOM as the ceiling.
      rig.frame(workPoints(), freeArea(innerWidth, innerHeight), PHONE_ROOM_ZOOM);
      return;
    }
    rig.zoomBy(PHONE_ROOM_ZOOM / rig.camera.zoom);
    rig.jumpTo(phoneZoomCentre(false, focus, workCentre, { x: me.pos.x / U, z: me.pos.y / U }));
  };
  /**
   * The points of the room's furniture (ground and 1.2 up) and the own avatar (body and head; RUN 3D-1 #3: a box round the whole
   * figure, so no edge of the free area cuts it in half): the first view and the indoor arrival interest.
   */
  const roomPoints = (): THREE.Vector3[] => {
    const pts = view.items.flatMap((i) => {
      const c = view.centreOf(i.uid);
      return c ? [new THREE.Vector3(c.x / U, 0, c.y / U), new THREE.Vector3(c.x / U, 1.2, c.y / U)] : [];
    });
    return [...pts, ...avatarPoints()];
  };
  // On narrow screens the room or distant landmarks can pull the doll against
  // either edge. Keep its centre in the middle third without changing the yaw.
  const keepPlayer = (shift: { dx: number; dy: number }): void => {
    if (isPhoneSize() && innerHeight > innerWidth) {
      const p = rig.toScreen(new THREE.Vector3(me.pos.x / U, 1, me.pos.y / U));
      shift.dx += sideKeep(p.x + shift.dx, { x: 0, w: innerWidth }, innerWidth / 3);
    }
    if (Math.abs(shift.dx) > 0.5 || Math.abs(shift.dy) > 0.5) rig.pan(shift.dx, shift.dy, true);
  };
  const frameRoom = (): void => {
    if (view.room.kind === 'shop') return tavernFrame();
    rig.frame(roomPoints(), freeArea(innerWidth, innerHeight));
    phoneZoom();
  };
  /** The room's floor rectangle on the ground (units), corners in order round it. */
  const floorPoints = (): THREE.Vector3[] => {
    const w = view.room.w / U;
    const d = view.room.h / U;
    return [new THREE.Vector3(0, 0, 0), new THREE.Vector3(w, 0, 0), new THREE.Vector3(w, 0, d), new THREE.Vector3(0, 0, d)];
  };
  const project = (pts: readonly THREE.Vector3[]): Pt[] => pts.map((p) => rig.toScreen(p, { x: 0, y: 0 }));
  /**
   * fix/first-view 18 Dec: the room's outline on screen. Indoors the box of the floor and its back walls (what lies above the far floor
   * edges is wall): with the floor alone a sideways or up-down slide changed nothing while the whole floor was on screen, so the first
   * tavern view kept the room high with the lower third empty outside (tester 412x915).
   */
  const outline = (): Pt[] => {
    const wh = wallHOf(view.room.kind);
    if (wh === 0) return project(floorPoints());
    return convexHull(project(floorPoints().flatMap((p) => [p, new THREE.Vector3(p.x, wh, p.z)])));
  };
  /**
   * LF4 / LF14 / LF17 (core/arrivalFrame.ts): an arrival fills the free area with the room and what matters (`interest`): frame it
   * (zoom capped at `cap`, a phone never below PHONE_ROOM_ZOOM), then move the picture so the floor covers as much of the free area
   * and as much of the interest is on screen as it can, the own avatar always in.
   */
  const settleArrival = (interest: THREE.Vector3[], cap: number, keep: THREE.Vector3[] = [], phoneFloor = PHONE_ROOM_ZOOM): void => {
    const phone = isPhoneSize();
    const free = freeArea(innerWidth, innerHeight);
    const fit = rig.frame([...interest, ...keep], free, phone ? Math.max(cap, phoneFloor) : cap);
    const z = arrivalZoom(phone, fit, phone ? Math.max(cap, phoneFloor) : cap, phoneFloor);
    if (Math.abs(z - rig.camera.zoom) > 1e-6) rig.zoomBy(z / rig.camera.zoom);
    // `keep` (DB-5: the lobby's front door mat on a door arrival) stays on screen with the avatar, like the avatar itself.
    const a = screenBox(project([...avatarPoints(), ...keep]));
    if (!a) return;
    // The floor should also cover the band beside the corner stack, down to the hotbar (phone).
    const fill = { ...free, h: Math.max(free.h, innerHeight - free.y - FREE_BOTTOM) };
    const s = arrivalShift(free, outline(), project(interest), a, fill, wallHOf(view.room.kind) > 0 ? LOW_THIRD_WEIGHT : 0);
    if (isCastleRoomId(view.room.id)) return keepPlayer(s);
    if (Math.abs(s.dx) > 0.5 || Math.abs(s.dy) > 0.5) rig.pan(s.dx, s.dy, true);
  };
  /** T19-2: the kitchen side of the first view: the stove (the cook step), ground and 1.2 up with WORK_PAD round it. */
  const kitchenPoints = (): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (const i of view.items) {
      if (i.typeId !== 'stove') continue;
      const c = view.centreOf(i.uid);
      if (!c) continue;
      for (const [ox, oz] of [[-WORK_PAD, -WORK_PAD], [WORK_PAD, WORK_PAD], [-WORK_PAD, WORK_PAD], [WORK_PAD, -WORK_PAD]] as const) {
        pts.push(new THREE.Vector3(c.x / U + ox, 0, c.y / U + oz), new THREE.Vector3(c.x / U + ox, 1.2, c.y / U + oz));
      }
    }
    return pts;
  };
  /**
   * T19-1: what the tavern's first view must show besides the work line: the front door mat (guests come in there) and the guest TABLES
   * with their chairs (ground corners). PHONE VIEW 20 DEC (owner "the phone screen is unclear", tester 20 Dec #8: the room was small with an
   * empty band above it): the rugs are no longer a must-see (the fireside rug sits at the far left corner and held the zoom at the whole
   * width, about 0.44); a rug may be cut at the edge, the tables a guest sits at never are.
   */
  const tavernExtras = (): THREE.Vector3[] => {
    // PHONE VIEW 20 DEC: the doorway itself (the mat's middle and a little round it), not the mat's far corners at the room's edge.
    const m = doorZoneRect(view.room);
    const mx = (m.x + m.w / 2) / U;
    const mz = (m.y + m.h / 2) / U;
    const pts = [[-DOOR_HALF, -DOOR_HALF], [DOOR_HALF, DOOR_HALF], [-DOOR_HALF, DOOR_HALF], [DOOR_HALF, -DOOR_HALF]].map(([ox, oz]) => new THREE.Vector3(mx + (ox as number), 0, mz + (oz as number)));
    for (const i of view.items) {
      if (!GUEST_TABLE_TYPES.has(i.typeId)) continue;
      const c = view.centreOf(i.uid);
      if (c) for (const [ox, oz] of [[-TABLE_HALF, -TABLE_HALF], [TABLE_HALF, TABLE_HALF], [-TABLE_HALF, TABLE_HALF], [TABLE_HALF, -TABLE_HALF]] as const) pts.push(new THREE.Vector3(c.x / U + ox, 0, c.y / U + oz), new THREE.Vector3(c.x / U + ox, 1.2, c.y / U + oz));
    }
    return pts;
  };
  /** STORY 23 DEC: the hall hearth's mouth and mantel, and the tap stand alone (piecePoints takes the whole bar along). */
  const hearthPoints = (at: HearthAt): THREE.Vector3[] =>
    [-1.1, 1.1].flatMap((side) => [0, 1.6].map((y) => { const p = nearHearth(at, 0, side); return new THREE.Vector3(p.x, y, p.z); }));
  const tapPoints = (): THREE.Vector3[] => {
    const tap = view.items.find((i) => i.typeId === 'tap_stand');
    const c = tap ? view.centreOf(tap.uid) : null;
    return c ? [new THREE.Vector3(c.x / U, 0, c.y / U), new THREE.Vector3(c.x / U + WORK_PAD, 1.4, c.y / U)] : [];
  };
  /**
   * What the view of a new game keeps in the picture until the player leaves the tavern once: where chapter 1 plays (hearth, table, taps).
   * The whole bar line pushed the avatar to the screen's edge after his first steps; the bar's far end may fall off instead. null = not a new game.
   */
  const storyPoints = (): THREE.Vector3[] | null => {
    const hearth = story ? view.world.hearthAt : null;
    return hearth ? [...hearthPoints(hearth), ...nearestTable(), ...tapPoints()] : null;
  };
  /** The bar piece, station or table nearest the avatar (ground and 1.2 up). */
  const nearestPiece = (): THREE.Vector3[] => {
    const spots = view.items
      .filter((i) => WORK_TYPES.has(i.typeId) || GUEST_TABLE_TYPES.has(i.typeId) || i.typeId === 'stove')
      .flatMap((i) => view.centreOf(i.uid) ?? [])
      .sort((p, q) => Math.hypot(p.x - me.pos.x, p.y - me.pos.y) - Math.hypot(q.x - me.pos.x, q.y - me.pos.y));
    return spots.slice(0, 1).flatMap((c) => [0, 1.2].map((y) => new THREE.Vector3(c.x / U, y, c.y / U)));
  };
  /** TAVERN VIEW 22 DEC: the guest table nearest the avatar with its chairs, a seat you can read from the first second. */
  const nearestTable = (): THREE.Vector3[] => {
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (const i of view.items) {
      const c = GUEST_TABLE_TYPES.has(i.typeId) ? view.centreOf(i.uid) : null;
      const d = c ? Math.hypot(c.x - me.pos.x, c.y - me.pos.y) : Infinity;
      if (c && d < bestD) {
        best = c;
        bestD = d;
      }
    }
    if (!best) return [];
    const { x, y } = best;
    return [[-1, -1], [1, 1], [-1, 1], [1, -1]].flatMap(([ox, oz]) => [0, 1.2].map((h) => new THREE.Vector3(x / U + (ox as number), h, y / U + (oz as number))));
  };
  /**
   * TAVERN VIEW 22 DEC (manager and owner on a 390x780 phone: the picture small between two dark bands; before it T19-2 and PHONE VIEW 20 DEC
   * fitted the barrel, the door and every table too, zoom 0.58): the tavern frame on every screen. What must be seen is the avatar with the
   * whole bar line (register, taps, bar) and, on a bar start, the first guest's table; the nearest table, then the door and the other
   * tables, the back rooms and the whole room join while they cost little zoom (core/tavernFit.ts). The room box then sits in the middle
   * of the band between the top HUD and the hotbar, slid only as far as keeps the must-see part on screen, the avatar before all.
   */
  const tavernFrame = (): void => {
    framedAt = { x: me.pos.x, y: me.pos.y };
    const keepIn = keepArea(tavernArea(innerWidth, innerHeight));
    const cap = isPhoneSize() ? PHONE_ROOM_ZOOM : 1;
    const av = avatarPoints(TAVERN_AV_PAD);
    const need = [...av, ...(storyPoints() ?? piecePoints(BAR_TYPES))];
    if (focus) need.push(new THREE.Vector3(2 * focus.x - me.pos.x / U, 0, 2 * focus.z - me.pos.y / U), new THREE.Vector3(2 * focus.x - me.pos.x / U, 1.2, 2 * focus.z - me.pos.y / U));
    // SMOOTH 23 DEC (playtest: back from the garden the player stood at the edge of a far-out picture with the bar still off screen): when
    // the bar line cannot be in anyway, the picture is the player, with room round it, and the nearest piece to use.
    if (rig.frame(need, keepIn, cap) < TAVERN_FIT_ZOOM_MIN) {
      rig.frame([...avatarPoints(CORNER_PAD), ...nearestPiece()], aboveOrders(keepIn, innerWidth), TAVERN_CORNER_ZOOM);
      return keepPlayer({ dx: 0, dy: 0 });
    }
    const wh = wallHOf(view.room.kind);
    const sets = [need];
    for (const more of [nearestTable(), tavernExtras(), piecePoints(WORK_TYPES), kitchenPoints(), floorPoints().flatMap((p) => [p, new THREE.Vector3(p.x, wh, p.z)])]) {
      sets.push([...(sets[sets.length - 1] as THREE.Vector3[]), ...more]);
    }
    const z = tavernZoom(sets.map((pts) => rig.frame(pts, keepIn, cap)), cap, TAVERN_FIT_ZOOM_MIN, isPhoneSize() ? TAVERN_WIDE_ZOOM : Infinity);
    if (Math.abs(z - rig.camera.zoom) > 1e-6) rig.zoomBy(z / rig.camera.zoom);
    ownZoom = rig.zoomGoal;
    const room = screenBox(outline());
    const must = screenBox(project(need));
    const body = screenBox(project(av));
    if (!room || !must || !body) return;
    const s = tavernShift(keepIn, room, must, roomyBody(body, innerWidth));
    keepPlayer(s);
  };
  /** DB-5: in the Grand Hotel lobby, arriving by the front door, the mat's corners (ground) stay on screen with the avatar (it was cut off). */
  const lobbyMat = (room: Room): THREE.Vector3[] => {
    const m = room.id === HOTEL_LOBBY_ID ? arrivalDoorMat(room, me.pos) : null;
    if (!m) return [];
    return [[m.x, m.y], [m.x + m.w, m.y], [m.x, m.y + m.h], [m.x + m.w, m.y + m.h]].map(([x, y]) => new THREE.Vector3((x as number) / U, 0, (y as number) / U));
  };
  const faceTavern = (): void => {
    const yaw = view.room.kind === 'shop' ? tavernYaw(innerWidth, innerHeight, cameraSnap()) : null;
    if (yaw === null) return;
    rig.setHomeYaw(yaw);
    if (!hasChosenYaw()) rig.faceYaw(yaw);
  };
  const guestPoints = (g: { x: number; y: number }): THREE.Vector3[] =>
    [-0.5, 0.5].flatMap((o) => [0, 2.4].map((y) => new THREE.Vector3(g.x / U + o, y, g.y / U + o)));
  /** S27-5: on an upright phone the square always opens on you: from the arch up the street to your tavern's door, else you in the middle. */
  const squareFrame = (room: Room, toDoor: boolean): boolean => {
    if (!isSquareRoomId(room.id) || !isPhoneSize() || innerHeight <= innerWidth || sideRoadAhead(me.pos)) return false;
    const area = arrivalFree(room, innerWidth, innerHeight);
    if (toDoor && !outOfTavern(me.pos)) frameTavernDoor(rig, me.pos, squarePhoneFree(area, innerHeight, SQUARE_DOOR_FEET_MAX));
    else frameSquareSelf(rig, me.pos, squarePhoneFree(area, innerHeight));
    return true;
  };
  /** serving(): since when the hands are full (Infinity = this mug had its look); the zoom the view itself chose last (another one = the player zoomed: then it is theirs until the next arrival). */
  const fv: FirstView3d = {
    walked: false,
    serving(now, guest) {
      if (!guest) return void (handsSince = null);
      handsSince ??= now;
      // A moment later: the pour's close-up first gives its own zoom back.
      if (now - handsSince < SERVE_AFTER_MS) return;
      handsSince = Infinity;
      if (!isPhoneSize() || view.room.kind !== 'shop') return;
      const zoom = rig.restZoom;
      if (ownZoom !== null && Math.abs(zoom - ownZoom) > 0.01) return;
      const a = aboveOrders(tavernArea(innerWidth, innerHeight), innerWidth);
      const inset = innerWidth * 0.1;
      rig.showPair(avatarPoints(TAVERN_AV_PAD), guestPoints(guest), { x: a.x + inset, y: a.y + inset, w: a.w - 2 * inset, h: a.h - 2 * inset }, zoom, SERVE_ZOOM);
      ownZoom = rig.zoomGoal;
    },
    orders(now, list, still) {
      if (list.length === 0) {
        if (ordersSeen.size > 0) ordersSeen = new Set();
        if (orderPoints.length > 0) orderPoints = [];
        return;
      }
      if (orderPoints.length > 0 && !list.some((g) => g.id === orderId)) orderPoints = [];
      if (!still || view.room.kind !== 'shop' || now < followHoldUntil || list.every((g) => ordersSeen.has(g.id))) return;
      const a = aboveOrders(tavernArea(innerWidth, innerHeight), innerWidth);
      const inset = innerWidth * 0.1;
      const free = { x: a.x + inset, y: a.y + inset, w: a.w - 2 * inset, h: a.h - 2 * inset };
      const seen = list.map((g) => {
        const s = rig.toScreen(new THREE.Vector3(g.x / U, 1.2, g.y / U));
        return { ...g, dist: Math.hypot(g.x - me.pos.x, g.y - me.pos.y), onScreen: s.x >= a.x + 16 && s.x <= a.x + a.w - 16 && s.y >= a.y && s.y <= a.y + a.h };
      });
      const to = orderToShow(seen, ordersSeen);
      ordersSeen = new Set(list.map((g) => g.id));
      if (!to) return;
      orderId = to.id;
      orderPoints = guestPoints(to);
      // A look at the order, then back to the zoom you had (core/zoomVisit.ts).
      rig.showPair(avatarPoints(TAVERN_AV_PAD), orderPoints, free, TAVERN_FIT_ZOOM_MIN, 0, true);
    },
    followOn(now) {
      if (framedAt && Math.hypot(me.pos.x - framedAt.x, me.pos.y - framedAt.y) < FRAME_LEAVE_PX) return false;
      framedAt = null;
      return now >= followHoldUntil;
    },
    arrived(room) {
      rig.setBounds(view.room.w / U, view.room.h / U, wallHOf(room.kind));
      focus = null;
      story = false;
      framedAt = null;
      ownZoom = null;
      handsSince = null;
      ordersSeen = new Set();
      orderPoints = [];
      // SQ2: the castle square has a zoom floor (town wall + a ring, S-21) and looks north when you come in by the arch (SQ-Q1: the plan's
      // recommendation); every other place drops both. The yaw goes first: the frame below measures along the view it settles on.
      const square = isSquareRoomId(room.id);
      rig.setZoomSpan(square ? squareZoomSpan() : null);
      const portrait = !cameraSnap() && isPhoneSize() && innerHeight > innerWidth;
      const fair = isCarnivalRoomId(room.id);
      const park = portrait && isParkRoom(room) && Math.hypot(me.pos.x / U - WOODS.arrival.x, me.pos.y / U - WOODS.arrival.y) < 2;
      const beach = isSouthBeachRoomId(room.id);
      rig.setHomeYaw(square ? squareHomeYaw(portrait) : fair ? CARNIVAL_ARRIVAL_YAW : beach ? BEACH_ARRIVAL_YAW : park ? PARK_ARRIVAL_YAW : null);
      // Also after you turned the view yourself (the guide has everyone do that): a place's yaw is only lent, your own comes back when you leave.
      if (beach) rig.faceYaw(BEACH_ARRIVAL_YAW);
      const yaw = squareArrivalYaw(room, me.pos, portrait);
      const face = yaw !== null && !hasChosenYaw();
      if (face) rig.faceYaw(yaw);
      // KERMIS 25 DEC: onto the fair you look down its main path to the big tent.
      else if (fair && !hasChosenYaw()) rig.faceYaw(CARNIVAL_ARRIVAL_YAW);
      else if (park && !hasChosenYaw()) rig.faceYaw(PARK_ARRIVAL_YAW);
      faceTavern();
      // RUN 3D-1 #11: outdoors the arrival frames the soil beds (farm) or the pond (lakeside) with the avatar. LF4 / LF14 / LF17:
      // indoors (tavern, hotel, cellar) the room's furniture with the avatar, so the room fills the screen, not the outside strip.
      const arrive = arrivalPoints(room, me.pos);
      // The arrival step (places3d open: a one-point walk) must not pull the framed view back to the avatar.
      followHoldUntil = performance.now() + ARRIVAL_FOLLOW_HOLD_MS;
      // SQ2: frameArrival keeps you and the fountain in when the whole frame does not fit at the square's zoom floor. TESTER 3 DEC
      // EVENING #7: the square's arrival frame IS the first view; the zoom stays free after it.
      if (beach) frameBeach(rig, me.pos, freeArea(innerWidth, innerHeight));
      else if (isParkRoom(room)) frameWoods(rig, me.pos, freeArea(innerWidth, innerHeight));
      else if (squareFrame(room, face && portrait)) return;
      else if (fair && isPhoneSize() && innerHeight > innerWidth) {
        // The far tent can be a whole screen away at a player-chosen yaw.
        // Show the first stalls and use the space above the hotbar for the entrance.
        const ahead = new THREE.Vector3(me.pos.x / U + 8, 1, me.pos.y / U);
        const free = freeArea(innerWidth, innerHeight);
        free.h = Math.max(free.h, innerHeight - free.y - FREE_BOTTOM);
        rig.frame([...avatarPoints(), ahead], free, 0.6);
        keepPlayer({ dx: 0, dy: 0 });
      } else if (arrive && arrivalKeepsZoom(room)) frameArrival(rig, room, me.pos, arrivalFree(room, innerWidth, innerHeight));
      // T15B-5: back in the tavern (from the square) the barrel, taps and stove come on screen with the avatar at the door.
      // 18E-4 (tester 18 Dec E): an own hotel room (not the lobby) frames its floor and walls too, not only the avatar (an empty suite
      // showed planks and one wall strip); its phone floor is SUITE_PHONE_ZOOM.
      else if (!arrive && isOwnRoom(room)) settleArrival([...roomPoints(), ...floorPoints(), ...floorPoints().map((p) => new THREE.Vector3(p.x, wallHOf(room.kind), p.z))], 1, [], SUITE_PHONE_ZOOM);
      // T19-2 / TAVERN VIEW 22 DEC: the tavern (first view and every arrival, phone and desktop) uses the tavern fit.
      else if (!arrive && room.kind === 'shop') tavernFrame();
      else settleArrival(arrive ?? roomPoints(), arrive ? ARRIVAL_MAX_ZOOM : 1, lobbyMat(room), arrive ? PHONE_ROOM_ZOOM : phoneFloorOf(room.kind));
    },
  };
  h.stage.onResize((w, hh) => {
    rig.setSize(w, hh);
    if (!fv.walked && !squareFrame(view.room, rig.placeYaw)) frameRoom();
  });
  rig.setSize(innerWidth, innerHeight);
  faceTavern();
  frameRoom();
  rig.setBounds(view.room.w / U, view.room.h / U, wallHOf(view.room.kind));
  return fv;
}
