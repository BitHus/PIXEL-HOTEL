// THE GRAND HOTEL (H2 = GH1-GH3, docs/PLAN-GRAND-HOTEL.md 1, 2.3, 3, 8): the lobby and its two offline landings are PUBLIC rooms built from
// data (shared/data/hotelRooms.json) every time: negative ids, kind 'hotel', never in GameState.rooms, never saved, nothing in them pays.
// Pure: the client draws what these return and walks on publicGrid(). The hotel-only furniture types (desk, fire bowl, lift gate ...) live in
// the data file, NOT in the furniture registry, so they never reach the catalog, the Book, appeal or a save; hotelLookup() resolves both.
// The 12 townsfolk have a door each; eight of them keep a furnished example room behind it (residentRooms.ts, 27 Dec), the other four are
// never home. They are residents, never players: no stars, no counts. The lobby NPCs are GH7.

import hotelData from '../data/hotelRooms.json';
import residentData from '../data/residentRooms.json';
import { BUILD_CELL, DOOR_ZONE_H, HOTEL_LANDING_ID_BASE, HOTEL_LOBBY_ID, LANDING_DOORS, LANDING_H, LANDING_W, LOBBY_H, LOBBY_W } from './config.ts';
import { getFurnitureType, poseAtCell, roomBlockers, type FurnitureLookup } from './furniture.ts';
import { buildNavGrid, findPath, type NavGrid } from './nav.ts';
import { ROOM_SHAPES, doorX, doorY, doorZoneRect, type Room, type RoomKind, type RoomShape } from './room.ts';
import type { Facing, FurnitureItem, FurnitureType, Point, Rect } from './types.ts';

export type HotelFloor = 1 | 2;
/** Where a public scene is: the lobby, a landing or a resident's room (residentRooms.ts). */
export type PublicPlace = 'lobby' | { landing: HotelFloor } | { resident: string };

export interface PublicScene {
  place: PublicPlace;
  room: Room;
  /** Every piece, registered furniture and hotel-only types alike (negative, stable uids). */
  items: FurnitureItem[];
}

interface CellRect {
  col: number;
  row: number;
  w: number;
  h: number;
}
interface ItemSpec {
  typeId: string;
  col: number;
  row: number;
  facing: string;
  on?: number;
}
interface WallSpec {
  typeId: string;
  x: number;
  y: number;
}

/** A townsfolk neighbour: a door on a landing, and for eight of them a room behind it (residentRooms.json). */
export interface Neighbour {
  id: string;
  name: string;
  role: string;
  floor: HotelFloor;
  /** Door slot 0..6 on that landing. */
  slot: number;
  /** A clothing.json hat id, or null. */
  hat: string | null;
  /** Palette name of their top (the door mat colour). */
  top: string;
}

/** A lobby figure's clothes: clothing.json ids and palette names (the client turns them into 3D ramps). Looks only. */
export interface LobbyLook {
  skin: string;
  top: string;
  topColor: string;
  bottoms: string;
  legs: string;
  shoes: string;
  hat?: string;
  outer?: string;
  /** A held thing of the 3D figure (the porter's broom). */
  held?: string;
}
/** One lobby figure (GH7 slice a): who, where (cell), which way it faces at rest, what it says when tapped (in order, round again). */
export interface LobbyFigure {
  id: string;
  name: string;
  role: string;
  col: number;
  row: number;
  face?: Facing;
  look: LobbyLook;
  lines?: string[];
  /** The keeper's answer to the desk bell. */
  bell?: string;
}
/** The lobby's life: staff at their posts, the porter on his round, chatting pairs of townsfolk (each pair: lines = [a says, b answers]). */
export interface LobbyLife {
  staff: LobbyFigure[];
  porter: Omit<LobbyFigure, 'col' | 'row'> & { route: [number, number][] };
  pairs: { a: LobbyFigure; b: LobbyFigure; lines: [string, string][] }[];
}

