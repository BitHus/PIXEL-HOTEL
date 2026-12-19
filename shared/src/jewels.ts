// RB2 / RB3 / RB5 JEWEL BLOCKS (owner 19 Dec: "they look good and are not easy to get"; docs/RESEARCH-RARE-BLOCKS-19DEC.md). Jewels are
// SET, not grown: a carpentry recipe (shared/data/recipes.json, makesKind material) from MINE finds (crystal, diamond, gold nugget) plus a
// rare WORK block of the land (rimed / gilded: one found agent seed each) or a tree find. No seed, no splice, no pack, no gems, no money:
// blocks.json rows are crafted + inPack false + seedId null (tested). Breaking one follows LR1 (ultra rare = precious: asked before placing,
// long press to break, the plain ultra rare table) unless JEWELS_ALWAYS_COME_BACK (OWNER OPEN, default off). Pure; numbers measured by
// `npm run simulate:jewels` (config/jewels.ts).
import { BLOCK_TYPES } from './blockTypes.ts';
import { JEWEL_SUPPLY_KEEN_DAY, JEWEL_WORK_PER_AGENT } from './config/jewels.ts';
import { RECIPES, type Recipe } from './crafting.ts';
import type { Room } from './room.ts';
import type { Rank } from './types.ts';

/** The jewels in Book order (the first three are RB2, the next three RB5). */
export const JEWEL_IDS = ['cinderheart', 'tarnwater', 'fernlight', 'honeyknot', 'sunvault', 'stillfrost'] as const;
export type JewelId = (typeof JEWEL_IDS)[number];

export function isJewelId(id: string): id is JewelId {
  return (JEWEL_IDS as readonly string[]).includes(id);
}

/**
 * RB7 SEVENFOLD: the one legendary jewel, set at the carpentry bench from ONE of each of the six jewels + a Hearthstar OR a Moonwell block
 * (two recipes, sevenfold / sevenfold_moonwell) + a mine part (measured: 4 to 6 keen weeks, config SEVENFOLD_DAYS). Crafted, no seed, never
 * in a pack (jewelBlocks.json). It is a jewel block (`jewel: true`: off the Blocks tab and the trophy sets) but not one of the six JEWEL_IDS.
 */
export const SEVENFOLD = 'sevenfold' as const;
/** The legendary blocks the Sevenfold accepts (one of them). */
export const SEVENFOLD_LEGENDARY = ['hearthstar', 'moonwell'] as const;

/** The six jewels or the Sevenfold. */
export function isJewelBlock(id: string): id is JewelId | typeof SEVENFOLD {
  return id === SEVENFOLD || isJewelId(id);
}

/** RB7: the Sevenfold's recipes (the Hearthstar one first). */
export function sevenfoldRecipes(): Recipe[] {
  return RECIPES.filter((x) => x.makes === SEVENFOLD);
}

/** RB7: the two halves set first, because the bench holds four kinds (bench.ts BENCH_SLOTS): three warm jewels, three cool ones. */
export const SEVENFOLD_SETTINGS = ['sunward_setting', 'moonward_setting'] as const;

/** RB7: a setting's recipe (carpentry, three jewels + a mine part). */
export function settingRecipe(id: (typeof SEVENFOLD_SETTINGS)[number]): Recipe {
  const r = RECIPES.find((x) => x.makes === id);
  if (!r) throw new Error(`setting without a recipe: ${id}`);
  return r;
}

/** RB7: everything one Sevenfold takes in the end (its settings opened up), Hearthstar recipe: the six jewels once each, the block, the mine part. */
export function sevenfoldTotal(recipe: Recipe = sevenfoldRecipes()[0]!): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (k: string, n: number): void => {
    out[k] = (out[k] ?? 0) + n;
  };
  for (const [k, n] of Object.entries(recipe.inputs)) {
    const set = (SEVENFOLD_SETTINGS as readonly string[]).includes(k) ? settingRecipe(k as (typeof SEVENFOLD_SETTINGS)[number]) : null;
    if (set) for (const [kk, nn] of Object.entries(set.inputs)) add(kk, (nn as number) * (n as number));
    else add(k, n as number);
  }
  return out;
}

/** The one recipe that sets a jewel (carpentry bench). */
export function jewelRecipe(id: JewelId): Recipe {
  const r = RECIPES.find((x) => x.makes === id);
  if (!r) throw new Error(`jewel without a recipe: ${id}`);
  return r;
}

/** The look and the moment, in words (Book line, the line when set, the line when first placed in a room). */
export const JEWEL_WORDS: Readonly<Record<JewelId | typeof SEVENFOLD, { look: string; made: string; placed: string }>> = {
  cinderheart: { look: 'Deep red facets round a coal that never goes out.', made: 'Cinderheart set. The coal inside it wakes and glows.', placed: 'The Cinderheart warms the room.' },
  tarnwater: { look: 'Blue facets with a slow line of water inside.', made: 'Tarnwater set. Still water, caught in stone.', placed: 'The Tarnwater catches the light like a lake.' },
  fernlight: { look: 'Green facets round a curled fern that glows.', made: 'Fernlight set. The fern inside it uncurls.', placed: 'The Fernlight brings the woods indoors.' },
  honeyknot: { look: 'Amber with a small leaf caught inside.', made: 'Honeyknot set. A leaf from long ago, kept in honey light.', placed: 'The Honeyknot glows like late sun.' },
  sunvault: { look: 'Beaten gold with rivets, a shine that sweeps across.', made: 'Sunvault set. Gold, riveted and bright.', placed: 'The Sunvault throws a warm shine about.' },
  stillfrost: { look: 'Clear stone with a white frost star at its heart.', made: 'Stillfrost set. A frost star that never melts.', placed: 'The Stillfrost scatters small rainbows.' },
  sevenfold: { look: 'An opal cut in every colour; its light turns slowly through all seven.', made: 'Sevenfold set. Six jewels and a legend, one light in every colour.', placed: 'The Sevenfold fills the room with slow, turning colour.' },
};

