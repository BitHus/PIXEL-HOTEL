// MINE LADDER 27 DEC (vault 'Mijn en vissen - blijven spelen', 1 and 3): the next pickaxe in one line: which one, what it gives, what it
// still needs. Iron ore is the yardstick, because every pickaxe takes exactly one swing less for it (forge.json hitsPerSwing). Pure
// reading: the trip's result card and the pickaxe's item card say the same words.
import { getMineBlock } from './dungeon/mineBlocks.ts';
import { nextPaidPiece } from './forge.ts';
import { getPiece, ownedPickaxe, type PickaxeType } from './gear.ts';
import { getMaterialType } from './materials.ts';
import type { GearId, MaterialId } from './types.ts';

/** Swings a normal iron ore takes with this pickaxe. */
export const ironSwings = (p: Pick<PickaxeType, 'hitsPerSwing'>): number => Math.ceil(getMineBlock('iron').hits / p.hitsPerSwing);

export interface NextPick {
  id: GearId;
  name: string;
  /** 'iron ore in 4 swings instead of 5' */
  gives: string;
  /** The bars still missing (positive counts); empty = ready to forge. */
  missing: Partial<Record<MaterialId, number>>;
}

/** The next pickaxe that costs bars, or null with the best one. */
export function nextPick(gear: readonly GearId[], stock: (id: MaterialId) => number): NextPick | null {
  const up = nextPaidPiece(gear, 'pickaxe') as PickaxeType | null;
  if (!up) return null;
  const have = ownedPickaxe(gear) ?? (getPiece('basic_pickaxe') as PickaxeType);
  const missing: NextPick['missing'] = {};
  for (const [id, n] of Object.entries(up.bars) as [MaterialId, number][]) if (stock(id) < n) missing[id] = n - stock(id);
  const gives = `iron ore in ${ironSwings(up)} swings instead of ${ironSwings(have)}${up.minesMithril && !have.minesMithril ? ', and it breaks mithril' : ''}`;
  return { id: up.id, name: up.name, gives, missing };
}

/** 'Next: Copper pickaxe (iron ore in 4 swings instead of 5). Still needs 2 copper bars.' */
export function nextPickLine(n: NextPick): string {
  const bits = (Object.entries(n.missing) as [MaterialId, number][]).map(([id, q]) => `${q} ${getMaterialType(id).name.toLowerCase()}${q === 1 ? '' : 's'}`);
  return `Next: ${n.name} (${n.gives}). ${bits.length ? `Still needs ${bits.join(' and ')}.` : 'You have the bars: forge it in the Workshop.'}`;
}
