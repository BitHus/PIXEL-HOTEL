// R22-TAV-1 THE NIGHT CARD OPENS WITH A GUEST. Pure: one guest of tonight and one TRUE line about what they were served.
// The night itself keeps totals only (tavernNight.ts sold / regulars), so the caller passes the plates it SAW go out this session (`plates`:
// the 'served' events). After a reload there may be none: then a regular the night noted still says hello, with nothing claimed about a plate.
import { oddKindOf } from './guestKinds.ts';
import { getMaterialType } from './materials.ts';
import { regularLine, regularOf, regularWish } from './regulars.ts';
import type { Guest } from './tavern.ts';
import type { NightCard } from './tavernNight.ts';
import type { MaterialId } from './types.ts';
import { visitorInfo } from './visitors.ts';

/** One order seen going out during the night. */
export interface NightPlate {
  guestId: number;
  item: MaterialId;
  regular?: string;
  /** The name of a visitor or odd character; absent = an ordinary guest. */
  name?: string;
}

export interface NightGuest {
  name: string;
  /** What they say. */
  quote: string;
  /** What they were served ('Root ale, twice'); null = not known, or nothing. */
  had: string | null;
  regular?: string;
  /** The guest whose plates these are (for the face); absent = known only from the night's regulars. */
  guestId?: number;
}

/** A night on which nothing was served and no regular came: one mild line, no face. */
export const NIGHT_QUIET_LINE = 'A quiet night. There is always another one.';

const CAME_LINES = ['Good to look in tonight. See you soon.', 'I only looked in. Another evening, then.'];
const GUEST_LINES = ['Nothing beats {item} after a long day.', 'I will be talking about the {item} all the way home.', 'I came in tired. The {item} fixed that.'];
const TWICE_LINES = ['{Item}, and then the same again. I will sleep well.', 'One {item} was not enough. Good night!'];

const pick = (list: readonly string[], n: number): string => list[Math.abs(Math.floor(n)) % list.length]!;
const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
const fill = (line: string, name: string): string => line.replace('{Item}', name).replace('{item}', lower(name));
const times = (n: number): string => (n === 1 ? '' : n === 2 ? ', twice' : `, ${n} times`);

/** The plate a served guest adds. */
export function nightPlate(g: Pick<Guest, 'id' | 'regular' | 'visitor' | 'odd'>, item: MaterialId): NightPlate {
  const name = (g.visitor ? visitorInfo(g.visitor)?.name : undefined) ?? oddKindOf(g.odd)?.name;
  return { guestId: g.id, item, ...(g.regular ? { regular: g.regular } : {}), ...(name ? { name } : {}) };
}

/**
 * The guest the card opens with: a regular who was served (their favourite first), else any guest who was served (most plates, then the first),
 * else a regular who came in, else nobody. A plate counts only when the card itself says that item was sold.
 */
export function nightGuest(card: Pick<NightCard, 'served' | 'regulars' | 'sold'>, plates: readonly NightPlate[]): NightGuest | null {
  const byGuest = new Map<string, NightPlate[]>();
  for (const p of plates) {
    if ((card.sold?.[p.item] ?? 0) <= 0) continue;
    const key = p.regular ?? String(p.guestId);
    byGuest.set(key, [...(byGuest.get(key) ?? []), p]);
  }
  let best: { score: number; first: NightPlate; item: MaterialId; count: number; fav: boolean } | null = null;
  for (const list of byGuest.values()) {
    const reg = regularOf(list[0]!.regular);
    const favourite = reg ? list.find((p) => regularWish(reg, p.item) === 'fav') : undefined;
    // Without a favourite: what they had most often (the first wins a tie).
    const count = (item: MaterialId): number => list.filter((p) => p.item === item).length;
    const item = favourite?.item ?? list.reduce((a, b) => (count(b.item) > count(a.item) ? b : a)).item;
    const score = (reg ? 1000 : 0) + (favourite ? 500 : 0) + Math.min(list.length, 99);
    if (!best || score > best.score) best = { score, first: list[0]!, item, count: count(item), fav: favourite !== undefined };
  }
  if (best) {
    const { first, item, count, fav } = best;
    const reg = regularOf(first.regular);
    const what = getMaterialType(item).name;
    const quote = fav && reg ? regularLine(reg, 'fav', card.served) : fill(pick(count > 1 ? TWICE_LINES : GUEST_LINES, first.guestId), what);
    return { name: reg?.name ?? first.name ?? 'A guest', quote, had: what + times(count), guestId: first.guestId, ...(reg ? { regular: reg.id } : {}) };
  }
  const came = card.regulars.map((id) => regularOf(id)).find((r) => r !== undefined);
  return came ? { name: came.name, quote: pick(CAME_LINES, card.served), had: null, regular: came.id } : null;
}
