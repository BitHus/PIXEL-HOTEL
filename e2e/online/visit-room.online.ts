// ONLINE S2: a visited suite is a LIVE room. Two BROWSER contexts (host A, visitor B) against the real server + a Vite dev client with
// the online test flags. A uploads the own save (the server builds the read-only room from the stored cloud save), opens the door and
// stands in the own suite (A is in the live space room:<A's key>); B visits A by public name (the visit hook = the Visit (test) card's
// call) and lands in A's room; both draw the other; A walks and B's copy of A follows; A closes the door and B is out at the server's
// next sweep (door_closed -> back in the own suite). Run: npm run e2e:online (Chromium, heavy: one browser worker at a time).
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { expect, request, test, type Browser, type Page } from '@playwright/test';
import { INVITE, startServer, type TestServer } from './harness.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');

function freePort(): Promise<number> {
  return new Promise((res) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => res(port));
    });
  });
}

let srv: TestServer;
let vite: ChildProcess | null = null;
let origin = '';
let clientUrl = '';

test.beforeAll(async () => {
  test.setTimeout(120_000);
  const vport = await freePort();
  origin = `http://localhost:${vport}`;
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_ORIGINS: origin });
  vite = spawn(process.execPath, [VITE, '--port', String(vport), '--strictPort'], {
    cwd: join(ROOT, 'client'),
    env: { ...process.env, VITE_ONLINE_TEST: '1', VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: srv.base },
    stdio: 'pipe',
  });
  clientUrl = `${origin}/three.html`;
  const until = Date.now() + 60_000;
  for (;;) {
    try {
      if ((await fetch(clientUrl)).ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() > until) throw new Error('vite did not start');
    await new Promise((r) => setTimeout(r, 300));
  }
});
test.afterAll(async () => {
  vite?.kill();
  for (let i = 0; i < 5; i++) {
    try {
      await srv?.stop();
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
});

async function account(name: string): Promise<string> {
  const api = await request.newContext({ baseURL: srv.base, extraHTTPHeaders: { origin } });
  const r = await api.post('/api/register', { data: { username: name, password: 'correct horse', age13: true, invite: INVITE } });
  expect(r.status()).toBe(201);
  const token = ((await r.json()) as { token: string }).token;
  expect((await api.post('/api/account/public-name', { data: { name: `${name} Inn` }, headers: { authorization: `Bearer ${token}` } })).status()).toBe(200);
  expect(srv.admin('tester', name, 'on').code).toBe(0);
  return token;
}

async function door(token: string, roomId: number, visibility: 'open' | 'closed'): Promise<void> {
  const api = await request.newContext({ baseURL: srv.base, extraHTTPHeaders: { origin, authorization: `Bearer ${token}` } });
  expect((await api.put('/api/rooms/share', { data: { roomId, visibility } })).status()).toBe(200);
}

interface OnlineHook {
  joined: string | null;
  store: { avatars(now: number): { sid: number; name: string; x: number; y: number; self: boolean }[] };
  remote: { drawn: number };
  visit: { key: string | null; visit(name: string): Promise<boolean> } | null;
}
interface Ph3dHook {
  api: { walk(to: { x: number; y: number }): Promise<{ x: number; y: number }[] | null>; getPlayer(): Promise<{ hotelRoomId: number }> };
  me: { pos: { x: number; y: number }; follow(path: { x: number; y: number }[], then: (() => void) | null, ring?: boolean): void };
  places: { openSuite(): Promise<void> };
  view: { room: { id: number; kind: string } };
}

async function phone(browser: Browser, name: string, token: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctx.newPage();
  await page.addInitScript(
    ([t, n]) => {
      localStorage.setItem('updateLettersOff', '1');
      localStorage.setItem('ph3d:pixel-hotel-cloud-session', JSON.stringify({ token: t, username: n }));
      localStorage.setItem('ph3d:online-test-on', '1');
    },
    [token, name],
  );
  await page.goto(`${clientUrl}?e2e&notitle`);
  await page.getByLabel('Display name').fill(name);
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(3000);
  return page;
}

/** Puts this page's local save on the server (what cloud save does), so the server can build the suite from it. */
async function uploadSave(page: Page, token: string): Promise<void> {
  const status = await page.evaluate(
    async ([base, t]) => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('ph3d:pixel-hotel.save.v'));
      const text = key ? localStorage.getItem(key) : null;
      if (!text) return -1;
      const r = await fetch(`${base}/api/save`, { method: 'PUT', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: text });
      return r.status;
    },
    [srv.base, token],
  );
  expect(status).toBe(200);
}

const joinedOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline?: OnlineHook }).__phOnline?.joined ?? null);
const online = (page: Page) =>
  page.evaluate(() => {
    const o = (window as unknown as { __phOnline: OnlineHook }).__phOnline;
    return { drawn: o.remote.drawn, others: o.store.avatars(performance.now()).filter((a) => !a.self), key: o.visit?.key ?? null };
  });

test('host and visitor see each other live in the host suite; closing the door puts the visitor out', async ({ browser }) => {
  test.setTimeout(180_000);
  const ta = await account('Annie');
  const tb = await account('Bertus');
  const a = await phone(browser, 'Annie', ta);
  const b = await phone(browser, 'Bertus', tb);

  // Host: own suite on the server, door open, standing in the own suite = in room:annie inn.
  await uploadSave(a, ta);
  const roomId = await a.evaluate(async () => (await (window as unknown as { __ph3d: Ph3dHook }).__ph3d.api.getPlayer()).hotelRoomId);
  await door(ta, roomId, 'open');
  await a.evaluate(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.openSuite());
  await expect.poll(() => joinedOf(a), { timeout: 30_000 }).toBe('room:annie inn');

  // Visitor: by public name (any case and spacing) into A's suite.
  expect(await b.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.visit!.visit('annie  INN'))).toBe(true);
  await expect.poll(() => joinedOf(b), { timeout: 20_000 }).toBe('room:annie inn');
  expect(await b.evaluate(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.view.room.kind)).toBe('hotel');

  await expect.poll(async () => (await online(b)).drawn, { timeout: 15_000 }).toBe(1);
  await expect.poll(async () => (await online(a)).drawn, { timeout: 15_000 }).toBe(1);
  expect((await online(b)).others[0]!.name).toBe('Annie Inn');
  expect((await online(a)).others[0]!.name).toBe('Bertus Inn');
  await b.screenshot({ path: 'test-results/online-s2-b-in-a-room.png' });
  await a.screenshot({ path: 'test-results/online-s2-a-sees-visitor.png' });

  // A walks in the own suite; B's copy of A follows.
  const moved = await a.evaluate(async () => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    for (const [dx, dy] of [[0, -64], [64, -64], [-64, -64], [0, -96]] as const) {
      const path = await h.api.walk({ x: h.me.pos.x + dx, y: h.me.pos.y + dy });
      if (path && path.length > 1) {
        h.me.follow(path, null, true);
        return path[path.length - 1]!;
      }
    }
    return null;
  });
  expect(moved).not.toBeNull();
  await expect
    .poll(async () => {
      const o = (await online(b)).others[0];
      return o ? Math.hypot(o.x - moved!.x, o.y - moved!.y) : 999;
    }, { timeout: 10_000 })
    .toBeLessThan(40);

  // A closes the door: B is put out within the server sweep (5 s) and walks home.
  await door(ta, roomId, 'closed');
  await expect.poll(async () => (await online(b)).key, { timeout: 20_000 }).toBeNull();
  await expect.poll(() => joinedOf(b), { timeout: 20_000 }).not.toBe('room:annie inn');
  await expect.poll(async () => (await online(a)).drawn, { timeout: 15_000 }).toBe(0);
  // A closed door reads like an unknown name.
  expect(await b.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.visit!.visit('Annie Inn'))).toBe(false);
});
