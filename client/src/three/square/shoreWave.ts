// BIG-BEACH-1 (owner 18 Dec): one height-field waterline for a shore, a pure function of time and x, so the scene, the finds and
// later the big beach and the land share it. Display only: what lies on the beach and when stays shared/src/beach.ts (beachTide).
// Coordinates: x along the shore, z grows toward the sea; the water runs UP the sand toward smaller z. Time in seconds.

export interface ShoreShape {
  /** The calm water edge at x (the lowest the backwash goes). */
  rest(x: number): number;
  /** Seconds from one wave to the next. */
  periodS: number;
  /** Share of a wave spent rolling up the sand (the rest is the slow backwash). */
  riseShare: number;
  /** How far up the sand the biggest wave runs (world units). */
  maxRun: number;
  /** The smallest wave's share of maxRun. */
  minShare: number;
  /** Seconds for wet sand to dry to about a third. */
  dryS: number;
}

/** The town beach (beachScene3d): the edge matches its sand strip, the finds lie 0.8 to 2 up from it. */
export const TOWN_SHORE: ShoreShape = {
  rest: x => 6.12 + 0.13 * Math.sin(x * 1.6),
  periodS: 7.5,
  riseShare: 0.3,
  maxRun: 2.3,
  minShare: 0.36,
  dryS: 12,
};

/** A steady still shore for reduced motion: the line where the water stands and how far the sand looks wet. */
export const STILL_RUN = 0.3;
export const STILL_WET = 0.55;

const frac = (v: number) => v - Math.floor(v);
/** A stable 0..1 hash of a wave number (no Math.random: the same wave on every device and reload). */
export function waveHash(k: number): number {
  return frac(Math.sin(k * 127.1 + 311.7) * 43758.5453);
}

/** How late the wave front is at x, as a share of a period: the front comes in at a slight slant, never as a ruler line. */
export function waveLag(x: number): number {
  return 0.07 * Math.sin(x * 0.31 + 0.7) + 0.03 * Math.sin(x * 0.93 + 2.1);
}

/** Wave k's run-up share at x (minShare..1, a little uneven along the shore). */
export function waveSize(shape: ShoreShape, k: number, x: number): number {
  const h = waveHash(k);
  const base = shape.minShare + (1 - shape.minShare) * h * h * (3 - 2 * h);
  return Math.min(1, base * (1 + 0.08 * Math.sin(x * 0.45 + k * 1.7)));
}

/** Run-up profile over one wave: eases up fast, slides back slowly (0 = calm edge, 1 = the wave's high-water line). */
export function runUp(shape: ShoreShape, p: number): number {
  const rs = shape.riseShare;
  if (p < rs) {
    const u = 1 - p / rs;
    return 1 - u * u;
  }
  const q = (p - rs) / (1 - rs);
  return 0.5 * (1 + Math.cos(Math.PI * q));
}

export interface WaveAt {
  /** The wave number at x. */
  k: number;
  /** 0..1 through the wave. */
  p: number;
  /** True while the front rolls up. */
  rising: boolean;
  /** Where the water edge is now. */
  line: number;
  /** This wave's high-water line. */
  peak: number;
}

export function waveAt(shape: ShoreShape, t: number, x: number): WaveAt {
  const v = t / shape.periodS - waveLag(x);
  const k = Math.floor(v);
  const p = v - k;
  const rest = shape.rest(x);
  const run = shape.maxRun * waveSize(shape, k, x);
  return { k, p, rising: p < shape.riseShare, line: rest - run * runUp(shape, p), peak: rest - run };
}

/** The water edge at x and time t (the height field: every z above it is dry sand, below it is water). */
export function waterline(shape: ShoreShape, t: number, x: number): number {
  return waveAt(shape, t, x).line;
}

/** How wet the sand at (x, z) looks, 0 dry .. 1 just washed. It dries slowly after each wave draws back off it. */
export function wetness(shape: ShoreShape, t: number, x: number, z: number): number {
  const now = waveAt(shape, t, x);
  if (z >= now.line) return 1;
  let wet = 0;
  const rest = shape.rest(x);
  for (let j = 0; j < 5; j++) {
    const k = now.k - j;
    const run = shape.maxRun * waveSize(shape, k, x);
    const share = (rest - z) / run;
    if (share > 1) continue;
    // When this wave's backwash left z (or, for the wave now, when it will).
    const left = (k + waveLag(x) + shape.riseShare + (1 - shape.riseShare) * (Math.acos(2 * Math.max(0, share) - 1) / Math.PI)) * shape.periodS;
    if (left > t) continue;
    wet = Math.max(wet, Math.exp(-(t - left) / shape.dryS));
  }
  return wet;
}

export interface Landing {
  /** The wave that brings it. */
  k: number;
  /** The front picks it up at the calm edge (it rides in from here). */
  rideS: number;
  /** It reaches its spot and stays (the front runs on or stops). */
  landS: number;
  /** The backwash has drawn back off it: it rests on the sand. */
  restS: number;
}

/** The wave that washes a find up to (x, z): the first wave from `fromS` (plus `wait` waves) that runs at least that far up.
 *  A spot too high for any wave in the search is carried by the last wave checked and laid at its high-water mark time. */
export function findLanding(shape: ShoreShape, fromS: number, wait: number, x: number, z: number): Landing {
  const lag = waveLag(x);
  const k0 = Math.ceil(fromS / shape.periodS - lag) + wait;
  const rest = shape.rest(x);
  const need = Math.max(0, rest - z);
  const at = (k: number, share: number) => {
    const s = Math.min(1, Math.max(0, share));
    const start = (k + lag) * shape.periodS;
    const rs = shape.riseShare;
    return {
      k,
      rideS: start,
      landS: start + rs * (1 - Math.sqrt(1 - s)) * shape.periodS,
      restS: start + (rs + (1 - rs) * (Math.acos(2 * s - 1) / Math.PI)) * shape.periodS,
    };
  };
  for (let k = k0; k < k0 + 40; k++) {
    const run = shape.maxRun * waveSize(shape, k, x);
    if (run >= need) return at(k, need / run);
  }
  return at(k0 + 39, 1);
}

export type FindPhase = 'away' | 'riding' | 'washed' | 'resting';

/** Where a find is at time t: out at sea (not shown), riding the front in, just laid down under the backwash, or resting. */
export function findPhase(landing: Landing, t: number): FindPhase {
  if (t < landing.rideS) return 'away';
  if (t < landing.landS) return 'riding';
  if (t < landing.restS) return 'washed';
  return 'resting';
}
