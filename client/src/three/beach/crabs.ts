// SOUTH BEACH crabs: they dash sideways along the wet sand, run from your feet like the gulls do, and dig in when they cannot get away. Pure; look only.
import { beachCoast } from '@pixel-hotel/shared';

export const CRABS = [[28.5, 21.6], [56, 21.4], [64.2, 23.2]] as const;
/** The timed dash to each side of home (cells). */
export const CRAB_SWAY = 1.1;
/** You this near (cells) = it runs; this far off = it wanders home. */
export const CRAB_SCARE = 2.1;
export const CRAB_CALM = 3.6;
/** How far it runs from home, and how fast (cells a second; you walk 4). */
export const CRAB_ROOM = 3;
const DASH = 4.8;
const HOME = 0.7;

/** Along the wet edge: never out in the sea where the shore bends in. */
export const crabZ = (x: number, z: number): number => Math.min(z, beachCoast(x) - 0.25);

export interface Crab {
  /** How far along the beach it has run (cells). */
  run: number;
  /** 0 = on the sand .. 1 = dug in. */
  hide: number;
}

/** One frame of the crab whose own dash has it at (x, z); it runs along x only, sideways as crabs do. */
export function stepCrab(c: Crab, x: number, z: number, me: { x: number; z: number }, dt: number): Crab {
  const dx = x + c.run - me.x;
  const d = Math.hypot(dx, z - me.z);
  let run = c.run;
  if (d < CRAB_SCARE) run = Math.max(-CRAB_ROOM, Math.min(CRAB_ROOM, run + (dx < 0 ? -1 : 1) * DASH * dt));
  else if (d > CRAB_CALM) run -= Math.sign(run) * Math.min(Math.abs(run), HOME * dt);
  const stuck = d < 1.1 || (d < CRAB_SCARE && Math.abs(run) === CRAB_ROOM);
  return { run, hide: c.hide + ((stuck ? 1 : 0) - c.hide) * Math.min(1, dt * (stuck ? 9 : 2)) };
}
