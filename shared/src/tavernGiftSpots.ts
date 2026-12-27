// V8: where a waiting pouch or evening chest lies (worked out from the room as it is now, so it follows a moved table) and opening it. Pure.
//   POUCH: on the table of the guest who left it, clear of the plates, the middle and what stands on it; that seat gone = on the bar.
//   CHEST: on the floor beside the cellar door, else beside the bar. Never a cell where it would close a way through. It blocks nobody.

import { isBarPiece } from './barExtension.ts';
import { BUILD_CELL } from './config.ts';
import type { SurpriseTier } from './config/surprise.ts';
import { doorPoint, footprintRect, getFurnitureType, roomBlockers } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { innDoorSpotRects, innDoorSpots } from './innDoors.ts';
import { kitchenZone } from './kitchen.ts';
import { buildNavGrid, cellAt, cellCenter, cellRect, isCellFree, type NavGrid } from './nav.ts';
import { reachableFrom, staffZones } from './npcNav.ts';
import { rectsOverlap, type Room } from './room.ts';
import { grantSurprise, type GrantedSurprise } from './surpriseGrant.ts';
import { tavernSeats, type TavernSeat } from './tavern.ts';
import { giftsOf, openableGifts, type TavernGift, type TavernGiftSource } from './tavernGifts.ts';
import type { FurnitureItem, Point, Rect, Rng } from './types.ts';

/** A waiting gift as the client draws it. */
export interface TavernGiftView {
  id: number;
  source: TavernGiftSource;
  tier: SurpriseTier;
  /** World px. */
  x: number;
  y: number;
  /** The table or bar piece it lies on; null = the floor. */
  onUid: number | null;
  /** Where the avatar walks to open it (px). */
  stand: Point;
}

/** From a table's edge to the pouch's middle, and how far it likes to stay from a plate (px). */
const EDGE_PX = 8;
const CLEAR_PX = 18;
/** The chest stands within this many cells of the cellar door, else of the bar. */
const NEAR_CELLS = 3;

const middle = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The best free place on a top: as clear of the plates and riders as CLEAR_PX, then near `near`. */
function topSpot(top: FurnitureItem, items: readonly FurnitureItem[], plates: readonly Point[], near: Point): { at: Point; clear: number } {
  const r = footprintRect(top, getFurnitureType(top.typeId));
  const avoid = [middle(r), ...plates, ...items.filter((i) => i.onItemUid === top.uid && i.roomId !== null).map((i) => ({ x: i.x, y: i.y }))];
  let best = { at: middle(r), clear: 0 };
  let bestScore = -Infinity;
  for (let y = r.y + EDGE_PX; y <= r.y + r.h - EDGE_PX; y += 4) {
    for (let x = r.x + EDGE_PX; x <= r.x + r.w - EDGE_PX; x += 4) {
      const at = { x, y };
      const clear = Math.min(CLEAR_PX, ...avoid.map((p) => distance(p, at)));
      const score = clear - 0.05 * distance(at, near);
      if (score > bestScore) [best, bestScore] = [{ at, clear }, score];
    }
  }
  return best;
}

function pouchSpot(g: TavernGift, room: Room, items: readonly FurnitureItem[], seats: readonly TavernSeat[]): Omit<TavernGiftView, 'id' | 'source' | 'tier' | 'stand'> {
  const seat = seats.find((s) => s.uid === g.seat?.uid && s.index === g.seat.index);
  const table = seat && items.find((i) => i.uid === seat.tableUid);
  if (seat && table) return { ...topSpot(table, items, seats.filter((s) => s.tableUid === table.uid).map((s) => s.spot), seat.spot).at, onUid: table.uid };
  // A guest at the bar, or the table is gone: the bar; the piece they stood at first, else the one with the most room.
  const bars = items.filter((i) => i.roomId === room.id && i.onItemUid === null && isBarPiece(getFurnitureType(i.typeId)));
  const spots = bars.map((b) => ({ b, ...topSpot(b, items, [], { x: b.x, y: b.y }) }));
  const own = spots.find((s) => s.b.uid === g.seat?.uid && s.clear >= CLEAR_PX / 2);
  const best = own ?? spots.sort((a, b) => b.clear - a.clear)[0];
  return best ? { ...best.at, onUid: best.b.uid } : { ...doorPoint(room), onUid: null };
}

/** True when closing this cell would cut its free neighbours apart (a way through goes over it). */
function onAWay(grid: NavGrid, c: number, r: number): boolean {
  const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([dc, dr]) => isCellFree(grid, c + dc!, r + dr!));
  let ways = 0;
  // Counts the separate runs of side cells: a corner joins two sides only when it is free itself.
  for (let i = 0; i < 8; i += 2) if (ring[i] && !(ring[(i + 7) % 8] && ring[(i + 6) % 8])) ways++;
  return ways > 1;
}

