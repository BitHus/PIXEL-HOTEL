import { CATCH_TYPES, CROP_TYPES, getStall, sourceOf, whenLabel, type MaterialId, type Player } from '@pixel-hotel/shared';
import { squareEnabled } from '../square/squareFlag.ts';

// The square is a per-page choice. Worlds opens its stall map only after stepping outside.
const seedStall = squareEnabled() ? getStall('seed_barrow') : null;

// I2 FIRST 10 MINUTES: the stove's collect line. It names the piece the player can SEE and tap (the serving hatch; its panel is the
// food stash) and reads right for one dish or many (it said "1 x Roasted turnip are in your bag. Put them in the food stash.").

/** The toast after a stove batch is collected into the bag. */
export function dishCollectedText(qty: number, name: string): string {
  return qty === 1
    ? `${name} is in your bag. Tap the serving hatch and put it out for guests.`
    : `${qty} x ${name} are in your bag. Tap the serving hatch and put them out for guests.`;
}

/** Where a missing ingredient comes from. Keep splice pairs and undiscovered destinations private. */
export function ingredientHint(id: MaterialId, materials: Player['materials'] = {}, landOpen = true): string | null {
  const crop = CROP_TYPES.find((c) => c.id === id);
  if (crop) {
    const seeds = materials[crop.seed] ?? 0;
    if (seeds > 0) {
      return `${crop.seedName} in bag: ${seeds}. ${landOpen ? 'Plant on your land, out the garden door.' : 'Serve guests to open your land.'}`;
    }
    if (crop.seedPrice !== null) return seedStall ? `Buy seeds at ${seedStall.sign}, castle square.` : 'Buy seeds in Catalog → Seeds.';
    if (crop.spliceOnly) return 'Splice seeds on your land.';
    return `Grow a ${crop.seedName.toLowerCase()} from a crypt chest.`; // never sold, not splice-only: only the glowcap
  }
  const fish = CATCH_TYPES.find((c) => c.id === id);
  if (fish) {
    const when = fish.only ? whenLabel(fish.when) : null;
    return `Fish ${fish.only ? 'on your land' : 'in the park pond'}${when ? `, ${when}` : ''}.`;
  }
  return sourceOf(id) || null;
}
