// L20 GIFTS on the server (flag PB_GIFTS; owner 8 Dec: "the other player RECEIVES it; you can never put it in their room"). The server
// keeps every gift (DB migration 8, table gifts) so that a gift is delivered ONCE: a send key per giver (a replay answers the same gift),
// a claim per receiver (pending -> opened, handed out again only until acknowledged), an ack (opened -> done, never handed out again).
// A refused or expired gift flips back to its giver's box (returned = 1). The bags themselves stay client-owned (stage A saves): this
// file cannot see whether the giver really had the thing; it checks everything else (common only, never bound, 1 a day, the receiver's
// switch, blocks and mutes, box size). Shared rules: shared/src/net/gift.ts.
import {
  GIFT_BOX_MAX, GIFT_DAILY_MAX, GIFT_DONE_KEEP_MS, GIFT_EXPIRE_MS, giftBlocked, isGiftKey, parseGiftItem, type GiftError, type GiftItem, type GiftView,
} from '@pixel-hotel/shared';
import type { Db } from './db.ts';
import { getPublicName, isBlocked, PUBLIC_NAME_MAX, publicNameKey } from './rooms.ts';

const DAY_MS = 86_400_000;

interface Row {
  id: number;
  giver_id: number | null;
  giver_name: string;
  receiver_id: number;
  send_key: string;
  item: string;
  state: 'pending' | 'opened' | 'done' | 'refused';
  returned: number;
  created_at: number;
}

export type GiftResult<T> = ({ ok: true } & T) | { ok: false; error: GiftError };

const itemOf = (r: Row): GiftItem | null => {
  try {
    return parseGiftItem(JSON.parse(r.item));
  } catch {
    return null;
  }
};
// Older clients also collect opened gifts straight from the box, without another claim.
const view = (r: Row, fishSizes: boolean): GiftView | null => {
  const item = itemOf(r);
  if (!fishSizes && item?.kind === 'material' && item.fishSize) return null;
  return item ? { id: r.id, from: r.giver_name, item, at: r.created_at, state: r.state === 'opened' ? 'opened' : 'pending', returned: r.returned === 1, ...(r.giver_id === null ? { giverGone: true as const } : {}) } : null;
};

/** Sends one gift. A replay of the same (giver, key) answers the gift already made, before any other check (a lost answer never refunds a delivered gift). */
export function sendGift(db: Db, giverId: number, body: { to?: unknown; item?: unknown; key?: unknown }, on: boolean, now: number): GiftResult<{ id: number }> {
  if (!isGiftKey(body.key)) return { ok: false, error: 'bad_request' };
  const same = db.prepare('SELECT id FROM gifts WHERE giver_id = ? AND send_key = ?').get(giverId, body.key) as { id: number } | undefined;
  if (same) return { ok: true, id: same.id };
  // A key alone asks for proof of delivery. It can never create another gift.
  if (body.item === undefined && body.to === undefined) return { ok: false, error: 'gone' };
  if (!on) return { ok: false, error: 'off' };
  const giverName = getPublicName(db, giverId);
  if (!giverName) return { ok: false, error: 'no_name' };
  const item = parseGiftItem(body.item);
  if (!item || giftBlocked(item)) return { ok: false, error: 'blocked' };
  // Straight on the stored key (as visitByName): a name claimed before a stricter filter still gets gifts.
  if (typeof body.to !== 'string' || body.to.length > PUBLIC_NAME_MAX * 4) return { ok: false, error: 'not_found' };
  const target = db.prepare('SELECT id, gifts_off AS off FROM accounts WHERE public_name_key = ?').get(publicNameKey(body.to.trim().replace(/\s+/g, ' '))) as { id: number; off: number } | undefined;
  if (!target) return { ok: false, error: 'not_found' };
  if (target.id === giverId) return { ok: false, error: 'self' };
  // Switched off, a block of the giver, or a mute of the giver all read the same to the giver.
  const muted = db.prepare('SELECT 1 FROM player_mutes WHERE owner_id = ? AND muted_id = ?').get(target.id, giverId);
  if (target.off === 1 || isBlocked(db, target.id, giverId) || muted) return { ok: false, error: 'gifts_off' };
  const day = Math.floor(now / DAY_MS) * DAY_MS;
  const sent = (db.prepare('SELECT COUNT(*) AS n FROM gifts WHERE giver_id = ? AND created_at >= ?').get(giverId, day) as { n: number }).n;
  if (sent >= GIFT_DAILY_MAX) return { ok: false, error: 'daily_cap' };
  const inBox = (db.prepare("SELECT COUNT(*) AS n FROM gifts WHERE receiver_id = ? AND state IN ('pending', 'opened')").get(target.id) as { n: number }).n;
  if (inBox >= GIFT_BOX_MAX) return { ok: false, error: 'box_full' };
  const r = db
    .prepare("INSERT INTO gifts (giver_id, giver_name, receiver_id, send_key, item, state, returned, created_at, changed_at) VALUES (?, ?, ?, ?, ?, 'pending', 0, ?, ?)")
    .run(giverId, giverName, target.id, body.key, JSON.stringify(item), now, now);
  return { ok: true, id: Number(r.lastInsertRowid) };
}

