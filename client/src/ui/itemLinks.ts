// ITEM CARD data (IT 7, docs/RESEARCH-ITEMS.md): for any item id, what it is MADE FROM, where it is USED, and where it is FOUND.
// Pure lookups over the shared data (recipes, food, drinks, forge, splice, crops, seeds, loot, packs, fish, mine blocks). The reverse
// index is built once, on the first question, and cached. No rules here and nothing is changed: the card only reads.
import {
  BLOCK_TYPES, CATCH_TYPES, CROP_TYPES, DRINK_TYPES, FIXED_FOOD_TYPES, FORGE, GEAR_PIECES, LOOT_TABLES, MINE_BLOCKS, PACK_TYPES,
  RECIPES, SPLICE_RECIPES, SPLICE_SEEDS, getFurnitureType, getMaterialType, isMaterialId, packPool, rankOf,
  type Rank,
} from '@pixel-hotel/shared';

/** One line of a card section: an item (shown with its icon and rarity name) or plain text. */
export interface LinkLine {
  /** An item id to show with icon and name; absent = plain text only. */
  id?: string;
  /** The text: the item's name when `id` is set, else the whole line. */
  text: string;
  /** Small grey note after it ("x3", "Forge", "at the stove"). */
  note?: string;
}

export interface ItemLinks {
  madeFrom: LinkLine[];
  usedIn: LinkLine[];
  foundIn: LinkLine[];
}

/** Lines shown per section before "+N more". */
export const CARD_MAX_LINES = 6;

/** A section cut to `max` lines plus how many were left out. */
export function clipLines<T>(lines: readonly T[], max = CARD_MAX_LINES): { shown: T[]; more: number } {
  return { shown: lines.slice(0, max), more: Math.max(0, lines.length - max) };
}

