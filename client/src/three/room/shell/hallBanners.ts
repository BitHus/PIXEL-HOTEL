// TAVERN 22 DEC (owner: "a warm, full room"): cloth banners on the bare stretches of the hall's side and front walls, so every camera angle
// looks at a dressed wall. Look only: no cell, no save, no item. Each banner is a chunk of the kitchen's YieldBatch (one shared mesh: no new
// draw call): it folds away behind a wall piece the player hangs there and with its wall when that is cut away.
import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, roomApart, wallPieces, type Room } from '@pixel-hotel/shared';
import { cyl } from '../../kit.ts';
import { disc, slab, type YieldBatch } from './shellKit.ts';
import { BEAM, BOARD, BOARD_LIT, IRON, tone } from './tones.ts';
import { hearthPlace } from './hallHearth.ts';
import { wallThings } from './wallClutter.ts';

const CLOAK = tone('#3b4560');
const CROCK = tone('#465a7c');
const SCARF = tone('#7c3a38');
const STRAW = tone('#d6b06a');
const PARCHMENT = tone('#e6d3a8');
const RIVER = tone('#5f86b8');
const PEWTER = tone('#8f98a6');

export interface BannerSpot {
  /** The wall piece's middle on the wall line (units) and the wall's outward normal. */
  x: number;
  z: number;
  nx: number;
  nz: number;
}

const HALF = 0.36;
const OUT = { left: [-1, 0], right: [1, 0], front: [0, 1] } as const;
const TAG = { left: 'west', right: 'east', front: 'south' } as const;

/** The solid pieces between the frame posts with no window, door, lantern, hearth or front door sign near (pure). Hall walls only. */
export function bannerSpots(room: Room): BannerSpot[] {
  const back = roomApart(room);
  if (!back) return [];
  const row0 = back.shift / BUILD_CELL + 1; // clear of the staff strip's corner
  const hearth = hearthPlace(room);
  const things = [...wallThings(room), { x: hearth.x, z: hearth.z, half: 1.8 }, { x: doorX(room) / BUILD_CELL, z: doorY(room) / BUILD_CELL, half: 2.4 }];
  const out: BannerSpot[] = [];
  for (const p of wallPieces(room)) {
    // Every third piece starts with a post and its brace (n % 3 = 0): the piece after it is a clear field.
    if (p.side === 'back' || p.r < row0 || p.window || p.n % 3 !== 1) continue;
    const [nx, nz] = OUT[p.side];
    const x = p.c + 0.5 + nx * 0.5;
    const z = p.r + 0.5 + nz * 0.5;
    const near = things.some((t) => (nx ? Math.abs(t.x - x) < 0.05 && Math.abs(t.z - z) < t.half + HALF : Math.abs(t.z - z) < 0.05 && Math.abs(t.x - x) < t.half + HALF));
    if (!near) out.push({ x, z, nx, nz });
  }
  return out;
}

/** Hangs the wall groups in turn: coat pegs, a map with plates, herbs with a broom, a plain cloth. No emblems (owner 24 Dec). */
export function buildHallBanners(room: Room, wall: (nx: number, nz: number) => THREE.Group, yields: YieldBatch, taken: BannerSpot | null = null): void {
  bannerSpots(room).forEach((s, i) => {
    if (taken && s.x === taken.x && s.z === taken.z) return; // the wall calendar hangs here
    const side = s.nx < 0 ? 'left' : s.nx > 0 ? 'right' : 'front';
    const g = yields.chunk(wall(s.nx, s.nz), TAG[side]);
    g.position.set(s.x, 0, s.z);
    g.rotation.y = Math.atan2(-s.nx, -s.nz); // local +z = into the room
    PIECES[i % PIECES.length]!(g);
  });
}

type Piece = (g: THREE.Group) => void;

/** Coat pegs: a board with four brass pegs, a navy cloak, a russet scarf and a straw hat. */
const pegs: Piece = (g) => {
  slab(g, 0.78, 0.11, 0.05, BOARD, 0, 1.84, 0.085);
  for (const x of [-0.29, -0.1, 0.1, 0.29]) slab(g, 0.035, 0.035, 0.1, 'gold', x, 1.87, 0.15);
  // The cloak hangs in three folds from its collar.
  slab(g, 0.16, 0.1, 0.09, CLOAK, -0.19, 1.77, 0.155);
  for (const [x, w, h] of [[-0.3, 0.12, 0.62], [-0.19, 0.12, 0.68], [-0.08, 0.12, 0.6]] as const) slab(g, w - 0.006, h, 0.08 + (x === -0.19 ? 0.025 : 0), CLOAK, x, 1.78 - h, 0.15);
  slab(g, 0.08, 0.42, 0.05, SCARF, 0.1, 1.44, 0.155);
  slab(g, 0.084, 0.03, 0.054, 'cream', 0.1, 1.48, 0.155);
  disc(g, 0.13, 0.03, STRAW, 0.29, 1.78, 0.18, 10);
  disc(g, 0.075, 0.08, STRAW, 0.29, 1.78, 0.2, 8);
};

