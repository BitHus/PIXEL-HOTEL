// L2e TOWN PARK slice 2, the LOOK part (docs/PLAN-TOWN-PARK.md S2): what the park's townsfolk do next and where the ducks swim. Pure (no
// three.js, no clock, no Math.random): parkLife3d.ts walks the dolls and moves the ducks with it, parkLife.test.ts checks it. Look only:
// nothing here touches the save or a rule (the lakeside's fishing, trees and gate are unchanged).
import { isPierCell, isWaterCell } from '@pixel-hotel/shared';

/** How many townsfolk stroll the park at once. */
export const PARK_FOLK = 3;
/** Their walking speed range (world px per second; guests walk 72, a park stroll is slower). */
export const PARK_FOLK_SPEED: readonly [number, number] = [40, 52];

export type ParkLegKind = 'pier' | 'bench' | 'stroll' | 'out';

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
  out: [6_000, 15_000],
};

/** A stable number 0..1 from whole numbers (the same everywhere). */
export function parkHash(a: number, b: number, salt = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(salt | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** The n-th leg of townsfolk `who` on day `day`: bench 35%, pier 30%, stroll 20%, out 15% (never 'out' twice in a row). */
export function parkLeg(day: number, who: number, n: number): ParkLeg {
  const r = parkHash(day, who * 1000 + n, 11);
  let kind: ParkLegKind = r < 0.35 ? 'bench' : r < 0.65 ? 'pier' : r < 0.85 ? 'stroll' : 'out';
  if (kind === 'out' && n > 0 && parkLeg(day, who, n - 1).kind === 'out') kind = 'stroll';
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
