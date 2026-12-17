import { bagMaterials, FORGE, getRecipe, smeltRecipe, type MaterialId, type MineBlockId, type Player, type RunBag } from '@pixel-hotel/shared';
import { moneyText } from '../../ui/moneyWord.ts';

/** One Lantern block. Count only the carried bag and the separate supplies at home.
 * Loose ore on the ground, predicted drops and anything lost on the way out do not count as home stock. */
export function lanternPlan(kind: MineBlockId, home: Player['materials'] | null, bag: RunBag): string | null {
  if (!home || (kind !== 'copper' && kind !== 'coal')) return null;
  const carried = bagMaterials(bag);
  const count = (id: MaterialId) => (home[id] ?? 0) + (carried[id] ?? 0);
  const inputs = getRecipe('lantern_block').inputs;
  const copper = smeltRecipe('copper_bar');
  const bars = Math.max(0, (inputs.copper_bar ?? 0) - count(copper.bar));
  const ore = bars * FORGE.orePerBar;
  const coal = inputs.coal ?? 0;
  if (ore > count(copper.ore)) {
    return `Ore ${count(copper.ore)}/${ore} · Coal ${Math.min(coal, count('coal'))}/${coal}`;
  }
  const steps: string[] = [];
  if (bars) steps.push('Forge');
  if (coal > count('coal')) steps.push('coal');
  if ((inputs.glass ?? 0) > count('glass')) steps.push('glass');
  if (!bars) return steps.length ? 'Need ' + steps.join(' + ') : 'Carpentry at home';
  return steps.length === 1 ? 'Forge · ' + moneyText(copper.fee * bars) : steps.join(' + ');
}
