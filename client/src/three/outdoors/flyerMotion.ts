// HOW THE LITTLE FLYERS FLY (2 Jan, owner: 'the movement does not look like the real insect'). Pure functions of the time, so the town, the woods, the
// farm and the land all use the same flight:
//  - butterfly: bursts of wing beats that lift it and short glides that let it sink, a wandering line, and now and then it sits by the flowers and
//    slowly opens and shuts its wings;
//  - dragonfly: hangs still, turns, darts to its next spot in a straight line; the front and back wings beat against each other;
//  - firefly: a slow J: it sinks, swings up and lights up on the way up, then goes dark and drifts on.
import { smooth } from '../fx/insectGait.ts';

const TAU = Math.PI * 2;
const frac = (x: number): number => x - Math.floor(x);
/** Stable 0..1 of a whole number and a flyer. */
const pick = (n: number, phase: number, salt: number): number => frac(Math.sin(n * 127.1 + phase * 311.7 + salt * 74.7) * 43758.5453);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const turn = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export interface FlyerPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Both tips up (+) or down (-), radians; `hind` = the back pair of a dragonfly (the same as `flap` for a butterfly). */
  flap: number;
  hind: number;
}
type Spot = { x: number; y: number; z: number };

/** A butterfly's outing: in the air, then a rest (s). */
export const OUTING_S = 16;
export const SIT_S = 4;
const FLY_S = OUTING_S - SIT_S;
/** Wing beats per second (a real one does about ten; five can still be seen). */
const BEATS = 5;

/** The line of outing `n`, `u` seconds after take-off, from its flower: 0 at both ends. */
function wander(n: number, u: number, phase: number, range: number): { x: number; z: number; up: number; e: number } {
  const e = smooth(Math.min(u, FLY_S - u) / 2.8);
  // A loose round over the flowers, the other way about each time, with the small swerves of its flutter on it.
  const a = u * 0.55 * (n % 2 ? -1 : 1) + n * 2.4 + phase;
  const r = range * (0.78 + 0.2 * Math.sin(u * 0.8 + n));
  return {
    e,
    x: e * (Math.sin(a) * r + Math.sin(u * 2.9 + phase) * 0.13 + Math.sin(u * 5.3 + n) * 0.04),
    z: e * (Math.cos(a) * r * 0.8 + Math.cos(u * 2.5 + n) * 0.13 + Math.sin(u * 4.7 + phase) * 0.04),
    up: Math.sin(u * 1.1 + phase) * 0.16 + Math.sin(u * 2.7 + n) * 0.13,
  };
}

function butterfly(t: number, phase: number, flower: Spot, range: number, perch: number): FlyerPose {
  // Each has its own place to sit: two of one patch never sit in each other.
  const home = { x: flower.x + Math.sin(phase * 5) * 0.3, y: flower.y, z: flower.z + Math.cos(phase * 5) * 0.3 };
  const tt = t + frac(phase * 0.37) * OUTING_S;
  const n = Math.floor(tt / OUTING_S);
  const u = tt - n * OUTING_S;
  const heading = (m: number, at: number): number => {
    const a = wander(m, at - 0.3, phase, range); // where it is heading, not every wobble
    const b = wander(m, at + 0.3, phase, range);
    return Math.atan2(b.x - a.x, b.z - a.z);
  };
  const height = (at: number): number => {
    const w = wander(n, at, phase, range);
    return perch + (home.y - perch + w.up) * w.e;
  };
  if (u >= FLY_S) {
    // It sits: shut above its back, slowly open, slowly shut; it turns a little before it goes.
    const r = u - FLY_S;
    return { x: home.x, y: perch, z: home.z, yaw: turn(heading(n, FLY_S - 0.3), heading(n + 1, 0.3), smooth((r - SIT_S * 0.4) / (SIT_S * 0.5))), flap: 0.85 + 0.5 * Math.cos((r / SIT_S) * TAU * 2), hind: 0 };
  }
  const w = wander(n, u, phase, range);
  const rise = (height(Math.min(FLY_S, u + 0.08)) - height(Math.max(0, u - 0.08))) / 0.16;
  const beats = smooth((rise + 0.3) / 0.35);
  const beat = tau(t * BEATS + phase);
  const air = smooth(Math.min(u, FLY_S - u) / 0.35);
  const flap = mix(1.35, mix(0.3, 0.3 + 0.9 * Math.sin(beat), beats), air);
  return { x: home.x + w.x, y: height(u) + 0.03 * beats * air * Math.cos(beat), z: home.z + w.z, yaw: heading(n, Math.min(FLY_S - 0.3, Math.max(0.3, u))), flap, hind: flap };
}
const tau = (k: number): number => frac(k) * TAU;

