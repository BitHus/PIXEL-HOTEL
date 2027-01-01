// FV5 SEED POUCH + FV6 FIELD CARD (docs/PLAN-FARM-REVIVAL-4DEC.md FV5 / FV6). Pure helpers the client only draws:
// - fieldCard(): what the small card says when you hold (or punch too early) a plant: its name, the stage, the time left in words,
//   and up to three plain lines read from the real rules (splice partner + the clue ladder of spliceClue.ts via splicePreview,
//   companion rows of farmCompanions.ts, watering.ts ONLY while watering is switched on). No spoilers: a new mix never names its result.
// - pouchSeeds() / notePouchSeed(): the last seeds you used that you still own (then the rest by count), for the pouch chip.
// No clock, no rng: `now` is passed in.
import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import { CARD_MAX_MS, SEED_POUCH_SLOTS } from './config.ts';
import { readingMs, shortTextMs } from './text.ts';
import { isBlockId } from './blockTypes.ts';
import { companionLine } from './farmCompanions.ts';
import { growthStage, readyInMs, type PlantStage } from './farm.ts';
import { ripeCount, ripeCountText } from './farmRipe.ts';
import { DRINK_TYPES, FIXED_FOOD_TYPES, getMaterialType, isSeedId, materialGroup } from './materials.ts';
import type { Plant } from './room.ts';
import { splicePreview } from './splice.ts';
import { spliceDialogText } from './spliceAsk.ts';
import { isFoodSeed, isSpliceable, seedGrowMs, seedGrows, seedProduct, seedRank } from './seeds.ts';
import { isSaplingId } from './treeData.ts';
import type { Rank, SeedId } from './types.ts';
import { waterProblem } from './watering.ts';

/** The name of what a seed grows (the crop, the block, the drink ...); a seed that grows furniture or clothes keeps its own name. */
export function plantName(seed: SeedId): string {
  try {
    return getMaterialType(seedProduct(seed)).name;
  } catch {
    return seed;
  }
}

/** The time left in plain words (reading pace: short). 0 = ripe. */
export function growLeftWords(leftMs: number): string {
  if (leftMs <= 0) return 'Ripe now';
  if (leftMs < 60_000) return 'Ready in under a minute';
  const min = Math.ceil(leftMs / 60_000);
  if (min < 90) return `Ready in about ${min} min`;
  const h = Math.round(leftMs / 3_600_000);
  return h < 48 ? `Ready in about ${h} h` : `Ready in about ${Math.round(h / 24)} days`;
}

/**
 * SEED CARD (23 Dec, Bouwlijst 22): where a seed goes and when it is ripe, so a player can choose between a quick crop and one for tomorrow.
 * From an hour up it names the part of the day too, counted from the player's own clock (`hour` 0..23, passed in). "About": skills shorten it.
 */
