// OPEN DOORS (PB_DOORS, PLAN-NEXT-8DEC job 6) integration: real ws clients against the live hub on a random port (harness as hub.test.ts).
import { createNewPlayer, LIVE_DOORS_GAP_MS, LIVE_REPORT_LEFT_MS, liveRoomId, START_LOOK, toSaveText, type LiveServerMessage } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createSession, registerAccount } from '../accounts.ts';
import { closeRooms, setBan } from '../admin.ts';
import { loadConfig } from '../config.ts';
import { openDb, type Db } from '../db.ts';
import { createApiServer, liveHubOf } from '../http.ts';
import { listReports } from '../moderation.ts';
import { claimPublicName, setBlockByPublicName, setShare } from '../rooms.ts';
import { putSave } from '../saves.ts';
import { setTester } from '../testers.ts';
import type { LiveHub } from './hub.ts';

const ORIGIN = 'https://pocketbarrel.com';
const ON = { PB_WS: '1', PB_PRESENCE: '1', PB_DOORS: '1', PB_CHAT: '1' };
let now = 1_800_000_000_000;
let db: Db;
let port = 0;
let hub: LiveHub;
let close: (() => Promise<void>) | null = null;
const look = { ...START_LOOK };

async function start(env: Record<string, string> = ON): Promise<void> {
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

type Doors = Extract<LiveServerMessage, { t: 'doors' }>;
interface Client {
  ws: WebSocket;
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
    setBlockByPublicName(db, ann.id, 'Bob Pub', true, now);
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

describe('a banned host', () => {
  it('visitors are put out at the next sweep and nobody comes in', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    door(ann.id, 'open');
    const b = await online(bob.token, liveRoomId('Ann Pub')!);
    setBan(db, 'Ann', 1, 'test', now);
    hub.sweep();
    expect(await b.c.next('error')).toEqual({ t: 'error', code: 'door_closed' });
    now += 10_000;
    b.c.send({ t: 'join', space: liveRoomId('Ann Pub'), look });
    expect(await b.c.next('error')).toMatchObject({ t: 'error', code: 'no_space' });
  });
});

describe('an admin closes the rooms', () => {
  it('visitors are out at the next sweep, the host stays in the own room', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    door(ann.id, 'open');
    const room = liveRoomId('Ann Pub')!;
    await online(ann.token, room);
    const b = await online(bob.token, room);
    closeRooms(db, 'Ann', 1, now);
    hub.sweep();
    expect(await b.c.next('error')).toEqual({ t: 'error', code: 'door_closed' });
    expect(hub.spaceSize(room)).toBe(1);
  });
});

describe('no chat in a room while its host is away', () => {
  it('refused before the host comes and after it goes, open while it is there; the square is as before', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const cat = await player('Cat');
    door(ann.id, 'open');
    const room = liveRoomId('Ann Pub')!;
    const b = await online(bob.token, room);
    const c = await online(cat.token, room);
    const say = async (text: string): Promise<LiveServerMessage> => {
      now += 5_000;
      b.c.send({ t: 'chat', text });
      return Promise.race([c.c.next('chat', (m) => m.t === 'chat' && m.text === text), b.c.next('chat_refused')]);
    };
    expect(await say('anybody home')).toEqual({ t: 'chat_refused', reason: 'host_away' });
    const a = await online(ann.token, room);
    expect(await say('hello there')).toMatchObject({ t: 'chat', text: 'hello there' });
    b.c.send({ t: 'emote', id: 'wave' });
    a.c.send({ t: 'leave' });
    await b.c.next('left', (m) => m.t === 'left' && m.sid === a.sid);
    expect(await say('and now we are alone')).toEqual({ t: 'chat_refused', reason: 'host_away' });
    for (const x of [b, c]) {
      x.c.send({ t: 'join', space: 'square', look });
      await x.c.next('space_state', (m) => m.t === 'space_state' && m.space === 'square');
    }
    expect(await say('nice square')).toMatchObject({ t: 'chat', text: 'nice square' });
  });
});

describe('S12: a refused socket', () => {
  it('that does not close back can do nothing any more: no join, no chat, not on the doors list', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    door(ann.id, 'listed');
    const a = await online(ann.token, 'square');
    const b = await online(bob.token, 'square');
    a.c.ws.pause(); // reads nothing, so it never answers the close
    db.prepare('DELETE FROM sessions WHERE account_id = ?').run(ann.id);
    hub.sweep();
    await b.c.next('left', (m) => m.t === 'left' && m.sid === a.sid);
    expect(hub.sockets).toBe(2); // still there
    a.c.send({ t: 'join', space: 'square', look });
    a.c.send({ t: 'chat', text: 'still here' });
    await new Promise((r) => setTimeout(r, 150));
    expect(hub.spaceSize('square')).toBe(1);
    expect((await ask(b.c)).rows).toEqual([]);
    expect(b.c.msgs.filter((m) => m.t === 'joined' || m.t === 'chat')).toEqual([]);
    a.c.ws.terminate();
  });
});

