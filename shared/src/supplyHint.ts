// A4 OUT OF SUPPLY LINE (docs/PLAN-FIRST-HOUR-13DEC.md "THE CLIFF": turnips gone, nothing servable, no guests, nothing says where turnips
// come from). Pure: when NOTHING can be served and nothing is brewing or cooking, ONE plain line (at most 8 words) names the real missing
// thing and where it comes from: "Out of turnips: grow more on your land". Reads guideStock.ts (mugs, canBrew, canCook) plus the stash and
// the running batches. Null = something can be served (or is on its way): no line.
import { DRINK_TYPES, FOOD_TYPES, CROP_TYPES, isFoodId } from './materials.ts';
import { guideStock } from './guideStock.ts';
import type { TavernState } from './tavern.ts';
import type { MaterialId } from './types.ts';

export interface SupplyInput {
  materials: Partial<Record<MaterialId, number>>;
  tavern: Pick<TavernState, 'taps' | 'tray' | 'stash' | 'brews' | 'cooks'>;
  /** The land is open for this save (staging 'land'): crops grow there. False = the line sends the player to the seed stall. */
  landOpen: boolean;
}

export type SupplyHintKind = 'brew' | 'cook' | 'plant' | 'grow' | 'buy';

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
function cropRecipes(): Partial<Record<MaterialId, number>>[] {
  const drinks = DRINK_TYPES.filter((d) => d.event === undefined && d.baseId === undefined && d.rank === 'common').map((d) => d.inputs as Partial<Record<MaterialId, number>>);
  const dishes = FOOD_TYPES.filter((f) => f.rank === 'common').map((f) => f.inputs);
  return [...drinks, ...dishes].filter((inputs) => {
    const ids = Object.keys(inputs);
    return ids.length > 0 && ids.every((id) => CROP_IDS.has(id));
  });
}

/** The crop that blocks the nearest recipe: the recipe with the smallest shortfall (first in data order on a tie), its most-short input. */
export function missingCrop(materials: Partial<Record<MaterialId, number>>): MaterialId | null {
  let best: { short: number; crop: MaterialId } | null = null;
  for (const inputs of cropRecipes()) {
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

/** THE RULE: the one supply line for now, or null. */
export function supplyHint(i: SupplyInput): SupplyHint | null {
  const t = i.tavern;
  if (t.brews.length > 0 || t.cooks.length > 0) return null; // on its way
  const stock = guideStock({ gems: 0, materials: i.materials, bagFurniture: [], tavern: t });
  if (stock.mugs > 0) return null;
  if (t.stash.some((s) => s.plates > 0)) return null;
  if (Object.entries(i.materials).some(([id, n]) => (n ?? 0) > 0 && isFoodId(id))) return null;
  if (stock.canBrew) return { kind: 'brew', item: null, line: 'Nothing to pour: brew ale at the barrel' };
  if (stock.canCook) return { kind: 'cook', item: null, line: 'Nothing to serve: cook at the stove' };
  const crop = missingCrop(i.materials);
  if (crop === null) return null;
  const type = CROP_TYPES.find((c) => c.id === crop)!;
  const out = `Out of ${cropPlural(type.name)}`;
  if (!i.landOpen) return { kind: 'buy', item: crop, line: `${out}: buy seeds in the square` };
  if ((i.materials[type.seed] ?? 0) > 0) return { kind: 'plant', item: crop, line: `${out}: plant seeds on your land` };
  return { kind: 'grow', item: crop, line: `${out}: grow more on your land` };
}
