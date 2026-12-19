// THE SPLICE TREE (docs/PLAN-SPLICE-TREE.md 2, slice S1): MATERIAL seed + WORK seed -> the worked block, from shared/data/blockFamilies.json.
// This file EXPANDS the data into BlockType rows (appended after blocks.json, file order) and SPECIAL splice recipes (material seed + agent
// seed -> cell seed; the agents' own recipes). RANK = DEPTH: the higher of the material's rank and the work's floor, and a second work on a
// worked material lifts a common to rare. Every expanded block is spliceOnly + specialOnly (out of the general pool: no old pair moves).
// Pure, data only; imports blocks.json directly (not blockTypes.ts) so blockTypes.ts and spliceData.ts can both read it without a cycle.

import baseData from '../data/blocks.json';
import familyData from '../data/blockFamilies.json';
import type { BlockType } from './blockTypes.ts';
import type { Rank, SeedId } from './types.ts';

export interface BlockWork {
  /** The block whose seed applies this work (mortar, grit, lichen). */
  agent: string;
  /** Name template: {M} = the material's name, {m} = the same in lower case. */
  name: string;
  /** The word on the Book rule card ("Mortar makes bricks"). */
  verb: string;
  rankFloor: Rank;
  /** Added to the material's hardness (capped at 8) and baseValue. */
  hardness: number;
  value: number;
  /** Palette name: the work's colour on the icon and the seed pip; `alt` when the material already has that colour (chalk bricks). */
  color: string;
  alt: string;
  /** The slice that added this work (default 1): BLOCK_TYPES appends wave by wave, so a later slice never moves an earlier block. */
  wave?: number;
  /** SPLICE TREE S3: a PIGMENT (the colour is the point): its name template uses {d} (the material's dyed noun, dyeNouns), its cells
   *  sit in their own "Dyed" grid of the Book, and the rule card says "dyes". */
  dye?: boolean;
  /** SPLICE TREE S4: a FORM (the shape is the point): the made block takes this `shape` (stairs, slab, post), its name template uses {f}
   *  (the material's short noun, formNouns), its cells sit in their own "Shapes" grid of the Book. Rank stays rank = depth. */
  form?: 'stairs' | 'slab' | 'post';
  /** SPLICE TREE S5: a RARE WORK (rimed, ember, gilded): made with a scarce FOUND agent (rime, cinder, gilt: never multiply, in no pack);
   *  its cells sit in their own "Rare works" grid of the Book. */
  rare?: boolean;
  /** S5: the least hardness of a made block (a precious work is never softer than the old blocks of its rank: ultra rare 7). */
  minHardness?: number;
}

/** The work's colour beside a material colour (never the same colour twice). */
export function workColor(w: BlockWork, materialColor: string): string {
  return w.color === materialColor ? w.alt : w.color;
}

export interface FamilyCell {
  id: string;
  /** The material block (a base, an old block or another cell). */
  m: string;
  w: string;
  name?: string;
  /** True = an old block only shown in the grid: keeps its old recipe, gets no new one. */
  existing?: boolean;
  /** Icon colours when the derived pair would clash with another item's icon (icons.test.ts). */
  icon?: string[];
  /** Look overrides for client/src/three/blocks/blockLooks.ts derivedLook (shine ...). */
  look?: Record<string, number | string>;
}

interface FamilyFile {
  blocks: (BlockType & { wave?: number })[];
  agents: { a: SeedId; b: SeedId; result: SeedId }[];
  works: Record<string, BlockWork>;
  /** S3: the noun of a dyeable material in a dyed block's name (mortar -> "plaster": "Red plaster"). */
  dyeNouns: Record<string, string>;
  /** S4: the short noun of a material in a shaped block's name (stone_bricks -> "Stone brick": "Stone brick stairs"). */
  formNouns?: Record<string, string>;
  cells: FamilyCell[];
}

const DATA = familyData as unknown as FamilyFile;
const OLD = baseData as BlockType[];
const RANKS: readonly Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];
const maxRank = (a: Rank, b: Rank): Rank => (RANKS.indexOf(a) >= RANKS.indexOf(b) ? a : b);

