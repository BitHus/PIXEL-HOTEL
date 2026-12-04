// S0 + S1 two-account run against the real server process (npm run e2e:online). Two request contexts = phone A and phone B.
import { expect, request, test, type APIRequestContext } from '@playwright/test';
import WebSocket from 'ws';
import { INVITE, ORIGIN, startServer, type TestServer } from './harness.ts';

// START_LOOK (shared/src/config/player.ts); copied so this file needs no shared import.
const LOOK = { skin: 30, hair: 5, hairStyle: 'short', top: 'tunic', shirt: 7, bottoms: 'trousers', legs: 23, shoes: 6 };

let srv: TestServer;
test.beforeEach(async () => {
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1' });
});
test.afterEach(async () => {
  await srv?.stop();
});

// A fresh server per test: registering is limited to 3 an hour per IP (a refused invite counts too).
async function phone(name: string, tryWithoutInvite = false): Promise<{ api: APIRequestContext; token: string }> {
  const api = await request.newContext({ baseURL: srv.base, extraHTTPHeaders: { origin: ORIGIN } });
  if (tryWithoutInvite) {
    const no = await api.post('/api/register', { data: { username: name, password: 'correct horse', age13: true } });
    expect(no.status()).toBe(403);
  }
  const r = await api.post('/api/register', { data: { username: name, password: 'correct horse', age13: true, invite: INVITE } });
  expect(r.status()).toBe(201);
  const token = ((await r.json()) as { token: string }).token;
  const pn = await api.post('/api/account/public-name', { data: { name: `${name} Inn` }, headers: { authorization: `Bearer ${token}` } });
  expect(pn.status()).toBe(200);
  return { api, token };
}

function socket(token: string): Promise<{ ws: WebSocket; msgs: { t: string; [k: string]: unknown }[]; wait: (t: string) => Promise<{ t: string; [k: string]: unknown }> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`, { origin: ORIGIN });
    const msgs: { t: string; [k: string]: unknown }[] = [];
    ws.on('message', (d) => msgs.push(JSON.parse(d.toString())));
    ws.on('error', reject);
    ws.on('open', () => {
      ws.send(JSON.stringify({ t: 'auth', token, v: 1 }));
      resolve({
        ws,
        msgs,
        wait: async (t) => {
          await expect.poll(() => msgs.some((m) => m.t === t), { timeout: 5000 }).toBe(true);
          return msgs.filter((m) => m.t === t).at(-1)!;
        },
      });
    });
  });
}

test('S0: invite word, tester gate by adminCli, flags in health and by adminCli', async () => {
  const a = await phone('Annie', true);
  const b = await phone('Bertus');
  const status = (p: { api: APIRequestContext; token: string }) => p.api.get('/api/online/status', { headers: { authorization: `Bearer ${p.token}` } });
  expect((await status(a)).status()).toBe(403);
  expect(srv.admin('tester', 'Annie', 'on').code).toBe(0);
  expect(srv.admin('tester', 'Bertus', 'on').code).toBe(0);
  expect(srv.admin('testers').out).toContain('Annie');
  const ok = await status(a);
  expect(ok.status()).toBe(200);
  expect(await ok.json()).toMatchObject({ tester: true, publicName: 'Annie Inn' });
  expect((await status(b)).status()).toBe(200);

  expect(((await (await a.api.get('/api/health')).json()) as { flags: string[] }).flags).toEqual(['PB_WS', 'PB_PRESENCE']);
  expect(srv.admin('flag', 'PB_PRESENCE', 'off').code).toBe(0);
  expect(((await (await a.api.get('/api/health')).json()) as { flags: string[] }).flags).toEqual(['PB_WS']);
  expect(srv.admin('flags').out).toMatch(/PB_PRESENCE\s+off/);
  expect(srv.admin('flag', 'PB_PRESENCE', 'env').code).toBe(0);
  expect(srv.admin('flag', 'PB_NOPE', 'on').code).toBe(2);
});

test('S1: two testers see each other in the hotel, walk and emote', async () => {
  const a = await phone('Cora');
  const b = await phone('Dirk');
  srv.admin('tester', 'Cora', 'on');
  srv.admin('tester', 'Dirk', 'on');
  const sa = await socket(a.token);
  const sb = await socket(b.token);
  await sa.wait('hello');
  await sb.wait('hello');
  sa.ws.send(JSON.stringify({ t: 'join', space: 'hotel', look: LOOK }));
  await sa.wait('space_state');
  sb.ws.send(JSON.stringify({ t: 'join', space: 'hotel', look: LOOK }));
  const state = await sb.wait('space_state');
  expect((state.members as { name: string }[]).map((m) => m.name).sort()).toEqual(['Cora Inn', 'Dirk Inn']);
  expect(((await sa.wait('joined')).member as { name: string }).name).toBe('Dirk Inn');
  const start = ((state.members as { name: string; path: { x: number; y: number }[] }[]).find((m) => m.name === 'Cora Inn')!).path[0]!;
  sa.ws.send(JSON.stringify({ t: 'walk', x: start.x, y: start.y - 96 }));
  const path = await sb.wait('avatar_path');
  expect((path.path as unknown[]).length).toBeGreaterThanOrEqual(2);
  sa.ws.send(JSON.stringify({ t: 'emote', id: 'wave' }));
  expect((await sb.wait('emote')).id).toBe('wave');
  sa.ws.close();
  await sb.wait('left');
  sb.ws.close();
});
