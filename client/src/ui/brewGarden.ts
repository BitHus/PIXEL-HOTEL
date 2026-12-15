import { CROP_TYPES, getMaterialType, spliceLineage, type BrewCard, type MaterialId, type SeedId } from '@pixel-hotel/shared';

type Bag = Partial<Record<MaterialId, number>>;

/** Cheap eligibility check for closed cards. Build the lineage index only on demand. */
export function gardenInputs(card: BrewCard) {
  return card.inputs.flatMap((input) => {
    const crop = CROP_TYPES.find((c) => c.id === input.id);
    return crop?.spliceOnly ? [{ crop, input }] : [];
  });
}

/** Prefer a discovered pair the keeper can make now. Never send a hidden pair to the DOM. */
function gardenPair(seed: SeedId, bag: Bag, found: readonly string[]) {
  const lineage = spliceLineage(seed, found, {});
  if (!lineage) return null;
  const stock = (id: SeedId) => ({ id, name: getMaterialType(id).name, count: bag[id] ?? 0 });
  let best: SeedId[] = [];
  let score = -1;
  for (const { a, b, found: known } of lineage.lines) {
    if (!known) continue;
    const available = Number((bag[a] ?? 0) > 0) + Number((bag[b] ?? 0) > 0);
    if (available > score) {
      best = [a, b];
      score = available;
    }
    if (score === 2) break;
  }
  return best.map(stock);
}

export function brewGarden(card: BrewCard, bag: Bag, found: readonly string[]) {
  const crops = gardenInputs(card).map(({ crop, input }) => {
    const seeds = bag[crop.seed] ?? 0;
    const parents = gardenPair(crop.seed, bag, found);
    return { name: crop.name, have: input.have, need: input.need, seeds, parents };
  });
  const missing = card.inputs.find((i) => i.short);
  const next = (bag[card.id] ?? 0) > 0 ? 'Load your mugs on a tap to serve.'
    : !missing ? 'Brew a batch, then collect the mugs.'
    : `Grow more ${getMaterialType(missing.id).name.toLowerCase()} (short ${missing.need - missing.have}).`;
  return { crops, next };
}
