// S3 CHAT + 7 Dec open-use hub checks: real ws clients against the live hub on a random port (helpers as in hub.test.ts).
import { LIVE_IDLE_MS, START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createSession, registerAccount } from '../accounts.ts';
import { deleteAccount, setBan } from '../admin.ts';
import { loadConfig } from '../config.ts';
import { openDb, type Db } from '../db.ts';
import { createApiServer, liveHubOf } from '../http.ts';
import { listOnline, listReports, resetPublicName } from '../moderation.ts';
import { claimPublicName } from '../rooms.ts';
import type { LiveHub } from './hub.ts';

const ORIGIN = 'https://pocketbarrel.com';
let now = 1_800_000_000_000;
let db: Db;
let port = 0;
let hub: LiveHub;
let close: (() => Promise<void>) | null = null;
const look = { ...START_LOOK };

async function start(env: Record<string, string> = {}): Promise<void> {
  now = 1_800_000_000_000;
  db = openDb(':memory:');
  const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: ORIGIN, PB_OPEN: '1', PB_WS: '1', PB_PRESENCE: '1', PB_CHAT: '1', ...env });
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

async function account(name: string): Promise<string> {
  const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, now);
  if (!r.ok) throw new Error(r.error);
  claimPublicName(db, r.accountId, `${name} Pub`);
  return createSession(db, r.accountId, 'ip', 30, now);
}

interface Client {
  ws: WebSocket;
  msgs: LiveServerMessage[];
  closed: Promise<number>;
  send: (m: unknown) => void;
  next: (t: LiveServerMessage['t'], pred?: (m: LiveServerMessage) => boolean) => Promise<LiveServerMessage>;
}

function connect(): Promise<Client> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: ORIGIN });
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
        send: (m) => ws.send(JSON.stringify(m)),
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

async function joinWith(token: string): Promise<{ c: Client; sid: number }> {
  const c = await connect();
  c.send({ t: 'auth', token, v: 1 });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  c.send({ t: 'join', space: 'square', look });
  await c.next('space_state');
  return { c, sid: hello.you };
}
const joined = async (name: string) => joinWith(await account(name));

type Chat = Extract<LiveServerMessage, { t: 'chat' }>;
type Refused = Extract<LiveServerMessage, { t: 'chat_refused' }>;
const say = async (c: Client, text: string): Promise<void> => {
  now += 2_000; // past slow mode
  c.send({ t: 'chat', text });
};
const chatOf = async (c: Client, text: string) => (await c.next('chat', (m) => (m as Chat).text === text)) as Chat;
const refusedOf = async (c: Client) => (await c.next('chat_refused')) as Refused;

