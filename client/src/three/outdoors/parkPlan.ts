// L2e TOWN PARK slice 1 (docs/PLAN-TOWN-PARK.md): WHERE the park dressing of the lakeside goes, in cells (1 unit = one 32 px cell). Pure, no
// three.js: parkDress3d.ts draws it, parkPlan.test.ts checks it never stands in the way (benches, lamps and hedges stand OUTSIDE the walk
// area or the door, the gravel path lies on land, never on water, and leaves the trees free). Positions follow the lakeside room data
// (18 x 12 cells, the door at the bottom middle, LAKE_PIER, LAKE_TREES); the room never changes, so plain numbers are fine here.

export interface ParkBench {
  x: number;
  z: number;
  /** Yaw (radians): 0 = the seat faces +z (south, toward the camera side), PI = faces north. */
  yaw: number;
}

export interface ParkSpot {
  x: number;
  z: number;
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
  const benches: ParkBench[] = [
    { x: 5.0, z: south + 0.05, yaw: Math.PI },
    { x: 14.5, z: south + 0.05, yaw: Math.PI },
    { x: 9.5, z: -0.55, yaw: 0 },
    { x: 14.0, z: -0.55, yaw: 0 },
    { x: -0.6, z: 4.6, yaw: Math.PI / 2 },
  ];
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
  return { gate: { x: doorX, z: h + 0.15, gap }, hedges, benches, lamps, path, pathWidth: 0.95, flowers };
}
