// GUIDE GRANT CAP (18 Dec): GameAPI.grantGuide(gems, materials) is the guide's own pay path (ledger reason 'guide'). The client names
// the amounts, so the call clamps them to the LARGEST REAL GUIDE REWARD in the data: the gems one guide event can pay (every step that
// ticks on that event + the biggest bonus gift) and the seeds of one gift (the starter seeds of a skipped seed step, or the one
// first-seed pity seed). Real rewards are never cut; a bigger request is cut down to these. Pure, numbers from the data.
import { GUIDE_V2_STARTER_SEEDS, GUIDE_V2_STEPS } from './guideV2.ts';

/** Gems one guide event can pay at most: the steps sharing that event (tickGuideV2 sums them) + the biggest bonus gift. */
export function largestGuideGems(steps: readonly { event: string; gift: number | null; bonus?: { gift: number } }[]): number {
  const perEvent = new Map<string, number>();
  for (const s of steps) perEvent.set(s.event, (perEvent.get(s.event) ?? 0) + (s.gift ?? 0));
  const tick = Math.max(0, ...perEvent.values());
  const bonus = Math.max(0, ...steps.map((s) => s.bonus?.gift ?? 0));
  return tick + bonus;
}

export const GUIDE_GRANT_MAX_GEMS: number = largestGuideGems(GUIDE_V2_STEPS);

/** The first-seed pity gives exactly one seed (guideFirstSeed.ts). */
const PITY_SEEDS = 1;
/** Copies of one material one guide gift can hold. */
export const GUIDE_GRANT_MAX_EACH: number = Math.max(PITY_SEEDS, ...Object.values(GUIDE_V2_STARTER_SEEDS));
/** Copies of all materials together one guide gift can hold. */
export const GUIDE_GRANT_MAX_TOTAL: number = Math.max(PITY_SEEDS, Object.values(GUIDE_V2_STARTER_SEEDS).reduce((a, b) => a + b, 0));

/** Clamps a guide grant: gems to [0, GUIDE_GRANT_MAX_GEMS] (whole), each material to GUIDE_GRANT_MAX_EACH, all of them to GUIDE_GRANT_MAX_TOTAL
 *  (in the order given). Non-positive or non-finite amounts are dropped. */
export function capGuideGrant(gems: number, materials: Record<string, number>): { gems: number; materials: Record<string, number> } {
  const g = Number.isFinite(gems) ? Math.min(GUIDE_GRANT_MAX_GEMS, Math.max(0, Math.floor(gems))) : 0;
  const out: Record<string, number> = {};
  let left = GUIDE_GRANT_MAX_TOTAL;
  for (const [id, n] of Object.entries(materials)) {
    if (!Number.isFinite(n) || left <= 0) continue;
    const take = Math.min(GUIDE_GRANT_MAX_EACH, left, Math.floor(n));
    if (take <= 0) continue;
    out[id] = take;
    left -= take;
  }
  return { gems: g, materials: out };
}