const data = hotelData as unknown as {
  types: FurnitureType[];
  lobby: {
    w: number; h: number; door: number; floorStyle: string; wallStyle: string; items: ItemSpec[]; wall: WallSpec[];
    zones: Record<string, CellRect>; liftSpot: CellRect; posts: Record<string, { col: number; row: number }>; lanes: { rows: number[]; cols: number[] };
    life: LobbyLife;
  };
  landing: {
    w: number; h: number; door: number; floorStyle: string; wallStyle: string; doorCols: number[]; ownSlot: number; items: ItemSpec[]; wall: WallSpec[];
    floors: { floor: HotelFloor; name: string }[]; toLet: string; toLetTap: string;
  };
  neighbours: Neighbour[];
};

// ---------- types ----------

/** The hotel-only furniture types (all inCatalog false, appeal 0, baseValue 1, placeIn 'hotel'). */
export const HOTEL_TYPES: readonly FurnitureType[] = data.types;
const HOTEL_BY_ID = new Map(HOTEL_TYPES.map((t) => [t.id, t]));
export const isHotelType = (typeId: string): boolean => HOTEL_BY_ID.has(typeId);
/** Hotel types first, then the furniture registry (pass it to roomBlockers / canPlace for a public room). */
export const hotelLookup: FurnitureLookup = (typeId) => HOTEL_BY_ID.get(typeId) ?? getFurnitureType(typeId);

// ---------- ids ----------

export const isPublicRoomId = (id: number): boolean => id < 0;
export const landingRoomId = (floor: HotelFloor): number => HOTEL_LANDING_ID_BASE - floor;
/** Your own door's slot on Lantern Landing (the middle one). */
export const OWN_SLOT: number = data.landing.ownSlot;
export const LANDING_NAMES: Readonly<Record<HotelFloor, string>> = { 1: data.landing.floors[0]!.name, 2: data.landing.floors[1]!.name };
export const TO_LET_PLATE: string = data.landing.toLet;
export const TO_LET_TAP: string = data.landing.toLetTap;

// ---------- rooms ----------

/** A public shape (kind 'public': shapesFor never offers it to a player). */
export function publicShape(id: string, name: string, w: number, h: number, door: number): RoomShape {
  const level = { rects: [{ x: 0, y: 0, w, h }], door: { x: door } };
  return { id, name, kind: 'public' as unknown as RoomKind, levels: [level, level, level] };
}

/** The two public shapes join ROOM_SHAPES the first time a public room is built. */
function ensureShapes(): void {
  if (ROOM_SHAPES.some((s) => s.id === 'grand_lobby')) return;
  ROOM_SHAPES.push(publicShape('grand_lobby', 'Grand Hotel lobby', LOBBY_W, LOBBY_H, data.lobby.door), publicShape('grand_landing', 'Grand Hotel landing', LANDING_W, LANDING_H, data.landing.door));
}

export function publicRoom(id: number, shape: string, w: number, h: number, floorStyle: string, wallStyle: string): Room {
  ensureShapes();
  return { id, kind: 'hotel', level: 1, shape, w: w * BUILD_CELL, h: h * BUILD_CELL, floorStyle, wallStyle, blocks: {}, plants: {}, drops: [], ownerId: 0, private: false };
}

/** Items from data: floor pieces on their top-left cell, surface pieces on their surface, wall pieces at (x, y). uids negative and stable. */
function itemsOf(roomId: number, uidBase: number, floor: readonly ItemSpec[], wall: readonly WallSpec[]): FurnitureItem[] {
  const out: FurnitureItem[] = [];
  floor.forEach((s, i) => {
    const type = hotelLookup(s.typeId);
    const facing = s.facing as Facing;
    const p = poseAtCell(type, facing, s.col, s.row);
    const on = s.on === undefined ? null : out[s.on]?.uid ?? null;
    out.push({ uid: uidBase - i, typeId: s.typeId, ownerId: 0, roomId, x: p.x, y: p.y, facing, onItemUid: on });
  });
  wall.forEach((s, i) => out.push({ uid: uidBase - 500 - i, typeId: s.typeId, ownerId: 0, roomId, x: s.x, y: s.y, facing: 'down', onItemUid: null }));
  return out;
}

