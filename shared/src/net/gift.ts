// L20 GIFTS (owner 8 Dec): "like Habbo, but the other player RECEIVES it; you can never put it in their room". From the player card a
// player sends ONE common thing out of the own bag (a flower, a dish, a block...) to another player; 1 a day; never gems, gold, clothes,
// tickets, tokens or anything bound. The receiver finds it in a gift box and OPENS it (into the bag) or REFUSES it (it goes back to the
// giver's box). No free text. The server keeps every gift with a once-only claim (server/src/gifts.ts); THIS file is the pure part both
// sides use: what may be gifted, and the save side of a send / refund / receive, each change through the ledger (applyChange, 'gift').
//
// EXACTLY ONCE ON A CLIENT-OWNED SAVE: the giver's bag loses the thing FIRST and the save remembers it in Player.gifts.out under a send
// key; the client sends (key) until the server answers: 'sent' drops the record, a refusal refunds it (ledger), a lost answer is sent
// again with the SAME key (the server answers the same gift, never a second one). The receiver adds a gift only if its server id is
// not in Player.gifts.claimed yet, and acknowledges it after the save holds it; the server hands an opened gift out again only until it
// is acknowledged. What a cheating client can still do is written in docs/NOTES.md L20 GIFTS.
import { FISH_SIZES } from '../config.ts';
import { FISH_TYPES } from '../fish.ts';
import { fishStock, oneSize, sizeCount, sizesGone } from '../fishMarket.ts';
import { applyChange, type Change } from '../ledger.ts';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { getMaterialType, isMaterialId } from '../materials.ts';
import type { GiftItem, GiftOut, PlayerGifts, Rank } from '../types.ts';

/** Gifts a player may SEND per UTC day (the server counts; the client only shows it). */
export const GIFT_DAILY_MAX = 1;
/** An unopened gift goes back to the giver's box after this long (ms). */
export const GIFT_EXPIRE_MS = 14 * 86_400_000;
/** AU-5: handled gift rows (opened and acknowledged, or refused) are deleted on the server after this long (ms). */
export const GIFT_DONE_KEEP_MS = 30 * 86_400_000;
/** AU-5: the sender shown for a gift whose giver deleted the account (the name is wiped from the row). */
export const GIFT_FORMER_GIVER = 'a former player';
/** Unopened gifts in one box at most (past it a new gift is refused 'box_full'). */
export const GIFT_BOX_MAX = 20;
/** Server gift ids remembered as already received per save (older ones are acknowledged and never handed out again). */
export const GIFT_CLAIMED_KEEP = 50;
/** A send key: the client makes it, the server keeps one gift per (giver, key). */
const KEY_RE = /^[a-z0-9]{8,40}$/;

export type GiftBlock = 'unknown_item' | 'bound' | 'rank' | 'currency';

/** A gift item from untrusted JSON (the server validates every request with this), or null. */
export function parseGiftItem(v: unknown): GiftItem | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (o.kind === 'material' && typeof o.id === 'string' && o.id.length <= 60 && isMaterialId(o.id)) {
    const size = o.fishSize;
    if (size === undefined) return { kind: 'material', id: o.id };
    if (size !== 'small' && size !== 'large' && size !== 'huge') return null;
    return FISH_TYPES.some((f) => f.id === o.id) ? { kind: 'material', id: o.id, fishSize: size } : null;
  }
  if (o.kind === 'furniture' && typeof o.typeId === 'string' && o.typeId.length <= 60) {
    try {
      getFurnitureType(o.typeId);
    } catch {
      return null;
    }
    return { kind: 'furniture', typeId: o.typeId };
  }
  return null;
}

export const isGiftKey = (v: unknown): v is string => typeof v === 'string' && KEY_RE.test(v);

// New keys prefix the original 16 random characters with a 24-character account tag.
// Older saves have no sender information and retain their original retry and cap behaviour.
export function giftForAccount(key: string, tag: string): boolean {
  return key.length !== 40 || key.startsWith(tag);
}

/** Once a receipt may have been pruned, only look it up. A missing receipt
 * cannot prove failure, so preserve the record without blocking new gifts. */
export function canRetryGift(gift: GiftOut, now: number): boolean {
  const age = now - gift.at;
  return age >= 0 && age < GIFT_DONE_KEEP_MS;
}

/** The rank and name of a gift item. */
export function giftFacts(item: GiftItem): { name: string; rank: Rank } | null {
  try {
    const t = item.kind === 'material' ? getMaterialType(item.id) : getFurnitureType(item.typeId);
    return { name: t.name, rank: t.rank };
  } catch {
    return null;
  }
}

