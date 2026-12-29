// S1 PRESENCE integration: two (or more) real ws clients against the live hub on a random port.
import { createNewPlayer, LIVE_ROOM_MAX, START_LOOK, liveSpaceDef, toSaveText, type LiveServerMessage } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createSession, registerAccount } from '../accounts.ts';
import { loadConfig } from '../config.ts';
import { openDb, type Db } from '../db.ts';
import { setFlag } from '../flags.ts';
import { createApiServer, createApp, liveHubOf } from '../http.ts';
import { claimPublicName, setBlockByPublicName, setShare } from '../rooms.ts';
import { getSaveMeta, putSave } from '../saves.ts';
import { setTester } from '../testers.ts';
import { roomSpaceFor } from './roomSpace.ts';
import { LIVE_JOINS_MAX, LIVE_JOINS_MS, LIVE_WAITING_MAX, sendOrCut, type LiveHub } from './hub.ts';

const ORIGIN = 'https://pocketbarrel.com';
let now = 1_800_000_000_000;
let db: Db;
let port = 0;
let hub: LiveHub;
let close: (() => Promise<void>) | null = null;
const look = { ...START_LOOK };

async function start(env: Record<string, string> = { PB_WS: '1', PB_PRESENCE: '1' }): Promise<void> {
  now = 1_800_000_000_000;
  db = openDb(':memory:');
  const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: ORIGIN, PB_WS_PER_IP: '100', PB_WS_UPGRADES_PER_MIN: '1000', ...env });
  const server = createApiServer({ config, db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  hub = liveHubOf(server)!;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
afterEach(async () => {
  await close?.();
  close = null;
});

async function account(name: string, opts: { tester?: boolean; publicName?: boolean } = {}): Promise<string> {
  const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, now);
  if (!r.ok) throw new Error(r.error);
  if (opts.tester !== false) setTester(db, name, true);
  if (opts.publicName !== false) claimPublicName(db, r.accountId, `${name} Pub`);
  return createSession(db, r.accountId, 'ip', 30, now);
}

interface Client {
  ws: WebSocket;
  msgs: LiveServerMessage[];
  closed: Promise<number>;
  send: (m: unknown) => void;
  next: (t: LiveServerMessage['t'], pred?: (m: LiveServerMessage) => boolean) => Promise<LiveServerMessage>;
}

function connect(origin: string = ORIGIN): Promise<Client> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin });
    const msgs: LiveServerMessage[] = [];
    const waiters: { t: string; pred: (m: LiveServerMessage) => boolean; res: (m: LiveServerMessage) => void }[] = [];
    let seen = 0;
    ws.on('message', (d) => {
      const m = JSON.parse(d.toString()) as LiveServerMessage;
      msgs.push(m);
      for (const w of [...waiters]) {
        if (w.t === m.t && w.pred(m)) {
          waiters.splice(waiters.indexOf(w), 1);
          w.res(m);
        }
      }
    });
    const closed = new Promise<number>((r) => ws.on('close', (code) => r(code)));
    ws.on('error', reject);
    ws.on('unexpected-response', (_req, res) => reject(new Error(`http ${res.statusCode}`)));
    ws.on('open', () =>
      resolve({
        ws,
        msgs,
        closed,
        send: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
        next: (t, pred = () => true) => {
          const hit = msgs.slice(seen).find((m) => m.t === t && pred(m));
          if (hit) {
            seen = msgs.indexOf(hit) + 1;
            return Promise.resolve(hit);
          }
          return new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error(`no ${t}; got ${JSON.stringify(msgs)}`)), 3000);
            waiters.push({ t, pred, res: (m) => { clearTimeout(timer); seen = msgs.indexOf(m) + 1; res(m); } });
          });
        },
      }),
    );
  });
}

async function joined(name: string, space: 'hotel' | 'square' = 'hotel'): Promise<{ c: Client; sid: number }> {
  const token = await account(name);
  const c = await connect();
  c.send({ t: 'auth', token, v: 1 });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  c.send({ t: 'join', space, look });
  await c.next('space_state');
  return { c, sid: hello.you };
}

const errorOf = async (c: Client): Promise<string> => ((await c.next('error')) as Extract<LiveServerMessage, { t: 'error' }>).code;

