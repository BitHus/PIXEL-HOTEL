// ITEM CARD data (IT 7, docs/RESEARCH-ITEMS.md): for any item id, what it is MADE FROM, where it is USED, and where it is FOUND.
// Pure lookups over the shared data (recipes, food, drinks, forge, splice, crops, seeds, loot, packs, fish, mine blocks). The reverse
// index is built once, on the first question, and cached. No rules here and nothing is changed: the card only reads.
import {
  BEACH_FINDS, BEACH_OFFERS, BEACH_PIER_KIT, BEACH_WEEKLY_OFFERS, BEACH_TIDE_MS, REALM_POUR_REACH, BLOCK_TYPES, CARNIVAL_PET_IDS, CATCH_TYPES, CROP_TYPES, DRINK_TYPES, FIXED_FOOD_TYPES, STATION_RECIPES, FORGE, GEAR_PIECES, HAND_WEAPONS, getHandWeapon, LOOT_TABLES, MINE_BLOCKS, orderSet, BUG_TYPES, DIG_DEPTH_MAX, MINE_CRITTER_FINDS, PACK_TYPES,
  CLOTHING, CLOTHING_SETS, PICK_UPGRADES, FISH_TRADES, getFishTrade, WATER_FINDS, RECIPES, ROD_UPGRADES, SHOWPIECES, SPECIAL_RECIPES, SPLICE_SEEDS, TAILOR_GOODS, axeEffect, blockPrice, catalogPrice, catalogTypes, getClothing, getFurnitureType,
  getGear, getMaterialType, isCompanionPet, isMaterialId, isRoofBlock, packOdds, pairKey, pickaxeEffect, rankOf, shovelEffect,
  type ClothingSlot, type GearPiece, type NetType, type Rank, type WateringCanType, knowsRecipe } from '@pixel-hotel/shared';
import { moneyText } from './moneyWord.ts';
import { starterTool } from './starterTools.ts';