/** Why this item can never be a gift (null = it can): only COMMON things, never bound (noDrop), never tickets or tokens. */
export function giftBlocked(item: GiftItem): GiftBlock | null {
  const f = giftFacts(item);
  if (!f) return 'unknown_item';
  const bound = item.kind === 'material' ? getMaterialType(item.id).noDrop : getFurnitureType(item.typeId).noDrop;
  if (bound) return 'bound';
  if (item.kind === 'material' && /_(ticket|token)$/.test(item.id)) return 'currency';
  if (f.rank !== 'common') return 'rank';
  return null;
}

const giftsOf = (s: GameState): PlayerGifts => s.player.gifts ?? { claimed: [], out: [] };
const withGifts = (s: GameState, g: PlayerGifts): GameState => ({ ...s, player: { ...s.player, gifts: g } });

/** Machines that hold something (an ageing cask, a brew, a dish or a batch hangs on the piece's uid, in the bag too): never given away. */
function heldUids({ tavern: t, items }: GameState): Set<number> {
  return new Set([...t.casks.map((c) => c.rackUid), ...t.brews.map((b) => b.barrelUid), ...t.cooks.map((c) => c.stoveUid), ...t.works.map((w) => w.uid), ...items.filter((i) => i.shown).map((i) => i.uid)]); // and an aquarium or shelf that still holds your things
}

/** Everything in the bag that may be sent now (one line per kind; furniture only from the inventory, not placed, and empty). */
export function giftableItems(state: GameState): GiftItem[] {
  const out: GiftItem[] = [];
  for (const [id, n] of Object.entries(state.player.materials)) {
    if ((n ?? 0) <= 0 || !isMaterialId(id)) continue;
    const item: GiftItem = { kind: 'material', id };
    if (giftBlocked(item)) continue;
    // Preview the smallest fish, just as the ledger spends it. Missing size means medium.
    if (state.player.fishSizes?.[id]) {
      const stock = fishStock(state.player, id);
      const size = FISH_SIZES.find(k => stock[k] > 0);
      if (size && size !== 'medium') item.fishSize = size;
    }
    out.push(item);
  }
  const seen = new Set<string>();
  const held = heldUids(state);
  for (const it of state.items) {
    if (it.roomId !== null || it.ownerId !== state.player.id || seen.has(it.typeId) || held.has(it.uid)) continue;
    seen.add(it.typeId);
    const item: GiftItem = { kind: 'furniture', typeId: it.typeId };
    if (!giftBlocked(item)) out.push(item);
  }
  return out;
}

/** Gifts sent this UTC day, read from the ledger (the server's count is the real one). */
export function giftsSentToday(state: GameState, at: number): number {
  const day = Math.floor(at / 86_400_000) * 86_400_000;
  return state.ledger.filter((e) => e.reason === 'gift' && e.at >= day && e.note === 'gift_out').length;
}

/**
 * SEND, the save side: takes ONE of the item out of the bag (ledger 'gift', note 'gift_out') and remembers it under `key` until the server
 * answers. Null: blocked, not in the bag, a bad key, the key used already, or GIFT_DAILY_MAX pending.
 */
export function takeGift(state: GameState, item: GiftItem, to: string, key: string, at: number): GameState | null {
  if (giftBlocked(item) || !isGiftKey(key) || typeof to !== 'string' || to.length === 0 || to.length > 24) return null;
  const g = giftsOf(state);
  const tag = key.length === 40 ? key.slice(0, 24) : '';
  if (g.out.some((o) => o.key === key) || g.out.filter(o => giftForAccount(o.key, tag) && canRetryGift(o, at)).length >= GIFT_DAILY_MAX) return null;
  let next: GameState | null;
  if (item.kind === 'material') next = applyChange(state, { reason: 'gift', materials: { [item.id]: -1 }, note: 'gift_out' }, at);
  else {
    const held = heldUids(state);
    const piece = state.items.find((i) => i.typeId === item.typeId && i.roomId === null && i.ownerId === state.player.id && !held.has(i.uid));
    next = piece ? applyChange(state, { reason: 'gift', removeFurniture: [piece.uid], note: 'gift_out' }, at) : null;
  }
  if (!next) return null;
  // The bag may have changed since confirmation. Never substitute a different size.
  const fishSize = item.kind === 'material' ? oneSize(sizesGone(state.player, next.player)?.[item.id]) : undefined;
  if (item.kind === 'material' && item.fishSize !== fishSize) return null;
  const sent: GiftItem = item.kind === 'material' ? { kind: 'material', id: item.id, ...(fishSize ? { fishSize } : {}) } : item;
  const rec: GiftOut = { key, to, item: sent, at };
  return withGifts(next, { claimed: g.claimed, out: [...g.out, rec] });
}

