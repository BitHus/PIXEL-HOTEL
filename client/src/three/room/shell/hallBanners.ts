// TAVERN 22 DEC (owner: "a warm, full room"): cloth banners on the bare stretches of the hall's side and front walls, so every camera angle
// looks at a dressed wall. Look only: no cell, no save, no item. Each banner is a chunk of the kitchen's YieldBatch (one shared mesh: no new
// draw call): it folds away behind a wall piece the player hangs there and with its wall when that is cut away.
import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, roomApart, wallPieces, type PaletteName, type Room } from '@pixel-hotel/shared';
import { cyl } from '../../kit.ts';
import { disc, slab, type YieldBatch } from './shellKit.ts';
import { wallThings } from './wallClutter.ts';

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
  const things = [...wallThings(room), { x: 0, z: doorY(room) / BUILD_CELL - 2.6, half: 1.8 }, { x: doorX(room) / BUILD_CELL, z: doorY(room) / BUILD_CELL, half: 2.4 }];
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

/** Hangs the banners: crimson with a mug and pine with a hop cone, in turn. */
export function buildHallBanners(room: Room, wall: (nx: number, nz: number) => THREE.Group, yields: YieldBatch, taken: BannerSpot | null = null): void {
  bannerSpots(room).forEach((s, i) => {
    if (taken && s.x === taken.x && s.z === taken.z) return; // the wall calendar hangs here
    const side = s.nx < 0 ? 'left' : s.nx > 0 ? 'right' : 'front';
    const g = yields.chunk(wall(s.nx, s.nz), TAG[side]);
    g.position.set(s.x, 0, s.z);
    g.rotation.y = Math.atan2(-s.nx, -s.nz); // local +z = into the room
    banner(g, i % 2 === 0 ? 'crimson' : 'pine', i % 2 === 0);
  });
}

function banner(g: THREE.Group, cloth: PaletteName, mug: boolean): void {
  const rod = cyl(g, 0.025, 0.025, 0.74, 'walnut', 0, 0, 0, 6);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 2.0, 0.14);
  for (const s of [-1, 1]) slab(g, 0.06, 0.07, 0.07, 'gold', s * 0.38, 1.965, 0.14);
  slab(g, 0.58, 0.82, 0.03, cloth, 0, 1.17, 0.12);
  // The swallow tail: two points under the cloth, a gold hem along the sides.
  for (const s of [-1, 1]) {
    slab(g, 0.19, 0.12, 0.03, cloth, s * 0.195, 1.05, 0.12);
    slab(g, 0.04, 0.94, 0.012, 'gold', s * 0.255, 1.05, 0.138);
  }
  slab(g, 0.58, 0.04, 0.012, 'gold', 0, 1.9, 0.138);
  if (mug) {
    slab(g, 0.2, 0.22, 0.015, 'gold', -0.02, 1.42, 0.14);
    slab(g, 0.25, 0.07, 0.02, 'cream', -0.02, 1.62, 0.14);
    slab(g, 0.05, 0.13, 0.015, 'gold', 0.12, 1.46, 0.14);
  } else {
    disc(g, 0.12, 0.015, 'gold', 0, 1.53, 0.145, 8);
    disc(g, 0.085, 0.02, 'lime', 0, 1.42, 0.15, 6);
    for (const s of [-1, 1]) slab(g, 0.1, 0.05, 0.015, 'green', s * 0.1, 1.66, 0.145).rotation.z = s * 0.5;
  }
}
