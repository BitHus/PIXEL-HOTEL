// D-TR11 + PW10 + PW10a BOOK COUNTS + FIELD NOTES (ROADMAP WAVE D; docs/NOTES.md BOOK COUNTS). Pure, display only: no gems, gold, xp or items.
// Every count is DERIVED from Player.seen (no SAVE bump): killed = seen['enemy:<type>'].count (bank.ts adds the kills of a run), caught =
// seen[<fish>].count (a catch is a find), found = seen[<id>].count, and served = seen['served:<item>'].count (written by guests.ts
// deliverOrder through recordServed, like the GP3-10 pairing keys). A stamp is cosmetic: bronze / silver / gold at BOOK_STAMP_STEPS.
// Field notes = a few short lines per Book card (count, first seen, drops found, the next stamp). The best-of line names the entry with
// the highest count on a tab (and the heaviest fish on the Fish tab).
import { BOOK_STAMP_STEPS } from './config.ts';
import { bookEntries, type BookEntry, type BookTab } from './book.ts';
import { otherFoes } from './bookFoes.ts';
import { isCatchId } from './fish.ts';
import { allFishRecords, fishWeightG, formatWeight } from './fishWeight.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { servedKey } from './seen.ts';
import type { FishRecord, SeenMap } from './types.ts';

export type CountVerb = 'killed' | 'caught' | 'served' | 'found';
const VERB_LABEL: Record<CountVerb, string> = { killed: 'Killed', caught: 'Caught', served: 'Served', found: 'Found' };

export interface BookCount {
  verb: CountVerb;
  n: number;
  /** "Killed 12". */
  label: string;
}

const count = (verb: CountVerb, n: number): BookCount => ({ verb, n, label: `${VERB_LABEL[verb]} ${n}` });

type EntryRef = Pick<BookEntry, 'key' | 'id' | 'kind'>;

const isMenuItem = (id: string): boolean => {
  const g = MATERIAL_TYPES.find((m) => m.id === id)?.group;
  return g === 'drink' || g === 'food';
};

/** The counts of one Book entry, the headline (the one stamps go by) LAST. Empty when never seen (and not a splice recipe). */
export function bookCounts(seen: SeenMap, e: EntryRef): BookCount[] {
  if (e.kind === 'recipe') return [];
  const key = e.kind === 'spliceSeed' ? e.id : e.key;
  const s = seen[key];
  if (!s) return [];
  if (e.kind === 'enemy') return [count('killed', s.count)];
  if (e.kind === 'material' && isCatchId(e.id)) return [count('caught', s.count)];
  if (e.kind === 'material' && isMenuItem(e.id)) {
    const served = seen[servedKey(e.id)]?.count ?? 0;
    return served > 0 ? [count('found', s.count), count('served', served)] : [count('found', s.count)];
  }
  return [count('found', s.count)];
}

/** The headline count of an entry (0 = none). */
export function headlineCount(seen: SeenMap, e: EntryRef): number {
  const c = bookCounts(seen, e);
  return c[c.length - 1]?.n ?? 0;
}

export type StampTier = 0 | 1 | 2 | 3;
export const STAMP_NAMES: Record<StampTier, string> = { 0: '', 1: 'Bronze stamp', 2: 'Silver stamp', 3: 'Gold stamp' };

/** The stamp tier of a count: 0 none, 1 bronze, 2 silver, 3 gold (BOOK_STAMP_STEPS). */
export function stampTier(n: number): StampTier {
  let t = 0;
  for (const step of BOOK_STAMP_STEPS) if (n >= step) t++;
  return t as StampTier;
}

/** The count the next stamp needs (null = gold already). */
export function nextStampAt(n: number): number | null {
  return BOOK_STAMP_STEPS.find((s) => n < s) ?? null;
}

export function bookStamp(seen: SeenMap, e: EntryRef): StampTier {
  return stampTier(headlineCount(seen, e));
}

