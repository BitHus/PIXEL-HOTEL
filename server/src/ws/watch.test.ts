// WATCH THE SQUARE (owner L20) integration: read-only watchers against the live hub on a random port (harness copied from hub.test.ts).
import { START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createSession, registerAccount } from '../accounts.ts';
import { loadConfig } from '../config.ts';
import { openDb, type Db } from '../db.ts';
import { setFlag } from '../flags.ts';
import { createApiServer, liveHubOf } from '../http.ts';
import { claimPublicName } from '../rooms.ts';
import { setTester } from '../testers.ts';
import type { LiveHub } from './hub.ts';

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

// ---------- WATCH THE SQUARE (owner L20): read-only watchers ----------
const WATCH_ON = { PB_WS: '1', PB_PRESENCE: '1', PB_WATCH: '1' };

async function watcher(space: 'square' | 'hotel' = 'square'): Promise<{ c: Client; sid: number }> {
  const c = await connect();
  c.send({ t: 'watch', space, v: 1 });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  expect(hello.watch).toBe(true);
  await c.next('space_state');
  return { c, sid: hello.you };
}

describe('watch the square (read-only, no account)', () => {
  it('PB_WATCH off: a watch is refused and the socket closes', async () => {
    await start();
    const c = await connect();
    c.send({ t: 'watch', space: 'square', v: 1 });
    expect(await errorOf(c)).toBe('space_closed');
    expect(await c.closed).toBe(4005);
  });

  it('a watcher sees members walk, but no names, no chat and nobody sees the watcher', async () => {
    await start({ ...WATCH_ON, PB_CHAT: '1' });
    const a = await joined('anna', 'square');
    const w = await watcher('square');
    const state = w.c.msgs.find((m) => m.t === 'space_state') as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(state.members.map((m) => m.sid)).toEqual([a.sid]);
    expect(state.members[0]!.name).toBe('');
    expect(hub.spaceSize('square')).toBe(1);
    expect(hub.watchers('square')).toBe(1);
    // A second member joins: the watcher hears it without the name; the member never hears of the watcher.
    const b = await joined('bob', 'square');
    const j = (await w.c.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(j.member.sid).toBe(b.sid);
    expect(j.member.name).toBe('');
    const bState = b.c.msgs.find((m) => m.t === 'space_state') as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(bState.members.map((m) => m.sid).sort()).toEqual([a.sid, b.sid].sort());
    a.c.send({ t: 'walk', x: 600, y: 500 });
    const path = (await w.c.next('avatar_path')) as Extract<LiveServerMessage, { t: 'avatar_path' }>;
    expect(path.sid).toBe(a.sid);
    a.c.send({ t: 'chat', text: 'hello square' });
    await b.c.next('chat');
    await new Promise((r) => setTimeout(r, 100));
    expect(w.c.msgs.some((m) => m.t === 'chat')).toBe(false);
    expect(JSON.stringify(w.c.msgs)).not.toContain('Pub');
    expect(a.c.msgs.some((m) => m.t === 'joined' && m.member.sid === w.sid)).toBe(false);
  });

  it('a watcher cannot act: walk, join, chat, emote or profile closes it', async () => {
    await start(WATCH_ON);
    for (const msg of [{ t: 'walk', x: 1, y: 1 }, { t: 'join', space: 'square', look }, { t: 'chat', text: 'hi' }, { t: 'emote', id: 'wave' }, { t: 'profile', sid: 1 }, { t: 'auth', token: 'x', v: 1 }]) {
      const w = await watcher();
      w.c.send(msg);
      expect(await errorOf(w.c)).toBe('bad_message');
      expect(await w.c.closed).toBe(4002);
    }
    expect(hub.spaceSize('square')).toBe(0);
  });

  it('caps: per IP and on the whole server', async () => {
    await start({ ...WATCH_ON, PB_WATCH_PER_IP: '2', PB_WATCH_MAX: '3' });
    await watcher();
    await watcher('hotel');
    const third = await connect();
    third.send({ t: 'watch', space: 'square', v: 1 });
    expect(await errorOf(third)).toBe('server_full');
    await third.closed;
    // Members are never counted against the watch caps.
    await joined('anna', 'square');
  });

  it('a whole-server cap holds too', async () => {
    await start({ ...WATCH_ON, PB_WATCH_PER_IP: '10', PB_WATCH_MAX: '1' });
    await watcher();
    const second = await connect();
    second.send({ t: 'watch', space: 'square', v: 1 });
    expect(await errorOf(second)).toBe('server_full');
  });

  it('a space change is allowed once per gap; the switch off and idle close watchers', async () => {
    await start(WATCH_ON);
    const w = await watcher('square');
    now += 2_500;
    w.c.send({ t: 'watch', space: 'hotel', v: 1 });
    const s = (await w.c.next('space_state', (m) => m.t === 'space_state' && m.space === 'hotel')) as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(s.space).toBe('hotel');
    expect(hub.watchers('hotel')).toBe(1);
    expect(hub.watchers('square')).toBe(0);
    // Idle: no watch message for 15 minutes (pings keep the socket, not the watch).
    now += 15 * 60_000 + 1;
    w.c.send({ t: 'ping' });
    await w.c.next('pong');
    hub.sweep();
    expect(await errorOf(w.c)).toBe('idle');
    const w2 = await watcher();
    setFlag(db, 'PB_WATCH', false, 'test', now);
    hub.sweep();
    expect(await errorOf(w2.c)).toBe('space_closed');
  });

  it('a watcher never asks for a room', async () => {
    await start(WATCH_ON);
    const c = await connect();
    c.send({ t: 'watch', space: 'room:anna pub', v: 1 });
    expect(await errorOf(c)).toBe('bad_message');
  });
});
