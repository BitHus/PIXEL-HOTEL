// INVENTORY DRAWER, the pure part (2.19, NOTES 3D DRAWERS): which stacks the drawer's grid shows under which tab, in which order, and the
// search filter. No DOM. Only stacks with stock are shown, even when pinned to the hotbar.
// Order: the hotbar first (its key shows on the cell), then the bag's Furniture tab, then its Materials tab, each in slot order (so Sort
// and Stack still decide it), then the wardrobe and tools. Sections keep the chosen order within each group.
import { baitFamilyOf, baitOk, countInInventory, getClothing, getFurnitureType, getGear, getMaterialType, groupBySeedFamily, seedFamily, isMaterialId, rankOf, type Inventory, type MaterialId, type Rank } from '@pixel-hotel/shared';
import { BUILD_STYLES } from '../../ui/buildStyles.ts';
import { WARDROBE_SLOTS, WARDROBE_SLOT_LABEL } from '../charMaker/wardrobeModel3d.ts';

export type InvTab = 'all' | 'blocks' | 'seeds' | 'bait' | 'food' | 'furniture' | 'clothes' | 'tools' | 'other';
export const INV_TABS: readonly InvTab[] = ['all', 'blocks', 'seeds', 'bait', 'food', 'furniture', 'clothes', 'tools', 'other'];
export const INV_TAB_LABEL: Readonly<Record<InvTab, string>> = {
  all: 'All',
  blocks: 'Blocks',
  seeds: 'Seeds',
  bait: 'Bait',
  food: 'Food & drink',
  furniture: 'Furniture',
  clothes: 'Clothes',
  tools: 'Tools',
  other: 'Other',
};

export interface InvEntry {
  id: string;
  kind: 'furniture' | 'material' | 'clothes' | 'tool' | 'potion';
  icon?: string;
  description?: string;
  tab: Exclude<InvTab, 'all' | 'bait'>;
  name: string;
  rank: Rank;
  count: number;
  /** Its hotbar slot (0-based), or null when it sits in the bag. */
  hotbar: number | null;
  /** Its bag slot (null for hotbar stacks, clothes and tools). */
  bagSlot: { area: 'furniture' | 'materials'; index: number } | null;
}

/** The tab of a material by its group. */
export function materialTab(id: MaterialId): Exclude<InvEntry['tab'], 'furniture' | 'clothes' | 'tools'> {
  switch (getMaterialType(id).group) {
    case 'block':
      return 'blocks';
    case 'seed':
      return 'seeds';
    case 'crop':
    case 'food':
    case 'fish':
    case 'drink':
      return 'food';
    default:
      return 'other';
  }
}

/** Every stack the drawer can show (see the file head for the order). */
export function inventoryEntries(
  inv: Inventory,
  wardrobe: Readonly<Record<string, number>> = {},
  tools: readonly { id: string; name: string; icon: string; title: string }[] = [],
  potions: number = 0,
): InvEntry[] {
  const out: InvEntry[] = [];
  const seen = new Set<string>();
  const add = (id: string, hotbar: number | null, bagSlot: InvEntry['bagSlot']): void => {
    if (seen.has(id)) return;
    seen.add(id);
    if (isMaterialId(id)) {
      const count = inv.materials[id] ?? 0;
      if (count <= 0) return;
      const t = getMaterialType(id);
      out.push({ id, kind: 'material', tab: materialTab(id), name: t.name, rank: t.rank, count, hotbar, bagSlot });
      return;
    }
    let name: string;
    try {
      name = getFurnitureType(id).name;
    } catch {
      return;
    }
    const count = countInInventory(inv.furniture, id);
    if (count <= 0) return;
    out.push({ id, kind: 'furniture', tab: 'furniture', name, rank: rankOf(id), count, hotbar, bagSlot });
  };
  inv.hotbar.forEach((id, i) => id !== null && add(id, i, null));
  inv.bag.furniture.forEach((id, i) => id !== null && add(id, null, { area: 'furniture', index: i }));
  inv.bag.materials.forEach((id, i) => id !== null && add(id, null, { area: 'materials', index: i }));
  for (const [id, n] of Object.entries(wardrobe)) {
    const c = getClothing(id);
    if (!c || n <= 0) continue;
    out.push({ id, kind: 'clothes', tab: 'clothes', name: c.name, rank: c.rank, count: n, hotbar: null, bagSlot: null });
  }
  for (const { id, name, icon, title } of tools) {
    out.push({ id, kind: 'tool', tab: 'tools', name, icon, description: title, rank: rankOf(id), count: 1, hotbar: null, bagSlot: null });
  }
  if (potions > 0) {
    const { id, name } = getGear('health_potion');
    out.push({ id, kind: 'potion', tab: 'food', name, rank: rankOf(id), count: potions, hotbar: null, bagSlot: null });
  }
  return out;
}