/** Read both SAVE 89 formats for retries and refunds. */
export function pendingGift(rec: GiftOut): GiftOut {
  const { item } = rec;
  if (item.kind !== 'material' || item.fishSize || !rec.fishSizes) return rec;
  const fishSize = oneSize(rec.fishSizes);
  return fishSize ? { ...rec, item: { ...item, fishSize } } : rec;
}

/** What a gift puts into a bag: the thing, a fish in its own size. */
const giftGain = (item: GiftItem): Pick<Change, 'materials' | 'addFurniture' | 'fishSizes'> =>
  item.kind === 'material' ? { materials: { [item.id]: 1 }, ...(item.fishSize ? { fishSizes: { [item.id]: sizeCount(item.fishSize) } } : {}) } : { addFurniture: [item.typeId] };

/** The server took the gift (answered for this key): the record goes. Unknown key = unchanged. */
export function giftDelivered(state: GameState, key: string): GameState {
  const g = giftsOf(state);
  if (!g.out.some((o) => o.key === key)) return state;
  return withGifts(state, { claimed: g.claimed, out: g.out.filter((o) => o.key !== key) });
}

/** The server REFUSED the gift (gifts off, unknown name, daily cap...): the thing goes back into the bag (ledger 'gift', note 'gift_back'). */
export function refundGift(state: GameState, key: string, at: number): GameState {
  const g = giftsOf(state);
  const rec = g.out.find((o) => o.key === key);
  if (!rec) return state;
  const back = applyChange(state, { reason: 'gift', ...giftGain(pendingGift(rec).item), note: 'gift_back' }, at);
  return withGifts(back ?? state, { claimed: g.claimed, out: g.out.filter((o) => o.key !== key) });
}

/**
 * RECEIVE, the save side: the opened gift `id` goes into the bag (ledger 'gift', note 'gift_in') unless this save holds it already.
 * added false + the same state = already in (just acknowledge it). `unknown` = this build cannot take the thing (a newer item, an old open
 * tab): it is NOT in the bag, never acknowledge it. The bag always takes it, a new kind too (owner 24 Dec).
 * Null = the ledger refused (it never should; the gift stays opened on the server).
 */
export function receiveGift(state: GameState, id: number, item: GiftItem, at: number): { state: GameState; added: boolean; unknown?: true } | null {
  const g = giftsOf(state);
  if (g.claimed.includes(id)) return { state, added: false };
  if (!Number.isInteger(id) || id <= 0 || giftBlocked(item)) return { state, added: false, unknown: true };
  const next = applyChange(state, { reason: 'gift', ...giftGain(item), note: 'gift_in' }, at);
  if (!next) return null;
  return { state: withGifts(next, { claimed: [...g.claimed, id].slice(-GIFT_CLAIMED_KEEP), out: g.out }), added: true };
}

/** A fresh send key from an rng (0..1); the client passes Math.random, tests a seeded one. */
export function newGiftKey(rng: () => number): string {
  let k = '';
  for (let i = 0; i < 16; i++) k += Math.floor(rng() * 36).toString(36);
  return k;
}

// ---------- the HTTP messages (server/src/gifts.ts) ----------

/** Why a send or claim was refused (to the sender / opener only). */
export type GiftError =
  | 'off' | 'not_found' | 'self' | 'gifts_off' | 'daily_cap' | 'box_full' | 'blocked' | 'bad_request' | 'no_name' | 'rate_limited' | 'gone';

/** One gift in a box as the client sees it: from whom (public name), what, when, and whether it came back to its own giver. */
export interface GiftView {
  id: number;
  from: string;
  item: GiftItem;
  at: number;
  /** pending = closed in the box; opened = claimed but not acknowledged yet (the client adds it once and acknowledges). */
  state: 'pending' | 'opened';
  /** True = your own gift came back (refused or not opened in time). */
  returned: boolean;
  /** The giver's account is gone: it cannot go back to anybody. */
  giverGone?: true;
}

/** The text of a refusal for the giver / opener. */
export function giftErrorText(e: GiftError | string): string {
  switch (e) {
    case 'gifts_off':
      return 'This player does not take gifts';
    case 'daily_cap':
      return 'One gift a day. Try again tomorrow';
    case 'box_full':
      return 'Their gift box is full';
    case 'self':
      return 'You cannot send a gift to yourself';
    case 'blocked':
      return 'That cannot be a gift';
    case 'not_found':
      return 'No player by that name';
    case 'no_name':
      return 'Choose a public name first';
    case 'rate_limited':
      return 'Too many tries. Wait a minute';
    case 'off':
      return 'Gifts are closed right now';
    case 'gone':
      return 'That gift is gone';
    default:
      return 'The gift did not go out';
  }
}