export function seedRipeLine(seed: SeedId, hour: number): string {
  const where = isSaplingId(seed) ? 'Plant it with room around it.' : isFoodSeed(seed) ? 'Plant it in soil.' : 'Plant it on top of a block.';
  const ms = seedGrowMs(seed);
  if (ms < 60_000) return `${where} Ripe in under a minute.`;
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${where} Ripe in about ${min} min.`;
  const h = Math.round(min / 60);
  const at = hour + h;
  const of = at % 24;
  const part = of >= 5 && of < 12 ? 'morning' : of >= 12 && of < 18 ? 'afternoon' : of >= 18 && of < 23 ? 'evening' : 'night';
  const late = part === 'night' && of < 5; // the small hours belong to the evening before
  const days = Math.floor(at / 24) - (late ? 1 : 0) + (late && hour < 5 ? 1 : 0);
  const when = days <= 0 ? (part === 'night' ? 'tonight' : `this ${part}`) : days === 1 ? `tomorrow ${part}` : `in ${days} days`;
  return `${where} Ripe in about ${h} h: plant it now and pick it ${when}.`;
}

const STAGE_WORDS: Record<PlantStage, string> = { sprout: 'Sprout', small: 'Growing', full: 'Ripe' };

export interface FieldCard {
  /** What grows here (a spliced plant: "Turnip + Potato"). */
  title: string;
  rank: Rank;
  stage: PlantStage;
  stageText: string;
  /** "Ready in about 4 min" / "Ripe now". */
  timeText: string;
  ripe: boolean;
  /** At most three short lines: splice partner + clue, companion, watered (only while watering is on), or how to harvest. */
  lines: string[];
}

/** A plain status stays brief. Allow the normal reading pace for any extra guidance below it. */
export function fieldCardMs(card: Pick<FieldCard, 'title' | 'stageText' | 'timeText' | 'lines'>): number {
  if (card.lines.length) return readingMs(card.lines.join(' '));
  return shortTextMs([card.title, card.stageText, card.timeText].join(' '), CARD_MAX_MS);
}

export interface FieldCardInput {
  plant: Plant;
  now: number;
  /** Player.splicesFound (pair keys): the clue ladder. */
  found: readonly string[];
  /** Watering is switched on (WATERING_ENABLED or the trial): only then the card says watered / thirsty. */
  watering: boolean;
  /** FARM 19 DEC C: the craved ids that count now (cravings.ts activeCravings; empty before rank 2). */
  craved?: readonly string[];
  /** FARM 19 DEC C: today's errand (GameAPI getErrand), only its asker and asks are read. */
  errand?: FieldErrand | null;
  /** Who looks: only recipes this player knows are named. */
  who?: RecipeKnower;
}

/** The part of today's errand the field card reads (errands.ts ErrandView fits). */
export interface FieldErrand {
  name: string;
  ask: readonly { id: string; name: string; qty: number; have: number }[];
}

/** The crop a seed grows, or null when it grows something else (a block, a tree, a drink ...). */
function cropOf(seed: SeedId): string | null {
  try {
    const id = seedProduct(seed);
    return materialGroup(id) === 'crop' ? id : null;
  } catch {
    return null;
  }
}

/** The simplest recipe (fewest input kinds, then data order) that uses `crop`. */
function simplest<T extends { inputs: Partial<Record<string, number>> }>(list: readonly T[], crop: string): T | undefined {
  let pick: T | undefined;
  for (const r of list) if (r.inputs[crop] && (!pick || Object.keys(r.inputs).length < Object.keys(pick.inputs).length)) pick = r;
  return pick;
}

/**
 * FARM 19 DEC C: what this crop is for, one calm line read from the data (never a number, never a clock): a craved drink or dish of
 * this week that uses it first ("Guests crave Potato stew this week."), else the simplest drink and dish it goes into ("For the tavern:
 * Root ale, Roasted turnip."). Null for a seed that grows no crop or a crop no recipe uses. Event drinks and aged tiers are left out.
 */
export function fieldUseLine(seed: SeedId, craved: readonly string[] = [], who?: RecipeKnower): string | null {
  const crop = cropOf(seed);
  if (!crop) return null;
  const drinks = DRINK_TYPES.filter((d) => !d.event && d.tier === undefined && knowsRecipe(who, d.id));
  const dishes = FIXED_FOOD_TYPES.filter((f) => knowsRecipe(who, f.id));
  const want = [...drinks, ...dishes].find((r) => craved.includes(r.id) && (r.inputs as Partial<Record<string, number>>)[crop]);
  if (want) return `Guests crave ${want.name} this week.`;
  const names = [simplest(drinks, crop), simplest(dishes, crop)].filter((r) => r !== undefined).map((r) => r.name);
  return names.length > 0 ? `For the tavern: ${names.join(', ')}.` : null;
}

/** FARM 19 DEC C: today's errand asks for this crop and the bag holds too few: "Wat Malten at the square asks for 4 barley." Else null. */
export function fieldErrandLine(seed: SeedId, errand: FieldErrand | null | undefined): string | null {
  const crop = cropOf(seed);
  const a = crop && errand ? errand.ask.find((x) => x.id === crop) : undefined;
  if (!errand || !a || a.have >= a.qty) return null;
  return `${errand.name} at the square asks for ${a.qty} ${a.name.toLowerCase()}.`;
}

export function fieldCard(i: FieldCardInput): FieldCard {
  const { plant, now } = i;
  const stage = growthStage(plant, now);
  const ripe = stage === 'full';
  const lines: string[] = [];
  let title = plantName(plant.seed);
  let rank = seedRank(plant.seed);
  let harvestSeed = plant.with ? null : plant.seed;
  if (plant.with) {
    title = `${plantName(plant.seed)} + ${plantName(plant.with)}`;
    // The clue: what the pair would make, read as if the second seed went in now (the same preview the splice dialog shows).
    const { with: partner, ...first } = plant;
    const p = splicePreview({ ...first, readyAt: Number.POSITIVE_INFINITY }, partner, i.found, now);
    rank = p.rank ?? rank;
    const t = spliceDialogText(p);
    if (t.resultId && isSeedId(t.resultId)) {
      lines.push(`It grows into ${plantName(t.resultId)}.`);
      // Only a known block splice yields the result's normal harvest range.
      const made = seedGrows(t.resultId);
      if (made.kind === 'material' && isBlockId(made.id)) harvestSeed = t.resultId;
    } else if (t.clueText) lines.push(t.clueText);
    else lines.push('Something new grows here.');
  } else if (!ripe && isSpliceable(plant.seed)) {
    lines.push('Tap it with another seed to splice.');
  }
  if (!plant.with) {
    if (plant.companion) lines.push('A good neighbour made it grow faster.');
    else if (!ripe) {
      const c = companionLine(plant.seed, (id) => plantName(id as SeedId));
      if (c) lines.push(`${c}.`);
    }
  }
  if (i.watering && !ripe && !plant.with) {
    const w = waterProblem(plant, now, true);
    if (w === null) lines.push('Thirsty: water it to grow faster.');
    else if (w === 'watered') lines.push('Watered.');
  }
  if (ripe) {
    const amount = harvestSeed ? ` (${ripeCountText(ripeCount({ seed: harvestSeed }))})` : '';
    lines.unshift(`Punch it to harvest${amount}.`);
  }
  if (!plant.with) {
    // FARM 19 DEC C: an errand ask goes right after the first line; what the crop is for comes last (it gives way when the card is full).
    const ask = fieldErrandLine(plant.seed, i.errand);
    if (ask) lines.splice(lines.length > 0 ? 1 : 0, 0, ask);
    const use = fieldUseLine(plant.seed, i.craved, i.who);
    if (use) lines.push(use);
  }
  return {
    title,
    rank,
    stage,
    stageText: STAGE_WORDS[stage],
    timeText: growLeftWords(readyInMs(plant, now)),
    ripe,
    lines: lines.slice(0, 3),
  };
}

/** One count per seed id (the bag's materials). */
export type SeedCounts = Readonly<Partial<Record<string, number>>>;

/**
 * The pouch: the seeds used last that you still own, then the other owned seeds by count (most first, then by id). `fits` keeps only the
 * seeds this field takes (farm soil: food crops only).
 */
export function pouchSeeds(recent: readonly string[], counts: SeedCounts, size: number = SEED_POUCH_SLOTS, fits: (id: SeedId) => boolean = () => true): { id: SeedId; count: number }[] {
  const out: { id: SeedId; count: number }[] = [];
  const has = (id: string): number => (isSeedId(id) && fits(id) ? (counts[id] ?? 0) : 0);
  for (const id of recent) {
    if (out.length >= size) return out;
    if (has(id) > 0 && !out.some((o) => o.id === id)) out.push({ id: id as SeedId, count: has(id) });
  }
  const rest = Object.keys(counts)
    .filter((id) => has(id) > 0 && !out.some((o) => o.id === id))
    .sort((a, b) => has(b) - has(a) || (a < b ? -1 : a > b ? 1 : 0));
  for (const id of rest) {
    if (out.length >= size) break;
    out.push({ id: id as SeedId, count: has(id) });
  }
  return out;
}

/** The recent list after using `id`: it goes first, no duplicates, at most `keep` ids. Non-seeds leave the list as it is. */
export function notePouchSeed(recent: readonly string[], id: string, keep = 8): string[] {
  if (!isSeedId(id)) return [...recent];
  return [id, ...recent.filter((r) => r !== id)].slice(0, keep);
}
