import { CATCH_TYPES, CROP_TYPES, getStall, sourceOf, whenLabel, type Player } from '@pixel-hotel/shared';
import type { RecipeInput } from '../../ui/cookingPanel.ts';

// I2 FIRST 10 MINUTES: the stove's collect line. It names the piece the player can SEE and tap (the serving hatch; its panel is the
// food stash) and reads right for one dish or many (it said "1 x Roasted turnip are in your bag. Put them in the food stash.").

/** The toast after a stove batch is collected into the bag. */
export function dishCollectedText(qty: number, name: string): string {
  return qty === 1
    ? `${name} is in your bag. Tap the serving hatch and put it out for guests.`
    : `${qty} x ${name} are in your bag. Tap the serving hatch and put them out for guests.`;
}

/** One short clue for the first red chip. Keep splice pairs and undiscovered destinations private. */
export function ingredientHint(inputs: readonly RecipeInput[], materials?: Player['materials']): string | null {
  const missing = inputs.find((i) => i.have < i.need);
  if (!missing) return null;
  const crop = CROP_TYPES.find((c) => c.id === missing.id);
  if (crop) {
    const seeds = materials?.[crop.seed] ?? 0;
    if (seeds > 0) return `${crop.seedName} in bag: ${seeds}. Plant on dirt or grass.`;
    if (crop.seedPrice !== null) {
      const stall = getStall('seed_barrow');
      if (stall) return `${crop.seedName} at ${stall.sign}.`;
    }
    if (crop.spliceOnly) return `Splice seeds for ${crop.name.toLowerCase()}.`;
    return `Plant a ${crop.seedName.toLowerCase()} on your land.`;
  }
  const fish = CATCH_TYPES.find((c) => c.id === missing.id);
  if (fish) {
    const where = fish.only ? whenLabel(fish.when) : null;
    return `${fish.name} · ${fish.only ? 'land water' : 'pond fishing'}${where ? ', ' + where : ''}`;
  }
  if (missing.id === 'pine_bough') return `Pine bough · ${sourceOf(missing.id)}`;
  return null;
}