describe('live hub gates', () => {
  it('PB_WS off: the upgrade is refused (404)', async () => {
    await start({});
    await expect(connect()).rejects.toThrow('404');
  });
  it('a foreign origin is refused (403)', async () => {
    await start();
    await expect(connect('https://evil.example')).rejects.toThrow('403');
  });
  it('the first message must be a good auth: unknown token, non-tester, no public name, guest-style refusals close the socket', async () => {
    await start();
    const c1 = await connect();
    c1.send({ t: 'join', space: 'hotel', look });
    expect(await errorOf(c1)).toBe('unauthorized');
    expect(await c1.closed).toBe(4001);
    const c2 = await connect();
    c2.send({ t: 'auth', token: 'nope', v: 1 });
    expect(await errorOf(c2)).toBe('unauthorized');
    const notTester = await account('Plain', { tester: false });
    const c3 = await connect();
    c3.send({ t: 'auth', token: notTester, v: 1 });
    expect(await errorOf(c3)).toBe('not_tester');
    const noName = await account('Nameless', { publicName: false });
    const c4 = await connect();
    c4.send({ t: 'auth', token: noName, v: 1 });
    expect(await errorOf(c4)).toBe('no_public_name');
    const old = await account('Oldie');
    const c5 = await connect();
    c5.send({ t: 'auth', token: old, v: 0 });
    expect(await errorOf(c5)).toBe('too_old');
  });
  it('an unauthenticated socket is closed by the sweep after the auth time', async () => {
    await start();
    const c = await connect();
    now += 6_000;
    hub.sweep();
    expect(await c.closed).toBe(4003);
  });
});