/** The lobby: 18 x 14 cells, the desk, the hearth, the lounge, the quiz table, the dance rug, the newcomer corner. */
export function lobbyScene(): PublicScene {
  const l = data.lobby;
  const room = publicRoom(HOTEL_LOBBY_ID, 'grand_lobby', LOBBY_W, LOBBY_H, l.floorStyle, l.wallStyle);
  return { place: 'lobby', room, items: itemsOf(room.id, -1000, l.items, l.wall) };
}

/** A landing: 23 x 4 cells, 7 doorways in the back wall (drawn by the client from landingOf), its bottom door is the lift. */
export function landingScene(floor: HotelFloor): PublicScene {
  const l = data.landing;
  const room = publicRoom(landingRoomId(floor), 'grand_landing', LANDING_W, LANDING_H, l.floorStyle, l.wallStyle);
  return { place: { landing: floor }, room, items: itemsOf(room.id, -2000 - floor * 100, l.items, l.wall) };
}

/** The scene of a public room id (null = not public). */
export function publicScene(id: number): PublicScene | null {
  if (id === HOTEL_LOBBY_ID) return lobbyScene();
  if (id === landingRoomId(1)) return landingScene(1);
  if (id === landingRoomId(2)) return landingScene(2);
  return null;
}

const cellsPx = (r: CellRect): Rect => ({ x: r.col * BUILD_CELL, y: r.row * BUILD_CELL, w: r.w * BUILD_CELL, h: r.h * BUILD_CELL });

/** A named lobby zone in px (desk, lounge, hearth, quiz, newcomer, rug, story, door). */
export function lobbyZone(id: string): Rect | null {
  const z = data.lobby.zones[id];
  return z ? cellsPx(z) : null;
}
export const LOBBY_ZONE_IDS: readonly string[] = Object.keys(data.lobby.zones);
/** The staff posts (cells): doorwarden, keeper, page, porter, teller. */
export const LOBBY_POSTS: Readonly<Record<string, { col: number; row: number }>> = data.lobby.posts;
/** The free walk lanes the layout keeps (rows and columns of cells). */
export const LOBBY_LANES: Readonly<{ rows: readonly number[]; cols: readonly number[] }> = data.lobby.lanes;

/** GH7 slice a: the lobby's figures (staff, porter, chatting pairs). Looks only: nobody sells, pays or asks for anything. */
export const LOBBY_LIFE: Readonly<LobbyLife> = data.lobby.life;
/** Longest line a lobby figure says (a bubble over the head, at reading pace). */
export const LOBBY_LINE_MAX = 44;

/** The n-th thing a figure says when tapped (in order, round again); '' when it has no lines. */
export function lobbyLine(lines: readonly string[] | undefined, n: number): string {
  if (!lines || lines.length === 0) return '';
  return lines[((n % lines.length) + lines.length) % lines.length]!;
}

/** The porter's round as one closed walk on the lobby grid (px points, the last leg back to the start), or null if a leg is blocked. */
export function porterRound(scene: PublicScene, route: readonly (readonly [number, number])[] = data.lobby.life.porter.route): Point[] | null {
  const grid = publicGrid(scene);
  const pts = route.map(([c, r]) => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 }));
  const out: Point[] = [];
  for (let i = 0; i < pts.length; i++) {
    const leg = publicPath(scene, pts[i]!, pts[(i + 1) % pts.length]!, grid);
    if (!leg) return null;
    out.push(...(out.length > 0 ? leg.slice(1) : leg));
  }
  return out;
}

/** The lift spot (px): the floor in front of the lift gate. */
export const liftSpotRect = (): Rect => cellsPx(data.lobby.liftSpot);

/** Seats in a scene (every seat of every piece). */
export function lobbySeats(scene: PublicScene): number {
  return scene.items.reduce((n, i) => n + hotelLookup(i.typeId).seats.length, 0);
}

/** The nav grid of a public room (its furniture, hotel types included, blocks). */
export function publicGrid(scene: PublicScene): NavGrid {
  return buildNavGrid(scene.room, roomBlockers(scene.room, scene.items, hotelLookup));
}

