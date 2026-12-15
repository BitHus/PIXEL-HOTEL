// INVENTORY DRAWER, the pure part (2.19, NOTES 3D DRAWERS): which stacks the drawer's grid shows under which tab, in which order, and the
// search filter. No DOM. A stack is a furniture type or a material the player has (count > 0 or a hotbar slot), or a spare clothing piece.
// Order: the hotbar first (its key shows on the cell), then the bag's Furniture tab, then its Materials tab, each in slot order (so Sort
// and Stack still decide it), then spare clothes. Counts come from the inventory like everywhere else.
import { countInInventory, getClothing, getFurnitureType, getMaterialType, isMaterialId, rankOf, type Inventory, type MaterialId, type Rank } from '@pixel-hotel/shared';

export type InvTab = 'all' | 'blocks' | 'seeds' | 'food' | 'furniture' | 'clothes' | 'other';
export const INV_TABS: readonly InvTab[] = ['all', 'blocks', 'seeds', 'food', 'furniture', 'clothes', 'other'];
export const INV_TAB_LABEL: Readonly<Record<InvTab, string>> = {
  all: 'All',
  blocks: 'Blocks',
  seeds: 'Seeds',
  food: 'Food & drink',
  furniture: 'Furniture',
  clothes: 'Clothes',
  other: 'Other',
};

export interface InvEntry {
  id: string;
  kind: 'furniture' | 'material' | 'clothes';
  tab: Exclude<InvTab, 'all'>;
  name: string;
  rank: Rank;
  count: number;
  /** Its hotbar slot (0-based), or null when it sits in the bag. */
  hotbar: number | null;
  /** Its bag slot (null for hotbar stacks and clothes). */
  bagSlot: { area: 'furniture' | 'materials'; index: number } | null;
}

/** The tab of a material by its group. */
export function materialTab(id: MaterialId): Exclude<InvTab, 'all' | 'furniture' | 'clothes'> {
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
export function inventoryEntries(inv: Inventory, spares: Readonly<Record<string, number>> = {}): InvEntry[] {
  const out: InvEntry[] = [];
  const seen = new Set<string>();
  const add = (id: string, hotbar: number | null, bagSlot: InvEntry['bagSlot']): void => {
    if (seen.has(id)) return;
    seen.add(id);
    if (isMaterialId(id)) {
      const count = inv.materials[id] ?? 0;
      if (count <= 0 && hotbar === null) return;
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
    if (count <= 0 && hotbar === null) return;
    out.push({ id, kind: 'furniture', tab: 'furniture', name, rank: rankOf(id), count, hotbar, bagSlot });
  };
  inv.hotbar.forEach((id, i) => id !== null && add(id, i, null));
  inv.bag.furniture.forEach((id, i) => id !== null && add(id, null, { area: 'furniture', index: i }));
  inv.bag.materials.forEach((id, i) => id !== null && add(id, null, { area: 'materials', index: i }));
  for (const [id, n] of Object.entries(spares)) {
    const c = getClothing(id);
    if (!c || n <= 0) continue;
    out.push({ id, kind: 'clothes', tab: 'clothes', name: c.name, rank: c.rank, count: n, hotbar: null, bagSlot: null });
  }
  return out;
}

/** Folds a search word for matching: lower case, accents off. */
const fold = (s: string): string => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** The entries of a tab whose name holds the search text (every word of it). */
export function filterEntries(entries: readonly InvEntry[], tab: InvTab, query = ''): InvEntry[] {
  const words = fold(query).split(/\s+/).filter((w) => w !== '');
  return entries.filter((e) => (tab === 'all' || e.tab === tab) && words.every((w) => fold(e.name).includes(w)));
}

/** How many stacks each tab holds (for the tab badges; 'all' = everything). */
export function tabCounts(entries: readonly InvEntry[]): Record<InvTab, number> {
  const c: Record<InvTab, number> = { all: entries.length, blocks: 0, seeds: 0, food: 0, furniture: 0, clothes: 0, other: 0 };
  for (const e of entries) c[e.tab]++;
  return c;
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
