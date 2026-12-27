// FISHING LADDER 27 DEC (vault 'Mijn en vissen - blijven spelen', 1): the next step of the fishing rod in one line: which one, what it gives,
// what it still needs. First the rods (forge.json), then the fittings of the best rod (rodUpgrades.json); the copper rod's own fittings
// stop working on the next rod, so they stay an extra in the Workshop and are never named as the next step. The yardstick is the line under a hard pull (pullHoldS).
// Pure reading, like nextPick.ts: the catch card and the rod's item card say the same thing.
import { nextPaidPiece } from './forge.ts';
import { pullHoldS } from './fishFight.ts';
import { ownedRod, type RodType } from './gear.ts';
import { getMaterialType } from './materials.ts';
import { rodUpgradeCost, rodUpgradesFor, type RodUpgradeEffect } from './rodUpgrades.ts';
import type { GearId, MaterialId } from './types.ts';

export interface NextRod {
  id: string;
  name: string;
  /** 'the line holds a hard pull 2.2 s instead of 1.8, and rare fish bite more often' */
  gives: string;
  /** What is still missing (positive counts); empty = ready. */
  missing: Partial<Record<MaterialId, number>>;
}

const missingOf = (cost: Partial<Record<MaterialId, number>>, stock: (id: MaterialId) => number): NextRod['missing'] => {
  const out: NextRod['missing'] = {};
  for (const [id, n] of Object.entries(cost) as [MaterialId, number][]) if (stock(id) < n) out[id] = n - stock(id);
  return out;
};

function fittingGives(e: RodUpgradeEffect): string {
  if (e.strikeMs) return 'more time to hook a bite';
  if (e.boxBonus) return 'a wider catch box';
  return 'a calmer catch box';
}

/** The next rod that costs bars, then the best rod's fittings one by one; null when all of it is yours. */
export function nextRod(gear: readonly GearId[], stock: (id: MaterialId) => number): NextRod | null {
  const have = ownedRod(gear);
  const up = nextPaidPiece(gear, 'rod') as RodType | null;
  if (up) {
    const gives = `the line holds a hard pull ${pullHoldS(up.lineHold).toFixed(1)} s instead of ${pullHoldS(have?.lineHold).toFixed(1)}, and rare fish bite more often`;
    return { id: up.id, name: up.name, gives, missing: missingOf(up.bars, stock) };
  }
  const fit = have && rodUpgradesFor(have.id).find((u) => !(gear as readonly string[]).includes(u.id));
  return fit ? { id: fit.id, name: fit.name, gives: fittingGives(fit.effect), missing: missingOf(rodUpgradeCost(fit), stock) } : null;
}

/** 'Next: Copper-reel rod (the line holds ...). Still needs 3 copper bars.' */
export function nextRodLine(n: NextRod): string {
  const bits = (Object.entries(n.missing) as [MaterialId, number][]).map(([id, q]) => {
    const m = getMaterialType(id);
    return `${q} ${m.name.toLowerCase()}${q > 1 && id.endsWith('_bar') ? 's' : ''}`;
  });
  const list = bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits.at(-1)!}` : bits[0];
  return `Next: ${n.name} (${n.gives}). ${list ? `Still needs ${list}.` : 'You have it all: make it in the Workshop.'}`;
}
