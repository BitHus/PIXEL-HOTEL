// SOUTH BEACH, the lie of the drawn land (pure, no scene): ground height under the feet and under the sea, where the water's edge is at each
// tide, and the shore shape the waves run on. Asks shared/src/southBeach.ts, so the picture and the walk rule always agree.
import { beachBarDist, beachCell, beachCoast, beachHeight, beachIsland, beachNorth, beachSandHeight, SOUTH_BEACH } from '@pixel-hotel/shared';
import type { ShoreShape } from '../square/shoreWave.ts';

/** The drawn ground reaches this far past the room (cells): west and east, north, south. */
export const PAD = { x: 20, n: 16, s: 26 } as const;
/** The sea's surface at high and at low water, and the sea floor (world y; the walked sand is 0). */
export const SEA_HIGH = -0.12;
export const SEA_LOWEST = -0.5;
export const SEA_FLOOR = -2.2;
/** How steep the sand goes down into the sea. */
export const SLOPE = 0.3;
/** The crest of the bar to the cave: under water at high tide, dry at low. */
const BAR_Y = -0.3;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const seaY = (level: number): number => SEA_LOWEST + (SEA_HIGH - SEA_LOWEST) * level;
/** How many cells past the high coast line the calm water starts, at a tide level. */
const edgeOut = (level: number): number => -seaY(level) / SLOPE;

/** Height of the drawn ground (cells). */
export function groundY(x: number, z: number): number {
  const d = z - beachCoast(x);
  let y: number;
  if (d > 0) y = Math.max(SEA_FLOOR, -SLOPE * d);
  else {
    const n = beachNorth(x) - z;
    const gate = smooth(2.2, 6, Math.abs(x - SOUTH_BEACH.arrival.x));
    y = Math.max(beachSandHeight(x, z), n > 0 ? smooth(0, 8, n) * gate * (1.7 + 0.5 * Math.sin(x * 0.35)) : 0);
  }
  const isle = beachIsland(x, z);
  if (isle < 1.3) y = Math.max(y, SEA_FLOOR + (0 - SEA_FLOOR) * smooth(1.25, 0.86, isle));
  const bar = beachBarDist(x, z);
  if (bar < 2.6) y = Math.max(y, SEA_FLOOR + (BAR_Y - SEA_FLOOR) * smooth(2.5, 1.1, bar));
  return y;
}
/** Where the avatar's feet are: the lighthouse and the dunes, the sand of the bar, the flat decks. */
export function feetY(x: number, z: number): number {
  const h = beachHeight(x, z);
  if (h > 0) return h;
  const k = beachCell(Math.floor(x), Math.floor(z));
  return k === 'bar' || k === 'cave' ? Math.min(0, groundY(x, z)) : 0;
}

/** The rolling shore; `level()` is the tide now (1 = high). The finds always use high water: they were laid down there. */
export const beachShore = (level: () => number): ShoreShape => ({
  rest: (x) => beachCoast(x) + edgeOut(level()) + 0.1 * Math.sin(x * 1.3),
  periodS: 7.5,
  riseShare: 0.3,
  maxRun: 2.2,
  minShare: 0.36,
  dryS: 12,
});
export const HIGH_SHORE = beachShore(() => 1);
