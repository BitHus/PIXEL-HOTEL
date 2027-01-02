// HOW SMALL THINGS WALK (2 Jan, owner: 'the legs go super fast while the body moves slowly'). Steps come from the DISTANCE walked, never from the
// clock: a foot that stands stays where it is on the floor. Real insects walk in tripods (spiders in two sets of four), take longer steps when they
// run, and at speed have a foot on the floor for a shorter part of the step. Pure.

/** The share of a slow step that a foot stands. */
export const WALK_DUTY = 0.6;
/** More steps per second than this read as a blur on a phone: from here on the steps get longer. */
export const STEPS_MAX_HZ = 4.5;

const TAU = Math.PI * 2;
export const smooth = (k: number): number => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};

export interface Steps {
  /** How far the body goes in one whole step of a leg. */
  stride: number;
  /** The share of it that the foot stands. */
  duty: number;
}

/** The steps at a pace (units per s), for a foot that swings `swing` units from back to front. */
export function stepsAt(pace: number, swing: number, maxHz = STEPS_MAX_HZ): Steps {
  const slow = swing / WALK_DUTY;
  const stride = Math.max(slow, pace / maxHz);
  return { stride, duty: swing / stride };
}

/** A foot at `phase` (whole steps): z = -0.5 (back) .. 0.5 (front) of its swing, up = 0..1 off the floor. */
export function footAt(phase: number, duty: number): { z: number; up: number } {
  const u = phase - Math.floor(phase);
  if (u < duty) return { z: 0.5 - u / duty, up: 0 };
  const k = (u - duty) / (1 - duty);
  return { z: smooth(k) - 0.5, up: Math.sin(Math.PI * k) };
}

/** A body's walk: give it the distance it went; it keeps the phase, the eased pace and how much it walks (0 = stands, 1 = walks). */
export class Walk {
  phase = 0;
  go = 0;
  pace = 0;
  duty = WALK_DUTY;
  constructor(private readonly swing: number, private readonly maxHz = STEPS_MAX_HZ) {}

  step(dist: number, dt: number): void {
    if (dt <= 0) return;
    const v = dist / dt;
    this.pace += (v - this.pace) * (1 - Math.exp(-dt * 12));
    const s = stepsAt(this.pace, this.swing, this.maxHz);
    this.duty = s.duty;
    this.phase += dist / s.stride;
    this.go += ((v > 0.01 ? 1 : 0) - this.go) * (1 - Math.exp(-dt * 16));
  }
}

/** The legs of a crab drawn by the herd (radians): `dist` = how far it ran so far. */
export const crabLegs = (dist: number): number => Math.sin((dist / CRAB_STRIDE) * TAU) * 0.7;
export const CRAB_STRIDE = 0.55;