/** A walk on the public grid (the same A* and smoothing as every room). */
export function publicPath(scene: PublicScene, from: Point, to: Point, grid = publicGrid(scene)): Point[] | null {
  return findPath(grid, from, to);
}

// ---------- landings and door plates ----------

export type DoorKind = 'own' | 'townsfolk' | 'tolet';

export interface Plate {
  /** One or two lines, each at most PLATE_LINE_MAX characters. */
  lines: string[];
  /** 0 (none shown) to 5: your own door only, a resident's room has no stars. */
  stars: number;
  /** What a resident's room is ("Fisher's hut"); '' = no room to see. */
  room: string;
  /** A clothing.json hat id shown as a tiny icon, or null. */
  hat: string | null;
  /** The plum 'Townsfolk' ribbon. */
  townsfolk: boolean;
  /** Your own door: gold rim and 'Your room'. */
  own: boolean;
  /** The door mat colour (palette name). */
  mat: string;
}

export interface LandingDoor {
  floor: HotelFloor;
  slot: number;
  /** The doorway's left column (2 cells wide). */
  col: number;
  kind: DoorKind;
  neighbour: Neighbour | null;
  /** The floor spot in front of the doorway (px): walking onto it knocks / opens. */
  spot: Rect;
  plate: Plate;
}

export const PLATE_LINE_MAX = 12;
/** A public name on a plate: split over at most two lines at a space; a line too long is cut with a dot. */
export function plateLines(name: string): string[] {
  const clean = name.trim().replace(/\s+/g, ' ');
  const cut = (s: string): string => (s.length > PLATE_LINE_MAX ? `${s.slice(0, PLATE_LINE_MAX - 1)}.` : s);
  if (clean.length <= PLATE_LINE_MAX) return [clean];
  const words = clean.split(/\s+/);
  let first = words[0] ?? '';
  let i = 1;
  while (i < words.length && `${first} ${words[i]}`.length <= PLATE_LINE_MAX) first = `${first} ${words[i++]}`;
  const rest = words.slice(i).join(' ');
  return rest ? [cut(first), cut(rest)] : [cut(first)];
}

/** The offline neighbours (12). */
export const NEIGHBOURS: readonly Neighbour[] = data.neighbours;

/** What the room behind a neighbour's door is called ("Fisher's hut"); null = this neighbour is never home. */
export function residentRoomName(id: string): string | null {
  return residentData.find((r) => r.resident === id)?.name ?? null;
}

export function neighbourById(id: string): Neighbour | null {
  return NEIGHBOURS.find((n) => n.id === id) ?? null;
}

/** The player's own door: their display name is not printed (the plate says 'Your room'); stars of their suite, their hat, their top colour. */
export interface OwnDoor {
  stars: number;
  hat: string | null;
  top: string;
}

const clampStars = (n: number): number => Math.max(0, Math.min(5, Math.round(n)));

/** The plate of a door. */
export function plateOf(kind: DoorKind, n: Neighbour | null, own: OwnDoor | null): Plate {
  if (kind === 'own') return { lines: ['Your room'], stars: clampStars(own?.stars ?? 1), room: '', hat: own?.hat ?? null, townsfolk: false, own: true, mat: own?.top ?? 'crimson' };
  if (kind === 'tolet' || !n) return { lines: ['To let'], stars: 0, room: '', hat: null, townsfolk: false, own: false, mat: 'sand' };
  return { lines: plateLines(n.name), stars: 0, room: residentRoomName(n.id) ?? '', hat: n.hat, townsfolk: true, own: false, mat: n.top };
}

