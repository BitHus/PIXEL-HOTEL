// THE WALL CALENDAR (Bouwlijst 55, 23 Dec): one page on the hall's wall between the cellar door and the bar shelves, where the
// player comes to pour; a tap opens 'This week' (tavern/wallCalendar3d.ts). Look only: no cell, no save, no item. It is a chunk of the kitchen's YieldBatch
// (no new draw call), so it steps aside for a piece the player hangs there and folds away with its wall.
import * as THREE from 'three';
import { BUILD_CELL, roomApart, startSpotsOf, wallPieces, type PaletteName, type Room } from '@pixel-hotel/shared';
import { backBarBays } from './backBar.ts';
import { hearthPlace } from './hallHearth.ts';
import { bannerSpots, type BannerSpot } from './hallBanners.ts';
import { overlaps, slab, wallFrame, type YieldBatch, type YieldBox } from './shellKit.ts';
import { wallThings } from './wallClutter.ts';

export const CALENDAR_W = 0.62;
export const CALENDAR_H = 0.82;
/** Its foot above the floor: over the oak rail, under the wall plate. */
export const CALENDAR_Y = 1.02;
const HALF = CALENDAR_W / 2;

/** Where it hangs: a bare piece of the wall behind the bar, else the place of one banner (the west wall first); null = no hall (pure). */
export function calendarSpot(room: Room): BannerSpot | null {
  const back = roomApart(room);
  if (!back) return null;
  const z = back.shift / BUILD_CELL;
  const hearth = hearthPlace(room);
  const taken = [...wallThings(room).filter((t) => Math.abs(t.z - z) < 0.05), ...backBarBays(room).map((b) => ({ x: b.x, half: b.wide ? 1 : 0.5 })), ...(hearth.nz ? [{ x: hearth.x, half: 1.15 }] : [])];
  // Never a piece that starts with a frame post and its brace (n % 3 = 0).
  const free = wallPieces(room).filter((q) => q.side === 'back' && q.r === z && !q.window && q.n % 3 !== 0 && taken.every((t) => Math.abs(t.x - (q.c + 0.5)) >= t.half + HALF));
  // The one nearest to the open end of the bar, not a corner behind the brewing barrel.
  const by = (startSpotsOf(room)?.bar?.x ?? 0) / BUILD_CELL - 1;
  const p = free.sort((a, b) => Math.abs(a.c + 0.5 - by) - Math.abs(b.c + 0.5 - by))[0];
  if (p) return { x: p.c + 0.5, z, nx: 0, nz: -1 };
  const banners = bannerSpots(room);
  return banners.find((b) => b.nx < 0) ?? banners[0] ?? null;
}

const TAG = (s: BannerSpot): string => (s.nx < 0 ? 'west' : s.nx > 0 ? 'east' : s.nz < 0 ? 'north' : 'south');

/** The page on an oak board: a crimson head with two rings, three picture rows (a mug, a crop, a fish) and a lifted corner. */
export function buildWallCalendar(s: BannerSpot, wall: (nx: number, nz: number) => THREE.Group, yields: YieldBatch): void {
  const g = wallFrame(yields.chunk(wall(s.nx, s.nz), TAG(s)), s.nx, s.nz, s.x, s.z);
  const y = CALENDAR_Y;
  slab(g, CALENDAR_W, CALENDAR_H, 0.05, 'oak', 0, y, 0.11);
  slab(g, 0.52, 0.68, 0.02, 'cream', 0, y + 0.05, 0.145);
  slab(g, 0.52, 0.17, 0.03, 'crimson', 0, y + 0.58, 0.15);
  for (const k of [-1, 1]) slab(g, 0.05, 0.11, 0.05, 'gold', k * 0.14, y + 0.7, 0.16);
  const row = (i: number, a: PaletteName, b: PaletteName, line: number): void => {
    const ry = y + 0.41 - i * 0.155;
    slab(g, 0.12, 0.11, 0.015, a, -0.16, ry, 0.16);
    slab(g, 0.12, 0.035, 0.02, b, -0.16, ry + 0.085, 0.16);
    slab(g, line, 0.04, 0.01, 'tan', -0.05 + line / 2, ry + 0.04, 0.158);
  };
  row(0, 'gold', 'white', 0.26);
  row(1, 'rust', 'green', 0.2);
  row(2, 'cyan', 'navy', 0.24);
  const corner = slab(g, 0.13, 0.13, 0.02, 'sand', 0.2, y + 0.03, 0.17);
  corner.rotation.z = 0.6;
}

/** The box a finger can hit (world units), or null while a wall piece of the player hangs over it. */
export function calendarBox(s: BannerSpot, items: readonly YieldBox[]): THREE.Box3 | null {
  const w = HALF + 0.12;
  const near = 0.24;
  const box = new THREE.Box3(
    new THREE.Vector3(s.nx ? Math.min(s.x, s.x - s.nx * near) : s.x - w, CALENDAR_Y - 0.14, s.nx ? s.z - w : Math.min(s.z, s.z - s.nz * near)),
    new THREE.Vector3(s.nx ? Math.max(s.x, s.x - s.nx * near) : s.x + w, CALENDAR_Y + CALENDAR_H + 0.14, s.nx ? s.z + w : Math.max(s.z, s.z - s.nz * near)),
  );
  const { min, max } = box;
  const mine: YieldBox = { minX: min.x + 0.12, maxX: max.x - 0.12, minY: CALENDAR_Y, maxY: CALENDAR_Y + CALENDAR_H, minZ: min.z, maxZ: max.z };
  return items.some((b) => overlaps(mine, b, 0.04)) ? null : box;
}
