import { recipeViewer } from '../../api/recipeViewer.ts';
import { BASE_CATCH_TYPES, FOOD_TYPES, baitFishIds, baitOffers, getCatchType, weekIndexOf, weekStartMs, weighInTarget, type BaitOffer, type MaterialId, knowsRecipe } from '@pixel-hotel/shared';
import { fishSupper } from '../../ui/fishSupper.ts';

/** An empty species means a first outing for any fish. Only a banked cast can advance the goal. */
export interface FishGoal {
  species: string;
  catches: number;
  last: string;
  cm: number;
  best: number;
  previousBest: number;
}

/** The lake and home pond share this pool. Leave weather-only discoveries out of the list. */
const baseFish = BASE_CATCH_TYPES.filter(f => f.kind === 'fish');

/** The fish of the week = the weekly weigh-in's fish (shared weighIn.ts): the bait goal, the catch card and the prize board always name the same one.
 *  It changes Monday at midnight UTC, independently of saved records and selected goals. */
export function weeklyFish(nowMs: number) {
  const week = weekIndexOf(nowMs);
  const { id, name } = weighInTarget(week);
  const endsAt = weekStartMs(week + 1);
  const date = new Date(endsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return { id, name, changes: `${date} UTC`, endsAt };
}

export function knownTargets(records: Readonly<Record<string, number>>) {
  return baseFish.filter(f => (records[f.id] ?? 0) > 0);
}

export function startGoal(species: string, records: Readonly<Record<string, number>>): FishGoal {
  return { species, catches: 0, last: '', cm: 0, best: records[species] ?? 0, previousBest: 0 };
}

export function goalCatch(goal: FishGoal, id: string, cm: number | null, oldBest: number): FishGoal {
  if (cm === null || (goal.species && goal.species !== id) || getCatchType(id).kind !== 'fish') return goal;
  const previousBest = Math.max(oldBest, goal.last === id || goal.species === id ? goal.best : 0);
  return { ...goal, catches: goal.catches + 1, last: id, cm, previousBest, best: Math.max(cm, previousBest) };
}

/** Compare the latest qualifying catch with this species' record before it was banked. */
export function goalComparison(goal: FishGoal): string {
  if (!goal.catches) return '';
  if (!goal.previousBest) return 'First catch';
  const delta = goal.cm - goal.previousBest;
  if (delta === 0) return 'Tied best';
  return delta > 0 ? `Best +${delta} cm` : `${-delta} cm short`;
}

/** Only suggest an owned dish which can roll this species. Keeping the current hook
 * or fishing bare remains free. Actual bait use belongs to the cast API. */
export function goalHook(species: string, pick: BaitOffer | null, materials: Partial<Record<MaterialId, number>>) {
  if (!species || !baseFish.some(f => f.id === species)) return null;
  const fits = (bait: BaitOffer) => baitFishIds(bait.family).includes(species);
  if (pick && fits(pick)) return null;
  const offer = baitOffers(materials).filter(fits).sort((a, b) => b.count - a.count)[0];
  if (offer) return { offer };
  return pick ? { offer: null } : null;
}

export function goalHint(id: string, bait: BaitOffer | null, materials?: Partial<Record<MaterialId, number>>): string {
  if (bait && !baitFishIds(bait.family).includes(id)) return 'Remove bait for this fish.';
  const fish = baseFish.find(f => f.id === id);
  if (!fish) return '';
  if (materials) {
    const now = fishSupper(id, materials);
    if (now) return `Cook now: ${now}`;
    const next = fishSupper(id, { ...materials, [fish.id]: (materials[fish.id] ?? 0) + 1 });
    if (next) return `Catch 1 for ${next}`;
  }
  const recipe = FOOD_TYPES.find(r => knowsRecipe(recipeViewer(), r.id) && Object.hasOwn(r.inputs, id));
  return recipe ? `Try cooking ${recipe.name}` : '';
}
