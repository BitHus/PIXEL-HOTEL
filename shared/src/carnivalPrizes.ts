// L14c CARNIVAL PRIZES (owner wish, pack fairness rules): one ticket = one roll, RANK FIRST (RANK_WEIGHTS, like packs), then a kind by
// CARNIVAL_KIND_WEIGHTS, then an item of that rank. Gems are tiny and capped; the legendary is a tiny cosmetic follower pet. The odds are
// data (carnivalOdds) so the card can show them before play. A duplicate is a SPARE (nothing special: the item just goes to the bag again).
// Pure: the rng is passed in. Behind CARNIVAL_ENABLED (no roll while off).
import { CARNIVAL_ENABLED, CARNIVAL_GEM_CAP, CARNIVAL_GEMS_BY_RANK, CARNIVAL_KIND_WEIGHTS, CARNIVAL_PET_IDS } from './config.ts';
import { CLOTHING } from './clothing.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { RANKS, rankWeights } from './ranks.ts';
import type { Rank, Rng } from './types.ts';

export type CarnivalKind = 'gems' | 'furniture' | 'clothing' | 'pet';

export interface CarnivalPrize {
  kind: CarnivalKind;
  rank: Rank;
  /** Furniture type id, clothing id or pet id ('gem' for gems). */
  id: string;
  /** Gems for a gems prize, else 1. */
  qty: number;
}

/** The items a kind can give at a rank. */
export function carnivalPool(kind: CarnivalKind, rank: Rank): string[] {
  if (kind === 'gems') return CARNIVAL_GEMS_BY_RANK[rank] > 0 ? ['gem'] : [];
  if (kind === 'furniture') return FURNITURE_TYPES.filter((f) => f.inCatalog && !f.noDrop && f.rank === rank).map((f) => f.id);
  if (kind === 'clothing') return CLOTHING.filter((c) => !c.free && c.pack !== false && c.rank === rank).map((c) => c.id);
  return rank === 'legendary' ? [...CARNIVAL_PET_IDS] : [];
}

function kindWeights(rank: Rank): { kind: CarnivalKind; w: number }[] {
  const table = CARNIVAL_KIND_WEIGHTS[rank] as Partial<Record<CarnivalKind, number>>;
  return (Object.keys(table) as CarnivalKind[]).map((kind) => ({ kind, w: table[kind] ?? 0 })).filter((k) => k.w > 0 && carnivalPool(k.kind, rank).length > 0);
}

/** The ranks that can come (some kind has an item). */
function ranksPresent(): Rank[] {
  return RANKS.filter((r) => kindWeights(r).length > 0);
}

/** Gems a gems prize pays at a rank (tiny, capped). */
export function carnivalGems(rank: Rank): number {
  return Math.max(0, Math.min(CARNIVAL_GEM_CAP, CARNIVAL_GEMS_BY_RANK[rank]));
}

export interface CarnivalOddsRow {
  rank: Rank;
  /** Chance of this rank, 0..1 (RANK_WEIGHTS among the ranks that can come). */
  chance: number;
  kinds: { kind: CarnivalKind; chance: number; items: number; gems?: number }[];
}

/** The odds as data, shown before play. Sum of the rank chances = 1; per rank the kind chances sum to 1. */
export function carnivalOdds(): CarnivalOddsRow[] {
  const present = ranksPresent();
  const w = rankWeights();
  const total = present.reduce((a, r) => a + w[r], 0);
  return present.map((rank) => {
    const kw = kindWeights(rank);
    const kt = kw.reduce((a, k) => a + k.w, 0);
    return {
      rank,
      chance: w[rank] / total,
      kinds: kw.map((k) => ({ kind: k.kind, chance: k.w / kt, items: carnivalPool(k.kind, rank).length, ...(k.kind === 'gems' ? { gems: carnivalGems(rank) } : {}) })),
    };
  });
}

/** One roll (one ticket). null while the carnival flag is off. */
export function rollCarnivalPrize(rng: Rng, enabled: boolean = CARNIVAL_ENABLED): CarnivalPrize | null {
  if (!enabled) return null;
  const present = ranksPresent();
  const w = rankWeights();
  const total = present.reduce((a, r) => a + w[r], 0);
  let roll = rng() * total;
  let rank = present[present.length - 1]!;
  for (const r of present) {
    if (roll < w[r]) { rank = r; break; }
    roll -= w[r];
  }
  const kw = kindWeights(rank);
  const kt = kw.reduce((a, k) => a + k.w, 0);
  let kr = rng() * kt;
  let kind = kw[kw.length - 1]!.kind;
  for (const k of kw) {
    if (kr < k.w) { kind = k.kind; break; }
    kr -= k.w;
  }
  if (kind === 'gems') return { kind, rank, id: 'gem', qty: carnivalGems(rank) };
  const pool = carnivalPool(kind, rank);
  const id = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
  return { kind, rank, id, qty: 1 };
}
