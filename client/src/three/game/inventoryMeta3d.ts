// BAG EXTRAS, the pure part (SH2 slot badges, SH3 sort; NOTES SH2 SH3 SH10): what is NEW since the bag was last looked at, the hearts
// (favourites), the sort modes and the device-storage shape. No DOM, no storage calls (the drawer reads and writes the JSON string).
import type { Rank } from '@pixel-hotel/shared';
import { INV_TABS, type InvEntry } from './inventoryModel3d.ts';

export type SortMode = 'slot' | 'kind' | 'rank' | 'count' | 'newest';
export const SORT_MODES: readonly SortMode[] = ['slot', 'kind', 'rank', 'count', 'newest'];
export const SORT_LABEL: Readonly<Record<SortMode, string>> = { slot: 'Bag', kind: 'Kind', rank: 'Rank', count: 'Count', newest: 'Newest' };

export interface BagMeta {
  /** The count of each item when it was last looked at; 0 = found but not looked at yet (NEW). */
  seen: Record<string, number>;
  /** The count of each item at the last refresh (a rise = a gain). */
  last: Record<string, number>;
  /** When each item was last gained (a rising number, for the Newest sort). */
  stamp: Record<string, number>;
  seq: number;
  /** Hearts: favourites are never dropped or offered to a trade. */
  fav: string[];
  sort: SortMode;
  /** The player tapped Sort themselves: then 'slot' (bag order) is respected too. */
  picked?: boolean;
}

/** Owner 1 Jan 2027: the bag is sorted without being asked. */
export const DEFAULT_SORT: SortMode = 'kind';

export const emptyMeta = (): BagMeta => ({ seen: {}, last: {}, stamp: {}, seq: 0, fav: [], sort: DEFAULT_SORT });

export const META_KEY = 'bag.meta';

const RANK_ORDER: Readonly<Record<Rank, number>> = { legendary: 0, ultra_rare: 1, rare: 2, common: 3 };

/** Reads the stored JSON; anything off gives the empty state (a broken or foreign value never throws). */
export function parseMeta(raw: string | null): BagMeta {
  if (!raw) return emptyMeta();
  try {
    const v = JSON.parse(raw) as Partial<BagMeta>;
    const nums = (o: unknown): Record<string, number> => {
      const out: Record<string, number> = {};
      if (o && typeof o === 'object') for (const [k, n] of Object.entries(o)) if (typeof n === 'number' && Number.isFinite(n)) out[k] = n;
      return out;
    };
    return {
      seen: nums(v.seen),
      last: nums(v.last),
      stamp: nums(v.stamp),
      seq: typeof v.seq === 'number' && Number.isFinite(v.seq) ? v.seq : 0,
      fav: Array.isArray(v.fav) ? v.fav.filter((x): x is string => typeof x === 'string') : [],
      // 'slot' without `picked` is the old default, stored on every device: it moves to the new default.
      sort: SORT_MODES.includes(v.sort as SortMode) && (v.picked === true || v.sort !== 'slot') ? (v.sort as SortMode) : DEFAULT_SORT,
      ...(v.picked === true ? { picked: true } : {}),
    };
  } catch {
    return emptyMeta();
  }
}

/**
 * New stacks arrived: a stack above its last count is a gain (fresh stamp for the Newest sort). NEW is only for a KIND of item this bag
 * never held before (tester 22 Dec: a ribbon on every refilled stack said nothing), until it is looked at. `first` = this device has no
 * stored state yet: everything in the bag counts as seen (no ribbon storm on the first open).
 */
export function applyGains(meta: BagMeta, entries: readonly InvEntry[], first = false): BagMeta {
  const seen = { ...meta.seen };
  // The drawer supplies the complete inventory. A missing stack is depleted, so its return is a fresh gain.
  const last: Record<string, number> = {};
  const stamp = { ...meta.stamp };
  let seq = meta.seq;
  for (const e of entries) {
    const had = meta.last[e.id];
    if (had === undefined) {
      seen[e.id] ??= first ? e.count : 0;
      if (!first && e.count > 0) stamp[e.id] = ++seq;
    } else if (e.count > had) stamp[e.id] = ++seq;
    last[e.id] = e.count;
  }
  return { ...meta, seen, last, stamp, seq };
}

export function isNew(meta: Pick<BagMeta, 'seen'>, e: Pick<InvEntry, 'id' | 'count'>): boolean {
  return e.count > 0 && meta.seen[e.id] === 0;
}

/** HUD 27 DEC (tester: after one evening nearly every cell wore a ribbon): only the latest few new kinds say so. */
export const NEW_MAX = 3;
export function newIds(meta: Pick<BagMeta, 'seen' | 'stamp'>, entries: readonly Pick<InvEntry, 'id' | 'count'>[]): Set<string> {
  const fresh = entries.filter((e) => isNew(meta, e)).sort((a, b) => (meta.stamp[b.id] ?? 0) - (meta.stamp[a.id] ?? 0));
  return new Set(fresh.slice(0, NEW_MAX).map((e) => e.id));
}

/** The item was looked at: it is no longer new. */
export function markSeen(meta: BagMeta, e: Pick<InvEntry, 'id' | 'count'>): BagMeta {
  if (meta.seen[e.id] === e.count) return meta;
  return { ...meta, seen: { ...meta.seen, [e.id]: e.count } };
}

export function isFavourite(meta: Pick<BagMeta, 'fav'>, id: string): boolean {
  return meta.fav.includes(id);
}

export function toggleFavourite(meta: BagMeta, id: string): BagMeta {
  return { ...meta, fav: isFavourite(meta, id) ? meta.fav.filter((f) => f !== id) : [...meta.fav, id] };
}

/** Any 'drop' (and later a trade picker) goes through this: favourites are left out. */
export function withoutFavourites<T extends string>(ids: readonly T[], meta: Pick<BagMeta, 'fav'>): T[] {
  return ids.filter((id) => !meta.fav.includes(id));
}

export function nextSort(mode: SortMode): SortMode {
  return SORT_MODES[(SORT_MODES.indexOf(mode) + 1) % SORT_MODES.length]!;
}

/** The grid order for a sort mode (a copy; 'slot' keeps the model's order). Ties fall back to the name, then the id. */
export function sortEntries(entries: readonly InvEntry[], mode: SortMode, meta: Pick<BagMeta, 'stamp'>): InvEntry[] {
  const out = [...entries];
  if (mode === 'slot') return out;
  const byName = (a: InvEntry, b: InvEntry): number => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  const key = (a: InvEntry, b: InvEntry): number => {
    switch (mode) {
      case 'kind':
        return INV_TABS.indexOf(a.tab) - INV_TABS.indexOf(b.tab);
      case 'rank':
        return RANK_ORDER[a.rank] - RANK_ORDER[b.rank];
      case 'count':
        return b.count - a.count;
      default:
        return (meta.stamp[b.id] ?? 0) - (meta.stamp[a.id] ?? 0);
    }
  };
  return out.sort((a, b) => key(a, b) || byName(a, b));
}
