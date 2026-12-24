// 3.1 TRIP LINE + EXIT CARD + HAUL VALUE (DP9, PW10, FPW4; ROADMAP wave 3). Pure, display only: nothing here pays or takes anything.
// - pickTripGoal: "what this trip is for" at the mine / crypt entry and in the run HUD. The mine aims at the NEXT forge piece closest to
//   done (bars owned + whole bars the ore makes, FORGE.orePerBar); the crypt at the crafting recipe made ONLY of crypt loot materials
//   (every input drops from a loot table) closest to done. Ties: the smaller total need, then data order.
// - tripProgress: the same goal with the run bag counted in ("Iron sword: 4 of 5 bars (+1 this trip)") for the exit card.
// - haulValue: the whole bag "worth about N cooked or forged": ore as its share of a bar, a crop as its best share of a dish or a brew,
//   everything else its baseValue, furniture its baseValue, plus the bag's gold and gems.

import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import { RECIPES } from './crafting.ts';
import { LOOT_TABLES } from './dungeon/loot.ts';
import type { RunBag } from './dungeon/run.ts';
import { FORGE, nextPaidPiece } from './forge.ts';
import { getFurnitureType } from './furniture.ts';
import type { GearSlot } from './gear.ts';
import { DRINK_TYPES, FOOD_TYPES, getMaterialType, isMaterialId } from './materials.ts';
import { styleKey } from './newPlayer.ts';
import type { GearId, MaterialId } from './types.ts';

export type TripPlace = 'mine' | 'crypt';

/** The goal of a trip: a forge piece (mine) or a crafting recipe (crypt). `needs` = what it takes in total. */
export interface TripGoal {
  kind: 'forge' | 'craft';
  id: string;
  name: string;
  needs: Partial<Record<MaterialId, number>>;
  /** The word after the count: "bars", or the one input's name ("bone"), or "parts" for mixed inputs. */
  unit: string;
}

export interface TripProgress {
  goal: TripGoal;
  /** Counted toward the goal (each input capped at its need). */
  have: number;
  need: number;
  /** Added by the bag passed in (0 without a bag). */
  gained: number;
  done: boolean;
  /** "Iron sword: 3 of 5 bars", "(+1 this trip)" when the bag added some, "ready" wording when done. */
  text: string;
}

/** The parts of the player the trip line reads. */
export interface TripPlayer {
  materials: Partial<Record<MaterialId, number>>;
  gear: readonly GearId[];
  unlockedStyles: readonly string[];
}

/** The order slots are tried in when two forge goals are equally close. */
const FORGE_SLOTS: readonly GearSlot[] = ['weapon', 'armor', 'pickaxe', 'rod', 'axe'];

/** Every item a crypt loot table can drop (materials and furniture ids alike). */
const CRYPT_LOOT = new Set(LOOT_TABLES.flatMap((t) => t.drops.map((d) => d.item)));

/** Bag materials as a count map (furniture slots ignored). */
export function bagMaterials(bag: RunBag | null | undefined): Partial<Record<MaterialId, number>> {
  const out: Partial<Record<MaterialId, number>> = {};
  for (const s of bag?.slots ?? []) if (s.kind === 'material') out[s.id] = (out[s.id] ?? 0) + s.qty;
  return out;
}

function count(mats: Partial<Record<MaterialId, number>>, extra: Partial<Record<MaterialId, number>>, id: MaterialId): number {
  return (mats[id] ?? 0) + (extra[id] ?? 0);
}

/** How much of one input is counted: bars include the whole bars the matching ore makes. */
function amountOf(goal: TripGoal, id: MaterialId, mats: Partial<Record<MaterialId, number>>, extra: Partial<Record<MaterialId, number>>): number {
  let n = count(mats, extra, id);
  if (goal.kind === 'forge') {
    const smelt = FORGE.smelting.find((s) => s.bar === id);
    if (smelt) n += Math.floor(count(mats, extra, smelt.ore) / FORGE.orePerBar);
  }
  return n;
}

function measure(goal: TripGoal, mats: Partial<Record<MaterialId, number>>, extra: Partial<Record<MaterialId, number>> = {}): { have: number; need: number } {
  let have = 0;
  let need = 0;
  for (const [id, n] of Object.entries(goal.needs) as [MaterialId, number][]) {
    need += n;
    have += Math.min(n, amountOf(goal, id, mats, extra));
  }
  return { have, need };
}

function unitOf(needs: Partial<Record<MaterialId, number>>, forge: boolean): string {
  if (forge) return 'bars';
  const ids = Object.keys(needs) as MaterialId[];
  return ids.length === 1 ? getMaterialType(ids[0]!).name.toLowerCase() : 'parts';
}

