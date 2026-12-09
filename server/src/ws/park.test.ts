// L2e S2 TOWN PARK ONLINE integration: the park as a live space (PB_PARK) against the live hub on a random port (harness copied from watch.test.ts).
import { LIVE_FIXED_SEAT_UID, liveSpaceDef, START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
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

async function joined(name: string, space: 'hotel' | 'square' | 'park' = 'hotel'): Promise<{ c: Client; sid: number }> {
  const token = await account(name);
  const c = await connect();
  c.send({ t: 'auth', token, v: 1 });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  c.send({ t: 'join', space, look });
  await c.next('space_state');
  return { c, sid: hello.you };
}

const errorOf = async (c: Client): Promise<string> => ((await c.next('error')) as Extract<LiveServerMessage, { t: 'error' }>).code;

const PARK_ON = { PB_WS: '1', PB_PRESENCE: '1', PB_PARK: '1' };
const park = liveSpaceDef('park')!;

describe('the town park as a live space (PB_PARK)', () => {
  it('PB_PARK off: a join of the park is refused (the socket stays and the square still works), a park watch closes', async () => {
    await start({ PB_WS: '1', PB_PRESENCE: '1', PB_WATCH: '1' });
    const token = await account('anna');
    const c = await connect();
    c.send({ t: 'auth', token, v: 1 });
    await c.next('hello');
    c.send({ t: 'join', space: 'park', look });
    expect(await errorOf(c)).toBe('space_closed');
    c.send({ t: 'join', space: 'square', look });
    await c.next('space_state');
    expect(hub.spaceSize('park')).toBe(0);
    const w = await connect();
    w.send({ t: 'watch', space: 'park', v: 1 });
    expect(await errorOf(w)).toBe('space_closed');
    expect(await w.closed).toBe(4005);
  });

  it('two members meet in the park: arrival by the gate, walks on the lakeside grid, water refused to the shore', async () => {
    await start(PARK_ON);
    const a = await joined('anna', 'park');
    const b = await joined('bob', 'park');
    const state = b.c.msgs.find((m) => m.t === 'space_state') as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(state.space).toBe('park');
    expect(state.members.map((m) => m.sid).sort()).toEqual([a.sid, b.sid].sort());
    expect(state.members[0]!.path[0]).toEqual(park.arrival);
    // A walk into the pond ends on a free cell by the water (the server's own grid), and the other member gets the same path.
    a.c.send({ t: 'walk', x: 12 * 32, y: 4 * 32 });
    const p = (await b.c.next('avatar_path', (m) => m.t === 'avatar_path' && m.sid === a.sid)) as Extract<LiveServerMessage, { t: 'avatar_path' }>;
    const end = p.path[p.path.length - 1]!;
    expect(end).not.toEqual({ x: 12 * 32, y: 4 * 32 });
    // Off the map = bad_path.
    a.c.send({ t: 'walk', x: park.room.w + 50, y: 10 });
    expect(await errorOf(a.c)).toBe('bad_path');
  });

  it('a bench seat: sit by index, held for others (seat_taken), the walk off starts at the seat', async () => {
    await start(PARK_ON);
    const a = await joined('anna', 'park');
    const b = await joined('bob', 'park');
    a.c.send({ t: 'sit', uid: LIVE_FIXED_SEAT_UID, index: 3 });
    const sat = (await b.c.next('sat', (m) => m.t === 'sat' && m.sid === a.sid)) as Extract<LiveServerMessage, { t: 'sat' }>;
    const seat = park.seats![3]!;
    expect(sat).toMatchObject({ uid: LIVE_FIXED_SEAT_UID, index: 3, x: seat.x, y: seat.y, facing: seat.facing });
    b.c.send({ t: 'sit', uid: LIVE_FIXED_SEAT_UID, index: 3 });
    expect(await errorOf(b.c)).toBe('seat_taken');
    b.c.send({ t: 'sit', uid: 7, index: 0 });
    expect(await errorOf(b.c)).toBe('no_seat');
    b.c.send({ t: 'sit', uid: LIVE_FIXED_SEAT_UID, index: 12 });
    expect(await errorOf(b.c)).toBe('no_seat');
    // Anna arrives on the seat, then walks off: the path starts on the seat and steps through its stand point.
    now += 60_000;
    a.c.send({ t: 'walk', x: park.arrival.x, y: park.arrival.y });
    const p = (await b.c.next('avatar_path', (m) => m.t === 'avatar_path' && m.sid === a.sid && m.path[0]!.x === seat.x)) as Extract<LiveServerMessage, { t: 'avatar_path' }>;
    expect(p.path[0]).toEqual({ x: seat.x, y: seat.y });
    expect(p.path[1]).toEqual(seat.stand);
    // The seat is free again.
    b.c.send({ t: 'sit', uid: LIVE_FIXED_SEAT_UID, index: 3 });
    await a.c.next('sat', (m) => m.t === 'sat' && m.sid === b.sid);
  });

  it('chat, mute and the player card work as in the square', async () => {
    await start({ ...PARK_ON, PB_CHAT: '1' });
    const a = await joined('anna', 'park');
    const b = await joined('bob', 'park');
    a.c.send({ t: 'chat', text: 'nice ducks' });
    const line = (await b.c.next('chat')) as Extract<LiveServerMessage, { t: 'chat' }>;
    expect(line).toMatchObject({ sid: a.sid, name: 'anna Pub', text: 'nice ducks' });
    b.c.send({ t: 'profile', sid: a.sid });
    const prof = (await b.c.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>;
    expect(prof.profile.name).toBe('anna Pub');
    b.c.send({ t: 'mute', sid: a.sid, on: true });
    await b.c.next('mute_state');
    now += 5_000;
    a.c.send({ t: 'chat', text: 'still here' });
    await new Promise((r) => setTimeout(r, 150));
    expect(b.c.msgs.some((m) => m.t === 'chat' && m.text === 'still here')).toBe(false);
    // Someone on the square never hears the park.
    const s = await joined('cara', 'square');
    now += 5_000;
    a.c.send({ t: 'chat', text: 'only the park' });
    await new Promise((r) => setTimeout(r, 150));
    expect(s.c.msgs.some((m) => m.t === 'chat')).toBe(false);
  });

  it('a watcher sees the park without names and acts on nothing; PB_PARK off empties the park, the square stays', async () => {
    await start({ ...PARK_ON, PB_WATCH: '1' });
    const a = await joined('anna', 'park');
    const sq = await joined('bob', 'square');
    const w = await connect();
    w.send({ t: 'watch', space: 'park', v: 1 });
    await w.next('hello');
    const st = (await w.next('space_state')) as Extract<LiveServerMessage, { t: 'space_state' }>;
    expect(st.space).toBe('park');
    expect(st.members.map((m) => [m.sid, m.name])).toEqual([[a.sid, '']]);
    expect(hub.watchers('park')).toBe(1);
    setFlag(db, 'PB_PARK', false, 'test', now);
    hub.sweep();
    expect(await errorOf(a.c)).toBe('space_closed');
    expect(await errorOf(w)).toBe('space_closed');
    expect(hub.spaceSize('park')).toBe(0);
    expect(hub.spaceSize('square')).toBe(1);
    expect(sq.c.msgs.some((m) => m.t === 'error')).toBe(false);
  });
});
