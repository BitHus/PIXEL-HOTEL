// KITCHEN APART LAYOUT CHECK (owner 15 Dec: "the kitchen stands randomly in front, things must all face the right way"). Pure.
//
// apartLayoutProblems(state) lists what is wrong with the tavern's layout when it is built apart (brewhouse + kitchen behind the wall
// row). Empty = good. The rules (cells of BUILD_CELL; 'front' = the side an item's facing points to):
// - every floor piece stands well (canPlace) and its facing is one of its type's facings; riders (taps, register) ride on a bar piece;
// - STATIONS stand in their own back room (brewing barrels and keg racks in the brewhouse, stoves and prep tables in the kitchen, the
//   serving hatch on the pass or in the kitchen) AGAINST A WALL (back to it: facing down on the room's back row, facing right on its west
//   wall; or facing down with a side against its west or east wall); a cell in front of each is free, reachable from the front door and
//   no door spot (where the player stands to use it);
// - the serving hatch has a free reachable cell on BOTH sides (the cook puts the dish in from the kitchen, it is taken in the hall);
// - every bar piece has its staff cell (behind it) free and reachable;
// - the gates and the pass stay free, with the cells right in front of them on both sides;
// - every door spot is free and reachable;
// - (seats: true) every single-cell seat in the hall faces a table, or the front of a bar piece.
// serviceProblems is the part the rearrange uses while it places pieces (reach and clear cells only).

import { BUILD_CELL } from './config.ts';
import { canPlace, doorPoint, footprintRect, getFurnitureType, roomBlockers } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { innDoorSpots } from './innDoors.ts';
import { buildNavGrid, cellAt, isCellFree, reachableCells } from './nav.ts';
import { roomApart, roomAnnex, type ApartRooms, type Room } from './room.ts';
import type { Facing, FurnitureItem, FurnitureType, Rect } from './types.ts';

const C = BUILD_CELL;
const STEP: Record<Facing, readonly [number, number]> = { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] };
const OPPOSITE: Record<Facing, Facing> = { down: 'up', up: 'down', right: 'left', left: 'right' };

/** Which back room a station belongs in, or null (not a station). The hatch is 'kitchen' (it also may stand on the pass). */
export function stationHome(t: FurnitureType): 'brewhouse' | 'kitchen' | null {
  if (t.brews === true || t.casks === true) return 'brewhouse';
  if (t.cooks === true || t.preps === true || t.stash === true) return 'kitchen';
  return null;
}

/** A single-cell seat (chair, bar stool): it should face a table or the front of a bar. */
export function isSingleSeat(t: FurnitureType): boolean {
  return t.seats.length === 1 && t.w === C && t.d === C && !t.surface && t.servedFromBehind !== true;
}

const insideRect = (outer: Rect, r: Rect): boolean => r.x >= outer.x && r.y >= outer.y && r.x + r.w <= outer.x + outer.w && r.y + r.h <= outer.y + outer.h;

/** The cells (col, row) of a footprint. */
function cellsOf(r: Rect): [number, number][] {
  const out: [number, number][] = [];
  for (let y = r.y; y < r.y + r.h; y += C) for (let x = r.x; x < r.x + r.w; x += C) out.push([Math.floor(x / C), Math.floor(y / C)]);
  return out;
}

/** The cells right next to a footprint on one side. */
export function sideCells(r: Rect, side: Facing): [number, number][] {
  const [dx, dy] = STEP[side];
  const c0 = Math.floor(r.x / C);
  const r0 = Math.floor(r.y / C);
  const c1 = Math.floor((r.x + r.w) / C) - 1;
  const r1 = Math.floor((r.y + r.h) / C) - 1;
  if (dy !== 0) return Array.from({ length: c1 - c0 + 1 }, (_, k) => [c0 + k, dy > 0 ? r1 + 1 : r0 - 1] as [number, number]);
  return Array.from({ length: r1 - r0 + 1 }, (_, k) => [dx > 0 ? c1 + 1 : c0 - 1, r0 + k] as [number, number]);
}

