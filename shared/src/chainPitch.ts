// GP3-6 CHAIN PITCH + GP3-12 LOOP ARROWS (text side; docs/RESEARCH-GAMEPLAY-3DEC.md, manager 4 Dec): for a material, crop, seed, ore, bar
// or fish, ONE calm line says what it makes next ("Turnip -> brew a root ale at the barrel"), and chainSteps follows that thread 2 to 3
// steps down the loop (seed -> crop -> drink -> the taps). Pure lookups over the existing data (drinks, food + slot dishes, forge, recipes,
// crops, blocks, splice seeds, trees): no new numbers, no timer, no pressure words, no splice result is ever named (spliceClue.ts owns that).
// The bag only picks between options: a recipe the bag can make now beats one it cannot, then the fewest missing inputs, then data order.
import { knowsRecipe } from './recipeKnown.ts';
import { isFamilyBlock } from './blockFamilies.ts';
import { RECIPES, type Recipe } from './crafting.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
import { getClothing } from './clothing.ts';
import { FORGE, forgeSlotOpen, nextPaidPiece } from './forge.ts';
import { getFurnitureType } from './furniture.ts';
import { GEAR_PIECES, type GearPiece } from './gear.ts';
import { getHandWeapon } from './weapons.ts';
import { CROP_TYPES, DRINK_TYPES, FOOD_TYPES, getMaterialType, isMaterialId, materialGroup } from './materials.ts';
import { SPLICE_SEEDS } from './spliceData.ts';
import { findStyle } from './styles.ts';
import { STATION_RECIPES, type StationKind } from './stations.ts';
import { TREE_DATA } from './treeData.ts';
import type { GearId } from './types.ts';

/** What the pitch may look at: the bag's stacks and the gear pieces owned (GameState.player fits). */
export interface ChainFacts {
  materials: Readonly<Record<string, number | undefined>>;
  gear?: readonly string[];
  /** The recipes the player knows: only those are named (absent = every recipe). */
  recipes?: readonly string[];
}

export type ChainStation = 'soil' | 'block' |'land' | 'barrel' | 'stove' | 'mill' | 'prep' | 'oven' | 'forge' | 'workshop' | 'dye' | 'taps' | 'menu';

/** One step of the loop: from an item, what it becomes (null = the loop ends here, e.g. a drink goes on the taps). */
export interface ChainStep {
  from: string;
  makes: string | null;
  station: ChainStation;
  /** The words after the arrow: "brew a root ale at the barrel". */
  phrase: string;
  /** The compact form for an arrow line: "Root ale at the barrel" or "the taps". */
  short: string;
}

/** At most this many steps in a loop line (the bag strip has room for one line). */
export const CHAIN_LINE_MAX = 3;

const AT: Record<ChainStation, string> = {
  soil: 'on soil', block: 'on a block', land: 'on open land', barrel: 'at the barrel', stove: 'at the stove', mill: 'at the hand mill', prep: 'at the prep table', oven: 'in the bread oven',
  forge: 'at the forge', workshop: 'in the workshop', dye: 'at the dye tub', taps: 'at the taps', menu: 'on the menu',
};

