// FV3 HARVEST POP: the pull-up animation of a plant just harvested. Pure (no THREE): k = 0..1 over HARVEST_POP_MS -> lift (world units),
// width and height scale. Phase 1 (squash): the plant squats a little as the hand grabs it; phase 2 (pull): it stretches tall and shoots
// up; phase 3 (settle): it shrinks away at the top. Feel only: the items come from the rule as ROOM DROPS and fly to the bag by themselves.
/** The whole pop, ms (the old one was 420 and a plain rise). */
export const HARVEST_POP_MS = 460;
const SQUASH_END = 0.14;
const PULL_END = 0.6;
/** How high the plant rises (world units). */
export const HARVEST_POP_RISE = 0.85;

export interface HarvestPoseOut {
  lift: number;
  /** Width (x and z) and height (y) scale. */
  sx: number;
  sy: number;
}

const clamp01 = (v: number): number => (v <= 0 || Number.isNaN(v) ? 0 : v >= 1 ? 1 : v);

export function harvestPop(k: number): HarvestPoseOut {
  const t = clamp01(k);
  if (t < SQUASH_END) {
    const u = t / SQUASH_END;
    return { lift: 0, sx: 1 + 0.18 * u, sy: 1 - 0.2 * u };
  }
  if (t < PULL_END) {
    const u = (t - SQUASH_END) / (PULL_END - SQUASH_END);
    const e = u * (2 - u);
    return { lift: HARVEST_POP_RISE * 0.7 * e, sx: 1.18 - 0.38 * e, sy: 0.8 + 0.6 * e };
  }
  const u = (t - PULL_END) / (1 - PULL_END);
  return { lift: HARVEST_POP_RISE * (0.7 + 0.3 * u), sx: Math.max(0.01, 0.8 * (1 - u)), sy: Math.max(0.01, 1.4 * (1 - u)) };
}
