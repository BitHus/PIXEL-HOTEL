import { createNewPlayer, LIVE_PROFILES_PER_MIN, START_LOOK, toSaveText, type LiveServerMessage } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createSession, registerAccount } from '../accounts.ts';
import { loadConfig } from '../config.ts';
import { openDb, type Db } from '../db.ts';
import { createApiServer } from '../http.ts';
import { claimPublicName, setShare } from '../rooms.ts';
import { putSave } from '../saves.ts';
import { setTester } from '../testers.ts';

const ORIGIN = 'https://pocketbarrel.com';
let now = 1_800_000_000_000;
let db: Db;
let port = 0;
let close: (() => Promise<void>) | null = null;

async function start(): Promise<void> {
  db = openDb(':memory:');
  const config = loadConfig({ PB_WS: '1', PB_PRESENCE: '1', PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: ORIGIN, PB_WS_PER_IP: '100', PB_WS_UPGRADES_PER_MIN: '1000' });
  const server = createApiServer({ config, db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
afterEach(async () => {
  await close?.();
  close = null;
});

/** A tester with public name '<name> Pub'; `save` = a stored cloud save with private things in it. */
async function player(name: string, save: boolean, extra: Record<string, unknown> = {}): Promise<{ token: string; id: number }> {
  const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, now);
  if (!r.ok) throw new Error(r.error);
  setTester(db, name, true);
  claimPublicName(db, r.accountId, `${name} Pub`);
  if (save) {
    const s = createNewPlayer(undefined, 0);
    const st = { ...s, playerCreated: true, player: { ...s.player, name: 'Secret Display', innName: 'Hidden Inn', wallet: { gold: 0, gems: 424_242 }, mineDeepest: 5, wardrobe: { ...s.player.wardrobe, jerkin: 1 }, ...extra }, tavern: { ...s.tavern, renown: 1600 } };
    const put = putSave(db, r.accountId, toSaveText(st, now), now, 3);
    if (!put.ok) throw new Error(put.error);
  }
  return { token: createSession(db, r.accountId, 'ip', 30, now), id: r.accountId };
}

interface Client {
  msgs: LiveServerMessage[];
  send: (m: unknown) => void;
  next: (t: LiveServerMessage['t']) => Promise<LiveServerMessage>;
}

function connect(): Promise<Client> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: ORIGIN });
    const msgs: LiveServerMessage[] = [];
    let seen = 0;
    const waiters: { t: string; res: (m: LiveServerMessage) => void }[] = [];
    ws.on('message', (d) => {
      const m = JSON.parse(d.toString()) as LiveServerMessage;
      msgs.push(m);
      const w = waiters.find((x) => x.t === m.t);
      if (w) {
        waiters.splice(waiters.indexOf(w), 1);
        seen = msgs.length;
        w.res(m);
      }
    });
    ws.on('error', reject);
    ws.on('open', () =>
      resolve({
        msgs,
        send: (m) => ws.send(JSON.stringify(m)),
        next: (t) => {
          const i = msgs.slice(seen).findIndex((m) => m.t === t);
          if (i >= 0) {
            seen += i + 1;
            return Promise.resolve(msgs[seen - 1]!);
          }
          return new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error(`no ${t}; got ${JSON.stringify(msgs)}`)), 3000);
            waiters.push({ t, res: (m) => { clearTimeout(timer); res(m); } });
          });
        },
      }),
    );
  });
}

async function inSpace(token: string, space: string): Promise<{ c: Client; sid: number }> {
  const c = await connect();
  c.send({ t: 'auth', token, v: 1 });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  c.send({ t: 'join', space, look: { ...START_LOOK, top: 'jerkin' } });
  await c.next('space_state');
  return { c, sid: hello.you };
}

const errorOf = async (c: Client): Promise<string> => ((await c.next('error')) as Extract<LiveServerMessage, { t: 'error' }>).code;

