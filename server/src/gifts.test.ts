// L20 GIFTS on the server: migration 8, the once-only send key, open -> ack exactly once, refuse / expire back to the giver, the daily
// cap, the receiver's switch, blocks and mutes, blocked items, and the HTTP routes behind PB_GIFTS.
import type { AddressInfo } from 'node:net';
import Database from 'better-sqlite3';
import { GIFT_BOX_MAX, GIFT_DAILY_MAX, GIFT_DONE_KEEP_MS, GIFT_EXPIRE_MS, GIFT_FORMER_GIVER } from '@pixel-hotel/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';
import { migrate, openDb, SCHEMA_VERSION, type Db } from './db.ts';
import { deleteAccount } from './admin.ts';
import { ackGift, claimGift, expireGifts, giftBox, pruneGifts, refuseGift, sendGift, setGiftsOff } from './gifts.ts';
import { createApiServer } from './http.ts';
import { claimPublicName, setBlockByPublicName } from './rooms.ts';
import { resetPublicName, setMute } from './moderation.ts';
import { FALLBACK_NAME } from './roomView.ts';

let now = 1_800_000_000_000;
const TURNIP = { kind: 'material', id: 'turnip' };

function freshDb(): { db: Db; a: number; b: number; c: number } {
  const db = openDb(':memory:');
  const mk = (u: string): number => {
    const id = Number(db.prepare('INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES (?, ?, 1, 1, 1)').run(u, 'h').lastInsertRowid);
    claimPublicName(db, id, `${u} Inn`);
    return id;
  };
  return { db, a: mk('anna'), b: mk('bob'), c: mk('cleo') };
}
const KEY = 'key0000000000001';
const DAY = 86_400_000;

describe('gift receipts', () => {
  it('recognises legacy full sends after cleanup, even when gifts are disabled', () => {
    const { db, a, b } = freshDb();
    const body = { to: 'Bob Inn', item: TURNIP, key: KEY };
    const s = sendGift(db, a, body, true, now);
    if (!s.ok) throw new Error(s.error);
    const later = now + GIFT_DONE_KEEP_MS + 1;
    claimGift(db, b, s.id, now);
    ackGift(db, b, s.id, now);
    expect(sendGift(db, a, { key: KEY }, false, later)).toEqual(s);
    expect(pruneGifts(db, later)).toBe(1);
    expect(db.prepare('SELECT receiver_id, item, giver_name, returned FROM gifts WHERE id = ?').get(s.id))
      .toEqual({ receiver_id: a, item: '{}', giver_name: '', returned: 0 });
    expect(pruneGifts(db, later + DAY)).toBe(0);
    expect(sendGift(db, a, body, false, later)).toEqual(s);
    expect(sendGift(db, a, body, true, later)).toEqual(s);
    expect(sendGift(db, a, { key: KEY }, true, later)).toEqual(s);
    expect(sendGift(db, a, { key: 'missingkey' }, true, later)).toEqual({ ok: false, error: 'gone' });
    expect(giftBox(db, a, later)).toMatchObject({ sentToday: 0, gifts: [] });
    expect(giftBox(db, b, later).gifts).toEqual([]);
    expect(deleteAccount(db, 'anna')).toEqual({ ok: true });
    expect(db.prepare('SELECT id FROM gifts WHERE id = ?').get(s.id)).toBeUndefined();
  });

  it('does not deliver a returned gift again after its giver has collected it', () => {
    const { db, a, b } = freshDb();
    const body = { to: 'Bob Inn', item: TURNIP, key: KEY };
    const s = sendGift(db, a, body, true, now);
    if (!s.ok) throw new Error(s.error);
    expect(refuseGift(db, b, s.id, now).ok).toBe(true);
    expect(claimGift(db, a, s.id, now).ok).toBe(true);
    expect(ackGift(db, a, s.id, now).ok).toBe(true);
    const later = now + GIFT_DONE_KEEP_MS + 1;
    expect(pruneGifts(db, later)).toBe(1);
    expect(sendGift(db, a, body, true, later)).toEqual(s);
    expect(giftBox(db, b, later).gifts).toEqual([]);
    expect(claimGift(db, a, s.id, later).ok).toBe(false);
  });

  it('still removes expired gifts whose giver has gone', () => {
    const { db, a } = freshDb();
    expect(sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now).ok).toBe(true);
    expect(deleteAccount(db, 'anna').ok).toBe(true);
    const expired = now + GIFT_EXPIRE_MS + 1;
    expect(expireGifts(db, expired)).toBe(1);
    expect(pruneGifts(db, expired + GIFT_DONE_KEEP_MS + 1)).toBe(1);
    expect(db.prepare('SELECT id FROM gifts').all()).toEqual([]);
  });

  it.each(['pending', 'opened', 'done'])('keeps the send limit when a receiver deletes a %s gift with their account', state => {
    const { db, a, b } = freshDb();
    const body = { to: 'Bob Inn', item: TURNIP, key: KEY };
    const s = sendGift(db, a, body, true, now);
    if (!s.ok) throw new Error(s.error);
    if (state !== 'pending') claimGift(db, b, s.id, now);
    if (state === 'done') ackGift(db, b, s.id, now);
    expect(deleteAccount(db, 'bob')).toEqual({ ok: true });
    expect(db.prepare('SELECT receiver_id, item, giver_name, state, changed_at FROM gifts WHERE id = ?').get(s.id))
      .toEqual({ receiver_id: a, item: '{}', giver_name: '', state: 'done', changed_at: now });
    expect(giftBox(db, a, now)).toMatchObject({ sentToday: 1, gifts: [] });
    expect(claimGift(db, a, s.id, now).ok).toBe(false);
    expect(sendGift(db, a, body, true, now)).toEqual(s);
    const next = { ...body, to: 'Cleo Inn', key: 'anotherkey' };
    expect(sendGift(db, a, next, true, now)).toEqual({ ok: false, error: 'daily_cap' });
    expect(sendGift(db, a, next, true, now + DAY).ok).toBe(true);
    const later = now + GIFT_DONE_KEEP_MS + 1;
    expect(pruneGifts(db, later)).toBe(0);
    expect(sendGift(db, a, body, true, later)).toEqual(s);
  });
});

