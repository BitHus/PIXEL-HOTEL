// THE STEP (24 Dec, pure): the legs of a walking doll from the distance walked, so the standing foot lies STILL on the floor. A doll leg is a
// thigh and a shin with the boot fixed to it (no ankle): the boot lands on its heel, rolls flat and leaves over its toe. The boot's roll and the
// hip's way over it are chosen; the knee, the thigh and the HEIGHT of the hips follow from them (no solving, nothing dips into the floor).
// The dolls are small and quick (the own one walks 4 cells per s on legs of a third of a cell): a step is a hop, only one foot stands at a time.
import { BLOCKY } from './blocky/proportions.ts';

const HIP = BLOCKY.hipY - 0.02;
const THIGH = HIP * 0.47;
const SHIN = HIP - THIGH;
/** The boot's sole in front of and behind the shin's middle. */
const TOE = 0.172;
const HEEL = 0.087;
/** Where the hips are over the standing boot when it lands and when it leaves (cells; + = past it). */
const LAND = -0.17;
const LEAVE = 0.13;
/** How far the boot is tipped when it lands (toe up) and leaves (heel up). */
const TIP_LAND = 0.4;
const TIP_LEAVE = 0.4;

/** World px per full cycle (two steps) at the speed `v` (px per s): a slow guest takes smaller steps, the own walk STRIDE_PX. */
export const STRIDE_PX = 40;
export const strideOf = (v: number): number => Math.min(STRIDE_PX, Math.max(22, 11 + v * 0.2266));
/** The phase at which the left foot stands right under the hips: a walk starts here, so no foot has to slide first. */
export const stepOff = (stride: number, size = 1): number => (Math.PI * 2 * -LAND * size) / stride;

export interface Legs {
  thighL: number;
  shinL: number;
  thighR: number;
  shinR: number;
  /** Hip height from rest. */
  hipY: number;
}

const smooth = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** The standing leg at share u of its stand: the boot rolls over heel or toe edge, the rest follows. `a` = the size of the step. */
function stand(u: number, a: number): { thigh: number; shin: number; hip: number } {
  const x = (LAND + (LEAVE - LAND) * u) * a;
  const tip = (TIP_LEAVE * smooth(0.55, 1, u) - TIP_LAND * (1 - smooth(0, 0.5, u))) * a;
  const edge = tip > 0 ? TOE : -HEEL;
  const kneeZ = edge - edge * Math.cos(tip) + SHIN * Math.sin(tip);
  const kneeY = edge * Math.sin(tip) + SHIN * Math.cos(tip);
  const reach = Math.max(-0.95, Math.min(0.95, (kneeZ - x) / THIGH));
  const thigh = -Math.asin(reach);
  return { thigh, shin: Math.max(0, tip - thigh), hip: kneeY + THIGH * Math.cos(thigh) - HIP };
}

/** A smooth line through [place, value] points: it leaves the first and reaches the last with the given slopes and never overshoots between. */
function through(keys: readonly (readonly [number, number])[], x: number, from: number, to: number): number {
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1]![0]) i++;
  const [x0, y0] = keys[i]!;
  const [x1, y1] = keys[i + 1]!;
  const slope = (k: number): number => {
    const [p, q, r] = [keys[k - 1], keys[k]!, keys[k + 1]];
    if (!p) return from;
    if (!r) return to;
    const [l, m] = [(q[1] - p[1]) / (q[0] - p[0]), (r[1] - q[1]) / (r[0] - q[0])];
    return l * m <= 0 ? 0 : (2 * l * m) / (l + m);
  };
  const w = x1 - x0;
  const k = Math.min(1, Math.max(0, (x - x0) / w));
  const [k2, k3] = [k * k, k * k * k];
  return y0 * (2 * k3 - 3 * k2 + 1) + slope(i) * w * (k3 - 2 * k2 + k) + y1 * (3 * k2 - 2 * k3) + slope(i + 1) * w * (k3 - k2);
}

