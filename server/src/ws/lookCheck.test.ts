// AD6 SERVER-CHECKED LOOK integration: others see a member only in worn pieces its stored cloud save wardrobe holds (harness as profile.test.ts).
import { CHECKED_BOTTOMS, CHECKED_TOP, createNewPlayer, START_LOOK, toSaveText, type AvatarLook, type LiveMember, type LiveServerMessage } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createSession, registerAccount } from '../accounts.ts';
import { loadConfig } from '../config.ts';
import { openDb, type Db } from '../db.ts';
import { createApiServer } from '../http.ts';
import { claimPublicName } from '../rooms.ts';
import { putSave } from '../saves.ts';
import { setTester } from '../testers.ts';

const ORIGIN = 'https://pocketbarrel.com';
let now = 1_800_000_000_000;
let db: Db;
let port = 0;
let close: (() => Promise<void>) | null = null;

async function start(): Promise<void> {
  db = openDb(':memory:');
  const config = loadConfig({
    PB_WS: '1', PB_PRESENCE: '1', PB_WATCH: '1', PB_NEWCOMERS: '1', PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: ORIGIN, PB_WS_PER_IP: '100', PB_WS_UPGRADES_PER_MIN: '1000',
  });
  const server = createApiServer({ config, db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
afterEach(async () => {
  await close?.();
  close = null;
});

/** A save with these extra wardrobe copies (a legendary crown, a cloak ...); null = no extra. */
function saveWith(extra: Record<string, number> | null, at: number, created = true): string {
  const s = createNewPlayer(undefined, 0);
  return toSaveText({ ...s, playerCreated: created, player: { ...s.player, wardrobe: { ...s.player.wardrobe, ...(extra ?? {}) } } }, at);
}

async function player(name: string, save: Record<string, number> | null | 'none', created = true): Promise<{ token: string; id: number }> {
  const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, now);
  if (!r.ok) throw new Error(r.error);
  setTester(db, name, true);
  claimPublicName(db, r.accountId, `${name} Pub`);
  if (save !== 'none') {
    const put = putSave(db, r.accountId, saveWith(save, now, created), now, 3);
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

async function inSpace(token: string, look: AvatarLook): Promise<{ c: Client; sid: number }> {
  const c = await connect();
  c.send({ t: 'auth', token, v: 1 });
  const hello = (await c.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
  c.send({ t: 'join', space: 'square', look });
  await c.next('space_state');
  return { c, sid: hello.you };
}

/** Bob (a plain member) joins and reports how he sees the member with this sid (space_state) and its player card. */
async function seenBy(sid: number): Promise<{ look: AvatarLook; card: AvatarLook; bob: Client }> {
  const bob = await player('Bobuser', null);
  const b = await connect();
  b.send({ t: 'auth', token: bob.token, v: 1 });
  await b.next('hello');
  b.send({ t: 'join', space: 'square', look: START_LOOK });
  const st = (await b.next('space_state')) as Extract<LiveServerMessage, { t: 'space_state' }>;
  const look = st.members.find((m) => m.sid === sid)!.look;
  b.send({ t: 'profile', sid });
  const card = ((await b.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>).profile.look;
  return { look, card, bob: b };
}

const CROWNED: AvatarLook = { ...START_LOOK, top: 'ember_robe', bottoms: 'moonweave', hat: 'gold_crown', outer: 'cloak' };

describe('AD6 server-checked look', () => {
  it('pieces the stored wardrobe holds are shown, in the space and on the card', async () => {
    await start();
    const ann = await player('Annuser', { ember_robe: 1, moonweave: 1, gold_crown: 1, cloak: 2 });
    const a = await inSpace(ann.token, CROWNED);
    const seen = await seenBy(a.sid);
    expect(seen.look).toEqual(CROWNED);
    expect(seen.card).toEqual(CROWNED);
  });

  it('a piece the stored wardrobe lacks comes off: top / bottoms become the plain start pieces, a hat goes', async () => {
    await start();
    const ann = await player('Annuser', { cloak: 1 });
    const a = await inSpace(ann.token, CROWNED);
    const seen = await seenBy(a.sid);
    expect(seen.look).toEqual({ ...START_LOOK, top: CHECKED_TOP, bottoms: CHECKED_BOTTOMS, outer: 'cloak' });
    expect(seen.card.hat).toBeUndefined();
    expect(seen.card.top).toBe(CHECKED_TOP);
  });

  it('no cloud save yet, or a save not created: the start set stays, nothing else', async () => {
    await start();
    const plain: AvatarLook = { ...START_LOOK, top: 't_shirt', bottoms: 'skirt' };
    const ann = await player('Annuser', 'none');
    const a = await inSpace(ann.token, { ...plain, hat: 'gold_crown' });
    const seen = await seenBy(a.sid);
    expect(seen.look).toEqual(plain);
    await close?.();
    await start();
    const cid = await player('Cidyuser', { gold_crown: 1 }, false);
    const c = await inSpace(cid.token, { ...plain, hat: 'gold_crown' });
    expect((await seenBy(c.sid)).look).toEqual(plain);
  });

  it('27 DEC other clothes in place: the others see them at once, still only what the stored wardrobe holds; too fast is dropped', async () => {
    await start();
    const ann = await player('Annuser', { gold_crown: 1 });
    const a = await inSpace(ann.token, START_LOOK);
    expect(a.c.msgs[0]).toMatchObject({ t: 'hello', look: true });
    const { bob } = await seenBy(a.sid);
    a.c.send({ t: 'look', look: CROWNED });
    const j = (await bob.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(j.member).toMatchObject({ sid: a.sid, look: { ...START_LOOK, top: CHECKED_TOP, bottoms: CHECKED_BOTTOMS, hat: 'gold_crown' } });
    a.c.send({ t: 'look', look: START_LOOK }); // within LIVE_LOOK_GAP_MS
    a.c.send({ t: 'ping' });
    await a.c.next('pong');
    now += 1_000;
    a.c.send({ t: 'look', look: START_LOOK });
    const back = (await bob.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(back.member.look).toEqual(START_LOOK);
    expect(bob.msgs.filter((m) => m.t === 'joined')).toHaveLength(2);
  });

  it('a save that lags the client: the next stored upload re-sends the member with the piece on (not to the member itself)', async () => {
    await start();
    const ann = await player('Annuser', null);
    const a = await inSpace(ann.token, CROWNED);
    const seen = await seenBy(a.sid);
    expect(seen.look.hat).toBeUndefined();
    // The auto sync arrives a few seconds later with the new pieces (through the real save route).
    now += 5_000;
    const path = 'http://127.0.0.1:' + port + '/api/save';
    const meta = await fetch(path + '/meta?protocol=revision', { headers: { authorization: 'Bearer ' + ann.token } });
    const { proof } = await meta.json() as { proof: string };
    const res = await fetch(path + '/revision?proof=' + proof, {
      method: 'PUT',
      headers: { authorization: `Bearer ${ann.token}`, 'content-type': 'application/json', origin: ORIGIN },
      body: saveWith({ ember_robe: 1, moonweave: 1, gold_crown: 1, cloak: 1 }, now),
    });
    expect(res.status).toBe(200);
    const j = (await seen.bob.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(j.member.sid).toBe(a.sid);
    expect(j.member.look).toEqual(CROWNED);
    expect(a.c.msgs.some((m) => m.t === 'joined' && (m.member as LiveMember).sid === a.sid)).toBe(false);
    // The card follows.
    now += 1_000;
    seen.bob.send({ t: 'profile', sid: a.sid });
    expect(((await seen.bob.next('profile')) as Extract<LiveServerMessage, { t: 'profile' }>).profile.look).toEqual(CROWNED);
    // An upload that changes nothing shown sends nothing.
    now += 5_000;
    const before = seen.bob.msgs.length;
    const next = await res.json() as { proof: string };
    const again = await fetch(path + '/revision?proof=' + next.proof, {
      method: 'PUT',
      headers: { authorization: `Bearer ${ann.token}`, 'content-type': 'application/json', origin: ORIGIN },
      body: saveWith({ ember_robe: 1, moonweave: 1, gold_crown: 1, cloak: 1 }, now),
    });
    expect(again.status).toBe(200);
    await new Promise((r) => setTimeout(r, 120));
    expect(seen.bob.msgs.slice(before).some((m) => m.t === 'joined')).toBe(false);
  });

  it('a change of clothes in the session (a new join) is checked again', async () => {
    await start();
    const ann = await player('Annuser', { cloak: 1 });
    const a = await inSpace(ann.token, { ...START_LOOK, outer: 'cloak' });
    const seen = await seenBy(a.sid);
    expect(seen.look.outer).toBe('cloak');
    now += 1_000;
    a.c.send({ t: 'join', space: 'square', look: { ...START_LOOK, outer: 'cloak', hat: 'gold_crown' } });
    const j = (await seen.bob.next('joined')) as Extract<LiveServerMessage, { t: 'joined' }>;
    expect(j.member.look.outer).toBe('cloak');
    expect(j.member.look.hat).toBeUndefined();
  });

  it('a newcomer (no account) is seen in the start set only', async () => {
    await start();
    const w = await connect();
    w.send({ t: 'watch', space: 'square', v: 1, look: { ...START_LOOK, top: 't_shirt', hat: 'gold_crown' } });
    const hello = (await w.next('hello')) as Extract<LiveServerMessage, { t: 'hello' }>;
    expect(hello.newcomer).toBe(true);
    await w.next('space_state');
    const bob = await player('Bobuser', null);
    const b = await connect();
    b.send({ t: 'auth', token: bob.token, v: 1 });
    await b.next('hello');
    b.send({ t: 'join', space: 'square', look: START_LOOK });
    const st = (await b.next('space_state')) as Extract<LiveServerMessage, { t: 'space_state' }>;
    const look = st.members.find((m) => m.sid === hello.you)!.look;
    expect(look.hat).toBeUndefined();
    expect(look.top).toBe('t_shirt');
  });
});
