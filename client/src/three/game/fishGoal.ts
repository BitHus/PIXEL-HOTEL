import { BASE_CATCH_TYPES, FOOD_TYPES, baitFishIds, getCatchType, type BaitOffer } from '@pixel-hotel/shared';

/** An empty species means a first outing for any fish. Only a banked cast can advance the goal. */
export interface FishGoal {
  species: string;
  catches: number;
  last: string;
  cm: number;
  best: number;
}

/** The lake and home pond share this pool. Leave weather-only discoveries out of the list. */
export function knownTargets(records: Readonly<Record<string, number>>) {
  return BASE_CATCH_TYPES.filter(f => f.kind === 'fish' && (records[f.id] ?? 0) > 0);
}

export function startGoal(species: string, records: Readonly<Record<string, number>>): FishGoal {
  return { species, catches: 0, last: '', cm: 0, best: records[species] ?? 0 };
}

export function goalCatch(goal: FishGoal, id: string, cm: number | null, oldBest: number): FishGoal {
  if (cm === null || (goal.species && goal.species !== id) || getCatchType(id).kind !== 'fish') return goal;
  const previous = goal.last === id || goal.species === id ? goal.best : 0;
  return { ...goal, catches: goal.catches + 1, last: id, cm, best: Math.max(cm, oldBest, previous) };
}

export function goalHint(id: string, bait: BaitOffer | null): string {
  if (bait && !baitFishIds(bait.family).includes(id)) return 'Remove bait for this fish.';
  const recipe = FOOD_TYPES.find(r => Object.hasOwn(r.inputs, id));
  return recipe ? `For supper: ${recipe.name}` : '';
}
