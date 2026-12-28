// L2e TOWN PARK slice 2, the LOOK part (docs/PLAN-TOWN-PARK.md S2): what the park's townsfolk do next and where the ducks swim. Pure (no
// three.js, no clock, no Math.random): parkLife3d.ts walks the dolls and moves the ducks with it, parkLife.test.ts checks it. Look only:
// nothing here touches the save or a rule (the lakeside's fishing, trees and gate are unchanged).
import { isPierCell, isWater, isWaterCell, PARK_RESTS, WOODS, type ParkSeat } from '@pixel-hotel/shared';

/** How many townsfolk stroll the park at once. */
export const PARK_FOLK = 3;
/** Their walking speed range (world px per second; guests walk 72, a park stroll is slower). */
export const PARK_FOLK_SPEED: readonly [number, number] = [40, 52];

export type ParkLegKind = 'pier' | 'bench' | 'stroll' | 'fire' | 'out';
/** The townsperson who likes the campfire: it goes to sit there instead of on the pier. */
export const PARK_FIRE_WHO = 2;
/** The seats on the logs that look at the campfire. */
export const FIRE_SEATS: readonly ParkSeat[] = PARK_RESTS.filter((r) => {
  const [x, z] = [WOODS.fire.x - r.x, WOODS.fire.y - r.z];
  const d = Math.hypot(x, z);
  return r.kind === 'log' && d < 4.5 && (Math.sin(r.yaw) * x + Math.cos(r.yaw) * z) / d > 0.8;
}).flatMap((r) => r.seats);

/** One leg of a townsfolk's visit: where to go next, how long to stay there (ms) and a free number for the pick (seat, stop). */
export interface ParkLeg {
  kind: ParkLegKind;
  wait: number;
  k: number;
}

/** How long each kind of stay lasts (ms, from .. to). 'out' = gone through the gate, out of sight, before coming back. */
export const PARK_WAITS: Record<ParkLegKind, readonly [number, number]> = {
  pier: [6_000, 12_000],
  bench: [14_000, 30_000],
  stroll: [3_000, 6_000],
  fire: [20_000, 40_000],
  out: [6_000, 15_000],
};

/** A stable number 0..1 from whole numbers (the same everywhere). */
export function parkHash(a: number, b: number, salt = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(salt | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** The n-th leg of townsfolk `who` on day `day`: bench 35%, pier 30%, stroll 20%, out 15% (never 'out' twice in a row); PARK_FIRE_WHO
 *  goes to the campfire instead of the pier. */
export function parkLeg(day: number, who: number, n: number): ParkLeg {
  const r = parkHash(day, who * 1000 + n, 11);
  let kind: ParkLegKind = r < 0.35 ? 'bench' : r < 0.65 ? 'pier' : r < 0.85 ? 'stroll' : 'out';
  if (kind === 'out' && n > 0 && parkLeg(day, who, n - 1).kind === 'out') kind = 'stroll';
  if (kind === 'pier' && who === PARK_FIRE_WHO) kind = 'fire';
  const [a, b] = PARK_WAITS[kind];
  return { kind, wait: Math.round(a + parkHash(day, who * 1000 + n, 12) * (b - a)), k: Math.floor(parkHash(day, who * 1000 + n, 13) * 1000) };
}

/** What townsfolk `who` does when the park opens: the first sits, the second stands at the pier, the third comes in a little later. */
export function parkFirstLeg(who: number): ParkLegKind {
  return who === 0 ? 'bench' : who === 1 ? 'pier' : 'out';
}

/** A duck's loop on the pond (cells): its middle, its half sizes and how many seconds one round takes; the ducklings follow the first. */
export interface DuckLoop {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  period: number;
  /** Seconds behind the leader on the same loop (0 = its own loop). */
  lag: number;
  size: number;
}

/** Four ducks: a mother with two ducklings on the north water, one more duck under the pier's end. */
export const DUCKS: readonly DuckLoop[] = [
  { cx: 12.6, cz: 3.75, rx: 1.6, rz: 0.4, period: 46, lag: 0, size: 1 },
  { cx: 12.6, cz: 3.75, rx: 1.6, rz: 0.4, period: 46, lag: 1.6, size: 0.58 },
  { cx: 12.6, cz: 3.75, rx: 1.6, rz: 0.4, period: 46, lag: 3.0, size: 0.55 },
  { cx: 12.0, cz: 6.6, rx: 1.3, rz: 0.3, period: 38, lag: 0, size: 1 },
];

/** Where duck `d` swims at `t` seconds (cells) and the way it heads (yaw: 0 = +z, like the dolls). Reduced motion = still. */
export function duckAt(d: DuckLoop, t: number): { x: number; z: number; yaw: number } {
  const a = ((t - d.lag) / d.period) * Math.PI * 2;
  const x = d.cx + Math.cos(a) * d.rx;
  const z = d.cz + Math.sin(a) * d.rz;
  // The way along the loop (the derivative): -sin, cos.
  const vx = -Math.sin(a) * d.rx;
  const vz = Math.cos(a) * d.rz;
  return { x, z, yaw: Math.atan2(vx, vz) };
}

/** True when a duck point (cells) and a ring of `margin` round it are open water (no land, no pier). */
export function duckWater(x: number, z: number, margin = 0.3): boolean {
  for (const [dx, dz] of [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]] as const) {
    const c = Math.floor(x + dx);
    const r = Math.floor(z + dz);
    if (!isWaterCell(c, r) || isPierCell(c, r)) return false;
  }
  return true;
}

/**
 * TESTER 19 DEC L1 (a stroller stood in the pond with a duck on him): the walk grid blocks only the WATER cells, but the drawn pond
 * reaches into the shore cells round it (lakeLayout isWater: the watery part of a shore cell), and smoothed paths cut those corners.
 * The townsfolk's grid also blocks every shore cell with any wet part (5 samples), in world px; the pier stays walkable. Look only.
 */
export function parkShoreBlockers(cols: number, rows: number, cell = 32): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (isWaterCell(c, r) || isPierCell(c, r)) continue;
      const wet = [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8], [0.5, 0.5]].some(([u, v]) => isWater({ x: (c + u!) * cell, y: (r + v!) * cell }));
      if (wet) out.push({ x: c * cell, y: r * cell, w: cell, h: cell });
    }
  return out;
}