describe('F8 player card: { t: profile, sid }', () => {
  it('answers a whitelisted public profile of a member in the same space: no username, display name, tavern name or gems', async () => {
    await start();
    const ann = await player('Annuser', true);
    const bob = await player('Bobuser', false);
    const a = await inSpace(ann.token, 'square');
    const b = await inSpace(bob.token, 'square');
    b.c.send({ t: 'profile', sid: a.sid });
    const m = (await b.c.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>;
    expect(m.sid).toBe(a.sid);
    expect(m.profile.name).toBe('Annuser Pub');
    expect(m.profile.look.top).toBe('jerkin'); // the live look
    expect(m.profile.renownRank).toBe(3);
    expect(m.profile.achievements).toContainEqual({ kind: 'mine', depth: 5 });
    expect(m.profile.room).toBe(false); // door closed
    const json = JSON.stringify(m);
    for (const secret of ['Annuser"', 'annuser"', 'Secret Display', 'Hidden Inn', '424242', 'wallet', 'gems', 'accountId', 'username']) expect(json).not.toContain(secret);
    expect(Object.keys(m.profile).sort()).toEqual(['achievements', 'look', 'name', 'renownRank', 'room', 'title']);
    expect(m.profile.title).toBe('delver'); // D24: mine depth 5 (titles.json, derived from the save)
    // A member without a cloud save: name and look only.
    a.c.send({ t: 'profile', sid: b.sid });
    const n = (await a.c.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>;
    expect(n.profile).toMatchObject({ name: 'Bobuser Pub', renownRank: 0, achievements: [], room: false });
  });

  it('room is true when the suite door is open for the viewer', async () => {
    await start();
    const ann = await player('Annuser', true);
    const bob = await player('Bobuser', false);
    const hotelRoom = createNewPlayer(undefined, 0).rooms.find((r) => r.kind === 'hotel')!.id;
    const r = setShare(db, ann.id, { roomId: hotelRoom, visibility: 'open' }, now);
    expect(r.ok).toBe(true);
    const a = await inSpace(ann.token, 'hotel');
    const b = await inSpace(bob.token, 'hotel');
    b.c.send({ t: 'profile', sid: a.sid });
    expect(((await b.c.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>).profile.room).toBe(true);
  });

  it('a member in another space, an unknown sid or no space = refused; requests are rate limited (busy)', async () => {
    await start();
    const ann = await player('Annuser', true);
    const bob = await player('Bobuser', false);
    const a = await inSpace(ann.token, 'square');
    const b = await inSpace(bob.token, 'hotel');
    b.c.send({ t: 'profile', sid: a.sid });
    expect(await errorOf(b.c)).toBe('no_member');
    b.c.send({ t: 'profile', sid: 99_999 });
    expect(await errorOf(b.c)).toBe('no_member');
    b.c.send({ t: 'leave' });
    b.c.send({ t: 'profile', sid: a.sid });
    expect(await errorOf(b.c)).toBe('not_in_space');
    // Rate limit: LIVE_PROFILES_PER_MIN answers a minute, then 'busy'. The clock moves 200 ms per message (the message bucket refills).
    for (let i = 0; i < LIVE_PROFILES_PER_MIN; i++) {
      now += 200;
      a.c.send({ t: 'profile', sid: a.sid }); // the own card works too
      await a.c.next('profile');
    }
    now += 200;
    a.c.send({ t: 'profile', sid: a.sid });
    expect(await errorOf(a.c)).toBe('busy');
  });
});

describe('RB11 the treasure on the player card', () => {
  it('names the picked treasure while the save holds it; a treasure not held or no treasure id is left out', async () => {
    await start();
    const s = createNewPlayer(undefined, 0);
    const ann = await player('Annuser', true, { treasure: 'sevenfold', materials: { ...s.player.materials, sevenfold: 1 } });
    const bob = await player('Bobuser', true, { treasure: 'sevenfold' }); // picked, but no Sevenfold in the save
    const cid = await player('Ciduser', true, { treasure: 'wood' }); // not a treasure
    const a = await inSpace(ann.token, 'square');
    const b = await inSpace(bob.token, 'square');
    const c = await inSpace(cid.token, 'square');
    b.c.send({ t: 'profile', sid: a.sid });
    const m = (await b.c.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>;
    expect(m.profile.treasure).toBe('sevenfold');
    expect(Object.keys(m.profile).sort()).toEqual(['achievements', 'look', 'name', 'renownRank', 'room', 'title', 'treasure']);
    expect(JSON.stringify(m)).not.toContain('materials');
    a.c.send({ t: 'profile', sid: b.sid });
    expect(((await a.c.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>).profile).not.toHaveProperty('treasure');
    a.c.send({ t: 'profile', sid: c.sid });
    expect(((await a.c.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>).profile).not.toHaveProperty('treasure');
  });
});