/** Pending gifts older than GIFT_EXPIRE_MS go back to their giver (or are gone when the giver's account is). Returned gifts never expire. */
export function expireGifts(db: Db, now: number): number {
  const old = db.prepare("SELECT id, giver_id FROM gifts WHERE state = 'pending' AND returned = 0 AND created_at < ?").all(now - GIFT_EXPIRE_MS) as { id: number; giver_id: number | null }[];
  for (const g of old) flipBack(db, g.id, g.giver_id, now);
  return old.length;
}

/** Legacy saves retry full sends indefinitely. Strip handled gifts down to the
 * same receipt as deleteAccount, keeping (giver, key) until the giver is gone. */
export function pruneGifts(db: Db, now: number): number {
  const cutoff = now - GIFT_DONE_KEEP_MS;
  const handled = "state IN ('done', 'refused') AND changed_at < ?";
  const removed = db.prepare(`DELETE FROM gifts WHERE giver_id IS NULL AND ${handled}`).run(cutoff);
  const stripped = db.prepare(`UPDATE gifts SET receiver_id = giver_id, state = 'done', item = '{}', giver_name = '', returned = 0
    WHERE giver_id IS NOT NULL AND item <> '{}' AND ${handled}`).run(cutoff);
  return removed.changes + stripped.changes;
}

function flipBack(db: Db, id: number, giverId: number | null, now: number): void {
  if (giverId === null) db.prepare("UPDATE gifts SET state = 'refused', changed_at = ? WHERE id = ?").run(now, id);
  else db.prepare("UPDATE gifts SET receiver_id = ?, returned = 1, state = 'pending', changed_at = ? WHERE id = ?").run(giverId, now, id);
}

/** The box: unopened and opened-not-acknowledged gifts, the switch, and how many were sent today. */
export function giftBox(db: Db, accountId: number, now: number, fishSizes = false): { gifts: GiftView[]; off: boolean; sentToday: number } {
  expireGifts(db, now);
  const rows = db.prepare("SELECT * FROM gifts WHERE receiver_id = ? AND state IN ('pending', 'opened') ORDER BY id LIMIT ?").all(accountId, GIFT_BOX_MAX * 2) as Row[];
  const off = (db.prepare('SELECT gifts_off AS off FROM accounts WHERE id = ?').get(accountId) as { off: number } | undefined)?.off === 1;
  const day = Math.floor(now / DAY_MS) * DAY_MS;
  const sentToday = (db.prepare('SELECT COUNT(*) AS n FROM gifts WHERE giver_id = ? AND created_at >= ?').get(accountId, day) as { n: number }).n;
  return { gifts: rows.map(r => view(r, fishSizes)).filter((v): v is GiftView => v !== null), off, sentToday };
}

/** OPEN: pending -> opened; an opened one is handed out again (the client adds it once by id). Done / refused / not yours = 'gone'. */
export function claimGift(db: Db, accountId: number, id: unknown, now: number, fishSizes = false): GiftResult<{ gift: GiftView }> {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) return { ok: false, error: 'bad_request' };
  const r = db.prepare("SELECT * FROM gifts WHERE id = ? AND receiver_id = ? AND state IN ('pending', 'opened')").get(id, accountId) as Row | undefined;
  if (!r) return { ok: false, error: 'gone' };
  const v = view({ ...r, state: 'opened' }, fishSizes);
  if (!v) return { ok: false, error: 'gone' };
  if (r.state === 'pending') db.prepare("UPDATE gifts SET state = 'opened', changed_at = ? WHERE id = ? AND state = 'pending'").run(now, id);
  return { ok: true, gift: v };
}

/** The save holds it now: opened -> done (never handed out again). Repeats are fine. */
export function ackGift(db: Db, accountId: number, id: unknown, now: number, fishSizes = false): GiftResult<object> {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) return { ok: false, error: 'bad_request' };
  const r = db.prepare('SELECT * FROM gifts WHERE id = ? AND receiver_id = ?').get(id, accountId) as Row | undefined;
  if (!r || !view(r, fishSizes)) return { ok: false, error: 'gone' };
  if (r.state === 'opened') db.prepare("UPDATE gifts SET state = 'done', changed_at = ? WHERE id = ?").run(now, id);
  return { ok: true };
}

/** REFUSE an unopened gift: it goes back to the giver's box. A returned gift cannot be refused (it is your own; open it), nor one whose giver is gone. */
export function refuseGift(db: Db, accountId: number, id: unknown, now: number): GiftResult<object> {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) return { ok: false, error: 'bad_request' };
  const r = db.prepare("SELECT * FROM gifts WHERE id = ? AND receiver_id = ? AND state = 'pending'").get(id, accountId) as Row | undefined;
  if (!r) return { ok: false, error: 'gone' };
  if (r.returned === 1) return { ok: false, error: 'bad_request' };
  // The giver deleted the account after this box was opened: there is nobody to send it back to, so it stays in the box.
  if (r.giver_id === null) return { ok: false, error: 'not_found' };
  flipBack(db, r.id, r.giver_id, now);
  return { ok: true };
}

/** The receiver's switch: off = no new gifts (the ones in the box stay). */
export function setGiftsOff(db: Db, accountId: number, off: unknown): boolean {
  if (typeof off !== 'boolean') return false;
  db.prepare('UPDATE accounts SET gifts_off = ? WHERE id = ?').run(off ? 1 : 0, accountId);
  return true;
}
