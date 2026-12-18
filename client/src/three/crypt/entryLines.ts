// Extra sentences for the crypt and mine entry questions (docs/NEWS 19 Dec hooks). Words only; the rules live in shared/.
import { ELDER_ENABLED, ELDERS_PER_FLOOR, ELDER_XP_MULT, MINE_CRITTER_DROP_CHANCE } from '@pixel-hotel/shared';

/** The crypt entry's elder sentence (null = elders are off). The first floor with an elder, and what it pays. */
export function elderEntryLine(): string | null {
  if (!ELDER_ENABLED) return null;
  const floor = ELDERS_PER_FLOOR.findIndex((n) => n > 0) + 1;
  if (floor <= 0) return null;
  return `Floor ${floor} holds an old Elder with a gold glow: tougher, but worth ${ELDER_XP_MULT} times the xp.`;
}

/** The mine entry's finds sentence: what hides in the rock and where it goes. */
export const MINE_FINDS_LINE = 'Fossils, geodes and buried crates hide in the rock, and slimes and bats drop bone and crystal now and then (' + Math.round(MINE_CRITTER_DROP_CHANCE * 10) + ' in 10): bring them home for pick fittings at the Forge.';
