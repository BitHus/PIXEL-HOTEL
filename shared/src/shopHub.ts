// UI-HUB (owner 4 Dec): THE CATALOG AS A TILE HUB. Pure: the category tree of shared/data/shopHub.json laid over everything the catalog
// sells (packs, furniture, floors and walls, blocks, seeds, hats). The client (ui/shopHubPanel.ts) only draws what buildHub returns.
//   - every sellable thing sits in EXACTLY ONE leaf (leaves are tried in tree order, the first match takes the good; a good no leaf
//     takes lands in an automatic 'More' tile, so a new catalog thing can never be lost);
//   - empty tiles hide, every tile carries its count, the order is the data order;
//   - packsOnly (CS4 SHOP_PACKS_ONLY: the stalls sell the rest) = only packs are goods here, plus the 'Find it' page;
//   - no prices, stock or rules live here: prices are the catalog's own functions.
import data from '../data/shopHub.json';
import { blockPrice, catalogBlocks, catalogPrice, catalogTypes } from './economy.ts';
import { HATS, hatCatalogPrice } from './clothing.ts';
import { seedsForSale } from './farm.ts';
import { PACK_TYPES } from './packs.ts';
import { STYLE_TYPES, stylePrice } from './styles.ts';
import type { Rank } from './types.ts';

export type HubGoodKind = 'pack' | 'furniture' | 'style' | 'block' | 'seed' | 'hat';

/** One sellable thing of the catalog. key = '<kind>:<id>' (a style's id is '<floor|wall>:<id>'). */
export interface HubGood {
  key: string;
  kind: HubGoodKind;
  id: string;
  name: string;
  price: number;
  /** null = no rank shown (styles, packs). */
  rank: Rank | null;
  traits: readonly string[];
}

export interface HubFilter {
  kind: HubGoodKind | readonly HubGoodKind[];
  /** At least one of these traits. */
  any?: readonly string[];
  /** Every one of these traits. */
  all?: readonly string[];
  /** None of these traits. */
  none?: readonly string[];
  /** Only these ids. */
  ids?: readonly string[];
}

export type HubPage = 'earn' | 'find';

export interface HubNodeDef {
  id: string;
  name: string;
  line: string;
  tint: string;
  when?: 'packsOnly' | 'full';
  children?: readonly HubNodeDef[];
  filter?: HubFilter;
  page?: HubPage;
  /** Good keys (or 'glyph:<name>') to show on the tile; absent = the first goods. */
  cover?: readonly string[];
  /** 'YYYY-MM-DD' (UTC): the day this category last got new things. It drives the NEW ribbon (hubIsNew); never a timer or an offer. */
  since?: string;
}

export interface HubEarnWay {
  icon: string;
  name: string;
  line: string;
}

export interface HubData {
  featured: { id: string; name: string; line: string; tint: string; keys: readonly string[] } | null;
  event: { id: string; name: string; line: string; tint: string } | null;
  nodes: readonly HubNodeDef[];
  earn: readonly HubEarnWay[];
  earnFoot: string;
}

export const SHOP_HUB = data as unknown as HubData;

/** group = sub-tiles; leaf = goods; page = an info page; link = opens something else (the season stall); featured = a shortcut to goods. */
export type HubTileKind = 'group' | 'leaf' | 'page' | 'link' | 'featured';

export interface HubTile {
  id: string;
  name: string;
  line: string;
  tint: string;
  kind: HubTileKind;
  /** Goods under this tile (a group: the sum of its children; page and link: 0). */
  count: number;
  /** Up to HUB_COVER_MAX good keys (or 'glyph:<name>') for the tile's picture. */
  cover: readonly string[];
  /** The ONE tile of a hub with the accent frame. */
  accent: boolean;
  children: readonly HubTile[];
  goods: readonly HubGood[];
  page: HubPage | null;
  /** link only: what it opens. */
  link: string | null;
  /** The data's `since` day (a group: the newest of its sub-tiles); null = none. */
  since: string | null;
  /** BIG-ALL-6, the event link only: the event's top line (days left, tickets, pieces in reach), shown as the tile's sub line. */
  note?: string;
}

