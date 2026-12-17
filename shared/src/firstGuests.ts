// CR7 (cold reader 8 Dec): in both runs every waiting guest of the first minutes walked out while the player was still learning to
// pour. Rule: until the player has served FIRST_GUESTS_PATIENT guests (Player.seen 'served:<item>' counts, guests.ts deliverOrder), the
// guests' order patience does not run down; an old save past FIRST_GUESTS_RENOWN renown is never a learner. Pure, no SAVE bump.
import { FIRST_GUESTS_PATIENT, FIRST_GUESTS_RENOWN } from './config.ts';
import { regularsMet } from './regulars.ts';
import type { SeenMap } from './types.ts';

/** Every order handed over so far (the sum of the Player.seen 'served:<item>' counts). */
export function servedTotal(seen: SeenMap): number {
  let n = 0;
  for (const [k, v] of Object.entries(seen)) if (k.startsWith('served:')) n += v.count;
  return n;
}

/** True while the tavern is still learning: its waiting guests keep their patience (they never leave unhappy). */
export function firstGuestsPatient(seen: SeenMap, renown: number): boolean {
  return renown < FIRST_GUESTS_RENOWN && servedTotal(seen) < FIRST_GUESTS_PATIENT;
}

/**
 * PLAN-TAVERN-FEEL Slice A (a face in the first ten minutes): true once a NEW save (Player.staged) has served FIRST_GUESTS_PATIENT
 * guests and never met a regular. Then the next arrival is the regular marked `first` (guests.ts). Old saves (no staged field) are never due.
 */
export function firstRegularDue(seen: SeenMap, staged: boolean | undefined): boolean {
  return staged === true && servedTotal(seen) >= FIRST_GUESTS_PATIENT && regularsMet(seen) === 0;
}
