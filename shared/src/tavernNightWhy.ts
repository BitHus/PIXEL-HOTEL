// 2.7 NIGHT CARD WHY LINES (FB2 = CR-1 closing report). Pure: the night's records (tavernNight.ts noteNightServed / noteNightRanOut /
// noteNightUnhappy, regulars.ts noteNightRegular) become a few ONE-sentence lines: the best seller, what ran out, who left unhappy and why,
// the regulars. A line may carry a FIX the card offers as one tap (refill taps or stash, the catalog for seats, the menu for prices).
import { getMaterialType, isMaterialId } from './materials.ts';
import { nightCheerLine } from './houseCheer.ts';
import { nightRegularsLine } from './regulars.ts';
import type { NightRanOut, UnhappyWhy } from './tavernNight.ts';
import type { MaterialId } from './types.ts';

/** The one-tap fix a why line offers. */
export type NightFix = 'refill_taps' | 'refill_stash' | 'add_seats' | 'menu';

export interface NightWhyLine {
  kind: 'best' | 'ran_out' | 'unhappy' | 'cheer' | 'regulars';
  text: string;
  fix?: NightFix;
}

/** What the lines read (a TavernNight or a NightCard; every field may be absent on an old night). */
export interface NightWhyInput {
  sold?: Record<string, number>;
  ranOut?: readonly NightRanOut[];
  leftUnhappy?: Partial<Record<UnhappyWhy, number>>;
  regulars?: readonly string[];
  /** D-TR2: the house cheer when the night ended (houseCheer.ts). Absent = no line. */
  cheer?: number;
}

const nameOf = (id: string): string => {
  try {
    return getMaterialType(id as MaterialId).name;
  } catch {
    return id;
  }
};

/** "A", "A and B", "A, B and C". */
function listText(names: readonly string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Why-reason order: a tie goes to the first here. */
const WHY_ORDER: readonly UnhappyWhy[] = ['wait', 'seat', 'stock', 'price'];
const WHY_TEXT: Record<UnhappyWhy, { what: string; tip: string; fix?: NightFix }> = {
  wait: { what: 'waited too long', tip: 'serve the longest wait first' },
  seat: { what: 'found no free seat', tip: 'add a table or stools', fix: 'add_seats' },
  stock: { what: 'found nothing in stock', tip: 'refill taps and stash', fix: 'refill_taps' },
  // GUEST RAMP (21 Dec, tolerance option A): every guest orders now, so only an old night card still carries this line; no menu button (no price to set, L21).
  price: { what: 'thought it too dear', tip: 'every guest orders now' },
};

/** R21-TR-4 BEST SOLD TONIGHT: at most this many pictures on the night card. */
export const NIGHT_BEST_SOLD_MAX = 4;

/** Most served first; a tie goes to the first id (sorted), so the order never flickers. */
const bySold = (sold: Record<string, number> | undefined): [string, number][] =>
  Object.entries(sold ?? {}).filter(([, k]) => k > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));

/** R21-TR-4: the drinks and dishes sold most this night, best first (an id the game no longer knows is left out). */
export function nightBestSold(sold: Record<string, number> | undefined, max = NIGHT_BEST_SOLD_MAX): { item: MaterialId; count: number }[] {
  return bySold(sold).flatMap(([item, count]) => (isMaterialId(item) ? [{ item, count }] : [])).slice(0, max);
}

export function nightWhyLines(n: NightWhyInput): NightWhyLine[] {
  const out: NightWhyLine[] = [];
  // Best seller: the most served.
  const sold = bySold(n.sold);
  if (sold[0]) out.push({ kind: 'best', text: `Best seller: ${nameOf(sold[0][0])}, ${sold[0][1]} served.` });
  // What ran out: one line for the taps, one for the food stash.
  const ran = n.ranOut ?? [];
  const taps = ran.filter((r) => r.where === 'tap').map((r) => nameOf(r.item));
  const stash = ran.filter((r) => r.where === 'stash').map((r) => nameOf(r.item));
  if (taps.length > 0) out.push({ kind: 'ran_out', text: `${listText(taps)} ran dry on the taps: refill them before the rush.`, fix: 'refill_taps' });
  if (stash.length > 0) out.push({ kind: 'ran_out', text: `${listText(stash)} ran out on the food counter: refill it before the rush.`, fix: 'refill_stash' });
  // Who left unhappy: ONE line per reason (most first, a tie by WHY_ORDER) with the count and one tip.
  const left = n.leftUnhappy ?? {};
  WHY_ORDER.filter((w) => (left[w] ?? 0) > 0)
    .sort((x, y) => (left[y] ?? 0) - (left[x] ?? 0))
    .forEach((w) => {
      const t = WHY_TEXT[w];
      const k = left[w] ?? 0;
      const text = `${k === 1 ? '1 guest' : `${k} guests`} ${t.what}. Tip: ${t.tip}.`;
      out.push(t.fix ? { kind: 'unhappy', text, fix: t.fix } : { kind: 'unhappy', text });
    });
  // D-TR2: how the house cheer stood at the end (positive words only).
  if (n.cheer !== undefined) out.push({ kind: 'cheer', text: nightCheerLine(n.cheer) });
  const regs = nightRegularsLine(n.regulars);
  if (regs) out.push({ kind: 'regulars', text: regs });
  return out;
}
