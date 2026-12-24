// The fixed strip between the brewhouse gate and the serving pass, behind the original staff lane.
// The kitchen's existing north-wall batch hides each bay separately for player decor and cutaway.
import * as THREE from 'three';
import { BUILD_CELL, roomAnnex, roomApart, startSpotsOf, wallPieces, type PaletteName, type Room } from '@pixel-hotel/shared';
import { cyl, mat } from '../../kit.ts';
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

// Thin inlays face into the hall. Only the projecting timber, vessels and hoops need solid sides.
function face(g: THREE.Group, colour: PaletteName | THREE.Material, w: number, h: number, x: number, y: number, z: number, angle = 0): void {
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), typeof colour === 'string' ? mat(colour) : colour);
  panel.position.set(x, y, z);
  panel.rotation.z = angle;
  panel.receiveShadow = true;
  g.add(panel);
}

/** A fanlight in the same reserved window opening as the side walls. Glass follows the room's day/night cycle. */
export function taproomWindow(g: THREE.Group, glass: THREE.Material): void {
  const spring = 1.48;
  slab(g, 0.8, 0.09, 0.19, 'walnut', 0, 1, 0.085);
  face(g, 'sand', 0.8, 0.035, 0, 1.066, 0.183);
  // Three concentric arches: carved surround, brass bead, warm glass.
  function arch(r: number, z: number, material: THREE.Material) {
    const pane = new THREE.Mesh(new THREE.CircleGeometry(r, 8, 0, Math.PI), material);
    pane.position.set(0, spring, z);
    pane.receiveShadow = true;
    g.add(pane);
  }
  arch(0.36, 0.034, mat('walnut'));
  arch(0.313, 0.044, mat('gold'));
  arch(0.28, 0.054, glass);
  face(g, glass, 0.56, 0.4, 0, 1.28, 0.054);
  for (const side of [-1, 1]) {
    const x = side * 0.331;
    slab(g, 0.106, 0.41, 0.115, 'walnut', x, 1.08, 0.053);
    face(g, 'oak', 0.042, 0.39, x, 1.28, 0.115);
    face(g, 'gold', 0.125, 0.061, x, spring, 0.124);
    face(g, 'outline', 0.027, 0.39, side * 0.115, 1.28, 0.066);
    face(g, 'walnut', 0.032, 0.28, side * 0.099, spring + 0.099, 0.068, -side * Math.PI / 4);
  }
  face(g, 'walnut', 0.032, 0.28, 0, spring + 0.14, 0.068);
  face(g, 'walnut', 0.56, 0.048, 0, spring, 0.08);
  face(g, 'gold', 0.115, 0.115, 0, spring, 0.09, Math.PI / 4);
  face(g, 'rust', 0.065, 0.065, 0, spring, 0.1, Math.PI / 4);
}

function bottle(g: THREE.Group, x: number, colour: PaletteName, tall: boolean): void {
  const h = tall ? 0.25 : 0.18;
  cyl(g, 0.088, 0.106, h, colour, x, 1.57, 0.16, 5);
  slab(g, 0.088, 0.105, 0.088, colour, x, 1.57 + h, 0.16);
  face(g, 'sand', 0.105, 0.052, x, 1.67 + h, 0.21);
  face(g, tall ? 'cream' : 'gold', 0.122, 0.082, x, 1.66, 0.268);
  face(g, 'silver', 0.025, 0.057, x - 0.041, 1.58 + h - 0.042, 0.263);
}

// A brass peg holds the catch or a hop spray in the space of one bottle.
// Each silhouette uses fewer triangles than that bottle and shares its wall batch.
function hangingStock(g: THREE.Group, x: number, fish: boolean): void {
  face(g, 'tan', 0.024, 0.12, x, 1.925, 0.216);
  slab(g, 0.065, 0.054, 0.13, 'gold', x, 1.954, 0.232);
  if (fish) {
    // Forked tail tied high, silver flank and a dark eye towards the shelf.
    for (const side of [-1, 1]) {
      face(g, 'orange', 0.049, 0.104, x + side * 0.032, 1.873, 0.195, -side * 0.7);
    }
    const body = new THREE.Mesh(new THREE.CircleGeometry(1, 8), mat('silver'));
    body.position.set(x, 1.731, 0.205);
    body.scale.set(0.083, 0.116, 1);
    body.receiveShadow = true;
    g.add(body);
    face(g, 'cream', 0.026, 0.095, x - 0.039, 1.754, 0.212);
    face(g, 'rust', 0.061, 0.061, x + 0.057, 1.756, 0.218, Math.PI / 4);
    face(g, 'outline', 0.042, 0.042, x + 0.019, 1.675, 0.224);
  } else {
    // Leaves fan out over three golden cones, the middle one hanging lowest.
    for (const side of [-1, 1]) {
      face(g, side < 0 ? 'forest' : 'green', 0.081, 0.15, x + side * 0.047, 1.829, 0.19 + side * 0.006, side * 0.65);
      face(g, 'gold', 0.081, 0.081, x + side * 0.052, 1.74, 0.206 + side * 0.004, Math.PI / 4);
    }
    face(g, 'butter', 0.096, 0.096, x, 1.675, 0.222, Math.PI / 4);
    face(g, 'oak', 0.077, 0.033, x, 1.884, 0.228);
  }
}