/** Display name of any item id (material, furniture, gear, style), else a tidied id. */
function nameOf(id: string): string {
  if (isMaterialId(id)) return getMaterialType(id).name;
  const gear = GEAR_PIECES.find((g) => g.id === id);
  if (gear) return gear.name;
  const weapon = getHandWeapon(id);
  if (weapon) return weapon.name;
  try {
    return getFurnitureType(id).name;
  } catch {
    /* not furniture */
  }
  const style = findStyle('floor', id) ?? findStyle('wall', id);
  if (style) return style.name;
  const clothes = getClothing(id);
  if (clothes) return clothes.name;
  const s = id.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "a root ale", "an oak tree" (lower case). */
const an = (words: string): string => `${/^[aeiou]/.test(words) ? 'an' : 'a'} ${words}`;
/** The item's name with its article: "a root ale", "an iron bar". */
// SPLICE TREE S1: the tree's blocks are materials ("sand", "granite bricks"): no article.
const aName = (id: string): string => (isFamilyBlock(id) ? nameOf(id).toLowerCase() : an(nameOf(id).toLowerCase()));

/** Inputs the bag still lacks for a recipe (the item asked about counts as at least 1 in hand). */
function missing(inputs: Readonly<Record<string, number | undefined>>, f: ChainFacts, self: string): number {
  let out = 0;
  for (const [k, n] of Object.entries(inputs)) {
    const have = Math.max(f.materials[k] ?? 0, k === self ? 1 : 0);
    out += Math.max(0, (n ?? 0) - have);
  }
  return out;
}

/** The best of `options` (fewest missing inputs, then data order); null when there are none. */
function best<T>(options: readonly T[], inputsOf: (o: T) => Readonly<Record<string, number | undefined>>, f: ChainFacts, self: string): T | null {
  let pick: T | null = null;
  let pickMiss = Number.POSITIVE_INFINITY;
  for (const o of options) {
    const m = missing(inputsOf(o), f, self);
    if (m < pickMiss) {
      pick = o;
      pickMiss = m;
    }
  }
  return pick;
}

const step = (from: string, makes: string | null, station: ChainStation, phrase: string): ChainStep => ({
  from, makes, station, phrase: `${phrase} ${AT[station]}`, short: makes ? `${nameOf(makes)} ${AT[station]}` : AT[station].replace(/^(at|on|in) /, ''),
});

const GOODS: ReadonlySet<string> = new Set(['flour', 'sugar', 'dough', 'bread']);

/** A crop, fish or kitchen ingredient: the drink (barrel) or dish (stove) it goes into. Event drinks are left out (they come and go). */
function kitchenStep(id: string, f: ChainFacts): ChainStep | null {
  type Opt = { id: string; inputs: Readonly<Record<string, number | undefined>>; station: 'barrel' | 'stove' | StationKind; verb: string };
  const opts: Opt[] = [
    ...DRINK_TYPES.filter((d) => !d.event && knowsRecipe(f, d.id) && (d.inputs as Record<string, number>)[id]).map((d): Opt => ({ id: d.id, inputs: d.inputs, station: 'barrel', verb: 'brew' })),
    ...FOOD_TYPES.filter((d) => !d.at && knowsRecipe(f, d.id) && (d.inputs as Record<string, number>)[id]).map((d): Opt => ({ id: d.id, inputs: d.inputs, station: 'stove', verb: 'cook' })),
    // The kitchen chain comes after the plain dishes: a new player hears of the pot first.
    ...STATION_RECIPES.filter((r) => (r.inputs as Record<string, number>)[id]).map((r): Opt => ({ id: r.makes, inputs: r.inputs, station: r.station, verb: r.station === 'mill' ? 'grind' : r.station === 'oven' ? 'bake' : 'make' })),
  ];
  const o = best(opts, (x) => x.inputs, f, id);
  if (!o) return null;
  return step(id, o.id, o.station, `${o.verb} ${GOODS.has(o.id) ? nameOf(o.id).toLowerCase() : aName(o.id)}`);
}

/** A bar: the next forge piece (per open slot) that uses it, the one closest to done first. */
function forgeStep(id: string, f: ChainFacts): ChainStep | null {
  const gear = (f.gear ?? []) as GearId[];
  const slots = [...new Set(GEAR_PIECES.map((g) => g.slot))].filter((s) => forgeSlotOpen(s));
  const opts = slots.map((s) => nextPaidPiece(gear, s)).filter((p): p is GearPiece => p !== null && (p.bars as Record<string, number>)[id] !== undefined);
  const p = best(opts, (x) => x.bars, f, id);
  return p ? step(id, p.id, 'forge', `make ${aName(p.id)}`) : null;
}

/** A material or block: a workshop recipe that uses it. */
function workshopStep(id: string, f: ChainFacts): ChainStep | null {
  const r = best<Recipe>(RECIPES.filter((x) => x.station !== 'order' && (x.inputs as Record<string, number>)[id]), (x) => x.inputs, f, id);
  if (!r) return null;
  return step(id, r.makes, r.station === 'dye' ? 'dye' : 'workshop', `make ${aName(r.makes)}`);
}

/** Planting: "plant it on soil, it grows a turnip" / short "Turnip, grown". `makes` null = what grows is not a bag item (a tree, furniture, clothes). */
const plant = (from: string, makes: string | null, station: ChainStation, grows: string, growsName: string): ChainStep => ({
  from, makes, station, phrase: `plant it ${AT[station]}, it grows ${grows}`, short: `${growsName}, grown`,
});

/** A seed: what it grows (never a splice result: spliceClue.ts owns those). */
function seedStep(id: string): ChainStep | null {
  const crop = CROP_TYPES.find((c) => c.seed === id);
  if (crop) return plant(id, crop.id, 'soil', aName(crop.id), crop.name);
  const block = BLOCK_TYPES.find((b) => b.seedId === id);
  // SPLICE TREE S1: the tree's long names ("Mossy granite bricks") would make the line too long twice over: the seed's name already says it.
  if (block && isFamilyBlock(block.id)) return { ...plant(id, block.id, 'block', aName(block.id), block.name), phrase: `plant it ${AT.block} to grow it` };
  if (block) return plant(id, block.id, 'block', aName(block.id), block.name);
  const tree = TREE_DATA.find((t) => `${t.id}_sapling` === id);
  if (tree) return plant(id, null, 'land', an(`${tree.name.toLowerCase()} tree`), `${tree.name} tree`);
  const sp = SPLICE_SEEDS.find((s) => s.id === id);
  if (sp) return plant(id, sp.grows.kind === 'material' ? sp.grows.id : null, 'block', aName(sp.grows.id), nameOf(sp.grows.id));
  return null;
}

const ORES = new Map<string, string>(FORGE.smelting.map((s) => [s.ore, s.bar]));
const BARS = new Set<string>(FORGE.smelting.map((s) => s.bar));

/** The next step of the loop for one item, or null when the data has none for it. */
export function chainStep(f: ChainFacts, id: string): ChainStep | null {
  if (!isMaterialId(id)) return null;
  const bar = ORES.get(id);
  if (bar) return step(id, bar, 'forge', `smelt ${FORGE.orePerBar} into ${aName(bar)}`);
  if (BARS.has(id)) return forgeStep(id, f);
  switch (materialGroup(id)) {
    case 'seed':
      return seedStep(id);
    case 'crop':
    case 'fish':
      return kitchenStep(id, f) ?? workshopStep(id, f);
    case 'drink':
      return step(id, null, 'taps', 'pour it for your guests');
    case 'food':
      return step(id, null, 'menu', 'serve it to your guests');
    case 'material':
    case 'block':
    case 'thing':
      return workshopStep(id, f);
    default:
      return null;
  }
}

/** Up to `max` steps down the loop from `id` (each step's output is the next step's input); never loops back on itself. */
export function chainSteps(f: ChainFacts, id: string, max = CHAIN_LINE_MAX): ChainStep[] {
  const out: ChainStep[] = [];
  const seen = new Set<string>([id]);
  let cur: string | null = id;
  while (cur !== null && out.length < max) {
    const s = chainStep(f, cur);
    if (!s) break;
    out.push(s);
    if (s.makes === null || seen.has(s.makes)) break;
    seen.add(s.makes);
    cur = s.makes;
  }
  return out;
}

/** GP3-6: the one-line pitch, "Turnip -> brew a root ale at the barrel"; null when the item leads nowhere in the data. */
export function chainPitch(f: ChainFacts, id: string): string | null {
  const s = chainStep(f, id);
  return s ? `${nameOf(id)} -> ${s.phrase}` : null;
}

/** GP3-12: the loop arrows on one line for an item card or the bag strip, "Next: Root ale at the barrel -> the taps"; null when none. */
export function chainLine(f: ChainFacts, id: string, max = CHAIN_LINE_MAX): string | null {
  const steps = chainSteps(f, id, max);
  return steps.length > 0 ? `Next: ${steps.map((s) => s.short).join(' -> ')}` : null;
}
