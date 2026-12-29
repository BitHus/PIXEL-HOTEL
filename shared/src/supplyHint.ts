// A4 OUT OF SUPPLY LINE (docs/PLAN-FIRST-HOUR-13DEC.md "THE CLIFF": turnips gone, nothing servable, no guests, nothing says where turnips
// come from). Pure: when NOTHING can be served and nothing is brewing or cooking, ONE plain line (at most 8 words) names the real missing
// thing and where it comes from: "Out of turnips: grow more on your land". Reads guideStock.ts (mugs, canBrew, canCook) plus the stash and
// the running batches. Null = something can be served (or is on its way): no line.
import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import { GUIDE_LOW_MUGS } from './config/guideV2.ts';
import { DRINK_TYPES, FOOD_TYPES, CROP_TYPES, isDrinkId, isFoodId } from './materials.ts';
import { guideStock } from './guideStock.ts';
import { defaultMenuEntry, type TavernState } from './tavern.ts';
import { stockFor } from './taps.ts';
import { stashStockFor } from './stash.ts';
import type { MaterialId } from './types.ts';

export interface SupplyInput {
  materials: Partial<Record<MaterialId, number>>;
  tavern: Pick<TavernState, 'taps' | 'tray' | 'trip' | 'stash' | 'brews' | 'cooks'> & Partial<Pick<TavernState, 'guests' | 'menu'>>;
  /** The client reads these separately, since the tavern view omits menu choices. */
  menuRows?: readonly { id: MaterialId; on: boolean }[];
  /** The land is open for this save (staging 'land'): crops grow there. False = the line sends the player to the seed stall. */
  landOpen: boolean;
  /** Whose recipes count (absent = every recipe). */
  who?: RecipeKnower;
}

export type SupplyHintKind = 'tap' | 'counter' | 'menu' | 'brew' | 'cook' | 'plant' | 'grow' | 'buy';

export interface SupplyHint {
  kind: SupplyHintKind;
  /** The missing crop (plant / grow / buy), else null. */
  item: MaterialId | null;
  line: string;
}

/** "Turnip" -> "turnips", "Potato" -> "potatoes", "Berry" -> "berries". */
export function cropPlural(name: string): string {
  const n = name.toLowerCase();
  if (/[^aeiou]o$/.test(n)) return `${n}es`;
  if (/[^aeiou]y$/.test(n)) return `${n.slice(0, -1)}ies`;
  if (/(s|x|ch|sh)$/.test(n)) return `${n}es`;
  return `${n}s`;
}

/** Crops whose seeds the Seed Barrow sells (a missing crop the player can actually get). */
const CROP_IDS: ReadonlySet<string> = new Set(CROP_TYPES.filter((c) => c.seedPrice !== null).map((c) => c.id));

/** The plain COMMON recipes made only of buyable crops (fresh drinks without an event, then dishes), in data order: root ale and roasted
 * turnip first, so a newcomer hears about the crops they already know. */
function cropRecipes(who?: RecipeKnower): Partial<Record<MaterialId, number>>[] {
  const drinks = DRINK_TYPES.filter((d) => d.event === undefined && d.baseId === undefined && d.rank === 'common' && knowsRecipe(who, d.id)).map((d) => d.inputs as Partial<Record<MaterialId, number>>);
  const dishes = FOOD_TYPES.filter((f) => f.rank === 'common' && knowsRecipe(who, f.id)).map((f) => f.inputs);
  return [...drinks, ...dishes].filter((inputs) => {
    const ids = Object.keys(inputs);
    return ids.length > 0 && ids.every((id) => CROP_IDS.has(id));
  });
}