describe('a closed door never stops a report', () => {
  const roomOf = (name: string): string => liveRoomId(`${name} Pub`)!;
  const reported = async (c: Client, sid: number, lineId?: number): Promise<LiveServerMessage> => {
    c.send({ t: 'report', sid, kind: 'rude', ...(lineId === undefined ? {} : { lineId }) });
    return Promise.race([c.next('reported'), c.next('error', (m) => m.t === 'error' && m.code !== 'door_closed')]);
  };
  for (const how of ['closes the door', 'sends the visitor out'] as const) {
    it(`the host ${how}: the visitor still reports and mutes the host, with the lines, also from the next space`, async () => {
      await start();
      const ann = await player('Ann');
      const bob = await player('Bob');
      door(ann.id, 'open');
      const a = await online(ann.token, roomOf('Ann'));
      const b = await online(bob.token, roomOf('Ann'));
      a.c.send({ t: 'chat', text: 'you are all silly' });
      const line = (await b.c.next('chat')) as Extract<LiveServerMessage, { t: 'chat' }>;
      if (how === 'closes the door') door(ann.id, 'closed');
      else setBlockByPublicName(db, ann.id, 'Bob Pub', true, now);
      hub.checkRooms();
      await b.c.next('error', (m) => m.t === 'error' && m.code === 'door_closed');
      a.c.send({ t: 'leave' }); // the host goes too: the room is empty and dropped
      now += 60_000;
      expect(await reported(b.c, a.sid, line.lineId)).toEqual({ t: 'reported', sid: a.sid });
      expect(listReports(db)[0]).toMatchObject({ space: roomOf('Ann'), reporter: 'Bob', target: 'Ann', note: 'you are all silly' });
      expect(listReports(db)[0]!.context.map((l) => l.text)).toEqual(['you are all silly']);
      b.c.send({ t: 'join', space: 'square', look });
      await b.c.next('space_state');
      expect(await reported(b.c, a.sid)).toEqual({ t: 'reported', sid: a.sid });
      b.c.send({ t: 'mute', sid: a.sid, on: true });
      expect(await b.c.next('mute_state')).toEqual({ t: 'mute_state', sid: a.sid, on: true });
    });
  }
  it('both walk on to the same square: a room line still brings its own text and room, a line of someone else brings none', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const cat = await player('Cat');
    door(ann.id, 'open');
    const a = await online(ann.token, roomOf('Ann'));
    const b = await online(bob.token, roomOf('Ann'));
    const c = await online(cat.token, roomOf('Ann'));
    const heard = async (from: Client, text: string) => {
      from.send({ t: 'chat', text });
      return ((await b.c.next('chat', (m) => m.t === 'chat' && m.text === text)) as Extract<LiveServerMessage, { t: 'chat' }>).lineId;
    };
    const rude = await heard(a.c, 'you are all silly');
    const other = await heard(c.c, 'lovely room');
    now += 10_000;
    for (const x of [a, c, b]) {
      x.c.send({ t: 'join', space: 'square', look });
      await x.c.next('space_state', (m) => m.t === 'space_state' && m.space === 'square');
    }
    await heard(a.c, 'nice weather');
    expect(await reported(b.c, a.sid, other)).toEqual({ t: 'reported', sid: a.sid });
    expect(listReports(db)[0]).toMatchObject({ space: 'square', target: 'Ann', note: '' });
    db.prepare('DELETE FROM reports').run();
    expect(await reported(b.c, a.sid, rude)).toEqual({ t: 'reported', sid: a.sid });
    expect(listReports(db)[0]).toMatchObject({ space: roomOf('Ann'), reporter: 'Bob', target: 'Ann', note: 'you are all silly' });
    expect(listReports(db)[0]!.context.map((l) => l.text)).toEqual(['you are all silly', 'lovely room']);
  });
  it('only who was in the room with them, and only for 5 minutes', async () => {
    await start();
    const ann = await player('Ann');
    const bob = await player('Bob');
    const cat = await player('Cat');
    door(ann.id, 'open');
    const a = await online(ann.token, roomOf('Ann'));
    const b = await online(bob.token, roomOf('Ann'));
    const c = await online(cat.token, 'square');
    door(ann.id, 'closed');
    hub.checkRooms();
    await b.c.next('error');
    expect(await reported(c.c, a.sid)).toEqual({ t: 'error', code: 'no_member' });
    expect(await reported(b.c, c.sid)).toEqual({ t: 'error', code: 'not_in_space' });
    now += LIVE_REPORT_LEFT_MS + 1;
    expect(await reported(b.c, a.sid)).toEqual({ t: 'error', code: 'not_in_space' });
    expect(listReports(db)).toEqual([]);
  });
});
