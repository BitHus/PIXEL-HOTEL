// L2e TOWN PARK slice 1 (docs/PLAN-TOWN-PARK.md): WHERE the park dressing of the lakeside goes, in cells (1 unit = one 32 px cell). Pure, no
// three.js: parkDress3d.ts draws it, parkPlan.test.ts checks it never stands in the way (benches, lamps and hedges stand OUTSIDE the walk
// area or the door, the gravel path lies on land, never on water, and leaves the trees free). Positions follow the lakeside room data
// (18 x 12 cells, the door at the bottom middle, LAKE_PIER, LAKE_TREES); the room never changes, so plain numbers are fine here.

import { benchSeats, PARK_SEAT_Y, parkBenches, type ParkBench, type ParkSeat, type ParkSpot } from '@pixel-hotel/shared';

// S2 ONLINE: the benches and seats live in shared/src/parkSeats.ts (the server holds them for the live 'park' space).
export { benchSeats, PARK_SEAT_Y };
export type { ParkBench, ParkSeat, ParkSpot };

/** S2: a spot where a strolling townsfolk stops to look round (on land, walkable), and what it looks at. */
export interface ParkStop extends ParkSpot {
  look: ParkSpot;
}

export interface ParkPlan {
  /** The gate's middle on the south edge and the gap between its posts. */
  gate: { x: number; z: number; gap: number };
  /** Hedge runs: from (x0, z0) to (x1, z1), straight. */
  hedges: { x0: number; z0: number; x1: number; z1: number }[];
  benches: ParkBench[];
  lamps: ParkSpot[];
  /** The gravel path from the gate to the pier's shore end: a line of points. */
  path: ParkSpot[];
  pathWidth: number;
  /** Flower spots (look only, tiny, on the edge strips). */
  flowers: ParkSpot[];
  /** S2: two seats per bench, in bench order. */
  seats: ParkSeat[];
  /** S2: where strollers stop: by the pier and on the grass (first two = the pier). */
  stops: ParkStop[];
  /** S2: the gate's middle on the floor (last row) and the point on the road beyond it where townsfolk come from and go to. */
  gateIn: ParkSpot;
  outside: ParkSpot;
}

/** The plan for a lakeside room of w x h cells with its door middle at doorX (cells). */
export function parkPlan(w: number, h: number, doorX: number): ParkPlan {
  const south = h + 0.42;
  const gap = 2.3;
  const g0 = doorX - gap / 2 - 0.35;
  const g1 = doorX + gap / 2 + 0.35;
  const hedges = [
    // South edge, left and right of the gate, with room for two benches.
    { x0: 0.2, z0: south, x1: 3.7, z1: south },
    { x0: 6.3, z0: south, x1: g0, z1: south },
    { x0: g1, z0: south, x1: 13.2, z1: south },
    { x0: 15.8, z0: south, x1: w - 0.2, z1: south },
    // The lower half of the west and east edges frames the entrance.
    { x0: -0.42, z0: h * 0.55, x1: -0.42, z1: h + 0.2 },
    { x0: w + 0.42, z0: h * 0.55, x1: w + 0.42, z1: h + 0.2 },
  ];
  const benches: ParkBench[] = parkBenches(w, h);
  const lamps: ParkSpot[] = [
    { x: 3.95, z: south + 0.1 },
    { x: 15.5, z: south + 0.1 },
    { x: 7.6, z: -0.6 },
    { x: 16.6, z: -0.6 },
    { x: -0.65, z: 2.4 },
    { x: w + 0.6, z: 4.5 },
  ];
  const path: ParkSpot[] = [
    { x: doorX, z: h + 2.4 },
    { x: doorX, z: h - 1.4 },
    { x: doorX - 1.1, z: h - 2.8 },
    { x: doorX - 2.0, z: h - 4.6 },
    { x: doorX - 2.8, z: h - 5.8 },
    { x: doorX - 3.4, z: h - 6.5 },
  ];
  const flowers: ParkSpot[] = [];
  for (const r of hedges.slice(0, 4)) {
    for (let x = r.x0 + 0.25; x < r.x1 - 0.2; x += 0.42) flowers.push({ x, z: h - 0.2 - ((x * 7.3) % 1) * 0.18 });
  }
  const pond = { x: 12, z: 4 };
  const stops: ParkStop[] = [
    { x: 8.5, z: 5.5, look: { x: 9.5, z: 3.2 } },
    { x: 10.4, z: 5.5, look: { x: 13, z: 3.5 } },
    { x: 3.5, z: 9.5, look: pond },
    { x: 14.5, z: 8.5, look: pond },
    { x: 2.5, z: 4.5, look: pond },
    { x: 16.5, z: 6.5, look: pond },
    { x: 11.5, z: 9.5, look: pond },
  ];
  const seats = benches.flatMap((b, i) => benchSeats(b, i));
  return { gate: { x: doorX, z: h + 0.15, gap }, hedges, benches, lamps, path, pathWidth: 0.95, flowers, seats, stops, gateIn: { x: doorX, z: h - 0.5 }, outside: { x: doorX, z: h + 2.2 } };
}
