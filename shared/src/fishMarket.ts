// THE FISHMONGER (owner 29 Dec 2026; numbers: config/fishMarket.ts): fish are sold here for gems, one, several or a whole pile, and shop bait is
// bought here. This is the ONE exception to 'no selling to a trader' (owner 13 Dec) and it counts for fish only.
//   SIZES: a stack in the bag is only a number, so Player.fishSizes remembers how many of a kind are small, large and huge; the rest is medium
//   (fish from before SAVE 87, too). Fish that leave another way (pan, gift, fitting) take the smallest first: ledger.ts calls spendSmallest.
//   KEPT BACK: a fish above common, and one of the size of your record, whatever size that is, never go with 'sell all': the caller has
//   to say `kept: true`, which the counter only does after a question of its own. The Book's records are never touched by a sale.
// Pure: the time is passed in.
import baitData from '../data/fishBaits.json';
import { BAIT_BUY_MAX, FISH_PRICE_FACTOR, FISH_PRICE_POWER, FISH_SIZE_FROM, FISH_SIZE_PAY, FISH_SIZES } from './config.ts';
import { CATCH_TYPES, FISH_TYPES, type CatchType } from './fish.ts';
import type { GameState } from './gameState.ts';
import type { Icon } from './icons.ts';
import { applyChange } from './ledger.ts';
import type { FishSizeCount, MaterialId, Player, Rank, ShopBaitId } from './types.ts';

export type FishSize = (typeof FISH_SIZES)[number];

/** A bait the fishmonger sells: it works in every water and lures no single family; the better one shifts the odds and the size. */
export interface ShopBait {
  id: ShopBaitId;
  name: string;
  /** Gems for one. */
  price: number;
  rank: Rank;
  baseValue: number;
  color: number;
  icon: Icon;
  /** Times the rod's own rank odds. */
  rankMultiplier: Partial<Record<Rank, number>>;
  /** 0 = every length as likely; higher leans to the long end (fishing.ts rollCm). */
  sizeLean: number;
  gives: string;
}
export const SHOP_BAITS = baitData as ShopBait[];
export const getShopBait = (id: string): ShopBait | null => SHOP_BAITS.find((b) => b.id === id) ?? null;

const fishOf = (id: string): CatchType | null => FISH_TYPES.find((f) => f.id === id) ?? null;

/** The size class of a caught fish (a length of a kind without a range counts as medium). */
export function fishSizeOf(type: Pick<CatchType, 'minCm' | 'maxCm'>, cm: number): FishSize {
  if (type.minCm === undefined || type.maxCm === undefined || type.maxCm <= type.minCm) return 'medium';
  const t = (cm - type.minCm) / (type.maxCm - type.minCm);
  return [...FISH_SIZES].reverse().find((s) => t >= FISH_SIZE_FROM[s]) ?? 'small';
}

/** What the fishmonger pays for one fish, in gems (0 = not a fish). */
export function fishPrice(id: string, size: FishSize): number {
  const f = fishOf(id);
  return f ? Math.max(1, Math.round(FISH_PRICE_FACTOR * f.baseValue ** FISH_PRICE_POWER * FISH_SIZE_PAY[size])) : 0;
}

export type Sized = Pick<Player, 'materials' | 'fishSizes'>;
const NONE: FishSizeCount = { small: 0, large: 0, huge: 0 };
const whole = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** How many of a kind the bag holds per size class; always adds up to the stack. */
export function fishStock(p: Sized, id: string): Record<FishSize, number> {
  let left = whole(p.materials[id as MaterialId]);
  const c = p.fishSizes?.[id] ?? NONE;
  const take = (n: unknown): number => {
    const k = Math.min(left, whole(n));
    left -= k;
    return k;
  };
  const huge = take(c.huge);
  const large = take(c.large);
  const small = take(c.small);
  return { small, medium: left, large, huge };
}

/** A length for a fish of which only the size class is known: the middle of that class. */
export function sizeCm(id: string, size: FishSize): number {
  const { minCm = 10, maxCm = 30 } = fishOf(id) ?? {};
  const k = FISH_SIZES.indexOf(size);
  const upTo = FISH_SIZES[k + 1];
  return Math.round(minCm + (maxCm - minCm) * ((FISH_SIZE_FROM[size] + (upTo ? FISH_SIZE_FROM[upTo] : 1)) / 2));
}

/** What the counter pays for one of a kind, lowest and highest: of the sizes in the bag, else of every size it can be. Null = not a fish. */
export function fishPriceRange(id: string, bag?: Sized | null): [number, number] | null {
  if (!fishOf(id)) return null;
  const stock = bag ? fishStock(bag, id) : null;
  const held = FISH_SIZES.filter((s) => (stock?.[s] ?? 0) > 0);
  const prices = (held.length > 0 ? held : FISH_SIZES).map((s) => fishPrice(id, s));
  return [Math.min(...prices), Math.max(...prices)];
}