describe('presence in one shared space', () => {
  it('A and B see each other join, walk (one full path), emote and leave; no account id or username is sent', async () => {
    await start();
    const a = await joined('Ann');
    const b = await joined('Bob');
    const joinedB = (await a.c.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(joinedB.member.sid).toBe(b.sid);
    expect(joinedB.member.name).toBe('Bob Pub');
    expect(joinedB.member.look).toEqual(look);
    const state = b.c.msgs.find((m) => m.t === 'space_state') as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(state.members.map((m) => m.name).sort()).toEqual(['Ann Pub', 'Bob Pub']);
    expect(JSON.stringify(b.c.msgs)).not.toContain('"Ann"');
    expect(JSON.stringify(b.c.msgs)).not.toContain('accountId');

    const def = liveSpaceDef('hotel')!;
    a.c.send({ t: 'walk', x: def.arrival.x, y: def.arrival.y - 96 });
    const pathAtB = (await b.c.next('avatar_path')) as Extract<LiveServerMessage, { t: 'avatar_path' }>;
    const pathAtA = (await a.c.next('avatar_path')) as Extract<LiveServerMessage, { t: 'avatar_path' }>;
    expect(pathAtB).toEqual(pathAtA);
    expect(pathAtB.sid).toBe(a.sid);
    expect(pathAtB.path[0]).toEqual(def.arrival);

    a.c.send({ t: 'walk', x: 99_999, y: 5 });
    expect(await errorOf(a.c)).toBe('bad_path');

    a.c.send({ t: 'emote', id: 'wave' });
    a.c.send({ t: 'emote', id: 'cheer' }); // within 2 s: dropped quietly
    expect(((await b.c.next('emote')) as Extract<LiveServerMessage, { t: 'emote' }>).id).toBe('wave');

    a.c.ws.close();
    expect(((await b.c.next('left')) as Extract<LiveServerMessage, { t: 'left' }>).sid).toBe(a.sid);
    expect(b.c.msgs.filter((m) => m.t === 'emote')).toHaveLength(1);
  });

  it('seats: A sits, B asking for the same seat is refused (seat_taken)', async () => {
    await start();
    const a = await joined('Ann');
    const b = await joined('Bob');
    const def = liveSpaceDef('hotel')!;
    const seat = def.items.find((i) => def.lookup(i.typeId).seats.length > 0)!;
    a.c.send({ t: 'sit', uid: seat.uid, index: 0 });
    const sat = (await b.c.next('sat')) as Extract<LiveServerMessage, { t: 'sat' }>;
    expect(sat).toMatchObject({ sid: a.sid, uid: seat.uid, index: 0 });
    b.c.send({ t: 'sit', uid: seat.uid, index: 0 });
    expect(await errorOf(b.c)).toBe('seat_taken');
    b.c.send({ t: 'sit', uid: 424242, index: 0 });
    expect(await errorOf(b.c)).toBe('no_seat');
  });

  it('the square works with the same core', async () => {
    await start();
    const a = await joined('Ann', 'square');
    const b = await joined('Bob', 'square');
    expect(((await a.c.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>).member.sid).toBe(b.sid);
    expect(hub.spaceSize('square')).toBe(2);
    expect(hub.spaceSize('hotel')).toBe(0);
  });

  it('a room space of an unknown public name is refused (no_space)', async () => {
    await start();
    const token = await account('Ann');
    const c = await connect();
    c.send({ t: 'auth', token, v: 1 });
    await c.next('hello');
    c.send({ t: 'join', space: 'room:bob pub', look });
    expect(await errorOf(c)).toBe('no_space');
  });

  it('a second socket of the same account replaces the first', async () => {
    await start();
    const token = await account('Ann');
    const c1 = await connect();
    c1.send({ t: 'auth', token, v: 1 });
    await c1.next('hello');
    const c2 = await connect();
    c2.send({ t: 'auth', token, v: 1 });
    await c2.next('hello');
    expect(await errorOf(c1)).toBe('replaced');
    expect(await c1.closed).toBe(4004);
  });
});

describe('rate limits and kill switches', () => {
  it('10 messages a second pass, the 11th is dropped; three drops close the socket', async () => {
    await start();
    const a = await joined('Ann');
    a.c.msgs.length = 0;
    now += 1_000; // auth and join used two tokens: a second later the bucket is full again
    for (let i = 0; i < 11; i++) a.c.send({ t: 'ping' });
    await new Promise((r) => setTimeout(r, 200));
    expect(a.c.msgs.filter((m) => m.t === 'pong')).toHaveLength(10);
    a.c.send({ t: 'ping' });
    a.c.send({ t: 'ping' });
    expect(await a.c.closed).toBe(4002);
  });
  it('malformed messages count as breaches too', async () => {
    await start();
    const a = await joined('Ann');
    a.c.send('not json');
    a.c.send({ t: 'walk', x: 'a' });
    a.c.send({ t: 'nope' });
    expect(await a.c.closed).toBe(4002);
  });
  it('silent for 60 s: closed by the sweep; a ping keeps it', async () => {
    await start();
    const a = await joined('Ann');
    now += 50_000;
    a.c.send({ t: 'ping' });
    await a.c.next('pong');
    now += 50_000;
    hub.sweep();
    expect(a.c.ws.readyState).toBe(WebSocket.OPEN);
    now += 11_000;
    hub.sweep();
    expect(await a.c.closed).toBe(4003);
  });
  it('PB_PRESENCE off at runtime: members get space_closed and the space empties; a new join is refused', async () => {
    await start();
    const a = await joined('Ann');
    setFlag(db, 'PB_PRESENCE', false, 'test', now);
    hub.sweep();
    expect(await errorOf(a.c)).toBe('space_closed');
    expect(hub.spaceSize('hotel')).toBe(0);
    a.c.send({ t: 'join', space: 'hotel', look });
    expect(await errorOf(a.c)).toBe('space_closed');
  });
  it('PB_WS off at runtime closes every socket', async () => {
    await start();
    const a = await joined('Ann');
    setFlag(db, 'PB_WS', false, 'test', now);
    hub.sweep();
    expect(await a.c.closed).toBe(4005);
  });
  it('a full space refuses the next member (space_full)', async () => {
    await start();
    const { LiveSpace } = await import('./space.ts');
    const s = new LiveSpace(liveSpaceDef('hotel')!, 1);
    expect(s.join({ sid: 1, accountId: 1, name: 'A', look }, 0).ok).toBe(true);
    expect(s.join({ sid: 2, accountId: 2, name: 'B', look }, 0)).toEqual({ ok: false, code: 'space_full' });
  });
});

describe('S2 visited rooms are live spaces room:<public name key>', () => {
  const hotelRoom = (): number => createNewPlayer(undefined, 0).rooms.find((r) => r.kind === 'hotel')!.id;
  /** A tester with a public name '<name> Pub' and a stored cloud save; answers the session and the account id. */
  async function player(name: string): Promise<{ token: string; id: number }> {
    const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, now);
    if (!r.ok) throw new Error(r.error);
    setTester(db, name, true);
    claimPublicName(db, r.accountId, `${name} Pub`);
    const s = createNewPlayer(undefined, 0);
    const put = putSave(db, r.accountId, toSaveText({ ...s, playerCreated: true }, now), now, 3);
    if (!put.ok) throw new Error(put.error);
    return { token: createSession(db, r.accountId, 'ip', 30, now), id: r.accountId };
  }
  const door = (id: number, visibility: 'open' | 'closed' | 'listed'): void => {
    const r = setShare(db, id, { roomId: hotelRoom(), visibility }, now);
    if (!r.ok) throw new Error(r.error);
  };
  async function signedIn(token: string): Promise<{ c: Client; sid: number }> {
    const c = await connect();
    c.send({ t: 'auth', token, v: 1 });
    const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
    return { c, sid: hello.you };
  }
  const join = (c: Client, space: string): void => c.send({ t: 'join', space, look });

  it('the host joins the own room even with the door closed; a visitor only while it is open, then both see each other walk', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const a = await signedIn(ann.token);
    join(a.c, 'room:ann pub');
    const st = (await a.c.next('space_state')) as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(st.space).toBe('room:ann pub');
    const b = await signedIn(bob.token);
    join(b.c, 'room:ann pub');
    expect(await errorOf(b.c)).toBe('no_space'); // closed looks like unknown
    door(ann.id, 'open');
    join(b.c, 'room:ann pub');
    const bs = (await b.c.next('space_state')) as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(bs.members.map((m) => m.name).sort()).toEqual(['Ann Pub', 'Bob Pub']);
    expect(((await a.c.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>).member.name).toBe('Bob Pub');
    expect(hub.spaceSize('room:ann pub')).toBe(2);
    // The arrival is the door zone; a walk into the room goes to the host.
    const from = bs.members[0]!.path[0]!;
    b.c.send({ t: 'walk', x: from.x, y: from.y - 64 });
    const p = (await a.c.next('avatar_path', (m) => m.t === 'avatar_path' && m.sid === b.sid)) as Extract<LiveServerMessage, { t: 'avatar_path' }>;
    expect(p.path[p.path.length - 1]).toEqual({ x: from.x, y: from.y - 64 });
    // Members never carry an account id or the login name.
    expect(JSON.stringify(b.c.msgs)).not.toMatch(/accountId|"Ann"|"Bob"/);
  });

  it('the host closes the door: the visitor is out at the next sweep (door_closed), the socket stays, the host stays', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    door(ann.id, 'listed');
    const a = await signedIn(ann.token);
    join(a.c, 'room:ann pub');
    await a.c.next('space_state');
    const b = await signedIn(bob.token);
    join(b.c, 'room:ann pub');
    await b.c.next('space_state');
    door(ann.id, 'closed');
    hub.sweep();
    expect(await errorOf(b.c)).toBe('door_closed');
    expect((await a.c.next('left')).t).toBe('left');
    expect(hub.spaceSize('room:ann pub')).toBe(1);
    expect(b.c.ws.readyState).toBe(WebSocket.OPEN);
    join(b.c, 'room:ann pub');
    expect(await errorOf(b.c)).toBe('no_space');
    join(b.c, 'square');
    expect((await b.c.next('space_state')).t).toBe('space_state');
  });

  it('a blocked visitor never gets in, also while the room is live; a block while inside ejects', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const cat = await player('Cat');
    door(ann.id, 'open');
    const a = await signedIn(ann.token);
    join(a.c, 'room:ann pub');
    await a.c.next('space_state');
    setBlockByPublicName(db, ann.id, 'Bob Pub', true, now);
    const b = await signedIn(bob.token);
    join(b.c, 'room:ann pub');
    expect(await errorOf(b.c)).toBe('no_space');
    const c = await signedIn(cat.token);
    join(c.c, 'room:ann pub');
    await c.c.next('space_state');
    setBlockByPublicName(db, ann.id, 'Cat Pub', true, now);
    hub.sweep();
    expect(await errorOf(c.c)).toBe('door_closed');
    expect(hub.spaceSize('room:ann pub')).toBe(1);
  });

  it('SEND OUT over http ejects at once (no sweep) and only the one sent out; the way back in is shut', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const cat = await player('Cat');
    door(ann.id, 'open');
    const a = await signedIn(ann.token);
    const b = await signedIn(bob.token);
    const c = await signedIn(cat.token);
    for (const p of [a, b, c]) {
      join(p.c, 'room:ann pub');
      await p.c.next('space_state');
    }
    const r = await fetch(`http://127.0.0.1:${port}/api/rooms/block`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ann.token}` }, body: JSON.stringify({ publicName: 'Bob Pub', blocked: true }) });
    expect(r.status).toBe(200);
    expect(await errorOf(b.c)).toBe('door_closed');
    expect(hub.spaceSize('room:ann pub')).toBe(2);
    join(b.c, 'room:ann pub');
    expect(await errorOf(b.c)).toBe('no_space');
  });

  it('closing the door over http ejects the visitors at once (no sweep); the host stays', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    door(ann.id, 'open');
    const a = await signedIn(ann.token);
    const b = await signedIn(bob.token);
    for (const p of [a, b]) {
      join(p.c, 'room:ann pub');
      await p.c.next('space_state');
    }
    const { room_id: roomId } = db.prepare('SELECT room_id FROM room_shares WHERE account_id = ?').get(ann.id) as { room_id: number };
    const put = (visibility: string) => fetch(`http://127.0.0.1:${port}/api/rooms/share`, { method: 'PUT', headers: { 'content-type': 'application/json', authorization: `Bearer ${ann.token}` }, body: JSON.stringify({ roomId, visibility }) });
    expect((await put('listed')).status).toBe(200);
    expect(hub.spaceSize('room:ann pub')).toBe(2);
    expect((await put('closed')).status).toBe(200);
    expect(await errorOf(b.c)).toBe('door_closed');
    expect(hub.spaceSize('room:ann pub')).toBe(1);
  });

  it('a room holds 12 (LIVE_ROOM_MAX); the 13th gets space_full; an empty room space is dropped', async () => {
    await start();
    const ann = await player('Ann');
    door(ann.id, 'open');
    const a = await signedIn(ann.token);
    join(a.c, 'room:ann pub');
    await a.c.next('space_state');
    const others: Client[] = [];
    for (let i = 0; i < LIVE_ROOM_MAX; i++) {
      const v = await player(`V${'abcdefghjkmnpqrstuwxyz'[i]}x`); // no i / l pair: those public names look alike (AU-2)
      const s = await signedIn(v.token);
      others.push(s.c);
      join(s.c, 'room:ann pub');
      if (i < LIVE_ROOM_MAX - 1) await s.c.next('space_state');
      else expect(await errorOf(s.c)).toBe('space_full');
    }
    expect(hub.spaceSize('room:ann pub')).toBe(LIVE_ROOM_MAX);
    for (const o of others) o.ws.close();
    a.c.ws.close();
    await a.c.closed;
    await new Promise((r) => setTimeout(r, 50));
    expect(hub.spaceSize('room:ann pub')).toBe(0);
  });

  it('a host without a stored save has no room; the visitor cannot tell it apart', async () => {
    await start();
    const r = await registerAccount(db, { username: 'Dan', password: 'correct horse', age13: true }, 4, now);
    if (!r.ok) throw new Error(r.error);
    setTester(db, 'Dan', true);
    claimPublicName(db, r.accountId, 'Dan Pub');
    const d = await signedIn(createSession(db, r.accountId, 'ip', 30, now));
    join(d.c, 'room:dan pub');
    expect(await errorOf(d.c)).toBe('no_space');
  });
});

