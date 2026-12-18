// TAVERN CLUTTER 18 DEC (owner: "the tavern walls have items inside each other and the wall dressing is not logical"). Pure.
// The timber frame (world.ts framePiece) puts an iron candle SCONCE on every sixth post and a knee BRACE on every third, by the piece
// index alone, so a sconce could sit on a window's frame and a brace could cut through the suite door's lantern. This lists the wall
// things already there (windows, suite lanterns, inn doors, the front door's posts and lanterns) and answers whether a sconce or a brace
// fits at a post. World units (1 = one cell), x right, z down.
import { BUILD_CELL, doorX, doorY, innDoorSpots, wallPieces, type Room } from '@pixel-hotel/shared';
import { suiteLanternSpot } from '../doors3d.ts';

/** A thing on a wall: its centre on the wall line and its half width along it. */
export interface WallThing {
  x: number;
  z: number;
  half: number;
  kind: 'window' | 'lantern' | 'door';
}

/** Half the width of a window's frame (tavernWindows.ts / taproomWindow: 0.8 wide). */
const WINDOW_HALF = 0.4;
/** Half the width of a sconce's cup and of a lantern's cage, with a little air. */
const SCONCE_HALF = 0.12;
const LANTERN_HALF = 0.12;
/** The knee brace runs from the post (local -0.5) to about local +0.19: its middle and half length along the wall. */
export const BRACE_MID = -0.13;
export const BRACE_HALF = 0.33;

/** Everything on the room's walls the frame's sconces and braces must keep clear of. */
export function wallThings(room: Room): WallThing[] {
  const U = BUILD_CELL;
  const out: WallThing[] = [];
  for (const p of wallPieces(room)) {
    if (!p.window) continue;
    const x = p.side === 'left' ? p.c : p.side === 'right' ? p.c + 1 : p.c + 0.5;
    const z = p.side === 'back' ? p.r : p.side === 'front' ? p.r + 1 : p.r + 0.5;
    out.push({ x, z, half: WINDOW_HALF, kind: 'window' });
  }
  for (const d of innDoorSpots(room)) {
    const west = d.side === 'west';
    out.push({ x: (d.spot.x + (west ? 0 : d.spot.w / 2)) / U, z: (d.spot.y + (west ? d.spot.h / 2 : 0)) / U, half: (west ? d.spot.h : d.spot.w) / U / 2 + 0.15, kind: 'door' });
    if (d.id.includes('suite')) {
      const l = suiteLanternSpot(d);
      out.push({ x: l.x, z: l.z, half: LANTERN_HALF, kind: 'lantern' });
    }
  }
  // The front door: its opening with the posts (x +- 1.08) and the lanterns beside them (x +- 1.23).
  if (room.kind !== 'cellar') out.push({ x: doorX(room) / U, z: doorY(room) / U, half: 1.35, kind: 'door' });
  return out;
}

/** Distance along the wall between a point on the wall at (x, z) and a thing, or Infinity when the thing is on another wall line. */
function along(t: WallThing, x: number, z: number, nx: number): number {
  // A wall facing x (side walls, nx != 0) runs along z; a back or front wall runs along x. Same line = within a hair.
  if (nx !== 0) return Math.abs(t.x - x) < 0.05 ? Math.abs(t.z - z) : Infinity;
  return Math.abs(t.z - z) < 0.05 ? Math.abs(t.x - x) : Infinity;
}

/** The wall point (world) of a piece's local x (world.ts wallPiece: rotation atan2(-nx, -nz), local +x = world (-nz, nx)). */
export function wallPoint(x: number, z: number, nx: number, nz: number, localX: number): { x: number; z: number } {
  return { x: x - nz * localX, z: z + nx * localX };
}

/** True when a sconce on the post at local x -0.5 of the piece at (x, z) (normal nx, nz out of the room) keeps clear of every wall thing. */
export function sconceFits(things: readonly WallThing[], x: number, z: number, nx: number, nz: number): boolean {
  const p = wallPoint(x, z, nx, nz, -0.5);
  return things.every((t) => along(t, p.x, p.z, nx) >= t.half + SCONCE_HALF);
}

/** True when the knee brace of that post keeps clear of every lantern and door (windows on its own piece already drop it). */
export function braceFits(things: readonly WallThing[], x: number, z: number, nx: number, nz: number): boolean {
  const p = wallPoint(x, z, nx, nz, BRACE_MID);
  return things.every((t) => t.kind === 'window' || along(t, p.x, p.z, nx) >= t.half + BRACE_HALF);
}
