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

/** The jewels in Book order (the first three are RB2, the next three RB5). */
export const JEWEL_IDS = ['cinderheart', 'tarnwater', 'fernlight', 'honeyknot', 'sunvault', 'stillfrost'] as const;
export type JewelId = (typeof JEWEL_IDS)[number];

export function isJewelId(id: string): id is JewelId {
  return (JEWEL_IDS as readonly string[]).includes(id);
}

/** The one recipe that sets a jewel (carpentry bench). */
export function jewelRecipe(id: JewelId): Recipe {
  const r = RECIPES.find((x) => x.makes === id);
  if (!r) throw new Error(`jewel without a recipe: ${id}`);
  return r;
}

/** The look and the moment, in words (Book line, the line when set, the line when first placed in a room). */
export const JEWEL_WORDS: Readonly<Record<JewelId, { look: string; made: string; placed: string }>> = {
  cinderheart: { look: 'Deep red facets round a coal that never goes out.', made: 'Cinderheart set. The coal inside it wakes and glows.', placed: 'The Cinderheart warms the room.' },
  tarnwater: { look: 'Blue facets with a slow line of water inside.', made: 'Tarnwater set. Still water, caught in stone.', placed: 'The Tarnwater catches the light like a lake.' },
  fernlight: { look: 'Green facets round a curled fern that glows.', made: 'Fernlight set. The fern inside it uncurls.', placed: 'The Fernlight brings the woods indoors.' },
  honeyknot: { look: 'Amber with a small leaf caught inside.', made: 'Honeyknot set. A leaf from long ago, kept in honey light.', placed: 'The Honeyknot glows like late sun.' },
  sunvault: { look: 'Beaten gold with rivets, a shine that sweeps across.', made: 'Sunvault set. Gold, riveted and bright.', placed: 'The Sunvault throws a warm shine about.' },
  stillfrost: { look: 'Clear stone with a white frost star at its heart.', made: 'Stillfrost set. A frost star that never melts.', placed: 'The Stillfrost scatters small rainbows.' },
};

/** RB3: the line when a jewel is set at the bench. */
export function jewelMadeLine(id: string): string | null {
  return isJewelId(id) ? JEWEL_WORDS[id].made : null;
}

/** RB3: the line when a jewel is placed in a room that held none of it before (`before` = the room before placing), else null. */
export function jewelPlaceLine(id: string, before: Pick<Room, 'blocks'>): string | null {
  if (!isJewelId(id)) return null;
  const already = Object.values(before.blocks ?? {}).some((st) => st.some((b) => b.id === id));
  return already ? null : JEWEL_WORDS[id].placed;
}

/** RB3 THE BOOK'S JEWELS PAGE: every jewel from day one, grey (a silhouette) until seen; the recipe always shows (nothing hidden). */
export interface JewelBookEntry {
  id: JewelId;
  name: string;
  found: boolean;
  look: string;
  inputs: { id: string; qty: number }[];
}

export function jewelBook(seen: Readonly<Record<string, unknown>>): JewelBookEntry[] {
  return JEWEL_IDS.map((id) => ({
    id,
    name: BLOCK_TYPES.find((b) => b.id === id)!.name,
    found: seen[id] !== undefined,
    look: JEWEL_WORDS[id].look,
    inputs: Object.entries(jewelRecipe(id).inputs).map(([k, v]) => ({ id: k, qty: v as number })),
  }));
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

/** Keen days for ALL jewels: every source gathers in parallel, so the slowest source's total need decides. */
export function allJewelsDays(supply: Readonly<Record<string, number>> = JEWEL_SUPPLY_KEEN_DAY): number {
  const need: Record<string, number> = {};
  for (const id of JEWEL_IDS)
    for (const [k, n] of Object.entries(jewelRecipe(id).inputs)) {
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
