// THE CHOPPING BOARD, close by (27 Dec, sheet Bladen/poppetje/plank-3.png): pure numbers of the look over your own doll's shoulder while it cuts. The food lies
// from left to right: the free hand holds the left end, the cleaver hangs over the next cut and sweeps; the green on the food and on the board is where a tap
// makes a neat cut. No three.js objects, no DOM; tested in chopShot.test.ts. Drawn by chopScene3d.ts, played by chop3d.ts, the rule is shared/src/chopping.ts.
import { CHOP_CUTS, CHOP_NEAT } from '@pixel-hotel/shared';
import type { View } from './closeShot.ts';

/** In the frame of the prep table (cells: x to the right, y from the floor, +z toward the doll): the board over the small one of the room, the bowl over its bowl. */
export const BOARD = { x: -0.21, z: 0.04, w: 1.0, d: 0.66, foot: 0.955, top: 1.035 } as const;
export const BOWL = { x: 0.59, z: -0.04, r: 0.29, y: 0.96, h: 0.2 } as const;
/** Where the food lies (its middle line) and where its right end is. */
export const FOOD = { z: 0.02, right: 0.16 } as const;
/** Where the doll stands: on a step, left of what it cuts. */
export const COOK = { x: -0.66, z: 0.92, step: 0.2, turn: -0.22 } as const;
export const VIEW = { eye: [0.62, 2.72, 2.62], look: [-0.03, 0.98, 0.1], fov: 45 } as const;
export const ARMS = { girth: 1.3, knife: 2.3, food: 2.4 } as const;
export function chopView(w: number, h: number): View {
  const wide = Math.max(0, Math.min(1, (w / h - 0.6) / 0.9));
  return { eye: VIEW.eye, look: [VIEW.look[0] - 0.1 * wide, VIEW.look[1], VIEW.look[2]], fov: VIEW.fov - 3 * wide };
}

/** A slice as a share of the whole piece, and how far the cleaver sweeps to either side of the next cut: less than a slice, so it always cuts something off. */
export const STEP = 0.17;
export const SWEEP = 0.15;
/** Where cut number `n` belongs (0 = the left end, 1 = the right one), and where the cleaver is at `off` (chopOffset, 1 .. -1). */
export const spotAt = (n: number): number => 1 - (n + 1) * STEP;
export const knifeAt = (n: number, off: number): number => spotAt(n) + off * SWEEP;
/** The green round cut `n`; never past what was cut off already. */
export const greenAt = (n: number, end: number): [number, number] => [spotAt(n) - CHOP_NEAT * SWEEP, Math.min(end - 0.004, spotAt(n) + CHOP_NEAT * SWEEP)];

/** After a tap: the cleaver falls, stands a moment in the board and comes up over the next cut; then the next sweep begins. */
export const CHOP_MS = { fall: 60, stand: 110, up: 240 } as const;
/** 1 = lifted, 0 = on the board, `ms` after the tap. */
export function lift(ms: number): number {
  if (ms < CHOP_MS.fall) return 1 - (ms / CHOP_MS.fall) ** 2;
  if (ms < CHOP_MS.stand) return 0;
  const k = Math.min(1, (ms - CHOP_MS.stand) / (CHOP_MS.up - CHOP_MS.stand));
  return 1 - (1 - k) ** 2;
}
/** All that was cut hops into the bowl: when piece `i` leaves the board (ms after the last tap) and how long it flies. */
export const HOP = { wait: 260, gap: 70, fly: 320 } as const;
export const hop = (ms: number, i: number): number => Math.max(0, Math.min(1, (ms - HOP.wait - i * HOP.gap) / HOP.fly));
export const LINGER_MS = HOP.wait + HOP.gap * CHOP_CUTS + HOP.fly + 220;

