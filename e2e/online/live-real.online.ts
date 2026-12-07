// ONLINE LIVE (owner 7 Dec late: "skip the test, make the real deal"): the PRODUCTION build (vite build with only the live flags
// VITE_CLOUD_SAVE=1 + VITE_SERVER_URL, exactly what tools/deploy.sh sets; no VITE_ONLINE_TEST, no device key) against the real server
// with PB_OPEN=1 (no tester step, no invite word). Two separate browser contexts (a 412x915 and a 360x780 phone) each make a new game,
// tap Menu > Go online, create an account in the Account panel, agree to the house rules and claim a public name in the card that
// follows by itself; then both stand on the castle square and must see each other walk, then in the Grand Hotel entrance, then A opens
// the door of the own room and B visits it by public name. Screenshots in docs/art-sheets/online-live/online-live-*.png. Run: npm run e2e:online.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { startServer, type TestServer } from './harness.ts';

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
let preview: ChildProcess | null = null;
let outDir = '';
let clientUrl = '';

test.beforeAll(async () => {
  test.setTimeout(300_000);
  const vport = await freePort();
  const origin = `http://localhost:${vport}`;
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_OPEN: '1', PB_INVITE: '', PB_ORIGINS: origin });
  outDir = mkdtempSync(join(tmpdir(), 'pb-live-dist-'));
  const env = { ...process.env, VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: srv.base };
  delete (env as Record<string, string | undefined>).VITE_ONLINE_TEST;
  const b = spawnSync(process.execPath, [VITE, 'build', '--outDir', outDir, '--emptyOutDir'], { cwd: join(ROOT, 'client'), env, encoding: 'utf8' });
  if (b.status !== 0) throw new Error(`build failed: ${b.stdout}${b.stderr}`);
  preview = spawn(process.execPath, [VITE, 'preview', '--outDir', outDir, '--port', String(vport), '--strictPort'], { cwd: join(ROOT, 'client'), env, stdio: 'pipe' });
  // A custom outDir keeps the 2D page as index.html (the three-is-home rename runs on the default dist only): open three.html.
  clientUrl = `${origin}/three.html`;
  const until = Date.now() + 60_000;
  for (;;) {
    try {
      if ((await fetch(clientUrl)).ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() > until) throw new Error('vite preview did not start');
    await new Promise((r) => setTimeout(r, 300));
  }
});
test.afterAll(async () => {
  test.setTimeout(90_000);
  preview?.kill();
  const settle = (p: Promise<unknown>, ms: number) => Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
  // On Windows the killed server can hold the temp SQLite file a moment: a few bounded tries, never a hang.
  for (let i = 0; i < 5; i++) {
    try {
      await settle(srv?.stop() ?? Promise.resolve(), 10_000);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  try {
    if (outDir) rmSync(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {
    // the preview may still hold a file; the OS temp folder is cleaned later
  }
});

interface OnlineHook {
  joined: string | null;
  store: { avatars(now: number): { sid: number; name: string; x: number; y: number; self: boolean }[] };
  remote: { drawn: number };
  visit: { key: string | null } | null;
}
interface Ph3dHook {
  api: { walk(to: { x: number; y: number }): Promise<{ x: number; y: number }[] | null> };
  me: { pos: { x: number; y: number }; follow(path: { x: number; y: number }[], then: (() => void) | null, ring?: boolean): void };
  places: { square(): { inSquare: boolean; enter(): Promise<void> } | null; openSuite(): Promise<void> };
  view: { room: { id: number; kind: string } };
}
const ph = (page: Page) => page.evaluate.bind(page);
const joinedOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline?: OnlineHook }).__phOnline?.joined ?? null);
const online = (page: Page) =>
  page.evaluate(() => {
    const o = (window as unknown as { __phOnline: OnlineHook }).__phOnline;
    return { drawn: o.remote.drawn, others: o.store.avatars(performance.now()).filter((a) => !a.self), key: o.visit?.key ?? null };
  });

async function menuTile(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('button', { name: 'Menu (M)' }).click();
  await page.getByRole('button', { name }).first().click();
}

/** A new game, then Go online the way a player does it: account, house rules, public name. */
async function newPlayer(browser: Browser, name: string, viewport: { width: number; height: number }): Promise<Page> {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('updateLettersOff', '1'));
  await page.goto(`${clientUrl}?e2e&notitle`);
  // The production build shows the title screen like a real visit: New game.
  const fresh = page.getByRole('button', { name: 'New game' });
  await expect(fresh.or(page.getByLabel('Display name')).first()).toBeVisible({ timeout: 60_000 });
  if (await fresh.isVisible()) await fresh.click();
  await page.getByLabel('Display name').fill(name);
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(3000);
  // Not signed in: solo exactly as before, and the one way in is the Menu tile 'Go online'.
  expect(await joinedOf(page)).toBeNull();
  await menuTile(page, /^Online: meet other players/);
  await page.getByLabel('Account name').fill(name);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByText('I am 13 or older').click();
  await page.screenshot({ path: `docs/art-sheets/online-live/online-live-${name}-account-${viewport.width}.png` });
  await page.getByRole('button', { name: 'Create account' }).click();
  // The name card follows by itself after the sign in.
  const field = page.locator('.public-name-input');
  await expect(field).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `docs/art-sheets/online-live/online-live-${name}-name-${viewport.width}.png` });
  await field.fill(`${name} Inn`);
  await page.getByRole('button', { name: 'Save name' }).click();
  await page.getByRole('button', { name: 'I agree' }).click();
  await expect(field).toBeHidden({ timeout: 10_000 });
  // Close the Account panel if it is still open.
  await page.keyboard.press('Escape');
  return page;
}

