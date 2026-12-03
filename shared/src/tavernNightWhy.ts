// 2.7 NIGHT CARD WHY LINES (FB2 = CR-1 closing report). Pure: the night's records (tavernNight.ts noteNightServed / noteNightRanOut /
// noteNightUnhappy, regulars.ts noteNightRegular) become a few ONE-sentence lines: the best seller, what ran out, who left unhappy and why,
// the regulars. A line may carry a FIX the card offers as one tap (refill taps or stash, the catalog for seats, the menu for prices).
import { getMaterialType } from './materials.ts';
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
const WHY_TEXT: Record<UnhappyWhy, { one: string; most: string; fix?: NightFix }> = {
  wait: { one: 'they waited too long for their order', most: 'they waited too long' },
  seat: { one: 'there was no free seat', most: 'there was no free seat', fix: 'add_seats' },
  stock: { one: 'nothing they wanted was in stock', most: 'things ran out', fix: 'refill_taps' },
  price: { one: 'the prices were too steep', most: 'the prices were too steep', fix: 'menu' },
};

export function nightWhyLines(n: NightWhyInput): NightWhyLine[] {
  const out: NightWhyLine[] = [];
  // Best seller: the most served; a tie goes to the first id (sorted), so the line never flickers.
  const sold = Object.entries(n.sold ?? {}).filter(([, k]) => k > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  if (sold[0]) out.push({ kind: 'best', text: `Best seller: ${nameOf(sold[0][0])}, ${sold[0][1]} served.` });
  // What ran out: one line for the taps, one for the food stash.
  const ran = n.ranOut ?? [];
  const taps = ran.filter((r) => r.where === 'tap').map((r) => nameOf(r.item));
  const stash = ran.filter((r) => r.where === 'stash').map((r) => nameOf(r.item));
  if (taps.length > 0) out.push({ kind: 'ran_out', text: `${listText(taps)} ran dry on the taps: refill them before the rush.`, fix: 'refill_taps' });
  if (stash.length > 0) out.push({ kind: 'ran_out', text: `${listText(stash)} ran out in the food stash: refill it before the rush.`, fix: 'refill_stash' });
  // Who left unhappy: the count and the main reason.
  const left = n.leftUnhappy ?? {};
  const total = WHY_ORDER.reduce((a, w) => a + (left[w] ?? 0), 0);
  if (total > 0) {
    const main = WHY_ORDER.reduce((best, w) => ((left[w] ?? 0) > (left[best] ?? 0) ? w : best), WHY_ORDER[0]!);
    const only = WHY_ORDER.filter((w) => (left[w] ?? 0) > 0).length === 1;
    const t = WHY_TEXT[main];
    const who = total === 1 ? '1 guest' : `${total} guests`;
    const text = only ? `${who} left unhappy: ${t.one}.` : `${who} left unhappy, most because ${t.most}.`;
    out.push(t.fix ? { kind: 'unhappy', text, fix: t.fix } : { kind: 'unhappy', text });
  }
  // D-TR2: how the house cheer stood at the end (positive words only).
  if (n.cheer !== undefined) out.push({ kind: 'cheer', text: nightCheerLine(n.cheer) });
  const regs = nightRegularsLine(n.regulars);
  if (regs) out.push({ kind: 'regulars', text: regs });
  return out;
}