/** How many entries of a tab carry each stamp (a gold stamp counts only as gold). */
export function tabStamps(seen: SeenMap, tab: BookTab): { bronze: number; silver: number; gold: number } {
  const out = { bronze: 0, silver: 0, gold: 0 };
  for (const e of bookEntries(tab)) {
    const t = bookStamp(seen, e);
    if (t === 1) out.bronze++;
    else if (t === 2) out.silver++;
    else if (t === 3) out.gold++;
  }
  return out;
}

/** "Stamps: 3 bronze, 1 silver" (null when none). */
export function stampsLine(s: { bronze: number; silver: number; gold: number }): string | null {
  const parts = [s.gold > 0 ? `${s.gold} gold` : '', s.silver > 0 ? `${s.silver} silver` : '', s.bronze > 0 ? `${s.bronze} bronze` : ''].filter(Boolean);
  return parts.length > 0 ? `Stamps: ${parts.join(', ')}` : null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "3 Dec 2026" (UTC). */
export function dateLabel(atMs: number): string {
  const d = new Date(atMs);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/**
 * The field notes of one Book card (PW10): the counts, when it was first seen ("First met" for an enemy), the drops found of an enemy's
 * table ("Drops found: 2 of 4") and the next stamp ("Next stamp at 50"). Empty when never seen. A first-seen time of 0 (old saves, start
 * kit) gives no date line.
 */
export function fieldNotes(seen: SeenMap, e: EntryRef & Pick<BookEntry, 'drops'>): string[] {
  const counts = bookCounts(seen, e);
  if (counts.length === 0) return [];
  const s = seen[e.kind === 'spliceSeed' ? e.id : e.key]!;
  const lines = counts.map((c) => c.label);
  if (s.firstSeenAt > 0) lines.push(`${e.kind === 'enemy' ? 'First met' : 'First found'} ${dateLabel(s.firstSeenAt)}`);
  if (e.kind === 'enemy' && e.drops && e.drops.length > 0) lines.push(`Drops found: ${e.drops.filter((d) => seen[d] !== undefined).length} of ${e.drops.length}`);
  const next = nextStampAt(counts[counts.length - 1]!.n);
  if (next !== null) lines.push(`Next stamp at ${next}`);
  return lines;
}

/**
 * The best-of lines of a tab: the entry with the highest headline count ("Most killed: Slime (42)"; ties: data order) and on the Fish tab
 * the heaviest catch ("Heaviest: Pike, 45 cm, 1.5 kg" from Player.fishRecords). Empty when nothing counts yet.
 */
export function bestOfLines(player: { seen: SeenMap; biggest?: Record<string, number>; fishRecords?: Record<string, FishRecord> }, tab: BookTab): string[] {
  const lines: string[] = [];
  let best: { e: Pick<BookEntry, 'name'>; c: BookCount } | null = null;
  for (const e of bookEntries(tab)) {
    if (e.kind === 'recipe') continue;
    const c = bookCounts(player.seen, e);
    const h = c[c.length - 1];
    if (h && h.n > 0 && (!best || h.n > best.c.n)) best = { e, c: h };
  }
  // A foe without a card of its own can be the most killed one too.
  if (tab === 'enemies') for (const f of otherFoes(player.seen)) if (f.beaten > (best?.c.n ?? 0)) best = { e: f, c: count('killed', f.beaten) };
  if (best) lines.push(`Most ${best.c.verb}: ${best.e.name} (${best.c.n})`);
  if (tab === 'fish') {
    const records = allFishRecords(player);
    let heavy: { name: string; cm: number; g: number } | null = null;
    for (const e of bookEntries('fish')) {
      const r = records[e.id];
      if (!r) continue;
      const g = r.g || fishWeightG(e.id, r.cm) || 0;
      if (!heavy || g > heavy.g) heavy = { name: e.name, cm: r.cm, g };
    }
    if (heavy) lines.push(`Heaviest: ${heavy.name}, ${heavy.cm} cm${heavy.g > 0 ? `, ${formatWeight(heavy.g)}` : ''}`);
  }
  return lines;
}