describe('D5: a database that cannot be written never ends the server', () => {
  const full = (sql: string): void => void db.exec(`CREATE TRIGGER full_${sql.replace(/\W/g, '')} BEFORE ${sql} BEGIN SELECT RAISE(ABORT, 'disk full'); END`);
  it('a player still leaves, the others hear it, and the socket is gone', async () => {
    await start();
    const a = await joined('Alice');
    const b = await joined('Bobby');
    full('UPDATE ON live_online');
    full('DELETE ON live_online');
    a.c.ws.close();
    await b.c.next('left', (m) => (m as { sid: number }).sid === a.sid);
    expect(hub.sockets).toBe(1);
    expect(hub.spaceSize('hotel')).toBe(1);
  });
  it('the sweeps go on with the next step', async () => {
    await start();
    const a = await joined('Alice');
    db.exec('ALTER TABLE sessions RENAME TO sessions_away');
    expect(() => hub.sweep()).not.toThrow();
    db.exec('ALTER TABLE sessions_away RENAME TO sessions');
    expect(hub.sockets).toBe(1); // a check that failed throws nobody out
    db.exec('ALTER TABLE server_flags RENAME TO flags_away');
    expect(() => hub.sweep()).not.toThrow();
    db.exec('ALTER TABLE flags_away RENAME TO server_flags');
    const app = createApp({ config: loadConfig({ PB_IP_KEY: 'k' }), db, now: () => now + 40 * 86_400_000 });
    db.exec('ALTER TABLE gifts RENAME TO gifts_away; ALTER TABLE big_catch_days RENAME TO days_away');
    expect(() => app.sweep()).not.toThrow();
    expect(db.prepare('SELECT 1 FROM sessions').get()).toBeUndefined(); // the expired ones went all the same
    a.c.ws.close();
  });
});

