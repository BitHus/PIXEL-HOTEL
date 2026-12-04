// FIRST SEED PITY (guide chapter "Your land", NOTES GUIDE V2 YOUR LAND): a dirt block drops its seed 5% of the time, so one new player in
// three is still punching after 20 blocks. While the guide's first_seed step is the open step, the seed is CERTAIN by the
// GUIDE_FIRST_SEED_PITY-th broken dirt block. Pure: the counter is device guide storage (next to the guide v2 state; NOT in the save, so
// no SAVE_VERSION bump), the client passes it in and pays the seed through the ledger (GameAPI grantGuide, reason 'guide').
// NO FAUCET: the block rolls are untouched (hitRealmBlock never sees this), it gives ONE seed ONCE per device (`given` stays for good, a
// guide replay included), only while the step is open, and never when a seed is already in the bag or lying on the ground.
import { GUIDE_FIRST_SEED_PITY, GUIDE_FIRST_SEED_PITY_BLOCK, GUIDE_FIRST_SEED_PITY_SEED } from './config/guideV2.ts';

export interface FirstSeedPity {
  /** Dirt blocks broken while the step was open and no seed was about. */
  breaks: number;
  /** The pity seed was given on this device: never again. */
  given: boolean;
}

export const FIRST_SEED_PITY_NEW: FirstSeedPity = { breaks: 0, given: false };

/** The stored text back to a counter; nothing stored = new. Unreadable text = given (a broken note never opens the gift again). */
export function parseFirstSeedPity(text: string | null): FirstSeedPity {
  if (text === null) return { ...FIRST_SEED_PITY_NEW };
  try {
    const o = JSON.parse(text) as Partial<FirstSeedPity> | null;
    if (typeof o !== 'object' || o === null) return { breaks: 0, given: true };
    const n = typeof o.breaks === 'number' && Number.isFinite(o.breaks) ? Math.max(0, Math.floor(o.breaks)) : 0;
    return { breaks: n, given: o.given === true };
  } catch {
    return { breaks: 0, given: true };
  }
}

export function serializeFirstSeedPity(s: FirstSeedPity): string {
  return JSON.stringify({ breaks: s.breaks, given: s.given });
}

export interface FirstSeedBreak {
  /** The guide's first_seed step can be done now (guideV2 canDoNow). */
  stepOpen: boolean;
  /** The blocks.json id the broken block broke as (realmBlockId: grass and terrain dirt = 'dirt'). */
  block: string;
  /** A seed is already in the bag or lying on the ground (this break's own drop included): the normal way is working. */
  seedAbout: boolean;
}

export interface FirstSeedPityResult {
  state: FirstSeedPity;
  /** The materials to give now (ledger reason 'guide'), or null. */
  give: Record<string, number> | null;
}

/**
 * One broken block. Counts only a dirt break while the step is open and no seed is about; at `need` breaks it gives one seed, once.
 * Anything else returns the same state and nothing.
 */
export function firstSeedPityStep(s: FirstSeedPity, b: FirstSeedBreak, need: number = GUIDE_FIRST_SEED_PITY): FirstSeedPityResult {
  if (s.given || !b.stepOpen || b.block !== GUIDE_FIRST_SEED_PITY_BLOCK || b.seedAbout) return { state: s, give: null };
  const breaks = s.breaks + 1;
  if (breaks < Math.max(1, Math.floor(need))) return { state: { breaks, given: false }, give: null };
  return { state: { breaks, given: true }, give: { [GUIDE_FIRST_SEED_PITY_SEED]: 1 } };
}

/** The gift did not arrive (the API refused it): the next dirt break tries again. */
export function firstSeedPityUndo(s: FirstSeedPity): FirstSeedPity {
  return s.given ? { breaks: s.breaks, given: false } : s;
}