/** The 7 doors of a landing: on Lantern Landing your door in the middle and six neighbours; on Kettle Landing six neighbours and one To let. */
export function landingOf(floor: HotelFloor, neighbours: readonly Neighbour[] = NEIGHBOURS, own: OwnDoor | null = null): LandingDoor[] {
  const doors: LandingDoor[] = [];
  for (let slot = 0; slot < LANDING_DOORS; slot++) {
    const col = data.landing.doorCols[slot]!;
    const n = neighbours.find((x) => x.floor === floor && x.slot === slot) ?? null;
    const kind: DoorKind = floor === 1 && slot === OWN_SLOT ? 'own' : n ? 'townsfolk' : 'tolet';
    doors.push({ floor, slot, col, kind, neighbour: kind === 'townsfolk' ? n : null, spot: { x: col * BUILD_CELL, y: 0, w: 2 * BUILD_CELL, h: BUILD_CELL }, plate: plateOf(kind, kind === 'townsfolk' ? n : null, own) });
  }
  return doors;
}

/** The floor and slot of a neighbour's door (null = unknown id). */
export function doorOfNeighbour(id: string): { floor: HotelFloor; slot: number } | null {
  const n = neighbourById(id);
  return n ? { floor: n.floor, slot: n.slot } : null;
}

// ---------- spots, travel and arrival ----------

/** What the avatar stands on in a public room. */
/** The spot 'door' is the lobby's front door, or the way out of a resident's room. */
export type PublicSpot = { at: 'lift' } | { at: 'door' } | { at: 'landingDoor'; slot: number } | null;

const inside = (r: Rect, p: Point): boolean => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** The spot under p: the lobby's front door zone or lift spot; a landing's lift (its bottom door zone) or a door spot. */
export function publicSpotAt(scene: PublicScene, p: Point): PublicSpot {
  if (scene.place === 'lobby') {
    if (inside(doorZoneRect(scene.room), p)) return { at: 'door' };
    if (inside(liftSpotRect(), p)) return { at: 'lift' };
    return null;
  }
  if ('resident' in scene.place) return inside(doorZoneRect(scene.room), p) ? { at: 'door' } : null;
  if (inside(doorZoneRect(scene.room), p)) return { at: 'lift' };
  const col = Math.floor(p.x / BUILD_CELL);
  if (p.y < 0 || p.y >= BUILD_CELL) return null;
  const slot = data.landing.doorCols.findIndex((c) => col === c || col === c + 1);
  return slot >= 0 ? { at: 'landingDoor', slot } : null;
}

/** Where a hotel walk-on leads. */
export type HotelFrom =
  | { from: 'suiteMain' }
  | { from: 'lobby'; spot: 'door' | 'lift' }
  | { from: 'landing'; floor: HotelFloor; spot: 'lift' }
  | { from: 'landing'; floor: HotelFloor; slot: number }
  | { from: 'resident'; id: string };
export type HotelTarget =
  | { go: 'landing'; floor: HotelFloor; slot: number }
  | { go: 'suite' }
  | { go: 'map' }
  | { go: 'lift'; current: 'lobby' | HotelFloor }
  | { go: 'room'; id: string }
  | { go: 'knock'; id: string }
  | { go: 'tolet' };

/** The one table of hotel links (session travel between a saved room and a data room; innDoors.json stays the six Inn doors). */
export function hotelDoorTarget(f: HotelFrom, neighbours: readonly Neighbour[] = NEIGHBOURS): HotelTarget | null {
  if (f.from === 'suiteMain') return { go: 'landing', floor: 1, slot: OWN_SLOT };
  if (f.from === 'resident') {
    const d = doorOfNeighbour(f.id);
    return d ? { go: 'landing', ...d } : null;
  }
  if (f.from === 'lobby') return f.spot === 'door' ? { go: 'map' } : { go: 'lift', current: 'lobby' };
  if ('spot' in f) return { go: 'lift', current: f.floor };
  const door = landingOf(f.floor, neighbours)[f.slot];
  if (!door) return null;
  if (door.kind === 'own') return { go: 'suite' };
  if (door.kind === 'townsfolk' && door.neighbour) return { go: residentRoomName(door.neighbour.id) ? 'room' : 'knock', id: door.neighbour.id };
  return { go: 'tolet' };
}