/** True when a station's back is against its back room's wall: facing down = the room's top row, facing right = its west column. */
export function backToWall(fp: Rect, facing: Facing, area: Rect): boolean {
  if (facing === 'down') return fp.y === area.y;
  if (facing === 'right') return fp.x === area.x;
  if (facing === 'left') return fp.x + fp.w === area.x + area.w;
  return fp.y + fp.h === area.y + area.h;
}

/** Against a wall: back to a wall (backToWall), or a down-facing piece with a side against its room's west or east wall. */
export function againstWall(fp: Rect, facing: Facing, area: Rect): boolean {
  return backToWall(fp, facing, area) || (facing === 'down' && (fp.x === area.x || fp.x + fp.w === area.x + area.w));
}

/** The cells that must stay free round the gates and the pass: their own cells (gates) and the cell on each side of every column. */
export function apartClearCells(back: ApartRooms): { gate: [number, number][]; sides: [number, number][] } {
  const gate = back.gates.flatMap(cellsOf);
  const sides = [...back.gates, back.pass].flatMap((g) => [...sideCells(g, 'up'), ...sideCells(g, 'down')]);
  return { gate, sides };
}

type Reach = { free: (c: number, r: number) => boolean };
function reachOf(room: Room, items: readonly FurnitureItem[]): Reach {
  const grid = buildNavGrid(room, roomBlockers(room, items));
  const door = cellAt(grid, doorPoint(room));
  const reach = isCellFree(grid, door.c, door.r) ? reachableCells(grid, door.r * grid.cols + door.c) : [];
  return { free: (c, r) => c >= 0 && r >= 0 && c < grid.cols && r < grid.rows && isCellFree(grid, c, r) && reach[r * grid.cols + c] === true };
}

const floorItems = (room: Room, items: readonly FurnitureItem[]): FurnitureItem[] =>
  items.filter((i) => i.roomId === room.id && i.onItemUid === null && !getFurnitureType(i.typeId).wall).sort((a, b) => a.uid - b.uid);

/**
 * Reach and clear cells only (the rearrange asks it for every spot it tries): each station has a free reachable cell in front (the hatch
 * on both sides), each bar piece its staff cell, the gates and the pass are clear on both sides, every door spot is free and reachable.
 * Each problem names the piece's uid, so two lists compare.
 */
export function serviceProblems(room: Room, items: readonly FurnitureItem[]): string[] {
  const back = roomApart(room);
  if (!back) return ['not apart'];
  const reach = reachOf(room, items);
  const doorCells = new Set(innDoorSpots(room).flatMap((d) => cellsOf(d.spot)).map(([c, r]) => `${c},${r}`));
  const out: string[] = [];
  for (const it of floorItems(room, items)) {
    const t = getFurnitureType(it.typeId);
    const fp = footprintRect(it, t);
    if (stationHome(t)) {
      // (a door spot is no place to work from: standing there is the way out)
      if (!sideCells(fp, it.facing).some(([c, r]) => reach.free(c, r) && !doorCells.has(`${c},${r}`))) out.push(`${it.typeId}#${it.uid}: no free cell in front`);
      if (t.stash === true && !sideCells(fp, OPPOSITE[it.facing]).some(([c, r]) => reach.free(c, r))) out.push(`${it.typeId}#${it.uid}: no free cell behind (the cook's side)`);
    }
    if (t.servedFromBehind === true && !sideCells(fp, OPPOSITE[it.facing]).every(([c, r]) => reach.free(c, r))) out.push(`${it.typeId}#${it.uid}: staff cell behind it blocked`);
  }
  const clear = apartClearCells(back);
  for (const [c, r] of [...clear.gate, ...clear.sides]) if (!reach.free(c, r)) out.push(`gate or pass cell ${c},${r} blocked`);
  for (const d of innDoorSpots(room)) for (const [c, r] of cellsOf(d.spot)) if (!reach.free(c, r)) out.push(`door ${d.id} cell ${c},${r} blocked`);
  return out;
}

