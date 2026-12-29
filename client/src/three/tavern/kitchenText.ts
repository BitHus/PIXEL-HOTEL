import { CATCH_TYPES, CROP_TYPES, getMaterialType, getStall, stationMaking, type StationKind, sourceOf, whenLabel, type MaterialId, type Player } from '@pixel-hotel/shared';
import { squareEnabled } from '../square/squareFlag.ts';

// The square is a per-page choice. Worlds opens its stall map only after stepping outside.
const seedStall = squareEnabled() ? getStall('seed_barrow') : null;

// I2 FIRST 10 MINUTES: the stove's collect line. It names the piece the player can SEE and tap (the serving hatch; its panel is the
// food stash) and reads right for one dish or many (it said "1 x Roasted turnip are in your bag. Put them in the food stash.").

/** The toast after a stove batch is collected into the bag. */
export function dishCollectedText(qty: number, name: string): string {
  return qty === 1
    ? `${name} is in your bag. Tap the food counter and put it out for guests.`
    : `${qty} x ${name} are in your bag. Tap the food counter and put them out for guests.`;
}

/** THE KITCHEN CHAIN: which work place makes a missing ingredient, and from what. */
const MADE: Readonly<Record<StationKind, (from: string) => string>> = {
  mill: (from) => `Grind ${from} on the hand mill.`,
  prep: (from) => `Make it from ${from} on the prep table.`,
  oven: (from) => `Bake it from ${from} in the bread oven.`,
};

/** Where a missing ingredient comes from. Keep splice pairs and undiscovered destinations private. */
export function ingredientHint(id: MaterialId, materials: Player['materials'] = {}, landOpen = true): string | null {
  if (id === 'flour') return MADE.mill('2 wheat or 2 barley');
  const made = stationMaking(id);
  if (made && !made.dish) return MADE[made.station](getMaterialType(Object.keys(made.inputs)[0] as MaterialId).name.toLowerCase());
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