/** The candidate goals of a place, in data order. */
export function tripCandidates(p: TripPlayer, place: TripPlace): TripGoal[] {
  if (place === 'mine') {
    const out: TripGoal[] = [];
    for (const slot of FORGE_SLOTS) {
      const piece = nextPaidPiece(p.gear, slot);
      if (piece) out.push({ kind: 'forge', id: piece.id, name: piece.name, needs: piece.bars as Partial<Record<MaterialId, number>>, unit: 'bars' });
    }
    return out;
  }
  return RECIPES.filter((r) => (r.station ?? 'crafting') === 'crafting')
    .filter((r) => Object.keys(r.inputs).every((id) => CRYPT_LOOT.has(id)))
    .filter((r) => r.makesKind === 'furniture' || r.makesKind === 'material' || !p.unlockedStyles.includes(styleKey(r.makesKind, r.makes)))
    .map((r): TripGoal => {
      const name = r.makesKind === 'furniture' ? getFurnitureType(r.makes).name : r.makes.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
      return { kind: 'craft', id: r.id, name, needs: r.inputs, unit: unitOf(r.inputs, false) };
    });
}

/** "What this trip is for": the unfinished goal closest to done (ties: the smaller need, then data order). Null = nothing left to aim at. */
export function pickTripGoal(p: TripPlayer, place: TripPlace): TripGoal | null {
  let best: { goal: TripGoal; frac: number; need: number } | null = null;
  for (const goal of tripCandidates(p, place)) {
    const { have, need } = measure(goal, p.materials);
    if (need <= 0 || have >= need) continue;
    const frac = have / need;
    if (!best || frac > best.frac || (frac === best.frac && need < best.need)) best = { goal, frac, need };
  }
  return best?.goal ?? null;
}

/** The goal's progress; with a bag, its materials count too and `gained` says how much they added. */
export function tripProgress(p: TripPlayer, goal: TripGoal, bag?: Partial<Record<MaterialId, number>>): TripProgress {
  const before = measure(goal, p.materials);
  const after = bag ? measure(goal, p.materials, bag) : before;
  const gained = after.have - before.have;
  const done = after.have >= after.need;
  const verb = goal.kind === 'forge' ? 'forge it at home' : 'craft it at home';
  const base = done ? `${goal.name}: all ${after.need} ${goal.unit}, ${verb}` : `${goal.name}: ${after.have} of ${after.need} ${goal.unit}`;
  return { goal, have: after.have, need: after.need, gained, done, text: gained > 0 ? `${base} (+${gained} this trip)` : base };
}

/** One input as a share of what it can become: ore -> its share of a bar, a crop -> its best share of a dish or a brew. */
export function itemWorth(id: MaterialId, who?: RecipeKnower): number {
  const own = getMaterialType(id).baseValue;
  let best = own;
  const smelt = FORGE.smelting.find((s) => s.ore === id);
  if (smelt && isMaterialId(smelt.bar)) best = Math.max(best, getMaterialType(smelt.bar).baseValue / FORGE.orePerBar);
  for (const f of FOOD_TYPES) {
    const n = f.inputs[id];
    if (!n || !knowsRecipe(who, f.id)) continue;
    const total = Object.values(f.inputs).reduce((a, b) => a + (b ?? 0), 0);
    best = Math.max(best, (f.baseValue * n) / total);
  }
  for (const d of DRINK_TYPES) {
    const n = d.inputs[id];
    if (!n || !knowsRecipe(who, d.id)) continue;
    const total = Object.values(d.inputs).reduce((a, b) => a + (b ?? 0), 0);
    best = Math.max(best, (d.baseValue * d.mugs * n) / total);
  }
  return best;
}

export interface HaulValue {
  /** Worth cooked, brewed or forged, plus gold and gems (rounded: whole, to 5 from 100). */
  total: number;
  /** The same bag at plain base values (rounded the same way). */
  plain: number;
  /** True when cooking, brewing or forging adds value over the plain base values. */
  lifted: boolean;
}

function about(n: number): number {
  return n >= 100 ? Math.round(n / 5) * 5 : Math.round(n);
}

/** The whole bag's worth (FPW4): "worth about N cooked or forged". */
export function haulValue(bag: RunBag, who?: RecipeKnower): HaulValue {
  let worth = bag.gold + bag.gems;
  let plain = worth;
  for (const s of bag.slots) {
    if (s.kind === 'material') {
      worth += itemWorth(s.id, who) * s.qty;
      plain += getMaterialType(s.id).baseValue * s.qty;
    } else {
      const v = getFurnitureType(s.typeId).baseValue;
      worth += v;
      plain += v;
    }
  }
  const total = about(worth);
  const p = about(plain);
  return { total, plain: p, lifted: total > p };
}