/** Pictures on one tile. */
export const HUB_COVER_MAX = 3;
/** The id of the automatic tile for goods no leaf takes. */
export const HUB_REST_ID = 'more';

const truthyTraits = (o: object): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v === true || (Array.isArray(v) ? v.length > 0 : typeof v === 'object' && v !== null) ? [k] : []));

/** Everything the catalog sells, in shelf order (packs, furniture, styles, blocks, seeds, hats). packsOnly = packs alone. */
export function shopGoods(packsOnly = false): HubGood[] {
  const packs: HubGood[] = PACK_TYPES.map((p) => ({ key: `pack:${p.id}`, kind: 'pack', id: p.id, name: p.name, price: p.gemPrice, rank: null, traits: [`pool:${p.pool}`] }));
  if (packsOnly) return packs;
  const furniture: HubGood[] = catalogTypes().map((t) => ({
    key: `furniture:${t.id}`,
    kind: 'furniture',
    id: t.id,
    name: t.name,
    price: catalogPrice(t.id),
    rank: t.rank,
    traits: [...truthyTraits(t), ...(t.blocks ? [] : ['flat']), `in:${t.placeIn}`, `cat:${t.category}`],
  }));
  const styles: HubGood[] = STYLE_TYPES.filter((s) => s.inCatalog).map((s) => ({ key: `style:${s.kind}:${s.id}`, kind: 'style', id: `${s.kind}:${s.id}`, name: s.name, price: stylePrice(s), rank: null, traits: [s.kind] }));
  const blocks: HubGood[] = catalogBlocks().map((b) => ({ key: `block:${b.id}`, kind: 'block', id: b.id, name: b.name, price: blockPrice(b.id), rank: b.rank, traits: truthyTraits(b) }));
  const seeds: HubGood[] = seedsForSale().map((c) => ({ key: `seed:${c.seed}`, kind: 'seed', id: c.seed, name: c.seedName, price: c.seedPrice ?? 0, rank: c.rank, traits: [] }));
  const hats: HubGood[] = HATS.flatMap((h) => {
    const price = hatCatalogPrice(h.id);
    return price === null ? [] : [{ key: `hat:${h.id}`, kind: 'hat' as const, id: h.id, name: h.name, price, rank: h.rank, traits: [] }];
  });
  return [...packs, ...furniture, ...styles, ...blocks, ...seeds, ...hats];
}

/** True when the good passes the leaf's filter. */
export function hubMatches(f: HubFilter, g: HubGood): boolean {
  const kinds = typeof f.kind === 'string' ? [f.kind] : f.kind;
  if (!kinds.includes(g.kind)) return false;
  if (f.ids && !f.ids.includes(g.id)) return false;
  if (f.any && !f.any.some((t) => g.traits.includes(t))) return false;
  if (f.all && !f.all.every((t) => g.traits.includes(t))) return false;
  if (f.none && f.none.some((t) => g.traits.includes(t))) return false;
  return true;
}

export interface HubContext {
  packsOnly?: boolean;
  /** The running season with a stall (its tile shows and takes the accent frame); null = none. */
  season?: { id: string; name: string; line?: string } | null;
}

const leavesOf = (defs: readonly HubNodeDef[]): HubNodeDef[] => defs.flatMap((d) => (d.children ? leavesOf(d.children) : d.filter ? [d] : []));

/**
 * The hub's tiles for these goods: the data tree with every good in its first matching leaf, empty tiles dropped, counts and cover
 * pictures filled in. Root order: the season stall (when on), the featured shortcut, the data nodes, the automatic 'More' tile.
 */
