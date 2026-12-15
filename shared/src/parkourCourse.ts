// D13 PARKOUR (IDEAS-14DEC J1): THE PRACTICE COURSE by the town park (the lakeside room, 18 x 12 cells, 1 unit = one 32 px cell). The pads
// stand on the lawn just EAST of the room (x > 18), outside the walk grid, so they never stand in the way of the strollers, the benches or
// the trees; the start and the finish touch the room's east edge and you step on and off at an exit cell inside the room. Pads are
// stacks of whole blocks (PK_BLOCK); a pad's feet height = level * PK_BLOCK. Data only; the rules are parkour.ts. Medal times (ms) are
// set from the test bot's clean run (parkour.test.ts): gold needs a tidy run, bronze is a first try.

export type ParkourPadKind = 'start' | 'step' | 'flag' | 'finish';

export interface ParkourPad {
  /** The middle of the pad's footprint (units). */
  x: number;
  z: number;
  /** Footprint in whole blocks (x, z). */
  nx: number;
  nz: number;
  /** How many blocks high: the feet stand at level * PK_BLOCK. */
  level: number;
  kind: ParkourPadKind;
}

export interface ParkourCourse {
  id: string;
  name: string;
  /** In course order: the start first, the finish last; every 'flag' must be touched before the finish counts. */
  pads: readonly ParkourPad[];
  /** Medal times (ms): at or under gold = gold, and so on. */
  medals: { gold: number; silver: number; bronze: number };
  /** Where you stand in the room to hop onto the start, and where you step down off the start and off the finish (units, room floor). */
  stand: { x: number; z: number };
  exitStart: { x: number; z: number };
  exitFinish: { x: number; z: number };
  /** The lawn kept free of scenery trees round the course (units). */
  clear: { x0: number; z0: number; x1: number; z1: number };
}

export const PARK_COURSE: ParkourCourse = {
  id: 'park_practice',
  name: 'Practice course',
  pads: [
    { x: 18.95, z: 1.5, nx: 1, nz: 1, level: 1, kind: 'start' },
    { x: 20.45, z: 1.3, nx: 1, nz: 1, level: 1, kind: 'step' },
    { x: 21.6, z: 1.9, nx: 1, nz: 1, level: 2, kind: 'step' },
    { x: 21.7, z: 3.8, nx: 2, nz: 2, level: 2, kind: 'flag' },
    { x: 20.2, z: 5.7, nx: 1, nz: 1, level: 1, kind: 'step' },
    { x: 21.4, z: 6.9, nx: 1, nz: 1, level: 2, kind: 'step' },
    { x: 20.1, z: 8.0, nx: 1, nz: 1, level: 3, kind: 'step' },
    { x: 21.5, z: 9.3, nx: 1, nz: 2, level: 2, kind: 'flag' },
    { x: 20.2, z: 10.6, nx: 1, nz: 1, level: 1, kind: 'step' },
    { x: 18.95, z: 9.0, nx: 1, nz: 1, level: 1, kind: 'finish' },
  ],
  // The tidy bot (tap-to-hop to every middle) takes about 6.8 s.
  medals: { gold: 8000, silver: 11000, bronze: 16000 },
  stand: { x: 17.5, z: 1.5 },
  exitStart: { x: 17.5, z: 1.5 },
  exitFinish: { x: 17.5, z: 9.6 },
  clear: { x0: 18.2, z0: 0.1, x1: 23.4, z1: 11.8 },
};
