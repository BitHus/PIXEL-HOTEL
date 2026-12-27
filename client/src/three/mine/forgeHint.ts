import { bagMaterials, barLead, barLeadLine, FORGE, getMaterialType, maxSmelts, nextPick, nextPickLine, type Player, type RunBag } from '@pixel-hotel/shared';
import { moneyText } from '../../ui/moneyWord.ts';

/** The result is already banked. Use it to filter recipes, never to add to the player's totals. */
export async function forgeHint(banked: RunBag, workshopOpen: boolean, readPlayer: () => Promise<Pick<Player, 'materials' | 'wallet'>>): Promise<string | null> {
  if (!workshopOpen) return null;
  const brought = bagMaterials(banked);
  const recipes = FORGE.smelting.filter(r => (brought[r.ore] ?? 0) > 0);
  if (!recipes.length) return null;
  let player: Pick<Player, 'materials' | 'wallet'>;
  try {
    player = await readPlayer();
  } catch {
    return null;
  }
  const { materials, wallet } = player;
  const ready = recipes.find(r => maxSmelts(materials, wallet.gems, r.bar) > 0);
  const recipe = ready ?? recipes.sort((a, b) => (materials[b.ore] ?? 0) - (materials[a.ore] ?? 0))[0]!;
  const ore = getMaterialType(recipe.ore).name.toLowerCase();
  const bar = getMaterialType(recipe.bar).name;
  const cost = moneyText(recipe.fee);
  const missing = FORGE.orePerBar - (materials[recipe.ore] ?? 0);
  if (missing > 0) return `Workshop → Forge · ${bar} needs ${missing} more ${ore}. Smelting costs ${cost}.`;
  if (!ready) return `Workshop → Forge · ${bar} costs ${cost}. You need ${moneyText(recipe.fee - wallet.gems)} more.`;
  return `Workshop → Forge · ${bar} ready to smelt for ${FORGE.orePerBar} ${ore} and ${cost}.`;
}

/** MINE LADDER: the next pickaxe (one card line, for every trip once the forge is open); with the best one, or read failure, null. */
export async function nextPickNote(workshopOpen: boolean, readPlayer: () => Promise<Pick<Player, 'materials' | 'gear'>>): Promise<string | null> {
  if (!workshopOpen) return null;
  try {
    const p = await readPlayer();
    const next = nextPick(p.gear, (id) => p.materials[id] ?? 0);
    return next && nextPickLine(next);
  } catch {
    return null;
  }
}

/** BAR LEAD: what the bar of the best-stocked smeltable haul is FOR (one more card line; reads the bag, changes nothing). */
export async function barLeadNote(banked: RunBag, workshopOpen: boolean, readPlayer: () => Promise<Pick<Player, 'materials' | 'gear' | 'wardrobe'>>): Promise<string | null> {
  if (!workshopOpen) return null;
  const brought = bagMaterials(banked);
  const recipe = FORGE.smelting.filter(r => (brought[r.ore] ?? 0) > 0).sort((a, b) => (brought[b.ore] ?? 0) - (brought[a.ore] ?? 0))[0];
  if (!recipe) return null;
  try {
    const lead = barLead(await readPlayer(), recipe.bar);
    return lead ? barLeadLine(recipe.bar, lead) : null;
  } catch {
    return null;
  }
}
