// THE COUNTER SLATE (tavern comforts, 23 Dec): what every empty tap and plate slot needs next. Pure: it reads the taps, the stash, the
// machines and the bag; nothing is stored and no rule changes. A slot that ran dry asks for what it held; a slot that never held anything
// gets the best idea: what a guest waits for, what lies in the bag, what is on the fire, what can be made, else the recipe that lacks least.
import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import type { TavernView } from './api.ts';
import { brewCards } from './brewing.ts';
import { canCookWith } from './cooking.ts';
import { STASH_SLOTS, TAP_SLOTS } from './config.ts';
import { orderNeeds } from './hatchNeeds.ts';
import { FOOD_TYPES, getDrinkType, getFoodType, getMaterialType, isBaseDrinkId, isDrinkId, isFoodId } from './materials.ts';
import { recalled, type SlotKind } from './slotMemo.ts';
import { slotOfDish, slotShadowed } from './slotRecipes.ts';
import { stashSlotOf } from './stash.ts';
import { tapOf } from './taps.ts';
import { STATION_RECIPES, stationMaking } from './stations.ts';
import type { DrinkId, FoodId, MaterialId } from './types.ts';

type Bag = Partial<Record<MaterialId, number>>;

/** bag: put it out; ready: collect it; making: wait; make: everything is there; busy: everything is there but no free machine; missing: `lacks`; cellar: an aged drink, it ripens on a rack. */
export type SlotNeedState = 'bag' | 'ready' | 'making' | 'make' | 'busy' | 'missing' | 'cellar';

export interface SlotNeed {
  kind: SlotKind;
  uid: number;
  slot: number;
  item: FoodId | DrinkId;
  state: SlotNeedState;
  /** bag: how many are in the bag. */
  have: number;
  /** making, busy: ms until that machine is done (0 = its batch waits to be collected). */
  leftMs: number;
  /** ready, making, busy: that machine. */
  machineUid?: number;
  lacks: { id: MaterialId; count: number }[];
}

export type SlotNeedView = Pick<TavernView, 'taps' | 'stash' | 'lastLoaded' | 'brews' | 'cooks' | 'guests' | 'tray'> & Partial<Pick<TavernView, 'craved' | 'works'>>;
export interface SlotPieces {
  taps: readonly number[];
  stash: readonly number[];
  stoves: readonly number[];
  barrels: readonly number[];
  /** THE KITCHEN CHAIN: the ovens (stations.ts); absent = none. */
  ovens?: readonly number[];
}

/** How far away one missing ingredient is: a glowcap from the crypt is no idea for a first evening. */
const FAR = { common: 1, rare: 3, ultra_rare: 6, legendary: 10 } as const;
const RANK: Record<SlotNeedState, number> = { bag: 0, ready: 1, making: 2, make: 3, busy: 4, cellar: 5, missing: 6 };

const baked = (id: string): boolean => stationMaking(id)?.station === 'oven';
/** A dish of the kitchen chain is an idea only once its ingredients are there (like a free-slot dish): the mill comes later. */
const GOODS: ReadonlySet<string> = new Set(STATION_RECIPES.filter((r) => !r.dish).map((r) => r.makes));
const chained = (id: FoodId): boolean => Object.keys(getFoodType(id).inputs).some((i) => GOODS.has(i));

