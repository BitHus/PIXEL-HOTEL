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
  const row = DART_LINES.find((r) => score >= r.min)!;
  return { score, text: `${rngPick(rng, row.lines)} (${score})` };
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