describe('S3 chat on the hub', () => {
  it('keeps a player named You from triggering the local send hook on legacy clients', async () => {
    await start();
    const token = await account('Alice');
    // An existing name must stay safe even if new claims are restricted later.
    db.prepare("UPDATE accounts SET public_name = 'You', public_name_key = 'you' WHERE public_name = 'Alice Pub'").run();
    const speaker = await joinWith(token);
    const listener = await joined('Bobby');
    await say(speaker.c, 'hello there');
    const line = await chatOf(listener.c, 'hello there');
    expect(line).toMatchObject({ sid: speaker.sid, name: 'You (player)' });
    expect(db.prepare('SELECT name FROM chat_log WHERE id = ?').get(line.lineId)).toEqual({ name: 'You' });
  });

  it('PB_CHAT off (the default): a line is refused with reason off', async () => {
    await start({ PB_CHAT: '0' });
    const a = await joined('Alice');
    await say(a.c, 'hi');
    expect((await refusedOf(a.c)).reason).toBe('off');
  });

  it('a clean line reaches everyone in the space with name and lineId; a link or a phone number reaches no one', async () => {
    await start();
    const a = await joined('Alice');
    const b = await joined('Bobby');
    await say(a.c, 'hello all');
    const got = await chatOf(b.c, 'hello all');
    expect(got).toMatchObject({ sid: a.sid, name: 'Alice Pub', text: 'hello all' });
    expect(got.lineId).toBeGreaterThan(0);
    await chatOf(a.c, 'hello all'); // the speaker sees its own line too
    await say(a.c, 'go to www.example.com');
    expect((await refusedOf(a.c)).reason).toBe('filtered');
    await say(a.c, 'my number is 0612345678');
    expect((await refusedOf(a.c)).reason).toBe('filtered');
    await say(a.c, 'after');
    await chatOf(b.c, 'after');
    expect(b.c.msgs.filter((m) => m.t === 'chat').map((m) => (m as Chat).text)).toEqual(['hello all', 'after']);
  });

  it('slow mode: a second line within 1.5 s is refused', async () => {
    await start();
    const a = await joined('Alice');
    await say(a.c, 'one');
    await chatOf(a.c, 'one');
    a.c.send({ t: 'chat', text: 'two' }); // same clock
    expect((await refusedOf(a.c)).reason).toBe('slow');
  });

  it('S13: signing in again does not reset the pace; 5 filtered lines and the account waits half a minute', async () => {
    await start();
    const token = await account('Alice');
    const a = await joinWith(token);
    await say(a.c, 'one');
    await chatOf(a.c, 'one');
    const again = await joinWith(token); // replaces the first socket, same clock
    again.c.send({ t: 'chat', text: 'two' });
    expect((await refusedOf(again.c)).reason).toBe('slow');
    for (let i = 0; i < 5; i++) {
      await say(again.c, 'my site is evil dot com');
      expect((await refusedOf(again.c)).reason).toBe('filtered');
    }
    await say(again.c, 'hello');
    expect((await refusedOf(again.c)).reason).toBe('slow');
    now += 30_000;
    await say(again.c, 'hello');
    await chatOf(again.c, 'hello');
  });

  it('mute: B stops hearing A (A is not told), it holds across a reconnect, unmute brings lines back', async () => {
    await start();
    const a = await joined('Alice');
    const bTok = await account('Bobby');
    const b = await joinWith(bTok);
    b.c.send({ t: 'mute', sid: a.sid, on: true });
    expect(await b.c.next('mute_state')).toEqual({ t: 'mute_state', sid: a.sid, on: true });
    await say(a.c, 'can you hear me');
    await chatOf(a.c, 'can you hear me');
    b.c.ws.close();
    await b.c.closed;
    const b2 = await joinWith(bTok);
    expect(await b2.c.next('mute_state')).toEqual({ t: 'mute_state', sid: a.sid, on: true });
    await say(a.c, 'still muted');
    await chatOf(a.c, 'still muted');
    b2.c.send({ t: 'mute', sid: a.sid, on: false });
    await b2.c.next('mute_state', (m) => (m as Extract<LiveServerMessage, { t: 'mute_state' }>).on === false);
    await say(a.c, 'back again');
    await chatOf(b2.c, 'back again');
    expect(b2.c.msgs.filter((m) => m.t === 'chat').map((m) => (m as Chat).text)).toEqual(['back again']);
    expect(a.c.msgs.some((m) => m.t === 'mute_state')).toBe(false);
    b2.c.send({ t: 'mute', sid: 9999, on: true });
    expect(await b2.c.next('error')).toEqual({ t: 'error', code: 'no_member' });
  });

  it('report keeps the line and context for the admin; 3 reporters auto-mute the speaker', async () => {
    await start();
    const a = await joined('Alice');
    const reporters = [await joined('Rep1x'), await joined('Rep2x'), await joined('Rep3x')];
    db.prepare('UPDATE accounts SET created_at = ?').run(now - 2 * 86_400_000); // S5: brand new accounts do not count
    await say(reporters[0]!.c, 'hi there');
    await say(a.c, 'you are all silly');
    const line = await chatOf(reporters[0]!.c, 'you are all silly');
    reporters[0]!.c.send({ t: 'report', sid: a.sid, kind: 'rude', lineId: line.lineId });
    expect(await reporters[0]!.c.next('reported')).toEqual({ t: 'reported', sid: a.sid });
    const [rep] = listReports(db);
    expect(rep).toMatchObject({ kind: 'chat:rude', space: 'square', reporter: 'Rep1x', target: 'Alice', note: 'you are all silly' });
    expect(rep!.context.map((c) => [c.text, c.target === true])).toEqual([['hi there', false], ['you are all silly', true]]);
    for (const r of reporters.slice(1)) {
      r.c.send({ t: 'report', sid: a.sid, kind: 'rude', lineId: line.lineId });
      await r.c.next('reported');
    }
    await say(a.c, 'and again');
    const muted = await refusedOf(a.c);
    expect(muted.reason).toBe('muted');
    expect(muted.until).toBe(now - 2_000 + 10 * 60_000); // from the 3rd report (say() moved the clock 2 s after it)
  });

  it('S6: a line that scrolled by in a busy square is still found; a flood of reports stays one row and 20 a day', async () => {
    await start();
    const a = await joined('Alice');
    const b = await joined('Bobby');
    await say(a.c, 'you are all silly');
    const line = await chatOf(b.c, 'you are all silly');
    for (let i = 0; i < 12; i++) {
      await say(b.c, `line ${i}`);
      await chatOf(b.c, `line ${i}`);
    }
    let answered = 0;
    const no = () => b.c.msgs.filter((m) => m.t === 'report_refused');
    for (let i = 0; i < 25; i++) {
      now += 30_000;
      b.c.send({ t: 'report', sid: a.sid, kind: 'rude', lineId: line.lineId });
      b.c.send({ t: 'ping' });
      await b.c.next('pong');
      answered = b.c.msgs.filter((m) => m.t === 'reported').length;
    }
    expect(answered).toBe(20);
    expect(no()).toHaveLength(5); // the rest is refused in words, never silently
    expect(no().at(-1)).toEqual({ t: 'report_refused', sid: a.sid, waitMs: 86_400_000 - 24 * 30_000 });
    const reps = listReports(db);
    expect(reps).toHaveLength(1);
    expect(reps[0]!.note).toBe('you are all silly');
    expect(reps[0]!.context.at(-1)).toMatchObject({ text: 'you are all silly', target: true });
  });

  it('S9: a report made after a bystander deleted the account does not bring that name back', async () => {
    await start();
    const a = await joined('Alice');
    const b = await joined('Bobby');
    const c = await joined('Carla');
    await say(c.c, 'carla speaks');
    await say(a.c, 'rude words');
    const line = await chatOf(b.c, 'rude words');
    deleteAccount(db, 'Carla');
    b.c.send({ t: 'report', sid: a.sid, kind: 'rude', lineId: line.lineId });
    await b.c.next('reported');
    expect(listReports(db)[0]!.context.map((l) => l.text)).toEqual(['rude words']);
  });

  it('AU-3: a speaker who LEFT can still be reported and muted by its old sid for 5 minutes, then no_member', async () => {
    await start();
    const a = await joined('Alice');
    const b = await joined('Bobby');
    const c = await joined('Carla');
    await say(a.c, 'you are all silly');
    const line = await chatOf(b.c, 'you are all silly');
    a.c.send({ t: 'leave' });
    await b.c.next('left', (m) => (m as Extract<LiveServerMessage, { t: 'left' }>).sid === a.sid);
    now += 60_000;
    b.c.send({ t: 'report', sid: a.sid, kind: 'rude', lineId: line.lineId });
    expect(await b.c.next('reported')).toEqual({ t: 'reported', sid: a.sid });
    expect(listReports(db)[0]).toMatchObject({ kind: 'chat:rude', target: 'Alice', note: 'you are all silly' });
    b.c.send({ t: 'mute', sid: a.sid, on: true });
    expect(await b.c.next('mute_state')).toEqual({ t: 'mute_state', sid: a.sid, on: true });
    // the leaver cannot report itself through the list, and after the window the sid is gone
    now += 5 * 60_000;
    c.c.send({ t: 'report', sid: a.sid, kind: 'rude' });
    expect(await c.c.next('error')).toEqual({ t: 'error', code: 'no_member' });
  });
});