export type Shape = 'root' | 'round' | 'cap' | 'fish';
export interface Cuttable { shape: Shape; skin: string; flesh: string; /** The colour at the right end (a leek is green there). */ tip?: string; /** Rings in the cut face, 0..1. */ rings?: number }
const FISH: Cuttable = { shape: 'fish', skin: '#7f97a8', flesh: '#e9b9a4' };
const LOOKS: Readonly<Record<string, Cuttable>> = {
  carrot: { shape: 'root', skin: '#e07a26', flesh: '#f09a45', rings: 0.35 },
  parsnip: { shape: 'root', skin: '#e2cf9d', flesh: '#f4e9c9', rings: 0.3 },
  leek: { shape: 'root', skin: '#eef0dc', flesh: '#e6efc4', tip: '#5f9e4a', rings: 1 },
  honey_root: { shape: 'root', skin: '#d99a35', flesh: '#f6cf72', rings: 0.3 },
  emberroot: { shape: 'root', skin: '#b8432c', flesh: '#f08a3c', rings: 0.5 },
  turnip: { shape: 'round', skin: '#efe6ea', flesh: '#f7f3ee', tip: '#a4548e', rings: 0.15 },
  potato: { shape: 'round', skin: '#b98a57', flesh: '#f0dc9c' },
  beet: { shape: 'round', skin: '#7c3a6b', flesh: '#a83a72', rings: 0.7 },
  onion: { shape: 'round', skin: '#c98a45', flesh: '#f5eedd', rings: 1 },
  cabbage: { shape: 'round', skin: '#74a045', flesh: '#dbe8b0', rings: 0.8 },
  pumpkin: { shape: 'round', skin: '#dd7a25', flesh: '#f5b04e', rings: 0.2 },
  butter_squash: { shape: 'round', skin: '#dcae62', flesh: '#f2b655', rings: 0.2 },
  sunmelon: { shape: 'round', skin: '#e0b52e', flesh: '#f7dd6a', rings: 0.2 },
  pepper: { shape: 'round', skin: '#c33329', flesh: '#e8604a', rings: 0.3 },
  brown_cap: { shape: 'cap', skin: '#8d5f3e', flesh: '#efe3cd' },
  glowcap: { shape: 'cap', skin: '#4aa7a0', flesh: '#c9f1e4' },
};
/** What it looks like on the board; every fish has the same shape in its own colour (`color`). */
export const cuttable = (id: string, color: string): Cuttable => LOOKS[id] ?? { ...FISH, skin: color };
export const hasLook = (id: string): boolean => LOOKS[id] !== undefined;

/** Length and thickness of a shape (cells), and how flat it lies. */
export const SIZE: Readonly<Record<Shape, { long: number; r: number; flat: number }>> = {
  root: { long: 0.7, r: 0.105, flat: 1 }, round: { long: 0.6, r: 0.175, flat: 0.92 }, cap: { long: 0.58, r: 0.16, flat: 0.95 }, fish: { long: 0.74, r: 0.17, flat: 0.5 },
};
/** How thick it is at `u` (0 = the left end, 1 = the right one). */
export function thick(shape: Shape, u: number): number {
  const { r } = SIZE[shape];
  const c = Math.max(0, Math.min(1, u));
  if (shape === 'root') return r * (0.42 + 0.58 * Math.min(1, c / 0.75) ** 0.7) * Math.sqrt(Math.min(1, c / 0.05)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (c - 0.94) / 0.06) ** 2));
  if (shape === 'round') return r * Math.sqrt(Math.max(0, 1 - Math.abs(2 * c - 1) ** 2.5));
  if (shape === 'cap') return c < 0.46 ? 0.07 * Math.sqrt(Math.min(1, c / 0.05)) : c < 0.52 ? 0.07 + ((c - 0.46) / 0.06) * (r - 0.07) : r * Math.sqrt(Math.max(0, 1 - ((c - 0.52) / 0.48) ** 2));
  return Math.max(0.03, r * Math.sin(Math.PI * Math.min(1, (c + 0.07) / 1.1) ** 0.75));
}
export const placeOf = (shape: Shape, u: number): number => FOOD.right - (1 - u) * SIZE[shape].long;