/** Folds a search word for matching: lower case, accents off. */
const fold = (s: string): string => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Does this name hold every word of the search? */
export function nameHas(name: string, query: string): boolean {
  const folded = fold(name);
  return fold(query).split(/\s+/).every((w) => folded.includes(w));
}

/** Bait is a view of eligible Food stacks. Use the same family and value checks as baitOffers. */
export function eligibleBaitFamily(e: InvEntry) {
  if (e.tab !== 'food' || e.kind !== 'material' || e.count < 1) return null;
  const family = baitFamilyOf(e.id);
  return family !== null && baitOk(e.id, family) ? family : null;
}

const BLOCK_KITS = BUILD_STYLES.map(style => style.name);
export type BlockKit = typeof BLOCK_KITS[number];

const kits = new Map(BUILD_STYLES.map(style => [style.name, new Set<string>(style.ids)] as const));
/** Only offer filters backed by stacks still in the hotbar or bag, independent of the current search. */
export function ownedBlockKits(entries: readonly InvEntry[]): BlockKit[] {
  return BLOCK_KITS.filter(k => entries.some(e => e.tab === 'blocks' && e.count > 0 && kits.get(k)?.has(e.id)));
}

/** The entries of a tab whose name holds the search text (every word of it). */
export function filterEntries(entries: readonly InvEntry[], tab: InvTab, query = '', kit: BlockKit | null = null): InvEntry[] {
  return entries.filter((e) => (tab === 'all' || e.tab === tab || (tab === 'bait' && eligibleBaitFamily(e) !== null))
    && (tab !== 'blocks' || !kit || (e.count > 0 && kits.get(kit)?.has(e.id)))
    && nameHas(e.name, query));
}

/** How many stacks each tab holds (for the tab badges; 'all' = everything). */
export function tabCounts(entries: readonly InvEntry[]): Record<InvTab, number> {
  const c: Record<InvTab, number> = { all: entries.length, blocks: 0, seeds: 0, bait: 0, food: 0, furniture: 0, clothes: 0, tools: 0, other: 0 };
  for (const e of entries) {
    c[e.tab]++;
    if (eligibleBaitFamily(e) !== null) c.bait++;
  }
  return c;
}

const SECTION_ORDER: readonly InvEntry['tab'][] = ['blocks', 'food', 'furniture', 'clothes', 'tools', 'other', 'seeds'];

function grouped(entries: readonly InvEntry[], key: (entry: InvEntry) => string): Map<string, InvEntry[]> {
  const groups = new Map<string, InvEntry[]>();
  for (const e of entries) {
    const label = key(e);
    const group = groups.get(label);
    if (group) group.push(e);
    else groups.set(label, [e]);
  }
  return groups;
}

