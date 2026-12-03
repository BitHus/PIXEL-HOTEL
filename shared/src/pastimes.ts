// Tavern pastimes (step 9g-2, PT-1 cheap version): a throw of darts or a roll of dice for fun. No gold, no rule effect. Pure: rng passed in.

import { rngInt, rngPick } from './rng.ts';
import type { Rng } from './types.ts';

const DART_LINES: { min: number; lines: string[] }[] = [
  { min: 50, lines: ['Bullseye! The tavern cheers.', 'Dead centre, by the saints!'] },
  { min: 30, lines: ['A fine throw, near the heart of it.', 'Well aimed, archer.'] },
  { min: 10, lines: ['It sticks in the ring. Not bad.', 'A respectable throw.'] },
  { min: 0, lines: ['The dart bounces off the wall. Ale-arm, perhaps.', 'The dart thuds into the beam beside it.'] },
];

/** One dart: a score of 0 to 50 (50 = bullseye) and a line. */
export function throwDarts(rng: Rng): { score: number; text: string } {
  const roll = rng();
  const score = roll < 0.05 ? 50 : roll < 0.3 ? rngInt(rng, 30, 40) : roll < 0.75 ? rngInt(rng, 10, 25) : rngInt(rng, 0, 5);
  return { score, text: dartText(score, rng) };
}

function dartText(score: number, rng: Rng): string {
  const row = DART_LINES.find((r) => score >= r.min)!;
  return `${rngPick(rng, row.lines)} (${score})`;
}

/** Sweet spot of the swipe power (0..1): the best throws are neither limp nor wild. */
export const DART_SWEET_POWER = 0.7;

/**
 * DARTS 2.0: one dart thrown by a swipe. `aim` = the finger direction (x right, y UP, any length > 0; straight up hits the board's heart),
 * `power` 0..1 (sweet spot DART_SWEET_POWER). Quality = aim (off the vertical, 60 degrees = nothing) and power (0.5 off the sweet spot = nothing)
 * plus a little luck. Score 0 to 50 as throwDarts. Pure: rng passed in.
 */
export function throwDartsAimed(aim: { x: number; y: number }, power: number, rng: Rng): { score: number; text: string } {
  const len = Math.hypot(aim.x, aim.y);
  const off = len > 0 ? Math.abs(Math.atan2(aim.x, aim.y)) : Math.PI;
  const accuracy = Math.max(0, 1 - off / (Math.PI / 3));
  const p = Math.min(1, Math.max(0, power));
  const strength = Math.max(0, 1 - Math.abs(p - DART_SWEET_POWER) / 0.5);
  const q = Math.min(1, Math.max(0, accuracy * 0.55 + strength * 0.45 + (rng() - 0.5) * 0.16));
  const score = q >= 0.93 ? 50 : q >= 0.7 ? rngInt(rng, 30, 40) : q >= 0.4 ? rngInt(rng, 10, 25) : rngInt(rng, 0, 5);
  return { score, text: dartText(score, rng) };
}

/** DARTS 2.0 (2.16d): the sweet power of a swipe (0..1); too soft drops short, too hard flies high. */
export const DART_SWEET_POWER = 0.7;
/** Spread of the landing spot in board radii: a steady hand and a perfect swipe stay near the aim. */
export const DART_BASE_SPREAD = 0.12;
export const DART_POWER_SPREAD = 0.9;

/**
 * An aimed throw. aim = where on the board you aimed, in board radii from the centre (x right, y down; the board edge is length 1);
 * power = how far you swiped (0..1). The dart lands at the aim plus a random miss that grows with the power error. The score follows
 * the landing distance from the centre (50 = bullseye at under 0.08, 0 = off the board at over 1). Pure: rng passed in.
 */
export function throwDartsAimed(aim: { x: number; y: number }, power: number, rng: Rng): { score: number; spot: { x: number; y: number }; text: string } {
  const p = Math.min(1, Math.max(0, Number.isFinite(power) ? power : 0));
  const spread = DART_BASE_SPREAD + Math.abs(p - DART_SWEET_POWER) * DART_POWER_SPREAD;
  const ang = rng() * Math.PI * 2;
  const miss = rng() * spread;
  // too soft drops low (y grows), too hard flies high
  const droop = (DART_SWEET_POWER - p) * 0.3;
  const spot = { x: aim.x + Math.cos(ang) * miss, y: aim.y + Math.sin(ang) * miss + droop };
  const d = Math.hypot(spot.x, spot.y);
  const score = d >= 1 ? 0 : d < 0.08 ? 50 : Math.max(1, Math.round(50 * (1 - d) ** 1.5));
  const row = DART_LINES.find((r) => score >= r.min)!;
  return { score, spot, text: `${rngPick(rng, row.lines)} (${score})` };
}

/** Two six-sided dice and a line. */
export function rollDice(rng: Rng): { dice: [number, number]; text: string } {
  const dice: [number, number] = [rngInt(rng, 1, 6), rngInt(rng, 1, 6)];
  const total = dice[0] + dice[1];
  const tail = dice[0] === dice[1] ? (dice[0] === 6 ? "Double sixes! The devil's own luck." : 'A pair! Lady Luck smiles.') : total >= 9 ? 'A strong roll.' : total <= 4 ? 'Poor luck, friend.' : 'A fair roll.';
  return { dice, text: `The dice tumble: ${dice[0]} and ${dice[1]}. ${tail}` };
}