export const BLOCK_WORKS: Readonly<Record<string, BlockWork>> = DATA.works;
export const FAMILY_CELLS: readonly FamilyCell[] = DATA.cells;
const CELL_BY_ID = new Map(DATA.cells.map((c) => [c.id, c]));

/** The cell row of a block id (also for an 'existing' cell), or undefined. */
export function familyCell(id: string): FamilyCell | undefined {
  return CELL_BY_ID.get(id);
}

/** The work chain of a block, root material first: granite_tiles -> { root: 'granite', works: ['bricks', 'polished'] }. */
export function workChain(id: string): { root: string; works: string[] } {
  const works: string[] = [];
  let at = id;
  for (let c = CELL_BY_ID.get(at); c; c = CELL_BY_ID.get(at)) {
    works.unshift(c.w);
    at = c.m;
  }
  return { root: at, works };
}

/** The slice of a hand row or a cell: its own wave, else the highest of its work's and its material's (a base or an old block = 1). */
function waveOf(id: string): number {
  const hand = DATA.blocks.find((b) => b.id === id);
  if (hand) return hand.wave ?? 1;
  const c = CELL_BY_ID.get(id);
  if (!c) return 1;
  return Math.max(DATA.works[c.w]?.wave ?? 1, waveOf(c.m));
}

function expand(): BlockType[] {
  const hand: BlockType[] = DATA.blocks.map(({ wave: _w, ...b }) => b as BlockType);
  const byId = new Map<string, BlockType>([...OLD, ...hand].map((b) => [b.id as string, b]));
  const made = new Map<string, BlockType>();
  for (const c of DATA.cells) {
    if (c.existing) continue;
    const m = byId.get(c.m);
    const w = DATA.works[c.w];
    if (!m || !w) throw new Error(`blockFamilies: cell ${c.id} needs ${c.m} and work ${c.w}`);
    let rank = maxRank(m.rank, w.rankFloor);
    if (CELL_BY_ID.has(c.m) && rank === 'common') rank = 'rare'; // a second work lifts a common to rare
    const name = c.name ?? w.name.replace('{M}', m.name).replace('{m}', m.name.toLowerCase()).replace('{d}', DATA.dyeNouns[c.m] ?? m.name.toLowerCase()).replace('{f}', DATA.formNouns?.[c.m] ?? m.name);
    const b: BlockType = {
      id: c.id as BlockType['id'],
      name,
      hardness: Math.min(8, Math.max(m.hardness + w.hardness, w.minHardness ?? 0)),
      rank,
      family: m.family,
      baseValue: m.baseValue + w.value,
      inCatalog: false,
      inPack: false,
      inSeedPack: false,
      drops: [],
      seedId: `${c.id}_seed` as BlockType['seedId'],
      placeIn: ['hotel', 'shop', 'farm'],
      // icon: material colour + work colour; at depth 2 the second work's colour LEADS (drawn icons use the first two colours: icons.test, iconPixels.test)
      // a DYED block: the pigment colour leads, the material's colour second (the colour is the point)
      icon: { shape: 'block', colors: (c.icon ?? (w.dye ? [workColor(w, m.icon.colors[0]!), m.icon.colors[0]!] : CELL_BY_ID.has(c.m) ? [workColor(w, m.icon.colors[0]!), m.icon.colors[0]!, m.icon.colors[1]!] : [m.icon.colors[0]!, workColor(w, m.icon.colors[0]!)])) as BlockType['icon']['colors'] },
      spliceOnly: true,
      specialOnly: true,
      ...(w.form ? { shape: w.form } : {}),
    };
    byId.set(c.id, b);
    made.set(c.id, b);
  }
  // wave by wave: that slice's hand rows, then its cells (file order)
  const out: BlockType[] = [];
  const last = Math.max(1, ...DATA.blocks.map((b) => waveOf(b.id)), ...DATA.cells.map((c) => waveOf(c.id)));
  for (let w = 1; w <= last; w++) {
    out.push(...hand.filter((b) => waveOf(b.id) === w));
    out.push(...DATA.cells.filter((c) => !c.existing && waveOf(c.id) === w).map((c) => made.get(c.id)!));
  }
  return out;
}