/** Display name of any item id (material, furniture, gear), else a tidied id. */
export function itemName(id: string): string {
  if (isMaterialId(id)) return getMaterialType(id).name;
  try {
    return getFurnitureType(id).name;
  } catch {
    /* not furniture */
  }
  const gear = GEAR_PIECES.find((g) => g.id === id);
  if (gear) return gear.name;
  const s = id.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const item = (id: string, note?: string): LinkLine => ({ id, text: itemName(id), ...(note ? { note } : {}) });
const inputsNote = (inputs: Partial<Record<string, number>>): string =>
  Object.entries(inputs).map(([k, n]) => `${n} ${itemName(k)}`).join(', ');
const prettyTable = (id: string): string => {
  const names: Record<string, string> = { wooden_chest: 'Wooden chests', golden_chest: 'Golden chests', boss: 'The Bone King', bone_king: 'The Bone King' };
  return names[id] ?? `${itemName(id)} drops`.replace(/^./, (c) => c.toUpperCase());
};

interface Index {
  madeFrom: Map<string, LinkLine[]>;
  usedIn: Map<string, LinkLine[]>;
  foundIn: Map<string, LinkLine[]>;
}

function push(map: Map<string, LinkLine[]>, id: string, line: LinkLine): void {
  const list = map.get(id);
  if (!list) map.set(id, [line]);
  else if (!list.some((l) => l.id === line.id && l.text === line.text && l.note === line.note)) list.push(line);
}

/** Builds the whole reverse index from the shared data. Exported for tests; use itemLinks() in the UI (cached). */
export function buildItemLinks(): Index {
  const ix: Index = { madeFrom: new Map(), usedIn: new Map(), foundIn: new Map() };
  const make = (out: string, how: string, inputs: Partial<Record<string, number>>): void => {
    push(ix.madeFrom, out, { text: inputsNote(inputs), note: how });
    for (const [k, n] of Object.entries(inputs)) push(ix.usedIn, k, { ...item(out), note: `${how}${n && n > 1 ? `, needs ${n}` : ''}` });
  };

  // Workshop: furniture, floors and walls.
  for (const r of RECIPES) make(r.makes, r.station === 'carpentry' ? 'Carpentry' : 'Workshop', r.inputs);
  // Tavern: the stove cooks dishes, the barrel brews drinks.
  for (const f of FIXED_FOOD_TYPES) make(f.id, 'Stove', f.inputs);
  for (const d of DRINK_TYPES) make(d.id, 'Brewing barrel', d.inputs);
  // Forge: ore to bars, bars to gear.
  for (const s of FORGE.smelting) make(s.bar, 'Forge', { [s.ore]: FORGE.orePerBar });
  for (const p of GEAR_PIECES) {
    const bars = (p as { bars?: Partial<Record<string, number>> }).bars;
    if (bars) make(p.id, 'Forge', bars);
  }
  // Farm: a seed grows into its crop or block; a splice mixes two seeds into a new one.
  for (const c of CROP_TYPES) {
    push(ix.madeFrom, c.id, { ...item(c.seed), note: 'Grown on soil' });
    push(ix.usedIn, c.seed, { ...item(c.id), note: 'Grows into' });
    push(ix.foundIn, c.id, { text: 'The farm', note: 'harvest' });
  }
  for (const b of BLOCK_TYPES) {
    if (!b.seedId) continue;
    push(ix.madeFrom, b.id, { ...item(b.seedId), note: 'Planted' });
    push(ix.usedIn, b.seedId, { ...item(b.id), note: 'Grows into' });
  }
  for (const s of SPLICE_SEEDS) {
    const g = s.grows as { kind: string; id: string } | undefined;
    if (!g) continue;
    push(ix.madeFrom, g.id, { ...item(s.id), note: 'Planted' });
    push(ix.usedIn, s.id, { ...item(g.id), note: 'Grows into' });
  }
  for (const r of SPLICE_RECIPES) {
    push(ix.madeFrom, r.result, { text: `${itemName(r.a)} + ${itemName(r.b)}`, note: 'Splice' });
    push(ix.usedIn, r.a, { ...item(r.result), note: `Splice with ${itemName(r.b)}` });
    push(ix.usedIn, r.b, { ...item(r.result), note: `Splice with ${itemName(r.a)}` });
  }

  // Found in: dungeon tables, packs, the lake, the mine, the trees.
  for (const t of LOOT_TABLES) for (const d of t.drops) if (d.item !== 'gold') push(ix.foundIn, d.item, { text: prettyTable(t.id), note: 'Crypt' });
  for (const pack of PACK_TYPES) for (const p of packPool(pack.pool)) push(ix.foundIn, p.id, { text: pack.name, note: 'Pack' });
  // WA4: a place / weather / night fish lives only in the land water (fish.json `only`), never at the lake.
  for (const c of CATCH_TYPES) push(ix.foundIn, c.id, { text: c.only ? 'Fishing in the land water' : 'Fishing at the lake', note: c.kind === 'fish' ? 'fish' : 'junk' });
  for (const m of MINE_BLOCKS) if (m.drop) push(ix.foundIn, m.drop.item, { text: `${m.name} in the mine`, note: 'dig' });
  push(ix.foundIn, 'wood', { text: 'Trees at the lakeside', note: 'chop' });
  return ix;
}

let cache: Index | null = null;

/** What an item is made from, used in and found in. Built once, then cached. */
export function itemLinks(id: string): ItemLinks {
  cache ??= buildItemLinks();
  return { madeFrom: cache.madeFrom.get(id) ?? [], usedIn: cache.usedIn.get(id) ?? [], foundIn: cache.foundIn.get(id) ?? [] };
}

/** The base facts of a card: name, rank and a one-line description with catch notes and hints from fish.json. */
export function itemFacts(id: string): { name: string; rank: Rank; line: string; value: number | null } {
  const name = itemName(id);
  const rank = rankOf(id);
  if (isMaterialId(id)) {
    const m = getMaterialType(id);
    if (m.group === 'thing' || m.group === 'fish') {
      const row = CATCH_TYPES.find((c) => c.id === id);
      const line = row?.line ?? (row?.only ? row.hint ?? 'A fish from your land.' : undefined);
      if (line) return { name, rank, line, value: m.baseValue };
    }
    const kind: Record<string, string> = {
      material: 'A material', block: 'A block you can place and punch out again', seed: 'A seed you plant', crop: 'A crop from the farm',
      food: 'A dish cooked at the stove', drink: 'A drink for the taps', fish: 'A fish from the lake', thing: 'Something fished up',
    };
    return { name, rank, line: `${kind[m.group] ?? 'An item'}.`, value: m.baseValue };
  }
  try {
    const f = getFurnitureType(id);
    return { name, rank, line: 'Furniture for your rooms.', value: f.baseValue ?? null };
  } catch {
    return { name, rank, line: 'An item.', value: null };
  }
}
