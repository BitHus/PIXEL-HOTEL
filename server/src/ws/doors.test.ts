// OPEN DOORS (PB_DOORS, PLAN-NEXT-8DEC job 6) integration: real ws clients against the live hub on a random port (harness as hub.test.ts).
import { createNewPlayer, LIVE_DOORS_GAP_MS, START_LOOK, toSaveText, type LiveServerMessage } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createSession, registerAccount } from '../accounts.ts';
import { loadConfig } from '../config.ts';
import { openDb, type Db } from '../db.ts';
import { createApiServer } from '../http.ts';
import { claimPublicName, setBlock, setShare } from '../rooms.ts';
import { putSave } from '../saves.ts';
import { setTester } from '../testers.ts';

const ORIGIN = 'https://pocketbarrel.com';
const ON = { PB_WS: '1', PB_PRESENCE: '1', PB_DOORS: '1', PB_CHAT: '1' };
let now = 1_800_000_000_000;
let db: Db;
let port = 0;
let close: (() => Promise<void>) | null = null;
const look = { ...START_LOOK };

async function start(env: Record<string, string> = ON): Promise<void> {
  now = 1_800_000_000_000;
  db = openDb(':memory:');
  const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: ORIGIN, PB_WS_PER_IP: '100', PB_WS_UPGRADES_PER_MIN: '1000', ...env });
  const server = createApiServer({ config, db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
afterEach(async () => {
  await close?.();
  close = null;
});

type Doors = Extract<LiveServerMessage, { t: 'doors' }>;
interface Client {
  msgs: LiveServerMessage[];
  send: (m: unknown) => void;
  next: (t: LiveServerMessage['t'], pred?: (m: LiveServerMessage) => boolean) => Promise<LiveServerMessage>;
  closed: Promise<number>;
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
    ws.on('open', () =>
      resolve({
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

const hotelRoom = (): number => createNewPlayer(undefined, 0).rooms.find((r) => r.kind === 'hotel')!.id;
/** An account '<name>' (display name '<name> Disp', tavern '<name> Tavern') with public name '<name> Pub' and a stored cloud save. */
async function player(name: string): Promise<{ token: string; id: number }> {
  const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, now);
  if (!r.ok) throw new Error(r.error);
  setTester(db, name, true);
  claimPublicName(db, r.accountId, `${name} Pub`);
  const s = createNewPlayer(undefined, 0);
  s.player.name = `${name} Disp`;
  s.player.innName = `${name} Tavern`;
  const put = putSave(db, r.accountId, toSaveText({ ...s, playerCreated: true }, now), now, 3);
  if (!put.ok) throw new Error(put.error);
  return { token: createSession(db, r.accountId, 'ip', 30, now), id: r.accountId };
}
const door = (id: number, visibility: 'open' | 'closed' | 'listed'): void => {
  const r = setShare(db, id, { roomId: hotelRoom(), visibility }, now);
  if (!r.ok) throw new Error(r.error);
};
async function online(token: string, space: string): Promise<{ c: Client; sid: number }> {
  const c = await connect();
  c.send({ t: 'auth', token, v: 1 });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  c.send({ t: 'join', space, look });
  await c.next('space_state');
  return { c, sid: hello.you };
}
const ask = async (c: Client): Promise<Doors> => {
  now += LIVE_DOORS_GAP_MS;
  c.send({ t: 'doors' });
  return (await c.next('doors')) as Doors;
};

describe('OPEN DOORS list', () => {
  it('lists online hosts whose door is LISTED, with the people inside; never a plain open door, an offline host or yourself', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const cat = await player('Cat');
    const dot = await player('Dot');
    door(ann.id, 'listed');
    door(bob.id, 'open'); // name-only: never on the list
    door(dot.id, 'listed'); // listed but not online
    const a = await online(ann.token, 'room:ann pub');
    await online(bob.token, 'square');
    const c = await online(cat.token, 'square');
    const r = await ask(c.c);
    expect(r).toEqual({ t: 'doors', on: true, rows: [{ name: 'Ann Pub', inside: 1 }] });
    // Ann does not see her own room.
    expect((await ask(a.c)).rows).toEqual([]);
    // Cat walks in: two inside.
    c.c.send({ t: 'join', space: 'room:ann pub', look });
    await c.c.next('space_state', (m) => (m as { space: string }).space === 'room:ann pub');
    expect((await ask(c.c)).rows).toEqual([{ name: 'Ann Pub', inside: 2 }]);
  });

  it('nothing private leaks: no username, display name, tavern name, account id or sid in the answer', async () => {
    await start();
    const ann = await player('Annabel');
    const cat = await player('Catrin');
    door(ann.id, 'listed');
    const a = await online(ann.token, 'square');
    const c = await online(cat.token, 'square');
    const raw = JSON.stringify(await ask(c.c));
    expect(raw).toContain('Annabel Pub');
    for (const bad of ['"Annabel"', 'annabel"', 'Annabel Disp', 'Tavern', 'accountId', '"sid"', `"${String(ann.id)}"`, 'username']) expect(raw).not.toContain(bad);
    expect(Object.keys(JSON.parse(raw).rows[0]).sort()).toEqual(['inside', 'name']);
    expect(a.sid).toBeGreaterThan(0);
  });

  it('respects blocks and mutes both ways', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const cat = await player('Cat');
    door(ann.id, 'listed');
    const a = await online(ann.token, 'square');
    const b = await online(bob.token, 'square');
    const c = await online(cat.token, 'square');
    setBlock(db, ann.id, 'Bob', true, now);
    expect((await ask(b.c)).rows).toEqual([]);
    expect((await ask(c.c)).rows.map((x) => x.name)).toEqual(['Ann Pub']);
    // Cat mutes Ann: gone for Cat.
    c.c.send({ t: 'mute', sid: a.sid, on: true });
    await c.c.next('mute_state');
    expect((await ask(c.c)).rows).toEqual([]);
    c.c.send({ t: 'mute', sid: a.sid, on: false });
    await c.c.next('mute_state');
    // Ann mutes Cat: Ann's room is gone for Cat too.
    a.c.send({ t: 'mute', sid: c.sid, on: true });
    await a.c.next('mute_state');
    expect((await ask(c.c)).rows).toEqual([]);
  });

  it('a closed door drops off the list', async () => {
    await start();
    const ann = await player('Ann');
    const cat = await player('Cat');
    door(ann.id, 'listed');
    await online(ann.token, 'square');
    const c = await online(cat.token, 'square');
    expect((await ask(c.c)).rows).toHaveLength(1);
    door(ann.id, 'closed');
    expect((await ask(c.c)).rows).toEqual([]);
  });

  it('PB_DOORS off = on:false with no rows; a fast asker is dropped quietly', async () => {
    await start({ PB_WS: '1', PB_PRESENCE: '1' });
    const ann = await player('Ann');
    const cat = await player('Cat');
    door(ann.id, 'listed');
    await online(ann.token, 'square');
    const c = await online(cat.token, 'square');
    expect(await ask(c.c)).toEqual({ t: 'doors', on: false, rows: [] });
    const before = c.c.msgs.filter((m) => m.t === 'doors').length;
    c.c.send({ t: 'doors' }); // same clock: inside the gap
    c.c.send({ t: 'ping' });
    await c.c.next('pong');
    expect(c.c.msgs.filter((m) => m.t === 'doors').length).toBe(before);
  });

  it('a watcher may not ask (closes), an unauthenticated socket is refused', async () => {
    await start({ ...ON, PB_WATCH: '1' });
    const w = await connect();
    w.send({ t: 'watch', space: 'square', v: 1 });
    await w.next('hello');
    w.send({ t: 'doors' });
    expect(((await w.next('error')) as { code: string }).code).toBe('bad_message');
    expect(await w.closed).toBe(4002);
    const u = await connect();
    u.send({ t: 'doors' });
    expect(((await u.next('error')) as { code: string }).code).toBe('unauthorized');
  });
});