/** RB3: the line when a jewel is set at the bench. */
export function jewelMadeLine(id: string): string | null {
  return isJewelBlock(id) ? JEWEL_WORDS[id].made : null;
}

/** RB3: the line when a jewel is placed in a room that held none of it before (`before` = the room before placing), else null. */
export function jewelPlaceLine(id: string, before: Pick<Room, 'blocks'>): string | null {
  if (!isJewelBlock(id)) return null;
  const already = Object.values(before.blocks ?? {}).some((st) => st.some((b) => b.id === id));
  return already ? null : JEWEL_WORDS[id].placed;
}

/** RB3 THE BOOK'S JEWELS PAGE: every jewel from day one, grey (a silhouette) until seen; the recipe always shows (nothing hidden). */
export interface JewelBookEntry {
  id: JewelId | typeof SEVENFOLD;
  name: string;
  /** RB7: ultra rare for the six, legendary for the Sevenfold. */
  rank: Rank;
  found: boolean;
  look: string;
  /** `or` = another item that may stand in for this one (the Sevenfold: a Moonwell for the Hearthstar). */
  inputs: { id: string; qty: number; or?: string }[];
  /** RB7: the Sevenfold's two settings and what each takes (set first, at the same bench). */
  settings?: { id: string; inputs: { id: string; qty: number }[] }[];
}

export function jewelBook(seen: Readonly<Record<string, unknown>>): JewelBookEntry[] {
  const entry = (id: JewelId | typeof SEVENFOLD, inputs: JewelBookEntry['inputs']): JewelBookEntry => {
    const b = BLOCK_TYPES.find((x) => x.id === id)!;
    return { id, name: b.name, rank: b.rank, found: seen[id] !== undefined, look: JEWEL_WORDS[id].look, inputs };
  };
  const six = JEWEL_IDS.map((id) => entry(id, Object.entries(jewelRecipe(id).inputs).map(([k, v]) => ({ id: k, qty: v as number }))));
  // RB7: the Sevenfold last, its Hearthstar recipe with the Moonwell as the stand-in (the bench lists both recipes).
  const seven = Object.entries(sevenfoldRecipes()[0]!.inputs).map(([k, v]) => ({ id: k, qty: v as number, ...(k === 'hearthstar' ? { or: 'moonwell' } : {}) }));
  const settings = SEVENFOLD_SETTINGS.map((id) => ({ id, inputs: Object.entries(settingRecipe(id).inputs).map(([k, v]) => ({ id: k, qty: v as number })) }));
  return [...six, { ...entry(SEVENFOLD, seven), settings }];
}

/** The agent seed a rare work block needs (rimed_* = rime, gilded_* = gilt, ember_* = live cinder), or null. */
export function workAgentOf(blockId: string): string | null {
  const w = blockId.split('_')[0];
  return w === 'rimed' ? 'rime_seed' : w === 'gilded' ? 'gilt_seed' : w === 'ember' ? 'cinder_seed' : null;
}

/**
 * Keen days one jewel needs on its own: the slowest of its inputs at the measured daily supply (a work block counts as agent seeds via
 * JEWEL_WORK_PER_AGENT, +1 day to grow). Inputs without a measured supply (common bases, dyes) count as free. Infinity = never (no supply).
 */
export function jewelDays(id: JewelId, supply: Readonly<Record<string, number>> = JEWEL_SUPPLY_KEEN_DAY): number {
  let days = 0;
  for (const [k, n] of Object.entries(jewelRecipe(id).inputs)) {
    const agent = workAgentOf(k);
    const need = agent ? (n as number) / (JEWEL_WORK_PER_AGENT[agent] ?? 1) : (n as number);
    const rate = supply[agent ?? k];
    if (rate === undefined) continue;
    days = Math.max(days, rate <= 0 ? Infinity : need / rate + (agent ? 1 : 0));
  }
  return days;
}

/** Keen days for ALL jewels: every source gathers in parallel, so the slowest source's total need decides. RB7: `sevenfold` adds the
 *  Sevenfold's own inputs (its six jewels are the ones counted already; the legendary block comes from the road beside it). */
export function allJewelsDays(supply: Readonly<Record<string, number>> = JEWEL_SUPPLY_KEEN_DAY, sevenfold = false): number {
  const need: Record<string, number> = {};
  const lists = [...JEWEL_IDS.map((id) => jewelRecipe(id).inputs as Record<string, number>), ...(sevenfold ? [sevenfoldTotal()] : [])];
  for (const inputs of lists)
    for (const [k, n] of Object.entries(inputs)) {
      if (isJewelId(k) || (SEVENFOLD_LEGENDARY as readonly string[]).includes(k)) continue;
      const agent = workAgentOf(k);
      const key = agent ?? k;
      need[key] = (need[key] ?? 0) + (agent ? (n as number) / (JEWEL_WORK_PER_AGENT[agent] ?? 1) : (n as number));
    }
  let days = 0;
  for (const [k, n] of Object.entries(need)) {
    const rate = supply[k];
    if (rate === undefined) continue;
    days = Math.max(days, rate <= 0 ? Infinity : n / rate);
  }
  return days;
}

/** RB7: keen days to the Sevenfold by the measured supply (all six jewels and its own mine part gathered in parallel). */
export function sevenfoldDays(supply: Readonly<Record<string, number>> = JEWEL_SUPPLY_KEEN_DAY): number {
  return allJewelsDays(supply, true);
}