describe('migration 8', () => {
  it('an older database keeps its accounts and gets the gifts table and the switch (default on)', () => {
    const d = new Database(':memory:');
    d.pragma('foreign_keys = ON');
    migrate(d, 7);
    d.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES ('Old', 'h', 1, 1, 1)").run();
    migrate(d);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(8);
    expect(d.prepare("SELECT gifts_off AS off FROM accounts WHERE username = 'Old'").get()).toEqual({ off: 0 });
    expect(d.prepare('SELECT COUNT(*) AS n FROM gifts').get()).toEqual({ n: 0 });
  });
});

describe('the size of a fish (review 863)', () => {
  const FISH = { kind: 'material', id: 'mudfin', fishSize: 'huge' };
  it('is there when the gift is opened, sent back or not opened in time; an older gift has none', () => {
    const { db, a, b } = freshDb();
    const one = sendGift(db, a, { to: 'Bob Inn', item: FISH, key: KEY }, true, now) as { id: number };
    expect(claimGift(db, b, one.id, now, true)).toMatchObject({ ok: true, gift: { item: FISH } });
    const two = sendGift(db, a, { to: 'Bob Inn', item: FISH, key: 'key0000000000002' }, true, now + DAY) as { id: number };
    expect(refuseGift(db, b, two.id, now + DAY).ok).toBe(true);
    expect(giftBox(db, a, now + DAY).gifts).toEqual([]);
    expect(giftBox(db, a, now + DAY, true).gifts[0]).toMatchObject({ returned: true, item: FISH });
    const three = sendGift(db, a, { to: 'Bob Inn', item: FISH, key: 'key0000000000003' }, true, now + 2 * DAY) as { id: number };
    expect(giftBox(db, a, now + 2 * DAY + GIFT_EXPIRE_MS + 1, true).gifts.find((g) => g.id === three.id)).toMatchObject({ returned: true, item: FISH });
    const old = sendGift(db, a, { to: 'Bob Inn', item: { kind: 'material', id: 'mudfin' }, key: 'key0000000000004' }, true, now + 3 * DAY) as { id: number };
    expect(claimGift(db, b, old.id, now + 3 * DAY)).toMatchObject({ gift: { item: { kind: 'material', id: 'mudfin' } } });
  });
  it('a size nobody knows, or one on something that is no fish, is refused', () => {
    const { db, a } = freshDb();
    for (const item of [{ ...FISH, fishSize: 'giant' }, { ...FISH, fishSize: 7 }, { ...TURNIP, fishSize: 'huge' }]) expect(sendGift(db, a, { to: 'Bob Inn', item, key: KEY }, true, now)).toEqual({ ok: false, error: 'blocked' });
  });
});