/** The crop that blocks the nearest recipe: the recipe with the smallest shortfall (first in data order on a tie), its most-short input. */
export function missingCrop(materials: Partial<Record<MaterialId, number>>, who?: RecipeKnower): MaterialId | null {
  let best: { short: number; crop: MaterialId } | null = null;
  for (const inputs of cropRecipes(who)) {
    let short = 0;
    let worst: { id: MaterialId; n: number } | null = null;
    for (const [id, need] of Object.entries(inputs) as [MaterialId, number][]) {
      const gap = Math.max(0, need - (materials[id] ?? 0));
      short += gap;
      if (gap > 0 && (worst === null || gap > worst.n)) worst = { id, n: gap };
    }
    if (worst && (best === null || short < best.short)) best = { short, crop: worst.id };
  }
  return best?.crop ?? null;
}

/** T14-2 (tester 14 Dec): the next BREW, looked at before the bar runs dry. Null = some plain crop drink can be brewed from the bag now. */
export interface SupplyGoal {
  /** The crop that blocks the nearest drink. */
  crop: MaterialId;
  /** 'land' = its seeds are in the bag and the land is open (plant them); 'square' = the Seed Barrow on the castle square sells them. */
  go: 'land' | 'square';
  title: string;
  why: string;
}

/** T14-2: the plain crop drink with the smallest shortfall (data order on a tie: root ale first) and its most-short crop, with where to get
 *  it. Only points at what exists (the Seed Barrow's seeds, the player's own land): no goods, no price. */
export function supplyGoal(materials: Partial<Record<MaterialId, number>>, landOpen: boolean, who?: RecipeKnower): SupplyGoal | null {
  let best: { short: number; gaps: MaterialId[]; drink: (typeof DRINK_TYPES)[number] } | null = null;
  for (const d of DRINK_TYPES) {
    if (d.event !== undefined || d.baseId !== undefined || d.rank !== 'common' || !knowsRecipe(who, d.id)) continue;
    const inputs = Object.entries(d.inputs) as [MaterialId, number][];
    if (inputs.length === 0 || !inputs.every(([id]) => CROP_IDS.has(id))) continue;
    let short = 0;
    const gaps: MaterialId[] = [];
    for (const [id, need] of inputs) {
      const gap = Math.max(0, need - (materials[id] ?? 0));
      short += gap;
      if (gap > 0) gaps.push(id);
    }
    if (gaps.length === 0) return null; // this one can be brewed now
    if (best === null || short < best.short) best = { short, gaps, drink: d };
  }
  if (best === null) return null;
  const crop = (id: MaterialId) => CROP_TYPES.find((c) => c.id === id)!;
  const drink = best.drink;
  const recipe = (Object.entries(drink.inputs) as [MaterialId, number][]).map(([id, n]) => `${n} ${n === 1 ? crop(id).name.toLowerCase() : cropPlural(crop(id).name)}`).join(' + ');
  // Seeds of a short crop already in the bag can be planted (land open); the others come from the Seed Barrow.
  const plant = landOpen ? best.gaps.filter((id) => (materials[crop(id).seed] ?? 0) > 0) : [];
  const buy = best.gaps.filter((id) => !plant.includes(id));
  const main = buy[0] ?? plant[0]!;
  const title = `Get ${best.gaps.map((id) => cropPlural(crop(id).name)).join(' and ')} for ${drink.name.toLowerCase()}`;
  const parts = [`${drink.name} needs ${recipe}.`];
  for (const id of plant) {
    const seeds = crop(id).seedName.toLowerCase();
    const count = materials[crop(id).seed] ?? 0;
    const label = count === 1 ? seeds.replace(/seeds$/, 'seed') : seeds;
    parts.push(best.gaps.length === 1 ? `Plant your ${count} ${label} on your land.` : `Plant ${seeds} on your land.`);
  }
  if (buy.length > 0) parts.push(`Buy ${buy.map((id) => crop(id).seedName.toLowerCase()).join(' and ')} at the Seed Barrow in Castle Square.`);
  return { crop: main, go: buy.length > 0 ? 'square' : 'land', title, why: parts.join(' ') };
}

