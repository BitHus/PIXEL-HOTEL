// NEWCOMERS VISIBLE (owner 17 Dec, PB_NEWCOMERS) integration: watchers who send a look are seen as nameless newcomers (harness copied from watch.test.ts).
import { LIVE_NEWCOMER_SPACE_MAX, START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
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

// ---------- NEWCOMERS VISIBLE (owner 17 Dec) ----------
const NEW_ON = { ...WATCH_ON, PB_NEWCOMERS: '1' };

async function newcomer(space: 'square' | 'hotel' | 'park' = 'square', withLook: unknown = look): Promise<{ c: Client; sid: number; hello: Extract<LiveServerMessage, { t: 'hello' }> }> {
  const c = await connect();
  c.send({ t: 'watch', space, v: 1, look: withLook });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  await c.next('space_state');
  return { c, sid: hello.you, hello };
}
const stateOf = (c: Client): Extract<LiveServerMessage, { t: 'space_state' }> =>
  [...c.msgs].reverse().find((m) => m.t === 'space_state') as Extract<LiveServerMessage, { t: 'space_state' }>;
const quiet = (): Promise<void> => new Promise((r) => setTimeout(r, 120));

describe('newcomers visible (no account, seen without a name)', () => {
  it('flag off (PB_NEWCOMERS): a watch with a look stays a plain, invisible watcher; a walk still closes it', async () => {
    await start(WATCH_ON);
    const a = await joined('anna', 'square');
    const n = await newcomer();
    expect(n.hello.newcomer).toBeUndefined();
    expect(hub.newcomers('square')).toBe(0);
    expect(stateOf(n.c).members.map((m) => m.sid)).toEqual([a.sid]);
    await quiet();
    expect(a.c.msgs.some((m) => m.t === 'joined' && m.member.sid === n.sid)).toBe(false);
    n.c.send({ t: 'walk', x: 600, y: 500 });
    expect(await errorOf(n.c)).toBe('bad_message');
  });

  it('flag on: members and other watchers see the newcomer with its look, no name, labelled newcomer; it walks and sits', async () => {
    await start({ ...NEW_ON, PB_CHAT: '1' });
    const a = await joined('anna', 'square');
    const w = await watcher('square');
    const n = await newcomer();
    expect(n.hello.newcomer).toBe(true);
    expect(hub.newcomers('square')).toBe(1);
    expect(hub.spaceSize('square')).toBe(2);
    const j = (await a.c.next('joined', (m) => m.t === 'joined' && m.member.sid === n.sid)) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(j.member).toMatchObject({ name: '', newcomer: true, look: { top: look.top, bottoms: look.bottoms } });
    const wj = (await w.c.next('joined', (m) => m.t === 'joined' && m.member.sid === n.sid)) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(wj.member.newcomer).toBe(true);
    // The newcomer itself sees the member (no name) and itself.
    const own = stateOf(n.c);
    expect(own.members.map((m) => m.sid).sort()).toEqual([a.sid, n.sid].sort());
    expect(own.members.every((m) => m.name === '')).toBe(true);
    // It walks: the member sees the path.
    n.c.send({ t: 'walk', x: 600, y: 500 });
    const p = (await a.c.next('avatar_path', (m) => m.t === 'avatar_path' && m.sid === n.sid)) as Extract<LiveServerMessage, { t: 'avatar_path' }>;
    expect(p.path.length).toBeGreaterThan(0);
    // A walk off the map is dropped quietly (no error: a watcher client stops on one), the socket stays.
    n.c.send({ t: 'walk', x: 99_999, y: 99_999 });
    n.c.send({ t: 'ping' });
    await n.c.next('pong');
    expect(n.c.msgs.some((m) => m.t === 'error')).toBe(false);
    // Chat of the member never reaches the newcomer; the newcomer can never chat, emote, ask a profile or the doors.
    a.c.send({ t: 'chat', text: 'hello square' });
    await a.c.next('chat');
    await quiet();
    expect(n.c.msgs.some((m) => m.t === 'chat')).toBe(false);
    expect(JSON.stringify(n.c.msgs)).not.toContain('Pub');
    // A member cannot open its card, mute or report it (no account behind it).
    a.c.send({ t: 'profile', sid: n.sid });
    expect(await errorOf(a.c)).toBe('no_member');
    n.c.send({ t: 'chat', text: 'hi' });
    expect(await errorOf(n.c)).toBe('bad_message');
    expect(await n.c.closed).toBe(4002);
    const left = (await a.c.next('left', (m) => m.t === 'left' && m.sid === n.sid)) as Extract<LiveServerMessage, { t: 'left' }>;
    expect(left.sid).toBe(n.sid);
    expect(hub.newcomers('square')).toBe(0);
  });

  it('a newcomer cannot emote, join, ask a profile, doors or auth: each closes it', async () => {
    await start(NEW_ON);
    for (const msg of [{ t: 'emote', id: 'wave' }, { t: 'join', space: 'square', look }, { t: 'profile', sid: 1 }, { t: 'doors' }, { t: 'mute', sid: 1, on: true }, { t: 'auth', token: 'x', v: 1 }]) {
      const n = await newcomer();
      n.c.send(msg);
      expect(await errorOf(n.c)).toBe('bad_message');
      expect(await n.c.closed).toBe(4002);
    }
    await quiet();
    expect(hub.newcomers('square')).toBe(0);
  });

  it('a bad look is dropped: the socket watches unseen; a look of unknown clothing never gets in', async () => {
    await start(NEW_ON);
    const n = await newcomer('square', { ...look, top: 'not_a_real_top' });
    expect(n.hello.newcomer).toBeUndefined();
    expect(hub.newcomers('square')).toBe(0);
    expect(hub.watchers('square')).toBe(1);
  });

  it('caps: per space, per IP and on the server; account players keep every place', async () => {
    await start({ ...NEW_ON, PB_WATCH_PER_IP: '50', PB_WATCH_MAX: '50', PB_NEWCOMER_PER_IP: '2', PB_NEWCOMER_MAX: '3' });
    await newcomer('square');
    await newcomer('hotel');
    // A third from the same IP still watches, but is not seen.
    const third = await newcomer('square');
    expect(third.hello.newcomer).toBe(true);
    expect(stateOf(third.c).members.some((m) => m.sid === third.sid)).toBe(false);
    expect(hub.newcomers('square') + hub.newcomers('hotel')).toBe(2);
    third.c.send({ t: 'walk', x: 600, y: 500 }); // not standing anywhere: dropped quietly
    third.c.send({ t: 'ping' });
    await third.c.next('pong');
    expect(third.c.msgs.some((m) => m.t === 'error')).toBe(false);
    // Account players are never counted against newcomer caps (and newcomers never against theirs).
    await joined('anna', 'square');
    expect(hub.spaceSize('square')).toBe(2);
  });

  it('server cap holds across IPs (PB_NEWCOMER_MAX)', async () => {
    await start({ ...NEW_ON, PB_WATCH_PER_IP: '50', PB_NEWCOMER_PER_IP: '50', PB_NEWCOMER_MAX: '1' });
    await newcomer('square');
    const second = await newcomer('square');
    expect(stateOf(second.c).members.some((m) => m.sid === second.sid)).toBe(false);
    expect(hub.newcomers('square')).toBe(1);
  });

  it('a space change moves the newcomer; switching PB_NEWCOMERS off makes it unseen at once, still watching', async () => {
    await start(NEW_ON);
    const a = await joined('anna', 'square');
    const n = await newcomer('square');
    await a.c.next('joined', (m) => m.t === 'joined' && m.member.sid === n.sid);
    now += 2_500;
    n.c.send({ t: 'watch', space: 'hotel', v: 1, look });
    await n.c.next('space_state', (m) => m.t === 'space_state' && m.space === 'hotel');
    await a.c.next('left', (m) => m.t === 'left' && m.sid === n.sid);
    expect(hub.newcomers('square')).toBe(0);
    expect(hub.newcomers('hotel')).toBe(1);
    setFlag(db, 'PB_NEWCOMERS', false, 'test', now);
    hub.sweep();
    expect(hub.newcomers('hotel')).toBe(0);
    expect(hub.watchers('hotel')).toBe(1);
    // A walk that crossed the switch is dropped quietly (no close).
    n.c.send({ t: 'walk', x: 600, y: 500 });
    n.c.send({ t: 'ping' });
    await n.c.next('pong');
    expect(n.c.msgs.some((m) => m.t === 'error')).toBe(false);
  });

  it('walking up to the door does not shut the newcomer out of the next place; two changes within the gap still do', async () => {
    await start(NEW_ON);
    const n = await newcomer('square');
    now += 2_500;
    n.c.send({ t: 'walk', x: 600, y: 500 });
    await n.c.next('avatar_path', (m) => m.t === 'avatar_path' && m.sid === n.sid).catch(() => null);
    now += 100;
    n.c.send({ t: 'watch', space: 'hotel', v: 1, look });
    await n.c.next('space_state', (m) => m.t === 'space_state' && m.space === 'hotel');
    expect([hub.newcomers('square'), hub.newcomers('hotel')]).toEqual([0, 1]);
    now += 100;
    n.c.send({ t: 'watch', space: 'square', v: 1, look });
    n.c.send({ t: 'ping' });
    await n.c.next('pong');
    expect(hub.newcomers('hotel')).toBe(1);
  });

  it('newcomers have their own place cap per space, apart from account players', async () => {
    await start({ ...NEW_ON, PB_WATCH_PER_IP: '50', PB_WATCH_MAX: '50', PB_NEWCOMER_PER_IP: '50', PB_NEWCOMER_MAX: '50' });
    for (let i = 0; i < LIVE_NEWCOMER_SPACE_MAX; i++) await newcomer('square');
    const extra = await newcomer('square');
    expect(stateOf(extra.c).members.some((m) => m.sid === extra.sid)).toBe(false);
    expect(hub.newcomers('square')).toBe(LIVE_NEWCOMER_SPACE_MAX);
    await joined('anna', 'square');
    expect(hub.spaceSize('square')).toBe(LIVE_NEWCOMER_SPACE_MAX + 1);
  });

  it('nothing is written to the database for a newcomer', async () => {
    await start(NEW_ON);
    const before = (db.prepare('SELECT COUNT(*) AS n FROM live_online').get() as { n: number }).n;
    await newcomer('square');
    expect((db.prepare('SELECT COUNT(*) AS n FROM live_online').get() as { n: number }).n).toBe(before);
  });
});
