// CASTLE SQUARE CS4 + CS5 (docs/PLAN-CASTLE-SQUARE.md 1.2, 2.3, 5.4; ROADMAP CS4 / CS5). Pure: no clock, no rng (week index passed in).
// - CS5 THE ODD SHELF: Pim's weekly shelf of ODD_SHELF_SIZE goods picked from the OTHER stalls' lists (furniture, hats, floors and walls,
//   blocks; never their "Always here" basics, never seeds, potions or packs). A spotlight only: the same goods stay at their own stall, at
//   the same price, every week. A seeded rotation (the same for everyone) where one cycle shows every pool good once; next week is named.
//   The claw cabinet is Pim's own and always there.
// - CS4 FIND IT: the shrunken Shop's search names the ONE stall that sells a thing (it sells nothing itself).
// - CS4 stallSellsNow: the rule the GameAPI buyAtStall wrapper checks (a stall sells only its own goods, the Odd Shelf also this week's shelf).
// Nothing here is stored and nothing here pays: every buy is the catalog's own rule and ledger reason.

import { ODD_SHELF_SIZE } from './config.ts';
import { everythingForSale, fixedGoods, getStall, goodsName, type GoodsKind, STALLS, stallGoods, stallOfItem, type StallId } from './square.ts';

/** The kinds that may sit on the Odd Shelf (seeds, potions and packs are basics or random: never). */
const ODD_KINDS: readonly GoodsKind[] = ['furniture', 'hats', 'styles', 'blocks'];

export interface OddPick {
  kind: GoodsKind;
  id: string;
  /** The stall that always sells it. */
  from: StallId;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Every good the Odd Shelf may show, in stall order: the other stalls' goods of ODD_KINDS minus their fixed rows. */
export function oddPool(): OddPick[] {
  const out: OddPick[] = [];
  for (const s of STALLS) {
    if (s.id === 'odd_shelf') continue;
    const fixed = new Set(fixedGoods(s.id));
    for (const g of stallGoods(s.id)) if (ODD_KINDS.includes(g.kind) && !fixed.has(g.id)) out.push({ kind: g.kind, id: g.id, from: s.id });
  }
  return out;
}

const keyOf = (g: { kind: GoodsKind; id: string }): string => `${g.kind}:${g.id}`;

/** The Odd Shelf of a week: ODD_SHELF_SIZE distinct pool goods; a cycle of ceil(n / size) weeks shows every pool good at least once, and
 * a short last week is topped up from the start of its cycle. The same for every player. */
export function oddShelf(week = 0): OddPick[] {
  const pool = oddPool();
  const k = ODD_SHELF_SIZE;
  if (pool.length <= k) return pool;
  const weeks = Math.ceil(pool.length / k);
  const cycle = Math.floor(week / weeks);
  const j = week - cycle * weeks;
  const order = pool
    .map((g) => ({ g, h: hash(`odd|${cycle}|${keyOf(g)}`) }))
    .sort((a, b) => a.h - b.h || (keyOf(a.g) < keyOf(b.g) ? -1 : 1))
    .map((o) => o.g);
  const out = order.slice(j * k, j * k + k);
  for (const g of order) {
    if (out.length >= k) break;
    if (!out.includes(g)) out.push(g);
  }
  return out;
}

/** CS4: does this stall sell this thing now? Its own goods always; the Odd Shelf also this week's shelf. */
export function stallSellsNow(stall: StallId, kind: GoodsKind, id: string, week: number): boolean {
  if (!getStall(stall)) return false;
  if (stallOfItem(kind, id) === stall) return true;
  return stall === 'odd_shelf' && oddShelf(week).some((g) => g.kind === kind && g.id === id);
}

export interface FoundGood {
  kind: GoodsKind;
  id: string;
  name: string;
  stall: StallId;
  /** The stall's sign (where to go). */
  sign: string;
  seller: string;
}

/** CS4 FIND IT: what matches a name and which stall sells it (names starting with the query first, then any match, then by name). Empty
 * for a blank query. Read only; it sells nothing. */
export function findAtSquare(query: string, limit = 12): FoundGood[] {
  const q = query.trim().toLowerCase();
  if (q === '') return [];
  const hits: (FoundGood & { start: boolean })[] = [];
  for (const g of everythingForSale()) {
    const name = goodsName(g.kind, g.id).name;
    const at = name.toLowerCase().indexOf(q);
    if (at < 0) continue;
    const stall = stallOfItem(g.kind, g.id);
    const s = stall ? getStall(stall) : null;
    if (!stall || !s) continue;
    hits.push({ kind: g.kind, id: g.id, name, stall, sign: s.sign, seller: s.seller.name, start: at === 0 });
  }
  hits.sort((a, b) => Number(b.start) - Number(a.start) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return hits.slice(0, limit).map(({ start: _s, ...f }) => f);
}