describe('send', () => {
  it('a replay of the same key answers the same gift, even when the switch went off meanwhile', () => {
    const { db, a, b } = freshDb();
    const r1 = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    expect(r1.ok).toBe(true);
    const r2 = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, false, now + 5);
    expect(r2).toEqual(r1);
    expect(giftBox(db, b, now).gifts).toHaveLength(1);
  });
  it('a player whose older name the new filter refuses still gets gifts', () => {
    const { db, a, b } = freshDb();
    db.prepare("UPDATE accounts SET public_name = 'Insta Kayla', public_name_key = 'insta kayla' WHERE id = ?").run(b);
    expect(sendGift(db, a, { to: 'insta  Kayla', item: TURNIP, key: KEY }, true, now).ok).toBe(true);
    for (const to of [7, null, 'x'.repeat(500)]) expect(sendGift(db, a, { to, item: TURNIP, key: 'key0000000000002' }, true, now)).toEqual({ ok: false, error: 'not_found' });
  });
  it('refusals: off, bad key, no such name, self, blocked items, daily cap', () => {
    const { db, a } = freshDb();
    expect(sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, false, now)).toEqual({ ok: false, error: 'off' });
    expect(sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: 'x' }, true, now)).toEqual({ ok: false, error: 'bad_request' });
    expect(sendGift(db, a, { to: 'Nobody', item: TURNIP, key: KEY }, true, now)).toEqual({ ok: false, error: 'not_found' });
    expect(sendGift(db, a, { to: 'anna inn', item: TURNIP, key: KEY }, true, now)).toEqual({ ok: false, error: 'self' });
    for (const item of [{ kind: 'material', id: 'crystal' }, { kind: 'material', id: 'carnival_ticket' }, { kind: 'gold' }, { kind: 'material', id: 'gems' }, { kind: 'furniture', typeId: 'slime_jar' }]) {
      expect(sendGift(db, a, { to: 'Bob Inn', item, key: KEY }, true, now)).toEqual({ ok: false, error: 'blocked' });
    }
    for (let i = 0; i < GIFT_DAILY_MAX; i++) expect(sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: `daykey00000000${i}0` }, true, now).ok).toBe(true);
    expect(sendGift(db, a, { to: 'Cleo Inn', item: TURNIP, key: 'nextkey000000001' }, true, now)).toEqual({ ok: false, error: 'daily_cap' });
    // The next UTC day it works again.
    expect(sendGift(db, a, { to: 'Cleo Inn', item: TURNIP, key: 'nextkey000000001' }, true, now + 86_400_000).ok).toBe(true);
  });
  it('the receiver switched gifts off, blocked or muted the giver: all read "gifts_off"', () => {
    const { db, a, b, c } = freshDb();
    setGiftsOff(db, b, true);
    expect(sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now)).toEqual({ ok: false, error: 'gifts_off' });
    setBlockByPublicName(db, c, 'anna Inn', true, now);
    expect(sendGift(db, a, { to: 'Cleo Inn', item: TURNIP, key: KEY }, true, now)).toEqual({ ok: false, error: 'gifts_off' });
    setGiftsOff(db, b, false);
    setMute(db, b, a, true, now);
    expect(sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now)).toEqual({ ok: false, error: 'gifts_off' });
  });
});