/** Every block the family file adds (bases, agents, then the new cells, file order). */
export const FAMILY_BLOCKS: readonly BlockType[] = expand();
const FAMILY_IDS = new Set(FAMILY_BLOCKS.map((b) => b.id as string));

/** True for a block id the splice tree added (S1 onward). The old Book tabs leave these out so their percentages never move. */
export function isFamilyBlock(id: string): boolean {
  return FAMILY_IDS.has(id);
}

/** True for the seed of a family block. */
export function isFamilySeed(id: string): boolean {
  return id.endsWith('_seed') && FAMILY_IDS.has(id.slice(0, -'_seed'.length));
}

/** The family's SPECIAL recipes: the agents' own, then material seed + agent seed -> cell seed (never one for an 'existing' cell). */
export const FAMILY_RECIPES: readonly { a: SeedId; b: SeedId; result: SeedId }[] = [
  ...DATA.agents,
  ...DATA.cells
    .filter((c) => !c.existing)
    .map((c) => ({ a: `${c.m}_seed` as SeedId, b: `${DATA.works[c.w]!.agent}_seed` as SeedId, result: `${c.id}_seed` as SeedId })),
];

// ---------- The Book RULE CARD (plan 2.7 LEARN THE VERB) ----------

export interface WorkRuleCard {
  work: string;
  agent: string;
  verb: string;
  /** One entry per cell of this work: the material, and the cell's name once it was ever seen (else null = "?"). */
  entries: { material: string; cell: string; name: string | null }[];
}

/**
 * The rule cards a player has opened: a work's card opens once ANY block of that work was ever seen (harvested or picked up). Names of
 * cells not seen yet stay null ("?"); the materials show, so the player knows what to try. `nameOf` = a block id -> its display name.
 */
export function workRuleCards(seen: Readonly<Record<string, unknown>>, nameOf: (id: string) => string): WorkRuleCard[] {
  const out: WorkRuleCard[] = [];
  for (const [work, w] of Object.entries(DATA.works)) {
    const cells = DATA.cells.filter((c) => c.w === work && !c.existing); // an old block made another way is not on the card
    if (!cells.some((c) => seen[c.id] !== undefined)) continue;
    out.push({
      work,
      agent: w.agent,
      verb: w.verb,
      entries: cells.map((c) => ({ material: c.m, cell: c.id, name: seen[c.id] !== undefined ? nameOf(c.id) : null })),
    });
  }
  return out;
}

/** The card as one plain line: "Mortar makes bricks: Stone (Stone bricks), Rose granite ?, ...". */
export function workRuleLine(card: WorkRuleCard, nameOf: (id: string) => string): string {
  const parts = card.entries.map((e) => (e.name ? `${nameOf(e.material)} (${e.name})` : `${nameOf(e.material)} ?`));
  return `${nameOf(card.agent)} ${DATA.works[card.work]?.dye ? 'dyes' : 'makes'} ${card.verb}: ${parts.join(', ')}`;
}

// ---------- The Book tab "Block works" (plan 2.7, slice S2): one grid per family, rows = materials, columns = works ----------

export interface WorksGridCell {
  id: string;
  /** True once the block was ever seen (harvested, picked up). */
  found: boolean;
}

export interface WorksGrid {
  /** The family of the row materials' root (stone, wood, soil, metal ...). */
  family: string;
  /** The works with at least one cell in this family, in file order. */
  works: string[];
  /** One row per material (a base, an old block or a worked block), in file order of its first cell; null = no such block (the allow-list). */
  rows: { material: string; cells: (WorksGridCell | null)[] }[];
}

/**
 * The "Block works" grids from the seen map: every allow-listed cell (an `existing` one too, it is a real block of that work) in the grid of
 * its ROOT material's family. Pure. Families in the order their first cell appears in the file.
 */