export function buildHub(goods: readonly HubGood[], ctx: HubContext = {}, hub: HubData = SHOP_HUB): HubTile[] {
  const packsOnly = ctx.packsOnly === true;
  const shown = (d: HubNodeDef): boolean => d.when === undefined || (d.when === 'packsOnly') === packsOnly;
  const prune = (defs: readonly HubNodeDef[]): HubNodeDef[] => defs.filter(shown).map((d) => (d.children ? { ...d, children: prune(d.children) } : d));
  const defs = prune(hub.nodes);
  // First match wins, in tree order.
  const leaves = leavesOf(defs);
  const taken = new Map<string, HubGood[]>(leaves.map((l) => [l.id, []]));
  const rest: HubGood[] = [];
  for (const g of goods) {
    const leaf = leaves.find((l) => hubMatches(l.filter!, g));
    if (leaf) taken.get(leaf.id)!.push(g);
    else rest.push(g);
  }
  const known = new Set(goods.map((g) => g.key));
  const coverOf = (d: { cover?: readonly string[] }, fallback: readonly string[]): string[] => {
    const own = (d.cover ?? []).filter((k) => k.startsWith('glyph:') || known.has(k));
    return [...own, ...fallback.filter((k) => !own.includes(k))].slice(0, HUB_COVER_MAX);
  };
  const tile = (d: HubNodeDef): HubTile | null => {
    const base = { id: d.id, name: d.name, line: d.line, tint: d.tint, accent: false, link: null, since: d.since ?? null };
    if (d.children) {
      const children = d.children.flatMap((c) => tile(c) ?? []);
      if (children.length === 0) return null;
      // One picture from each sub-tile first, so the group shows its range.
      const firsts = children.flatMap((c) => c.cover.slice(0, 1));
      const since = [d.since ?? '', ...children.map((c) => c.since ?? '')].sort().pop() || null;
      return { ...base, since, kind: 'group', count: children.reduce((a, c) => a + c.count, 0), cover: coverOf(d, firsts), children, goods: [], page: null };
    }
    if (d.filter) {
      const mine = taken.get(d.id) ?? [];
      if (mine.length === 0) return null;
      return { ...base, kind: 'leaf', count: mine.length, cover: coverOf(d, mine.map((g) => g.key)), children: [], goods: mine, page: null };
    }
    if (d.page) return { ...base, kind: 'page', count: 0, cover: coverOf(d, []), children: [], goods: [], page: d.page };
    return null;
  };
  const out: HubTile[] = [];
  const season = ctx.season ?? null;
  if (season && hub.event) {
    const e = hub.event;
    // BIG-ALL-6: the event's own top line (days left, tickets, pieces in reach) is the tile's sub line (shown at every width).
    const note = season.line ? { note: season.line } : {};
    out.push({ ...note, id: e.id, name: e.name.replace('{season}', season.name), line: e.line, tint: e.tint, kind: 'link', count: 0, cover: ['glyph:event'], accent: true, children: [], goods: [], page: null, link: season.id, since: null });
  }
  if (hub.featured) {
    const f = hub.featured;
    const picks = f.keys.flatMap((k) => goods.find((g) => g.key === k) ?? []);
    if (picks.length > 0) out.push({ id: f.id, name: f.name, line: f.line, tint: f.tint, kind: 'featured', count: picks.length, cover: picks.map((g) => g.key).slice(0, HUB_COVER_MAX), accent: out.length === 0, children: [], goods: picks, page: null, link: null, since: null });
  }
  out.push(...defs.flatMap((d) => tile(d) ?? []));
  if (rest.length > 0) out.push({ id: HUB_REST_ID, name: 'More', line: 'Everything else on the shelf.', tint: 'wood', kind: 'leaf', count: rest.length, cover: rest.map((g) => g.key).slice(0, HUB_COVER_MAX), accent: false, children: [], goods: rest, page: null, link: null, since: null });
  return out;
}

/** NEW ribbon: a category shows it for this many days after its `since` day, until the player has opened it. */
export const HUB_NEW_DAYS = 14;
/**
 * True when a tile wears the NEW ribbon: its `since` day lies at most HUB_NEW_DAYS back and the player has not opened the tile since
 * (seenMs = when this device last opened it, null = never). A plain marker of what was added: no countdown, no offer, nothing ends.
 */
