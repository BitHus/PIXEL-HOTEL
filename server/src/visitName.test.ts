// O4 (PLAN-ONLINE-3D): the unique PUBLIC NAME, door states closed / open / listed, GET /api/visit/name/<name>, the board flag, migration 4.

import type { AddressInfo } from 'node:net';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createNewPlayer, toSaveText } from '@pixel-hotel/shared';
import { BAN_DAYS_MAX, closeRooms, setBan } from './admin.ts';
import { loadConfig, type ServerConfig } from './config.ts';
import { migrate, openDb, type Db } from './db.ts';
import { createApiServer } from './http.ts';
import { cleanPublicName, hostOpen, listPublic } from './rooms.ts';

let now = 1_800_000_000_000;
let db: Db;
let base = '';
let close: () => Promise<void>;

async function start(overrides: Record<string, string> = {}): Promise<void> {
  db = openDb(':memory:');
  const config: ServerConfig = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: 'https://pocketbarrel.com', ...overrides });
  const server = createApiServer({ config, db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
const auth = (token: string) => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' });
const get = (token: string, path: string) => fetch(base + path, { headers: auth(token) });
const send = (method: string, token: string, path: string, body: unknown) => fetch(base + path, { method, headers: auth(token), body: typeof body === 'string' ? body : JSON.stringify(body) });
const json = async <T>(r: Response): Promise<T> => (await r.json()) as T;
const tick = (ms = 61_000): void => {
  now += ms;
};

async function register(name: string): Promise<string> {
  const r = await fetch(`${base}/api/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: 'correct horse', age13: true }) });
  expect(r.status).toBe(201);
  return (await json<{ token: string }>(r)).token;
}
const hotelId = (): number => createNewPlayer(undefined, 0).rooms.find((r) => r.kind === 'hotel')!.id;
async function host(login: string, publicName?: string): Promise<string> {
  const token = await register(login);
  const s = createNewPlayer(undefined, 0);
  const state = { ...s, playerCreated: true, player: { ...s.player, name: 'Ada Brewer' } };
  expect((await send('PUT', token, '/api/save', toSaveText(state, now))).status).toBe(200);
  if (publicName) expect((await send('POST', token, '/api/account/public-name', { name: publicName })).status).toBe(200);
  return token;
}
const claim = (token: string, name: unknown) => send('POST', token, '/api/account/public-name', { name });
const door = (token: string, visibility: string) => send('PUT', token, '/api/rooms/share', { roomId: hotelId(), visibility });
const byName = (token: string, name: string) => get(token, `/api/visit/name/${encodeURIComponent(name)}`);

beforeEach(async () => {
  now = 1_800_000_000_000;
  await start();
});
afterEach(async () => {
  await close();
  db.close();
});

describe('claiming the public name', () => {
  it('3-16 letters, digits and spaces; trimmed; once per account', async () => {
    const a = await register('Alice');
    expect(await json(await get(a, '/api/account/public-name'))).toEqual({ name: null });
    const r = await claim(a, '  Old   Barrel 7 ');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ name: 'Old Barrel 7' });
    expect(await json(await get(a, '/api/account/public-name'))).toEqual({ name: 'Old Barrel 7' });
    for (const again of ['Old Barrel 7', 'Other Name']) {
      const r2 = await claim(a, again);
      expect(r2.status).toBe(409);
      expect(await r2.json()).toEqual({ error: 'public_name_set' });
    }
  });
  it('refuses bad names', async () => {
    const a = await register('Alice');
    for (const bad of ['ab', 'x'.repeat(17), 'no_underscore', 'a<b>c', 'http://x.io', 'Big D1ck', 'f u c k', '   ', '', 42, null]) {
      tick(3_600_001);
      const r = await claim(a, bad);
      expect(r.status, String(bad)).toBe(400);
      expect(await r.json()).toEqual({ error: 'bad_public_name' });
    }
    expect(await json(await get(a, '/api/account/public-name'))).toEqual({ name: null });
    expect(cleanPublicName('Ada Brewer')).toBe('Ada Brewer');
  });
  it('unique ignoring case; another account login name is taken too; your own login name is fine', async () => {
    const a = await register('Alice');
    const b = await register('Bobby');
    expect((await claim(a, 'Cosy Corner')).status).toBe(200);
    for (const clash of ['cosy corner', 'COSY   CORNER', 'alice']) {
      const r = await claim(b, clash);
      expect(r.status, clash).toBe(409);
      expect(await r.json()).toEqual({ error: 'public_name_taken' });
    }
    expect((await claim(b, 'BOBBY'.slice(0, 3) + 'by')).status).toBe(200); // own login name (any case) is the user's choice
  });
  it('AU-1: refuses staff and game-character names, also spaced or with digits for letters', async () => {
    const a = await register('Alice');
    for (const bad of ['Admin', 'Ad min', 'Adm1n', 'PocketBarrel', 'Pocket Barrel', 'Moderator 7', 'Support', 'Quill', 'Wenna', 'Edda Quillon']) {
      tick(3_600_001);
      const r = await claim(a, bad);
      expect(r.status, bad).toBe(400);
      expect(await r.json()).toEqual({ error: 'bad_public_name' });
    }
  });
  it('AU-2: a new name is plain A-Z; a look-alike of an existing name counts as taken; old names keep working', async () => {
    const a = await register('Alice');
    const b = await register('Bobby');
    const c = await register('Carla');
    expect((await claim(a, 'Bob Brewer')).status).toBe(200);
    for (const look of ['B0b Brewer', 'BobBrewer', 'Bob Brevver']) {
      tick(3_600_001);
      const r = await claim(b, look);
      expect(r.status, look).toBe(409);
      expect(await r.json()).toEqual({ error: 'public_name_taken' });
    }
    tick(3_600_001);
    expect((await claim(b, 'Bоb Cooper')).status).toBe(400); // Cyrillic o
    // A name claimed before the rule (other script) still exists, is still visited, and blocks its plain look-alike.
    db.prepare("UPDATE accounts SET public_name = 'Zoë', public_name_key = 'zoë' WHERE username = 'Carla'").run();
    expect(cleanPublicName('Zoë')).toBe('Zoë');
    tick(3_600_001);
    expect((await claim(b, 'Zoe')).status).toBe(409);
    expect((await claim(b, 'Zoe Two')).status).toBe(200);
    void c;
  });
  it('is rate limited (5 per hour per account)', async () => {
    const a = await register('Alice');
    for (let i = 0; i < 5; i++) await claim(a, 'x');
    expect((await claim(a, 'Fine Name')).status).toBe(429);
    tick(3_600_001);
    expect((await claim(a, 'Fine Name')).status).toBe(200);
  });
  it('needs a session', async () => {
    for (const method of ['GET', 'POST']) {
      const r = await fetch(`${base}/api/account/public-name`, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
      expect(r.status).toBe(401);
    }
  });
});

describe('door states', () => {
  it('closed by default; open gives a code; listed too; closed again removes the row', async () => {
    const a = await host('Hosty');
    const rows = async () => (await json<{ rooms: { visibility: string; code: string | null }[] }>(await get(a, '/api/rooms/mine'))).rooms;
    expect((await rows())[0]).toMatchObject({ visibility: 'closed', code: null });
    expect(await json(await door(a, 'open'))).toMatchObject({ visibility: 'open', code: expect.stringMatching(/^[A-Z2-9]{6}$/) });
    expect(await json(await door(a, 'listed'))).toMatchObject({ visibility: 'listed' });
    expect(await json(await door(a, 'closed'))).toMatchObject({ visibility: 'closed', code: null });
    expect(db.prepare('SELECT COUNT(*) AS n FROM room_shares').get()).toEqual({ n: 0 });
  });
  it('the old names are refused', async () => {
    const a = await host('Hosty');
    for (const v of ['private', 'code', 'public']) expect((await door(a, v)).status, v).toBe(400);
  });
  it('the board is empty while the server flag is off, and shows listed rooms (not open ones) when it is on', async () => {
    const a = await host('Hosty');
    const v = await register('Visitor');
    await door(a, 'listed');
    expect(await json(await get(v, '/api/rooms/public'))).toEqual({ rooms: [], page: 0, more: false });
    await close();
    db.close();
    await start({ PB_PUBLIC_BOARD: '1' });
    const a2 = await host('Hosty');
    const v2 = await register('Visitor');
    await door(a2, 'open');
    expect((await json<{ rooms: unknown[] }>(await get(v2, '/api/rooms/public'))).rooms).toHaveLength(0);
    tick();
    await door(a2, 'listed');
    expect((await json<{ rooms: unknown[] }>(await get(v2, '/api/rooms/public'))).rooms).toHaveLength(1);
  });
});

describe('GET /api/visit/name/<name>', () => {
  it('an open room is visited by public name (any case, spaces encoded) and returns the same view as the code', async () => {
    const a = await host('Hosty', 'Cosy Corner');
    const v = await register('Visitor');
    const s = await json<{ code: string }>(await door(a, 'open'));
    for (const typed of ['Cosy Corner', 'cosy corner', ' COSY  CORNER ']) {
      const r = await byName(v, typed);
      expect(r.status, typed).toBe(200);
      const body = await json<{ code: string; view: { owner: { name: string }; room: { kind: string } } }>(r);
      expect(body).toMatchObject({ code: s.code, view: { owner: { name: 'Cosy Corner' }, room: { kind: 'hotel' }, savedAt: 0 } }); // S14: the public name, never when the host last played
    }
    const viaCode = await json<unknown>(await get(v, `/api/visit/${s.code}`));
    expect(await json<unknown>(await byName(v, 'Cosy Corner'))).toEqual(viaCode);
    expect(JSON.stringify(viaCode)).not.toContain('Hosty'); // the login name never appears
    await door(a, 'listed');
    tick();
    expect((await byName(v, 'Cosy Corner')).status).toBe(200);
  });
  it('unknown, closed, never-shared and blocked answer exactly the same 404', async () => {
    const a = await host('Hosty', 'Cosy Corner');
    const v = await host('Visitor', 'Rude Rudy');
    await host('Other', 'Quiet Place'); // exists, door closed
    await door(a, 'open');
    expect((await byName(v, 'Cosy Corner')).status).toBe(200);
    expect((await send('POST', a, '/api/rooms/block', { publicName: 'Rude Rudy', blocked: true })).status).toBe(200);
    const answers: { status: number; body: string }[] = [];
    for (const name of ['Cosy Corner' /* blocked */, 'Quiet Place' /* closed */, 'Nobody Here' /* unknown */, 'x' /* malformed */, 'a<b>c']) {
      const r = await byName(v, name);
      answers.push({ status: r.status, body: await r.text() });
      tick(); // keep the miss limiter out of this comparison
    }
    expect(answers.every((x) => x.status === 404 && x.body === answers[0]!.body)).toBe(true);
    expect(JSON.parse(answers[0]!.body)).toEqual({ error: 'no_room' });
    // closing the door gives the same answer; unblocking and reopening restores the visit
    await send('POST', a, '/api/rooms/block', { publicName: 'Rude Rudy', blocked: false });
    expect((await byName(v, 'Cosy Corner')).status).toBe(200);
    tick();
    await door(a, 'closed');
    const closed = await byName(v, 'Cosy Corner');
    expect(closed.status).toBe(404);
    expect(await closed.text()).toBe(answers[0]!.body);
  });
  it('SEND OUT: by public name, listed for the owner only, let back in by row id; unknown names say so', async () => {
    const a = await host('Hosty', 'Cosy Corner');
    const v = await host('Visitor', 'Rude Rudy');
    await door(a, 'open');
    const list = async (t: string) => (await json<{ players: { id: number; at: number; name: string | null }[] }>(await fetch(`${base}/api/rooms/blocks`, { headers: auth(t) }))).players;
    const block = async (t: string, body: unknown) => (await send('POST', t, '/api/rooms/block', body)).status;
    expect(await list(a)).toEqual([]);
    expect(await block(a, { publicName: 'rude rudy', blocked: true })).toBe(200);
    expect((await byName(v, 'Cosy Corner')).status).toBe(404);
    const rows = await list(a);
    expect(rows).toEqual([{ id: expect.any(Number), at: expect.any(Number), name: 'Rude Rudy' }]); // no login name, no account id
    expect(await list(v)).toEqual([]); // the visitor is not told
    // The login name is not a public name; the own name, bad shapes and somebody else's row change nothing.
    // S8: by login name = refused, known or not: a guessed one must not show up in the list with its public name.
    for (const username of ['Visitor', 'Nobody']) expect(await block(a, { username, blocked: true })).toBe(400);
    tick(); // past the 10 door changes a minute
    expect(await block(a, { publicName: 'Visitor', blocked: true })).toBe(404);
    expect(await block(a, { publicName: 'Cosy Corner', blocked: true })).toBe(400);
    expect(await block(a, { publicName: 7, blocked: true })).toBe(400);
    expect(await block(a, { id: rows[0]!.id, at: rows[0]!.at, blocked: true })).toBe(400);
    expect(await block(a, { id: rows[0]!.id, blocked: false })).toBe(400);
    expect(await block(v, { id: rows[0]!.id, at: rows[0]!.at, blocked: false })).toBe(404);
    // SQLite gives a freed row id out again: a list from before must not let the next one in.
    expect(await block(a, { id: rows[0]!.id, at: rows[0]!.at - 1, blocked: false })).toBe(404);
    expect(await list(a)).toHaveLength(1);
    // A name reset by an admin: still listed (nameless) and still removable.
    db.prepare("UPDATE accounts SET public_name = NULL, public_name_key = NULL WHERE username = 'Visitor'").run();
    expect(await list(a)).toEqual([{ id: rows[0]!.id, at: rows[0]!.at, name: null }]);
    expect(await block(a, { id: rows[0]!.id, at: rows[0]!.at, blocked: false })).toBe(200);
    expect(await list(a)).toEqual([]);
    expect((await byName(v, 'Cosy Corner')).status).toBe(200);
  });
  it('a broken URL escape is a plain 404', async () => {
    const v = await register('Visitor');
    const r = await get(v, '/api/visit/name/%E0%A4%A');
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: 'no_room' });
  });
  it('misses are limited like codes: 10 per minute per account, then 429 even for a good name', async () => {
    const a = await host('Hosty', 'Cosy Corner');
    const v = await register('Visitor');
    await door(a, 'open');
    for (let i = 0; i < 10; i++) expect((await byName(v, `Nobody ${i}x`)).status).toBe(404);
    expect((await byName(v, 'Cosy Corner')).status).toBe(429);
    tick();
    expect((await byName(v, 'Cosy Corner')).status).toBe(200);
  });
  it('only the hotel room is reachable by name: a stored share of another kind is never served', async () => {
    const a = await host('Hosty', 'Cosy Corner');
    const v = await register('Visitor');
    await door(a, 'open');
    db.prepare("UPDATE room_shares SET kind = 'shop'").run();
    expect((await byName(v, 'Cosy Corner')).status).toBe(404);
  });
  it('needs a session', async () => {
    expect((await fetch(`${base}/api/visit/name/Cosy%20Corner`)).status).toBe(401);
  });
});

describe('a banned host has no visitors', () => {
  it('by name, by code and on the board the room is gone like a closed one, and back when the ban ends', async () => {
    const h = await host('Alice', 'Cosy Corner');
    const v = await register('Bobby');
    expect((await door(h, 'listed')).status).toBe(200);
    const visit = await byName(v, 'Cosy Corner');
    expect(visit.status).toBe(200);
    const { code } = (await visit.json()) as { code: string };
    const byCode = async (): Promise<number> => (await fetch(`${base}/api/visit/${code}`, { headers: { authorization: `Bearer ${v}` } })).status;
    expect(setBan(db, 'Alice', 1, 'test', now).ok).toBe(true);
    expect([(await byName(v, 'Cosy Corner')).status, await byCode(), listPublic(db, 0, 0, 'new', now).rooms.length]).toEqual([404, 404, 0]);
    expect(setBan(db, 'Alice', 0, '', now).ok).toBe(true);
    expect([(await byName(v, 'Cosy Corner')).status, await byCode(), listPublic(db, 0, 0, 'new', now).rooms.length]).toEqual([200, 200, 1]);
  });
});

describe('close-room (admin)', () => {
  it('shuts the door for days, the player cannot open it meanwhile, and it never opens by itself', async () => {
    const h = await host('Alice', 'Cosy Corner');
    const v = await register('Bobby');
    await door(h, 'open');
    expect((await byName(v, 'Cosy Corner')).status).toBe(200);
    expect(closeRooms(db, 'Alice', 2, now)).toEqual({ ok: true, until: now + 2 * 86_400_000 });
    expect((await byName(v, 'Cosy Corner')).status).toBe(404);
    const shut = await door(h, 'open');
    expect([shut.status, await shut.json()]).toEqual([403, { error: 'room_locked' }]);
    expect((await door(h, 'closed')).status).toBe(200);
    expect((await get(h, '/api/save')).status).toBe(200); // the game itself is not touched
    now += 2 * 86_400_000;
    expect((await byName(v, 'Cosy Corner')).status).toBe(404);
    expect((await door(h, 'open')).status).toBe(200);
    expect((await byName(v, 'Cosy Corner')).status).toBe(200);
    closeRooms(db, 'Alice', 5, now);
    expect(closeRooms(db, 'Alice', 0, now)).toEqual({ ok: true, until: null });
    tick();
    expect((await door(h, 'open')).status).toBe(200);
  });
  it('refuses bad input', async () => {
    await register('Alice');
    for (const days of [NaN, -1, 1.5, BAN_DAYS_MAX + 1, '3', undefined]) expect(closeRooms(db, 'Alice', days, now), String(days)).toEqual({ ok: false, error: 'bad_days' });
    expect(closeRooms(db, 'Nobody', 1, now)).toEqual({ ok: false, error: 'no_such_user' });
    expect(closeRooms(db, 7, 1, now)).toEqual({ ok: false, error: 'username_type' });
  });
  it('migration 10: a version 9 database keeps its accounts and open doors', () => {
    const old = new Database(':memory:');
    old.pragma('foreign_keys = ON');
    migrate(old, 9);
    old.prepare("INSERT INTO accounts (id, username, pw_hash, created_at, age_ok, age_ok_at) VALUES (1, 'Old', 'h', 1, 1, 1)").run();
    old.prepare("INSERT INTO room_shares (account_id, room_id, visibility, code, title, kind, owner_name, stars, view, shared_at, updated_at) VALUES (1, 2, 'open', 'AAAAAA', NULL, 'hotel', 'Ada', 2, x'00', 5, 6)").run();
    migrate(old);
    expect(old.prepare('SELECT username, rooms_closed_until AS u FROM accounts').all()).toEqual([{ username: 'Old', u: null }]);
    expect(old.prepare('SELECT COUNT(*) AS n FROM room_shares').get()).toEqual({ n: 1 });
    expect(hostOpen(old, 1, now)).toBe(true);
    old.close();
  });
});

describe('migration 4', () => {
  it('turns code into open, public into listed, keeps private (no row) closed, and adds the public name', () => {
    const old = new Database(':memory:');
    old.pragma('foreign_keys = ON');
    migrate(old, 3);
    old.prepare("INSERT INTO accounts (id, username, pw_hash, created_at, age_ok, age_ok_at) VALUES (1, 'Ada', 'x', 1, 1, 1), (2, 'Bo', 'x', 1, 1, 1)").run();
    const ins = old.prepare("INSERT INTO room_shares (account_id, room_id, visibility, code, title, kind, owner_name, stars, view, shared_at, updated_at) VALUES (?, ?, ?, ?, 'T', 'hotel', 'Ada', 2, x'00', 5, 6)");
    ins.run(1, 1, 'code', 'AAAAAA');
    ins.run(2, 1, 'public', 'BBBBBB');
    migrate(old, 4);
    expect(old.prepare('SELECT account_id, visibility, code, title, stars, updated_at FROM room_shares ORDER BY account_id').all()).toEqual([
      { account_id: 1, visibility: 'open', code: 'AAAAAA', title: 'T', stars: 2, updated_at: 6 },
      { account_id: 2, visibility: 'listed', code: 'BBBBBB', title: 'T', stars: 2, updated_at: 6 },
    ]);
    expect(() => old.prepare("UPDATE room_shares SET visibility = 'private'").run()).toThrow();
    expect(old.prepare('SELECT public_name FROM accounts WHERE id = 1').get()).toEqual({ public_name: null });
    // the unique index holds
    old.prepare("UPDATE accounts SET public_name = 'X Y Z', public_name_key = 'x y z' WHERE id = 1").run();
    expect(() => old.prepare("UPDATE accounts SET public_name = 'x y z', public_name_key = 'x y z' WHERE id = 2").run()).toThrow();
    expect((old.prepare('SELECT v FROM schema_version').get() as { v: number }).v).toBe(4);
    old.close();
  });
});

describe('S3 (audit 27 Dec): a stricter name filter', () => {
  it('refuses a new contact name; a player who already has one can still be visited', async () => {
    const h = await host('Alice', 'Old Barrel');
    const v = await register('Bobby');
    expect((await door(h, 'open')).status).toBe(200);
    expect((await claim(v, 'Insta Kayla')).status).toBe(400);
    db.prepare("UPDATE accounts SET public_name = 'Insta Kayla', public_name_key = 'insta kayla' WHERE username = 'Alice'").run();
    expect((await byName(v, 'insta  Kayla')).status).toBe(200);
    expect((await byName(v, 'nobody here')).status).toBe(404);
  });
});