export function slotNeeds(view: SlotNeedView, pieces: SlotPieces, bag: Bag, now: number, eventOpen = false, who?: RecipeKnower): SlotNeed[] {
  const empty = [
    ...pieces.taps.flatMap((uid) => Array.from({ length: TAP_SLOTS }, (_, slot) => ({ kind: 'tap' as const, uid, slot })).filter((s) => !tapOf(view.taps, uid, s.slot))),
    ...pieces.stash.flatMap((uid) => Array.from({ length: STASH_SLOTS }, (_, slot) => ({ kind: 'stash' as const, uid, slot })).filter((s) => !stashSlotOf(view.stash, uid, s.slot))),
  ];
  if (empty.length === 0) return [];
  // What is out already, or asked for by another slot, is not an idea for this one. Two ideas never count on the same turnip.
  const taken = new Set<string>([...view.taps.map((t) => t.drink), ...view.stash.map((s) => s.dish)]);
  const left: Bag = { ...bag };
  const wanted = new Set<string>([...orderNeeds(view).map((n) => n.item), ...(view.craved ?? [])]);

  const look = (item: FoodId | DrinkId): Pick<SlotNeed, 'state' | 'have' | 'leftMs' | 'machineUid' | 'lacks'> => {
    const have = bag[item] ?? 0;
    const none = { have, leftMs: 0, lacks: [] };
    if (have > 0) return { ...none, state: 'bag' };
    if (isDrinkId(item) && !isBaseDrinkId(item)) return { ...none, state: 'cellar' };
    const batches = isDrinkId(item)
      ? view.brews.map((b) => ({ uid: b.barrelUid, item: b.drink as string, readyAt: b.readyAt }))
      : baked(item)
        ? (view.works ?? []).filter((w) => pieces.ovens?.includes(w.uid)).map((w) => ({ uid: w.uid, item: w.recipe, readyAt: w.readyAt }))
        : view.cooks.map((c) => ({ uid: c.stoveUid, item: c.food as string, readyAt: c.readyAt }));
    const soonest = batches.sort((a, b) => a.readyAt - b.readyAt);
    const mine = soonest.find((b) => b.item === item);
    if (mine) return { ...none, state: mine.readyAt <= now ? 'ready' : 'making', leftMs: Math.max(0, mine.readyAt - now), machineUid: mine.uid };
    const inputs = Object.entries(isDrinkId(item) ? getDrinkType(item).inputs : getFoodType(item).inputs) as [MaterialId, number][];
    const lacks = inputs.map(([id, n]) => ({ id, count: n - (left[id] ?? 0) })).filter((l) => l.count > 0);
    if (lacks.length > 0) return { ...none, state: 'missing', lacks };
    const machines = isDrinkId(item) ? pieces.barrels : baked(item) ? (pieces.ovens ?? []) : pieces.stoves;
    if (machines.some((uid) => !soonest.some((b) => b.uid === uid)) || !soonest[0]) return { ...none, state: 'make' };
    return { ...none, state: 'busy', leftMs: Math.max(0, soonest[0].readyAt - now), machineUid: soonest[0].uid };
  };
  const claim = (item: FoodId | DrinkId): ReturnType<typeof look> => {
    const seen = look(item);
    taken.add(item);
    if (seen.state === 'make' || seen.state === 'busy') {
      for (const [id, n] of Object.entries(isDrinkId(item) ? getDrinkType(item).inputs : getFoodType(item as FoodId).inputs) as [MaterialId, number][]) left[id] = (left[id] ?? 0) - n;
    }
    return seen;
  };
  const best = (kind: SlotKind): FoodId | DrinkId | undefined => {
    // The same lists as the machines' own panels: a free-slot dish only once its ingredient is there, an event drink only in its season.
    const inBag = (Object.keys(bag) as MaterialId[]).filter((id) => (bag[id] ?? 0) > 0);
    const ids: (FoodId | DrinkId)[] = kind === 'tap'
      ? [...brewCards(left, eventOpen, who).map((c) => c.id), ...inBag.filter(isDrinkId)]
      : [...FOOD_TYPES.filter((f) => (bag[f.id] ?? 0) > 0 || (knowsRecipe(who, f.id) && !slotShadowed(f.id) && ((!slotOfDish(f.id) && !chained(f.id)) || canCookWith(left, f)))).map((f) => f.id)];
    const score = (id: FoodId | DrinkId): number => {
      const n = look(id);
      const short = n.lacks.reduce((sum, l) => sum + l.count * FAR[getMaterialType(l.id).rank], 0);
      return (n.state === 'missing' ? 1000 + short * 10 : 0) + (wanted.has(id) ? 0 : 100) + RANK[n.state];
    };
    return [...new Set(ids)].filter((id) => !taken.has(id)).map((id) => ({ id, s: score(id) })).sort((a, b) => a.s - b.s)[0]?.id;
  };

  const out: (SlotNeed | undefined)[] = empty.map((s) => {
    const item = recalled(view.lastLoaded, s.kind, s.uid, s.slot);
    if (!item || taken.has(item) || !(isDrinkId(item) || isFoodId(item))) return undefined;
    return { ...s, item, ...claim(item) };
  });
  return empty.flatMap((s, i) => {
    if (out[i]) return [out[i]!];
    const item = best(s.kind);
    return item ? [{ ...s, item, ...claim(item) }] : [];
  });
}

/** The few the slate has room for: what helps now first, what only waits last. */
export function slateNeeds(needs: readonly SlotNeed[], max: number): SlotNeed[] {
  const order: Record<SlotNeedState, number> = { bag: 0, ready: 1, make: 2, missing: 3, busy: 4, cellar: 5, making: 6 };
  return [...needs].sort((a, b) => order[a.state] - order[b.state]).slice(0, Math.max(0, max));
}
