// Extra sentences for the crypt entry question (docs/NEWS 19 Dec hooks). Words only; the rules live in shared/.
import { ELDER_ENABLED, ELDERS_PER_FLOOR, ELDER_XP_MULT } from '@pixel-hotel/shared';

/** The crypt entry's elder sentence (null = elders are off). The first floor with an elder, and what it pays. */
export function elderEntryLine(): string | null {
  if (!ELDER_ENABLED) return null;
  const floor = ELDERS_PER_FLOOR.findIndex((n) => n > 0) + 1;
  if (floor <= 0) return null;
  return `Floor ${floor} holds an old Elder with a gold glow: tougher, but worth ${ELDER_XP_MULT} times the xp.`;
}

/** THE ELDER CRYPT toggle under the crypt door question (shown only once the tier is open: shared elders.ts elderTierOpen). */
export const ELDER_TIER_TITLE = 'The Elder crypt';
export function elderTierLine(): string {
  return `Every old one is an Elder: tougher, each worth ${ELDER_XP_MULT} times the xp and a sure find. For those who felled the Bone King.`;
}