/** Both legs at `phase` (radians, one cycle = 2 pi) for steps of `stride` cells; `size` under 1 = small steps under a long hem. */
export function strideLegs(phase: number, stride: number, size = 1): Legs {
  const c = phase / (Math.PI * 2);
  const at = c - Math.floor(c);
  // The share of the cycle one foot stands: exactly the way the hips go over it.
  const d = Math.min(0.46, ((LEAVE - LAND) * size) / stride);
  // Landing and leaving, and how fast everything moves there: the foot comes down already going back with the floor.
  const E = 0.04;
  const [land, land2, leave2, leave] = [stand(0, size), stand(E, size), stand(1 - E, size), stand(1, size)];
  const rate = (a: number, b: number): number => (b - a) / (E * d);
  const tipOf = (l: { thigh: number; shin: number }): number => l.thigh + l.shin;
  // Small steps still lift the boots clear of the floor.
  const lift = Math.sqrt(size);
  const leg = (p: number): { thigh: number; shin: number } => {
    if (p < d) return stand(p / d, size);
    // Through the air: the knee comes up quickly and the toe tips up first (else it drags), stays just high enough while the other foot stands, reaches out to land.
    const mid = d + (0.5 - d) * 0.45;
    const thigh = through([[d, leave.thigh], [mid, -0.68 * lift], [0.5, -0.84 * lift], [0.5 + d * 0.6, -0.78 * lift], [0.5 + d, -0.6 * lift], [0.93, land.thigh - 0.22 * lift], [1, land.thigh]], p, rate(leave2.thigh, leave.thigh), rate(land.thigh, land2.thigh));
    const tip = through([[d, tipOf(leave)], [d + (0.5 - d) * 0.2, -0.1 * size], [0.5, 0.08 * size], [0.5 + d, -0.02 * size], [0.93, tipOf(land) * 0.95], [1, tipOf(land)]], p, 0, 0);
    return { thigh, shin: Math.max(0, tip - thigh) };
  };
  const half = at < 0.5 ? at : at - 0.5;
  const hipY = half < d ? stand(half / d, size).hip : through([[d, leave.hip], [d + (0.5 - d) * 0.35, leave.hip + 0.014 * size], [0.5, land.hip]], half, rate(leave2.hip, leave.hip), 0);
  const L = leg(at);
  const R = leg((at + 0.5) % 1);
  return { thighL: L.thigh, shinL: L.shin, thighR: R.thigh, shinR: R.shin, hipY };
}

/** How much lower the hips are when they are `z` in front of (+) or behind (-) a boot that stands flat: the thigh leans, the shin stays upright. */
export const flatHip = (z: number): number => THIGH * (Math.cos(Math.asin(Math.max(-0.95, Math.min(0.95, z / THIGH)))) - 1);

/** The leg between hips `hipY` off their height, `z` in front of (+) or behind (-) the boot, and a boot that stays on its spot (`up` = lifted
 *  off it). Flat if it can; else up on the toe (the knee folds forward, or the foot is left behind) or on the heel (it is far in front). */
export function plantLegs(hipY: number, z: number, up = 0): { thigh: number; shin: number } {
  const h = HIP + hipY - up;
  /** How much too far the knee is from the hips for a thigh, with the boot tipped by `tip`. */
  const at = (tip: number): { off: number; thigh: number } => {
    const edge = tip > 0 ? TOE : -HEEL;
    const dz = edge - edge * Math.cos(tip) + SHIN * Math.sin(tip) - z;
    const dy = h - edge * Math.sin(tip) - SHIN * Math.cos(tip);
    return { off: Math.hypot(dz, dy) - THIGH, thigh: -Math.atan2(dz, dy) };
  };
  const flat = at(0);
  let tip = 0;
  if (Math.abs(flat.off) > 1e-4) {
    const way = flat.off < 0 || z > 0 ? 1 : -1;
    // March to where it fits, then halve; if it never fits, the nearest.
    let best = Math.abs(flat.off);
    for (let q = 0.05; q <= 1.5; q += 0.05) {
      const off = at(q * way).off;
      if (Math.sign(off) !== Math.sign(flat.off)) {
        let [a, b] = [q - 0.05, q];
        for (let i = 0; i < 9; i++) {
          const m = (a + b) / 2;
          if (Math.sign(at(m * way).off) === Math.sign(flat.off)) a = m;
          else b = m;
        }
        tip = ((a + b) / 2) * way;
        break;
      }
      if (Math.abs(off) < best) [best, tip] = [Math.abs(off), q * way];
    }
  }
  const { thigh } = at(tip);
  return { thigh, shin: Math.max(0, tip - thigh) };
}

/** How far the legs push a skirt out in front (+) and behind (-) of the hips, about where its hem hangs. A raised knee pushes
 * higher up, where the skirt is narrower, so it counts for more. */
export function hemPush(l: { thigh: number; shin: number }, r: { thigh: number; shin: number }): { front: number; back: number } {
  const at = (q: { thigh: number; shin: number }): number => -THIGH * Math.sin(q.thigh) - SHIN * 0.6 * Math.sin(q.thigh + q.shin);
  const [a, b] = [at(l), at(r)];
  return { front: Math.max(0, a, b, -THIGH * 1.4 * Math.sin(Math.min(l.thigh, r.thigh))), back: Math.min(0, a, b) };
}
