// L2e THE TOWN PARK, slice 1 (docs/PLAN-TOWN-PARK.md): the lakeside room IS the park (same rules, same save: trees, fish records, bait).
// The castle square's WEST road (stalls.json town.exits, `to: 'park'`) walks there, like the carnival's east road; the park's east gate
// (woodsLayout.ts: the wood is part of the park since 24 Dec 2026) walks back onto the square three cells in from that road. Pure: no time, no rng.
import { BUILD_CELL, DOOR_WIDTH, TOWN_PARK_ENABLED, TOWN_PARK_NAME } from './config.ts';
import { townExitCells } from './carnivalGrounds.ts';
import { doorX, doorY, type Room } from './room.ts';
import { TOWN, type TownExit } from './square.ts';
import type { Point, Rect } from './types.ts';
import { isParkRoom, woodsArrival, woodsExitRect } from './woodsLayout.ts';

/** The `to` value (stalls.json town.exits) that marks the road to the park. */
export const PARK_EXIT_TO = 'park';

/** Is the park on for this page: `?park=1` / `?park=0` win over the kill switch. */
export function parkOnOf(query: string | null, flag: boolean = TOWN_PARK_ENABLED): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag;
}

/** The lakeside's name: 'Town park' while the park is on, else the old 'Lake and woods'. */
export const lakePlaceName = (park: boolean): string => (park ? TOWN_PARK_NAME : 'Lake and woods');

/** The road is open: the park is on AND the staged-discovery step 'lake' is open (a new save sees a grey road until then). */
export const parkRoadOpen = (park: boolean, lakeStageOpen: boolean): boolean => park && lakeStageOpen;

/** The town exit that leads to the park (data), or null when no exit names it. */
export function parkTownExit(list: readonly TownExit[] = TOWN.exits): TownExit | null {
  return list.find((e) => e.to === PARK_EXIT_TO) ?? null;
}

/** The road's cells just inside the town edge (px): stepping on them walks you into the park. */
export function parkTownExitRect(): Rect | null {
  const e = parkTownExit();
  return e ? townExitCells(e) : null;
}

const inRect = (p: Point, r: Rect): boolean => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

export function onParkTownExit(p: Point): boolean {
  const r = parkTownExitRect();
  return !!r && inRect(p, r);
}

/** Where you stand on the square when you come back from the park: three cells in from the road, on it. */
export function parkTownArrival(): Point | null {
  const e = parkTownExit();
  const r = parkTownExitRect();
  if (!e || !r) return null;
  const mid = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  const step = 3 * BUILD_CELL;
  if (e.dir === 'right') return { x: mid.x - step, y: mid.y };
  if (e.dir === 'left') return { x: mid.x + step, y: mid.y };
  if (e.dir === 'down') return { x: mid.x, y: mid.y - step };
  return { x: mid.x, y: mid.y + step };
}

/** The park's gate back to the square. The whole park (parkRoom): the end of the road in the east. The pond garden alone (the server): the bottom row of cells at the lakeside's door (inside the floor, always free: the door zone). */
export function parkGateRect(room: Room): Rect {
  if (isParkRoom(room)) return woodsExitRect('town');
  const x = doorX(room);
  const y = doorY(room);
  return { x: x - DOOR_WIDTH / 2, y: y - BUILD_CELL, w: DOOR_WIDTH, h: BUILD_CELL };
}

/** True when a point stands on the park's gate (only the lakeside has one). */
export function onParkGate(room: Room, p: Point): boolean {
  return room.kind === 'lakeside' && inRect(p, parkGateRect(room));
}

/** Where you stand in the park when you come in by the west road: on the path, two and a half cells in from the gate (off it, so the
 * gate is armed at once and the first step back out works). */
export function parkArrival(room: Room): Point {
  if (isParkRoom(room)) return woodsArrival('town');
  return { x: doorX(room), y: doorY(room) - 2.5 * BUILD_CELL };
}