/** A cask in the wall. `mark` = the tap of the bar it feeds (models/stations.ts tapLever): a round red plug left, a green diamond right. */
function keg(g: THREE.Group, x: number, mark: 'round' | 'diamond'): void {
  disc(g, 0.229, 0.18, 'dusk', x, 1.263, 0.147, 8);
  const head = new THREE.Mesh(new THREE.CircleGeometry(0.194, 8), mat('clay'));
  head.position.set(x, 1.263, 0.242);
  head.receiveShadow = true;
  g.add(head);
  for (const s of [-1, 1]) face(g, 'walnut', 0.018, 0.306, x + s * 0.078, 1.263, 0.268);
  face(g, 'gold', 0.06, 0.05, x, 1.13, 0.273);
  if (mark === 'round') {
    for (const [r, tone, z] of [[0.086, 'cream', 0.274], [0.062, 'crimson', 0.279]] as const) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 8), mat(tone));
      m.position.set(x, 1.285, z);
      g.add(m);
    }
  } else {
    face(g, 'cream', 0.14, 0.14, x, 1.285, 0.274, Math.PI / 4);
    face(g, 'forest', 0.098, 0.098, x, 1.285, 0.279, Math.PI / 4);
  }
}

export function buildBackBar(room: Room, north: THREE.Group, yields: YieldBatch): void {
  for (const [i, bay] of backBarBays(room).entries()) {
    const g = yields.chunk(north, 'north');
    g.position.set(bay.x, 0, bay.z);
    const w = bay.wide ? 1.68 : 0.68;
    const edge = w / 2 - 0.057;
    // A recessed dark cabinet with a stepped cornice, brass pins and a copper lozenge.
    face(g, 'outline', w - 0.04, 1.02, 0, 1.48, 0.041);
    for (const s of [-1, 1]) {
      slab(g, 0.096, 1.07, 0.2, 'walnut', s * edge, 0.91, 0.1);
      face(g, 'oak', 0.032, 0.91, s * edge, 1.49, 0.207);
      face(g, 'gold', 0.058, 0.058, s * edge, 1.82, 0.214, Math.PI / 4);
      slab(g, 0.085, 0.1, 0.18, 'oak', s * edge, 0.87, 0.093);
    }
    for (const y of [0.95, 1.49, 1.97]) {
      slab(g, w, 0.08, 0.286, 'walnut', 0, y, 0.143);
      face(g, y === 1.97 ? 'gold' : 'tan', w, 0.031, 0, y + 0.055, 0.291);
    }
    face(g, 'oak', w * 0.86, 0.05, 0, 2.071, 0.232);
    face(g, 'gold', 0.128, 0.128, 0, 2.01, 0.294, Math.PI / 4);
    face(g, 'rust', 0.077, 0.077, 0, 2.01, 0.297, Math.PI / 4);

    const row: PaletteName[] = !bay.wide ? ['forest', 'crimson']
      : i ? ['plum', 'rust', 'forest', 'green', 'crimson', 'pine'] : ['pine', 'green', 'crimson', 'forest', 'clay', 'plum'];
    row.forEach((colour, n) => {
      const x = (n - (row.length - 1) / 2) * 0.24;
      // Mirror the pair across adjacent bays. A narrow bay keeps one bottle.
      if (n === 1 || n === 4) hangingStock(g, x, (room.id + i + n) % 2 === 0);
      else bottle(g, x, colour, (n + i) % 3 !== 1);
    });
    if (!bay.wide) {
      keg(g, 0, 'round');
      continue;
    }
    for (const s of [-1, 1]) {
      keg(g, s * 0.49, s < 0 ? 'round' : 'diamond');
      const x = s * 0.128;
      cyl(g, 0.099, 0.105, 0.255, 'cream', x, 1.03, 0.15, 5);
      face(g, 'tan', 0.064, 0.127, x + s * 0.105, 1.16, 0.18);
      face(g, 'steel', 0.198, 0.04, x, 1.269, 0.255);
    }
  }
}
