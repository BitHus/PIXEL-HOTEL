import type { FoodType, MaterialId, Player } from '@pixel-hotel/shared';

/** Compare only recipes already visible in Cook with. The first is a met regular's
 * request, the second is a dish we can serve from stock or make with the same crop. */
export function cropPair(
  crop: MaterialId | undefined, visible: readonly FoodType[], ready: readonly FoodType[],
  requests: ReadonlyMap<string, string>, bag: Player['materials'], available?: (id: FoodType['id']) => number,
) {
  const pair = new Map<FoodType['id'], { bag: number; hatch: number }>();
  if (!crop || !bag[crop] || !requests.size || !available) return pair;
  const options = visible.filter(f => Object.hasOwn(f.inputs, crop)).map(food => ({
    food, bag: bag[food.id] ?? 0, hatch: available(food.id),
  }));
  const stocked = (o: typeof options[number]) => o.hatch + o.bag > 0;
  const wanted = options.filter(o => requests.has(o.food.id));
  const first = wanted.find(stocked) ?? wanted[0];
  if (!first) return pair;
  const others = options.filter(o => o !== first);
  const second = others.find(stocked) ?? others.find(o => ready.some(f => f.id === o.food.id));
  for (const o of [first, second]) {
    if (o) pair.set(o.food.id, { bag: o.bag, hatch: o.hatch });
  }
  return pair;
}