describe('D3: a client that does not read', () => {
  it('is cut off once 1 MB waits for it; a slow one keeps its messages', () => {
    const did: string[] = [];
    const ws = { readyState: 1, OPEN: 1, bufferedAmount: 0, send: (t: string) => void did.push(t), terminate: () => void did.push('cut') } as unknown as Parameters<typeof sendOrCut>[0] & { bufferedAmount: number; readyState: number };
    sendOrCut(ws, 'a');
    ws.bufferedAmount = LIVE_WAITING_MAX;
    sendOrCut(ws, 'b');
    ws.bufferedAmount++;
    sendOrCut(ws, 'c');
    ws.readyState = 2;
    sendOrCut(ws, 'd');
    expect(did).toEqual(['a', 'b', 'cut']);
  });
});

describe('D2: joining costs one save read, not one per join', () => {
  it('10 joins in 10 s per account; the next one gets no_space (the client asks again by itself) and is in no place', async () => {
    await start();
    const { c } = await joined('Alice');
    for (let i = 1; i < LIVE_JOINS_MAX; i++) {
      now += 150; // under the 10 messages a second
      c.send({ t: 'join', space: i % 2 ? 'square' : 'hotel', look });
      await c.next('space_state');
    }
    now += 150;
    c.send({ t: 'join', space: 'square', look });
    expect(await errorOf(c)).toBe('no_space');
    expect(hub.spaceSize('hotel') + hub.spaceSize('square')).toBe(0);
    // Somebody else is not held up, and after the wait it works again.
    await joined('Bobby', 'square');
    now += LIVE_JOINS_MS;
    c.send({ t: 'join', space: 'square', look });
    await c.next('space_state');
    expect(hub.spaceSize('square')).toBe(2);
  });
  it('the own room with a closed door is built once per stored save', async () => {
    await start();
    await account('Alice');
    const id = (db.prepare("SELECT id FROM accounts WHERE username = 'Alice'").get() as { id: number }).id;
    const save = (at: number) => toSaveText({ ...createNewPlayer(undefined, 0), playerCreated: true }, at);
    const space = roomSpaceFor(db, () => now);
    expect(space('room:alice pub', id)).toBeNull(); // no save yet
    expect(putSave(db, id, save(now), now, 3).ok).toBe(true);
    const first = space('room:alice pub', id);
    expect(first?.id).toBe('room:alice pub');
    expect(space('room:alice pub', id)).toBe(first);
    expect(space('room:alice pub', id + 1)).toBeNull(); // a closed door stays closed for others
    expect(putSave(db, id, save(now + 1), now, 3, true, getSaveMeta(db, id)!.proof).ok).toBe(true);
    expect(space('room:alice pub', id)).not.toBe(first);
  });
});
