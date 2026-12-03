// BOOK CARD TEXT (owner 4 Dec, shot hoi.png): a Book card shows its icon, its name in the rank colour and ONE short status line
// ("Found 4", "Killed 12", "Caught 3"); everything else (rank word, every count, first found date, stamp, next stamp, drops found, fish
// best and size, where to find it) lives in the tap-to-open detail sheet. Pure text from the player's seen map: no DOM, display only.

import { RANK_NAMES, STAMP_NAMES, bookCounts, bookStamp, dateLabel, fishWeightG, formatWeight, nextStampAt, type BookEntry, type FishRecord, type SeenMap } from '@pixel-hotel/shared';

/** One row of the detail sheet: a short label and its value ("First found", "3 Dec 2026"). */
export interface BookFact {
  label: string;
  value: string;
}

type CardEntry = Pick<BookEntry, 'key' | 'id' | 'kind' | 'rank' | 'source' | 'drops' | 'cm'>;

const seenKey = (e: Pick<BookEntry, 'kind' | 'key' | 'id'>): string => (e.kind === 'spliceSeed' ? e.id : e.key);

/** The ONE status line of a found card: the headline count ("Found 4"); a found entry without a count says "Found". */
export function bookCardStatus(seen: SeenMap, e: Pick<BookEntry, 'key' | 'id' | 'kind'>): string {
  const counts = bookCounts(seen, e);
  return counts[counts.length - 1]?.label ?? 'Found';
}

/** The facts of the detail sheet for a found entry, in reading order. Empty when never seen. */
export function bookCardFacts(player: { seen: SeenMap; biggest?: Record<string, number>; fishRecords?: Record<string, FishRecord> }, e: CardEntry): BookFact[] {
  const s = player.seen[seenKey(e)];
  if (!s) return [];
  const facts: BookFact[] = [{ label: 'Rank', value: RANK_NAMES[e.rank] }];
  const counts = bookCounts(player.seen, e);
  for (const c of counts) facts.push({ label: c.label.split(' ')[0]!, value: String(c.n) });
  if (s.firstSeenAt > 0) facts.push({ label: e.kind === 'enemy' ? 'First met' : 'First found', value: dateLabel(s.firstSeenAt) });
  const tier = bookStamp(player.seen, e);
  if (tier > 0) facts.push({ label: 'Stamp', value: STAMP_NAMES[tier].replace(' stamp', '') });
  const head = counts[counts.length - 1];
  const next = head ? nextStampAt(head.n) : null;
  if (next !== null) facts.push({ label: 'Next stamp', value: `at ${next}` });
  if (e.kind === 'enemy' && e.drops && e.drops.length > 0) facts.push({ label: 'Drops found', value: `${e.drops.filter((d) => player.seen[d] !== undefined).length} of ${e.drops.length}` });
  if (e.cm) {
    const rec = player.fishRecords?.[e.id];
    const cm = rec?.cm ?? player.biggest?.[e.id];
    const g = cm ? (rec?.g ?? fishWeightG(e.id, cm)) : 0;
    facts.push({ label: 'Best', value: cm ? `${cm} cm${g ? `, ${formatWeight(g)}` : ''}` : '?' });
    facts.push({ label: 'Size', value: `${e.cm.min} to ${e.cm.max} cm` });
  }
  if (e.source) facts.push({ label: 'Where', value: e.source });
  return facts;
}
