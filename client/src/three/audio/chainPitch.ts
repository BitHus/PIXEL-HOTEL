// PURE (tested in chainPitch.test.ts): GP3-6 CHAIN PITCH. Breaks (harvests, perfect pours) that follow each other within CHAIN_GAP_MS
// raise the sound a step (max CHAIN_MAX_STEPS); a pause resets. No reward, nothing on screen: feel only.
export const CHAIN_GAP_MS = 2500;
export const CHAIN_MAX_STEPS = 5;
/** Each step is a whole tone up. */
export const CHAIN_STEP_RATIO = Math.pow(2, 2 / 12);

export interface Chain { step: number; at: number }
export const newChain = (): Chain => ({ step: 0, at: -1e9 });

/** Register an event at `now`; returns the new chain (step 0 = first of a run). */
export function chainHit(c: Chain, now: number): Chain {
  const inside = now - c.at <= CHAIN_GAP_MS && now >= c.at;
  return { step: inside ? Math.min(CHAIN_MAX_STEPS - 1, c.step + 1) : 0, at: now };
}

/** Glass and metal start high already: they climb two steps at most, or a quick row turns shrill. */
export const CHAIN_BRIGHT_TOP = 2;
export const chainPitch = (step: number, top = CHAIN_MAX_STEPS - 1): number => Math.pow(CHAIN_STEP_RATIO, Math.max(0, Math.min(top, step)));