export function worksGrids(seen: Readonly<Record<string, unknown>>): WorksGrid[] {
  const byId = new Map<string, BlockType>([...OLD, ...FAMILY_BLOCKS].map((b) => [b.id as string, b]));
  const fams = new Map<string, { works: string[]; rows: Map<string, Map<string, WorksGridCell>> }>();
  for (const c of DATA.cells) {
    const family = DATA.works[c.w]?.dye ? 'dyed' : DATA.works[c.w]?.form ? 'forms' : DATA.works[c.w]?.rare ? 'rare' : byId.get(workChain(c.id).root)?.family ?? 'stone'; // S3: the dyed blocks have their own grid
    let f = fams.get(family);
    if (!f) fams.set(family, (f = { works: [], rows: new Map() }));
    if (!f.works.includes(c.w)) f.works.push(c.w);
    let row = f.rows.get(c.m);
    if (!row) f.rows.set(c.m, (row = new Map()));
    row.set(c.w, { id: c.id, found: seen[c.id] !== undefined });
  }
  const order = Object.keys(DATA.works);
  return [...fams].map(([family, f]) => {
    const works = order.filter((w) => f.works.includes(w));
    return { family, works, rows: [...f.rows].map(([material, row]) => ({ material, cells: works.map((w) => row.get(w) ?? null) })) };
  });
}

/** Found / total cells over every grid (the tab's own count; the old Book tabs never move). */
export function worksProgress(seen: Readonly<Record<string, unknown>>): { found: number; total: number } {
  const total = DATA.cells.length;
  const found = DATA.cells.filter((c) => seen[c.id] !== undefined).length;
  return { found, total };
}

/** The column and grid titles of the "Block works" tab. */
/** Short (six columns fit a 360 px phone): Bricks, Polish, Moss, Glaze, Carve, Worn. */
export const WORK_LABELS: Readonly<Record<string, string>> = {
  bricks: 'Bricks', polished: 'Polish', mossy: 'Moss', tiles: 'Glaze', carved: 'Carve', weathered: 'Worn',
  // S3 pigments
  red: 'Red', yellow: 'Yellow', blue: 'Blue', orange: 'Orange', green: 'Green', purple: 'Purple', black: 'Black',
  // S4 forms
  stairs: 'Stairs', slab: 'Slab', post: 'Post',
  // S5 rare works
  frosted: 'Rime', ember: 'Ember', gilded: 'Gilt',
};
export const FAMILY_LABELS: Readonly<Record<string, string>> = { stone: 'Stone and clay ware', soil: 'Kaolin', wood: 'Wood', metal: 'Metal', glass: 'Glass', dyed: 'Dyed', forms: 'Shapes', rare: 'Rare works' };

/** S3: true for a PIGMENT work (red, yellow ... black). */
export function isDyeWork(work: string): boolean {
  return DATA.works[work]?.dye === true;
}

/** The two seeds of a cell: its material's and its work agent's (an `existing` cell: undefined, it has its own old recipe). */
export function cellParents(id: string): { material: string; agent: string } | undefined {
  const c = CELL_BY_ID.get(id);
  if (!c || c.existing) return undefined;
  return { material: c.m, agent: DATA.works[c.w]!.agent };
}

/** S5: true for a RARE work (rimed, ember, gilded). */
export function isRareWork(work: string): boolean {
  return DATA.works[work]?.rare === true;
}

/** S4: true for a FORM work (stairs, slab, post). */
export function isFormWork(work: string): boolean {
  return DATA.works[work]?.form !== undefined;
}

/**
 * S4: the form and the MATERIAL of a shaped block of the tree (an `existing` cell too: plank_stairs -> planks), else undefined. The client
 * draws a shaped block in its material's look (the shape is the difference: blocks/blockLooks.ts, the land atlas row).
 */
export function formOf(id: string): { form: 'stairs' | 'slab' | 'post'; material: string } | undefined {
  const c = CELL_BY_ID.get(id);
  const f = c ? DATA.works[c.w]?.form : undefined;
  return c && f ? { form: f, material: c.m } : undefined;
}