/** One line of a card section: an item (shown with its icon and rarity name) or plain text. */
export interface LinkLine {
  discovery?: string;
  catalogFurniture?: boolean;
  catalogBlock?: boolean;
  /** A stove or barrel recipe: while recipes are learned the card shows what the player knows instead. */
  kitchen?: boolean;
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

/** Pick and rod FITTING lines first (stable), so a crowded card never hides them behind '+N more'. */
export function fittingsFirst<T extends { note?: string }>(lines: readonly T[]): T[] {
  const fit = (l: T): number => (l.note && /fitting/.test(l.note) ? 0 : 1);
  return lines.map((l, i) => ({ l, i })).sort((a, b) => fit(a.l) - fit(b.l) || a.i - b.i).map((x) => x.l);
}

/** Display name of any item id, else a tidied id. */
export function itemName(id: string): string {
  const starter = starterTool(id);
  if (starter) return starter.name;
  if (isMaterialId(id)) return getMaterialType(id).name;
  if (id === 'health_potion') return getGear(id).name;
  const clothing = getClothing(id);
  if (clothing) return clothing.name;
  try {
    return getFurnitureType(id).name;
  } catch {
    /* not furniture */
  }
  const gear = GEAR_PIECES.find((g) => g.id === id) ?? getHandWeapon(id);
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
  const make = (out: string, how: string, inputs: Partial<Record<string, number>>, extra: Pick<LinkLine, 'kitchen'> = {}): void => {
    push(ix.madeFrom, out, { text: inputsNote(inputs), note: how, ...extra });
    for (const [k, n] of Object.entries(inputs)) push(ix.usedIn, k, { ...item(out), note: `${how}${n && n > 1 ? `, needs ${n}` : ''}`, ...extra });
  };

  for (const id of BEACH_FINDS) push(ix.foundIn, id, { text: 'South Beach', note: 'Every ' + BEACH_TIDE_MS / 60_000 + ' min' });
  for (const { result, cost } of BEACH_OFFERS) {
    make(result, 'Nella', cost);
    push(ix.foundIn, result, { text: 'Nella on South Beach', note: result === 'beacon_bottle' ? 'Light the tower first' : 'Swap' });
  }
  for (const [id, count] of Object.entries(BEACH_PIER_KIT.blocks)) {
    make(id, 'Pier kit at Nella’s', BEACH_PIER_KIT.cost);
    push(ix.foundIn, id, { text: 'Nella on South Beach', note: 'Pier kit ×' + count });
  }
  // The card index outlives a week. Show the rotation without promising either prize today.
  for (const { result, cost } of BEACH_WEEKLY_OFFERS) {
    make(result, 'Weekly at Nella’s', cost);
    push(ix.foundIn, result, { text: 'Nella on South Beach', note: 'Weekly rotation after Beacon in a Bottle' });
  }
  // Workshop: furniture, floors and walls.
  for (const r of RECIPES) {
    const how = r.station === 'carpentry' ? 'Carpentry' : 'Workshop';
    if (r.needsSet === undefined) make(r.makes, how, r.inputs);
    else {
      // A set order that opens later says so on both cards: its own and those of what it uses.
      const first = `${r.needsSet} other pieces of ${orderSet(r).name}`;
      make(r.makes, `${how}, opens after ${first}`, r.inputs);
    }
  }
  // Tavern: the stove cooks dishes, the barrel brews drinks.
  for (const f of FIXED_FOOD_TYPES) if (knowsRecipe(undefined, f.id)) make(f.id, f.at === 'oven' ? 'Bread oven' : 'Stove', f.inputs, { kitchen: true });
  for (const r of STATION_RECIPES) if (!r.dish) make(r.makes, r.station === 'mill' ? 'Hand mill' : 'Prep table', r.inputs, { kitchen: true });
  for (const d of DRINK_TYPES) if (knowsRecipe(undefined, d.id)) make(d.id, 'Brewing barrel', d.inputs, { kitchen: true });
  // Forge: ore to bars, bars to gear.
  for (const s of FORGE.smelting) make(s.bar, 'Forge', { [s.ore]: FORGE.orePerBar });
  for (const w of HAND_WEAPONS) make(w.id, 'Forge', w.cost);
  for (const p of GEAR_PIECES) {
    if (p.trade) continue; // the fishmonger's, below
    if (p.slot === 'hoe') continue; // A retired tool can still be in an older save.
    make(p.id, 'Forge', p.bars);
    if (p.needs) {
      push(ix.madeFrom, p.id, item(p.needs, 'Upgrades'));
      push(ix.usedIn, p.needs, item(p.id, 'Upgrade'));
    }
  }
  // FITTINGS: the things dug up (pick) or caught (rod) that a Forge fitting uses up.
  for (const u of PICK_UPGRADES) {
    for (const [k, n] of Object.entries(u.finds)) push(ix.usedIn, k, { text: u.name, note: `Pick fitting at the Forge, needs ${n}` });
  }
  // THE FISHMONGER'S TRADES (29 Dec): merrow scales and the Drowned Star.
  for (const t of FISH_TRADES) if (t.kind !== 'sale') make(t.id, 'Fishmonger in the park', t.materials);
  push(ix.usedIn, 'drowned_star', { text: 'The fishmonger buys it', note: `${-getFishTrade('star_sale')!.gems} gems` });
  for (const id of ['merrow_scale', 'drowned_star']) push(ix.foundIn, id, { text: 'Fishing', note: id === 'drowned_star' ? 'About one catch in a thousand' : 'Now and then, more with rare fish' });
  for (const u of ROD_UPGRADES) {
    for (const [k, n] of Object.entries(u.fish)) push(ix.usedIn, k, { text: u.name, note: `Rod fitting at the Forge, needs ${n}` });
    push(ix.usedIn, u.thing, { text: u.name, note: 'Rod fitting at the Forge' });
  }
  for (const id of ['granite', 'granite_seed']) push(ix.foundIn, id, { text: 'Your land', note: 'Wild pink boulders' });
  for (const id of ['dirt_seed', 'stone_seed']) push(ix.foundIn, id, { text: 'Your land', note: id === 'dirt_seed' ? 'Break dirt or grass' : 'Break stone' });
  push(ix.foundIn, 'health_potion', { text: 'Blacksmith' });
  for (const { id } of catalogTypes()) {
    push(ix.foundIn, id, { text: 'Catalog · Furniture', note: moneyText(catalogPrice(id)), catalogFurniture: true });
  }
  for (const id of ['sea_brick', 'granite', 'lantern_block', 'glass', 'leaded_window', 'shell_tile', 'tidestone', 'terracotta_edge', 'copper_plate']) {
    push(ix.usedIn, id, { text: 'Lighthouse', note: 'See Lantern block' });
  }
  for (const id of ['dock_planks', 'landing_stairs']) push(ix.usedIn, id, { text: 'Pier', note: 'Walk to a lighthouse' });
  for (const id of ['dock_planks', 'rope_post']) push(ix.usedIn, id, { text: 'Water gauge', note: 'Your land' });
  push(ix.usedIn, 'song_stand', { text: 'Rehearse', note: 'Your hotel room' });
  for (const c of CLOTHING) {
    if (TAILOR_GOODS.includes(c.id)) push(ix.foundIn, c.id, { text: 'The Loose Thread on Castle Square' });
    else if (c.source === 'catalog') push(ix.foundIn, c.id, { text: 'Catalog · Hats' });
    else if (c.unlock && c.source !== 'pack' && c.source !== 'beach') push(ix.foundIn, c.id, { text: c.unlock });
  }
  for (const set of CLOTHING_SETS) for (const id of set.pieces) push(ix.usedIn, id, { text: set.name, note: 'Outfit set' });
  // Farm: a seed grows into its crop or block; a splice mixes two seeds into a new one.
  for (const c of CROP_TYPES) {
    push(ix.madeFrom, c.id, { ...item(c.seed), note: 'Grown on soil' });
    push(ix.usedIn, c.seed, { ...item(c.id), note: 'Grows into' });
    push(ix.foundIn, c.id, { text: 'The farm', note: 'harvest' });
  }
  for (const b of BLOCK_TYPES) {
    if (b.inCatalog) push(ix.foundIn, b.id, { text: 'Catalog \u00b7 Blocks', note: moneyText(blockPrice(b.id)), catalogBlock: true });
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
  for (const r of SPECIAL_RECIPES) {
    const discovery = pairKey(r.a, r.b);
    push(ix.madeFrom, r.result, { discovery, text: `${itemName(r.a)} + ${itemName(r.b)}`, note: 'Splice' });
    push(ix.usedIn, r.a, { discovery, ...item(r.result), note: `Splice with ${itemName(r.b)}` });
    push(ix.usedIn, r.b, { discovery, ...item(r.result), note: `Splice with ${itemName(r.a)}` });
  }

  // Found in: dungeon tables, packs, the lake, the mine, the trees.
  for (const t of LOOT_TABLES) for (const d of t.drops) if (d.item !== 'gold') push(ix.foundIn, d.item, { text: prettyTable(t.id), note: 'Crypt' });
  for (const pack of PACK_TYPES) for (const row of packOdds(pack)) {
    for (const p of row.items) push(ix.foundIn, p.id, { text: pack.name, note: 'Pack' });
  }
  // WA4: a place / weather / night fish lives only in the land water (fish.json `only`), never at the lake.
  for (const c of CATCH_TYPES) push(ix.foundIn, c.id, { text: c.only ? 'Fishing in the land water' : 'Fishing at the lake', note: c.kind === 'fish' ? 'fish' : 'junk' });
  for (const m of MINE_BLOCKS) if (m.drop) push(ix.foundIn, m.drop.item, { text: `${m.name} in the mine`, note: 'dig' });
  // M-G, THE CALM MINE: insects carry the bone and crystal the slimes and bats dropped (shared/src/dungeon/mineBugs.ts).
  for (const item of new Set((['slime', 'bat'] as const).flatMap((kind) => MINE_CRITTER_FINDS[kind].map((f) => f.item)))) push(ix.foundIn, item, { text: 'Insects in the mine', note: 'Now and then' });
  for (const b of BUG_TYPES) {
    push(ix.foundIn, b.id, { text: 'Insects in the mine', note: b.to >= DIG_DEPTH_MAX ? `Depth ${b.from} and deeper` : `Depth ${b.from} to ${b.to}` });
    push(ix.usedIn, b.id, { ...item('bug_jar'), note: 'On show' });
  }
  for (const s of SHOWPIECES) push(ix.foundIn, s.prize, { text: 'Trophies in your Book', note: 'Earned by your deeds' });
  for (const id of CARNIVAL_PET_IDS) push(ix.foundIn, id, { text: 'The carnival', note: 'Prize' });
  push(ix.foundIn, 'wood', { text: 'Trees at the lakeside', note: 'chop' });
  return ix;
}

let cache: Index | null = null;

/** What an item is made from, used in and found in. Built once, then cached. */
export function itemLinks(id: string): ItemLinks {
  cache ??= buildItemLinks();
  return { madeFrom: cache.madeFrom.get(id) ?? [], usedIn: cache.usedIn.get(id) ?? [], foundIn: cache.foundIn.get(id) ?? [] };
}

const SLOT_NAMES: Record<ClothingSlot, string> = {
  hair: 'Hair', hat: 'Hat', face: 'Face', top: 'Top', outer: 'Outer layer', back: 'Back', hand: 'Hand', bottoms: 'Bottoms', shoes: 'Shoes',
};

function gearUse(piece: GearPiece | WateringCanType | NetType): string {
  switch (piece.slot) {
    case 'net': return 'Hold it in the mine and tap an insect.';
    case 'can': return 'You cannot water plants yet.';
    case 'bucket': return 'Tap water to fill the bucket. Pour into an enclosed hole on your land to make a pond. On open land it runs downhill like a little spring for up to ' + REALM_POUR_REACH + ' blocks, then dries to a small puddle.';
    case 'hoe': return 'Retired tool. Plant one seed per tap.';
    case 'weapon': return `Tap it on the hotbar to hold it. Deals ${piece.attackMin} to ${piece.attackMax} damage per hit.`;
    case 'armor': return `Equipped automatically. Reduces each hit by ${piece.damageReduction}, down to ${piece.minDamage} damage.`;
    case 'pickaxe': return 'Tap it on the hotbar to hold it for the mine and ore rocks. ' + pickaxeEffect(piece);
    case 'axe': return 'Tap it on the hotbar to hold it, then chop trees. ' + axeEffect(piece);
    case 'shovel': return 'Tap it on the hotbar to hold it. ' + shovelEffect(piece);
    case 'rod': return `Tap it on the hotbar to hold it. Tap water to fish. ${piece.trade ? getFishTrade(piece.id)?.gives ?? '' : 'Widens the catch box and improves the odds of rare fish.'}`;
  }
}

/** The base facts of a card, including how to use equipment and catch notes from fish.json. */
export function itemFacts(id: string): { name: string; rank: Rank; line: string; value: number | null } {
  const name = itemName(id);
  const rank = rankOf(id);
  if (id === 'health_potion') {
    const potion = getGear(id);
    return { name, rank, line: `Tap the potion in the mine or crypt to restore up to ${potion.heal} HP. Carry up to ${potion.carryMax}.`, value: null };
  }
  const starter = starterTool(id);
  if (starter) return { name, rank, line: starter.line, value: null };
  const gear = GEAR_PIECES.find(g => g.id === id);
  if (gear) return { name, rank, line: gearUse(gear), value: null };
  const weapon = getHandWeapon(id);
  if (weapon) return { name, rank, line: `${weapon.line} Tap it on the hotbar to hold it. It hits as hard as your best sword.`, value: null };
  const clothing = getClothing(id);
  if (clothing) {
    const tip = clothing.slot === 'hair' ? 'Choose this style in Avatar.' : 'Double-tap in your bag to wear or take off.';
    return { name, rank: clothing.rank, line: `${SLOT_NAMES[clothing.slot]} · ${tip}`, value: null };
  }
  if (isMaterialId(id)) {
    const m = getMaterialType(id);
    if (m.group === 'thing' || m.group === 'fish') {
      const row = CATCH_TYPES.find((c) => c.id === id);
      const line = row?.line ?? (row?.only ? row.hint ?? 'A fish from your land.' : undefined);
      // A fish has no fixed worth: the card tells what the fishmonger pays (ui/fishWorth.ts).
      if (line) return { name, rank, line, value: m.group === 'fish' ? null : m.baseValue };
    }
    if (id === 'lantern_block') return { name, rank, line: 'Place on your land for light. Smelt copper ore at the Forge, then use Carpentry.', value: m.baseValue };
    if (isCompanionPet(id)) return { name, rank, line: 'A pet. Let it out and it follows you.', value: m.baseValue };
    const garden = orchardHint(id);
    if (garden) return { name, rank, line: garden, value: m.baseValue };
    const find = WATER_FINDS.find((f) => f.id === id);
    if (find) return { name, rank, line: find.line, value: m.baseValue };
    const kind: Record<string, string> = {
      material: 'A material', block: 'A building block you can place by hand', seed: 'A seed you plant', crop: 'A crop from the farm',
      food: 'A dish cooked at the stove', drink: 'A drink for the taps', fish: 'A fish from the lake', thing: 'Something fished up',
    };
    return { name, rank, line: `${kind[m.group] ?? 'An item'}.`, value: m.group === 'fish' ? null : m.baseValue };
  }
  try {
    const f = getFurnitureType(id);
    if (id === 'song_stand') return { name, rank, line: 'Craft a Hand drum and Whistle rack in Workshop → Carpentry. Place two different instruments and tap the stand for a medley. Rehearse in your hotel room.', value: f.baseValue ?? null };
    if (id === 'deep_lamp') return { name, rank, line: 'A lamp for your room. For your land, make a Lantern block instead.', value: f.baseValue ?? null };
    if (id === 'pick_rack') return { name, rank, line: 'Tap the rack in your room to check mine visits and equipment rewards.', value: f.baseValue ?? null };
    if (id === 'skull_trophy') return { name, rank, line: 'Tap the trophy to see your Bone King wins and the next reward.', value: f.baseValue ?? null };
    if (id === 'beacon_bottle') return { name, rank, line: 'Follow the bottle clue on South Beach. Set the little lighthouse on a table and tap to switch it on or off.', value: f.baseValue ?? null };
    if (id === 'shell_chime') return { name, rank, line: 'Place in your room and tap to play a seaside tune.', value: f.baseValue ?? null };
    return { name, rank, line: 'Furniture for your rooms.', value: f.baseValue ?? null };
  } catch {
    return { name, rank, line: 'An item.', value: null };
  }
}

export function orchardHint(id: string): string | undefined {
  if (isRoofBlock(id)) return 'Turn the slope on Your land. Break it to get it back. A full block in rooms.';
  if (id === 'half_timber') return 'A plaster wall with timber braces. Build the gable ends to support your roof.';
  if (id === 'oak_log') return 'Stack logs as corner posts. Span the tops with a beam.';
  if (id === 'leaded_window') return 'A diamond-paned window block for a cabin wall.';
  if (id === 'shell_tile') return 'A scallop mosaic for a seaside floor. A full block indoors and on land.';
  if (id === 'rope_post') return 'Place on Dock planks over a channel. Orange is dry, blue is flow, green is a source. Hold a rod and tap a green post to fish.';
  if (id === 'dock_planks') return 'Extend a pier over water. Set a Rope post on a plank to check the water underneath.';
  if (id === 'landing_stairs') return 'Step up from dry land to a wooden pier over water. Follow the arrows to a working lighthouse and choose Back to shore to return.';
  if (id === 'sea_brick') return 'Blue-green bricks for a harbour wall. A full block indoors and on land.';
  if (id === 'limewash') return 'Pale plaster with flecks of brick. A full block indoors and on land.';
  if (id === 'grape_trellis') return 'A turning fence in rooms. A full block on land.';
  if (id === 'granite_seed') return 'Break a pink boulder on your land. Plant the seed to grow granite or splice it with another seed.';
  if (id === 'dirt_seed' || id === 'stone_seed') return 'Try Dirt and Stone together. Plant one seed, then tap the young plant with the other seed selected.';
  if (id === 'granite') return 'Dig beneath pink boulders on your land to find granite.';
  if (id === 'terracotta_edge') return 'A low step in rooms. A full block on land.';
  return undefined;
}
