// THE RESIDENTS' EXAMPLE ROOMS (owner 27 Dec: a beginner sees which furniture there is and how to get it; vault 'Voorbeeldkamers'). Eight
// townsfolk of the Grand Hotel keep a furnished room, a ladder from bought to legendary. Each is a PUBLIC data room like the lobby
// (grandHotel.ts): built from shared/data/residentRooms.json every time, negative ids, never in GameState, never saved. Pure.
import rooms from '../data/residentRooms.json';
import { BUILD_CELL, HOTEL_RESIDENT_ID_BASE } from './config.ts';
import { clampToTop, footprintSize, getFurnitureType, poseAtCell, topRect } from './furniture.ts';
import { LOBBY_LIFE, NEIGHBOURS, publicRoom, publicShape, type LobbyFigure, type LobbyLook, type PublicScene } from './grandHotel.ts';
import { ROOM_SHAPES } from './room.ts';
import { plaqueOf, type ShowcaseView } from './showcase.ts';
import type { Facing, FurnitureItem, Point } from './types.ts';

interface ResidentRoom {
  resident: string;
  name: string;
  /** Size in cells and the door's column (front wall). */
  w: number;
  h: number;
  door: number;
  floorStyle: string;
  wallStyle: string;
  /** Where the resident stands. */
  stand: { col: number; row: number; face: Facing };
  /** Absent = the clothes they wear in the lobby. */
  look?: LobbyLook;
  lines: string[];
  items: { typeId: string; col: number; row: number; facing: Facing }[];
  /** Pieces on a top: `on` = index in items; a cell only when it is not the middle of that top. */
  on: { typeId: string; on: number; col?: number; row?: number }[];
  /** Wall pieces: the middle (px) and the height in the wall band; a plaque says which fish it holds. */
  wall: { typeId: string; x: number; y: number; fish?: { id: string; cm: number } }[];
}

export const RESIDENT_ROOMS = rooms as readonly ResidentRoom[];

export interface ResidentScene extends PublicScene {
  place: { resident: string };
  /** "Fisher's hut". */
  name: string;
  /** Who lives here, as a figure of the lobby. */
  host: LobbyFigure;
  /** The filled plaques by uid (read only). */
  showcases: ReadonlyMap<number, ShowcaseView>;
}

const cell = (col: number, row: number): Point => ({ x: (col + 0.5) * BUILD_CELL, y: (row + 0.5) * BUILD_CELL });

/** The furnished room of a resident, null when this neighbour has none. */
export function residentScene(id: string): ResidentScene | null {
  const n = RESIDENT_ROOMS.findIndex((r) => r.resident === id);
  const r = RESIDENT_ROOMS[n];
  const who = NEIGHBOURS.find((x) => x.id === id);
  if (!r || !who) return null;
  const shape = `grand_room_${r.resident}`;
  if (!ROOM_SHAPES.some((s) => s.id === shape)) ROOM_SHAPES.push(publicShape(shape, r.name, r.w, r.h, r.door));
  const room = publicRoom(HOTEL_RESIDENT_ID_BASE - n, shape, r.w, r.h, r.floorStyle, r.wallStyle);

  let uid = -5000 - n * 100;
  const make = (typeId: string, at: Point, facing: Facing, onItemUid: number | null = null): FurnitureItem => ({ uid: uid--, typeId, ownerId: 0, roomId: room.id, x: at.x, y: at.y, facing, onItemUid });
  const floor = r.items.map((s) => {
    const p = poseAtCell(getFurnitureType(s.typeId), s.facing, s.col, s.row);
    return make(s.typeId, p, s.facing);
  });
  const on = r.on.map((s) => {
    const under = floor[s.on]!;
    const top = topRect(under, getFurnitureType(under.typeId))!;
    const c = clampToTop(top, s.col === undefined || s.row === undefined ? { x: top.x + top.w / 2, y: top.y + top.h / 2 } : cell(s.col, s.row));
    return make(s.typeId, { x: c.x, y: c.y + footprintSize(getFurnitureType(s.typeId), 'down').d / 2 }, 'down', under.uid);
  });
  const showcases = new Map<number, ShowcaseView>();
  const wall = r.wall.map((s) => {
    const item = make(s.typeId, s, 'down');
    const plaque = s.fish ? plaqueOf(s.fish.id, { cm: s.fish.cm, g: 0 }) : null;
    if (!plaque) return item;
    showcases.set(item.uid, { uid: item.uid, typeId: s.typeId, kind: 'fish', slots: [{ id: plaque.id, name: plaque.name, rank: plaque.rank }], plaque, choices: [], visit: true });
    return { ...item, shown: { ids: [plaque.id] } };
  });

  const look = r.look ?? LOBBY_LIFE.pairs.flatMap((p) => [p.a, p.b]).find((f) => f.id === id)!.look;
  return {
    place: { resident: id }, room, items: [...floor, ...on, ...wall], name: r.name, showcases,
    host: { id, name: who.name, role: who.role, col: r.stand.col, row: r.stand.row, face: r.stand.face, look, lines: r.lines },
  };
}
