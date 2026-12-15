// D27 SMALL JOYS 2 (IDEAS-14DEC G2) + D25 LITTLE SECRETS at the park pond: the pure parts. SKIP A STONE: tap the pile of flat pebbles on
// the south bank, the avatar throws one over the pond and it skips; count the skips, keep your own best on this device. No prize, nothing
// saved in the game. THE FROG on its lily pad plops into the water when tapped and climbs back a little later. rng is passed in.
import { isPierCell, isWaterCell } from '@pixel-hotel/shared';
import type { Cell2 } from './parkLife.ts';

/** The pile of flat pebbles on the south bank (cells), where the avatar stands to throw, and the way it throws (toward the open water). */
// T15C-3 (15 Dec): the pile moved from (9.15, 8.3) (under the water line in the reeds) onto the dry sand just south of them.
export const SKIP_PILE: Cell2 = { x: 9.0, z: 8.95 };
export const SKIP_STAND: Cell2 = { x: 9.6, z: 8.5 };
export const SKIP_AIM: Cell2 = { x: 12.6, z: 3.7 };
/** You throw from at most this far from the stand spot (cells); farther, you walk there first. */
export const SKIP_REACH = 0.9;
/** The first hop's length (cells), each next hop this share of the one before, and the most skips a throw can give. */
export const SKIP_FIRST = 0.9;
export const SKIP_RATIO = 0.78;
export const SKIP_MAX = 9;
/** T15C-3: a tap ray within this distance (units) of the pile throws (wider than the frog's 0.5: it is small and low on the bank). */
export const PILE_PICK_R = 0.7;
/** T15C-3 the pile's glint: 0..1, a short twinkle (about 0.7 s) every PILE_GLINT_EVERY_S seconds, otherwise 0. */
export const PILE_GLINT_EVERY_S = 3.2;
export function pileGlint(tS: number): number {
  const k = (((tS % PILE_GLINT_EVERY_S) + PILE_GLINT_EVERY_S) % PILE_GLINT_EVERY_S) / 0.7;
  return k >= 1 ? 0 : Math.sin(k * Math.PI);
}
/** Your best on this device (a pref like the sound volume, never the save). */
export const SKIP_BEST_KEY = 'ph3d:skipBest';

/** How likely 1..SKIP_MAX skips are (per thousand): mostly 2 to 4, a 7 is a good day, a 9 is rare. */
const SKIP_ODDS = [100, 180, 220, 180, 120, 90, 60, 35, 15] as const;

/** One throw's skips (1..SKIP_MAX) from rng() in [0, 1). */
export function rollSkips(rng: () => number): number {
  let r = Math.max(0, Math.min(0.999999, rng())) * 1000;
  for (let i = 0; i < SKIP_ODDS.length; i++) {
    r -= SKIP_ODDS[i]!;
    if (r < 0) return i + 1;
  }
  return SKIP_MAX;
}

/** Open pond water (no land, no pier) at a point (cells). */
export const pondWet = (p: Cell2): boolean => isWaterCell(Math.floor(p.x), Math.floor(p.z)) && !isPierCell(Math.floor(p.x), Math.floor(p.z));

/** Where the stone touches the water, hop by hop, from `from` along `aim`: at most `skips` touches, ending at the first touch that would
 *  not be open water (the stone hit the far bank). */
export function skipTouches(from: Cell2, aim: Cell2, skips: number, wet: (p: Cell2) => boolean = pondWet): Cell2[] {
  const dx = aim.x - from.x;
  const dz = aim.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  const out: Cell2[] = [];
  let p = { x: from.x, z: from.z };
  let len = SKIP_FIRST;
  for (let i = 0; i < skips; i++) {
    const q = { x: p.x + (dx / d) * len, z: p.z + (dz / d) * len };
    if (!wet(q)) break;
    out.push(q);
    p = q;
    len *= SKIP_RATIO;
  }
  return out;
}

/** The line after a throw. `best` = the best before this throw (0 = none yet). */
export function skipLine(skips: number, best: number): string {
  if (skips <= 1) return best > 1 ? `Plop. Straight in. Your best is ${best}.` : 'Plop. Straight in. Try a flatter throw.';
  if (skips > best) return best > 0 ? `${skips} skips! A new best.` : `${skips} skips!`;
  return `${skips} skips. Your best is ${best}.`;
}

/** THE FROG: its lily pad, where it plops in, and how long it stays under (s). */
export const FROG_PAD: Cell2 = { x: 14.3, z: 6.45 };
export const FROG_PLOP: Cell2 = { x: 13.45, z: 5.8 };
export const FROG_HOP_S = 0.45;
export const FROG_AWAY_S = 7;