async function walkSomewhere(page: Page): Promise<{ x: number; y: number }> {
  const to = await ph(page)(async () => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    // Inward first: on arrival you stand on the door mat (door at the bottom), so a step down could walk out of the space.
    for (const [dx, dy] of [[0, -96], [96, -64], [-96, -64], [96, 0], [-96, 0], [0, 96]] as const) {
      const path = await h.api.walk({ x: h.me.pos.x + dx, y: h.me.pos.y + dy });
      if (path && path.length > 1) {
        h.me.follow(path, null, true);
        return path[path.length - 1]!;
      }
    }
    return null;
  });
  expect(to).not.toBeNull();
  return to!;
}

async function seesWalk(watcher: Page, walker: Page): Promise<void> {
  const space = await joinedOf(walker);
  const moved = await walkSomewhere(walker);
  await expect
    .poll(async () => {
      const o = (await online(watcher)).others[0];
      return o ? Math.hypot(o.x - moved.x, o.y - moved.y) : 999;
    }, { timeout: 12_000 })
    .toBeLessThan(40);
  expect(await joinedOf(walker)).toBe(space);
}

test('two new players go online in the production build: square, Grand Hotel entrance, a room visit by name', async ({ browser }) => {
  test.setTimeout(480_000);
  const a = await newPlayer(browser, 'Annie', { width: 412, height: 915 });
  const b = await newPlayer(browser, 'Bertus', { width: 360, height: 780 });

  // 1. The castle square: always shared once signed in (no toggle).
  for (const p of [a, b]) {
    await ph(p)(async () => {
      const sq = (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.square();
      if (sq && !sq.inSquare) await sq.enter();
    });
  }
  await expect.poll(() => joinedOf(a), { timeout: 20_000 }).toBe('square');
  await expect.poll(() => joinedOf(b), { timeout: 20_000 }).toBe('square');
  await expect.poll(async () => (await online(a)).drawn, { timeout: 15_000 }).toBe(1);
  await expect.poll(async () => (await online(b)).drawn, { timeout: 15_000 }).toBe(1);
  expect((await online(b)).others[0]!.name).toBe('Annie Inn');
  expect((await online(a)).others[0]!.name).toBe('Bertus Inn');
  await seesWalk(b, a);
  await seesWalk(a, b);
  await a.waitForTimeout(1500);
  await a.screenshot({ path: 'docs/art-sheets/online-live/online-live-square-a-412.png' });
  await b.screenshot({ path: 'docs/art-sheets/online-live/online-live-square-b-360.png' });

  // 2. The Grand Hotel entrance: Menu > Worlds > Grand Hotel (the travel map pin).
  for (const p of [a, b]) {
    // STAGED DISCOVERY (8 Dec) may hide the Worlds button for a new player: then the square's own town map hook (the same panel).
    const worlds = p.getByRole('button', { name: /Worlds/ }).first();
    if (await worlds.isVisible().catch(() => false)) await worlds.click();
    else await ph(p)(() => (window as unknown as { __ph3d: { places: { square(): { openTownMap(): void } | null } } }).__ph3d.places.square()?.openTownMap());
    // In the square the map is the town map: a tap on the hotel pin walks onto the Grand Hotel door (the label is not the button).
    const pin = p.locator('.town-map .tw-pin.pin-hotel').first();
    await expect(pin).toBeAttached({ timeout: 10_000 });
    await pin.click({ timeout: 3000 }).catch(() => pin.dispatchEvent('click'));
  }
  await expect.poll(() => joinedOf(a), { timeout: 30_000 }).toBe('hotel');
  await expect.poll(() => joinedOf(b), { timeout: 30_000 }).toBe('hotel');
  await expect.poll(async () => (await online(b)).drawn, { timeout: 15_000 }).toBe(1);
  await seesWalk(b, a);
  await a.waitForTimeout(1500);
  await a.screenshot({ path: 'docs/art-sheets/online-live/online-live-hotel-a-412.png' });
  await b.screenshot({ path: 'docs/art-sheets/online-live/online-live-hotel-b-360.png' });

  // 3. A opens the door of the own room on the Online card and goes home; B visits it by public name on the Online card.
  await ph(a)(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.openSuite());
  await menuTile(a, /^Online: meet other players/);
  await expect(a.locator('.online-visit-status')).toContainText('Annie Inn');
  await a.screenshot({ path: 'docs/art-sheets/online-live/online-live-card-a-412.png' });
  await a.locator('.online-visit [data-door="open"]').click();
  await expect(a.locator('.online-visit-door-now')).toHaveText('(open now)', { timeout: 10_000 });
  await a.locator('.online-visit-x').click();
  await expect.poll(() => joinedOf(a), { timeout: 30_000 }).toBe('room:annie inn');

  await menuTile(b, /^Online: meet other players/);
  await b.locator('.online-visit-name').fill('annie inn');
  await b.locator('.online-visit-go').click();
  await expect.poll(() => joinedOf(b), { timeout: 30_000 }).toBe('room:annie inn');
  await expect.poll(async () => (await online(b)).drawn, { timeout: 15_000 }).toBe(1);
  await expect.poll(async () => (await online(a)).drawn, { timeout: 15_000 }).toBe(1);
  await seesWalk(a, b);
  await b.waitForTimeout(1500);
  await a.screenshot({ path: 'docs/art-sheets/online-live/online-live-room-host-412.png' });
  await b.screenshot({ path: 'docs/art-sheets/online-live/online-live-room-visitor-360.png' });

  // 4. A locks the room: B is put out within the server sweep.
  await menuTile(a, /^Online: meet other players/);
  await a.locator('.online-visit [data-door="closed"]').click();
  await expect.poll(async () => (await online(b)).key, { timeout: 20_000 }).toBeNull();
});