const packSizes = (s: Record<FishSize, number>): FishSizeCount | null => (s.small + s.large + s.huge > 0 ? { small: s.small, large: s.large, huge: s.huge } : null);
function withSizes(sizes: Player['fishSizes'], id: string, s: Record<FishSize, number>): Player['fishSizes'] {
  const out = { ...sizes };
  const c = packSizes(s);
  if (c) out[id] = c;
  else delete out[id];
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The sizes after `n` fish of a kind left the bag without anyone choosing which: the smallest go first. `p` = before they left. */
export function spendSmallest(p: Sized, id: string, n: number): Player['fishSizes'] {
  if (!p.fishSizes?.[id]) return p.fishSizes;
  const s = fishStock(p, id);
  let left = n;
  for (const k of FISH_SIZES) {
    const go = Math.min(s[k], left);
    s[k] -= go;
    left -= go;
  }
  return withSizes(p.fishSizes, id, s);
}

/** Which sizes left the bag between two moments, by kind (undefined = none but medium). Whoever holds the fish now keeps this, for the way back. */
export function sizesGone(before: Sized, after: Sized): Player['fishSizes'] {
  let out: Player['fishSizes'];
  for (const id of Object.keys(before.fishSizes ?? {})) {
    const [b, a] = [fishStock(before, id), fishStock(after, id)];
    out = withSizes(out, id, { small: Math.max(0, b.small - a.small), medium: 0, large: Math.max(0, b.large - a.large), huge: Math.max(0, b.huge - a.huge) });
  }
  return out;
}

export type OddSize = keyof FishSizeCount;
/** The size word of a single fish from what sizesGone found (undefined = medium), and back. */
export const oneSize = (c: FishSizeCount | undefined): OddSize | undefined => (['huge', 'large', 'small'] as const).find((k) => (c?.[k] ?? 0) > 0);
export const sizeCount = (size: OddSize): FishSizeCount => ({ ...NONE, [size]: 1 });

/** Two piles of one kind together (undefined = all medium). */
export function addSizes(a: FishSizeCount | null | undefined, b: FishSizeCount | null | undefined): FishSizeCount | undefined {
  if (!a || !b) return a ?? b ?? undefined;
  return { small: whole(a.small) + whole(b.small), large: whole(a.large) + whole(b.large), huge: whole(a.huge) + whole(b.huge) };
}

/** The sizes after `n` fish of a kind came back into the bag, `came` of them not medium. `p` = before they came. */
export function returnSizes(p: Sized, id: string, n: number, came: FishSizeCount): Player['fishSizes'] {
  const back = fishStock({ materials: { [id]: n }, fishSizes: { [id]: came } }, id);
  const s = fishStock(p, id);
  for (const k of FISH_SIZES) s[k] += back[k];
  return withSizes(p.fishSizes, id, s);
}

/** ONE fish of a chosen size left the bag (the ledger took the smallest): `after` with the right sizes. */
export function tookSize(after: Player, before: Player, id: string, size: FishSize): Player {
  const s = fishStock(before, id);
  s[size] -= 1;
  const fishSizes = withSizes(before.fishSizes, id, s);
  const { fishSizes: _old, ...rest } = after;
  return fishSizes ? { ...rest, fishSizes } : rest;
}

/** The sizes after a catch of `cm` (`after` = the player with the fish already in the bag). */
export function noteCaughtSize(after: Player, before: Player, id: string, cm: number): Player {
  const f = fishOf(id);
  if (!f) return after;
  const s = fishStock(before, id);
  s[fishSizeOf(f, cm)] += 1;
  const fishSizes = withSizes(after.fishSizes, id, s);
  const { fishSizes: _old, ...rest } = after;
  return fishSizes ? { ...rest, fishSizes } : rest;
}

export interface FishRow {
  id: string;
  name: string;
  rank: Rank;
  size: FishSize;
  qty: number;
  /** Gems for one. */
  price: number;
  /** How many of these 'sell all' leaves in the bag, and why. */
  kept: number;
  why?: 'record' | 'possible' | 'rare' | 'heart';
}

/** Everything the counter buys now, best paid first. */
export function fishRows(p: Pick<Player, 'materials' | 'fishSizes' | 'fishRecords' | 'biggest'>): FishRow[] {
  const out: FishRow[] = [];
  for (const f of CATCH_TYPES) {
    if (f.kind !== 'fish' || !p.materials[f.id as MaterialId]) continue;
    const stock = fishStock(p, f.id);
    const cm = Math.max(p.fishRecords?.[f.id]?.cm ?? 0, p.biggest[f.id] ?? 0);
    const best = cm > 0 ? fishSizeOf(f, cm) : null;
    // A pre-SAVE 87 record stays in the medium pile even after a new catch in its size class.
    const possible = best !== null && best !== 'medium';
    const rare = f.rank !== 'common';
    for (const size of FISH_SIZES) {
      const qty = stock[size];
      if (qty === 0) continue;
      const why = rare ? 'rare' : size === best ? 'record' : possible && size === 'medium' ? 'possible' : null;
      out.push({ id: f.id, name: f.name, rank: f.rank, size, qty, price: fishPrice(f.id, size), kept: rare ? qty : why ? 1 : 0, ...(why ? { why } : {}) });
    }
  }
  return out.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
}

export interface FishLine {
  id: string;
  size: FishSize;
  qty: number;
}
export const fishSaleGems = (lines: readonly FishLine[]): number => lines.reduce((n, l) => n + l.qty * fishPrice(l.id, l.size), 0);

/** The rows with the player's own hearts (Kept in the bag, a mark of this device): all of those are kept back, whatever their rank or size. */
export const keepHearted = (rows: readonly FishRow[], hearted: (id: string) => boolean): FishRow[] => rows.map((r) => (hearted(r.id) ? { ...r, kept: r.qty, why: 'heart' } : r));

/** The bag stores size classes, not individual lengths. Set aside the entire display-size pile for review. */
export const bulkFishRows = (rows: readonly FishRow[]): FishRow[] =>
  rows.map(r => r.size === 'large' || r.size === 'huge' ? { ...r, kept: r.qty } : r);

/** Only explicitly checked piles may include their reserve. A heart always wins. */
export function sellAllLines(rows: readonly FishRow[], include?: (row: FishRow) => boolean): FishLine[] {
  const lines: FishLine[] = [];
  for (const r of rows) {
    if (r.why === 'heart') continue;
    const qty = include?.(r) ? r.qty : r.qty - r.kept;
    if (qty > 0) lines.push({ id: r.id, size: r.size, qty });
  }
  return lines;
}

export interface FishConfirmation {
  stock: readonly FishRow[];
  checked: readonly FishLine[];
  bulk?: boolean;
}

/** Compare every pile, including those omitted from the sale. */
export function sameFishStock(shown: readonly FishRow[], current: readonly FishRow[]): boolean {
  return shown.length === current.length && shown.every((r, i) => {
    const now = current[i]!;
    return r.id === now.id && r.size === now.size && r.qty === now.qty &&
      r.kept === now.kept && r.why === now.why && r.price === now.price;
  });
}

/** Recheck the offer against the ledger state before taking any fish. */
export function sellFish(state: GameState, lines: readonly FishLine[], at: number, confirmation?: FishConfirmation): { state: GameState; gems: number } | null {
  if (lines.length === 0) return null;
  let rows = fishRows(state.player);
  if (confirmation) {
    const hearts = new Set(confirmation.stock.filter(r => r.why === 'heart').map(r => r.id));
    rows = keepHearted(rows, id => hearts.has(id));
    if (!sameFishStock(confirmation.stock, rows)) return null;
    if (confirmation.bulk) rows = bulkFishRows(rows);
  }
  const wanted = new Map<string, number>();
  for (const l of lines) {
    if (!Number.isInteger(l.qty) || l.qty < 1) return null;
    wanted.set(`${l.id}:${l.size}`, (wanted.get(`${l.id}:${l.size}`) ?? 0) + l.qty);
  }
  const out: Record<string, number> = {};
  let fishSizes = state.player.fishSizes;
  let gems = 0;
  for (const [key, qty] of wanted) {
    const row = rows.find((r) => `${r.id}:${r.size}` === key);
    if (!row || row.why === 'heart' || qty > row.qty) return null;
    if (qty > row.qty - row.kept && !confirmation?.checked.some(l =>
      l.id === row.id && l.size === row.size && l.qty === qty)) return null;
    gems += qty * row.price;
    const before = { materials: { [row.id]: (state.player.materials[row.id as MaterialId] ?? 0) + (out[row.id] ?? 0) }, ...(fishSizes ? { fishSizes } : {}) } as Sized;
    const s = fishStock(before, row.id);
    s[row.size] -= qty;
    fishSizes = withSizes(fishSizes, row.id, s);
    out[row.id] = (out[row.id] ?? 0) - qty;
  }
  const n = -Object.values(out).reduce((a, b) => a + b, 0);
  const next = applyChange(state, { reason: 'fish_sale', gems, materials: out as Partial<Record<MaterialId, number>>, note: `sold ${n} fish` }, at);
  if (!next) return null;
  const { fishSizes: _old, ...player } = next.player;
  return { state: { ...next, player: fishSizes ? { ...player, fishSizes } : player }, gems };
}

/** Buys shop bait. Null = unknown bait, a bad number or too few gems. */
export function buyBait(state: GameState, id: string, qty: number, at: number): GameState | null {
  const b = getShopBait(id);
  if (!b || !Number.isInteger(qty) || qty < 1 || qty > BAIT_BUY_MAX) return null;
  return applyChange(state, { reason: 'bait', gems: -b.price * qty, materials: { [b.id]: qty } as Partial<Record<MaterialId, number>>, note: `bought ${qty} ${b.id}` }, at);
}