/** The cells beside a piece the player works at (a barrel, a stove, a shelf of casks): the chest never stands where you do your work. */
function workCells(items: readonly FurnitureItem[], roomId: number): Rect[] {
  return items.flatMap((i) => {
    const t = getFurnitureType(i.typeId);
    if (i.roomId !== roomId || i.onItemUid !== null || !(t.brews || t.cooks || t.preps || t.casks || t.stash || t.claw)) return [];
    const r = footprintRect(i, t);
    return [{ ...r, x: r.x - BUILD_CELL, w: r.w + 2 * BUILD_CELL }, { ...r, y: r.y - BUILD_CELL, h: r.h + 2 * BUILD_CELL }];
  });
}

/** Where the evening chest stands (the middle of a cell, px) and where you stand to open it. */
export function crateSpot(room: Room, items: readonly FurnitureItem[]): { at: Point; stand: Point } {
  const grid = buildNavGrid(room, roomBlockers(room, items));
  const door = doorPoint(room);
  const cellar = innDoorSpots(room).find((d) => d.id === 'tavern_to_cellar');
  const shut: Rect[] = [
    ...innDoorSpotRects(room),
    // The step before each door, and the way in.
    ...innDoorSpots(room).map((d) => (d.side === 'west' ? { ...d.spot, w: 2 * BUILD_CELL } : { ...d.spot, h: 2 * BUILD_CELL })),
    { x: door.x - 1.5 * BUILD_CELL, y: door.y - 2.5 * BUILD_CELL, w: 3 * BUILD_CELL, h: 3 * BUILD_CELL },
    ...staffZones(items, room.id),
    ...workCells(items, room.id),
    ...tavernSeats(items, room.id, kitchenZone(room)).map((s) => ({ x: s.x - 8, y: s.y - 8, w: 16, h: 16 })),
  ];
  const reach = new Set(reachableFrom(grid, door));
  const free = [...reach].flatMap((i) => {
    const [c, r] = [i % grid.cols, Math.floor(i / grid.cols)];
    return onAWay(grid, c, r) || shut.some((z) => rectsOverlap(cellRect(grid, c, r), z)) ? [] : [cellCenter(grid, c, r)];
  });
  const bars = items.filter((i) => i.roomId === room.id && i.onItemUid === null && isBarPiece(getFurnitureType(i.typeId))).map((i) => middle(footprintRect(i, getFurnitureType(i.typeId))));
  // Close to the bar it would vanish behind it in the everyday view: a cell further off is better, while there is one.
  const hidden = (p: Point): number => (bars.some((q) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) < 2 * BUILD_CELL) ? 2 * BUILD_CELL : 0);
  const nearest = (to: readonly Point[], within: number): Point | undefined =>
    free.map((p) => ({ p, d: Math.min(...to.map((q) => distance(p, q))) })).filter((x) => x.d <= within).sort((a, b) => a.d + hidden(a.p) - b.d - hidden(b.p))[0]?.p;
  const near = NEAR_CELLS * BUILD_CELL;
  const at = (cellar && nearest([middle(cellar.spot)], near)) ?? (bars.length > 0 ? (nearest(bars, near) ?? nearest(bars, Infinity)) : nearest([door], Infinity)) ?? door;
  // The free side cell, in front of it first.
  const stand = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dc, dr]) => ({ x: at.x + dc! * BUILD_CELL, y: at.y + dr! * BUILD_CELL })).find((p) => {
    const k = cellAt(grid, p);
    return isCellFree(grid, k.c, k.r) && reach.has(k.r * grid.cols + k.c);
  });
  return { at, stand: stand ?? at };
}

/** The gifts that lie in the tavern now (at most one pouch and one chest), with their places. */
export function tavernGiftViews(state: Pick<GameState, 'tavern' | 'rooms' | 'items'>): TavernGiftView[] {
  const open = openableGifts(state.tavern);
  const room = open.length > 0 ? state.rooms.find((r) => r.id === state.tavern.roomId) : undefined;
  if (!room) return [];
  return open.map((g) => {
    const own = { id: g.id, source: g.source, tier: g.tier };
    if (g.source === 'night_crate') {
      const { at, stand } = crateSpot(room, state.items);
      return { ...own, ...at, onUid: null, stand };
    }
    const spot = pouchSpot(g, room, state.items, tavernSeats(state.items, room.id, kitchenZone(room)));
    return { ...own, ...spot, stand: { x: spot.x, y: spot.y } }; // a table: the walk ends at the nearest free cell
  });
}

/** Opens a waiting gift: it goes and its contents are paid through the ledger in the same step. Null = not there (opened already) or not its turn. */
export function openTavernGift(state: GameState, id: number, rng: Rng, at: number): { state: GameState; opened: GrantedSurprise } | null {
  const gift = openableGifts(state.tavern).find((g) => g.id === id);
  if (!gift) return null;
  const left = giftsOf(state.tavern).filter((g) => g !== gift);
  const { gifts: _drop, ...rest } = state.tavern;
  const cleared: GameState = { ...state, tavern: left.length > 0 ? { ...rest, gifts: left } : rest };
  return grantSurprise(cleared, { source: gift.source, tier: gift.tier, ...(gift.source === 'tavern_pouch' ? { first: true } : {}) }, rng, at);
}
