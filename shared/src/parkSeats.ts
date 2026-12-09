// L2e TOWN PARK S2: the park benches and their seats, in CELLS (1 unit = one BUILD_CELL), as pure data both sides use: the client draws
// and sits on them (client/src/three/outdoors/parkPlan.ts, parkLife3d.ts) and the server holds them for the live 'park' space (S2
// ONLINE: net/liveSpace.ts parkLiveSeats). The benches stand OUTSIDE the walk area (a sitter steps off the floor cell in front onto the
// seat). Positions follow the lakeside room (18 x 12 cells, door at the bottom middle); the room never changes.
import { BUILD_CELL } from './config.ts';
import type { Facing, Point } from './types.ts';

export interface ParkSpot {
  x: number;
  z: number;
}

export interface ParkBench {
  x: number;
  z: number;
  /** Yaw (radians): 0 = the seat faces +z (south, toward the camera side), PI = faces north. */
  yaw: number;
}

/** One place to sit on a bench (two per bench): the seat (units, outside the walk area), the way the sitter faces and the floor cell
 * centre in front of it where a walker steps off the floor onto the seat (always a walkable land cell, tested). */
export interface ParkSeat {
  bench: number;
  x: number;
  z: number;
  yaw: number;
  stand: ParkSpot;
}

/** The seat top of a park bench (units above the grass): parkDress3d's slats end at 0.44. */
export const PARK_SEAT_Y = 0.44;

/** The five benches of a lakeside room of w x h cells: two by the south hedge, two on the north edge, one on the west edge. */
export function parkBenches(_w: number, h: number): ParkBench[] {
  const south = h + 0.42;
  return [
    { x: 5.0, z: south + 0.05, yaw: Math.PI },
    { x: 14.5, z: south + 0.05, yaw: Math.PI },
    { x: 9.5, z: -0.55, yaw: 0 },
    { x: 14.0, z: -0.55, yaw: 0 },
    { x: -0.6, z: 4.6, yaw: Math.PI / 2 },
  ];
}

/** Two seats on a bench: 0.3 units either side of its middle, a little forward of the back; the stand cell is the floor cell in front. */
export function benchSeats(b: ParkBench, bench: number): ParkSeat[] {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  return [-0.3, 0.3].map((dx) => {
    const dz = 0.04;
    // three.js yaw about +y: local (dx, dz) -> world (dx cos + dz sin, -dx sin + dz cos).
    const x = b.x + dx * c + dz * s;
    const z = b.z - dx * s + dz * c;
    const fx = x + s * 0.95;
    const fz = z + c * 0.95;
    return { bench, x, z, yaw: b.yaw, stand: { x: Math.floor(fx) + 0.5, z: Math.floor(fz) + 0.5 } };
  });
}

/** Every seat of the park, in bench order (index = the live seat index). */
export function parkSeats(w: number, h: number): ParkSeat[] {
  return parkBenches(w, h).flatMap((b, i) => benchSeats(b, i));
}

/** The game facing of a bench yaw (0 = down, PI = up, PI/2 = right, -PI/2 = left). */
export function yawFacing(yaw: number): Facing {
  const s = Math.round(Math.sin(yaw));
  const c = Math.round(Math.cos(yaw));
  if (s > 0) return 'right';
  if (s < 0) return 'left';
  return c >= 0 ? 'down' : 'up';
}

/** A seat in world px (the live space's units): the seat spot, its stand point, facing and yaw. */
export interface ParkSeatPx {
  x: number;
  y: number;
  facing: Facing;
  yaw: number;
  stand: Point;
}

export function parkSeatPx(s: ParkSeat): ParkSeatPx {
  return { x: s.x * BUILD_CELL, y: s.z * BUILD_CELL, facing: yawFacing(s.yaw), yaw: s.yaw, stand: { x: s.stand.x * BUILD_CELL, y: s.stand.z * BUILD_CELL } };
}
