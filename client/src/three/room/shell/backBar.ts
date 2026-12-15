// The fixed strip between the brewhouse gate and the serving pass, behind the original staff lane.
// The kitchen's existing north-wall batch hides each bay separately for player decor and cutaway.
import type * as THREE from 'three';
import { BUILD_CELL, roomAnnex, roomApart, startSpotsOf, wallPieces, type PaletteName, type Room } from '@pixel-hotel/shared';
import { cyl } from '../../kit.ts';
import { innDoorCells } from '../doorCells.ts';
import { disc, slab, type YieldBatch } from './shellKit.ts';

interface Bay {
  x: number;
  z: number;
  wide: boolean;
}

/** The open starter has the same west wall, but the original bar faces an open kitchen. */
export function openSquareHall(room: Room): boolean {
  return room.kind === 'shop' && room.shape === 'square_shop' && room.annexAbove === true && !room.backRooms;
}

function sideShelf(room: Room): Bay[] {
  const annex = roomAnnex(room);
  if (!annex) return [];
  const z = (annex.y + annex.h) / BUILD_CELL;
  const doors = innDoorCells(room);
  // One narrow bay east of the kitchen. Keep both edges clear of the posts and sconces in framePiece.
  const piece = wallPieces(room).find(p => p.side === 'back' && p.r === z && p.c * BUILD_CELL >= annex.x + annex.w
    && !p.window && !doors.has(p.c + ',' + z) && p.n % 3 !== 0 && (p.n + 1) % 3 !== 0);
  return piece ? [{ x: piece.c + 0.5, z, wide: false }] : [];
}

export function backBarBays(room: Room): Bay[] {
  if (openSquareHall(room)) return sideShelf(room);
  const back = roomApart(room);
  if (!back || room.kind !== 'shop') return [];
  const start = startSpotsOf(room);
  if (!start?.bar || !start.bar_end) return [];
  const z = back.shift / BUILD_CELL;
  const doors = innDoorCells(room);
  const bays: Bay[] = [];
  for (const p of wallPieces(room)) {
    if (p.side !== 'back' || p.r !== z || p.window || doors.has(`${p.c},${z}`)) continue;
    const x = p.c + 0.5;
    if (x * BUILD_CELL < start.bar.x || x * BUILD_CELL > start.bar_end.x) continue;
    const prev = bays[bays.length - 1];
    // Keep the frame posts (world.ts framePiece) and the windows clear.
    if (prev && !prev.wide && prev.x + 1 === x && p.n % 3 !== 0) {
      prev.wide = true;
      prev.x += 0.5;
    } else if (bays.length < 2) bays.push({ x, z, wide: false });
  }
  return bays;
}

function bottle(g: THREE.Group, x: number, colour: PaletteName, tall: boolean): void {
  const h = tall ? 0.28 : 0.21;
  cyl(g, 0.087, 0.11, h, colour, x, 1.66, 0.16, 6);
  slab(g, 0.082, 0.11, 0.082, colour, x, 1.66 + h, 0.16);
  slab(g, 0.1, 0.04, 0.1, 'tan', x, 1.76 + h, 0.16);
  slab(g, 0.13, 0.085, 0.024, tall ? 'cream' : 'sand', x, 1.73, 0.25);
}

function mug(g: THREE.Group, x: number, side: number): void {
  cyl(g, 0.105, 0.115, 0.23, 'cream', x, 1.14, 0.16, 5);
  slab(g, 0.095, 0.13, 0.085, 'cream', x + side * 0.121, 1.19, 0.16);
  cyl(g, 0.11, 0.11, 0.04, 'steel', x, 1.36, 0.16, 5);
}

export function buildBackBar(room: Room, north: THREE.Group, yields: YieldBatch): void {
  for (const [i, bay] of backBarBays(room).entries()) {
    const g = yields.chunk(north, 'north');
    g.position.set(bay.x, 0, bay.z);
    const side = i === 0 ? 1 : -1;
    const w = bay.wide ? 1.66 : 0.66;
    for (const y of [1.04, 1.56]) {
      slab(g, w, 0.1, 0.29, 'walnut', 0, y, 0.145);
      slab(g, w, 0.03, 0.02, 'tan', 0, y + 0.06, 0.286);
    }
    for (const s of [-1, 1]) slab(g, 0.095, 0.16, 0.18, 'oak', s * (w / 2 - 0.1), 0.88, 0.09);

    // Two little families of bottles, their corks stepping up towards the window.
    const x = side * (bay.wide ? 0.4 : 0);
    bottle(g, x - side * 0.14, i ? 'plum' : 'forest', false);
    bottle(g, x + side * 0.14, i ? 'crimson' : 'pine', true);
    mug(g, x, -side);
    if (!bay.wide) continue;
    bottle(g, -x - side * 0.17, i ? 'forest' : 'crimson', true);
    bottle(g, -x + side * 0.1, i ? 'green' : 'plum', false);
    mug(g, x + side * 0.32, -side);

    // A small end-on keg with a dark iron hoop, oak head and brass bung.
    disc(g, 0.19, 0.22, 'dusk', -x, 1.32, 0.12, 8);
    disc(g, 0.155, 0.025, 'oak', -x, 1.32, 0.238, 8);
    slab(g, 0.07, 0.07, 0.05, 'gold', -x, 1.21, 0.265);
  }
}
