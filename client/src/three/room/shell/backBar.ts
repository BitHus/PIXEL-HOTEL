// The fixed strip between the brewhouse gate and the serving pass, behind the original staff lane.
// The kitchen's existing north-wall batch hides each bay separately for player decor and cutaway.
import * as THREE from 'three';
import { BUILD_CELL, roomAnnex, roomApart, startSpotsOf, wallPieces, type PaletteName, type Room } from '@pixel-hotel/shared';
import { cyl, mat } from '../../kit.ts';
import { innDoorCells } from '../doorCells.ts';
import { disc, slab, type YieldBatch } from './shellKit.ts';
import { BEAM, BOARD, BOARD_LIT, IRON, RAIL, tone } from './tones.ts';

const BACK = tone('#4a3227');
const CLAY_BLUE = tone('#3350a0');
const PEWTER = tone('#8f98a6');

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

// Thin inlays face into the hall. Only the projecting timber, vessels and hoops need solid sides.
function face(g: THREE.Group, colour: PaletteName | THREE.Material, w: number, h: number, x: number, y: number, z: number, angle = 0): void {
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), typeof colour === 'string' ? mat(colour) : colour);
  panel.position.set(x, y, z);
  panel.rotation.z = angle;
  panel.receiveShadow = true;
  g.add(panel);
}

/** A green glass bottle with a cork; the tall one stands behind the short ones. */
function bottle(g: THREE.Group, x: number, tall: boolean): void {
  const h = tall ? 0.23 : 0.16;
  cyl(g, 0.07, 0.075, h, tall ? 'pine' : 'forest', x, 1.57, 0.16, 6);
  slab(g, 0.055, 0.09, 0.055, tall ? 'pine' : 'forest', x, 1.57 + h, 0.16);
  slab(g, 0.06, 0.03, 0.06, BOARD_LIT, x, 1.655 + h, 0.16);
  face(g, 'green', 0.018, h * 0.6, x - 0.03, 1.58 + h / 2, 0.227);
}

/** A mug on the shelf: royal blue clay or pewter, its square handle aside. */
function mug(g: THREE.Group, x: number, y: number, tone: PaletteName | THREE.Material, side = 1): void {
  cyl(g, 0.068, 0.076, 0.15, tone, x, y, 0.16, 6);
  slab(g, 0.045, 0.09, 0.03, tone, x + side * 0.085, y + 0.035, 0.16);
}

/** A cask let into the back bar, head to the hall: iron hoop, boarded head, brass tap in front (the wall is the cask store). */
function keg(g: THREE.Group, x: number, mark: 'round' | 'diamond'): void {
  disc(g, 0.229, 0.18, IRON, x, 1.263, 0.147, 10);
  const head = new THREE.Mesh(new THREE.CircleGeometry(0.194, 10), BOARD_LIT);
  head.position.set(x, 1.263, 0.242);
  head.receiveShadow = true;
  g.add(head);
  for (const s of [-1, 1]) face(g, BEAM, 0.014, 0.34, x + s * 0.066, 1.263, 0.245);
  slab(g, 0.05, 0.05, 0.05, 'gold', x, 1.155, 0.262);
  slab(g, 0.03, 0.07, 0.03, 'gold', x, 1.1, 0.27);
  slab(g, 0.1, 0.026, 0.026, 'gold', x, 1.215, 0.27);
  // the tap it feeds (models/stations.ts tapLever): a round red plug left, a green diamond right
  if (mark === 'round') {
    for (const [r, tone, z] of [[0.074, 'cream', 0.249], [0.052, 'crimson', 0.254]] as const) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 8), mat(tone));
      m.position.set(x, 1.285, z);
      g.add(m);
    }
  } else {
    face(g, 'cream', 0.12, 0.12, x, 1.285, 0.249, Math.PI / 4);
    face(g, 'forest', 0.084, 0.084, x, 1.285, 0.254, Math.PI / 4);
  }
}

export function buildBackBar(room: Room, north: THREE.Group, yields: YieldBatch): void {
  for (const [i, bay] of backBarBays(room).entries()) {
    const g = yields.chunk(north, 'north');
    g.position.set(bay.x, 0, bay.z);
    const w = bay.wide ? 1.68 : 0.68;
    const edge = w / 2 - 0.057;
    // The cabinet of the sheet: honey boards, a dark back, a raised middle. Casks and mugs below, bottles above.
    face(g, BACK, w - 0.04, 1.02, 0, 1.48, 0.041);
    for (const s of [-1, 1]) {
      slab(g, 0.096, 1.07, 0.24, BOARD, s * edge, 0.91, 0.12);
      slab(g, 0.115, 0.08, 0.27, RAIL, s * edge, 0.87, 0.137);
    }
    for (const y of [0.95, 1.49]) slab(g, w, 0.08, 0.286, BOARD_LIT, 0, y, 0.143);
    slab(g, w, 0.075, 0.294, BOARD_LIT, 0, 1.95, 0.147);
    slab(g, w * 0.56, 0.07, 0.294, BOARD, 0, 2.03, 0.147);

    if (!bay.wide) {
      for (const [k, tall] of [[-0.18, true], [0, false], [0.18, true]] as const) bottle(g, k, tall);
      keg(g, 0, 'round');
      continue;
    }
    // Never the same shelf twice: the second bay is the first one mirrored, a pewter pair in place of two bottles.
    const m = i ? -1 : 1;
    for (const [k, tall] of [[-0.62, true], [-0.42, false], [-0.22, true], [-0.02, true], [0.18, false]] as const) bottle(g, k * m, tall);
    for (const k of [0.4, 0.62]) mug(g, k * m, 1.57, PEWTER, -m);
    for (const s of [-1, 1]) {
      keg(g, s * 0.49, s < 0 ? 'round' : 'diamond');
      for (const y of [1.03, 1.24]) mug(g, s * 0.12, y, CLAY_BLUE, s);
    }
    slab(g, 0.5, 0.03, 0.2, BOARD, 0, 1.21, 0.12);
  }
}