/** Everything wrong with the apart tavern's layout (see the file head); [] = good. `seats` also checks that every hall seat faces a table. */
export function apartLayoutProblems(state: Pick<GameState, 'rooms' | 'items' | 'tavern'>, opts: { seats?: boolean } = {}): string[] {
  const room = state.rooms.find((r) => r.id === state.tavern.roomId);
  const back = room ? roomApart(room) : null;
  if (!room || !back) return ['not apart'];
  const out: string[] = [];
  const floor = floorItems(room, state.items);
  for (const it of state.items.filter((i) => i.roomId === room.id)) {
    const t = getFurnitureType(it.typeId);
    if (!t.facings.includes(it.facing)) out.push(`${it.typeId}#${it.uid}: facing ${it.facing} not one of ${t.facings.join('/')}`);
    if (it.onItemUid !== null) {
      const on = state.items.find((o) => o.uid === it.onItemUid);
      if ((t.id === 'tap_stand' || t.id === 'register') && (!on || getFurnitureType(on.typeId).servedFromBehind !== true)) out.push(`${it.typeId}#${it.uid}: not on a bar piece`);
    }
  }
  for (const it of floor) {
    const t = getFurnitureType(it.typeId);
    const rest = state.items.filter((o) => o.uid !== it.uid && o.onItemUid !== it.uid);
    if (!canPlace(room, rest, t, it.x, it.y, it.facing)) out.push(`${it.typeId}#${it.uid}: does not stand well`);
    const home = stationHome(t);
    if (!home) continue;
    const fp = footprintRect(it, t);
    // planV 3: the cask corner is small, so a second barrel or a keg rack stands along the kitchen's walls.
    const area = back.nook && home === 'brewhouse' && !insideRect(back.brewhouse, fp) ? back.kitchen : back[home];
    if (t.stash === true && insideRect(back.pass, fp)) continue; // the hatch on the pass: its sides are checked in serviceProblems
    if (!insideRect(area, fp)) out.push(`${it.typeId}#${it.uid}: not inside the ${home}`);
    else if (!againstWall(fp, it.facing, area)) out.push(`${it.typeId}#${it.uid}: not against a wall of the ${home}`);
  }
  out.push(...serviceProblems(room, state.items));
  if (opts.seats) out.push(...seatProblems(room, state.items));
  return out;
}

/** The table or bar piece a seat at this pose faces, or null. A bar piece counts only from its front (guests sit before the bar). */
export function facedTable(room: Room, items: readonly FurnitureItem[], pose: { uid?: number; x: number; y: number; facing: Facing }, t: FurnitureType): FurnitureItem | null {
  const fp = footprintRect(pose, t);
  const [dx, dy] = STEP[pose.facing];
  const px = fp.x + C / 2 + dx * C;
  const py = fp.y + C / 2 + dy * C;
  for (const o of floorItems(room, items)) {
    if (o.uid === pose.uid) continue;
    const ot = getFurnitureType(o.typeId);
    if (!(ot.surface || ot.servedFromBehind === true) || stationHome(ot)) continue;
    const r = footprintRect(o, ot);
    if (px < r.x || px >= r.x + r.w || py < r.y || py >= r.y + r.h) continue;
    if (ot.servedFromBehind === true && o.facing !== OPPOSITE[pose.facing]) continue;
    return o;
  }
  return null;
}

/** Every single-cell seat in the hall (outside the staff zone) faces a table or a bar front. */
export function seatProblems(room: Room, items: readonly FurnitureItem[]): string[] {
  const zone = roomAnnex(room);
  const out: string[] = [];
  for (const it of floorItems(room, items)) {
    const t = getFurnitureType(it.typeId);
    if (!isSingleSeat(t)) continue;
    const fp = footprintRect(it, t);
    if (zone && insideRect(zone, fp)) continue;
    if (!facedTable(room, items, it, t)) out.push(`${it.typeId}#${it.uid}: faces no table or bar (${it.facing})`);
  }
  return out;
}
