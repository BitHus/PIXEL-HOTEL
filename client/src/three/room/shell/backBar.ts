// The fixed strip between the brewhouse gate and the serving pass, behind the original staff lane.
// The kitchen's existing north-wall batch hides each bay separately for player decor and cutaway.
import * as THREE from 'three';
import { BUILD_CELL, roomAnnex, roomApart, startSpotsOf, wallPieces, type Room } from '@pixel-hotel/shared';
import { Craft, type Tone } from '../../models/craft.ts';
import { innDoorCells } from '../doorCells.ts';
import { type YieldBatch } from './shellKit.ts';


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

/** A round-shouldered glass bottle with a cork, its foot at y. */
function bottle(c: Craft, x: number, y: number, h: number, tone: Tone, r = 0.062): void {
  c.turn([[r, 0], [r, h * 0.58], [r * 0.42, h * 0.76], [r * 0.42, h * 0.9]], 6, tone, x, y, 0.15);
  c.board(r * 0.85, h * 0.11, r * 0.85, 'patch', x, y + h * 0.89, 0.15, { edge: 0, trim: true });
}

/** A fat mug, its square handle to the front and aside. */
function mug(c: Craft, x: number, y: number, tone: Tone, side: number): void {
  c.turn([[0.076, 0], [0.066, 0.17], [0, 0.15]], 6, tone, x, y, 0.13, { tones: [undefined, 'dark'] });
  for (const [hy, h, k] of [[0.115, 0.03, 0.074], [0.035, 0.03, 0.074], [0.035, 0.11, 0.11]] as const) c.board(k > 0.1 ? 0.028 : 0.07, h, 0.034, tone, x + side * k, y + hy, 0.18, { edge: 0, trim: true });
}

/** The cask this wall feeds a tap from: a boarded head in a thick iron hoop, a brass tap, and the tap's own mark (models/stations.ts tapLever). */
function cask(c: Craft, y: number, r: number, mark: 'round' | 'diamond'): void {
  const flat: [number, number, number] = [Math.PI / 2, 0, 0];
  c.turn([[r, 0.03], [r, 0.25], [r * 0.86, 0.25], [r * 0.84, 0.225], [0, 0.225]], 10, 'petrol', 0, y, 0, { rot: flat, boards: 5, tones: [undefined, undefined, 'dark', 'amber'] });
  if (mark === 'round') c.turn([[r * 0.36, 0.22], [r * 0.36, 0.243], [0, 0.243]], 7, 'oxblood', 0, y + r * 0.24, 0, { rot: flat, trim: true });
  else c.board(r * 0.56, r * 0.56, 0.022, 'forest', 0, y + r * 0.24 - r * 0.28, 0.232, { edge: 0, rot: [0, 0, Math.PI / 4], trim: true });
  c.board(0.055, 0.055, 0.07, 'brass', 0, y - r * 0.52, 0.25, { edge: 0, trim: true });
  c.board(0.035, 0.07, 0.035, 'brass', 0, y - r * 0.52 - 0.06, 0.266, { edge: 0, trim: true });
}

/**
 * The back-bar hutch (24 Dec, owner: do the rack behind the tap again; sheet herberg-bar 7): a stepped cabinet of thick boards. One big cask in
 * the middle, bottles standing on the steps, a few fat mugs, one drawer. Few and large: it is read from across the hall.
 */
function hutch(c: Craft, wide: boolean, second: boolean): void {
  if (!wide) {
    c.board(0.6, 1.0, 0.03, 'walnut', 0, 0.96, 0.02, { edge: 0 });
    for (const s of [-1, 1]) c.board(0.08, 1.02, 0.24, 'chestnut', s * 0.3, 0.95, 0.12, { edge: 0 });
    c.board(0.68, 0.08, 0.28, 'honey', 0, 0.9, 0.14);
    c.board(0.6, 0.06, 0.26, 'honey', 0, 1.5, 0.13, { edge: 0 });
    c.board(0.68, 0.08, 0.28, 'honey', 0, 1.95, 0.14);
    cask(c, 1.24, 0.22, 'round');
    bottle(c, -0.13, 1.56, 0.33, 'forest');
    bottle(c, 0.09, 1.56, 0.26, 'forest');
    return;
  }
  const m = second ? -1 : 1; // the second hutch is the first one mirrored, with its own cask, pewter, and an open slot for the drawer
  c.board(0.86, 1.06, 0.03, 'walnut', 0, 0.94, 0.02, { edge: 0 });
  for (const s of [-1, 1]) {
    c.board(0.42, 0.68, 0.03, 'walnut', s * 0.61, 0.94, 0.02, { edge: 0 });
    c.board(0.09, 1.08, 0.25, 'chestnut', s * 0.375, 0.94, 0.125, { edge: 0 });
    c.board(0.09, 0.7, 0.24, 'chestnut', s * 0.78, 0.94, 0.12, { edge: 0 });
    c.board(0.47, 0.08, 0.29, 'honey', s * 0.61, 1.6, 0.145);
    c.board(0.32, 0.05, 0.24, 'oak', s * 0.58, 1.27, 0.12, { edge: 0 });
    c.board(0.1, 0.1, 0.2, 'oak', s * 0.6, 0.86, 0.1, { edge: 0 });
  }
  c.board(1.7, 0.09, 0.29, 'honey', 0, 0.91, 0.145);
  c.board(0.66, 0.06, 0.26, 'oak', 0, 1.56, 0.13, { edge: 0 });
  c.board(0.92, 0.09, 0.29, 'honey', 0, 2.0, 0.145);
  cask(c, 1.275, 0.245, second ? 'diamond' : 'round');
  for (const [x, h] of [[-0.2, 0.3], [0, 0.35], [0.2, 0.26]] as const) bottle(c, x * m, 1.62, h, 'forest', 0.07);
  for (const [x, h, tone] of [[-0.7, 0.26, 'forest'], [-0.53, 0.33, 'forest'], [0.6, 0.29, 'cobalt']] as const) bottle(c, x * m, 1.68, h, tone, 0.066);
  for (const s of [-1, 1]) for (const k of [0, 1]) mug(c, 0.61 * s + (k ? 0.058 : -0.11), 1.32, second ? 'pewter' : 'cobalt', 1);
  // One drawer with a brass knob; the other low slot holds a jug.
  c.board(0.31, 0.24, 0.03, 'russet', 0.58 * m, 1.015, 0.215, { edge: 0 });
  c.board(0.055, 0.055, 0.04, 'brass', 0.58 * m, 1.11, 0.25, { edge: 0, trim: true });
  c.turn([[0.07, 0], [0.095, 0.08], [0.05, 0.16], [0.066, 0.21], [0, 0.18]], 5, second ? 'cobalt' : 'copper', -0.58 * m, 1.0, 0.15, { tones: [undefined, undefined, undefined, 'dark'] });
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