/** Where the avatar appears in the lobby or on a landing (px), one cell clear of the spot it came through, so arriving never triggers that spot again. */
export function publicArrival(place: Exclude<PublicPlace, { resident: string }>, from: 'door' | 'lift' | { slot: number }): Point {
  if (place === 'lobby') {
    const room = lobbyScene().room;
    if (from === 'lift') {
      const l = liftSpotRect();
      return { x: l.x + l.w / 2, y: l.y + l.h + BUILD_CELL / 2 };
    }
    return { x: doorX(room), y: doorY(room) - DOOR_ZONE_H - BUILD_CELL / 2 };
  }
  if (typeof from === 'object') {
    const col = data.landing.doorCols[from.slot] ?? data.landing.doorCols[OWN_SLOT]!;
    return { x: (col + 1) * BUILD_CELL, y: BUILD_CELL * 1.5 };
  }
  return { x: data.landing.door * BUILD_CELL, y: BUILD_CELL * 1.5 };
}

/** Just inside the suite, falling back to the protected mat if the doorway is furnished or built up. */
export function suiteArrival(suite: Room, items: readonly FurnitureItem[] = []): Point {
  const x = doorX(suite);
  const y = doorY(suite) - DOOR_ZONE_H - BUILD_CELL / 2;
  if (roomBlockers(suite, items).some(b => x >= b.x && x <= b.x + b.w && y >= b.y && y < b.y + b.h)) {
    return { x, y: doorY(suite) - DOOR_ZONE_H / 2 };
  }
  return { x, y };
}

/** True when p is on a saved room's main door zone (the suite's bottom door, which opens onto the landing). */
export function onMainDoor(room: Room, p: Point): boolean {
  return inside(doorZoneRect(room), p);
}

// ---------- the lift plate ----------

export interface LiftButton {
  id: 'lobby' | HotelFloor | 'mine' | 'find';
  /** The round brass key: L, 1, 2, * or ?. */
  key: string;
  label: string;
  sub: string;
  /** The floor you are on: lit and disabled. */
  current: boolean;
}

/** The lift plate's rows: Lobby, the two landings (with what is behind their doors), My room, Find a room. */
export function liftButtons(current: 'lobby' | HotelFloor, neighbours: readonly Neighbour[] = NEIGHBOURS): LiftButton[] {
  const on = (f: HotelFloor): number => neighbours.filter((n) => n.floor === f).length;
  return [
    { id: 'lobby', key: 'L', label: 'Lobby', sub: 'The hearth and the desk', current: current === 'lobby' },
    { id: 1, key: '1', label: LANDING_NAMES[1], sub: `Your room + ${on(1)}`, current: current === 1 },
    { id: 2, key: '2', label: LANDING_NAMES[2], sub: `${on(2)} rooms`, current: current === 2 },
    { id: 'mine', key: '*', label: 'My room', sub: 'Straight there', current: false },
    { id: 'find', key: '?', label: 'Find a room', sub: 'Search by name', current: false },
  ];
}

// ---------- the Rooms list (H1 RoomRow shape) ----------

/** The residents' rooms as rows of the Travel map's Rooms list, in the order of the ladder (cheap first, legendary last); always labelled Townsfolk. */
export function residentRows(neighbours: readonly Neighbour[] = NEIGHBOURS): { id: string; name: string; owner: string; townsfolk: true }[] {
  return residentData.flatMap((r) => {
    const n = neighbours.find((x) => x.id === r.resident);
    return n ? [{ id: n.id, name: r.name, owner: n.name, townsfolk: true as const }] : [];
  });
}

// ---------- the read-only guard ----------

/** GameAPI calls that change a room, the bag or the wallet from where the avatar stands: in a public room every one of them is refused. */
export const PUBLIC_REFUSED_CALLS = [
  'useDoor', 'placeItem', 'moveItem', 'rotateItem', 'pickUpItem', 'serve', 'applyStyle', 'paintFloor', 'placeBlock', 'rotateBlock', 'hitBlock',
  'upgradeRoom', 'plantSeed', 'hitPlant', 'spliceSeed', 'dropItem', 'useItem', 'castAt', 'chopTree',
  'setShown', // SHOWCASES FOR VISITORS (19 Dec): a host's uid must never reach the visitor's own shelf
] as const;
export type PublicRefusedCall = (typeof PUBLIC_REFUSED_CALLS)[number];