/** Puddock's early warning. An empty bar has its own recovery prompt. */
export function lowAleLine(materials: SupplyInput['materials'], tavern: Pick<TavernState, 'taps' | 'brews'>, who?: RecipeKnower): string | null {
  const left = tavern.taps.reduce((sum, tap) => sum + tap.mugs, 0);
  if (!left || left > GUIDE_LOW_MUGS || tavern.brews.length || Object.entries(materials).some(([id, n]) => n && isDrinkId(id))) return null;
  const goal = supplyGoal(materials, true, who);
  if (!goal) return null;
  return `${left === 1 ? 'One mug' : left + ' mugs'} left! ${goal.title}.`;
}

/** 27 DEC: a 'grow' line while neither seed nor plant is there sent the player to a bare field: the seeds come from the square. */
export function buyInstead(h: SupplyHint): SupplyHint {
  return h.kind === 'grow' ? { ...h, kind: 'buy', line: h.line.replace(GROW_WORDS, BUY_WORDS) } : h;
}
const GROW_WORDS = 'grow more on your land';
const BUY_WORDS = 'buy seeds in the square';

/** The goods are there, they only have to go on the tap or the counter: one press away, so the line stays until it is done. */
export const isRestock = (h: SupplyHint | null): boolean => h?.kind === 'tap' || h?.kind === 'counter';

/** THE RULE: the one supply line for now, or null. */
export function supplyHint(i: SupplyInput): SupplyHint | null {
  const t = i.tavern;
  // Match serveReady: only unreserved stock and batches on the menu attract new guests.
  const on = (id: MaterialId) => i.menuRows?.find(r => r.id === id)?.on ?? t.menu?.[id]?.on ?? defaultMenuEntry(id).on;
  if (t.brews.some(b => on(b.drink)) || t.cooks.some(c => on(c.food))) return null;
  const stockView = { taps: t.taps, stash: t.stash, guests: t.guests ?? [], tray: t.tray ?? [], trip: t.trip };
  const available = [
    ...t.taps.map(x => x.drink).filter(id => stockFor(stockView, id) > 0),
    ...t.stash.map(x => x.dish).filter(id => stashStockFor(stockView, id) > 0),
  ];
  if (available.some(on)) return null;
  if (available.length) return { kind: 'menu', item: null, line: 'Register → Menu: turn stocked items on.' };
  // 27 DEC (play test: seven ales in the bag, both taps dry, no guest came and nothing said why): what is only in the bag serves nobody
  // (serveReady.ts canServeSoon), so the line says where it goes.
  if (Object.entries(i.materials).some(([id, n]) => (n ?? 0) > 0 && isDrinkId(id))) return { kind: 'tap', item: null, line: 'Tap to refill your taps.' };
  if (Object.entries(i.materials).some(([id, n]) => (n ?? 0) > 0 && isFoodId(id))) return { kind: 'counter', item: null, line: 'Tap to restock the food counter.' };
  if (t.brews.length || t.cooks.length) return { kind: 'menu', item: null, line: 'Collect, restock, then check Register → Menu.' };
  const stock = guideStock({ gems: 0, materials: i.materials, bagFurniture: [], tavern: t, ...(i.who ? { who: i.who } : {}) });
  if (stock.canBrew) return { kind: 'brew', item: null, line: 'Brew a drink at the barrel.' };
  if (stock.canCook) return { kind: 'cook', item: null, line: 'Nothing to serve: cook at the stove' };
  const crop = missingCrop(i.materials, i.who);
  if (crop === null) return null;
  const type = CROP_TYPES.find((c) => c.id === crop)!;
  const out = `Out of ${cropPlural(type.name)}`;
  if (!i.landOpen) return { kind: 'buy', item: crop, line: `${out}: ${BUY_WORDS}` };
  if ((i.materials[type.seed] ?? 0) > 0) return { kind: 'plant', item: crop, line: `${out}: plant seeds on your land` };
  return { kind: 'grow', item: crop, line: `${out}: ${GROW_WORDS}` };
}