/** A dragonfly stays at one spot this long, and a dart takes this much of it (s). */
export const HOVER_S = 2.4;
export const DART_S = 0.6;

function dragonfly(t: number, phase: number, home: Spot, range: number): FlyerPose {
  const tt = t + frac(phase * 0.37) * HOVER_S * 3;
  const n = Math.floor(tt / HOVER_S);
  const u = tt - n * HOVER_S;
  const spot = (m: number): { x: number; y: number; z: number } => {
    // Each next spot lies well round the home, so it never darts on the spot.
    const a = m * 2.2 + pick(m, phase, 1) * 1.2 + phase;
    const r = range * (0.45 + 0.5 * pick(m, phase, 2));
    return { x: Math.sin(a) * r, y: (pick(m, phase, 3) - 0.5) * 0.3, z: Math.cos(a) * r * 0.8 };
  };
  const [from, at, next] = [spot(n - 1), spot(n), spot(n + 1)];
  const k = smooth(u / DART_S);
  const ahead = Math.atan2(at.x - from.x, at.z - from.z);
  const then = Math.atan2(next.x - at.x, next.z - at.z);
  const hang = smooth((u - DART_S) / 0.3);
  const beat = tau(t * 9 + phase);
  return {
    x: home.x + mix(from.x, at.x, k) + Math.sin(t * 3.1 + phase) * 0.02 * hang,
    y: home.y + mix(from.y, at.y, k) + Math.sin(t * 2.3 + phase) * 0.025 * hang,
    z: home.z + mix(from.z, at.z, k),
    yaw: turn(ahead, then, smooth((u - (HOVER_S - 0.45)) / 0.4)),
    flap: 0.06 + 0.34 * Math.sin(beat),
    hind: 0.06 - 0.34 * Math.sin(beat),
  };
}

/** A flyer at time t round its home. `perch` = the height it sits at (butterflies). */
export function flyerPose(t: number, phase: number, home: Spot, range: number, kind: 'butterfly' | 'dragonfly' = 'butterfly', perch = 0.05): FlyerPose {
  return kind === 'dragonfly' ? dragonfly(t, phase, home, range) : butterfly(t, phase, home, range, perch);
}

/** One J of a firefly (s). */
export const GLOW_S = 4.6;

/** A firefly's offset from its spot and its glow (the scale of its dot) at time t. */
export function fireflyPose(t: number, ph: number): { dx: number; dy: number; dz: number; glow: number } {
  const pace = GLOW_S * (0.9 + 0.2 * frac(ph * 0.71)); // never all at once
  const u = frac(t / pace + ph * 0.317);
  // Sinks (0 - 0.3), swings up lit (0.3 - 0.62), levels out dark.
  const j = u < 0.3 ? -smooth(u / 0.3) : u < 0.62 ? mix(-1, 0.75, smooth((u - 0.3) / 0.32)) : 0.75 * (1 - smooth((u - 0.62) / 0.38));
  const flash = smooth((u - 0.3) / 0.07) * (1 - smooth((u - 0.52) / 0.2));
  const a = t * 0.23 + ph;
  return { dx: Math.sin(a) * 0.7, dy: 0.55 + Math.sin(t * 0.31 + ph) * 0.14 + j * 0.24, dz: Math.cos(a * 0.83 + ph) * 0.7, glow: 0.22 + 0.9 * flash };
}
