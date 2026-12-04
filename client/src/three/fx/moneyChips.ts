// 2.26 GX7 COIN CHIPS BY SIZE + EUI9 MONEY FEEDBACK: pure numbers for the "+N" chip that flies into the gem pill. The chip uses the SAME
// look as the gems on the ground (fx/gemLook.ts, EC14 denominations 1 blue, 5 green, 25 violet, 100 amber, 500 crimson), so a player learns
// "bigger and warmer = more" without text: ground, chip and pill pulse match. Bigger amounts make a bigger chip, a longer pulse and more,
// lower clinks. No DOM, no three.js, no clock: time is passed in (ms).
import { gemDenomOf, PALETTE, PALETTE_NAMES, type GemDenom, type PaletteName } from '@pixel-hotel/shared';
import { GEM_LOOKS } from './gemLook.ts';

export interface ChipLook {
  denom: GemDenom;
  /** Endesga hex colours dark, mid, light (the gem's ramp). */
  dark: string;
  mid: string;
  light: string;
  /** The "+N" text colour: cream for the 1 coin (GEM R3: like the gem pill number, cyan read as a second gem), else the ramp light. */
  text: string;
  /** Size of the gem on the chip and the chip's text, CSS px. */
  gemPx: number;
  fontPx: number;
  /** How many clinks land in the pill (1 .. 4) and their pitch (0 high .. 1 low: bigger = lower, heavier). */
  clinks: number;
  pitch: number;
  /** The pill's pulse: peak scale and length (ms). */
  pulseScale: number;
  pulseMs: number;
}

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;

/** Per denomination: gem px, font px, clinks, pitch, pulse scale, pulse ms (index = order of 1, 5, 25, 100, 500). */
const TIERS: Record<GemDenom, readonly [number, number, number, number, number, number]> = {
  1: [12, 13, 1, 0.15, 1.1, 260],
  5: [14, 14, 1, 0.3, 1.13, 300],
  25: [17, 15, 2, 0.45, 1.16, 340],
  100: [20, 17, 3, 0.6, 1.2, 400],
  500: [24, 19, 4, 0.8, 1.26, 480],
};

/** The chip's look for a paid amount: the largest denomination not above it (so 120 = the amber 100 chip). */
export function chipLookOf(amount: number): ChipLook {
  const denom = gemDenomOf(amount);
  const ramp = GEM_LOOKS[denom].ramp;
  const [gemPx, fontPx, clinks, pitch, pulseScale, pulseMs] = TIERS[denom];
  const text = denom === 1 ? hexOf('cream') : hexOf(ramp[2]);
  return { denom, dark: hexOf(ramp[0]), mid: hexOf(ramp[1]), light: hexOf(ramp[2]), text, gemPx, fontPx, clinks, pitch, pulseScale, pulseMs };
}

/** The chip's label. */
export const chipText = (amount: number): string => `+${Math.max(0, Math.floor(amount))}`;

/** Flight time (ms) from a screen distance (px): longer for farther, kept between 420 and 760 so it never drags. */
export function flyMs(distPx: number): number {
  return Math.round(Math.min(760, Math.max(420, 380 + Math.max(0, distPx) * 0.45)));
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ChipPose {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

/**
 * Where the chip is at share k (0..1) of its flight: a quick hop up first, then an arc into the target (ease-in-out along a quadratic
 * curve whose control point sits above the start), plus its scale (pops to 1.15, then shrinks to 0.55 as it enters the pill) and opacity.
 * LF3: written into `out` (one pose per sprite, no allocation per frame); `bend` (-0.2 .. 0.2) moves the control point sideways.
 */
export function chipAt(from: ScreenPoint, to: ScreenPoint, k: number, out: ChipPose = { x: 0, y: 0, scale: 1, opacity: 1 }, bend = 0): ChipPose {
  const c = Math.min(1, Math.max(0, k));
  const e = c < 0.5 ? 2 * c * c : 1 - (-2 * c + 2) ** 2 / 2;
  const ctrl = { x: from.x + (to.x - from.x) * (0.15 + bend), y: Math.min(from.y, to.y) - 60 };
  const u = 1 - e;
  const x = u * u * from.x + 2 * u * e * ctrl.x + e * e * to.x;
  const y = u * u * from.y + 2 * u * e * ctrl.y + e * e * to.y;
  const scale = c < 0.15 ? 0.6 + (c / 0.15) * 0.55 : c < 0.8 ? 1.15 - ((c - 0.15) / 0.65) * 0.15 : 1 - ((c - 0.8) / 0.2) * 0.45;
  const opacity = c > 0.92 ? Math.max(0, (1 - c) / 0.08) : 1;
  out.x = x;
  out.y = y;
  out.scale = scale;
  out.opacity = opacity;
  return out;
}

/** At most this many chips fly at once; more money while they fly is added to the newest chip (its label and look grow). */
export const CHIPS_IN_AIR_MAX = 4;
/** Money that comes within this many ms of a chip's launch joins that chip instead of launching another. */
export const CHIP_MERGE_MS = 140;

export interface ChipFlight {
  amount: number;
  bornMs: number;
}

/**
 * The flight list after `amount` more money at `nowMs`: merged into the newest chip when it launched under CHIP_MERGE_MS ago or the air is
 * full, else a new chip. Returns the chip that carries the money and whether it is new. Amounts under 1 change nothing (null).
 */
export function addMoney(inAir: ChipFlight[], amount: number, nowMs: number): { chip: ChipFlight; isNew: boolean } | null {
  const n = Math.floor(amount);
  if (!(n >= 1)) return null;
  const last = inAir[inAir.length - 1];
  if (last && (nowMs - last.bornMs < CHIP_MERGE_MS || inAir.length >= CHIPS_IN_AIR_MAX)) {
    last.amount += n;
    return { chip: last, isNew: false };
  }
  const chip = { amount: n, bornMs: nowMs };
  inAir.push(chip);
  return { chip, isNew: true };
}

// LF3 PAY JUICE (4 Dec, owner: "show the gems arriving when a guest paid"): the beat itself (burst, sprites, count-up, anti-fatigue) is
// fx/gemBeat.ts; here the tip mark and the "+N" pop at the payer.

/** A perfect pour marks the next payment "rich" (the tip is paid on delivery, later): the mark lasts this long (ms). */
export const TIP_MARK_MS = 90_000;
/** How long the "+N" at the payer rises and fades (ms). */
export const PAY_POP_MS = 760;

/** True while a perfect pour's mark (`markAt`, ms, null = none) still counts at `nowMs`. */
export function tipActive(markAt: number | null, nowMs: number): boolean {
  return markAt !== null && nowMs >= markAt && nowMs - markAt <= TIP_MARK_MS;
}

/** The "+N" at the payer at share k (0..1) of PAY_POP_MS: pops to 1.2 and settles, rises 26 px, fades in the last third. */
export function payPopAt(k: number): { dy: number; scale: number; opacity: number } {
  const c = Math.min(1, Math.max(0, k));
  const scale = c < 0.15 ? 0.5 + (c / 0.15) * 0.7 : c < 0.3 ? 1.2 - ((c - 0.15) / 0.15) * 0.2 : 1;
  const opacity = c < 0.66 ? 1 : Math.max(0, (1 - c) / 0.34);
  return { dy: -26 * (1 - (1 - c) ** 2), scale, opacity };
}