describe('open exactly once, refuse, expire', () => {
  it('claim hands out an opened gift again until it is acknowledged, then never', () => {
    const { db, a, b, c } = freshDb();
    const s = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    if (!s.ok) throw new Error('send');
    expect(claimGift(db, c, s.id, now)).toEqual({ ok: false, error: 'gone' }); // not Cleo's
    const c1 = claimGift(db, b, s.id, now);
    expect(c1.ok && c1.gift).toMatchObject({ id: s.id, from: 'anna Inn', item: TURNIP, state: 'opened', returned: false });
    expect(claimGift(db, b, s.id, now).ok).toBe(true); // a lost answer: handed out again (the save adds it once by id)
    expect(giftBox(db, b, now).gifts[0]!.state).toBe('opened');
    expect(ackGift(db, b, s.id, now).ok).toBe(true);
    expect(claimGift(db, b, s.id, now)).toEqual({ ok: false, error: 'gone' });
    expect(giftBox(db, b, now).gifts).toHaveLength(0);
    expect(ackGift(db, b, s.id, now).ok).toBe(true);
    expect(refuseGift(db, b, s.id, now)).toEqual({ ok: false, error: 'gone' });
  });
  it('refused = back in the giver box as returned; a returned gift cannot be refused again', () => {
    const { db, a, b } = freshDb();
    const s = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    if (!s.ok) throw new Error('send');
    expect(refuseGift(db, b, s.id, now).ok).toBe(true);
    expect(giftBox(db, b, now).gifts).toHaveLength(0);
    const back = giftBox(db, a, now).gifts;
    expect(back).toMatchObject([{ id: s.id, returned: true, state: 'pending' }]);
    expect(refuseGift(db, a, s.id, now)).toEqual({ ok: false, error: 'bad_request' });
    expect(claimGift(db, a, s.id, now).ok).toBe(true);
  });
  it('the giver deleted the account while the box was open: Send back is refused and the gift stays to be opened', () => {
    const { db, a, b } = freshDb();
    const s = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    if (!s.ok) throw new Error('send');
    expect(giftBox(db, b, now).gifts[0]!.giverGone).toBeUndefined(); // the list still offers Send back
    expect(deleteAccount(db, 'anna')).toEqual({ ok: true });
    expect(refuseGift(db, b, s.id, now)).toEqual({ ok: false, error: 'not_found' });
    expect(giftBox(db, b, now).gifts).toMatchObject([{ id: s.id, state: 'pending', giverGone: true }]);
    expect(claimGift(db, b, s.id, now)).toMatchObject({ ok: true, gift: { item: TURNIP } });
  });
  it('S15: an admin resets the giver name: gifts already sent show it no more, also after a new name; Send back still works', () => {
    const { db, a, b } = freshDb();
    const s = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    if (!s.ok) throw new Error('send');
    expect(resetPublicName(db, 'anna')).toEqual({ ok: true, old: 'anna Inn' });
    claimPublicName(db, a, 'Nice Name');
    expect(giftBox(db, b, now).gifts).toMatchObject([{ from: FALLBACK_NAME }]);
    expect(refuseGift(db, b, s.id, now).ok).toBe(true);
    expect(giftBox(db, a, now).gifts).toMatchObject([{ id: s.id, returned: true }]);
  });
  it('a full box takes no more; opening one makes room; a returned gift always fits', () => {
    const { db, a, b, c } = freshDb();
    const keyOf = (i: number) => `boxkey${String(i).padStart(10, '0')}`;
    const ids: number[] = [];
    for (let i = 0; i < GIFT_BOX_MAX; i++) {
      const r = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: keyOf(i) }, true, now + i * DAY);
      if (!r.ok) throw new Error(r.error);
      ids.push(r.id);
    }
    const later = now + GIFT_BOX_MAX * DAY;
    expect(sendGift(db, c, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, later)).toEqual({ ok: false, error: 'box_full' });
    const own = sendGift(db, b, { to: 'Cleo Inn', item: TURNIP, key: KEY }, true, later);
    if (!own.ok) throw new Error(own.error);
    expect(refuseGift(db, c, own.id, later).ok).toBe(true);
    claimGift(db, b, ids[0]!, later);
    ackGift(db, b, ids[0]!, later);
    claimGift(db, b, own.id, later);
    ackGift(db, b, own.id, later);
    expect(sendGift(db, c, { to: 'Bob Inn', item: TURNIP, key: 'key0000000000009' }, true, later).ok).toBe(true);
  });
  it('unopened for 14 days = back to the giver; the giver deleted = gone', () => {
    const { db, a, b, c } = freshDb();
    const s1 = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    const s2 = sendGift(db, c, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    expect(s1.ok && s2.ok).toBe(true);
    expect(giftBox(db, b, now).gifts.some((g) => g.giverGone)).toBe(false);
    db.prepare('DELETE FROM accounts WHERE id = ?').run(c);
    expect(giftBox(db, b, now).gifts.map((g) => g.giverGone === true)).toEqual([false, true]); // the client offers no 'Send back'
    expect(expireGifts(db, now + GIFT_EXPIRE_MS - 1)).toBe(0);
    expect(expireGifts(db, now + GIFT_EXPIRE_MS + 1)).toBe(2);
    expect(giftBox(db, a, now).gifts).toHaveLength(1);
    expect(giftBox(db, b, now).gifts).toHaveLength(0);
  });
  it('AU-5: deleting the giver wipes its name from gifts still in a box and removes its handled rows; old handled rows are pruned', () => {
    const { db, a, b, c } = freshDb();
    const s1 = sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    const s2 = sendGift(db, a, { to: 'Cleo Inn', item: TURNIP, key: 'key0000000000002' }, true, now + DAY);
    if (!s1.ok || !s2.ok) throw new Error('send');
    claimGift(db, c, s2.id, now + DAY);
    ackGift(db, c, s2.id, now + DAY); // done
    expect(deleteAccount(db, 'anna')).toEqual({ ok: true });
    expect(giftBox(db, b, now).gifts).toMatchObject([{ id: s1.id, from: GIFT_FORMER_GIVER }]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM gifts WHERE id = ?').get(s2.id)).toEqual({ n: 0 });
    expect(JSON.stringify(db.prepare('SELECT * FROM gifts').all())).not.toContain('anna');
    // Only handled gifts lose their details after GIFT_DONE_KEEP_MS.
    const s3 = sendGift(db, b, { to: 'Cleo Inn', item: TURNIP, key: 'key0000000000003' }, true, now);
    if (!s3.ok) throw new Error('send');
    claimGift(db, c, s3.id, now);
    ackGift(db, c, s3.id, now);
    expect(pruneGifts(db, now + GIFT_DONE_KEEP_MS - 1)).toBe(0);
    expect(pruneGifts(db, now + GIFT_DONE_KEEP_MS + 1)).toBe(1);
    expect(db.prepare("SELECT id FROM gifts WHERE state = 'pending'").all()).toEqual([{ id: s1.id }]);
  });
  it('the box never shows the giver account or username, only the public name', () => {
    const { db, a, b } = freshDb();
    sendGift(db, a, { to: 'Bob Inn', item: TURNIP, key: KEY }, true, now);
    const text = JSON.stringify(giftBox(db, b, now));
    expect(text).toContain('anna Inn');
    expect(text).not.toMatch(/"anna"|giver_id|receiver_id/);
  });
});