/** One continuous bag. Preserve the chosen sort within each family, even for pinned items. */
export function bagGrid(entries: readonly InvEntry[], query = ''): InvEntry[] {
  const style = ownedBlockKits(entries).find(k => fold(k) === fold(query.trim()));
  const visible = style
    ? entries.filter(e => kits.get(style)?.has(e.id) || fold(e.name).includes(fold(style)))
    : filterEntries(entries, 'all', query);
  const seeds: InvEntry[] = [];
  const rest: InvEntry[] = [];
  for (const e of visible) {
    if (e.tab === 'seeds' && seedFamily(e.id) === 'block') seeds.push(e);
    else rest.push(e);
  }
  return seeds.concat(inventorySections(rest, 'all').flatMap(section => section.entries));
}

/** Entries have already been filtered and sorted. Keep the seed families together at the end of All. */
export function inventorySections(entries: readonly InvEntry[], tab: InvTab): { label: string; entries: InvEntry[] }[] {
  if (tab === 'bait') return entries.length ? [{ label: INV_TAB_LABEL.bait, entries: [...entries] }] : [];
  const sections: { label: string; entries: InvEntry[] }[] = [];
  const tabs = grouped(entries, e => e.tab);
  for (const category of tab === 'all' ? SECTION_ORDER : [tab]) {
    const stacks = tabs.get(category);
    if (!stacks) continue;
    if (category === 'seeds') {
      for (const group of groupBySeedFamily(stacks, e => e.id)) sections.push({ label: group.label, entries: group.items });
    } else if (category === 'clothes') {
      const bySlot = grouped(stacks, e => getClothing(e.id)?.slot ?? 'hair');
      for (const slot of [...WARDROBE_SLOTS, 'hair'] as const) {
        const group = bySlot.get(slot);
        if (group) sections.push({ label: slot === 'hair' ? 'Hair' : WARDROBE_SLOT_LABEL[slot], entries: group });
      }
    } else if (category === 'food' || category === 'other') {
      for (const [label, group] of grouped(stacks, materialSection)) sections.push({ label, entries: group });
    } else {
      sections.push({ label: INV_TAB_LABEL[category], entries: stacks });
    }
  }
  return sections;
}

function materialSection(e: InvEntry): string {
  if (e.kind === 'potion') return 'Potions';
  if (!isMaterialId(e.id)) return INV_TAB_LABEL[e.tab];
  switch (getMaterialType(e.id).group) {
    case 'crop': return 'Crops';
    case 'food': return 'Dishes';
    case 'fish': return 'Fish';
    case 'drink': return 'Drinks';
    case 'thing': return 'Flotsam';
    default:
      if (e.id.endsWith('_dye')) return 'Dyes';
      if (e.id.startsWith('pet_')) return 'Pets';
      if (e.id.endsWith('_ore') || e.id.endsWith('_bar') || ['coal', 'gold_nugget', 'gem', 'diamond', 'crystal'].includes(e.id)) return 'Ores, bars & gems';
      return 'Materials';
  }
}

/**
 * D21 (H15, owner wish 7 Dec): in the All tab the seeds sit APART from the rest: everything else first, then the seeds as one group (under a
 * 'Seeds' header in the drawer); the order inside each part stays as given (sort mode). Other tabs are returned as they are.
 */
export function seedsApart(entries: readonly InvEntry[], tab: InvTab): InvEntry[] {
  if (tab !== 'all') return [...entries];
  return [...entries.filter((e) => e.tab !== 'seeds'), ...entries.filter((e) => e.tab === 'seeds')];
}

/** D21: the device key of the last filter chip (localStorage via the drawer's storage; never in the save). */
export const TAB_KEY = 'bag.tab';

/** The stored chip, or 'all' for nothing / an unknown word. */
export function parseTab(raw: string | null): InvTab {
  return raw !== null && (INV_TABS as readonly string[]).includes(raw) ? (raw as InvTab) : 'all';
}

/** The first free hotbar slot, or null when all are taken. */
export function freeHotbarSlot(hotbar: readonly (string | null)[]): number | null {
  const i = hotbar.indexOf(null);
  return i >= 0 ? i : null;
}