export function hubIsNew(since: string | null, nowMs: number, seenMs: number | null): boolean {
  if (since === null) return false;
  const at = Date.parse(`${since}T00:00:00Z`);
  if (Number.isNaN(at) || nowMs < at || nowMs - at >= HUB_NEW_DAYS * 86_400_000) return false;
  return seenMs === null || seenMs < at;
}

/** Every leaf tile (not the featured shortcut), depth first. */
export function hubLeaves(tiles: readonly HubTile[]): HubTile[] {
  return tiles.flatMap((t) => (t.kind === 'group' ? hubLeaves(t.children) : t.kind === 'leaf' ? [t] : []));
}

/** How many goods the whole hub sells (each once; the featured shortcut is not counted twice). */
export function hubTotal(tiles: readonly HubTile[]): number {
  return hubLeaves(tiles).reduce((a, t) => a + t.count, 0);
}

/** The tiles a stored path of ids opens, root first; it stops at the first id that no longer exists (a stale memory opens the hub or a parent). */
export function hubResolve(tiles: readonly HubTile[], ids: readonly string[]): HubTile[] {
  const out: HubTile[] = [];
  let level = tiles;
  for (const id of ids) {
    const t = level.find((x) => x.id === id && x.kind !== 'link');
    if (!t) break;
    out.push(t);
    level = t.children;
  }
  return out;
}

/** The path (tile ids, root first) to the leaf that sells this good; [] when nothing sells it. */
export function hubPathOf(tiles: readonly HubTile[], key: string): string[] {
  for (const t of tiles) {
    if (t.kind === 'leaf' && t.goods.some((g) => g.key === key)) return [t.id];
    if (t.kind === 'group') {
      const sub = hubPathOf(t.children, key);
      if (sub.length > 0) return [t.id, ...sub];
    }
  }
  return [];
}

/** Goods whose name holds the query (case ignored), each once, shelf order; '' = none. */
export function hubSearch(goods: readonly HubGood[], query: string): HubGood[] {
  const q = query.trim().toLowerCase();
  return q === '' ? [] : goods.filter((g) => g.name.toLowerCase().includes(q));
}

/** Where Escape / Back goes. A picked good is dropped first, then one level up; at the root with nothing picked the panel closes. */
export type HubBack = { t: 'unpick' } | { t: 'up'; path: string[] } | { t: 'close' };
export function hubBack(path: readonly string[], picked: boolean): HubBack {
  if (picked) return { t: 'unpick' };
  if (path.length > 0) return { t: 'up', path: path.slice(0, -1) };
  return { t: 'close' };
}

/** HUB_COLS_*: tiles per row for a body this wide (px): 2 on a phone, 3 on a wide panel, 4 from there. */
export const HUB_COLS_3_FROM = 440;
export const HUB_COLS_4_FROM = 640;
export function hubColumns(widthPx: number): 2 | 3 | 4 {
  return widthPx >= HUB_COLS_4_FROM ? 4 : widthPx >= HUB_COLS_3_FROM ? 3 : 2;
}

/** The tile's count line: '12 pieces', '1 piece', '' for a page or link (LF9: was 'things'). */
export function hubCountText(t: Pick<HubTile, 'count' | 'kind' | 'note'>): string {
  if (t.kind === 'link') return t.note ?? '';
  if (t.kind === 'page') return '';
  return t.count === 1 ? '1 piece' : `${t.count} pieces`;
}

/** The old tab ids (the 'catalog-tab' window event, e.g. the Menu's Packs tile) as hub paths. */
export const HUB_TAB_PATHS: Readonly<Record<string, readonly string[]>> = {
  packs: ['packs'],
  home: ['furniture'],
  shop: ['furniture'],
  decor: ['styles'],
  blocks: ['blocks'],
  seeds: ['seeds'],
  clothes: ['hats'],
  find: ['find'],
};

/** UI-HUB flag: the hub is the default; ?shophub=0 (or the stored device choice '0') falls back to the old tab view until the tester has seen it. */
export const SHOP_HUB_ENABLED = true;
export function shopHubOn(flag: boolean, query: string | null, stored: string | null): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  if (stored === '0') return false;
  return flag || stored === '1';
}
