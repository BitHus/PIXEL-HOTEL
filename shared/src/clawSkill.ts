// F1b THE TAVERN CLAW skill gate: how often a player with a given TIMING SPREAD (ms, one standard deviation per press) wins a try on a pile.
// Pure (rng passed in): each try picks a prize, aims the ideal press times at its centre (clawMotion idealInput) and adds gaussian timing
// noise to all three presses. Used by claw.test.ts to hold the difficulty in a band (decent about 1 in 3, sharp most tries, mashing rarely).
import { clawGrab, type ClawPile } from './claw.ts';
import { clawLanding, idealInput } from './clawMotion.ts';
import type { Rng } from './types.ts';

/** A standard normal number from two rng draws (Box-Muller). */
export function gaussian(rng: Rng): number {
  const u = Math.max(1e-12, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** The share of `tries` tries won (grab or chute) by a player whose presses are off by N(0, spreadMs) each; every try starts on `pile`. */
export function clawWinRate(pile: ClawPile, spreadMs: number, tries: number, rng: Rng): number {
  if (pile.prizes.length === 0 || tries <= 0) return 0;
  let won = 0;
  for (let i = 0; i < tries; i++) {
    const p = pile.prizes[Math.floor(rng() * pile.prizes.length)]!;
    const ideal = idealInput(p.x, p.z);
    const input = {
      xMs: Math.max(0, ideal.xMs + gaussian(rng) * spreadMs),
      zMs: Math.max(0, ideal.zMs + gaussian(rng) * spreadMs),
      dropMs: Math.max(0, ideal.dropMs + gaussian(rng) * spreadMs),
    };
    const land = clawLanding(input);
    if (!land) continue;
    const k = clawGrab(pile, land).outcome.kind;
    if (k === 'grab' || k === 'chute') won++;
  }
  return won / tries;
}

/** The share won by pressing at random times (a masher): each press uniform in 0..maxMs. */
export function clawMashRate(pile: ClawPile, maxMs: number, tries: number, rng: Rng): number {
  if (pile.prizes.length === 0 || tries <= 0) return 0;
  let won = 0;
  for (let i = 0; i < tries; i++) {
    const land = clawLanding({ xMs: rng() * maxMs, zMs: rng() * maxMs, dropMs: rng() * maxMs });
    if (!land) continue;
    const k = clawGrab(pile, land).outcome.kind;
    if (k === 'grab' || k === 'chute') won++;
  }
  return won / tries;
}