/** JOYS D5 FEEDING: how long the ducks stay with you (s), how fast they paddle up (cells/s), and how far off a duck you can throw from. */
export const DUCK_FEED_S = 24;
export const DUCK_SWIM_SPEED = 1.3;
export const DUCK_THROW_REACH = 5;

export interface Cell2 {
  x: number;
  z: number;
}

/** The open water nearest to `p` (cells; `p` itself when it is water), sampled on a quarter-cell grid; null when none within `reach`. */
export function duckShore(p: Cell2, reach = 16): Cell2 | null {
  let best: Cell2 | null = null;
  let bd = reach;
  for (let z = p.z - reach; z <= p.z + reach; z += 0.25) {
    for (let x = p.x - reach; x <= p.x + reach; x += 0.25) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bd && duckWater(x, z)) {
        best = { x, z };
        bd = d;
      }
    }
  }
  return best;
}

/** One paddle from `from` toward `to`, at most `step` cells: never onto land (it slides along the bank; a duck may dip under the pier). */
export function duckPaddle(from: Cell2, to: Cell2, step: number): Cell2 {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: from.x, z: from.z };
  const k = Math.min(1, step / d);
  const wet = (p: Cell2): boolean => isWaterCell(Math.floor(p.x), Math.floor(p.z));
  const straight = { x: from.x + dx * k, z: from.z + dz * k };
  if (wet(straight)) return straight;
  const alongX = { x: from.x + Math.sign(dx) * Math.min(step, Math.abs(dx)), z: from.z };
  const alongZ = { x: from.x, z: from.z + Math.sign(dz) * Math.min(step, Math.abs(dz)) };
  const [a, b] = Math.abs(dx) >= Math.abs(dz) ? [alongX, alongZ] : [alongZ, alongX];
  if (wet(a) && (a.x !== from.x || a.z !== from.z)) return a;
  if (wet(b)) return b;
  return { x: from.x, z: from.z };
}

/** Where duck `i` waits round the feeding spot, so the four do not sit in one point. */
export function duckPlace(spot: Cell2, i: number): Cell2 {
  const at = [[0, 0], [-0.55, 0.15], [0.55, 0.2], [0.1, -0.5]][i % 4]!;
  const p = { x: spot.x + at[0]!, z: spot.z + at[1]! };
  return duckWater(p.x, p.z, 0.15) ? p : spot;
}