/** One large map on two rollers over two small pewter plates. */
const map: Piece = (g) => {
  slab(g, 0.62, 0.42, 0.02, PARCHMENT, 0, 1.52, 0.09);
  for (const y of [1.5, 1.92]) {
    const rod = cyl(g, 0.03, 0.03, 0.72, BOARD, 0, 0, 0, 6);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, y, 0.1);
  }
  // A river, a wood and a road: plain strokes.
  for (const [x, y, w, a] of [[-0.18, 1.78, 0.2, -0.5], [-0.03, 1.72, 0.16, 0.3], [0.13, 1.76, 0.2, -0.2]] as const) slab(g, w, 0.028, 0.006, RIVER, x, y, 0.103).rotation.z = a;
  for (const [x, y] of [[0.16, 1.63], [0.22, 1.66], [0.1, 1.61]] as const) slab(g, 0.05, 0.05, 0.006, 'forest', x, y, 0.103);
  for (const x of [-0.17, 0.17]) {
    disc(g, 0.12, 0.03, PEWTER, x, 1.27, 0.09, 12);
    disc(g, 0.075, 0.012, IRON, x, 1.27, 0.108, 12);
  }
};

/** A shelf with blue crocks over a rail with herbs, onions and a hanging broom. */
const herbs: Piece = (g) => {
  slab(g, 0.76, 0.05, 0.2, BOARD, 0, 1.68, 0.15);
  for (const s of [-1, 1]) slab(g, 0.05, 0.14, 0.12, BEAM, s * 0.3, 1.55, 0.11);
  for (const [x, r, h] of [[-0.24, 0.085, 0.17], [-0.03, 0.07, 0.13], [0.2, 0.09, 0.19]] as const) {
    cyl(g, r * 0.8, r, h, CROCK, x, 1.73, 0.15, 8);
    cyl(g, r * 0.62, r * 0.62, 0.035, STRAW, x, 1.73 + h, 0.15, 8);
  }
  slab(g, 0.56, 0.035, 0.035, IRON, 0, 1.56, 0.17);
  for (const [x, colour, w] of [[-0.17, 'green', 0.075], [-0.02, 'forest', 0.065]] as const) for (const a of [-0.3, 0, 0.3]) {
    const leaf = slab(g, w, 0.3, 0.035, colour, x + a * 0.2, 1.24, 0.15 + a * 0.05);
    leaf.rotation.z = -a;
  }
  // The broom: a pole from its peg and a bundle of twigs over the plinth.
  slab(g, 0.035, 0.8, 0.035, BOARD_LIT, 0.25, 0.76, 0.17);
  slab(g, 0.09, 0.06, 0.07, 'crimson', 0.25, 0.7, 0.17);
  slab(g, 0.17, 0.26, 0.09, STRAW, 0.25, 0.45, 0.17);
};

/** A plain house cloth on a rod: red with a cream hem and a swallow tail. */
const cloth: Piece = (g) => {
  const rod = cyl(g, 0.025, 0.025, 0.74, BEAM, 0, 0, 0, 6);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 2.0, 0.14);
  for (const s of [-1, 1]) slab(g, 0.06, 0.07, 0.07, 'gold', s * 0.38, 1.965, 0.14);
  slab(g, 0.58, 0.82, 0.03, 'crimson', 0, 1.17, 0.12);
  for (const s of [-1, 1]) {
    slab(g, 0.19, 0.12, 0.03, 'crimson', s * 0.195, 1.05, 0.12);
    slab(g, 0.04, 0.94, 0.012, 'cream', s * 0.235, 1.05, 0.138);
  }
};

/** Grouped in turn, so two neighbours never match (TAVERN 24 DEC, sheets herberg-zaal and herberg-leven). */
const PIECES: readonly Piece[] = [pegs, map, herbs, cloth];
