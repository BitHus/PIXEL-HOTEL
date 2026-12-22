// PURE (packBoxesPlan.test.ts): R21-PW-D a pack opens BOX BY BOX, and R21-PW-E a rare thing you made gets its own moment. The words,
// the order and the clock of ui/packBoxes.ts. The clock is the shared surprise opening's (three/fx/surpriseOpen.ts TIER_LOOK: wiggles,
// hop, light slit, sparks per tier), read through the rank of what is inside, so a pack parcel and a found chest move the same way.
// Nothing here rolls or grants: the finds were decided at Buy (GameAPI.openPack).
import { RANK_NAMES, RANKS, SURPRISE_TIER_RANK, type Gain, type PackFind, type Rank, type SurpriseTier } from '@pixel-hotel/shared';
import { TIER_LOOK } from '../three/fx/surpriseOpen.ts';

/** The ladder tier whose look a rank borrows (the inverse of the shared SURPRISE_TIER_RANK). */
export function rankTier(rank: Rank): SurpriseTier {
  const hit = (Object.keys(SURPRISE_TIER_RANK) as SurpriseTier[]).find((t) => SURPRISE_TIER_RANK[t] === rank);
  return hit ?? 'bronze';
}

/** From the tap to the open parcel (wiggle + lid), ms; reduced motion and 'Open all' = 0. */
export function boxOpenMs(rank: Rank, quick: boolean): number {
  if (quick) return 0;
  const L = TIER_LOOK[rankTier(rank)];
  return L.wiggleMs + L.openMs;
}

/** 'Open all' opens the rest one after the other, this far apart (ms). */
export const OPEN_ALL_GAP_MS = 90;

/** The small line under an opened find: NEW, Spare xN, or nothing (a block or seed just stacks). */
export function boxTag(f: PackFind): { text: string; fresh: boolean } | null {
  if (f.kind !== 'clothing') return null;
  if (f.isNew) return { text: 'NEW', fresh: true };
  return { text: `Spare x${f.copies}`, fresh: false };
}

/** The line above the parcels: what to do, how many are left, where it all went. */
export function boxesHint(total: number, opened: number): string {
  const left = total - opened;
  if (left <= 0) return 'All of it is in your bag.';
  if (opened === 0) return total === 1 ? 'Tap the parcel to open it.' : 'Tap each parcel to open it.';
  return left === 1 ? '1 parcel left.' : `${left} parcels left.`;
}

/** What a screen reader hears for a parcel. */
export function boxLabel(f: PackFind | null, i: number, total: number): string {
  if (!f) return `Closed parcel ${i + 1} of ${total}`;
  const tag = boxTag(f);
  return `${f.name}, ${RANK_NAMES[f.rank]}${tag ? `, ${tag.text}` : ''}`;
}

/** The rarest find's tier: the one sound 'Open all' plays. */
export function bestTier(finds: readonly PackFind[]): SurpriseTier {
  return rankTier(finds.reduce<Rank>((b, f) => (RANKS.indexOf(f.rank) > RANKS.indexOf(b) ? f.rank : b), 'common'));
}

/**
 * R21-PW-E: the made thing that earns a reveal: rare or better and never seen before this make (the Book's `seen` ids from BEFORE
 * the craft). The rarest of the gains; null = no moment (a common thing, or one made before).
 */
export function madeMoment(gains: readonly Gain[], seenBefore: Readonly<Record<string, unknown>>): Gain | null {
  let best: Gain | null = null;
  for (const g of gains) {
    if (g.rank === 'common' || g.itemId === 'gems' || g.itemId === 'gold' || g.itemId in seenBefore) continue;
    if (!best || RANKS.indexOf(g.rank) > RANKS.indexOf(best.rank)) best = g;
  }
  return best;
}

/** One line of the closing row: equal finds fall together with a count. */
export interface ClosingRow {
  id: string;
  name: string;
  rank: Rank;
  qty: number;
  tag: { text: string; fresh: boolean } | null;
}

const NONE: ReadonlySet<string> = new Set();

/** The blocks and seeds of a pack never held before it (`seen` = the Book's ids from BEFORE the pack); clothes carry their own isNew. */
export function newMaterials(finds: readonly PackFind[], seen: Readonly<Record<string, unknown>>): Set<string> {
  return new Set(finds.filter((f) => f.kind === 'material' && seen[f.id] === undefined).map((f) => f.id));
}

/** The closing row for the finds opened so far, rarest first (the order inside a rank = the order they were opened). `newIds` = newMaterials. */
export function closingRows(opened: readonly PackFind[], newIds: ReadonlySet<string> = NONE): ClosingRow[] {
  const rows: ClosingRow[] = [];
  for (const f of opened) {
    const tag = boxTag(f) ?? (newIds.has(f.id) ? { text: 'NEW', fresh: true } : null);
    const same = rows.find((r) => r.id === f.id);
    if (!same) {
      rows.push({ id: f.id, name: f.name, rank: f.rank, qty: 1, tag });
      continue;
    }
    same.qty++;
    // New once is new for the whole line; among spares the highest count is the one you hold now.
    if (same.tag && tag && !same.tag.fresh && !tag.fresh) {
      const n = (t: string): number => Number(t.replace(/\D/g, ''));
      if (n(tag.text) > n(same.tag.text)) same.tag = tag;
    }
  }
  return rows.map((r, i) => ({ r, i })).sort((a, b) => RANKS.indexOf(b.r.rank) - RANKS.indexOf(a.r.rank) || a.i - b.i).map((x) => x.r);
}