describe('7 Dec open use on the hub', () => {
  it('at most PB_WS_PER_IP sockets per IP', async () => {
    await start({ PB_WS_PER_IP: '2' });
    await connect();
    await connect();
    await expect(connect()).rejects.toThrow('429');
  });

  it('a ban, a delete and a reset public name reach the open socket at the next sweep', async () => {
    await start();
    const a = await joined('Alice');
    const b = await joined('Bobby');
    const c = await joined('Carla');
    expect(listOnline(db).map((r) => [r.username, r.space])).toEqual([['Alice', 'square'], ['Bobby', 'square'], ['Carla', 'square']]);
    setBan(db, 'Alice', 1, 'test', now);
    deleteAccount(db, 'Bobby');
    resetPublicName(db, 'Carla');
    hub.sweep();
    expect(await a.c.next('error')).toEqual({ t: 'error', code: 'unauthorized' });
    expect(await b.c.next('error')).toEqual({ t: 'error', code: 'unauthorized' });
    expect(await c.c.next('error')).toEqual({ t: 'error', code: 'no_public_name' });
    await Promise.all([a.c.closed, b.c.closed, c.c.closed]);
    await new Promise((r) => setTimeout(r, 50));
    expect(listOnline(db)).toEqual([]);
  });

  it('a socket that only pings for 30 minutes is closed as idle', async () => {
    await start();
    const a = await joined('Alice');
    for (let t = 0; t <= LIVE_IDLE_MS; t += 50_000) {
      now += 50_000;
      a.c.send({ t: 'ping' });
      await a.c.next('pong');
    }
    hub.sweep();
    expect(await a.c.next('error')).toEqual({ t: 'error', code: 'idle' });
    expect(await a.c.closed).toBe(4006);
  });
});
