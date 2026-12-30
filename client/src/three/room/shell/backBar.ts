// The fixed strip between the brewhouse gate and the serving pass, behind the original staff lane.
// The kitchen's existing north-wall batch hides each bay separately for player decor and cutaway.
import * as THREE from 'three';
import { BUILD_CELL, isTavernHall, roomAnnex, roomApart, startSpotsOf, wallPieces, type Room } from '@pixel-hotel/shared';
import { Craft } from '../../models/craft.ts';
import { bottleUp, crock, jug, rackEnd, standingPlate } from '../../models/fittings.ts';
import { innDoorCells } from '../doorCells.ts';
import { type YieldBatch } from './shellKit.ts';


interface Bay {
  x: number;
  z: number;
  wide: boolean;
}

/** The open starter has the same west wall, but the original bar faces an open kitchen. */
export function openSquareHall(room: Room): boolean {
  return room.kind === 'shop' && isTavernHall(room) && room.annexAbove === true && !room.backRooms;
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

/** The cask this wall feeds a tap from: a boarded head in a thick iron hoop with a brass tap, plain (owner: no marks on casks). */
function cask(c: Craft, y: number, r: number): void {
  const flat: [number, number, number] = [Math.PI / 2, 0, 0];
  c.turn([[r, 0.03], [r, 0.25], [r * 0.86, 0.25], [r * 0.84, 0.225], [0, 0.225]], 10, 'ironDark', 0, y, 0, { rot: flat, boards: 5, tones: [undefined, undefined, 'dark', 'honey'] });
  c.board(0.055, 0.055, 0.07, 'brass', 0, y - r * 0.52, 0.25, { edge: 0, trim: true });
  c.board(0.035, 0.07, 0.035, 'brass', 0, y - r * 0.52 - 0.06, 0.266, { edge: 0, trim: true });
}

/**
 * The back-bar rack (24 Dec, owner: the racks were ugly; his sheet tavernspul): one big cask in the middle under a crown with standing plates, a
 * wing on both sides between curled ends: a trough of bottles on one, a crock on the other, a drawer below.
 */
function hutch(c: Craft, wide: boolean, second: boolean): void {
  if (!wide) {
    c.board(0.58, 1.0, 0.03, 'chestnut', 0, 0.96, 0.02, { edge: 0 });
    for (const s of [-1, 1]) c.board(0.08, 1.02, 0.24, 'oak', s * 0.3, 0.95, 0.12, { edge: 0 });
    c.board(0.68, 0.08, 0.28, 'oak', 0, 0.9, 0.14);
    c.board(0.54, 0.06, 0.24, 'oak', 0, 1.5, 0.13, { edge: 0 });
    c.board(0.68, 0.08, 0.28, 'oak', 0, 1.95, 0.14);
    cask(c, 1.24, 0.22);
    bottleUp(c, -0.13, 1.56, 0.14, 0.34, 'forest', 0.07, 5);
    bottleUp(c, 0.09, 1.56, 0.14, 0.27, 'chestnut', 0.07, 5);
    return;
  }
  const m = second ? -1 : 1; // the second rack is the first one mirrored, with crocks and mugs of its own
  c.board(0.7, 1.06, 0.03, 'chestnut', 0, 0.94, 0.02, { edge: 0 });
  for (const s of [-1, 1]) {
    c.board(0.38, 0.74, 0.03, 'chestnut', s * 0.59, 0.94, 0.02, { edge: 0 });
    c.board(0.09, 1.04, 0.25, 'oak', s * 0.375, 0.96, 0.125, { edge: 0 });
    rackEnd(c, s * 0.79, 0.9, 0, 0.27, 0.92, [0.72], 'oak', 0.075);
    c.board(0.35, 0.05, 0.25, 'oak', s * 0.585, 1.27, 0.125, { edge: 0 });
    c.board(0.35, 0.06, 0.26, 'oak', s * 0.585, 1.6, 0.13, { edge: 0 });
  }
  c.board(1.7, 0.09, 0.29, 'oak', 0, 0.89, 0.145);
  c.board(0.66, 0.06, 0.25, 'oak', 0, 1.56, 0.125, { edge: 0 });
  c.board(0.92, 0.09, 0.29, 'oak', 0, 2.0, 0.145, { edge: 0.026 });
  cask(c, 1.275, 0.245);
  for (const s of [-1, 1]) standingPlate(c, s * 0.16, 1.62, 0.09, 0.15, 'cream', 'foam', 8);
  // The trough of bottles.
  c.board(0.35, 0.09, 0.035, 'oak', -0.585 * m, 1.64, 0.245, { edge: 0 });
  for (const [i, t] of (second ? ['cream', 'forest', 'chestnut'] as const : ['forest', 'chestnut', 'forest'] as const).entries()) bottleUp(c, (-0.695 + i * 0.112) * m, 1.66, 0.14, 0.28 + (i % 2) * 0.05, t, 0.052, 5);
  jug(c, 0.59 * m, 1.66, 0.14, second ? 'cream' : 'clay', 0.27, 0.4, second ? 'cream' : 'pale', 6);
  crock(c, -0.6 * m, 1.32, 0.13, 0.1, 0.2, second ? 'forest' : 'cream', second ? 'cream' : 'clay');
  crock(c, 0.51 * m, 1.32, 0.13, 0.075, 0.17, second ? 'clay' : 'forest');
  crock(c, 0.67 * m, 1.32, 0.13, 0.065, 0.13, 'cream', 'patch');
  // Two drawers.
  for (const s of [-1, 1]) {
    c.board(0.325, 0.25, 0.04, 'chestnut', s * 0.584, 1.0, 0.215, { edge: 0 });
    c.board(0.055, 0.055, 0.04, 'ironDark', s * 0.584, 1.1, 0.25, { edge: 0, trim: true });
  }
}

export function buildBackBar(room: Room, north: THREE.Group, yields: YieldBatch): void {
  for (const [i, bay] of backBarBays(room).entries()) {
    const g = yields.chunk(north, 'north');
    g.position.set(bay.x, 0, bay.z);
    const c = new Craft(0);
    hutch(c, bay.wide, i > 0);
    c.finish(g);
  }
}
