// SILVER, GOLD AND COBALT (24 Dec, owner: metal tiers between iron and mithril). A pure change of a finished cave floor with its own rng
// (salt 12000 + depth): some of the loose COAL veins are one of the three metals. Nothing else moves, so every floor keeps its shape, its
// ladder and its copper, iron and mithril. Today's seam and rocks that hide a find stay coal. Not money: gold ore is a plain material.

import { METAL_SHARE, METAL_WEIGHTS } from '../config/mine.ts';
import { floorRng } from './layoutCommon.ts';
import { floorVeins } from './mineTally.ts';
import type { DigState, DungeonMap } from './run.ts';

/** The metals a floor can hold and their weights there. */
export function metalWeights(depth: number): { kind: (typeof METAL_WEIGHTS)[number]['kind']; weight: number }[] {
  return METAL_WEIGHTS.filter((m) => depth >= m.from)
    .map((m) => ({ kind: m.kind, weight: m.weight + m.perDepth * (depth - m.from) }))
    .filter((m) => m.weight > 0);
}

/** The floor with its metals (the same plan back where there are none). */
export function withMetals<P extends { map: Pick<DungeonMap, 'cols'>; dig: DigState }>(plan: P, seed: number, depth: number): P {
  const pool = metalWeights(depth);
  if (pool.length === 0) return plan;
  const rng = floorRng(seed, 12000 + depth);
  const total = pool.reduce((a, m) => a + m.weight, 0);
  const kinds = plan.dig.kinds.slice();
  const kept = new Set<number>(plan.dig.seam ?? []);
  for (const vein of floorVeins(plan.dig.kinds, plan.map.cols, false)) {
    if (kinds[vein[0]!] !== 'coal' || vein.some((i) => kept.has(i) || plan.dig.finds?.[i])) continue;
    const [take, roll] = [rng(), rng() * total];
    if (take >= METAL_SHARE) continue;
    let at = 0;
    const kind = (pool.find((m) => (at += m.weight) > roll) ?? pool[pool.length - 1]!).kind;
    for (const i of vein) kinds[i] = kind;
  }
  return { ...plan, dig: { ...plan.dig, kinds } };
}