describe('HTTP routes behind PB_GIFTS', () => {
  let close: (() => Promise<void>) | null = null;
  afterEach(async () => {
    await close?.();
    close = null;
  });
  async function serve(env: Record<string, string>): Promise<{ base: string; db: Db }> {
    const db = openDb(':memory:');
    const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: 'https://pocketbarrel.com', ...env });
    const server = createApiServer({ config, db, now: () => now });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    close = () => new Promise<void>((r) => server.close(() => r()));
    return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, db };
  }
  async function user(base: string, name: string): Promise<string> {
    const r = await fetch(`${base}/api/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: 'correct horse', age13: true }) });
    const token = ((await r.json()) as { token: string }).token;
    await fetch(`${base}/api/account/public-name`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ name: `${name} Inn` }) });
    return token;
  }
  const post = (base: string, token: string, path: string, body: unknown) =>
    fetch(base + path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });

  it('only the sender can retrieve a receipt by key and a lookup never creates a gift', async () => {
    const { base, db } = await serve({ PB_GIFTS: '1' });
    const a = await user(base, 'anna');
    const b = await user(base, 'bob');
    const path = '/api/gifts/send';
    const sent = await (await post(base, a, path, { to: 'Bob Inn', item: TURNIP, key: KEY })).json();
    expect(await (await post(base, a, path, { key: KEY })).json()).toEqual(sent);
    const other = await post(base, b, path, { key: KEY });
    expect(other.status).toBe(404);
    expect(await other.json()).toMatchObject({ error: 'gone' });
    expect(db.prepare('SELECT COUNT(*) AS n FROM gifts').get()).toEqual({ n: 1 });
  });
  it('off: the box says off, a send is 403 off', async () => {
    const { base } = await serve({});
    const a = await user(base, 'anna');
    await user(base, 'bob');
    const box = (await (await fetch(`${base}/api/gifts`, { headers: { authorization: `Bearer ${a}` } })).json()) as { on: boolean };
    expect(box.on).toBe(false);
    const r = await post(base, a, '/api/gifts/send', { to: 'Bob Inn', item: TURNIP, key: KEY });
    expect(r.status).toBe(403);
  });
  it.each(['small', 'large', 'huge'])('SAVE 85 cannot collect or acknowledge a %s fish, even after a lost claim response', async (fishSize) => {
    const { base } = await serve({ PB_GIFTS: '1' });
    const a = await user(base, 'anna');
    const b = await user(base, 'bob');
    const item = { kind: 'material', id: 'mudfin', fishSize };
    const { id } = await (await post(base, a, '/api/gifts/send', { to: 'Bob Inn', item, key: KEY })).json() as { id: number };
    const sizes = '?fishSizes=1';
    const box = async (query = '') => (await fetch(base + '/api/gifts' + query, { headers: { authorization: `Bearer ${b}` } })).json();
    expect(await box()).toMatchObject({ gifts: [] });
    expect((await post(base, b, '/api/gifts/claim', { id })).status).toBe(404);
    expect(await box(sizes)).toMatchObject({ gifts: [{ id, item, state: 'pending' }] });
    expect(await (await post(base, b, '/api/gifts/claim' + sizes, { id })).json()).toMatchObject({ gift: { id, item } });
    expect(await box()).toMatchObject({ gifts: [] });
    expect((await post(base, b, '/api/gifts/claim', { id })).status).toBe(404);
    expect((await post(base, b, '/api/gifts/ack', { id })).status).toBe(404);
    expect(await box(sizes)).toMatchObject({ gifts: [{ id, item, state: 'opened' }] });
    expect((await post(base, b, '/api/gifts/ack' + sizes, { id })).status).toBe(200);
    expect(await box(sizes)).toMatchObject({ gifts: [] });
  });
  it('on: send, box, open, ack, switch; no session = 401', async () => {
    const { base } = await serve({ PB_GIFTS: '1' });
    const a = await user(base, 'anna');
    const b = await user(base, 'bob');
    expect((await fetch(`${base}/api/gifts`)).status).toBe(401);
    const s = (await (await post(base, a, '/api/gifts/send', { to: 'Bob Inn', item: TURNIP, key: KEY })).json()) as { id: number };
    expect(s.id).toBeGreaterThan(0);
    const box = (await (await fetch(`${base}/api/gifts`, { headers: { authorization: `Bearer ${b}` } })).json()) as { gifts: { id: number; from: string }[] };
    expect(box.gifts.map((g) => g.from)).toEqual(['anna Inn']);
    const open = (await (await post(base, b, '/api/gifts/claim', { id: s.id })).json()) as { gift: { item: unknown } };
    expect(open.gift.item).toEqual(TURNIP);
    expect((await post(base, b, '/api/gifts/ack', { id: s.id })).status).toBe(200);
    expect((await post(base, b, '/api/gifts/claim', { id: s.id })).status).toBe(404);
    expect((await post(base, b, '/api/gifts/settings', { off: true })).status).toBe(200);
    const again = await post(base, a, '/api/gifts/send', { to: 'Bob Inn', item: TURNIP, key: 'otherkey00000001' });
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: string }).error).toMatch(/gifts_off|daily_cap/);
  });
});
