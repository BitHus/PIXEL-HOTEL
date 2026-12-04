// ONLINE S1 CLIENT: two BROWSER contexts (phone A, phone B) against the real server + a Vite dev client built with the online test flags
// (VITE_ONLINE_TEST=1, VITE_CLOUD_SAVE=1, VITE_SERVER_URL). Both sign in (session in storage), switch Online (test) on (device key),
// make a new game, step onto the castle square, and must see each other: B draws A's figure, A walks, B's copy of A moves.
// Run: npm run e2e:online (Chromium; keep it to this one browser test, it is heavy).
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
let clientUrl = '';

test.beforeAll(async () => {
  test.setTimeout(120_000);
  const vport = await freePort();
  const origin = `http://localhost:${vport}`;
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
  // Windows: the database file can stay locked a moment after the server exits; the temp folder is then left for the OS.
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
  const api = await request.newContext({ baseURL: srv.base, extraHTTPHeaders: { origin: clientUrl.replace(/\/three\.html$/, '') } });
  const r = await api.post('/api/register', { data: { username: name, password: 'correct horse', age13: true, invite: INVITE } });
  expect(r.status()).toBe(201);
  const token = ((await r.json()) as { token: string }).token;
  expect((await api.post('/api/account/public-name', { data: { name: `${name} Inn` }, headers: { authorization: `Bearer ${token}` } })).status()).toBe(200);
  expect(srv.admin('tester', name, 'on').code).toBe(0);
  return token;
}

interface OnlineHook {
  joined: string | null;
  store: { size: number; avatars(now: number): { sid: number; name: string; x: number; y: number; self: boolean }[] };
  remote: { drawn: number };
}
interface Ph3dHook {
  api: { walk(to: { x: number; y: number }): Promise<{ x: number; y: number }[] | null> };
  me: { pos: { x: number; y: number }; follow(path: { x: number; y: number }[], then: (() => void) | null, ring?: boolean): void };
  places: { square(): { inSquare: boolean; enter(): Promise<void> } | null };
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
  await page.goto(`${clientUrl}?e2e&notitle&square=1`);
  await page.getByLabel('Display name').fill(name);
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(3000);
  await page.evaluate(async () => {
    const sq = (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.square();
    if (sq && !sq.inSquare) await sq.enter();
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __phOnline?: OnlineHook }).__phOnline?.joined ?? null), { timeout: 20_000 }).toBe('square');
  return page;
}

const online = (page: Page) =>
  page.evaluate(() => {
    const o = (window as unknown as { __phOnline: OnlineHook }).__phOnline;
    return { size: o.store.size, drawn: o.remote.drawn, others: o.store.avatars(performance.now()).filter((a) => !a.self) };
  });

test('two testers on the castle square see each other and a walk', async ({ browser }) => {
  test.setTimeout(150_000);
  const a = await phone(browser, 'Annie', await account('Annie'));
  const b = await phone(browser, 'Bertus', await account('Bertus'));
  await expect.poll(async () => (await online(b)).drawn, { timeout: 15_000 }).toBe(1);
  await expect.poll(async () => (await online(a)).drawn, { timeout: 15_000 }).toBe(1);
  expect((await online(b)).others[0]!.name).toBe('Annie Inn');
  const before = (await online(b)).others[0]!;
  // A walks 3 cells to the side on the square (a real API walk on the public grid, drawn by the own avatar).
  const moved = await a.evaluate(async () => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    for (const [dx, dy] of [[96, 0], [-96, 0], [0, 96], [0, -96]] as const) {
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
      const o = (await online(b)).others[0]!;
      return Math.hypot(o.x - moved!.x, o.y - moved!.y);
    }, { timeout: 10_000 })
    .toBeLessThan(40);
  const after = (await online(b)).others[0]!;
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(10);
  await b.screenshot({ path: 'test-results/online-s1-b-sees-a.png' });
  await a.screenshot({ path: 'test-results/online-s1-a-sees-b.png' });
});
